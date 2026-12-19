import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Flag, Info, Printer, Scale, Search, Utensils, X } from 'lucide-react';
import { HERO_TABLE_MEDIA, resolveDishResponsiveImage } from '../data/foodMedia';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { pickText, UI_TEXT } from '../i18n/translations';
import {
  AlgerianDish,
  DishCategory,
  EncyclopediaStats,
  Language,
} from '../types/nutrition';
import {
  calculateDishGlycemicLoad,
  calculateWhoSodiumPercentPerServing,
  ClinicalMineralKey,
  formatNutrientRange,
  formatNutrientValue,
  getClinicalMineralLabel,
  getClinicalMineralTextClass,
  getClinicalMineralTierForServing,
  getGlycemicLoadLabel,
  getMineralTrust,
  getMineralTrustTag,
  matchesMultilingualSearch,
  scaleNullableNutrient,
  UNVERIFIED_LABEL,
  WHO_SODIUM_DAILY_LIMIT_MG,
} from '../utils/formatters';
import { getMeasuresForDish } from '../utils/householdMeasures';
import { CALCULATOR_COUNT } from './CalculatorsView';
import {
  DataQualityBadge,
  DishSpecimenPlate,
  ExtendedMicronutrientsGrid,
  FoodResponsivePicture,
  MacroDistributionChart,
  ReviewProvenanceBadge,
  ScientificTooltip,
} from './ScientificComponents';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';

interface AlgerianDishesViewProps {
  lang: Language;
  dishes: AlgerianDish[];
  stats: EncyclopediaStats;
  compareIds: string[];
  selectedDishModal: AlgerianDish | null;
  onOpenDishModal: (dish: AlgerianDish | null) => void;
  onToggleCompareDish: (dishId: string) => void;
  onNavigateToCalculators: () => void;
  onOpenDishInPortion: (dishId: string) => void;
  onAddDishToRecipe: (dish: AlgerianDish) => void;
  onOpenAdmin: () => void;
  onOpenCompare: () => void;
  onReportError?: (recordKey: string) => void;
}


type DishGroupFilter =
  | 'all'
  | 'main_stew'
  | 'couscous'
  | 'regional_dish'
  | 'bread_dough'
  | 'soup'
  | 'legume_dish'
  | 'dessert';

const DISH_GROUPS: { id: DishGroupFilter; en: string; fr: string; ar: string }[] = [
  { id: 'all', en: 'All Categories', fr: 'Toutes Catégories', ar: 'كل التصنيفات' },
  { id: 'main_stew', en: 'Main Dishes & Tajines', fr: 'Plats & Tajines', ar: 'الأطباق والطواجن' },
  { id: 'couscous', en: 'Couscous Varieties', fr: 'Variétés de Couscous', ar: 'أنواع الكسكس' },
  { id: 'regional_dish', en: 'Regional Dishes', fr: 'Plats Régionaux', ar: 'الأطباق الجهوية' },
  { id: 'bread_dough', en: 'Breads & Doughs', fr: 'Pains & Pâtes', ar: 'الخبز والعجائن' },
  { id: 'soup', en: 'Traditional Soups', fr: 'Soupes & Chorbas', ar: 'الشربات والحساء' },
  { id: 'legume_dish', en: 'Legume Dishes', fr: 'Plats de Légumineuses', ar: 'أطباق البقوليات' },
  { id: 'dessert', en: 'Desserts & Pastries', fr: 'Desserts & Pâtisseries', ar: 'الحلويات التقليدية' },
];

function matchesDishGroup(category: DishCategory, group: DishGroupFilter): boolean {
  if (group === 'all') return true;
  if (group === 'main_stew') return category === 'tajine_stew';
  if (group === 'bread_dough') return category === 'bread_dough' || category === 'flatbread_pastry';
  return category === group;
}

export function AlgerianDishesView({
  lang,
  dishes,
  stats,
  compareIds,
  selectedDishModal,
  onOpenDishModal,
  onToggleCompareDish,
  onNavigateToCalculators,
  onOpenDishInPortion,
  onAddDishToRecipe,
  onOpenAdmin,
  onOpenCompare,
  onReportError,
}: AlgerianDishesViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [selectedGroup, setSelectedGroup] = useState<DishGroupFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [basis, setBasis] = useState<'per100g' | 'perServing'>('per100g');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [modalMeasureGrams, setModalMeasureGrams] = useState<number>(250);
  const dishModalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedDishModal) {
      setModalMeasureGrams(selectedDishModal.servingSizeG);
    }
  }, [selectedDishModal]);

  useDialogAccessibility(Boolean(selectedDishModal), dishModalRef, () => onOpenDishModal(null));

  const visibleDishes = useMemo(() => {
    const filtered = dishes.filter((d) => {
      if (!matchesDishGroup(d.category, selectedGroup)) return false;
      if (searchQuery.trim()) {
        return matchesMultilingualSearch(searchQuery, [
          d.name.en,
          d.name.fr,
          d.name.ar,
          d.region.en,
          d.region.fr,
          d.region.ar,
          d.keyIngredients.en,
          d.keyIngredients.fr,
          d.keyIngredients.ar,
          ...(d.alternativeNames ?? []),
        ]);
      }
      return true;
    });

    return filtered;
  }, [dishes, selectedGroup, searchQuery]);

  const orderedDishes = useMemo(() => {
    return [...visibleDishes].sort((a, b) => {
      const aHasImg = Boolean(resolveDishResponsiveImage(a) && !brokenImages[a.id]);
      const bHasImg = Boolean(resolveDishResponsiveImage(b) && !brokenImages[b.id]);
      if (aHasImg === bHasImg) return 0;
      return aHasImg ? -1 : 1;
    });
  }, [visibleDishes, brokenImages]);

  const renderMetricWithMutedUnit = (
    val: number | null,
    servingG: number,
    decimals: number,
    unit: string
  ) => {
    const scaled = scaleNullableNutrient(val, servingG, basis, decimals);
    if (scaled === null) {
      return <span className="font-sans text-[11px] font-normal text-[var(--mz-subtle)]">{formatNutrientValue(null, decimals, lang)}</span>;
    }
    return (
      <>
        <span>{formatNutrientValue(scaled, decimals, lang)}</span>
        {unit && <span className="ms-0.5 text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>}
      </>
    );
  };


  const mineralTitle = (
    mineral: ClinicalMineralKey,
    per100g: number | null,
    servingSizeG: number,
    nutrientRanges?: AlgerianDish['nutrientRanges']
  ) => {
    const tier = getClinicalMineralTierForServing(mineral, per100g, servingSizeG, nutrientRanges);
    if (!tier) return undefined;
    return tr(
      `${getClinicalMineralLabel(tier, 'en')} per ${servingSizeG} g serving (contextual reference, not a universal safety label)`,
      `Niveau ${getClinicalMineralLabel(tier, 'fr').toLowerCase()} par portion de ${servingSizeG} g (repère contextuel uniquement)`,
      `مستوى ${getClinicalMineralLabel(tier, 'ar')} لكل حصة ${servingSizeG} غ (مرجع تثقيفي سياقي)`
    );
  };

  return (
    <div className="space-y-10">
      {/* Clean Bright Editorial Hero Split with Faint Algerian Zellige Pattern */}
      <section className="mz-card relative overflow-hidden p-6 sm:p-8 lg:p-10">
        <div
          aria-hidden="true"
          className="mz-zellige-overlay pointer-events-none absolute inset-0"
        />
        <div className="relative z-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wide text-[var(--mz-accent-text)]">
                {t.brandName} · {t.brandTagline}
              </p>

              <h1 className="font-display text-3xl font-bold leading-[1.1] tracking-[-0.02em] text-[var(--mz-ink-strong)] [text-wrap:balance] sm:text-4xl lg:text-[2.75rem]">
                {lang === 'ar' ? (
                  <>
                    تغذية علمية موثقة لـ{' '}
                    <span className="text-[var(--mz-primary)]">المطبخ الجزائري التقليدي</span>
                  </>
                ) : lang === 'fr' ? (
                  <>
                    Nutrition clinique et rigoureuse pour la{' '}
                    <span className="text-[var(--mz-primary)]">cuisine algérienne traditionnelle</span>
                  </>
                ) : (
                  <>
                    Evidence-grounded nutrition for{' '}
                    <span className="text-[var(--mz-primary)]">traditional Algerian cuisine</span>
                  </>
                )}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[var(--mz-muted)]">
                {t.heroSubtitle}
              </p>
            </div>

            {/* 3 Styled Stat Cards */}
            <dl
              data-testid="hero-stat-cards"
              className="grid grid-cols-3 gap-2 sm:gap-3"
            >
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-bg)] px-2.5 py-2.5 sm:px-4 sm:py-3.5">
                <dd className="font-display text-xl font-bold leading-none tabular-nums text-[var(--mz-primary)] sm:text-[1.75rem]">
                  {dishes.length}
                </dd>
                <dt className="mt-1.5 text-[11px] leading-tight font-medium text-[var(--mz-muted)] sm:text-xs">
                  {tr('Traditional Dishes', 'Plats Traditionnels', 'طبقاً تقليدياً')}
                </dt>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-bg)] px-2.5 py-2.5 sm:px-4 sm:py-3.5">
                <dd className="font-display text-xl font-bold leading-none tabular-nums text-[var(--mz-ink-strong)] sm:text-[1.75rem]">
                  {stats.totalCatalogCount}
                </dd>
                <dt className="mt-1.5 text-[11px] leading-tight font-medium text-[var(--mz-muted)] sm:text-xs">
                  {tr('Catalog Entries', 'Entrées au Catalogue', 'سجلاً في الموسوعة')}
                </dt>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-bg)] px-2.5 py-2.5 sm:px-4 sm:py-3.5">
                <dd className="font-display text-xl font-bold leading-none tabular-nums text-[var(--mz-accent-text)] sm:text-[1.75rem]">
                  {CALCULATOR_COUNT}
                </dd>
                <dt className="mt-1.5 text-[11px] leading-tight font-medium text-[var(--mz-muted)] sm:text-xs">
                  {tr('Clinical Calculators', 'Calculateurs Cliniques', 'حاسبة سريرية')}
                </dt>
              </div>
            </dl>

            {/* Primary Filled + Secondary Outlined + Subtle Text Link */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#algerian-dish-catalog"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[var(--mz-btn-primary-hover)] active:translate-y-[0.5px] whitespace-nowrap"
              >
                <span>{t.heroActionExplore}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onNavigateToCalculators}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--mz-border-strong)] bg-[var(--mz-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] hover:text-[var(--mz-primary)] whitespace-nowrap"
              >
                {t.heroActionCalculators}
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1 px-2 py-2 text-sm font-medium text-[var(--mz-muted)] underline-offset-4 hover:text-[var(--mz-primary)] hover:underline whitespace-nowrap"
              >
                <span>{t.openEncyclopediaAdmin}</span>
                <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Rounded-2xl Hero Photography with Soft Shadow */}
          <div className="relative flex min-h-[260px] items-stretch lg:col-span-5">
            <div className="mz-hero-media relative w-full overflow-hidden rounded-2xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)]">
              {!brokenImages['hero'] ? (
                <FoodResponsivePicture
                  media={HERO_TABLE_MEDIA}
                  alt="Steamed couscous, extra virgin olive oil, soaked chickpeas, zucchini, fresh cilantro, dates, and cracked freekeh wheat on limestone"
                  sizes="(max-width: 1024px) 100vw, 480px"
                  priority
                  onError={() => setBrokenImages((p) => ({ ...p, hero: true }))}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-2 p-6 text-center text-[var(--mz-muted)]">
                  <Utensils className="h-8 w-8 text-[var(--mz-primary)]" />
                  <span className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
                    {t.brandName}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Clinical Guardrail Notice */}
      <section
        aria-label={t.clinicalNoticeTitle}
        className="flex items-start gap-3.5 rounded-2xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-5 py-4"
      >
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-accent-soft)] text-[var(--mz-accent-text)]">
          <Info className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--mz-ink-strong)]">
            {t.clinicalNoticeTitle}
          </h2>
          <p className="max-w-4xl text-sm leading-relaxed text-[var(--mz-muted)]">
            {t.clinicalNoticeBody}
          </p>
          <p className="text-xs text-[var(--mz-subtle)]">{t.nonExhaustiveNotice}</p>
        </div>
      </section>

      {/* Search, Category & Clinical Filter Toolbar */}
      <section id="algerian-dish-catalog" className="space-y-5">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label htmlFor="dish-search-input" className="sr-only">
              {t.searchPlaceholder}
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--mz-subtle)] rtl:left-auto rtl:right-3.5"
                aria-hidden="true"
              />
              <input
                id="dish-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr(
                  'Search dish, bread, dessert, region, or spelling (e.g. Matlou3, Chamia)...',
                  'Rechercher plat, pain, pâtisserie, région ou orthographe...',
                  'ابحث باسم الطبق، الخبز، الحلوى، المنطقة أو الهجاء...'
                )}
                className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] py-2.5 ps-10 pe-9 text-sm text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:border-[var(--mz-primary)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={tr('Clear search', 'Effacer', 'مسح البحث')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-[var(--mz-muted)] hover:bg-[var(--mz-surface-subtle)] rtl:right-auto rtl:left-2.5"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-7">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Dish category filter"
            >
              {DISH_GROUPS.map((grp) => {
                const active = selectedGroup === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setSelectedGroup(grp.id)}
                    aria-pressed={active}
                    className={`shrink-0 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'bg-[var(--mz-ink-strong)] text-[var(--mz-surface)]'
                        : 'border border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:border-[var(--mz-primary-border)] hover:bg-[var(--mz-surface-subtle)]'
                    }`}
                  >
                    {grp[lang]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--mz-border)] pb-4">
          <span className="text-xs font-medium text-[var(--mz-subtle)] tabular-nums">
            {visibleDishes.length} {tr('shown', 'affichés', 'ظاهر')}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={onOpenCompare}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-primary)] hover:border-[var(--mz-primary)]"
              >
                <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t.utilityCompareCount} ({compareIds.length})
                </span>
              </button>
            )}
            <div
              className="inline-flex rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
              role="group"
              aria-label="Nutrient display basis"
            >
              <button
                type="button"
                onClick={() => setBasis('per100g')}
                aria-pressed={basis === 'per100g'}
                className={`shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  basis === 'per100g'
                    ? 'bg-[var(--mz-surface)] text-[var(--mz-ink-strong)] shadow-xs'
                    : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                }`}
              >
                {t.per100g}
              </button>
              <button
                type="button"
                onClick={() => setBasis('perServing')}
                aria-pressed={basis === 'perServing'}
                className={`shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  basis === 'perServing'
                    ? 'bg-[var(--mz-surface)] text-[var(--mz-ink-strong)] shadow-xs'
                    : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                }`}
              >
                {t.perServing}
              </button>
            </div>
          </div>
        </div>

        {/* Subtle Clinical Mineral Tier Legend */}
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--mz-subtle)]">
          <span className="font-medium text-[var(--mz-muted)]">
            {tr(
              'Na / K / P classification per dish serving size:',
              'Classification Na / K / P par portion du plat :',
              'تصنيف الصوديوم والبوتاسيوم والفوسفور حسب حجم حصة الطبق:'
            )}
          </span>
          <span className="font-medium text-[var(--mz-good-text)]">
            {getClinicalMineralLabel('low', lang)}
          </span>
          <span className="font-medium text-[var(--mz-mod-text)]">
            {getClinicalMineralLabel('moderate', lang)}
          </span>
          <span className="font-medium text-[var(--mz-high-text)]">
            {getClinicalMineralLabel('high', lang)}
          </span>
          <span className="text-[11px] text-[var(--mz-subtle)]">
            {tr(
              '(Na: ≤140 / 141–500 / >500 mg · K: ≤200 / 201–400 / >400 mg · P: ≤100 / 101–200 / >200 mg per serving)',
              '(Na : ≤140 / 141–500 / >500 mg · K : ≤200 / 201–400 / >400 mg · P : ≤100 / 101–200 / >200 mg par portion)',
              '(Na: ≤140 / 141–500 / >500 مغ · K: ≤200 / 201–400 / >400 مغ · P: ≤100 / 101–200 / >200 مغ لكل حصة)'
            )}
          </span>
        </p>

        {/* Unified Professional Food Card Grid */}
        {orderedDishes.length === 0 ? (
          <div className="mz-card p-10 text-center">
            <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
              {t.noResultsTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--mz-muted)]">{t.noResultsBody}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedGroup('all');
              }}
              className="mt-4 cursor-pointer rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
            >
              {t.clearFilters}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {orderedDishes.map((dish, idx) => {
              const compared = compareIds.includes(`dish:${dish.id}`);
              const imgMedia = resolveDishResponsiveImage(dish);
              const showPhoto = Boolean(imgMedia && !brokenImages[dish.id]);

              const naTier = getClinicalMineralTierForServing('sodiumMg', dish.per100g.sodiumMg, dish.servingSizeG, dish.nutrientRanges);
              const kTier = getClinicalMineralTierForServing('potassiumMg', dish.per100g.potassiumMg, dish.servingSizeG, dish.nutrientRanges);
              const pTier = getClinicalMineralTierForServing('phosphorusMg', dish.per100g.phosphorusMg, dish.servingSizeG, dish.nutrientRanges);
              const naWhoPct = calculateWhoSodiumPercentPerServing(dish.per100g.sodiumMg, dish.servingSizeG);
              const naRangeStr = formatNutrientRange(dish.nutrientRanges?.sodiumMg, dish.servingSizeG, basis, 0);

              return (
                <article
                  key={dish.id}
                  className="mz-card-interactive group flex flex-col justify-between p-4 sm:p-5"
                >
                  <div className="space-y-4">
                    {/* Consistent 4:3 Visual Header (nested radius 12px inside 16px card) */}
                    {showPhoto && imgMedia ? (
                      <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)]">
                        <FoodResponsivePicture
                          media={imgMedia}
                          alt={pickText(dish.name, lang)}
                          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 380px"
                          onError={() => setBrokenImages((p) => ({ ...p, [dish.id]: true }))}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                    ) : (
                      <DishSpecimenPlate dish={dish} index={idx} lang={lang} />
                    )}

                    {/* Clean Unboxed Metadata Line */}
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--mz-subtle)]">
                        <span>{pickText(dish.region, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{dish.preparationState === 'raw' ? t.rawState : t.cookedState}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {basis === 'per100g' ? '100 g' : `${dish.servingSizeG} g`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <DataQualityBadge origin={dish.dataOrigin} lang={lang} />
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-[var(--mz-ink-strong)]">
                        {pickText(dish.name, lang)}
                      </h3>
                      {dish.alternativeNames && dish.alternativeNames.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-[var(--mz-subtle)]">
                          {tr('Also:', 'Variantes :', 'أسماء بديلة:')}{' '}
                          {dish.alternativeNames.slice(0, 3).join(' · ')}
                        </p>
                      )}
                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--mz-muted)]">
                        {pickText(dish.description, lang)}
                      </p>
                      {dish.dataOrigin === 'research_needed' && (
                        <p className="mt-1.5 rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--mz-high-text)]">
                          {t.researchInProgress} — {t.unavailable}
                        </p>
                      )}
                      {dish.dataOrigin === 'estimated' && (
                        <p
                          data-testid="estimated-dish-warning"
                          className="mt-1.5 rounded-lg border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--mz-mod-text)]"
                        >
                          {t.estimatedDishNote}
                        </p>
                      )}
                    </div>

                    {/* Core Nutrient Readout Grid with muted units & semantic sodium tone */}
                    <dl className="grid grid-cols-3 gap-x-2 gap-y-2.5 border-y border-[var(--mz-border)] py-3 sm:grid-cols-[1.25fr_1fr_1fr_0.9fr_1.15fr]">
                      <div className="min-w-0">
                        <dt className="truncate text-[11px] font-medium text-[var(--mz-subtle)]">
                          {tr('Energy', 'Énergie', 'الطاقة')}
                        </dt>
                        <dd className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                          {renderMetricWithMutedUnit(dish.per100g.energyKcal, dish.servingSizeG, 0, 'kcal')}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="truncate text-[11px] font-medium text-[var(--mz-subtle)]">
                          {tr('Protein', 'Protéines', 'بروتين')}
                        </dt>
                        <dd className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                          {renderMetricWithMutedUnit(dish.per100g.proteinG, dish.servingSizeG, 1, 'g')}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="truncate text-[11px] font-medium text-[var(--mz-subtle)]">
                          {tr('Carbs', 'Glucides', 'كربو')}
                        </dt>
                        <dd className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                          {renderMetricWithMutedUnit(dish.per100g.carbsG, dish.servingSizeG, 1, 'g')}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="truncate text-[11px] font-medium text-[var(--mz-subtle)]">
                          {tr('Fiber', 'Fibres', 'ألياف')}
                        </dt>
                        <dd className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                          {renderMetricWithMutedUnit(dish.per100g.fiberG, dish.servingSizeG, 1, 'g')}
                        </dd>
                      </div>
                      <div className="min-w-0" title={mineralTitle('sodiumMg', dish.per100g.sodiumMg, dish.servingSizeG, dish.nutrientRanges)}>
                        <dt className="truncate text-[11px] font-medium text-[var(--mz-subtle)]">
                          {tr('Sodium', 'Sodium', 'صوديوم')}
                        </dt>
                        <dd className={`whitespace-nowrap text-[13px] font-semibold tabular-nums ${getClinicalMineralTextClass(naTier)}`}>
                          {naRangeStr ? (
                            <>
                              <span>{naRangeStr}</span>
                              <span className="ms-0.5 text-[11px] font-normal text-[var(--mz-subtle)]">mg</span>
                            </>
                          ) : (
                            renderMetricWithMutedUnit(dish.per100g.sodiumMg, dish.servingSizeG, 0, 'mg')
                          )}
                        </dd>
                        {naWhoPct !== null && (
                          <dd className="mt-0.5 text-[10px] font-normal text-[var(--mz-subtle)] tabular-nums">
                            {naWhoPct}% {tr(`WHO (${dish.servingSizeG}g)`, `OMS (${dish.servingSizeG}g)`, `من الصحة العالمية (${dish.servingSizeG}غ)`)}
                          </dd>
                        )}
                      </div>
                    </dl>

                    {/* Secondary Clinical Minerals Line */}
                    {(() => {
                      const trust = getMineralTrust(dish);
                      const kEst = trust.potassiumMg === 'estimated' || trust.potassiumMg === 'calculated';
                      const pEst = trust.phosphorusMg === 'estimated' || trust.phosphorusMg === 'calculated';
                      const estAria = tr(
                        'Estimated value — verify with recipe or laboratory source',
                        'Valeur estimée — à vérifier avec une recette ou un laboratoire',
                        'قيمة تقديرية — يرجى التحقق من الوصفة أو مصدر مخبري'
                      );
                      const calcAria = tr(
                        'Calculated from ingredients',
                        'Calculé à partir des ingrédients',
                        'محسوب من المكونات'
                      );
                      return (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--mz-muted)]">
                          <span title={mineralTitle('potassiumMg', dish.per100g.potassiumMg, dish.servingSizeG, dish.nutrientRanges)}>
                            <span className="text-[var(--mz-subtle)]">K:</span>{' '}
                            <span className={`font-semibold ${getClinicalMineralTextClass(kTier)}`}>
                              {renderMetricWithMutedUnit(dish.per100g.potassiumMg, dish.servingSizeG, 0, 'mg')}
                            </span>
                            {kEst && (
                              <span
                                aria-label={trust.potassiumMg === 'calculated' ? calcAria : estAria}
                                title={trust.potassiumMg === 'calculated' ? calcAria : estAria}
                                className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2"
                              >
                                {getMineralTrustTag(trust.potassiumMg, lang)}
                              </span>
                            )}
                          </span>
                          <span title={mineralTitle('phosphorusMg', dish.per100g.phosphorusMg, dish.servingSizeG, dish.nutrientRanges)}>
                            <span className="text-[var(--mz-subtle)]">P:</span>{' '}
                            <span className={`font-semibold ${getClinicalMineralTextClass(pTier)}`}>
                              {renderMetricWithMutedUnit(dish.per100g.phosphorusMg, dish.servingSizeG, 0, 'mg')}
                            </span>
                            {pEst && (
                              <span
                                aria-label={trust.phosphorusMg === 'calculated' ? calcAria : estAria}
                                title={trust.phosphorusMg === 'calculated' ? calcAria : estAria}
                                className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2"
                              >
                                {getMineralTrustTag(trust.phosphorusMg, lang)}
                              </span>
                            )}
                          </span>
                          <span>
                            <span className="text-[var(--mz-subtle)]">
                              {tr('Sat Fat', 'AG sat.', 'مشبعة')}:
                            </span>{' '}
                            {renderMetricWithMutedUnit(dish.per100g.saturatedFatG, dish.servingSizeG, 1, 'g')}
                          </span>
                          <span>
                            <span className="text-[var(--mz-subtle)]">
                              {tr('Sugar', 'Sucres', 'سكريات')}:
                            </span>{' '}
                            {renderMetricWithMutedUnit(dish.per100g.sugarG, dish.servingSizeG, 1, 'g')}
                          </span>
                        </div>
                      );
                    })()}

                  </div>

                  {/* Card Actions */}
                  <div className="mt-5 space-y-2 border-t border-[var(--mz-border)] pt-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenDishModal(dish)}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--mz-btn-dark)] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-dark-hover)] active:translate-y-[0.5px]"
                    >
                      <span>
                        {tr('View Nutritional Profile', 'Profil Nutritionnel Complet', 'عرض الملف الغذائي الكامل')}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAddDishToRecipe(dish)}
                        className="shrink-0 cursor-pointer rounded-lg bg-[var(--mz-primary-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--mz-primary)] hover:bg-[var(--mz-btn-primary)] hover:text-white whitespace-nowrap"
                      >
                        {t.useInRecipe}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDishInPortion(dish.id)}
                        className="shrink-0 cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mz-ink)] hover:border-[var(--mz-primary-border)] hover:bg-[var(--mz-surface-subtle)] whitespace-nowrap"
                      >
                        {t.openInPortionCalc}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleCompareDish(`dish:${dish.id}`)}
                        aria-pressed={compared}
                        className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                          compared
                            ? 'border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] font-semibold text-[var(--mz-primary)]'
                            : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:bg-[var(--mz-surface-subtle)]'
                        }`}
                      >
                        {compared ? t.addedToCompare : t.addToCompare}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Full Clinical & Nutrient Modal (Single Smooth Scroll Container) */}
      {selectedDishModal && (() => {
        const modalGl = calculateDishGlycemicLoad(selectedDishModal);
        const dishMeasures = getMeasuresForDish(selectedDishModal);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-modal-title"
            className="mz-print-dialog-overlay fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[var(--mz-backdrop)] p-3 sm:p-6 backdrop-blur-[2px]"
            onClick={() => onOpenDishModal(null)}
          >
            <div className="flex min-h-full items-start justify-center sm:items-center">
              <div
                ref={dishModalRef}
                tabIndex={-1}
                data-testid="dish-detail-modal-card"
                className="mz-print-dialog-card mz-animate-in w-full max-w-3xl rounded-2xl border border-[var(--mz-border)] bg-[var(--mz-surface)] p-5 sm:p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-4 border-b border-[var(--mz-border)] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mz-subtle)]">
                      <span>{pickText(selectedDishModal.region, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pickText(selectedDishModal.servingLabel, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <DataQualityBadge origin={selectedDishModal.dataOrigin} lang={lang} />
                    </div>
                    <h2
                      id="dish-modal-title"
                      className="mt-1 font-display text-2xl font-bold text-[var(--mz-ink-strong)]"
                    >
                      {pickText(selectedDishModal.name, lang)}
                    </h2>
                    {selectedDishModal.alternativeNames && selectedDishModal.alternativeNames.length > 0 && (
                      <p className="mt-1 text-xs text-[var(--mz-muted)]">
                        {tr('Alternative names & spellings:', 'Noms alternatifs :', 'أسماء بديلة:')}{' '}
                        {selectedDishModal.alternativeNames.join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="no-print flex items-center gap-2 shrink-0">
                    {onReportError && (
                      <button
                        type="button"
                        data-testid="dish-modal-report-error"
                        onClick={() => {
                          const key = `dish:${selectedDishModal.id}`;
                          onOpenDishModal(null);
                          onReportError(key);
                        }}
                        aria-label={tr('Report error or suggest source', 'Signaler une erreur', 'إبلاغ عن خطأ')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)]"
                      >
                        <Flag className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                        <span className="hidden sm:inline">{tr('Report Error', 'Signaler', 'إبلاغ')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => window.print()}
                      aria-label={tr('Print dish nutrition card', 'Imprimer la fiche du plat', 'طباعة بطاقة الطبق')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)]"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{tr('Print Card', 'Imprimer', 'طباعة')}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={tr('Close dish profile', 'Fermer la fiche du plat', 'إغلاق ملف الطبق')}
                      onClick={() => onOpenDishModal(null)}
                      className="cursor-pointer rounded-lg border border-[var(--mz-border)] p-2 text-[var(--mz-muted)] hover:bg-[var(--mz-surface-subtle)] hover:text-[var(--mz-ink-strong)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-5 space-y-6">
                  {selectedDishModal.dataOrigin === 'research_needed' && (
                    <div
                      role="status"
                      className="rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-xs font-medium text-[var(--mz-high-text)]"
                    >
                      {t.researchInProgress} — {t.researchExcludedWarning}
                    </div>
                  )}

                  {selectedDishModal.dataOrigin === 'estimated' && (
                    <div
                      data-testid="modal-estimated-dish-warning"
                      className="rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-3.5 text-xs font-medium text-[var(--mz-mod-text)]"
                    >
                      {t.estimatedDishNote}
                    </div>
                  )}

                  {(selectedDishModal.saltAssumption || selectedDishModal.nutrientRanges?.sodiumMg) && (
                    <div className="rounded-xl border border-[var(--mz-accent-border)] bg-[var(--mz-accent-soft)] p-3.5 text-xs leading-relaxed text-[var(--mz-ink)]">
                      <p className="font-semibold text-[var(--mz-ink-strong)]">{t.addedSaltWarning}</p>
                      {selectedDishModal.saltAssumption && (
                        <p className="mt-1 text-[var(--mz-muted)]">
                          {tr('Salt assumption:', 'Hypothèse de salage :', 'افتراض الملح المضاف:')}{' '}
                          {selectedDishModal.saltAssumption.addedSaltG} g ({selectedDishModal.saltAssumption.basis})
                        </p>
                      )}
                    </div>
                  )}

                  {selectedDishModal.originNote && (
                    <div className="rounded-xl border border-[var(--mz-accent-border)] bg-[var(--mz-accent-soft)] p-3.5 text-xs text-[var(--mz-ink)]">
                      {pickText(selectedDishModal.originNote, lang)}
                    </div>
                  )}


                  <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-3">
                    <label htmlFor="dish-household-measure" className="text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {tr(
                        'Algerian Household Measure Preview:',
                        'Mesure Ménagère Locale :',
                        'معاينة المقياس المنزلي الجزائري:'
                      )}
                    </label>
                    <select
                      id="dish-household-measure"
                      value={modalMeasureGrams}
                      onChange={(e) => setModalMeasureGrams(Number(e.target.value))}
                      className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)]"
                    >
                      {dishMeasures.map((m) => (
                        <option key={m.id} value={m.gramsPerUnit}>
                          {m.label[lang]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <MacroDistributionChart
                    profile={selectedDishModal.per100g}
                    servingSizeG={modalMeasureGrams}
                    lang={lang}
                  />

                  <div className="grid grid-cols-1 gap-4 text-sm text-[var(--mz-ink)] sm:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold tracking-wide text-[var(--mz-subtle)]">
                        {tr('Key Ingredients', 'Ingrédients clés', 'المكونات الرئيسية')}
                      </h3>
                      <p className="mt-1 leading-relaxed">
                        {pickText(selectedDishModal.keyIngredients, lang)}
                      </p>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold tracking-wide text-[var(--mz-subtle)]">
                        {tr('Cooking Method', 'Méthode de cuisson', 'طريقة التحضير')}
                      </h3>
                      <p className="mt-1 leading-relaxed">
                        {pickText(selectedDishModal.cookingMethod, lang)}
                      </p>
                    </div>
                  </div>

                  {selectedDishModal.ingredients && selectedDishModal.ingredients.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="font-display text-base font-bold text-[var(--mz-ink-strong)]">
                        {tr(
                          `Standardized Recipe Ingredients (per ${selectedDishModal.servingSizeG} g serving)`,
                          `Ingrédients standardisés de la recette (portion de ${selectedDishModal.servingSizeG} g)`,
                          `المكونات المعيارية للوصفة (لكل حصة ${selectedDishModal.servingSizeG} غ)`
                        )}
                      </h3>
                      <div className="overflow-x-auto rounded-xl border border-[var(--mz-border)]">
                        <table className="mz-table w-full text-start text-xs">
                          <thead className="font-semibold">
                            <tr>
                              <th className="px-3.5 py-2">{tr('Ingredient', 'Ingrédient', 'المكون')}</th>
                              <th className="px-3.5 py-2 text-end">{tr('Weight', 'Poids', 'الوزن')}</th>
                              <th className="px-3.5 py-2">{tr('Reference Source ID', 'Référence Source', 'معرف المصدر المرجعي')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--mz-border)]">
                            {selectedDishModal.ingredients.map((ing, i) => (
                              <tr key={i}>
                                <td className="px-3.5 py-2 font-medium text-[var(--mz-ink-strong)]">
                                  <div>{pickText(ing.name, lang)}</div>
                                  {ing.proxyNote && (
                                    <div className="mt-0.5 text-[11px] font-normal text-[var(--mz-muted)]">
                                      {pickText(ing.proxyNote, lang)}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3.5 py-2 text-end font-mono tabular-nums text-[var(--mz-ink)]">
                                  {ing.weightG} g
                                </td>
                                <td className="px-3.5 py-2 font-mono text-[11px] text-[var(--mz-subtle)]">
                                  {ing.fdcId ? `USDA FDC #${ing.fdcId}` : UNVERIFIED_LABEL[lang]}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {selectedDishModal.regionalVariations && selectedDishModal.regionalVariations.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="font-display text-base font-bold text-[var(--mz-ink-strong)]">
                        {tr(
                          'Documented Regional & Household Variations',
                          'Variantes Régionales Documentées',
                          'التنويعات الجهوية الموثقة'
                        )}
                      </h3>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {selectedDishModal.regionalVariations.map((rv, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5 text-xs"
                          >
                            <p className="font-semibold text-[var(--mz-primary)]">
                              {pickText(rv.region, lang)} · {pickText(rv.variationName, lang)}
                            </p>
                            <p className="mt-1 text-[var(--mz-ink)]">{pickText(rv.differences, lang)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center text-xs font-semibold text-[var(--mz-ink-strong)]">
                        <span>
                          {tr('Glycemic Index, Load & Dietary Context', 'Indice, Charge Glycémique & Contexte', 'المؤشر والحمل السكري والسياق الغذائي')}
                        </span>
                        <ScientificTooltip
                          term={tr('Glycemic Load (GL)', 'Charge Glycémique (CG)', 'الحمل السكري (GL)')}
                          explanation={tr(
                            'GL per serving = (GI × available carbohydrates per serving in g) ÷ 100. Low ≤10, Moderate 11–19, High ≥20. Never inferred without a cited GI.',
                            'CG par portion = (IG × glucides disponibles par portion en g) ÷ 100. Basse ≤10, Modérée 11–19, Élevée ≥20.',
                            'الحمل السكري للحصة = (المؤشر السكري × الكربوهيدرات المتاحة بالغرام) ÷ 100. منخفض ≤10، متوسط 11–19، مرتفع ≥20.'
                          )}
                        />
                      </div>
                      {modalGl ? (
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            modalGl.tier === 'high'
                              ? 'text-[var(--mz-high-text)]'
                              : modalGl.tier === 'moderate'
                              ? 'text-[var(--mz-mod-text)]'
                              : 'text-[var(--mz-good-text)]'
                          }`}
                        >
                          GI {modalGl.gi} · GL {modalGl.gl} ({getGlycemicLoadLabel(modalGl.tier, lang)})
                        </span>
                      ) : (
                        <span className="font-mono text-xs font-semibold text-[var(--mz-muted)]">
                          {tr('GI / GL:', 'IG / CG :', 'المؤشر والحمل السكري:')}{' '}
                          {UNVERIFIED_LABEL[lang]}
                        </span>
                      )}
                    </div>

                    {modalGl ? (
                      <p className="text-xs text-[var(--mz-muted)]">
                        {tr(
                          `Calculated for 1 serving (${selectedDishModal.servingSizeG} g): available carbs ${modalGl.availableCarbsPerServingG} g × GI ${modalGl.gi} ÷ 100 = GL ${modalGl.gl} (${getGlycemicLoadLabel(modalGl.tier, lang)}). Reference: ${modalGl.citation}.`,
                          `Calculé pour 1 portion (${selectedDishModal.servingSizeG} g) : glucides disponibles ${modalGl.availableCarbsPerServingG} g × IG ${modalGl.gi} ÷ 100 = CG ${modalGl.gl} (${getGlycemicLoadLabel(modalGl.tier, lang)}). Source : ${modalGl.citation}.`,
                          `محسوب لحصة واحدة (${selectedDishModal.servingSizeG} غ): الكربوهيدرات المتاحة ${modalGl.availableCarbsPerServingG} غ × المؤشر ${modalGl.gi} ÷ 100 = الحمل السكري ${modalGl.gl} (${getGlycemicLoadLabel(modalGl.tier, lang)}). المرجع: ${modalGl.citation}.`
                        )}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--mz-muted)]">
                        {tr(
                          'No published human GI measurement exists for this composite dish; therefore no Glycemic Load tier is assigned.',
                          'Aucune mesure publiée d’indice glycémique n’existe pour ce plat composé ; aucun niveau de charge glycémique n’est donc avancé.',
                          'لا توجد دراسة منشورة للمؤشر السكري لهذا الطبق المركب، لذلك لا يتم افتراض مستوى للحمل السكري.'
                        )}
                      </p>
                    )}

                    <p className="text-sm text-[var(--mz-ink)]">
                      {pickText(selectedDishModal.glycemicContext, lang)}
                    </p>
                    <p className="pt-1 text-xs text-[var(--mz-subtle)]">
                      {tr('Source:', 'Source :', 'المصدر:')} {selectedDishModal.dataSource}
                    </p>
                    <ReviewProvenanceBadge
                      review={selectedDishModal.review}
                      sourceUrl={selectedDishModal.sourceUrl}
                      lang={lang}
                    />
                  </div>

                  <ExtendedMicronutrientsGrid
                    extendedNutrients={selectedDishModal.extendedNutrients}
                    nutrientRanges={selectedDishModal.nutrientRanges}
                    lang={lang}
                  />

                  {/* Complete Nutrient Table (No Nested Vertical Scrollbar) */}
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-[var(--mz-ink-strong)]">
                        {tr('Complete Nutritional Profile', 'Composition nutritionnelle détaillée', 'التركيب الغذائي الكامل')}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          const target = selectedDishModal;
                          onOpenDishModal(null);
                          onAddDishToRecipe(target);
                        }}
                        className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
                      >
                        {t.useInRecipe}
                      </button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-[var(--mz-border)]">
                      <table className="mz-table w-full text-left text-sm rtl:text-right">
                        <thead className="text-xs font-semibold">
                          <tr>
                            <th className="px-3.5 py-2.5">{tr('Nutrient', 'Nutriment', 'العنصر')}</th>
                            <th className="px-3.5 py-2.5 text-end">{t.per100g}</th>
                            <th className="px-3.5 py-2.5 text-end">
                              {t.perServing}{' '}
                              <span className="font-normal text-[var(--mz-subtle)]">
                                ({modalMeasureGrams} g)
                              </span>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--mz-border)] font-mono text-xs tabular-nums sm:text-sm">
                          {(
                            [
                              [tr('Energy', 'Énergie', 'الطاقة'), 'kcal', selectedDishModal.per100g.energyKcal, 0, undefined],
                              [tr('Protein', 'Protéines', 'البروتين'), 'g', selectedDishModal.per100g.proteinG, 1, undefined],
                              [tr('Carbohydrates', 'Glucides', 'الكربوهيدرات'), 'g', selectedDishModal.per100g.carbsG, 1, undefined],
                              [tr('Fiber', 'Fibres', 'الألياف'), 'g', selectedDishModal.per100g.fiberG, 1, undefined],
                              [tr('Sugars', 'Sucres', 'السكريات'), 'g', selectedDishModal.per100g.sugarG, 1, undefined],
                              [tr('Total Fat', 'Lipides totaux', 'الدهون الكلية'), 'g', selectedDishModal.per100g.totalFatG, 1, undefined],
                              [tr('Saturated Fat', 'Acides gras saturés', 'الدهون المشبعة'), 'g', selectedDishModal.per100g.saturatedFatG, 1, undefined],
                              [tr('Sodium', 'Sodium', 'الصوديوم'), 'mg', selectedDishModal.per100g.sodiumMg, 0, 'sodiumMg'],
                              [tr('Potassium', 'Potassium', 'البوتاسيوم'), 'mg', selectedDishModal.per100g.potassiumMg, 0, 'potassiumMg'],
                              [tr('Phosphorus', 'Phosphore', 'الفوسفور'), 'mg', selectedDishModal.per100g.phosphorusMg, 0, 'phosphorusMg'],
                              [tr('Calcium', 'Calcium', 'الكالسيوم'), 'mg', selectedDishModal.per100g.calciumMg, 0, undefined],
                              [tr('Iron', 'Fer', 'الحديد'), 'mg', selectedDishModal.per100g.ironMg, 2, undefined],
                              [tr('Vitamin C', 'Vitamine C', 'فيتامين C'), 'mg', selectedDishModal.per100g.vitaminCMg, 1, undefined],
                            ] as const
                          ).map(([label, unit, raw, d, mineralKey]) => {
                            const srv = scaleNullableNutrient(raw, modalMeasureGrams, 'perServing', d);
                            const mineralRange = mineralKey ? selectedDishModal.nutrientRanges?.[mineralKey] : undefined;
                            const range100g = formatNutrientRange(mineralRange, 100, 'per100g', d);
                            const rangeSrv = formatNutrientRange(mineralRange, modalMeasureGrams, 'perServing', d);
                            const tier = mineralKey
                              ? getClinicalMineralTierForServing(mineralKey, raw, modalMeasureGrams, selectedDishModal.nutrientRanges)
                              : null;
                            const tone = tier ? getClinicalMineralTextClass(tier) : 'text-[var(--mz-ink)]';
                            const whoNaPct =
                              mineralKey === 'sodiumMg'
                                ? calculateWhoSodiumPercentPerServing(raw, modalMeasureGrams)
                                : null;
                            const mineralTrust =
                              mineralKey === 'potassiumMg' || mineralKey === 'phosphorusMg'
                                ? getMineralTrust(selectedDishModal)[mineralKey]
                                : null;
                            const showMineralTrust = mineralTrust === 'estimated' || mineralTrust === 'calculated';
                            return (
                              <tr key={label}>
                                <td className="px-3.5 py-2.5 font-sans font-medium text-[var(--mz-ink-strong)]">
                                  <span>{label}</span>
                                  {tier && (
                                    <span className={`ms-2 text-[11px] font-semibold ${tone}`}>
                                      · {getClinicalMineralLabel(tier, lang)}{' '}
                                      {tr(
                                        `(per ${modalMeasureGrams} g serving)`,
                                        `(par portion de ${modalMeasureGrams} g)`,
                                        `(لكل حصة ${modalMeasureGrams} غ)`
                                      )}
                                    </span>
                                  )}
                                  {showMineralTrust && mineralTrust && (
                                    <span
                                      aria-label={
                                        mineralTrust === 'estimated'
                                          ? tr(
                                              'Estimated value — not derived from a verified lab or recipe source',
                                              'Valeur estimée — non issue d’une analyse ou recette vérifiée',
                                              'قيمة تقديرية — غير مشتقة من تحليل أو وصفة موثقة'
                                            )
                                          : tr(
                                              'Calculated from ingredients',
                                              'Calculé à partir des ingrédients',
                                              'محسوب من المكونات'
                                            )
                                      }
                                      className="ms-2 inline-block rounded border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-mod-text)]"
                                    >
                                      {getMineralTrustTag(mineralTrust, lang)}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2.5 text-end text-[var(--mz-ink)]">
                                  {range100g ? (
                                    <>
                                      {range100g}{' '}
                                      <span className="text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
                                    </>
                                  ) : raw === null ? (
                                    <span className="font-sans text-xs font-normal text-[var(--mz-subtle)]">
                                      {formatNutrientValue(null, d, lang)}
                                    </span>
                                  ) : (
                                    <>
                                      {formatNutrientValue(raw, d, lang)}{' '}
                                      <span className="text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
                                    </>
                                  )}
                                </td>
                                <td className={`px-3.5 py-2.5 text-end font-semibold ${tier ? tone : 'text-[var(--mz-primary)]'}`}>
                                  {rangeSrv ? (
                                    <div>
                                      <span>
                                        {rangeSrv}{' '}
                                        <span className="text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
                                      </span>
                                      {whoNaPct !== null && (
                                        <div className="mt-0.5 font-sans text-[11px] font-normal text-[var(--mz-muted)]">
                                          {whoNaPct}% {tr(
                                            `of WHO daily limit (${WHO_SODIUM_DAILY_LIMIT_MG.toLocaleString()} mg)`,
                                            `de la limite OMS (${WHO_SODIUM_DAILY_LIMIT_MG.toLocaleString('fr-FR')} mg/j)`,
                                            `من الحد اليومي لمنظمة الصحة العالمية (${WHO_SODIUM_DAILY_LIMIT_MG} مغ)`
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  ) : srv === null ? (
                                    <span className="font-sans text-xs font-normal text-[var(--mz-subtle)]">
                                      {formatNutrientValue(null, d, lang)}
                                    </span>
                                  ) : (
                                    <div>
                                      <span>
                                        {formatNutrientValue(srv, d, lang)}{' '}
                                        <span className="text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
                                      </span>
                                      {whoNaPct !== null && (
                                        <div className="mt-0.5 font-sans text-[11px] font-normal text-[var(--mz-muted)]">
                                          {whoNaPct}% {tr(
                                            `of WHO daily limit (${WHO_SODIUM_DAILY_LIMIT_MG.toLocaleString()} mg)`,
                                            `de la limite OMS (${WHO_SODIUM_DAILY_LIMIT_MG.toLocaleString('fr-FR')} mg/j)`,
                                            `من الحد اليومي لمنظمة الصحة العالمية (${WHO_SODIUM_DAILY_LIMIT_MG} مغ)`
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <MedicalDisclaimerBanner lang={lang} compact />
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
