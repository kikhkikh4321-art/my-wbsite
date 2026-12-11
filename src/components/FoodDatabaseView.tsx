import { useEffect, useMemo, useState } from 'react';
import { pickText, UI_TEXT } from '../i18n/translations';
import {
  AlgerianDish,
  ApprovalStatus,
  EncyclopediaStats,
  FoodCategory,
  FoodItem,
  FoodState,
  Language,
  NutrientKey,
} from '../types/nutrition';
import {
  ClinicalMineralKey,
  formatNutrientValue,
  getClinicalMineralLabel,
  getClinicalMineralTextClass,
  getClinicalMineralTier,
  normalizeFoodTerm,
} from '../utils/formatters';
import { EncyclopediaAdminPanel } from './EncyclopediaAdminPanel';
import {
  DataQualityBadge,
  MacroDistributionChart,
  ScientificTooltip,
} from './ScientificComponents';

interface FoodDatabaseViewProps {
  lang: Language;
  foods: FoodItem[];
  allDishes: AlgerianDish[];
  allFoods: FoodItem[];
  stats: EncyclopediaStats;
  subMode: 'table' | 'admin';
  initialSelectedFood?: FoodItem | null;
  onChangeSubMode: (mode: 'table' | 'admin') => void;
  compareIds: string[];
  onToggleCompareFood: (foodId: string) => void;
  onAddFoodToRecipe: (food: FoodItem) => void;
  onOpenFoodInPortion: (foodId: string) => void;
  onAddCustomDish: (dish: AlgerianDish) => void;
  onAddCustomFood: (food: FoodItem) => void;
  onBatchImportFoods: (foods: FoodItem[]) => void;
  onSetApprovalStatus: (key: string, status: ApprovalStatus) => void;
  onDeleteCustomRecord: (kind: 'dish' | 'food', id: string) => void;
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
  allDishes,
  allFoods,
  stats,
  subMode,
  initialSelectedFood,
  onChangeSubMode,
  compareIds,
  onToggleCompareFood,
  onAddFoodToRecipe,
  onOpenFoodInPortion,
  onAddCustomDish,
  onAddCustomFood,
  onBatchImportFoods,
  onSetApprovalStatus,
  onDeleteCustomRecord,
}: FoodDatabaseViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'all'>('all');
  const [stateFilter, setStateFilter] = useState<FoodState | 'all'>('all');
  const [selectedNutrient, setSelectedNutrient] = useState<NutrientKey>('proteinG');
  const [minThreshold, setMinThreshold] = useState<string>('');
  const [maxThreshold, setMaxThreshold] = useState<string>('');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [selectedDetail, setSelectedDetail] = useState<FoodItem | null>(initialSelectedFood ?? null);

  useEffect(() => {
    if (initialSelectedFood) {
      setSelectedDetail(initialSelectedFood);
    }
  }, [initialSelectedFood]);

  const filteredFoods = useMemo(() => {
    const qRaw = query.trim().toLowerCase();
    const qNorm = normalizeFoodTerm(query);
    const minVal = minThreshold.trim() !== '' ? Number(minThreshold) : null;
    const maxVal = maxThreshold.trim() !== '' ? Number(maxThreshold) : null;

    return foods
      .filter((item) => {
        if (category !== 'all' && item.category !== category) return false;
        if (stateFilter !== 'all' && item.state !== stateFilter) return false;
        if (qRaw) {
          const hay = [
            item.name.en,
            item.name.fr,
            item.name.ar,
            item.brand ?? '',
            item.category,
            item.sourceRef,
            ...(item.alternativeNames ?? []),
          ]
            .join(' ')
            .toLowerCase();
          const hayNorm = normalizeFoodTerm(hay);
          if (!hay.includes(qRaw) && !(qNorm && hayNorm.includes(qNorm))) return false;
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
  }, [foods, query, category, stateFilter, selectedNutrient, minThreshold, maxThreshold, sortDir]);

  const activeNutrientMeta = NUTRIENT_OPTIONS.find((n) => n.key === selectedNutrient)!;

  const resetAll = () => {
    setQuery('');
    setCategory('all');
    setStateFilter('all');
    setMinThreshold('');
    setMaxThreshold('');
  };

  const renderCellValue = (
    value: number | null,
    decimals: number,
    unit: string,
    mineral?: ClinicalMineralKey
  ) => {
    if (value === null) {
      return (
        <span className="font-sans text-xs font-normal text-[var(--mz-subtle)]">
          {formatNutrientValue(null, decimals, lang)}
        </span>
      );
    }
    const tier = mineral ? getClinicalMineralTier(mineral, value) : null;
    const toneClass = tier ? `font-semibold ${getClinicalMineralTextClass(tier)}` : 'text-[var(--mz-ink)]';
    const title = tier
      ? tr(
          `${getClinicalMineralLabel(tier, 'en')} relative density per 100 g`,
          `Densité relative ${getClinicalMineralLabel(tier, 'fr').toLowerCase()} pour 100 g`,
          `كثافة نسبية ${getClinicalMineralLabel(tier, 'ar')} لكل 100 غ`
        )
      : undefined;

    return (
      <span className={`whitespace-nowrap ${toneClass}`} title={title}>
        {formatNutrientValue(value, decimals, lang)}
        <span className="ms-0.5 text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[var(--mz-border)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--mz-ink-strong)] sm:text-4xl">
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
          {/* Sub-mode switcher: Table vs Encyclopedia Admin */}
          <div
            className="inline-flex rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'table'}
              onClick={() => onChangeSubMode('table')}
              className={`shrink-0 cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                subMode === 'table'
                  ? 'bg-[var(--mz-surface)] text-[var(--mz-ink-strong)] shadow-xs'
                  : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
              }`}
            >
              {tr(`Composition Table (${foods.length})`, `Table (${foods.length})`, `الجدول (${foods.length})`)}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'admin'}
              onClick={() => onChangeSubMode('admin')}
              className={`shrink-0 cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                subMode === 'admin'
                  ? 'bg-[var(--mz-btn-primary)] text-white shadow-xs'
                  : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
              }`}
            >
              {t.openEncyclopediaAdmin}
              {stats.pendingReviewCount > 0 ? ` (${stats.pendingReviewCount})` : ''}
            </button>
          </div>

          {subMode === 'table' && (
            <div
              className="inline-flex rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
              role="group"
              aria-label="Raw or cooked filter"
            >
              {(['all', 'raw', 'cooked'] as const).map((st) => {
                const active = stateFilter === st;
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
                    onClick={() => setStateFilter(st)}
                    aria-pressed={active}
                    className={`shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'bg-[var(--mz-surface)] text-[var(--mz-primary)] shadow-xs'
                        : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {subMode === 'admin' ? (
        <EncyclopediaAdminPanel
          lang={lang}
          stats={stats}
          allDishes={allDishes}
          allFoods={allFoods}
          onAddCustomDish={onAddCustomDish}
          onAddCustomFood={onAddCustomFood}
          onBatchImportFoods={onBatchImportFoods}
          onSetApprovalStatus={onSetApprovalStatus}
          onDeleteCustomRecord={onDeleteCustomRecord}
        />
      ) : (
        <>
          {/* Selected Food Moisture, Provenance & Chart Detail Card */}
          {selectedDetail && (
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
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  className="cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)]"
                >
                  {tr('Close', 'Fermer', 'إغلاق')}
                </button>
              </div>
              <p className="text-sm leading-relaxed text-[var(--mz-ink)]">
                {pickText(selectedDetail.moistureYieldNote, lang)}
              </p>
              <MacroDistributionChart profile={selectedDetail.per100g} lang={lang} />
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
            </section>
          )}

          {/* Multi-Facet Search & Numeric Value Filters */}
          <section className="mz-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="lg:col-span-2">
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
                className="mt-1.5 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:border-[var(--mz-primary)] focus:bg-[var(--mz-surface)] focus:outline-none"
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
                  className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:border-[var(--mz-primary)] focus:bg-[var(--mz-surface)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                  aria-label="Toggle sort direction"
                  className="cursor-pointer rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-2 font-mono text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
                >
                  {sortDir === 'desc' ? '↓' : '↑'}
                </button>
              </div>
            </div>
          </section>

          {/* Clinical Mineral Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mz-subtle)]">
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-medium text-[var(--mz-muted)]">
                {tr(
                  'Electrolyte & mineral density per 100 g (Na · K · P):',
                  'Densité électrolytique pour 100 g (Na · K · P) :',
                  'كثافة المعادن لكل 100 غ (Na · K · P):'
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
            <span className="tabular-nums">
              {filteredFoods.length} {tr('entries', 'entrées', 'سجلات')}
            </span>
          </div>

          {/* Sticky-Header Zebra Food Composition Table */}
          {filteredFoods.length === 0 ? (
            <div className="mz-card p-10 text-center">
              <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
                {t.noResultsTitle}
              </h2>
              <p className="mt-1 text-sm text-[var(--mz-muted)]">{t.noResultsBody}</p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-4 cursor-pointer rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
              >
                {t.clearFilters}
              </button>
            </div>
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
                        term="Sodium (Na)"
                        explanation={tr(
                          'Critical electrolyte for hypertension and fluid retention assessment. Low <=140 mg, Moderate 141–400 mg, High >400 mg per 100 g.',
                          'Électrolyte clé dans l’hypertension. Bas ≤140 mg, Modéré 141–400 mg, Élevé >400 mg pour 100 g.',
                          'عنصر أساسي لتقييم ضغط الدم. منخفض ≤140 مغ، متوسط 141–400 مغ، مرتفع >400 مغ لكل 100 غ.'
                        )}
                      />
                    </th>
                    <th className="px-3 py-3.5 text-end">
                      <span>K</span>
                      <ScientificTooltip
                        term="Potassium (K)"
                        explanation={tr(
                          'Monitored closely in CKD; boiling/soaking leaches soluble potassium. Low <=200 mg, Moderate 201–400 mg, High >400 mg per 100 g.',
                          'Surveillé en MRC ; le trempage réduit le potassium soluble. Bas ≤200 mg, Modéré 201–400 mg, Élevé >400 mg pour 100 g.',
                          'يُراقَب في أمراض الكلى؛ منخفض ≤200 مغ، متوسط 201–400 مغ، مرتفع >400 مغ لكل 100 غ.'
                        )}
                      />
                    </th>
                    <th className="px-3 py-3.5 text-end">
                      <span>P</span>
                      <ScientificTooltip
                        term="Phosphorus (P)"
                        explanation={tr(
                          'Educational reference density per 100 g: Low <=100 mg, Moderate 101–250 mg, High >250 mg.',
                          'Densité de référence pour 100 g : Bas ≤100 mg, Modéré 101–250 mg, Élevé >250 mg.',
                          'الكثافة المرجعية لكل 100 غ: منخفض ≤100 مغ، متوسط 101–250 مغ، مرتفع >250 مغ.'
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
                            onClick={() => setSelectedDetail(item)}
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
                            {item.brand && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.brand}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] font-medium tabular-nums">
                          {renderCellValue(item.per100g.energyKcal, 0, 'kcal')}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.proteinG, 1, 'g')}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.carbsG, 1, 'g')}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.fiberG, 1, 'g')}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.sodiumMg, 0, 'mg', 'sodiumMg')}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.potassiumMg, 0, 'mg', 'potassiumMg')}
                        </td>
                        <td className="px-3 py-3 text-end font-mono text-[13px] tabular-nums">
                          {renderCellValue(item.per100g.phosphorusMg, 0, 'mg', 'phosphorusMg')}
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
                            <button
                              type="button"
                              onClick={() => onAddFoodToRecipe(item)}
                              aria-label={`${t.useInRecipe}: ${pickText(item.name, lang)}`}
                              className="shrink-0 cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] whitespace-nowrap"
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
    </div>
  );
}
