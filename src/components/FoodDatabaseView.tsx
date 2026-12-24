import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookmarkPlus, ExternalLink } from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import { CiqualFoodsSection } from './CiqualFoodsSection';
import ciqualManifest from '../data/ciqual/manifest.json';
import type {
  EncyclopediaStats,
  FoodCategory,
  FoodItem,
  FoodState,
  Language,
  NutrientKey,
  NutrientRangeMap,
} from '../types/nutrition';
import {
  ClinicalMineralKey,
  formatNutrientValue,
  getClinicalMineralLabel,
  getClinicalMineralTextClass,
  getClinicalMineralTierForServing,
  getMineralTrust,
  getMineralTrustTag,
  matchesMultilingualSearch,
  MineralTrustLevel,
} from '../utils/formatters';
import {
  DataQualityBadge,
  ExtendedMicronutrientsGrid,
  MacroDistributionChart,
  ReviewProvenanceBadge,
  ScientificTooltip,
} from './ScientificComponents';

interface FoodDatabaseViewProps {
  lang: Language;
  foods: FoodItem[];
  stats: EncyclopediaStats;
  initialSelectedFood?: FoodItem | null;
  onSelectFoodDetail?: (food: FoodItem | null) => void;
  compareIds: string[];
  onToggleCompareFood: (foodId: string) => void;
  onAddFoodToRecipe: (food: FoodItem) => void;
  onAddFoodToDiary?: (food: FoodItem) => void;
  onOpenFoodInPortion: (foodId: string) => void;
  onNavigateToContact?: () => void;
}

const CATEGORIES: { id: FoodCategory | 'all'; en: string; fr: string; ar: string }[] = [
  { id: 'all', en: 'All Categories', fr: 'Toutes Catégories', ar: 'كل التصنيفات' },
  { id: 'cereals', en: 'Cereals', fr: 'Céréales', ar: 'حبوب' },
  { id: 'legumes', en: 'Legumes', fr: 'Légumes Secs', ar: 'بقوليات' },
  { id: 'vegetables', en: 'Vegetables', fr: 'Légumes', ar: 'خضروات' },
  { id: 'fruits', en: 'Fruits & Dates', fr: 'Fruits & Dattes', ar: 'فواكه وتمور' },
  { id: 'meat', en: 'Meat', fr: 'Viandes', ar: 'لحوم' },
  { id: 'fish', en: 'Fish', fr: 'Poissons', ar: 'أسماك' },
  { id: 'eggs', en: 'Eggs', fr: 'Œufs', ar: 'بيض' },
  { id: 'dairy', en: 'Dairy', fr: 'Produits Laitiers', ar: 'ألبان' },
  { id: 'beverages', en: 'Traditional Drinks', fr: 'Boissons', ar: 'مشروبات' },
  { id: 'oils', en: 'Oils & Smen', fr: 'Huiles & Smen', ar: 'زيوت وسمن' },
  { id: 'nuts', en: 'Nuts', fr: 'Fruits à Coque', ar: 'مكسرات' },
  { id: 'seeds', en: 'Seeds', fr: 'Graines', ar: 'بذور' },
  { id: 'spices', en: 'Spices', fr: 'Épices', ar: 'توابل' },
  { id: 'preserved', en: 'Preserved Foods', fr: 'Aliments Conservés', ar: 'أغذية محفوظة' },
  { id: 'packaged', en: 'Packaged', fr: 'Produits Emballés', ar: 'منتجات معلبة' },
  { id: 'breads_pastries', en: 'Breads & Pastries', fr: 'Pains', ar: 'خبز' },
  { id: 'desserts', en: 'Desserts', fr: 'Desserts', ar: 'حلويات' },
];

const NUTRIENT_OPTIONS: { key: NutrientKey; en: string; fr: string; ar: string; unit: string }[] = [
  { key: 'energyKcal', en: 'Energy', fr: 'Énergie', ar: 'الطاقة', unit: 'kcal' },
  { key: 'proteinG', en: 'Protein', fr: 'Protéines', ar: 'البروتين', unit: 'g' },
  { key: 'carbsG', en: 'Carbohydrates', fr: 'Glucides', ar: 'الكربوهيدرات', unit: 'g' },
  { key: 'fiberG', en: 'Fiber', fr: 'Fibres', ar: 'الألياف', unit: 'g' },
  { key: 'sugarG', en: 'Sugar', fr: 'Sucres', ar: 'السكريات', unit: 'g' },
  { key: 'saturatedFatG', en: 'Saturated Fat', fr: 'Graisses Saturées', ar: 'دهون مشبعة', unit: 'g' },
  { key: 'sodiumMg', en: 'Sodium', fr: 'Sodium', ar: 'الصوديوم', unit: 'mg' },
  { key: 'potassiumMg', en: 'Potassium', fr: 'Potassium', ar: 'البوتاسيوم', unit: 'mg' },
  { key: 'phosphorusMg', en: 'Phosphorus', fr: 'Phosphore', ar: 'الفوسفور', unit: 'mg' },
];

export function FoodDatabaseView({
  lang,
  foods,
  stats,
  initialSelectedFood,
  onSelectFoodDetail,
  compareIds,
  onToggleCompareFood,
  onAddFoodToRecipe,
  onAddFoodToDiary,
  onOpenFoodInPortion,
  onNavigateToContact,
}: FoodDatabaseViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [datasetTab, setDatasetTab] = useState<'plain' | 'extended'>('plain');
  const [plainSourceFilter, setPlainSourceFilter] = useState<'all' | 'algerian' | 'ciqual'>('all');
  const [ciqualCoreMatchCount, setCiqualCoreMatchCount] = useState<number>(
    ciqualManifest.imported_counts.core
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'all'>('all');
  const [stateFilter, setStateFilter] = useState<FoodState | 'all'>('all');
  const [selectedNutrient, setSelectedNutrient] = useState<NutrientKey>('proteinG');
  const [minThreshold, setMinThreshold] = useState<string>('');
  const [maxThreshold, setMaxThreshold] = useState<string>('');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [clinicalFilter, setClinicalFilter] = useState<'all' | 'low_sodium' | 'low_renal' | 'high_fiber'>('all');
  const [selectedDetail, setSelectedDetail] = useState<FoodItem | null>(initialSelectedFood ?? null);

  useEffect(() => {
    setSelectedDetail(initialSelectedFood ?? null);
  }, [initialSelectedFood]);

  const chooseDetail = (item: FoodItem | null) => {
    setSelectedDetail(item);
    onSelectFoodDetail?.(item);
  };

  const parsedMin = minThreshold.trim() !== '' ? Number(minThreshold) : null;
  const parsedMax = maxThreshold.trim() !== '' ? Number(maxThreshold) : null;
  const isRangeInvalid =
    parsedMin !== null &&
    parsedMax !== null &&
    Number.isFinite(parsedMin) &&
    Number.isFinite(parsedMax) &&
    parsedMin > parsedMax;

  const filteredFoods = useMemo(() => {
    const minVal = !isRangeInvalid ? parsedMin : null;
    const maxVal = !isRangeInvalid ? parsedMax : null;

    return foods
      .filter((item) => {
        if (category !== 'all' && item.category !== category) return false;
        if (stateFilter !== 'all' && item.state !== stateFilter) return false;
        if (query.trim()) {
          const matched = matchesMultilingualSearch(query, [
            item.name.en,
            item.name.fr,
            item.name.ar,
            item.brand ?? '',
            item.category,
            item.sourceRef,
            ...(item.alternativeNames ?? []),
          ]);
          if (!matched) return false;
        }
        if (clinicalFilter === 'low_sodium') {
          const tier = getClinicalMineralTierForServing('sodiumMg', item.per100g.sodiumMg, item.defaultServingG, item.nutrientRanges);
          if (tier !== 'low') return false;
        } else if (clinicalFilter === 'low_renal') {
          const kTier = getClinicalMineralTierForServing('potassiumMg', item.per100g.potassiumMg, item.defaultServingG, item.nutrientRanges);
          const pTier = getClinicalMineralTierForServing('phosphorusMg', item.per100g.phosphorusMg, item.defaultServingG, item.nutrientRanges);
          if (kTier !== 'low' || pTier !== 'low') return false;
        } else if (clinicalFilter === 'high_fiber') {
          if (item.per100g.fiberG === null || item.per100g.fiberG < 5) return false;
        }
        const nVal = item.per100g[selectedNutrient];
        if (minVal !== null && Number.isFinite(minVal)) {
          if (nVal === null || nVal < minVal) return false;
        }
        if (maxVal !== null && Number.isFinite(maxVal)) {
          if (nVal === null || nVal > maxVal) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = a.per100g[selectedNutrient];
        const vb = b.per100g[selectedNutrient];
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return sortDir === 'desc' ? vb - va : va - vb;
      });
  }, [foods, query, category, stateFilter, clinicalFilter, selectedNutrient, parsedMin, parsedMax, isRangeInvalid, sortDir]);

  const activeNutrientMeta = NUTRIENT_OPTIONS.find((n) => n.key === selectedNutrient)!;

  const resetAll = () => {
    setQuery('');
    setCategory('all');
    setStateFilter('all');
    setClinicalFilter('all');
    setMinThreshold('');
    setMaxThreshold('');
  };

  const renderCellValue = (
    value: number | null,
    decimals: number,
    unit: string,
    servingSizeG: number,
    mineral?: ClinicalMineralKey,
    nutrientRanges?: NutrientRangeMap,
    trust?: MineralTrustLevel
  ) => {
    if (value === null) {
      return (
        <span className="font-sans text-xs font-normal text-[var(--mz-subtle)]">
          {formatNutrientValue(null, decimals, lang)}
        </span>
      );
    }
    const tier = mineral ? getClinicalMineralTierForServing(mineral, value, servingSizeG, nutrientRanges) : null;
    const toneClass = tier ? `font-semibold ${getClinicalMineralTextClass(tier)}` : 'text-[var(--mz-ink)]';
    const title = tier
      ? tr(
          `${getClinicalMineralLabel(tier, 'en')} per ${servingSizeG} g serving`,
          `${getClinicalMineralLabel(tier, 'fr')} par portion de ${servingSizeG} g`,
          `${getClinicalMineralLabel(tier, 'ar')} لكل حصة ${servingSizeG} غ`
        )
      : undefined;
    const showTrustTag = trust === 'estimated' || trust === 'calculated';
    const trustAria =
      trust === 'estimated'
        ? tr(
            'Estimated value — verify with lab or recipe source',
            'Valeur estimée — à vérifier avec une source de référence',
            'قيمة تقديرية — يرجى التحقق من مصدر مرجعي'
          )
        : trust === 'calculated'
        ? tr(
            'Calculated from ingredients',
            'Calculé à partir des ingrédients',
            'محسوب من المكونات'
          )
        : undefined;

    return (
      <span className={`inline-flex items-baseline gap-1 whitespace-nowrap ${toneClass}`} title={title}>
        <span>
          {formatNutrientValue(value, decimals, lang)}
          <span className="ms-0.5 text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
        </span>
        {showTrustTag && trust && (
          <span
            aria-label={trustAria}
            title={trustAria}
            className="font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2"
          >
            {getMineralTrustTag(trust, lang)}
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[var(--mz-border)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="break-words font-display text-2xl font-bold leading-tight tracking-tight text-[var(--mz-ink-strong)] sm:text-3xl lg:text-4xl">
            {tr(
              'General Food Composition & Encyclopedia Database',
              'Table de Composition Alimentaire & Encyclopédie',
              'قاعدة بيانات تركيب الأغذية والموسوعة الجزائرية'
            )}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--mz-muted)]">
            {tr(
              'Reference values per 100 g strictly separating raw from cooked foods, distinguishing laboratory measurements from calculated/estimated values, and displaying unverified data as Unavailable.',
              'Valeurs pour 100 g séparant strictement cru et cuit, distinguant mesures de laboratoire et estimations, et affichant « Non disponible » si une donnée manque.',
              'قيم مرجعية لكل 100 غ تفصل بين النيء والمطبوخ، وتميّز بين القياسات المخبرية والتقديرات، مع عرض القيم غير الموثقة كـ«غير متوفر».'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start">
          <p className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-[11px] font-medium text-[var(--mz-muted)]">
            {t.dataSourceNote}
          </p>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <div
              data-testid="raw-cooked-filter-group"
              className={`inline-flex rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5 ${
                datasetTab === 'extended' ? 'opacity-60' : ''
              }`}
              role="group"
              aria-label={tr('Raw or cooked filter', 'Filtre cru ou cuit', 'تصفية نيء أو مطبوخ')}
              aria-disabled={datasetTab === 'extended'}
              title={
                datasetTab === 'extended'
                  ? tr(
                      'Raw/Cooked filter applies to plain foods only',
                      'Le filtre Cru/Cuit s’applique uniquement aux aliments simples',
                      'تصفية نيء/مطبوخ تنطبق على الأطعمة الأساسية فقط'
                    )
                  : undefined
              }
            >
              {(['all', 'raw', 'cooked'] as const).map((st) => {
                const isDisabled = datasetTab === 'extended';
                const active = !isDisabled && stateFilter === st;
                const label =
                  st === 'all'
                    ? tr('All States', 'Tous', 'الكل')
                    : st === 'raw'
                    ? t.rawState
                    : t.cookedState;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      if (!isDisabled) setStateFilter(st);
                    }}
                    aria-pressed={active}
                    className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      isDisabled
                        ? 'cursor-not-allowed text-[var(--mz-subtle)]'
                        : active
                        ? 'cursor-pointer bg-[var(--mz-surface)] text-[var(--mz-primary)] shadow-xs'
                        : 'cursor-pointer text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {datasetTab === 'extended' && (
              <p
                data-testid="raw-cooked-disabled-note"
                className="max-w-xs text-[11px] leading-snug text-[var(--mz-subtle)] sm:text-end"
              >
                {tr(
                  'Applies to plain foods only (most processed & composite foods have no raw/cooked state).',
                  'S’applique uniquement aux aliments simples (la plupart des aliments transformés et composés n’ont pas d’état cru/cuit).',
                  'ينطبق على الأطعمة الأساسية فقط (معظم الأطعمة المصنعة والمركبة ليس لها حالة نيئة/مطبوخة).'
                )}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Primary Dataset Tabs: Plain foods (Core) vs Processed & composite foods (Extended) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={tr('Food dataset sections', 'Sections de la base alimentaire', 'أقسام قاعدة البيانات')}
          className="inline-flex flex-wrap rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-1"
        >
          <button
            type="button"
            role="tab"
            data-testid="tab-plain-foods"
            aria-selected={datasetTab === 'plain'}
            onClick={() => setDatasetTab('plain')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              datasetTab === 'plain'
                ? 'bg-[var(--mz-surface)] text-[var(--mz-primary)] shadow-xs'
                : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {tr(
              `Plain foods (${foods.length + ciqualManifest.imported_counts.core})`,
              `Aliments simples (${foods.length + ciqualManifest.imported_counts.core})`,
              `الأطعمة الأساسية (${foods.length + ciqualManifest.imported_counts.core})`
            )}
          </button>
          <button
            type="button"
            role="tab"
            data-testid="tab-extended-foods"
            aria-selected={datasetTab === 'extended'}
            onClick={() => setDatasetTab('extended')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              datasetTab === 'extended'
                ? 'bg-[var(--mz-surface)] text-[var(--mz-primary)] shadow-xs'
                : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {tr(
              `Processed & composite foods (${ciqualManifest.imported_counts.extended})`,
              `Aliments transformés et composés (${ciqualManifest.imported_counts.extended})`,
              `الأطعمة المصنعة والمركبة (${ciqualManifest.imported_counts.extended})`
            )}
          </button>
        </div>

        {datasetTab === 'plain' && (
          <div
            role="group"
            aria-label={tr('Plain food source filter', 'Filtrer par source', 'تصفية حسب المصدر')}
            className="inline-flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                ['all', tr('All Plain Foods', 'Tous', 'كل الأساسية')],
                ['algerian', tr(`Existing Catalog (${foods.length})`, `Catalogue existant (${foods.length})`, `الفهرس الحالي (${foods.length})`)],
                ['ciqual', tr(`Ciqual 2025 Core (${ciqualManifest.imported_counts.core})`, `Ciqual 2025 (${ciqualManifest.imported_counts.core})`, `Ciqual 2025 (${ciqualManifest.imported_counts.core})`)],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPlainSourceFilter(id)}
                aria-pressed={plainSourceFilter === id}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                  plainSourceFilter === id
                    ? 'border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]'
                    : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Extended (Processed & Composite Foods) Tab */}
      {datasetTab === 'extended' && (
        <div className="space-y-5">
          <div className="mz-card p-5">
            <label htmlFor="ciqual-extended-search-input" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Search processed & composite foods (EN / FR / AR)', 'Rechercher (EN / FR / AR)', 'البحث في الأطعمة المصنعة والمركبة')}
            </label>
            <input
              id="ciqual-extended-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:border-[var(--mz-primary)] focus:bg-[var(--mz-surface)] focus:outline-none"
            />
          </div>
          <CiqualFoodsSection
            lang={lang}
            tier="extended"
            query={query}
            onClearQuery={() => setQuery('')}
            onNavigateToContact={onNavigateToContact}
            onAddFoodToDiary={onAddFoodToDiary}
          />
        </div>
      )}

      {/* Selected Food Moisture, Provenance & Chart Detail Card (Existing Catalog) */}
      {datasetTab === 'plain' && selectedDetail && (
        <section className="mz-animate-in mz-card space-y-4 border-[var(--mz-primary-border)] p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--mz-border)] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mz-subtle)]">
                <span
                  className={
                    selectedDetail.state === 'raw'
                      ? 'font-semibold text-[var(--mz-good-text)]'
                      : 'font-semibold text-[var(--mz-accent-text)]'
                  }
                >
                  {selectedDetail.state === 'raw' ? t.rawState : t.cookedState}
                </span>
                <span aria-hidden="true">·</span>
                <DataQualityBadge origin={selectedDetail.dataOrigin} lang={lang} />
                {selectedDetail.specificationConfirmed === false &&
                  selectedDetail.dataOrigin !== 'research_needed' &&
                  selectedDetail.proxyFor && (
                    <span
                      data-testid="food-detail-proxy-tag"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--mz-mod-text)]"
                      title={pickText(selectedDetail.proxyFor, lang)}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{tr('Proxy value', 'Valeur proxy', 'قيمة تقريبية')}</span>
                    </span>
                  )}
                <span aria-hidden="true">·</span>
                <span>{selectedDetail.sourceRef}</span>
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-[var(--mz-ink-strong)]">
                {pickText(selectedDetail.name, lang)}
              </h2>
              {selectedDetail.alternativeNames && selectedDetail.alternativeNames.length > 0 && (
                <p className="mt-0.5 text-xs text-[var(--mz-muted)]">
                  {tr('Alternative names:', 'Autres noms :', 'أسماء بديلة:')}{' '}
                  {selectedDetail.alternativeNames.join(' · ')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => chooseDetail(null)}
                className="cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)]"
              >
                {tr('Close', 'Fermer', 'إغلاق')}
              </button>
            </div>
          </div>
          {selectedDetail.dataOrigin === 'research_needed' && (
            <div
              role="status"
              className="rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-xs font-medium text-[var(--mz-high-text)]"
            >
              {t.researchInProgress} — {t.researchExcludedWarning}
            </div>
          )}
          {selectedDetail.specification && selectedDetail.specificationConfirmed === false && (
            <div
              role="alert"
              data-testid="food-specification-warning"
              className="flex items-start gap-2 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-xs text-[var(--mz-high-text)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {tr(
                    'Source Reference Mismatch / Unconfirmed Specification',
                    'Divergence de Référence Source / Spécification Non Confirmée',
                    'تعارض في المرجع / مواصفات غير مؤكدة'
                  )}
                </p>
                <p className="mt-0.5">{pickText(selectedDetail.specification, lang)}</p>
                {selectedDetail.proxyFor && (
                  <p className="mt-1 font-medium">{pickText(selectedDetail.proxyFor, lang)}</p>
                )}
              </div>
            </div>
          )}
          {selectedDetail.specification && selectedDetail.specificationConfirmed !== false && (
            <div
              data-testid="food-specification-box"
              className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--mz-ink)]"
            >
              <span className="font-semibold text-[var(--mz-ink-strong)]">
                {tr('Food Specification:', 'Spécification de l’aliment :', 'مواصفة الغذاء:')}{' '}
              </span>
              <span>{pickText(selectedDetail.specification, lang)}</span>
            </div>
          )}
          <p className="text-sm leading-relaxed text-[var(--mz-ink)]">
            {pickText(selectedDetail.moistureYieldNote, lang)}
          </p>
          <MacroDistributionChart
            profile={selectedDetail.per100g}
            servingSizeG={selectedDetail.defaultServingG}
            lang={lang}
          />
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums text-[var(--mz-ink)]">
            <span>{pickText(selectedDetail.servingLabel, lang)}</span>
            <span>
              <span className="text-[var(--mz-subtle)]">Sat Fat:</span>{' '}
              {formatNutrientValue(selectedDetail.per100g.saturatedFatG, 1, lang, 'g/100g')}
            </span>
            <span>
              <span className="text-[var(--mz-subtle)]">Sugar:</span>{' '}
              {formatNutrientValue(selectedDetail.per100g.sugarG, 1, lang, 'g/100g')}
            </span>
            <span>
              <span className="text-[var(--mz-subtle)]">Ca:</span>{' '}
              {formatNutrientValue(selectedDetail.per100g.calciumMg, 0, lang, 'mg/100g')}
            </span>
            <span>
              <span className="text-[var(--mz-subtle)]">Fe:</span>{' '}
              {formatNutrientValue(selectedDetail.per100g.ironMg, 2, lang, 'mg/100g')}
            </span>
            <span>
              <span className="text-[var(--mz-subtle)]">Vit C:</span>{' '}
              {formatNutrientValue(selectedDetail.per100g.vitaminCMg, 1, lang, 'mg/100g')}
            </span>
          </div>
          <ReviewProvenanceBadge
            review={selectedDetail.review}
            sourceUrl={selectedDetail.sourceUrl}
            lang={lang}
          />
          <ExtendedMicronutrientsGrid
            extendedNutrients={selectedDetail.extendedNutrients}
            nutrientRanges={selectedDetail.nutrientRanges}
            lang={lang}
          />
        </section>
      )}

      {/* Existing Catalog Filters & Table */}
      {datasetTab === 'plain' && (
        <>
          {plainSourceFilter !== 'ciqual' && (
            <>
      {/* Nutrient Quick Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--mz-subtle)]">
          {tr('Nutrient Filters:', 'Filtres nutritionnels :', 'تصفية حسب المغذيات:')}
        </span>
        {(
          [
            ['all', tr('All Foods', 'Tous', 'كل الأغذية')],
            ['low_sodium', tr('Low sodium', 'Pauvre en sodium', 'منخفض الصوديوم')],
            ['low_renal', tr('Low potassium & phosphorus', 'Faible en potassium et phosphore', 'منخفض البوتاسيوم والفوسفور')],
            ['high_fiber', tr('High fiber (≥5 g/100 g)', 'Riche en fibres (≥5 g/100 g)', 'غني بالألياف (\u2066≥5\u2069 غ/100 غ)')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setClinicalFilter(id)}
            aria-pressed={clinicalFilter === id}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              clinicalFilter === id
                ? 'border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]'
                : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
            </>
          )}

          {/* Multi-Facet Search & Numeric Value Filters */}
          <section className="mz-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-6">
            <div className={plainSourceFilter === 'ciqual' ? 'sm:col-span-2 lg:col-span-6' : 'lg:col-span-2'}>
              <label htmlFor="food-search-input" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Name, Alias, or Brand', 'Nom, Synonyme ou Marque', 'الاسم، الهجاء البديل أو العلامة')}
              </label>
              <input
                id="food-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="mt-1.5 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:border-[var(--mz-primary)] focus:bg-[var(--mz-surface)] focus:outline-none"
              />
            </div>

            {plainSourceFilter !== 'ciqual' && (
              <>
            <div>
              <label htmlFor="food-category-select" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Category', 'Catégorie', 'التصنيف')}
              </label>
              <select
                id="food-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory | 'all')}
                className="mt-1.5 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:bg-[var(--mz-surface)] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="food-nutrient-select" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Nutrient Focus', 'Trier par Nutriment', 'الترتيب حسب المغذي')}
              </label>
              <select
                id="food-nutrient-select"
                value={selectedNutrient}
                onChange={(e) => setSelectedNutrient(e.target.value as NutrientKey)}
                className="mt-1.5 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:bg-[var(--mz-surface)] focus:outline-none"
              >
                {NUTRIENT_OPTIONS.map((n) => (
                  <option key={n.key} value={n.key}>
                    {n[lang]} ({n.unit})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="food-min-input" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {lang === 'ar'
                  ? `الحد الأدنى (${activeNutrientMeta.unit})`
                  : `Min (${activeNutrientMeta.unit}/100g)`}
              </label>
              <input
                id="food-min-input"
                type="number"
                min="0"
                step="any"
                value={minThreshold}
                onChange={(e) => setMinThreshold(e.target.value)}
                placeholder="0"
                aria-invalid={isRangeInvalid}
                className={`mt-1.5 w-full rounded-xl border bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:bg-[var(--mz-surface)] focus:outline-none ${
                  isRangeInvalid
                    ? 'border-[var(--mz-high-border)] focus:border-[var(--mz-high-border)]'
                    : 'border-[var(--mz-border)] focus:border-[var(--mz-primary)]'
                }`}
              />
            </div>

            <div>
              <label htmlFor="food-max-input" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {lang === 'ar'
                  ? `الحد الأقصى (${activeNutrientMeta.unit})`
                  : `Max (${activeNutrientMeta.unit}/100g)`}
              </label>
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  id="food-max-input"
                  type="number"
                  min="0"
                  step="any"
                  value={maxThreshold}
                  onChange={(e) => setMaxThreshold(e.target.value)}
                  placeholder="∞"
                  aria-invalid={isRangeInvalid}
                  className={`w-full rounded-xl border bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:bg-[var(--mz-surface)] focus:outline-none ${
                    isRangeInvalid
                      ? 'border-[var(--mz-high-border)] focus:border-[var(--mz-high-border)]'
                      : 'border-[var(--mz-border)] focus:border-[var(--mz-primary)]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                  aria-label={tr('Toggle sort direction', 'Inverser l’ordre de tri', 'عكس اتجاه الترتيب')}
                  className="cursor-pointer rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-2 font-mono text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
                >
                  {sortDir === 'desc' ? '↓' : '↑'}
                </button>
              </div>
            </div>
              </>
            )}
          </section>

          {plainSourceFilter !== 'ciqual' && isRangeInvalid && (
            <div
              role="alert"
              data-testid="nutrient-range-error"
              className="flex items-start gap-2 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] px-4 py-3 text-xs font-medium text-[var(--mz-high-text)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  'Minimum value cannot be greater than maximum value. Range filter was not applied.',
                  'La valeur minimale ne peut pas être supérieure à la valeur maximale. Le filtre de plage n’a pas été appliqué.',
                  'لا يمكن أن يكون الحد الأدنى أكبر من الحد الأقصى. لم يُطبَّق مرشح النطاق.'
                )}
              </span>
            </div>
          )}

          {plainSourceFilter !== 'ciqual' && (
            <>
          {/* Clinical Mineral Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mz-subtle)]">
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-medium text-[var(--mz-muted)]">
                {tr(
                  'Electrolyte & mineral tier per standard serving (Na · K · P):',
                  'Niveau électrolytique par portion standard (Na · K · P) :',
                  'مستوى المعادن لكل حصة قياسية (Na · K · P):'
                )}
              </span>
              <span className="font-semibold text-[var(--mz-good-text)]">
                {getClinicalMineralLabel('low', lang)}
              </span>
              <span className="font-semibold text-[var(--mz-mod-text)]">
                {getClinicalMineralLabel('moderate', lang)}
              </span>
              <span className="font-semibold text-[var(--mz-high-text)]">
                {getClinicalMineralLabel('high', lang)}
              </span>
            </p>
            <span data-testid="food-db-count" className="tabular-nums">
              <bdi dir="ltr">{filteredFoods.length}</bdi> {tr('entries', 'entrées', 'سجلات')}
            </span>
          </div>

          {/* Sticky-Header Zebra Food Composition Table */}
          {filteredFoods.length === 0 ? (
            plainSourceFilter === 'algerian' || ciqualCoreMatchCount === 0 ? (
              <div className="mz-card p-10 text-center space-y-2">
                <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
                  {tr('No matching foods', 'Aucun aliment correspondant', 'لا توجد أطعمة مطابقة')}
                </h2>
                <p className="text-sm text-[var(--mz-muted)]">{t.noResultsBody}</p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={resetAll}
                    className="cursor-pointer rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
                  >
                    {t.clearFilters}
                  </button>
                  {onNavigateToContact && (
                    <button
                      type="button"
                      onClick={onNavigateToContact}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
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
            ) : null
          ) : (
            <div className="mz-card max-h-[70vh] overflow-auto">
              <table className="mz-table w-full text-left text-sm rtl:text-right">
                <thead className="text-xs font-semibold">
                  <tr>
                    <th className="px-4 py-3.5">
                      {tr('Food, State & Provenance', 'Aliment, État & Origine', 'الغذاء، الحالة والمصدر')}
                    </th>
                    <th className="px-3 py-3.5 text-end">
                      {tr('Energy', 'Énergie', 'الطاقة')}
                    </th>
                    <th className="px-3 py-3.5 text-end">{tr('Protein', 'Prot.', 'بروتين')}</th>
                    <th className="px-3 py-3.5 text-end">{tr('Carbs', 'Gluc.', 'كربو')}</th>
                    <th className="px-3 py-3.5 text-end">{tr('Fiber', 'Fibres', 'ألياف')}</th>
                    <th className="px-3 py-3.5 text-end">
                      <span>Na</span>
                      <ScientificTooltip
                        term={tr('Sodium (Na)', 'Sodium (Na)', 'الصوديوم (Na)')}
                        explanation={tr(
                          'WHO daily limit: 2,000 mg. Standard serving tiers: Low <=140 mg, Moderate 141–500 mg, High >500 mg per serving.',
                          'Limite OMS : 2 000 mg/j. Seuils par portion : Bas ≤140 mg, Modéré 141–500 mg, Élevé >500 mg par portion.',
                          'الحد اليومي لمنظمة الصحة العالمية: 2000 مغ. المستويات للحصة: منخفض \u2066≤140\u2069 مغ، متوسط \u2066141–500\u2069 مغ، مرتفع \u2066>500\u2069 مغ لكل حصة.'
                        )}
                      />
                    </th>
                    <th className="px-3 py-3.5 text-end">
                      <span>K</span>
                      <ScientificTooltip
                        term={tr('Potassium (K)', 'Potassium (K)', 'البوتاسيوم (K)')}
                        explanation={tr(
                          'Boiling/soaking leaches soluble potassium. Serving tiers: Low <=200 mg, Moderate 201–400 mg, High >400 mg per serving.',
                          'Le trempage et la cuisson à l’eau réduisent le potassium soluble. Seuils par portion : Bas ≤200 mg, Modéré 201–400 mg, Élevé >400 mg par portion.',
                          'النقع والسلق يقللان البوتاسيوم الذائب. مستويات الحصة: منخفض \u2066≤200\u2069 مغ، متوسط \u2066201–400\u2069 مغ، مرتفع \u2066>400\u2069 مغ لكل حصة.'
                        )}
                      />
                    </th>
                    <th className="px-3 py-3.5 text-end">
                      <span>P</span>
                      <ScientificTooltip
                        term={tr('Phosphorus (P)', 'Phosphore (P)', 'الفوسفور (P)')}
                        explanation={tr(
                          'Standard serving thresholds: Low <=100 mg, Moderate 101–200 mg, High >200 mg per serving.',
                          'Seuils par portion standard : Bas ≤100 mg, Modéré 101–200 mg, Élevé >200 mg par portion.',
                          'عتبات الحصة القياسية: منخفض \u2066≤100\u2069 مغ، متوسط \u2066101–200\u2069 مغ، مرتفع \u2066>200\u2069 مغ لكل حصة.'
                        )}
                      />
                    </th>
                    <th className="px-4 py-3.5 text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--mz-border)]">
                  {filteredFoods.map((item) => {
                    const compared = compareIds.includes(`food:${item.id}`);
                    const catObj = CATEGORIES.find((c) => c.id === item.category);
                    return (
                      <tr key={item.id}>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => chooseDetail(item)}
                            className="cursor-pointer text-start font-semibold text-[var(--mz-ink-strong)] hover:text-[var(--mz-primary)] hover:underline"
                          >
                            {pickText(item.name, lang)}
                          </button>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--mz-subtle)]">
                            <span
                              className={
                                item.state === 'raw'
                                  ? 'font-semibold text-[var(--mz-good-text)]'
                                  : 'font-semibold text-[var(--mz-accent-text)]'
                              }
                            >
                              {item.state === 'raw' ? t.rawState : t.cookedState}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{catObj ? catObj[lang] : item.category}</span>
                            <span aria-hidden="true">·</span>
                            <DataQualityBadge origin={item.dataOrigin} lang={lang} />
                            {item.specificationConfirmed === false &&
                              item.dataOrigin !== 'research_needed' &&
                              item.proxyFor && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    data-testid="food-proxy-tag"
                                    className="inline-flex items-center gap-1 font-semibold text-[var(--mz-mod-text)]"
                                    title={pickText(item.proxyFor, lang)}
                                  >
                                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span>{tr('Proxy value', 'Valeur proxy', 'قيمة تقريبية')}</span>
                                  </span>
                                </>
                              )}
                            {item.brand && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {lang === 'en'
                                    ? item.brand
                                    : (
                                        {
                                          'Standard Reference Dairy (UHT 1.5%)': {
                                            fr: 'Lait de référence standard (UHT 1,5 %)',
                                            ar: 'حليب مرجعي قياسي (1.5%)',
                                          },
                                          'Standard Plain Fermented Yogurt': {
                                            fr: 'Yaourt nature fermenté standard',
                                            ar: 'ياغورت طبيعي مخمر قياسي',
                                          },
                                          'Documented Standard 28% Tomato Concentrate (Salted)': {
                                            fr: 'Concentré de tomate standard 28 % (salé)',
                                            ar: 'معجون طماطم قياسي 28% (مملح)',
                                          },
                                          'Documented Mediterranean Canned Sardines': {
                                            fr: 'Sardines méditerranéennes en conserve',
                                            ar: 'سردين متوسطي معلب موثّق',
                                          },
                                        } as Record<string, { fr: string; ar: string }>
                                      )[item.brand]?.[lang] ?? item.brand}
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] font-medium tabular-nums">
                          {renderCellValue(item.per100g.energyKcal, 0, 'kcal', item.defaultServingG)}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.proteinG, 1, 'g', item.defaultServingG)}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.carbsG, 1, 'g', item.defaultServingG)}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.fiberG, 1, 'g', item.defaultServingG)}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.sodiumMg, 0, 'mg', item.defaultServingG, 'sodiumMg', item.nutrientRanges)}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(
                            item.per100g.potassiumMg,
                            0,
                            'mg',
                            item.defaultServingG,
                            'potassiumMg',
                            item.nutrientRanges,
                            getMineralTrust(item).potassiumMg
                          )}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(
                            item.per100g.phosphorusMg,
                            0,
                            'mg',
                            item.defaultServingG,
                            'phosphorusMg',
                            item.nutrientRanges,
                            getMineralTrust(item).phosphorusMg
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleCompareFood(`food:${item.id}`)}
                              aria-label={`${compared ? t.removeFromCompare : t.addToCompare} ${pickText(item.name, lang)}`}
                              className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                                compared
                                  ? 'border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]'
                                  : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:bg-[var(--mz-surface-subtle)]'
                              }`}
                            >
                              {compared ? t.addedToCompare : t.addToCompare}
                            </button>
                            {onAddFoodToDiary && (
                              <button
                                type="button"
                                onClick={() => onAddFoodToDiary(item)}
                                aria-label={`${tr('Add to diary', 'Ajouter au journal', 'إضافة للمفكرة')}: ${pickText(item.name, lang)}`}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[var(--mz-btn-primary)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] whitespace-nowrap"
                              >
                                <BookmarkPlus className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{tr('Add to diary', 'Ajouter au journal', 'إضافة للمفكرة')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onAddFoodToRecipe(item)}
                              aria-label={`${t.useInRecipe}: ${pickText(item.name, lang)}`}
                              className="shrink-0 cursor-pointer rounded-lg border border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--mz-primary)] hover:bg-[var(--mz-primary)] hover:text-white whitespace-nowrap"
                            >
                              {t.useInRecipe}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenFoodInPortion(item.id)}
                              aria-label={`${t.openInPortionCalc}: ${pickText(item.name, lang)}`}
                              className="shrink-0 cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary-border)] whitespace-nowrap"
                            >
                              {t.openInPortionCalc}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
            </>
          )}

          {plainSourceFilter !== 'algerian' && (
            <CiqualFoodsSection
              lang={lang}
              tier="core"
              query={query}
              stateFilter={stateFilter}
              onClearQuery={resetAll}
              onNavigateToContact={onNavigateToContact}
              onMatchCountChange={setCiqualCoreMatchCount}
              onAddFoodToDiary={onAddFoodToDiary}
            />
          )}
        </>
      )}
    </div>
  );
}
