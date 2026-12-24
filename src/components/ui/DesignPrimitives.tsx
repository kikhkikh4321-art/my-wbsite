import { useEffect, useState, type FormEvent } from 'react';
import { Droplets, Minus, Plus, RotateCcw } from 'lucide-react';
import type { Language } from '../../types/nutrition';

/* -------------------------------------------------------------------------- */
/* 1. Custom SVG Energy Adherence Ring                                        */
/* -------------------------------------------------------------------------- */
interface EnergyRingProps {
  consumed: number | null;
  target: number;
  lang: Language;
  size?: number;
  strokeWidth?: number;
}

export function EnergyRing({
  consumed,
  target,
  lang,
  size = 136,
  strokeWidth = 10,
}: EnergyRingProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const safeTarget = target > 0 ? target : 2000;
  const val = consumed ?? 0;
  const ratio = consumed === null ? 0 : Math.min(1, Math.max(0, val / safeTarget));
  const rawPct = consumed === null ? null : Math.round((val / safeTarget) * 100);
  const isOver = consumed !== null && val > safeTarget;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  const strokeColor = isOver
    ? 'var(--status-danger)'
    : rawPct !== null && rawPct >= 90
    ? 'var(--status-warning)'
    : 'var(--accent-primary)';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        consumed === null
          ? tr('Energy total unavailable', 'Énergie non disponible', 'إجمالي السعرات غير متوفر')
          : tr(
              `${Math.round(val)} of ${safeTarget} kcal (${rawPct}%)`,
              `${Math.round(val)} sur ${safeTarget} kcal (${rawPct} %)`,
              `${Math.round(val)} من ${safeTarget} سعرة \u2066(${rawPct}%)\u2069`
            )
      }
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 420ms cubic-bezier(0.2, 0.8, 0.2, 1), stroke 220ms ease',
          }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-2xl font-bold leading-none tabular-nums text-[var(--text-primary)]" dir="ltr">
          {consumed === null ? '—' : Math.round(val).toLocaleString(lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-FR' : 'en-US')}
        </span>
        <span className="mt-1 text-[11px] font-medium text-[var(--text-muted)]" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          {lang === 'ar'
            ? `من ${safeTarget.toLocaleString('en-US')} سعرة`
            : `/ ${safeTarget.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} kcal`}
        </span>
        {rawPct !== null && (
          <span
            className="mt-0.5 font-mono text-[11px] font-semibold tabular-nums"
            style={{ color: strokeColor }}
            dir="ltr"
          >
            {rawPct}%
          </span>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Refined Linear Macro Progress Bar (never hue-only)                      */
/* -------------------------------------------------------------------------- */
interface MacroProgressBarProps {
  label: string;
  valueText: string;
  target: number;
  unit: string;
  pct: number | null;
  colorVar: string;
  isOver?: boolean;
  note?: string;
}

export function MacroProgressBar({
  label,
  valueText,
  target,
  unit,
  pct,
  colorVar,
  isOver = false,
  note,
}: MacroProgressBarProps) {
  const clamped = pct === null ? 0 : Math.min(100, Math.max(0, pct));
  const barColor = isOver ? 'var(--status-danger)' : colorVar;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: barColor }}
            aria-hidden="true"
          />
          <span className="truncate">{label}</span>
        </span>
        <span className="font-mono text-xs tabular-nums whitespace-nowrap" dir="ltr">
          <strong className="font-semibold text-[var(--text-primary)]">{valueText}</strong>
          <span className="text-[var(--text-muted)]">
            {' '}
            / {target} {unit}
          </span>
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <div
          className="h-full rounded-full"
          style={{
            width: `${clamped}%`,
            backgroundColor: barColor,
            transition: 'width 320ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}
        />
      </div>

      {(note || isOver) && (
        <p
          className={`text-[11px] leading-snug ${
            isOver ? 'font-medium text-[var(--status-danger)]' : 'text-[var(--text-muted)]'
          }`}
        >
          {note}
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Unified Smart Iftar / Evening Hydration Card                            */
/* -------------------------------------------------------------------------- */
const HYDRATION_STORAGE_PREFIX = 'mizanutra_hydration_v1:';
const HYDRATION_GOAL_KEY = 'mizanutra_hydration_goal_ml_v1';
const DEFAULT_GOAL_ML = 2000;
const CUP_ML = 250;

function readStoredHydration(dateKey: string): number {
  try {
    const raw = window.localStorage.getItem(`${HYDRATION_STORAGE_PREFIX}${dateKey}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.min(10000, Math.round(parsed)) : 0;
  } catch {
    return 0;
  }
}

function readStoredGoal(): number {
  try {
    const raw = window.localStorage.getItem(HYDRATION_GOAL_KEY);
    const parsed = raw ? Number(raw) : DEFAULT_GOAL_ML;
    return Number.isFinite(parsed) && parsed >= 500 && parsed <= 6000 ? Math.round(parsed) : DEFAULT_GOAL_ML;
  } catch {
    return DEFAULT_GOAL_ML;
  }
}

interface HydrationTrackerCardProps {
  lang: Language;
  dateKey: string;
  ramadanMode?: boolean;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function HydrationTrackerCard({
  lang,
  dateKey,
  ramadanMode = false,
  onNotify,
}: HydrationTrackerCardProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [intakeMl, setIntakeMl] = useState<number>(() => readStoredHydration(dateKey));
  const [goalMl, setGoalMl] = useState<number>(() => readStoredGoal());
  const [customMlStr, setCustomMlStr] = useState<string>('200');
  const [showCustom, setShowCustom] = useState(false);

  useEffect(() => {
    setIntakeMl(readStoredHydration(dateKey));
  }, [dateKey]);

  const commitIntake = (next: number) => {
    const clamped = Math.max(0, Math.min(10000, Math.round(next)));
    setIntakeMl(clamped);
    try {
      window.localStorage.setItem(`${HYDRATION_STORAGE_PREFIX}${dateKey}`, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const commitGoal = (next: number) => {
    const clamped = Math.max(500, Math.min(6000, Math.round(next)));
    setGoalMl(clamped);
    try {
      window.localStorage.setItem(HYDRATION_GOAL_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(customMlStr);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 2000) return;
    commitIntake(intakeMl + amount);
    setShowCustom(false);
    onNotify?.(
      'info',
      tr(
        `Added ${Math.round(amount)} ml water.`,
        `${Math.round(amount)} ml d’eau ajoutés.`,
        `تمت إضافة ${Math.round(amount)} مل من الماء.`
      )
    );
  };

  const pct = Math.min(100, Math.round((intakeMl / Math.max(500, goalMl)) * 100));
  const remainingMl = Math.max(0, goalMl - intakeMl);
  const cupsDone = Math.round((intakeMl / CUP_ML) * 10) / 10;
  const cupsGoal = Math.round((goalMl / CUP_ML) * 10) / 10;
  const goalReached = intakeMl >= goalMl;

  return (
    <section
      aria-label={
        ramadanMode
          ? tr('Smart Iftar hydration tracker', 'Suivi hydratation Iftar', 'تتبع السوائل بين الإفطار والسحور')
          : tr('Daily hydration tracker', 'Suivi hydratation quotidien', 'تتبع ترطيب الجسم اليومي')
      }
      className="mz-card flex flex-col justify-between gap-5 p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-[var(--hydration-accent)]">
            {ramadanMode
              ? tr('Smart Iftar · Evening Hydration', 'Iftar intelligent · Hydratation', 'الإفطار الذكي · توزيع السوائل')
              : tr('Hydration · Saved locally', 'Hydratation · Enregistrée localement', 'الترطيب · محفوظ محلياً')}
          </p>
          <div className="flex flex-wrap items-baseline gap-2" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <span className="font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {(intakeMl / 1000).toFixed(2)} {lang === 'ar' ? 'لتر' : 'L'}
            </span>
            <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
              {lang === 'ar' ? (
                <span className="inline-flex items-center gap-1">
                  <span>من</span>
                  <bdi dir="ltr">{(goalMl / 1000).toFixed(2)}</bdi>
                  <span>لتر</span>
                  <bdi dir="ltr">({pct}%)</bdi>
                </span>
              ) : (
                `/ ${(goalMl / 1000).toFixed(2)} L (${pct}%)`
              )}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {goalReached
              ? tr(
                  `Goal reached (${cupsDone} cups logged).`,
                  `Objectif atteint (${cupsDone} verres enregistrés).`,
                  `تم بلوغ الهدف (${cupsDone} أكواب مسجلة).`
                )
              : tr(
                  `${remainingMl} ml remaining · ${cupsDone} of ${cupsGoal} cups (250 ml)`,
                  `${remainingMl} ml restants · ${cupsDone} sur ${cupsGoal} verres (250 ml)`,
                  `المتبقي ${remainingMl} مل · ${cupsDone} من ${cupsGoal} أكواب (250 مل)`
                )}
          </p>
        </div>

        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--status-info-bg)] text-[var(--hydration-accent)]">
          <Droplets className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>

      {/* Smooth Hydration Progress Bar */}
      <div className="space-y-2">
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
          role="progressbar"
          aria-valuenow={intakeMl}
          aria-valuemin={0}
          aria-valuemax={goalMl}
          aria-label={tr('Water intake progress', 'Progression hydrique', 'نسبة شرب الماء')}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${pct}%`,
              backgroundColor: goalReached ? 'var(--status-success)' : 'var(--hydration-accent)',
              transition: 'width 320ms cubic-bezier(0.2, 0.8, 0.2, 1), background-color 220ms ease',
            }}
          />
        </div>

        {/* Subtle Goal Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span>
            {ramadanMode
              ? tr(
                  'Sip steadily between Iftar and Suhoor; pair with mildly seasoned soups.',
                  'Buvez par petites gorgées entre l’Iftar et le Sahour.',
                  'اشرب الماء تدريجياً بين الإفطار والسحور مع تجنب المبالغة في الملح.'
                )
              : tr(
                  'Individual fluid targets vary with climate, activity, and health condition.',
                  'Les besoins varient selon la chaleur, l’activité et la santé.',
                  'تختلف احتياجات السوائل حسب الحرارة والنشاط والحالة الصحية.'
                )}
          </span>
          <div className="inline-flex shrink-0 items-center gap-1" dir="ltr">
            <button
              type="button"
              onClick={() => commitGoal(goalMl - 250)}
              disabled={goalMl <= 500}
              aria-label={tr('Decrease hydration goal by 250 ml', 'Réduire l’objectif de 250 ml', 'إنقاص الهدف بمقدار 250 مل')}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
            </button>
            <span className="px-1.5 font-mono text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
              {lang === 'ar' ? (
                <span className="inline-flex items-center gap-1">
                  <span>الهدف</span>
                  <bdi dir="ltr">{goalMl}</bdi>
                  <span>مل</span>
                </span>
              ) : (
                `${tr('Goal', 'Cible', 'الهدف')} ${goalMl} ml`
              )}
            </span>
            <button
              type="button"
              onClick={() => commitGoal(goalMl + 250)}
              disabled={goalMl >= 6000}
              aria-label={tr('Increase hydration goal by 250 ml', 'Augmenter l’objectif de 250 ml', 'زيادة الهدف بمقدار 250 مل')}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Increment Actions (40px+ crisp touch targets) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => commitIntake(intakeMl + CUP_ML)}
          className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tr('+1 cup (250 ml)', '+1 verre (250 ml)', '+1 كوب (250 مل)')}</span>
        </button>

        <button
          type="button"
          onClick={() => commitIntake(intakeMl + 500)}
          className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary-border)] whitespace-nowrap"
        >
          {lang === 'ar' ? (
            <span className="inline-flex items-center gap-1" dir="ltr">
              <span>+500</span>
              <span dir="rtl">مل</span>
            </span>
          ) : (
            <span dir="ltr">+500 ml</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowCustom((v) => !v)}
          aria-expanded={showCustom}
          className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-transparent px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] whitespace-nowrap"
        >
          {tr('Custom', 'Autre', 'مخصص')}
        </button>

        {intakeMl > 0 && (
          <>
            <button
              type="button"
              onClick={() => commitIntake(intakeMl - CUP_ML)}
              aria-label={tr('Subtract 1 cup (250 ml)', 'Retirer 1 verre (250 ml)', 'إنقاص كوب (250 مل)')}
              className="inline-flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => commitIntake(0)}
              aria-label={tr('Reset hydration counter', 'Réinitialiser le compteur', 'إعادة ضبط العداد')}
              className="inline-flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {showCustom && (
        <form onSubmit={handleCustomSubmit} className="flex items-center gap-2 pt-1">
          <label htmlFor={`hydration-custom-${dateKey}`} className="sr-only">
            {tr('Custom water amount in ml', 'Quantité personnalisée en ml', 'كمية الماء المخصصة بالمل')}
          </label>
          <input
            id={`hydration-custom-${dateKey}`}
            type="number"
            min={50}
            max={2000}
            step={50}
            value={customMlStr}
            onChange={(e) => setCustomMlStr(e.target.value)}
            className="h-10 w-28 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 font-mono text-xs tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <span className="text-xs text-[var(--text-muted)]">ml</span>
          <button
            type="submit"
            className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-[var(--mz-btn-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
          >
            {tr('Add', 'Ajouter', 'إضافة')}
          </button>
        </form>
      )}
    </section>
  );
}
