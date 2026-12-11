import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calculator, Search, Utensils, Database, X, ArrowRight } from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import { SCIENTIFIC_LIBRARY } from '../data/scientificLibrary';
import { AlgerianDish, FoodItem, Language } from '../types/nutrition';
import { formatNutrientValue, normalizeFoodTerm } from '../utils/formatters';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  onSelectDish: (dish: AlgerianDish) => void;
  onSelectFood: (food: FoodItem) => void;
  onOpenCalculator: () => void;
  onOpenLibrary: () => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  lang,
  dishes,
  foods,
  onSelectDish,
  onSelectFood,
  onOpenCalculator,
  onOpenLibrary,
}: GlobalSearchModalProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      const id = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const qRaw = query.trim().toLowerCase();
    const qNorm = normalizeFoodTerm(query);

    if (!qRaw) {
      return {
        dishes: dishes.slice(0, 4),
        foods: foods.slice(0, 4),
        refs: SCIENTIFIC_LIBRARY.slice(0, 2),
      };
    }

    const matchDish = dishes
      .filter((d) => {
        const hay = [
          d.name.en,
          d.name.fr,
          d.name.ar,
          d.region.en,
          d.region.fr,
          d.region.ar,
          ...(d.alternativeNames ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(qRaw) || (qNorm && normalizeFoodTerm(hay).includes(qNorm));
      })
      .slice(0, 6);

    const matchFood = foods
      .filter((f) => {
        const hay = [
          f.name.en,
          f.name.fr,
          f.name.ar,
          f.brand ?? '',
          f.category,
          ...(f.alternativeNames ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(qRaw) || (qNorm && normalizeFoodTerm(hay).includes(qNorm));
      })
      .slice(0, 6);

    const matchRefs = SCIENTIFIC_LIBRARY.filter((r) => {
      const hay = [r.title, r.organization, r.authors, pickText(r.clinicalTopic, lang)]
        .join(' ')
        .toLowerCase();
      return hay.includes(qRaw);
    }).slice(0, 3);

    return { dishes: matchDish, foods: matchFood, refs: matchRefs };
  }, [query, dishes, foods, lang]);

  if (!open) return null;

  const totalHits = results.dishes.length + results.foods.length + results.refs.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.globalSearchLabel}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--mz-backdrop)] p-4 pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="mz-animate-in w-full max-w-2xl overflow-hidden mz-card shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 border-b border-[var(--mz-border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
          <label htmlFor="global-search-input" className="sr-only">
            {t.globalSearchLabel}
          </label>
          <input
            ref={inputRef}
            id="global-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(
              'Search Algerian dishes, raw/cooked foods, spellings (Matlou3, Chamia), or references...',
              'Rechercher plats, aliments crus/cuits, orthographes ou références...',
              'ابحث عن الأطباق، الأغذية النيئة/المطبوخة، الهجاء البديل، أو المراجع...'
            )}
            className="w-full bg-transparent text-sm text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close search', 'Fermer la recherche', 'إغلاق البحث')}
            className="rounded p-1.5 text-[var(--mz-muted)] hover:bg-[var(--mz-surface-hover)] hover:text-[var(--mz-ink-strong)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results Body */}
        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {totalHits === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-[var(--mz-ink-strong)]">{t.noResultsTitle}</p>
              <p className="mt-1 text-xs text-[var(--mz-muted)]">{t.noResultsBody}</p>
            </div>
          ) : (
            <>
              {results.dishes.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Algerian Dishes & Regional Heritage', 'Plats Algériens', 'الأطباق الجزائرية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.dishes.map((dish) => (
                      <button
                        key={dish.id}
                        type="button"
                        onClick={() => {
                          onSelectDish(dish);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Utensils className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">
                              {pickText(dish.name, lang)}
                            </p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {pickText(dish.region, lang)} ·{' '}
                              {formatNutrientValue(dish.per100g.energyKcal, 0, lang, 'kcal/100g')}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.foods.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Food Composition Database (Raw / Cooked)', 'Table de Composition', 'قاعدة تركيب الأغذية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.foods.map((food) => (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() => {
                          onSelectFood(food);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Database className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">
                              {pickText(food.name, lang)}
                            </p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {food.state === 'raw' ? t.rawState : t.cookedState} ·{' '}
                              {formatNutrientValue(food.per100g.energyKcal, 0, lang, 'kcal/100g')}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.refs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Scientific References', 'Références Scientifiques', 'المراجع العلمية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.refs.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          onOpenLibrary();
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <BookOpen className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">{r.title}</p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {r.organization} · {r.publicationYear}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Quick Shortcuts Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2.5 text-xs text-[var(--mz-muted)]">
          <button
            type="button"
            onClick={() => {
              onOpenCalculator();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--mz-primary)] hover:underline"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.heroActionCalculators}</span>
          </button>
          <span className="font-mono text-[11px]">ESC {tr('to close', 'pour fermer', 'للإغلاق')}</span>
        </div>
      </div>
    </div>
  );
}
