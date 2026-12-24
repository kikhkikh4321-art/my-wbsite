import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookmarkPlus,
  Calculator,
  Database,
  FlaskConical,
  HeartPulse,
  Info,
  Moon,
  Printer,
  Scale,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { HERO_TABLE_MEDIA, resolveDishResponsiveImage } from '../data/foodMedia';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { pickText, UI_TEXT } from '../i18n/translations';
import {
  ActiveTab,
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
import { getMeasuresForDish, type MeasureOption } from '../utils/householdMeasures';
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
  onAddDishToDiary?: (dish: AlgerianDish, measure?: MeasureOption) => void;
  onOpenCompare: () => void;
  onOpenGlobalSearch?: () => void;
  onNavigate?: (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
    }
  ) => void;
  foodCount?: number;
  curatedFoodCount?: number;
  conditionGuidesEnabled?: boolean;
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
  onAddDishToDiary,
  onOpenCompare,
  onOpenGlobalSearch,
  onNavigate,
  foodCount,
  curatedFoodCount,
  conditionGuidesEnabled = false,
}: AlgerianDishesViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [selectedGroup, setSelectedGroup] = useState<DishGroupFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [basis, setBasis] = useState<'per100g' | 'perServing'>('per100g');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [modalMeasureId, setModalMeasureId] = useState<string>('standard_serving');
  const dishModalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedDishModal) {
      setModalMeasureId('standard_serving');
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

  const featuredDishes = useMemo(() => {
    const preferredOrder = [
      'couscous-algerois',
      'chorba-frik',
      'harira-oranaise',
      'tajine-zitoune',
      'rechta-algeroise',
      'makroud-el-koucha',
    ];
    const picked: AlgerianDish[] = [];
    for (const id of preferredOrder) {
      const found = dishes.find((d) => d.id === id);
      if (found && resolveDishResponsiveImage(found) && !brokenImages[found.id]) {
        picked.push(found);
      }
    }
    return picked.slice(0, 6);
  }, [dishes, brokenImages]);

  const displayFoodCount =
    typeof foodCount === 'number'
      ? foodCount
      : Math.max(0, stats.totalCatalogCount - dishes.length);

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

              <h1 className="font-display text-[length:var(--mz-text-hero)] font-bold leading-[1.08] tracking-[-0.025em] text-[var(--mz-ink-strong)] [text-wrap:balance]">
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

              {/* Prominent Global Search Trigger */}
              {onOpenGlobalSearch && (
                <button
                  type="button"
                  data-testid="hero-search-trigger"
                  onClick={onOpenGlobalSearch}
                  className="flex min-h-[48px] w-full max-w-xl cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--mz-border-strong)] bg-[var(--mz-surface)] px-4 py-2.5 text-start shadow-xs hover:border-[var(--mz-primary)]"
                >
                  <span className="flex min-w-0 items-center gap-2.5 text-sm text-[var(--mz-subtle)]">
                    <Search className="h-4.5 w-4.5 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                    <span className="truncate">
                      {tr(
                        'Search dishes, foods, calculators…',
                        'Rechercher plats, aliments, calculateurs…',
                        'ابحث عن طبق، غذاء أو حاسبة…'
                      )}
                    </span>
                  </span>
                  <kbd className="hidden shrink-0 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--mz-muted)] sm:inline">
                    /
                  </kbd>
                </button>
              )}
            </div>

            {/* Live Computed "At a Glance" Row (zero hardcoded catalog totals) */}
            <dl
              data-testid="hero-stat-cards"
              className="grid grid-cols-2 gap-x-5 gap-y-4 border-t border-[var(--border-hairline)] pt-5 sm:grid-cols-4"
            >
              <div>
                <dd className="font-display text-2xl font-bold leading-none tabular-nums text-[var(--accent-primary)]">
                  {dishes.length}
                </dd>
                <dt className="mt-1.5 text-[11px] leading-tight font-medium text-[var(--text-muted)] sm:text-xs">
                  {tr('Dishes', 'Plats', 'طبقاً')}
                </dt>
              </div>
              <div>
                <dd className="font-display text-2xl font-bold leading-none tabular-nums text-[var(--text-primary)]">
                  {displayFoodCount.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}
                </dd>
                <dt className="mt-1.5 text-[11px] leading-tight font-medium text-[var(--text-muted)] sm:text-xs">
                  {tr('Foods', 'Aliments', 'غذاءً')}
                  {typeof curatedFoodCount === 'number' && displayFoodCount > curatedFoodCount && (
                    <span className="mt-0.5 block text-[10px] font-normal text-[var(--mz-subtle)]">
                      {tr(
                        `${curatedFoodCount} curated + Ciqual`,
                        `${curatedFoodCount} sélectionnés + Ciqual`,
                        `${curatedFoodCount} منتقاة + Ciqual`
                      )}
                    </span>
                  )}
                </dt>
              </div>
              <div>
                <dd className="font-display text-2xl font-bold leading-none tabular-nums text-[var(--mz-accent-text)]">
                  {CALCULATOR_COUNT}
                </dd>
                <dt className="mt-1.5 text-[11px] leading-tight font-medium text-[var(--text-muted)] sm:text-xs">
                  {tr('Calculators', 'Calculateurs', 'حاسبة')}
                </dt>
              </div>
              <div>
                <dd className="font-display text-2xl font-bold leading-none tabular-nums text-[var(--mz-terracotta-text)]">
                  3
                </dd>
                <dt className="mt-1.5 text-[11px] leading-tight font-medium text-[var(--text-muted)] sm:text-xs">
                  {tr('EN · FR · AR', 'EN · FR · AR', 'ع · FR · EN')}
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
                onClick={onOpenCompare}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 px-2 py-2 text-sm font-medium text-[var(--mz-muted)] underline-offset-4 hover:text-[var(--mz-primary)] hover:underline whitespace-nowrap"
              >
                <span>{t.utilityCompareCount}</span>
                <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-[var(--mz-subtle)]">{t.dataSourceNote}</p>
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

      {/* Quick-Action Navigation Tiles */}
      {onNavigate && (
        <section
          aria-label={tr('Quick clinical shortcuts', 'Accès rapides', 'اختصارات سريعة')}
          className={`grid grid-cols-2 gap-3 ${conditionGuidesEnabled ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}
        >
          {[
            {
              key: 'calculators',
              title: tr('Calculators', 'Calculateurs', 'الحاسبات'),
              desc: tr(`${CALCULATOR_COUNT} adult equations`, `${CALCULATOR_COUNT} équations adultes`, `${CALCULATOR_COUNT} معادلة للبالغين`),
              icon: Calculator,
              tone: 'bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]',
              onClick: onNavigateToCalculators,
            },
            {
              key: 'builder',
              title: tr('Recipe Builder', 'Créer une Recette', 'منشئ الوصفات'),
              desc: tr('Cooking yields & CSV', 'Rendement & export CSV', 'الطبخ وتصدير CSV'),
              icon: FlaskConical,
              tone: 'bg-[var(--mz-terracotta-soft)] text-[var(--mz-terracotta-text)]',
              onClick: () => onNavigate('builder_compare', { builderMode: 'builder' }),
            },
            {
              key: 'database',
              title: tr('Food Database', 'Table Alimentaire', 'جدول الأطعمة'),
              desc: tr('Raw vs. cooked / 100 g', 'Cru vs. cuit / 100 g', 'نيء مقابل مطبوخ / 100غ'),
              icon: Database,
              tone: 'bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]',
              onClick: () => onNavigate('database', { databaseSubMode: 'table' }),
            },
            {
              key: 'ramadan',
              title: tr('Ramadan Guide', 'Guide Ramadan', 'دليل رمضان'),
              desc: tr('Iftar & Suhoor pacing', 'Iftar & Sahour équilibrés', 'توازن الإفطار والسحور'),
              icon: Moon,
              tone: 'bg-[var(--mz-accent-soft)] text-[var(--mz-accent-text)]',
              onClick: () => onNavigate('ramadan'),
            },
            ...(conditionGuidesEnabled
              ? [
                  {
                    key: 'conditions',
                    title: tr('Condition Guides', 'Guides Pathologies', 'أدلة الأمراض'),
                    desc: tr('Draft food lists', 'Listes brouillons', 'قوائم مسوّدة'),
                    icon: HeartPulse,
                    tone: 'bg-[var(--mz-terracotta-soft)] text-[var(--mz-terracotta-text)]',
                    onClick: () => onNavigate('conditions'),
                  },
                ]
              : []),
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.key}
                type="button"
                onClick={tile.onClick}
                className="mz-card-interactive flex min-h-[76px] cursor-pointer items-start gap-3 p-4 text-start"
              >
                <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tile.tone}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--mz-ink-strong)]">
                    {tile.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--mz-muted)]">
                    {tile.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </section>
      )}

      {/* Featured Photographed Dishes Strip */}
      {featuredDishes.length > 0 && (
        <section aria-labelledby="featured-dishes-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="featured-dishes-heading"
                className="font-display text-[length:var(--mz-text-h2)] font-bold text-[var(--mz-ink-strong)]"
              >
                {tr('Featured Traditional Dishes', 'Plats Traditionnels à la Une', 'أطباق تقليدية مختارة')}
              </h2>
              <p className="text-xs text-[var(--mz-muted)]">
                {tr(
                  'Tap any dish to inspect macro balance, sodium basis, and source traceability.',
                  'Sélectionnez un plat pour consulter les macros, le sel ajouté et les sources.',
                  'اختر طبقاً لعرض توازن المغذيات وكمية الملح والمراجع.'
                )}
              </p>
            </div>
            <a
              href="#algerian-dish-catalog"
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[var(--mz-primary)] hover:underline"
            >
              <span>{tr('Browse full catalog', 'Voir tout le catalogue', 'عرض كامل الموسوعة')}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            </a>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
            {featuredDishes.map((dish) => {
              const media = resolveDishResponsiveImage(dish);
              if (!media) return null;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => onOpenDishModal(dish)}
                  className="mz-card-interactive group flex w-[230px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden text-start sm:w-[250px]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--mz-surface-subtle)]">
                    <FoodResponsivePicture
                      media={media}
                      alt={pickText(dish.name, lang)}
                      sizes="250px"
                      onError={() => setBrokenImages((p) => ({ ...p, [dish.id]: true }))}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="space-y-1 p-3.5">
                    <p className="truncate text-[11px] text-[var(--mz-subtle)]">
                      {pickText(dish.region, lang)}
                    </p>
                    <p className="truncate font-display text-sm font-bold text-[var(--mz-ink-strong)]">
                      {pickText(dish.name, lang)}
                    </p>
                    <p className="text-xs font-semibold tabular-nums text-[var(--mz-primary)]">
                      {formatNutrientValue(dish.per100g.energyKcal, 0, lang)}{' '}
                      <span className="font-normal text-[var(--mz-subtle)]">kcal / 100 g</span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Honest "How We Label Data" Transparency Strip */}
      <section
        aria-label={tr('How we label data', 'Comment nous qualifions les données', 'كيف نصنّف البيانات')}
        className="mz-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          {
            title: tr('Reference Table', 'Table de Référence', 'جدول مرجعي'),
            body: tr(
              'Values traced to named USDA FDC or CIQUAL entries.',
              'Valeurs issues d’entrées USDA FDC ou CIQUAL nommées.',
              'قيم مستندة إلى مدخلات USDA FDC أو CIQUAL موثقة.'
            ),
            dot: 'bg-[var(--mz-good-text)]',
          },
          {
            title: tr('Estimated & Calculated', 'Estimé & Calculé', 'تقديري ومحسوب'),
            body: tr(
              'Potassium & phosphorus carry visible “Est.” tags when not lab-measured.',
              'K et P portent la mention « Estim. » lorsqu’ils ne sont pas mesurés.',
              'البوتاسيوم والفوسفور يحملان وسم «تقديري» عند عدم قياسهما مخبرياً.'
            ),
            dot: 'bg-[var(--mz-accent)]',
          },
          {
            title: tr('Proxy Value', 'Valeur Proxy', 'قيمة تقريبية'),
            body: tr(
              'Unconfirmed Algerian matches are explicitly tagged with proxy disclosures.',
              'Les correspondances non confirmées portent un avertissement proxy visible.',
              'التطابقات غير المؤكدة محلياً تُوسم بوضوح كقيمة تقريبية.'
            ),
            dot: 'bg-[var(--mz-terracotta)]',
          },
          {
            title: tr('Unavailable = Missing', 'Indisponible = Manquant', 'غير متوفر = مفقود'),
            body: tr(
              'Unmeasured nutrients stay null and are never silently replaced by 0.',
              'Les nutriments absents restent nuls et ne deviennent jamais 0.',
              'العناصر غير المقاسة تبقى فارغة ولا تُستبدل أبداً بالصفر.'
            ),
            dot: 'bg-[var(--mz-high-text)]',
          },
        ].map((item) => (
          <div key={item.title} className="space-y-1">
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--mz-ink-strong)]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${item.dot}`} aria-hidden="true" />
              <span>{item.title}</span>
            </p>
            <p className="text-xs leading-relaxed text-[var(--mz-muted)]">{item.body}</p>
          </div>
        ))}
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
              aria-label={tr(
                'Dish category filter',
                'Filtrer par catégorie de plat',
                'تصفية حسب فئة الطبق'
              )}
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
          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--mz-subtle)] tabular-nums">
            <bdi dir="ltr">{visibleDishes.length}</bdi>{' '}
            <span>{tr('shown', 'affichés', 'ظاهر')}</span>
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
              aria-label={tr(
                'Nutrient display basis',
                'Base d’affichage nutritionnel',
                'أساس عرض القيم الغذائية'
              )}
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
              '(Na: \u2066≤140\u2069 / \u2066141–500\u2069 / \u2066>500\u2069 مغ · K: \u2066≤200\u2069 / \u2066201–400\u2069 / \u2066>400\u2069 مغ · P: \u2066≤100\u2069 / \u2066101–200\u2069 / \u2066>200\u2069 مغ لكل حصة)'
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
                        <p
                          data-testid="card-research-needed-note"
                          className="mt-1.5 rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--mz-high-text)]"
                        >
                          {t.researchInProgress} —{' '}
                          {tr(
                            'Nutrition data coming soon',
                            'Données nutritionnelles à venir',
                            'البيانات الغذائية قادمة قريباً'
                          )}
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
                    <div className="border-y border-[var(--mz-border)] py-3">
                      <dl className="grid grid-cols-3 gap-x-2 gap-y-2.5 sm:grid-cols-[1.25fr_1fr_1fr_0.9fr_1.15fr]">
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
                            {naRangeStr && dish.per100g.sodiumMg !== null ? (
                              <span dir="ltr" className="inline-block">
                                <span>~{formatNutrientValue(scaleNullableNutrient(dish.per100g.sodiumMg, dish.servingSizeG, basis, 0), 0, lang)}</span>
                                <span className="ms-0.5 text-[11px] font-normal text-[var(--mz-subtle)]">mg</span>
                              </span>
                            ) : naRangeStr ? (
                              <>
                                <span>{naRangeStr}</span>
                                <span className="ms-0.5 text-[11px] font-normal text-[var(--mz-subtle)]">mg</span>
                              </>
                            ) : (
                              renderMetricWithMutedUnit(dish.per100g.sodiumMg, dish.servingSizeG, 0, 'mg')
                            )}
                          </dd>
                          {!naRangeStr && naWhoPct !== null && (
                            <dd className="mt-0.5 text-[10px] font-normal text-[var(--mz-subtle)] tabular-nums">
                              {naWhoPct}% {tr(`WHO (${dish.servingSizeG}g)`, `OMS (${dish.servingSizeG}g)`, `من الصحة العالمية (${dish.servingSizeG}غ)`)}
                            </dd>
                          )}
                        </div>
                      </dl>
                      {naRangeStr && dish.per100g.sodiumMg !== null && (() => {
                        const srvNaMg = scaleNullableNutrient(dish.per100g.sodiumMg, dish.servingSizeG, 'perServing', 0);
                        const srvNaRangeStr = formatNutrientRange(dish.nutrientRanges?.sodiumMg, dish.servingSizeG, 'perServing', 0);
                        return (
                          <p className="mt-2.5 border-t border-[var(--mz-border)] pt-2 text-[11px] leading-snug text-[var(--mz-muted)] tabular-nums">
                            <span className="font-medium text-[var(--mz-ink)]">
                              {tr('Sodium', 'Sodium', 'الصوديوم')}{' '}
                              <span dir="ltr" className="inline-block">~{formatNutrientValue(srvNaMg, 0, lang)} mg</span>
                            </span>{' '}
                            {srvNaRangeStr && (
                              <>
                                ({tr(`range ${srvNaRangeStr} mg`, `plage ${srvNaRangeStr} mg`, `النطاق ${srvNaRangeStr} مغ`)})
                              </>
                            )}
                            {naWhoPct !== null && (
                              <>
                                {' '}
                                <bdi dir="ltr" className="mx-1 inline-block">≈ {naWhoPct}%</bdi>{' '}
                                {tr(
                                  `of WHO daily limit (${dish.servingSizeG} g)`,
                                  `de la limite OMS (${dish.servingSizeG} g)`,
                                  `من الحد اليومي (${dish.servingSizeG} غ)`
                                )}
                              </>
                            )}
                          </p>
                        );
                      })()}
                    </div>

                    {/* Lightweight Inline Macro Share Bar (when P/C/F are all available) */}
                    {dish.per100g.proteinG !== null &&
                      dish.per100g.carbsG !== null &&
                      dish.per100g.totalFatG !== null &&
                      (() => {
                        const pCal = dish.per100g.proteinG * 4;
                        const cCal = dish.per100g.carbsG * 4;
                        const fCal = dish.per100g.totalFatG * 9;
                        const total = pCal + cCal + fCal;
                        if (total <= 0) return null;
                        const pPct = (pCal / total) * 100;
                        const cPct = (cCal / total) * 100;
                        const fPct = Math.max(0, 100 - pPct - cPct);
                        return (
                          <svg
                            viewBox="0 0 100 4"
                            preserveAspectRatio="none"
                            className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--mz-surface-subtle)]"
                            role="img"
                            aria-label={tr(
                              `Macro share: ${Math.round(pPct)}% protein, ${Math.round(cPct)}% carbs, ${Math.round(fPct)}% fat`,
                              `Macros : ${Math.round(pPct)}% protéines, ${Math.round(cPct)}% glucides, ${Math.round(fPct)}% lipides`,
                              `توزيع الطاقة: ${Math.round(pPct)}% بروتين، ${Math.round(cPct)}% كربوهيدرات، ${Math.round(fPct)}% دهون`
                            )}
                          >
                            <rect x="0" y="0" width={pPct} height="4" fill="var(--mz-primary)" />
                            <rect x={pPct} y="0" width={cPct} height="4" fill="var(--mz-accent)" />
                            <rect x={pPct + cPct} y="0" width={fPct} height="4" fill="var(--mz-terracotta)" />
                          </svg>
                        );
                      })()}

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
                      {(() => {
                        const isResearchNeeded = dish.dataOrigin === 'research_needed';
                        const comingSoonText = tr(
                          'Nutrition data coming soon',
                          'Données nutritionnelles à venir',
                          'البيانات الغذائية قادمة قريباً'
                        );
                        return (
                          <>
                            <button
                              type="button"
                              disabled={isResearchNeeded}
                              title={isResearchNeeded ? comingSoonText : undefined}
                              onClick={() => {
                                if (!isResearchNeeded) onAddDishToRecipe(dish);
                              }}
                              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                                isResearchNeeded
                                  ? 'cursor-not-allowed bg-[var(--mz-surface-subtle)] text-[var(--mz-subtle)] opacity-60'
                                  : 'cursor-pointer bg-[var(--mz-primary-soft)] text-[var(--mz-primary)] hover:bg-[var(--mz-btn-primary)] hover:text-white'
                              }`}
                            >
                              {t.useInRecipe}
                            </button>
                            <button
                              type="button"
                              disabled={isResearchNeeded}
                              title={isResearchNeeded ? comingSoonText : undefined}
                              onClick={() => {
                                if (!isResearchNeeded) onOpenDishInPortion(dish.id);
                              }}
                              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                                isResearchNeeded
                                  ? 'cursor-not-allowed border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-subtle)] opacity-60'
                                  : 'cursor-pointer border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:border-[var(--mz-primary-border)] hover:bg-[var(--mz-surface-subtle)]'
                              }`}
                            >
                              {t.openInPortionCalc}
                            </button>
                            <button
                              type="button"
                              disabled={isResearchNeeded}
                              title={isResearchNeeded ? comingSoonText : undefined}
                              onClick={() => {
                                if (!isResearchNeeded) onToggleCompareDish(`dish:${dish.id}`);
                              }}
                              aria-pressed={compared}
                              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                                isResearchNeeded
                                  ? 'cursor-not-allowed border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-subtle)] opacity-60'
                                  : compared
                                  ? 'cursor-pointer border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] font-semibold text-[var(--mz-primary)]'
                                  : 'cursor-pointer border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:bg-[var(--mz-surface-subtle)]'
                              }`}
                            >
                              {compared ? t.addedToCompare : t.addToCompare}
                            </button>
                          </>
                        );
                      })()}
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
        const selectedDishMeasure =
          dishMeasures.find((m) => m.id === modalMeasureId) ?? dishMeasures[0];
        const modalMeasureGrams =
          selectedDishMeasure?.gramsPerUnit ?? selectedDishModal.servingSizeG;
        const isModalResearchNeeded = selectedDishModal.dataOrigin === 'research_needed';
        const modalComingSoonText = tr(
          'Nutrition data coming soon',
          'Données nutritionnelles à venir',
          'البيانات الغذائية قادمة قريباً'
        );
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
                  {isModalResearchNeeded && (
                    <div
                      role="status"
                      data-testid="modal-research-needed-banner"
                      className="rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-xs font-medium text-[var(--mz-high-text)]"
                    >
                      <p className="font-semibold">{modalComingSoonText}</p>
                      <p className="mt-0.5">{t.researchExcludedWarning}</p>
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
                    <div>
                      <label htmlFor="dish-household-measure" className="text-xs font-semibold text-[var(--mz-ink-strong)]">
                        {tr(
                          'Algerian Household Measure Preview:',
                          'Mesure Ménagère Locale :',
                          'معاينة المقياس المنزلي الجزائري:'
                        )}
                      </label>
                      {isModalResearchNeeded && (
                        <p className="mt-0.5 text-[11px] font-medium text-[var(--mz-high-text)]">
                          {modalComingSoonText}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        id="dish-household-measure"
                        disabled={isModalResearchNeeded}
                        title={isModalResearchNeeded ? modalComingSoonText : undefined}
                        value={selectedDishMeasure.id}
                        onChange={(e) => setModalMeasureId(e.target.value)}
                        className={`rounded-lg border border-[var(--mz-border)] px-3 py-1.5 text-xs font-semibold ${
                          isModalResearchNeeded
                            ? 'cursor-not-allowed bg-[var(--mz-surface-subtle)] text-[var(--mz-subtle)] opacity-60'
                            : 'bg-[var(--mz-surface)] text-[var(--mz-ink-strong)]'
                        }`}
                      >
                        {dishMeasures.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label[lang]}
                          </option>
                        ))}
                      </select>
                      {onAddDishToDiary && (
                        <button
                          type="button"
                          disabled={isModalResearchNeeded}
                          title={isModalResearchNeeded ? modalComingSoonText : undefined}
                          onClick={() => {
                            if (!isModalResearchNeeded) {
                              onAddDishToDiary(selectedDishModal, selectedDishMeasure);
                            }
                          }}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                            isModalResearchNeeded
                              ? 'cursor-not-allowed border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-subtle)] opacity-60'
                              : 'cursor-pointer bg-[var(--mz-btn-primary)] text-white hover:bg-[var(--mz-btn-primary-hover)]'
                          }`}
                        >
                          <BookmarkPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{tr('Add to diary', 'Ajouter au journal', 'إضافة للمفكرة')}</span>
                        </button>
                      )}
                    </div>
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
                            'الحمل السكري للحصة = (المؤشر السكري × الكربوهيدرات المتاحة بالغرام) ÷ 100. منخفض \u2066≤10\u2069، متوسط \u206611–19\u2069، مرتفع \u2066≥20\u2069.'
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
                        disabled={isModalResearchNeeded}
                        title={isModalResearchNeeded ? modalComingSoonText : undefined}
                        onClick={() => {
                          if (isModalResearchNeeded) return;
                          const target = selectedDishModal;
                          onOpenDishModal(null);
                          onAddDishToRecipe(target);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          isModalResearchNeeded
                            ? 'cursor-not-allowed border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-subtle)] opacity-60'
                            : 'cursor-pointer bg-[var(--mz-btn-primary)] text-white hover:bg-[var(--mz-btn-primary-hover)]'
                        }`}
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
                                    mineralKey === 'sodiumMg' && raw !== null ? (
                                      <div>
                                        <span dir="ltr" className="inline-block">
                                          ~{formatNutrientValue(raw, d, lang)}{' '}
                                          <span className="text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
                                        </span>
                                        <div className="mt-0.5 font-sans text-[11px] font-normal text-[var(--mz-muted)]">
                                          ({tr(`range ${range100g} ${unit}`, `plage ${range100g} ${unit}`, `النطاق ${range100g} مغ`)})
                                        </div>
                                      </div>
                                    ) : (
                                      <>
                                        {range100g}{' '}
                                        <span className="text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
                                      </>
                                    )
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
                                    mineralKey === 'sodiumMg' && srv !== null ? (
                                      <div data-testid="modal-sodium-estimate">
                                        <span dir="ltr" className="inline-block">
                                          ~{formatNutrientValue(srv, d, lang)}{' '}
                                          <span className="text-[11px] font-normal text-[var(--mz-subtle)]">{unit}</span>
                                        </span>
                                        <span className="ms-1.5 font-sans text-[11px] font-normal text-[var(--mz-muted)]">
                                          ({tr(`range ${rangeSrv} ${unit}`, `plage ${rangeSrv} ${unit}`, `النطاق ${rangeSrv} مغ`)})
                                        </span>
                                        {whoNaPct !== null && (
                                          <div className="mt-0.5 font-sans text-[11px] font-normal text-[var(--mz-muted)]">
                                            <bdi dir="ltr" className="me-1 inline-block">≈ {whoNaPct}%</bdi>{' '}
                                            {tr(
                                              `of WHO daily limit (${WHO_SODIUM_DAILY_LIMIT_MG.toLocaleString()} mg)`,
                                              `de la limite OMS (${WHO_SODIUM_DAILY_LIMIT_MG.toLocaleString('fr-FR')} mg/j)`,
                                              `من الحد اليومي لمنظمة الصحة العالمية (${WHO_SODIUM_DAILY_LIMIT_MG} مغ)`
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    ) : (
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
                                    )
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
