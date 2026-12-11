import { useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Cookie,
  FlaskConical,
  HelpCircle,
  Info,
  SearchCheck,
  Soup,
  Sprout,
  Utensils,
  Wheat,
  X,
} from 'lucide-react';
import { pickText } from '../i18n/translations';
import {
  AlgerianDish,
  DishCategory,
  Language,
  NullableNutrientProfile,
  NutritionDataOrigin,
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
  const resolved = origin ?? 'ingredient_calculated';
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
    <span className={`inline-flex items-center gap-1 ${tone}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Macronutrient Energy Distribution Chart                                 */
/* -------------------------------------------------------------------------- */
export function MacroDistributionChart({
  profile,
  lang,
}: {
  profile: NullableNutrientProfile;
  lang: Language;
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
        <span className="font-mono text-[11px] tabular-nums text-[var(--mz-subtle)]">
          {breakdown.totalMacroKcal} kcal {tr('from macros', 'des macros', 'من المغذيات')}
        </span>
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
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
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
      className={`no-print mz-animate-in fixed bottom-6 left-1/2 z-50 flex max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-xl ${palette}`}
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
        aria-label="Dismiss notification"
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
export function CatalogSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading scientific data">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-24 w-full animate-pulse rounded-2xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)]"
        />
      ))}
    </div>
  );
}
