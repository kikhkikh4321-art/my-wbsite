import { useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Cookie,
  ExternalLink,
  FlaskConical,
  HelpCircle,
  Info,
  SearchCheck,
  ShieldCheck,
  Soup,
  Sprout,
  Utensils,
  Wheat,
  X,
} from 'lucide-react';
import { pickText } from '../i18n/translations';
import type { ResponsiveFoodMedia } from '../data/foodMedia';
import { findExpertReviewer } from '../data/reviewers';
import {
  AlgerianDish,
  DishCategory,
  ExtendedNutrientKey,
  ExtendedNutrientProfile,
  Language,
  NullableNutrientProfile,
  NutrientKey,
  NutrientRangeMap,
  NutritionDataOrigin,
  ReviewRecord,
} from '../types/nutrition';
import { formatNutrientValue, getDataOriginLabel, getDataOriginToneClass } from '../utils/formatters';
import { calculateMacroEnergyBreakdown } from '../utils/nutritionMathVisuals';

/* -------------------------------------------------------------------------- */
/* 1. Scientific Terminology Tooltip (Hover & Keyboard Focus Accessible)      */
/* -------------------------------------------------------------------------- */
interface ScientificTooltipProps {
  term: string;
  explanation: string;
}

export function ScientificTooltip({ term, explanation }: ScientificTooltipProps) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;
  const tipId = useId();

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={`${term}: ${explanation}`}
        aria-describedby={open ? tipId : undefined}
        onFocus={() => setHovered(true)}
        onBlur={() => {
          setHovered(false);
          setPinned(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((v) => !v);
        }}
        className="ms-1 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded text-[var(--mz-subtle)] hover:text-[var(--mz-primary)]"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-1.5 w-60 -translate-x-1/2 rounded-xl border border-[#314742] bg-[#0F172A] px-3 py-2 text-start text-[11px] font-normal leading-relaxed text-[#F1F5F9] shadow-lg"
        >
          <span className="block font-semibold text-[#E9C378]">{term}</span>
          <span className="mt-0.5 block text-[#E2E8F0]">{explanation}</span>
        </span>
      )}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Non-Hue-Only Data Quality & Provenance Indicator                        */
/* -------------------------------------------------------------------------- */
export function DataQualityBadge({
  origin,
  lang,
}: {
  origin?: NutritionDataOrigin;
  lang: Language;
}) {
  const resolved = origin ?? 'estimated';
  const label = getDataOriginLabel(resolved, lang);
  const tone = getDataOriginToneClass(resolved);

  const Icon =
    resolved === 'laboratory_measured'
      ? FlaskConical
      : resolved === 'ingredient_calculated'
      ? Calculator
      : resolved === 'research_needed'
      ? SearchCheck
      : Info;

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium leading-none whitespace-nowrap ${tone}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ReviewProvenanceBadge({
  review,
  sourceUrl,
  lang,
}: {
  review?: ReviewRecord | null;
  sourceUrl?: string;
  lang: Language;
}) {
  const safeHref = sourceUrl && /^https?:\/\//i.test(sourceUrl) ? sourceUrl : null;
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const reviewer = review?.reviewerId ? findExpertReviewer(review.reviewerId) : undefined;
  const hasValidReview = Boolean(review && reviewer && review.reviewedAt);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--mz-muted)]">
      {hasValidReview && review && reviewer ? (
        <span className="inline-flex items-center gap-1 font-medium text-[var(--mz-ink)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>
            {tr('Expert-reviewed', 'Révisé par un expert', 'مُراجع من قِبل خبير')}{' '}
            {review.reviewedAt} · {reviewer.name} ({reviewer.credentials})
          </span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 font-medium text-[var(--mz-subtle)]">
          <Info className="h-3.5 w-3.5 text-[var(--mz-subtle)]" aria-hidden="true" />
          <span>
            {tr('Not yet expert-reviewed', 'Pas encore révisé par un expert', 'لم يُراجع من قِبل خبير بعد')}
          </span>
        </span>
      )}
      {safeHref && (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[var(--mz-primary)] underline underline-offset-2 hover:text-[var(--mz-btn-primary-hover)]"
        >
          <span>{tr('Reference Database Source', 'Source de référence', 'رابط المصدر العلمي')}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

const EXTENDED_META: {
  key: ExtendedNutrientKey;
  unit: string;
  decimals: number;
  label: { en: string; fr: string; ar: string };
}[] = [
  { key: 'vitaminAUg', unit: 'µg', decimals: 1, label: { en: 'Vitamin A', fr: 'Vitamine A', ar: 'فيتامين A' } },
  { key: 'vitaminB12Ug', unit: 'µg', decimals: 2, label: { en: 'Vitamin B12', fr: 'Vitamine B12', ar: 'فيتامين B12' } },
  { key: 'folateUg', unit: 'µg', decimals: 0, label: { en: 'Folate', fr: 'Folates', ar: 'حمض الفوليك' } },
  { key: 'zincMg', unit: 'mg', decimals: 2, label: { en: 'Zinc', fr: 'Zinc', ar: 'الزنك' } },
  { key: 'magnesiumMg', unit: 'mg', decimals: 0, label: { en: 'Magnesium', fr: 'Magnésium', ar: 'المغنيسيوم' } },
  { key: 'cholesterolMg', unit: 'mg', decimals: 0, label: { en: 'Cholesterol', fr: 'Cholestérol', ar: 'الكوليسترول' } },
  { key: 'addedSugarG', unit: 'g', decimals: 1, label: { en: 'Added Sugar', fr: 'Sucres ajoutés', ar: 'السكريات المضافة' } },
];

const RANGE_META: Record<NutrientKey, { unit: string; label: { en: string; fr: string; ar: string } }> = {
  energyKcal: { unit: 'kcal', label: { en: 'Energy', fr: 'Énergie', ar: 'الطاقة' } },
  proteinG: { unit: 'g', label: { en: 'Protein', fr: 'Protéines', ar: 'البروتين' } },
  carbsG: { unit: 'g', label: { en: 'Carbs', fr: 'Glucides', ar: 'الكربوهيدرات' } },
  fiberG: { unit: 'g', label: { en: 'Fiber', fr: 'Fibres', ar: 'الألياف' } },
  sugarG: { unit: 'g', label: { en: 'Sugars', fr: 'Sucres', ar: 'السكريات' } },
  totalFatG: { unit: 'g', label: { en: 'Total Fat', fr: 'Lipides', ar: 'الدهون' } },
  saturatedFatG: { unit: 'g', label: { en: 'Saturated Fat', fr: 'Saturés', ar: 'الدهون المشبعة' } },
  sodiumMg: { unit: 'mg', label: { en: 'Sodium', fr: 'Sodium', ar: 'الصوديوم' } },
  potassiumMg: { unit: 'mg', label: { en: 'Potassium', fr: 'Potassium', ar: 'البوتاسيوم' } },
  phosphorusMg: { unit: 'mg', label: { en: 'Phosphorus', fr: 'Phosphore', ar: 'الفوسفور' } },
  calciumMg: { unit: 'mg', label: { en: 'Calcium', fr: 'Calcium', ar: 'الكالسيوم' } },
  ironMg: { unit: 'mg', label: { en: 'Iron', fr: 'Fer', ar: 'الحديد' } },
  vitaminCMg: { unit: 'mg', label: { en: 'Vitamin C', fr: 'Vitamine C', ar: 'فيتامين C' } },
};

export function ExtendedMicronutrientsGrid({
  extendedNutrients,
  nutrientRanges,
  lang,
}: {
  extendedNutrients?: Partial<ExtendedNutrientProfile>;
  nutrientRanges?: NutrientRangeMap;
  lang: Language;
}) {
  const hasExtended = extendedNutrients && Object.keys(extendedNutrients).length > 0;
  const rangeEntries = nutrientRanges
    ? (Object.entries(nutrientRanges) as [NutrientKey, { min: number; max: number } | undefined][]).filter(
        ([, r]) => Boolean(r)
      )
    : [];

  if (!hasExtended && rangeEntries.length === 0) return null;

  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  return (
    <div className="space-y-4 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
      {rangeEntries.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-[var(--mz-ink-strong)]">
            {tr(
              'Documented Preparation Variance (per 100 g)',
              'Plage de variation documentée (pour 100 g)',
              'نطاق التباين الموثق حسب التحضير (لكل 100 غ)'
            )}
          </h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {rangeEntries.map(([key, range]) => {
              if (!range) return null;
              const meta = RANGE_META[key];
              return (
                <div
                  key={key}
                  className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[var(--mz-ink)]"
                >
                  <span className="font-sans font-medium text-[var(--mz-muted)]">{meta.label[lang]}: </span>
                  <span className="font-semibold text-[var(--mz-ink-strong)]">
                    {range.min}–{range.max} {meta.unit}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {hasExtended && (
        <div>
          <h4 className="text-xs font-semibold text-[var(--mz-ink-strong)]">
            {tr(
              'Extended Micronutrients & Sterols (per 100 g — unmeasured fields remain Unavailable)',
              'Micronutriments étendus & stérols (pour 100 g — données manquantes non imputées)',
              'المغذيات الدقيقة الإضافية (لكل 100 غ — الحقول غير المقاسة تبقى غير متوفرة)'
            )}
          </h4>
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {EXTENDED_META.map((item) => {
              const rawVal = extendedNutrients?.[item.key] ?? null;
              return (
                <div
                  key={item.key}
                  className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1.5 text-xs"
                >
                  <dt className="text-[11px] font-medium text-[var(--mz-muted)]">{item.label[lang]}</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                    {rawVal === null ? (
                      <span className="font-sans font-normal text-[var(--mz-subtle)]">
                        {formatNutrientValue(null, item.decimals, lang)}
                      </span>
                    ) : (
                      <>
                        {formatNutrientValue(rawVal, item.decimals, lang)}{' '}
                        <span className="font-normal text-[var(--mz-subtle)]">{item.unit}</span>
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Macronutrient Energy Distribution Chart                                 */
/* -------------------------------------------------------------------------- */
export function MacroDistributionChart({
  profile,
  lang,
  servingSizeG,
  basis = 'per100g',
}: {
  profile: NullableNutrientProfile;
  lang: Language;
  servingSizeG?: number;
  basis?: 'per100g' | 'perServing';
}) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const breakdown = calculateMacroEnergyBreakdown(profile);

  if (!breakdown) {
    return (
      <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 text-xs text-[var(--mz-muted)]">
        {tr(
          'Macronutrient energy distribution chart is omitted because one or more macronutrient baselines are currently Unavailable.',
          'Le graphique de répartition des macronutriments est omis car une valeur de base est Non disponible.',
          'تم إخفاء مخطط توزيع المغذيات الكبرى لعدم توفر إحدى قيم المغذيات الأساسية.'
        )}
      </div>
    );
  }

  const totalPerServingKcal =
    basis === 'perServing'
      ? profile.energyKcal !== null
        ? Math.round(profile.energyKcal)
        : breakdown.totalMacroKcal
      : servingSizeG && profile.energyKcal !== null
      ? Math.round((profile.energyKcal * servingSizeG) / 100)
      : null;

  return (
    <div className="space-y-3 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center text-xs font-semibold text-[var(--mz-ink-strong)]">
          <span>
            {tr(
              'Macronutrient Energy Contribution (% of macro kcal)',
              'Répartition Énergétique des Macronutriments (% kcal)',
              'التوزيع الطاقوي للمغذيات الكبرى (% من السعرات)'
            )}
          </span>
          <ScientificTooltip
            term={tr('Atwater Factors', 'Facteurs d’Atwater', 'معاملات أتواتر')}
            explanation={tr(
              'Computed using 4 kcal/g for protein and carbohydrates and 9 kcal/g for total fat.',
              'Calculé avec 4 kcal/g pour protéines/glucides et 9 kcal/g pour lipides.',
              'يُحسب باستخدام 4 سعرات/غ للبروتين والكربوهيدرات و9 سعرات/غ للدهون.'
            )}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[var(--mz-muted)]">
          <span>
            {basis === 'perServing'
              ? `${breakdown.totalMacroKcal} kcal ${tr('from macros per serving', 'des macros par portion', 'من المغذيات لكل حصة')}`
              : `${breakdown.totalMacroKcal} ${tr('kcal per 100 g (macros)', 'kcal pour 100 g (macros)', 'سعرة لكل 100 غ (مغذيات)')}`}
          </span>
          {totalPerServingKcal !== null && (
            <span className="font-semibold text-[var(--mz-primary)]">
              {basis === 'perServing'
                ? `${tr('Total per serving:', 'Total par portion :', 'الإجمالي لكل حصة:')} ${totalPerServingKcal} kcal`
                : `${tr(
                    `Total per serving (${servingSizeG} g):`,
                    `Total par portion (${servingSizeG} g) :`,
                    `الإجمالي لكل حصة (${servingSizeG} غ):`
                  )} ${totalPerServingKcal} kcal`}
            </span>
          )}
        </div>
      </div>

      {/* Crisp Stacked Proportional Bar */}
      <div
        className="flex h-3 w-full overflow-hidden rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)]"
        role="img"
        aria-label={`${tr('Protein', 'Protéines', 'بروتين')} ${breakdown.proteinPct}%, ${tr(
          'Carbs',
          'Glucides',
          'كربوهيدرات'
        )} ${breakdown.carbsPct}%, ${tr('Fat', 'Lipides', 'دهون')} ${breakdown.fatPct}%`}
      >
        {breakdown.proteinPct > 0 && (
          <div style={{ width: `${breakdown.proteinPct}%` }} className="bg-[#0F4C45] dark:bg-[#2B9B8E]" />
        )}
        {breakdown.carbsPct > 0 && (
          <div style={{ width: `${breakdown.carbsPct}%` }} className="bg-[#56988F] dark:bg-[#64748B]" />
        )}
        {breakdown.fatPct > 0 && (
          <div style={{ width: `${breakdown.fatPct}%` }} className="bg-[#C8963E] dark:bg-[#D9A952]" />
        )}
      </div>

      <dl className="grid grid-cols-3 gap-3 text-xs">
        <div className="flex items-start gap-2">
          <span
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-xs bg-[#0F4C45] dark:bg-[#2B9B8E]"
            aria-hidden="true"
          />
          <div>
            <dt className="font-medium text-[var(--mz-muted)]">{tr('Protein', 'Protéines', 'البروتين')}</dt>
            <dd className="font-mono font-semibold tabular-nums text-[var(--mz-ink-strong)]">
              {breakdown.proteinPct}% · {breakdown.proteinKcal}{' '}
              <span className="font-normal text-[var(--mz-subtle)]">kcal</span>
            </dd>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <span
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-xs bg-[#56988F] dark:bg-[#64748B]"
            aria-hidden="true"
          />
          <div>
            <dt className="font-medium text-[var(--mz-muted)]">{tr('Carbs', 'Glucides', 'الكربوهيدرات')}</dt>
            <dd className="font-mono font-semibold tabular-nums text-[var(--mz-ink-strong)]">
              {breakdown.carbsPct}% · {breakdown.carbsKcal}{' '}
              <span className="font-normal text-[var(--mz-subtle)]">kcal</span>
            </dd>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <span
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-xs bg-[#C8963E] dark:bg-[#D9A952]"
            aria-hidden="true"
          />
          <div>
            <dt className="font-medium text-[var(--mz-muted)]">{tr('Fat', 'Lipides', 'الدهون')}</dt>
            <dd className="font-mono font-semibold tabular-nums text-[var(--mz-ink-strong)]">
              {breakdown.fatPct}% · {breakdown.fatKcal}{' '}
              <span className="font-normal text-[var(--mz-subtle)]">kcal</span>
            </dd>
          </div>
        </div>
      </dl>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Architectural Scientific Specimen Plate (Zero-Misleading-Photo Header)  */
/* -------------------------------------------------------------------------- */
const CATEGORY_LABELS: Record<DishCategory, { en: string; fr: string; ar: string }> = {
  couscous: { en: 'Couscous Variety', fr: 'Couscous', ar: 'كسكس' },
  soup: { en: 'Traditional Soup', fr: 'Soupe / Chorba', ar: 'حساء / شربة' },
  tajine_stew: { en: 'Main Dish / Tajine', fr: 'Plat / Tajine', ar: 'طبق / طاجين' },
  flatbread_pastry: { en: 'Flatbread / Savory', fr: 'Pain / Salé', ar: 'خبز / مملحات' },
  bread_dough: { en: 'Bread & Dough', fr: 'Pain & Pâte', ar: 'خبز وعجائن' },
  legume_dish: { en: 'Legume Dish', fr: 'Légumineuses', ar: 'بقوليات' },
  regional_dish: { en: 'Regional Heritage', fr: 'Spécialité Régionale', ar: 'طبق جهوي' },
  dessert: { en: 'Traditional Confection', fr: 'Pâtisserie', ar: 'حلويات تقليدية' },
  traditional_drink: { en: 'Beverage', fr: 'Boisson', ar: 'مشروب' },
};

export function DishSpecimenPlate({
  dish,
  index,
  lang,
}: {
  dish: AlgerianDish;
  index: number;
  lang: Language;
}) {
  const catMeta = CATEGORY_LABELS[dish.category] ?? CATEGORY_LABELS.regional_dish;
  const Icon =
    dish.category === 'soup'
      ? Soup
      : dish.category === 'bread_dough' || dish.category === 'flatbread_pastry'
      ? Wheat
      : dish.category === 'legume_dish'
      ? Sprout
      : dish.category === 'dessert'
      ? Cookie
      : Utensils;

  const isEmeraldTint = index % 2 === 0;

  return (
    <div
      className={`relative flex aspect-[4/3] w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--mz-border)] p-4 ${
        isEmeraldTint ? 'bg-[var(--mz-surface-subtle)]' : 'bg-[var(--mz-bg)]'
      }`}
    >
      <div aria-hidden="true" className="mz-zellige-overlay pointer-events-none absolute inset-0" />

      <div className="relative flex items-center justify-between text-[11px] font-medium text-[var(--mz-subtle)]">
        <span>{catMeta[lang]}</span>
        <span className="font-mono tabular-nums">MZ-{String(index + 1).padStart(3, '0')}</span>
      </div>

      <div className="relative flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-primary)]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold tabular-nums text-[var(--mz-ink-strong)]">
            {dish.per100g.energyKcal === null ? (
              formatNutrientValue(null, 0, lang)
            ) : (
              <>
                {formatNutrientValue(dish.per100g.energyKcal, 0, lang)}{' '}
                <span className="font-sans text-xs font-normal text-[var(--mz-subtle)]">
                  kcal / 100 g
                </span>
              </>
            )}
          </p>
          <p className="truncate text-xs text-[var(--mz-muted)]">{pickText(dish.region, lang)}</p>
        </div>
      </div>

      <div className="relative flex items-center justify-between border-t border-[var(--mz-border)] pt-2 text-[11px] text-[var(--mz-subtle)]">
        <span className="truncate">{pickText(dish.servingLabel, lang)}</span>
        <span className="shrink-0 font-mono tabular-nums">{dish.servingSizeG} g</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Toast Notification Banner (Solid Opaque High-Contrast Surface)          */
/* -------------------------------------------------------------------------- */
export interface ToastMessage {
  id: number;
  tone: 'success' | 'error' | 'info';
  text: string;
}

export function ToastNotification({
  toast,
  onDismiss,
  lang = 'en',
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
  lang?: Language;
}) {
  if (!toast) return null;

  const palette =
    toast.tone === 'error'
      ? 'border-[var(--mz-high-border)] bg-[var(--mz-surface-elevated)] text-[var(--mz-high-text)]'
      : 'border-[var(--mz-primary-border)] bg-[var(--mz-surface-elevated)] text-[var(--mz-ink-strong)]';

  const Icon =
    toast.tone === 'error' ? AlertTriangle : toast.tone === 'success' ? CheckCircle2 : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print mz-animate-in fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-xl lg:bottom-6 ${palette}`}
    >
      <Icon
        className={`h-4 w-4 shrink-0 ${
          toast.tone === 'error' ? 'text-[var(--mz-high-text)]' : 'text-[var(--mz-primary)]'
        }`}
        aria-hidden="true"
      />
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={
          lang === 'ar' ? 'إغلاق الإشعار' : lang === 'fr' ? 'Fermer la notification' : 'Dismiss notification'
        }
        className="ms-1 cursor-pointer rounded-md p-1 text-[var(--mz-subtle)] hover:bg-[var(--mz-surface-subtle)] hover:text-[var(--mz-ink-strong)]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Back To Top Floating Control                                            */
/* -------------------------------------------------------------------------- */
export function BackToTopButton({ label }: { label: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 360);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label={label}
      title={label}
      className="no-print mz-animate-in fixed right-6 bottom-6 z-40 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 text-xs font-semibold text-[var(--mz-ink-strong)] shadow-md hover:border-[var(--mz-primary)] hover:text-[var(--mz-primary)] rtl:left-6 rtl:right-auto"
    >
      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Clean Loading Skeleton Block                                            */
/* -------------------------------------------------------------------------- */
export function CatalogSkeleton({ rows = 3, lang = 'en' }: { rows?: number; lang?: Language }) {
  return (
    <div
      className="space-y-4"
      role="status"
      aria-busy="true"
      aria-label={
        lang === 'ar'
          ? 'جارٍ تحميل البيانات العلمية'
          : lang === 'fr'
          ? 'Chargement des données scientifiques'
          : 'Loading scientific data'
      }
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-24 w-full animate-pulse rounded-2xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)]"
        />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Responsive Multi-Format <picture> Element (AVIF + WebP + Sizes)         */
/* -------------------------------------------------------------------------- */
export function FoodResponsivePicture({
  media,
  alt,
  sizes,
  className,
  priority = false,
  onError,
}: {
  media: ResponsiveFoodMedia | string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  onError?: () => void;
}) {
  if (typeof media === 'string') {
    return (
      <img
        src={media}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        onError={onError}
        className={className}
      />
    );
  }

  return (
    <picture className="block h-full w-full">
      <source
        type="image/avif"
        srcSet={`${media.avif480} 480w, ${media.avif960} 960w`}
        sizes={sizes}
      />
      <source
        type="image/webp"
        srcSet={`${media.webp480} 480w, ${media.webp960} 960w`}
        sizes={sizes}
      />
      <img
        src={media.webp960}
        alt={alt}
        width={media.width}
        height={media.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        onError={onError}
        className={className}
      />
    </picture>
  );
}
