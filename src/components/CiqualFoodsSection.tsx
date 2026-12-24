import { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, ChevronLeft, ChevronRight, ExternalLink, Loader2 } from 'lucide-react';
import {
  CIQUAL_CATEGORY_LABELS,
  CIQUAL_CORE_CATEGORIES,
  CIQUAL_EXTENDED_CATEGORIES,
  CIQUAL_SOURCE_NAME,
  type CiqualAppCategory,
  type CiqualFoodRecord,
  type CiqualSearchEntry,
  type CiqualTier,
} from '../types/ciqual';
import type { FoodItem, Language } from '../types/nutrition';
import {
  ciqualRecordToFoodItem,
  formatCiqualNutrientValue,
  formatCiqualStateLabel,
  getCiqualDisplayName,
  loadCiqualCategoryChunk,
  loadCiqualSearchIndex,
  matchesCiqualSearch,
  matchesCiqualStateFilter,
} from '../utils/ciqualHelpers';
import { CiqualDetailCard } from './CiqualDetailCard';

export const CIQUAL_PAGE_SIZE = 50;

interface CiqualFoodsSectionProps {
  lang: Language;
  tier: CiqualTier;
  query: string;
  stateFilter?: 'all' | 'raw' | 'cooked';
  onClearQuery?: () => void;
  onNavigateToContact?: () => void;
  onMatchCountChange?: (count: number) => void;
  onAddFoodToDiary?: (food: FoodItem) => void;
}

export function CiqualFoodsSection({
  lang,
  tier,
  query,
  stateFilter = 'all',
  onClearQuery,
  onNavigateToContact,
  onMatchCountChange,
  onAddFoodToDiary,
}: CiqualFoodsSectionProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const allowedCategories = useMemo<readonly CiqualAppCategory[]>(
    () => (tier === 'core' ? CIQUAL_CORE_CATEGORIES : CIQUAL_EXTENDED_CATEGORIES),
    [tier]
  );

  const [selectedCategory, setSelectedCategory] = useState<CiqualAppCategory | 'all'>('all');
  const [page, setPage] = useState(1);
  const [searchIndex, setSearchIndex] = useState<CiqualSearchEntry[] | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [loadedRecords, setLoadedRecords] = useState<Record<string, CiqualFoodRecord>>({});
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<CiqualFoodRecord | null>(null);
  const loadedChunkKeysRef = useRef<Set<string>>(new Set());

  // Reset category/page/selection when switching between Core and Extended tiers
  useEffect(() => {
    setSelectedCategory('all');
    setPage(1);
    setSelectedRecord(null);
  }, [tier]);

  // Reset page when query, category, or state filter changes
  useEffect(() => {
    setPage(1);
  }, [query, selectedCategory, stateFilter]);

  // Lazy-load compact search index on mount
  useEffect(() => {
    let active = true;
    loadCiqualSearchIndex()
      .then((idx) => {
        if (active) setSearchIndex(idx);
      })
      .catch(() => {
        if (active) {
          setIndexError(
            tr(
              'Unable to load the Ciqual 2025 food index.',
              'Impossible de charger l’index Ciqual 2025.',
              'تعذر تحميل فهرس أغذية Ciqual 2025.'
            )
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredEntries = useMemo(() => {
    if (!searchIndex) return [];
    const trimmed = query.trim();
    return searchIndex.filter((entry) => {
      if (entry.t !== tier) return false;
      if (!matchesCiqualStateFilter(entry.sn, stateFilter)) return false;
      if (selectedCategory !== 'all' && entry.cat !== selectedCategory) return false;
      if (trimmed && !matchesCiqualSearch(trimmed, entry)) return false;
      return true;
    });
  }, [searchIndex, tier, selectedCategory, query, stateFilter]);

  useEffect(() => {
    onMatchCountChange?.(filteredEntries.length);
  }, [filteredEntries.length, onMatchCountChange]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / CIQUAL_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEntries = useMemo(() => {
    const start = (safePage - 1) * CIQUAL_PAGE_SIZE;
    return filteredEntries.slice(start, start + CIQUAL_PAGE_SIZE);
  }, [filteredEntries, safePage]);

  // Lazy-load ONLY the category JSON chunks required for the currently visible page
  useEffect(() => {
    if (pageEntries.length === 0) {
      setLoadingChunks(false);
      return;
    }
    const neededKeys = new Set<string>();
    for (const entry of pageEntries) {
      const chunkKey = `${entry.t}:${entry.cat}`;
      if (!loadedChunkKeysRef.current.has(chunkKey)) {
        neededKeys.add(chunkKey);
      }
    }
    if (neededKeys.size === 0) {
      setLoadingChunks(false);
      return;
    }

    let active = true;
    setLoadingChunks(true);
    Promise.all(
      Array.from(neededKeys).map((k) => {
        const [t, cat] = k.split(':') as [CiqualTier, CiqualAppCategory];
        return loadCiqualCategoryChunk(t, cat).then((list) => ({ k, list }));
      })
    )
      .then((results) => {
        if (!active) return;
        setLoadedRecords((prev) => {
          const next = { ...prev };
          for (const { k, list } of results) {
            loadedChunkKeysRef.current.add(k);
            for (const rec of list) {
              next[rec.id] = rec;
            }
          }
          return next;
        });
      })
      .catch(() => {
        // clear loading indicator even if a chunk fails to load
      })
      .finally(() => {
        if (active) setLoadingChunks(false);
      });

    return () => {
      active = false;
    };
  }, [pageEntries]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    if (!searchIndex) return map;
    for (const e of searchIndex) {
      if (e.t === tier && matchesCiqualStateFilter(e.sn, stateFilter)) {
        map[e.cat] = (map[e.cat] ?? 0) + 1;
      }
    }
    return map;
  }, [searchIndex, tier, stateFilter]);

  const renderNutrientCell = (
    record: CiqualFoodRecord | undefined,
    key: 'energy_kcal' | 'protein_g' | 'carbs_g' | 'fibre_g' | 'sodium_mg' | 'potassium_mg' | 'phosphorus_mg',
    unit: string
  ) => {
    if (!record) {
      return <span className="text-[var(--mz-subtle)]">…</span>;
    }
    const formatted = formatCiqualNutrientValue(record, key, lang, unit);
    if (formatted.isUnavailable) {
      return (
        <span className="font-sans text-xs font-normal text-[var(--mz-subtle)]">
          {formatted.text}
        </span>
      );
    }
    if (formatted.isQualifier) {
      return (
        <span dir="ltr" className="inline-block font-sans text-xs font-semibold text-[var(--mz-mod-text)] whitespace-nowrap">
          {formatted.text}
        </span>
      );
    }
    return <span dir="ltr" className="inline-block whitespace-nowrap text-[var(--mz-ink)]">{formatted.text}</span>;
  };

  if (indexError) {
    return (
      <div className="mz-card p-6 text-sm text-[var(--mz-high-text)]">
        {indexError}
      </div>
    );
  }

  return (
    <section data-testid={`ciqual-section-${tier}`} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--mz-border)] pb-3">
        <div className="min-w-0">
          <h2 className="break-words font-display text-xl font-bold text-[var(--mz-ink-strong)]">
            {tier === 'core'
              ? tr(
                  'Ciqual 2025 — Plain Foods (Core)',
                  'Ciqual 2025 — Aliments simples',
                  'Ciqual 2025 — الأطعمة الأساسية'
                )
              : tr(
                  'Processed & composite foods',
                  'Aliments transformés et composés',
                  'الأطعمة المصنعة والمركبة'
                )}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--mz-muted)]">
            {tr(
              `Source: ${CIQUAL_SOURCE_NAME} · Per 100 g edible portion · Empty cells shown as "Unavailable"`,
              `Source : ${CIQUAL_SOURCE_NAME} · Pour 100 g de portion comestible · Cellules vides : « Non disponible »`,
              `المصدر: ${CIQUAL_SOURCE_NAME} · لكل 100 غ جزء صالح للأكل · الخلايا الفارغة: «غير متوفر»`
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor={`ciqual-cat-${tier}`} className="text-xs font-semibold text-[var(--mz-muted)]">
            {tr('Category', 'Catégorie', 'التصنيف')}
          </label>
          <select
            id={`ciqual-cat-${tier}`}
            data-testid={`ciqual-category-select-${tier}`}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as CiqualAppCategory | 'all')}
            className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:bg-[var(--mz-surface)] focus:outline-none"
          >
            <option value="all">
              {tr('All categories', 'Toutes catégories', 'كل التصنيفات')} ({Object.values(categoryCounts).reduce((a, b) => a + b, 0)})
            </option>
            {allowedCategories.map((cat) => (
              <option key={cat} value={cat}>
                {CIQUAL_CATEGORY_LABELS[cat][lang]} ({categoryCounts[cat] ?? 0})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category quick filter buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          aria-pressed={selectedCategory === 'all'}
          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold ${
            selectedCategory === 'all'
              ? 'border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]'
              : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
          }`}
        >
          {tr('All', 'Tous', 'الكل')}
        </button>
        {allowedCategories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            aria-pressed={selectedCategory === cat}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold ${
              selectedCategory === cat
                ? 'border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]'
                : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {CIQUAL_CATEGORY_LABELS[cat][lang]}
          </button>
        ))}
      </div>

      {selectedRecord && (
        <CiqualDetailCard
          record={selectedRecord}
          lang={lang}
          onClose={() => setSelectedRecord(null)}
        />
      )}

      {!searchIndex ? (
        <div className="mz-card flex items-center justify-center gap-2 p-8 text-sm text-[var(--mz-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--mz-primary)]" aria-hidden="true" />
          <span>{tr('Loading Ciqual 2025 index...', 'Chargement de l’index Ciqual 2025...', 'جارٍ تحميل فهرس Ciqual 2025...')}</span>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div data-testid="ciqual-empty-state" className="mz-card p-8 text-center space-y-3">
          <h3 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
            {tr('No matching foods', 'Aucun aliment correspondant', 'لا توجد أطعمة مطابقة')}
          </h3>
          <p className="text-xs text-[var(--mz-muted)]">
            {tr(
              'Try a different English, French, or Arabic term, or clear the category filter.',
              'Essayez un autre terme en anglais, français ou arabe, ou réinitialisez le filtre.',
              'جرّب كلمة بحث أخرى بالعربية أو الفرنسية أو الإنجليزية، أو أعد ضبط التصنيف.'
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {(query.trim() || selectedCategory !== 'all' || stateFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  onClearQuery?.();
                }}
                className="cursor-pointer rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
              >
                {tr('Clear Filters', 'Réinitialiser', 'مسح التصفية')}
              </button>
            )}
            {onNavigateToContact && (
              <button
                type="button"
                data-testid="suggest-missing-food-link"
                onClick={onNavigateToContact}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
              >
                <span>
                  {tr(
                    'Food not found? Suggest it',
                    'Aliment introuvable ? Suggérez-le',
                    'لم تجد الغذاء؟ اقترح إضافته'
                  )}
                </span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mz-subtle)]">
            <span data-testid={`ciqual-count-${tier}`} className="tabular-nums">
              <bdi dir="ltr">{filteredEntries.length}</bdi> {tr('entries', 'entrées', 'سجلات')} · {tr('Page', 'Page', 'صفحة')} <bdi dir="ltr">{safePage} / {totalPages}</bdi>
              {loadingChunks && (
                <span className="ms-2 inline-flex items-center gap-1 text-[var(--mz-primary)]">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  {tr('Loading data…', 'Chargement…', 'جارٍ التحميل…')}
                </span>
              )}
            </span>
            {stateFilter !== 'all' && (
              <span data-testid={`ciqual-state-note-${tier}`} className="text-[11px] text-[var(--mz-muted)]">
                {tr(
                  `Filtered to ${stateFilter} Ciqual entries (items without a raw/cooked state are hidden).`,
                  `Filtré sur les entrées Ciqual ${stateFilter === 'raw' ? 'crues' : 'cuites'} (les entrées sans état cru/cuit sont masquées).`,
                  `مُصفّى حسب إدخالات Ciqual ${stateFilter === 'raw' ? 'النيئة' : 'المطبوخة'} (الإدخالات دون حالة نيئة/مطبوخة مخفية).`
                )}
              </span>
            )}
          </div>

          <div className="mz-card max-h-[70vh] overflow-auto">
            <table className="mz-table w-full text-left text-sm rtl:text-right">
              <thead className="text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3.5">
                    {tr('Food, State & Source', 'Aliment, État & Source', 'الغذاء، الحالة والمصدر')}
                  </th>
                  <th className="px-3 py-3.5 text-end">{tr('Energy', 'Énergie', 'الطاقة')}</th>
                  <th className="px-3 py-3.5 text-end">{tr('Protein', 'Prot.', 'بروتين')}</th>
                  <th className="px-3 py-3.5 text-end">{tr('Carbs', 'Gluc.', 'كربو')}</th>
                  <th className="px-3 py-3.5 text-end">{tr('Fibre', 'Fibres', 'ألياف')}</th>
                  <th className="px-3 py-3.5 text-end">Na</th>
                  <th className="px-3 py-3.5 text-end">K</th>
                  <th className="px-3 py-3.5 text-end">P</th>
                  <th className="px-4 py-3.5 text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--mz-border)]">
                {pageEntries.map((entry) => {
                  const rec = loadedRecords[entry.id];
                  const display = getCiqualDisplayName(
                    { name_en: entry.en, name_fr: entry.fr, name_ar: entry.ar },
                    lang
                  );
                  const showAutoArBadge =
                    display.resolvedLang === 'ar' && entry.ars === 'machine_composed_needs_review';
                  const catLabel = CIQUAL_CATEGORY_LABELS[entry.cat]?.[lang] ?? entry.cat;

                  return (
                    <tr key={entry.id}>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!rec}
                            onClick={() => {
                              if (rec) setSelectedRecord(rec);
                            }}
                            dir={display.resolvedLang === 'ar' ? 'rtl' : 'ltr'}
                            className="cursor-pointer text-start font-semibold text-[var(--mz-ink-strong)] hover:text-[var(--mz-primary)] hover:underline disabled:cursor-wait"
                          >
                            {display.text}
                          </button>
                          {showAutoArBadge && (
                            <span className="rounded border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-mod-text)] whitespace-nowrap">
                              {tr('Automatic translation', 'Traduction automatique', 'ترجمة آلية')}
                            </span>
                          )}
                        </div>
                        {lang !== 'en' && (
                          <p className="mt-0.5 text-start text-xs text-[var(--mz-muted)]">
                            <span dir="ltr" className="inline-block">{entry.en}</span>
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[var(--mz-subtle)]">
                          <span className="font-mono">#{entry.c}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatCiqualStateLabel(entry.sn, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{catLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--mz-info-text)]">
                            {tr('Reference Table', 'Table de Référence', 'جدول مرجعي')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{CIQUAL_SOURCE_NAME}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[var(--mz-mod-text)]">
                            {tr(
                              'Not yet reviewed by an expert',
                              'Pas encore révisé par un expert',
                              'لم يُراجع بعد من خبير'
                            )}
                          </span>
                          {entry.avg === 1 && (
                            <span className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-muted)]">
                              {tr(
                                'Average of several products',
                                'Moyenne de plusieurs produits',
                                'متوسط عدة منتجات'
                              )}
                            </span>
                          )}
                          {entry.pk === 1 && (
                            <span className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-muted)]">
                              {tr('Prepacked product', 'Produit préemballé', 'منتج معبأ مسبقاً')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-end font-mono text-[13px] font-medium tabular-nums">
                        {renderNutrientCell(rec, 'energy_kcal', 'kcal')}
                      </td>
                      <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                        {renderNutrientCell(rec, 'protein_g', 'g')}
                      </td>
                      <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                        {renderNutrientCell(rec, 'carbs_g', 'g')}
                      </td>
                      <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                        {renderNutrientCell(rec, 'fibre_g', 'g')}
                      </td>
                      <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                        {renderNutrientCell(rec, 'sodium_mg', 'mg')}
                      </td>
                      <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                        {renderNutrientCell(rec, 'potassium_mg', 'mg')}
                      </td>
                      <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                        {renderNutrientCell(rec, 'phosphorus_mg', 'mg')}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          {onAddFoodToDiary && (
                            <button
                              type="button"
                              disabled={!rec}
                              onClick={() => {
                                if (rec) onAddFoodToDiary(ciqualRecordToFoodItem(rec));
                              }}
                              aria-label={`${tr('Add to diary', 'Ajouter au journal', 'إضافة للمفكرة')}: ${display.text}`}
                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[var(--mz-btn-primary)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] whitespace-nowrap disabled:cursor-wait disabled:opacity-60"
                            >
                              <BookmarkPlus className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{tr('Add to diary', 'Ajouter au journal', 'إضافة للمفكرة')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!rec}
                            onClick={() => {
                              if (rec) setSelectedRecord(rec);
                            }}
                            className="shrink-0 cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)] whitespace-nowrap disabled:cursor-wait"
                          >
                            {tr('Details', 'Détails', 'التفاصيل')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav
              aria-label={tr('Ciqual table pagination', 'Pagination Ciqual', 'تنقل صفحات Ciqual')}
              className="flex flex-wrap items-center justify-between gap-3 pt-1"
            >
              <span className="text-xs text-[var(--mz-muted)] tabular-nums">
                {tr('Showing', 'Affichage', 'عرض')}{' '}
                {(safePage - 1) * CIQUAL_PAGE_SIZE + 1}–
                {Math.min(safePage * CIQUAL_PAGE_SIZE, filteredEntries.length)}{' '}
                {tr('of', 'sur', 'من')} {filteredEntries.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                  <span>{tr('Previous', 'Précédent', 'السابق')}</span>
                </button>
                <span className="font-mono text-xs tabular-nums text-[var(--mz-ink-strong)]">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>{tr('Next', 'Suivant', 'التالي')}</span>
                  <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
