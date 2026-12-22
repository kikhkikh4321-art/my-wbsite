import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookmarkPlus,
  BookOpen,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import type {
  ActiveTab,
  AlgerianDish,
  DailyDiaryEntry,
  FoodItem,
  Language,
  MealSlot,
  NullableNutrientProfile,
  NutrientKey,
} from '../types/nutrition';
import {
  formatNutrientValue,
  getIftarSodiumNote,
  getMineralTrust,
  getMineralTrustTag,
  scaleNullableNutrient,
  WHO_SODIUM_DAILY_LIMIT_MG,
} from '../utils/formatters';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';
import { DataQualityBadge } from './ScientificComponents';
import { HydrationTrackerCard } from './ui/DesignPrimitives';

interface RamadanViewProps {
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  onInspectDish: (dish: AlgerianDish) => void;
  onLogDiaryItems: (slot: MealSlot, entries: Omit<DailyDiaryEntry, 'id'>[]) => void;
  onNavigate: (tab: ActiveTab) => void;
  conditionGuidesEnabled?: boolean;
}

interface PlateComponentSpec {
  key: string;
  itemKind: 'dish' | 'food';
  itemId: string;
  grams: number;
  unitLabel: Record<Language, string>;
}

const BALANCED_IFTAR_PRESET: PlateComponentSpec[] = [
  {
    key: 'dates',
    itemKind: 'food',
    itemId: 'dates-deglet-nour-raw',
    grams: 24,
    unitLabel: { en: '3 Deglet Nour dates (24 g)', fr: '3 dattes Deglet Nour (24 g)', ar: '3 حبات تمر دقلة نور (24 غ)' },
  },
  {
    key: 'soup',
    itemKind: 'dish',
    itemId: 'chorba-frik',
    grams: 250,
    unitLabel: { en: '1 Zlafa bowl Chorba Frik (250 g)', fr: '1 bol Zlafa Chorba Frik (250 g)', ar: 'زلافة شربة فريك (250 غ)' },
  },
  {
    key: 'main',
    itemKind: 'dish',
    itemId: 'tajine-zitoune',
    grams: 220,
    unitLabel: { en: 'Moderate Tajine Zitoune portion (220 g)', fr: 'Portion modérée Tajine Zitoune (220 g)', ar: 'حصة معتدلة طاجين زيتون (220 غ)' },
  },
  {
    key: 'bread',
    itemKind: 'dish',
    itemId: 'kesra-chair-orge',
    grams: 85,
    unitLabel: { en: '1 wedge barley Kesra (85 g)', fr: '1 part Kesra d’orge (85 g)', ar: 'قطعة كسرة شعير (85 غ)' },
  },
];

const SUHOOR_PRESET: PlateComponentSpec[] = [
  {
    key: 'suhoor-bread',
    itemKind: 'dish',
    itemId: 'kesra-chair-orge',
    grams: 110,
    unitLabel: { en: 'Barley Kesra portion (110 g)', fr: 'Portion Kesra d’orge (110 g)', ar: 'حصة كسرة شعير (110 غ)' },
  },
  {
    key: 'suhoor-lben',
    itemKind: 'food',
    itemId: 'lben-fermented-buttermilk',
    grams: 240,
    unitLabel: { en: '1 tall glass Lben (240 ml)', fr: '1 grand verre de Lben (240 ml)', ar: 'كأس كبير لبن (240 مل)' },
  },
  {
    key: 'suhoor-dates',
    itemKind: 'food',
    itemId: 'dates-deglet-nour-raw',
    grams: 16,
    unitLabel: { en: '2 Deglet Nour dates (16 g)', fr: '2 dattes Deglet Nour (16 g)', ar: 'حبتا تمر دقلة نور (16 غ)' },
  },
  {
    key: 'suhoor-oil',
    itemKind: 'food',
    itemId: 'olive-oil-evoo',
    grams: 14,
    unitLabel: { en: '1 tbsp extra-virgin olive oil (14 g)', fr: '1 c. à s. huile d’olive (14 g)', ar: 'ملعقة كبيرة زيت زيتون (14 غ)' },
  },
];

function sumStrictProfiles(
  rows: { profile: NullableNutrientProfile; grams: number }[]
): { totals: NullableNutrientProfile; partialKeys: NutrientKey[] } {
  const keys: NutrientKey[] = [
    'energyKcal',
    'proteinG',
    'carbsG',
    'fiberG',
    'sugarG',
    'totalFatG',
    'saturatedFatG',
    'sodiumMg',
    'potassiumMg',
    'phosphorusMg',
    'calciumMg',
    'ironMg',
    'vitaminCMg',
  ];
  const totals = {} as NullableNutrientProfile;
  const partialKeys: NutrientKey[] = [];

  for (const key of keys) {
    let anyNull = false;
    let sum = 0;
    let hasValue = false;
    for (const row of rows) {
      const scaled = scaleNullableNutrient(row.profile[key], row.grams, 'perServing', 2);
      if (scaled === null) {
        anyNull = true;
      } else {
        sum += scaled;
        hasValue = true;
      }
    }
    if (anyNull) partialKeys.push(key);
    totals[key] = !hasValue ? null : Number(sum.toFixed(1));
  }
  return { totals, partialKeys };
}

export function RamadanView({
  lang,
  dishes,
  foods,
  onInspectDish,
  onLogDiaryItems,
  onNavigate,
  conditionGuidesEnabled = true,
}: RamadanViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const [activeMealTab, setActiveMealTab] = useState<'iftar' | 'suhoor'>('iftar');
  const [soupChoice, setSoupChoice] = useState<'chorba-frik' | 'harira-oranaise'>('chorba-frik');
  const [sweetCompareId, setSweetCompareId] = useState<'kalb-el-louz' | 'zlabia-boufarik' | 'makroud-el-koucha'>('kalb-el-louz');

  const dishMap = useMemo(() => Object.fromEntries(dishes.map((d) => [d.id, d])), [dishes]);
  const foodMap = useMemo(() => Object.fromEntries(foods.map((f) => [f.id, f])), [foods]);

  const activeSpecs = useMemo(() => {
    if (activeMealTab === 'suhoor') return SUHOOR_PRESET;
    return BALANCED_IFTAR_PRESET.map((spec) =>
      spec.key === 'soup'
        ? {
            ...spec,
            itemId: soupChoice,
            unitLabel:
              soupChoice === 'harira-oranaise'
                ? {
                    en: '1 Zlafa bowl Harira Oranaise (250 g)',
                    fr: '1 bol Zlafa Harira Oranaise (250 g)',
                    ar: 'زلافة حريرة وهرانية (250 غ)',
                  }
                : spec.unitLabel,
          }
        : spec
    );
  }, [activeMealTab, soupChoice]);

  const resolvedRows = useMemo(() => {
    return activeSpecs
      .map((spec) => {
        if (spec.itemKind === 'dish') {
          const dish = dishMap[spec.itemId];
          if (!dish) return null;
          return { spec, name: dish.name, origin: dish.dataOrigin, profile: dish.per100g, dish };
        }
        const food = foodMap[spec.itemId];
        if (!food) return null;
        return { spec, name: food.name, origin: food.dataOrigin, profile: food.per100g, dish: null };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [activeSpecs, dishMap, foodMap]);

  const excludedResearchRows = useMemo(
    () => resolvedRows.filter((r) => r.origin === 'research_needed'),
    [resolvedRows]
  );

  const plateSummary = useMemo(
    () =>
      sumStrictProfiles(
        resolvedRows
          .filter((r) => r.origin !== 'research_needed')
          .map((r) => ({ profile: r.profile, grams: r.spec.grams }))
      ),
    [resolvedRows]
  );

  const iftarSodiumNote = useMemo(
    () =>
      activeMealTab === 'iftar'
        ? getIftarSodiumNote(plateSummary.totals.sodiumMg, lang, WHO_SODIUM_DAILY_LIMIT_MG)
        : null,
    [activeMealTab, plateSummary.totals.sodiumMg, lang]
  );

  const sweetDish = dishMap[sweetCompareId] ?? dishMap['kalb-el-louz'];

  const handleLogPresetToDiary = () => {
    const slot: MealSlot = activeMealTab === 'iftar' ? 'iftar' : 'suhoor';
    const entries: Omit<DailyDiaryEntry, 'id'>[] = resolvedRows.map((row) => ({
      mealSlot: slot,
      itemKind: row.spec.itemKind,
      itemId: row.spec.itemId,
      label: row.name,
      grams: row.spec.grams,
      unitLabel: row.spec.unitLabel[lang],
    }));
    if (entries.length > 0) {
      onLogDiaryItems(slot, entries);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="mz-card relative overflow-hidden p-6 sm:p-8">
        <div className="mz-zellige-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-secondary)]">
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {tr(
                  'Algerian Ramadan Nutrition · Meal Timing & Balance',
                  'Nutrition du Ramadan Algérien · Équilibre & Horaires',
                  'التغذية الرمضانية الجزائرية · توقيت الوجبات والتوازن الغذائي'
                )}
              </span>
            </p>
            <h1 className="font-display text-[length:var(--mz-text-h1)] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
              {tr(
                'Ramadan Fasting Guide for Algerian Tables',
                'Guide Nutritionnel du Ramadan pour la Table Algérienne',
                'الدليل السريري للتغذية المتوازنة على المائدة الرمضانية الجزائرية'
              )}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Structured Iftar & Suhoor nutrient breakdowns built from documented catalog dishes, highlighting glycemic pacing, cumulative sodium, potassium balance, and evening hydration.',
                'Analyses nutritionnelles d’Iftar et de Sahour basées sur le catalogue documenté : charge glycémique, budget sodium, équilibre potassique et hydratation.',
                'تحليل غذائي لوجبتي الإفطار والسحور بالاعتماد على أطباق الموسوعة المدرجة: ضبط الحمل السكري، ميزانية الصوديوم، البوتاسيوم، وتوزيع السوائل.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLogPresetToDiary}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              <span>
                {tr(
                  `Log ${activeMealTab === 'iftar' ? 'Iftar' : 'Suhoor'} Plate to Meal Diary`,
                  `Ajouter ce ${activeMealTab === 'iftar' ? 'Iftar' : 'Sahour'} au Journal`,
                  `تسجيل وجبة ${activeMealTab === 'iftar' ? 'الإفطار' : 'السحور'} في المفكرة`
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('diary')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
            >
              <span>{tr('Open Meal Diary', 'Ouvrir le Journal', 'فتح مفكرة الوجبات')}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Iftar & Suhoor Planner */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="mz-card p-6 space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--mz-border)] pb-4">
            <div className="inline-flex rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeMealTab === 'iftar'}
                onClick={() => setActiveMealTab('iftar')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold ${
                  activeMealTab === 'iftar'
                    ? 'bg-[var(--mz-btn-primary)] text-white'
                    : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tr('Balanced Iftar Plate', 'Iftar Équilibré', 'إفطار متوازن')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMealTab === 'suhoor'}
                onClick={() => setActiveMealTab('suhoor')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold ${
                  activeMealTab === 'suhoor'
                    ? 'bg-[var(--mz-btn-primary)] text-white'
                    : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tr('Sustained Suhoor Plate', 'Sahour Équilibré', 'سحور مشبع ومتوازن')}</span>
              </button>
            </div>

            {activeMealTab === 'iftar' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--mz-muted)]">
                  {tr('Soup:', 'Soupe :', 'الحساء:')}
                </span>
                <select
                  aria-label={tr('Choose Ramadan soup', 'Choisir la soupe', 'اختر الحساء')}
                  value={soupChoice}
                  onChange={(e) => setSoupChoice(e.target.value as 'chorba-frik' | 'harira-oranaise')}
                  className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="chorba-frik">{tr('Chorba Frik (Algiers/East)', 'Chorba Frik', 'شربة فريك')}</option>
                  <option value="harira-oranaise">{tr('Harira Oranaise (West)', 'Harira Oranaise', 'حريرة وهرانية')}</option>
                </select>
              </div>
            )}
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {resolvedRows.map((row) => {
              const kcal = scaleNullableNutrient(row.profile.energyKcal, row.spec.grams, 'perServing', 0);
              const carb = scaleNullableNutrient(row.profile.carbsG, row.spec.grams, 'perServing', 1);
              const pro = scaleNullableNutrient(row.profile.proteinG, row.spec.grams, 'perServing', 1);
              const na = scaleNullableNutrient(row.profile.sodiumMg, row.spec.grams, 'perServing', 0);
              return (
                <div
                  key={row.spec.key}
                  className="flex flex-col gap-2 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {row.spec.unitLabel[lang]}
                      </span>
                      <DataQualityBadge origin={row.origin} lang={lang} />
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {pickText(row.name, lang)}
                      {row.dish && (
                        <>
                          {' · '}
                          <button
                            type="button"
                            onClick={() => onInspectDish(row.dish!)}
                            className="cursor-pointer font-semibold text-[var(--accent-primary)] hover:underline"
                          >
                            {tr('Inspect dish profile', 'Voir fiche', 'عرض ملف الطبق')}
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-[var(--text-secondary)]" dir="ltr">
                    <span className="font-semibold text-[var(--accent-primary)]">
                      {formatNutrientValue(kcal, 0, lang, 'kcal')}
                    </span>
                    <span>P {formatNutrientValue(pro, 1, lang, 'g')}</span>
                    <span>C {formatNutrientValue(carb, 1, lang, 'g')}</span>
                    <span>Na {formatNutrientValue(na, 0, lang, 'mg')}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)] p-4 sm:grid-cols-5">
            <div>
              <span className="block text-[11px] text-[var(--mz-muted)]">{tr('Plate Energy', 'Énergie', 'الطاقة')}</span>
              <span className="inline-block font-mono text-lg font-bold tabular-nums text-[var(--mz-primary)]" dir="ltr">
                {formatNutrientValue(plateSummary.totals.energyKcal, 0, lang, 'kcal')}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--mz-muted)]">{tr('Protein', 'Protéines', 'البروتين')}</span>
              <span className="inline-block font-mono text-base font-bold tabular-nums" dir="ltr">
                {formatNutrientValue(plateSummary.totals.proteinG, 1, lang, 'g')}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--mz-muted)]">{tr('Carbs / Fiber', 'Glucides / Fibres', 'كربوهيدرات / ألياف')}</span>
              <span className="inline-block font-mono text-sm font-bold tabular-nums" dir="ltr">
                {formatNutrientValue(plateSummary.totals.carbsG, 1, lang, 'g')} / {formatNutrientValue(plateSummary.totals.fiberG, 1, lang, 'g')}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--mz-muted)]">{tr('Sodium', 'Sodium', 'الصوديوم')}</span>
              <span className="inline-block font-mono text-base font-bold tabular-nums" dir="ltr">
                {formatNutrientValue(plateSummary.totals.sodiumMg, 0, lang, 'mg')}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--mz-muted)]">{tr('Potassium', 'Potassium', 'البوتاسيوم')}</span>
              <span className="inline-block font-mono text-base font-bold tabular-nums" dir="ltr">
                {formatNutrientValue(plateSummary.totals.potassiumMg, 0, lang, 'mg')}
              </span>
              {resolvedRows
                .filter((r) => r.origin !== 'research_needed')
                .some((r) => {
                  const trust = getMineralTrust({ dataOrigin: r.origin, per100g: r.profile }).potassiumMg;
                  return trust === 'estimated' || trust === 'calculated';
                }) && (
                <span className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2">
                  {getMineralTrustTag('estimated', lang)}
                </span>
              )}
            </div>
          </div>

          {iftarSodiumNote && (
            <div
              role={iftarSodiumNote.isHigh ? 'alert' : 'note'}
              data-testid="iftar-sodium-note"
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs font-medium leading-relaxed ${
                iftarSodiumNote.isHigh
                  ? 'border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] text-[var(--mz-high-text)]'
                  : 'border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] text-[var(--mz-mod-text)]'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{iftarSodiumNote.message}</span>
            </div>
          )}

          {excludedResearchRows.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
            >
              {UI_TEXT[lang].researchExcludedWarning}
            </div>
          )}

          {plateSummary.partialKeys.length > 0 && (
            <p className="text-[11px] text-[var(--mz-muted)]">
              {tr(
                'Note: Totals mark any missing micronutrient cleanly as Unavailable rather than assuming zero.',
                'Note : toute valeur manquante est préservée comme Non disponible sans jamais être comptée comme zéro.',
                'تنبيه: أي قيمة غذائية ناقصة تبقى غير متوفرة ولا تُحسب صفراً.'
              )}
            </p>
          )}
        </div>

        {/* Right: Unified Smart Iftar Hydration + Evening Pastries */}
        <div className="space-y-6 lg:col-span-5">
          <HydrationTrackerCard
            lang={lang}
            dateKey={new Date().toISOString().slice(0, 10)}
            ramadanMode
          />

          <div className="mz-card p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  {tr(
                    'Evening Pastries vs Whole Fruit',
                    'Pâtisseries du Soir vs Fruits Entiers',
                    'المعسلات الرمضانية مقارنةً بالفاكهة الكاملة'
                  )}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {tr(
                    'Compare traditional Ramadan sweets per standard documented piece/serving.',
                    'Comparez les douceurs traditionnelles par portion documentée.',
                    'قارن الحلويات التقليدية لكل حصة موثقة.'
                  )}
                </p>
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" aria-hidden="true" />
            </div>

            <select
              aria-label={tr('Select Ramadan sweet to inspect', 'Choisir une pâtisserie', 'اختر حلوى رمضانية')}
              value={sweetCompareId}
              onChange={(e) => setSweetCompareId(e.target.value as typeof sweetCompareId)}
              className="h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="kalb-el-louz">{tr('Kalb El Louz / Chamia (Syrup-soaked semolina)', 'Kalb El Louz', 'قلب اللوز')}</option>
              <option value="zlabia-boufarik">{tr('Zlabia de Boufarik (Fried & honeyed)', 'Zlabia de Boufarik', 'زلابية بوفاريك')}</option>
              <option value="makroud-el-koucha">{tr('Makroud El Koucha (Baked date semolina)', 'Makroud El Koucha', 'مقروض الكوشة')}</option>
            </select>

            {sweetDish && (
              <div className="mz-well space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[var(--mz-ink-strong)]">
                      {pickText(sweetDish.name, lang)}
                    </span>
                    <DataQualityBadge origin={sweetDish.dataOrigin} lang={lang} />
                  </div>
                  <span className="font-mono text-xs text-[var(--mz-subtle)]">
                    {sweetDish.servingSizeG} g
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                  <div>
                    <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Energy', 'Énergie', 'الطاقة')}</span>
                    <span className="font-bold text-[var(--mz-high-text)]">
                      {formatNutrientValue(scaleNullableNutrient(sweetDish.per100g.energyKcal, sweetDish.servingSizeG, 'perServing', 0), 0, lang, 'kcal')}
                    </span>
                  </div>
                  <div>
                    <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Sugars', 'Sucres', 'السكريات')}</span>
                    <span className="font-bold">
                      {formatNutrientValue(scaleNullableNutrient(sweetDish.per100g.sugarG, sweetDish.servingSizeG, 'perServing', 1), 1, lang, 'g')}
                    </span>
                  </div>
                  <div>
                    <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Total Fat', 'Lipides', 'الدهون')}</span>
                    <span className="font-bold">
                      {formatNutrientValue(scaleNullableNutrient(sweetDish.per100g.totalFatG, sweetDish.servingSizeG, 'perServing', 1), 1, lang, 'g')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectDish(sweetDish)}
                  className="cursor-pointer text-xs font-semibold text-[var(--mz-primary)] hover:underline"
                >
                  {tr('Open full composition & alternatives →', 'Voir composition & conseils →', 'عرض التركيب الكامل والبدائل ←')}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Link to Condition Dietary Guidance */}
      {conditionGuidesEnabled && (
        <section className="mz-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
                {tr(
                  'Fasting & Medical Conditions',
                  'Jeûne & Pathologies Chroniques',
                  'الصيام والحالات الصحية المزمنة'
                )}
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'Specific Ramadan fasting precautions and food lists (Allowed, Moderate, Avoid) by health condition have moved to the dedicated Condition Guides.',
                  'Les précautions de jeûne et listes alimentaires (Autorisés, Modérés, À éviter) par pathologie sont regroupées dans les Guides par Pathologie.',
                  'نُقلت احتياطات الصيام وقوائم الأغذية (مسموح، باعتدال، يُتجنب) حسب كل حالة صحية إلى صفحة الأدلة الغذائية للأمراض.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="ramadan-conditions-cta"
            onClick={() => onNavigate('conditions')}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] whitespace-nowrap"
          >
            <span>
              {tr(
                'See dietary guidance by condition',
                'Voir les conseils alimentaires par pathologie',
                'اطّلع على الإرشادات الغذائية حسب الحالة الصحية'
              )}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      <MedicalDisclaimerBanner lang={lang} />
    </div>
  );
}
