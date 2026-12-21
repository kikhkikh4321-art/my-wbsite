import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  GraduationCap,
  HeartPulse,
  Info,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import { Language, ThemeMode, UserExperienceId } from '../types/nutrition';
import {
  ONBOARDING_COPY,
  SelectableExperienceId,
  USER_EXPERIENCES,
} from '../utils/onboarding';
import { MizanLogoMark } from './MizanLogoMark';

interface OnboardingViewProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  totalCatalogCount: number;
  dishCount?: number;
  curatedFoodCount?: number;
  ciqualFoodCount?: number;
  currentExperience: UserExperienceId | null;
  isSwitching: boolean;
  onSelectExperience: (id: UserExperienceId) => void;
  onCancelSwitch?: () => void;
}

const CARD_ICONS: Record<SelectableExperienceId, typeof Compass> = {
  public: Compass,
  student: GraduationCap,
  professional: HeartPulse,
};

const CARD_DELAY_CLASSES = ['mz-delay-1', 'mz-delay-2', 'mz-delay-3'] as const;

export function OnboardingView({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  totalCatalogCount,
  dishCount,
  curatedFoodCount,
  ciqualFoodCount,
  currentExperience,
  isSwitching,
  onSelectExperience,
  onCancelSwitch,
}: OnboardingViewProps) {
  const t = UI_TEXT[lang];
  const isRtl = lang === 'ar';
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const [hoveredTooltipId, setHoveredTooltipId] = useState<SelectableExperienceId | null>(null);
  const [pinnedTooltipId, setPinnedTooltipId] = useState<SelectableExperienceId | null>(null);
  const hasOpenTooltip = hoveredTooltipId !== null || pinnedTooltipId !== null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (hasOpenTooltip) {
        setHoveredTooltipId(null);
        setPinnedTooltipId(null);
        return;
      }
      if (isSwitching && onCancelSwitch) {
        onCancelSwitch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasOpenTooltip, isSwitching, onCancelSwitch]);

  useEffect(() => {
    if (!hasOpenTooltip) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('[data-onboarding-tooltip]')) {
        setHoveredTooltipId(null);
        setPinnedTooltipId(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [hasOpenTooltip]);

  const heading = isSwitching
    ? pickText(ONBOARDING_COPY.headingSwitching, lang)
    : pickText(ONBOARDING_COPY.headingFirstVisit, lang);

  const subtitle = isSwitching
    ? pickText(ONBOARDING_COPY.subtitleSwitching, lang)
    : pickText(ONBOARDING_COPY.subtitleFirstVisit, lang);

  const themeLabel =
    theme === 'dark'
      ? tr('Switch to light mode', 'Passer en mode clair', 'التبديل إلى الوضع الفاتح')
      : tr('Switch to dark mode', 'Passer en mode sombre', 'التبديل إلى الوضع الداكن');

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      data-testid="onboarding-screen"
      className="relative flex min-h-screen flex-col bg-[var(--mz-bg)] text-[var(--mz-ink)]"
    >
      {/* Minimal Top Bar */}
      <header className="mz-header-bar relative z-20">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap">
            <MizanLogoMark className="h-7 w-7 shrink-0" />
            <span className="font-display text-lg font-bold tracking-tight text-[var(--mz-ink-strong)]">
              {t.brandName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-testid="theme-toggle"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              aria-pressed={theme === 'dark'}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:border-[var(--mz-border-strong)] hover:bg-[var(--mz-surface-subtle)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--mz-accent)]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--mz-muted)]" aria-hidden="true" />
              )}
            </button>

            <div
              role="group"
              aria-label={pickText(ONBOARDING_COPY.languageGroupAria, lang)}
              className="inline-flex items-center rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
            >
              {(['en', 'fr', 'ar'] as Language[]).map((code) => {
                const active = lang === code;
                const buttonLabel =
                  code === 'en' ? t.langEnglish : code === 'fr' ? t.langFrench : t.langArabic;
                const ariaLabel = pickText(ONBOARDING_COPY.languageNames[code], lang);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeLang(code)}
                    aria-pressed={active}
                    aria-label={ariaLabel}
                    title={ariaLabel}
                    className={`min-h-[34px] shrink-0 cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'bg-[var(--mz-surface)] text-[var(--mz-primary)] shadow-xs'
                        : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                    }`}
                  >
                    {buttonLabel}
                  </button>
                );
              })}
            </div>

            {isSwitching && onCancelSwitch && (
              <button
                type="button"
                onClick={onCancelSwitch}
                aria-label={pickText(ONBOARDING_COPY.returnButtonAria, lang)}
                title={pickText(ONBOARDING_COPY.returnButton, lang)}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)] hover:text-[var(--mz-primary)] whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {pickText(ONBOARDING_COPY.returnButton, lang)}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Centered Editorial Selection Canvas with faint zellige backdrop */}
      <div className="relative flex flex-1 flex-col justify-center overflow-x-clip">
        <div aria-hidden="true" className="mz-zellige-overlay pointer-events-none absolute inset-0" />
        <main
          aria-label={pickText(ONBOARDING_COPY.brandRegionAria, lang)}
          className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-1 flex-col justify-center px-4 py-6 sm:px-6 lg:py-8"
        >
          <div key={`header-${lang}`} className="mz-onboard-enter mz-delay-0 max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold tracking-wide text-[var(--mz-accent-text)]">
              {t.brandName} · {t.brandTagline}
            </p>
            <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.02em] text-[var(--mz-ink-strong)] [text-wrap:balance] sm:text-4xl lg:text-[2.5rem]">
              {heading}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--mz-muted)] sm:text-[15px]">
              {subtitle}
            </p>
            <p className="pt-0.5 text-xs font-medium text-[var(--mz-subtle)] tabular-nums">
              {typeof dishCount === 'number' &&
              typeof curatedFoodCount === 'number' &&
              typeof ciqualFoodCount === 'number' ? (
                <>
                  {tr(
                    `${dishCount} dishes · ${(curatedFoodCount + ciqualFoodCount).toLocaleString('en-US')} foods (${curatedFoodCount} curated + Ciqual imports)`,
                    `${dishCount} plats · ${(curatedFoodCount + ciqualFoodCount).toLocaleString('fr-FR')} aliments (${curatedFoodCount} sélectionnés + imports Ciqual)`,
                    `${dishCount} طبقاً · ${(curatedFoodCount + ciqualFoodCount).toLocaleString('en-US')} غذاءً (${curatedFoodCount} منتقاة + بيانات Ciqual المستوردة)`
                  )}
                </>
              ) : (
                <>
                  {totalCatalogCount} {pickText(ONBOARDING_COPY.statsEntries, lang)}
                </>
              )}
              <span aria-hidden="true" className="mx-2 text-[var(--mz-accent)]">
                ·
              </span>
              {pickText(ONBOARDING_COPY.statsCalculators, lang)}
              <span aria-hidden="true" className="mx-2 text-[var(--mz-accent)]">
                ·
              </span>
              {pickText(ONBOARDING_COPY.statsContexts, lang)}
            </p>
            <div className="flex flex-col items-start gap-3 pt-2.5 sm:flex-row sm:items-center sm:gap-4">
              <button
                type="button"
                data-testid="continue-as-guest"
                onClick={() => onSelectExperience('guest')}
                title={pickText(ONBOARDING_COPY.guestTooltip, lang)}
                aria-label={`${pickText(ONBOARDING_COPY.guestButton, lang)} — ${pickText(
                  ONBOARDING_COPY.guestTooltip,
                  lang
                )}`}
                className="group/guest inline-flex min-h-[54px] w-full shrink-0 cursor-pointer items-center justify-center gap-3 rounded-xl bg-[var(--mz-btn-primary)] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[var(--mz-btn-primary-hover)] active:translate-y-[0.5px] sm:w-auto whitespace-nowrap"
              >
                <span>
                  {isSwitching && currentExperience === 'guest'
                    ? pickText(ONBOARDING_COPY.guestCurrent, lang)
                    : pickText(ONBOARDING_COPY.guestButton, lang)}
                </span>
                <ArrowRight
                  className="h-5 w-5 shrink-0 transition-transform duration-150 group-hover/guest:translate-x-0.5 rtl:rotate-180 rtl:group-hover/guest:-translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)] sm:text-[13px]">
                {pickText(ONBOARDING_COPY.guestHint, lang)}
              </p>
            </div>
          </div>

          {/* Three Balanced Plain-Language Profile Cards */}
          <div className="mt-7 flex items-center gap-3">
            <span className="h-px flex-1 bg-[var(--mz-border)]" aria-hidden="true" />
            <p className="text-xs font-medium text-[var(--mz-subtle)]">
              {pickText(ONBOARDING_COPY.cardsDividerLabel, lang)}
            </p>
            <span className="h-px flex-1 bg-[var(--mz-border)]" aria-hidden="true" />
          </div>

          <section
            aria-label={pickText(ONBOARDING_COPY.cardsGroupAria, lang)}
            className="mt-4 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3"
          >
            {USER_EXPERIENCES.map((profile, idx) => {
              const Icon = CARD_ICONS[profile.id];
              const isCurrent = isSwitching && currentExperience === profile.id;
              const tooltipOpen = hoveredTooltipId === profile.id || pinnedTooltipId === profile.id;
              const tooltipId = `onboarding-tooltip-${profile.id}`;
              const titleText = pickText(profile.title, lang);
              const tooltipText = pickText(profile.tooltip, lang);
              const delayClass = CARD_DELAY_CLASSES[idx] ?? 'mz-delay-1';

              return (
                <article
                  key={`${profile.id}-${lang}`}
                  data-testid={`experience-card-${profile.id}`}
                  data-selected={isCurrent ? 'true' : 'false'}
                  className={`mz-onboard-enter mz-onboard-card mz-card-interactive ${delayClass} relative flex flex-col justify-between p-6 ${
                    isCurrent
                      ? 'border-[var(--mz-primary)] ring-1 ring-[var(--mz-primary)]'
                      : ''
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--mz-subtle)] tabular-nums">
                            {profile.index}
                            <span aria-hidden="true" className="mx-1.5 text-[var(--mz-accent)]">
                              /
                            </span>
                            <span className="font-semibold text-[var(--mz-primary)]">
                              {pickText(profile.roleTag, lang)}
                            </span>
                          </p>
                          {isCurrent && (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--mz-primary)]">
                              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{pickText(ONBOARDING_COPY.currentSelection, lang)}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div
                        data-onboarding-tooltip
                        className="relative shrink-0"
                        onMouseEnter={() => setHoveredTooltipId(profile.id)}
                        onMouseLeave={() =>
                          setHoveredTooltipId((prev) => (prev === profile.id ? null : prev))
                        }
                      >
                        <button
                          type="button"
                          aria-label={pickText(profile.tooltipButtonAria, lang)}
                          aria-expanded={tooltipOpen}
                          aria-describedby={tooltipOpen ? tooltipId : undefined}
                          title={tooltipText}
                          onFocus={() => setHoveredTooltipId(profile.id)}
                          onBlur={() =>
                            setHoveredTooltipId((prev) => (prev === profile.id ? null : prev))
                          }
                          onClick={() =>
                            setPinnedTooltipId((prev) => (prev === profile.id ? null : profile.id))
                          }
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--mz-subtle)] hover:bg-[var(--mz-surface-subtle)] hover:text-[var(--mz-primary)]"
                        >
                          <Info className="h-4 w-4" aria-hidden="true" />
                        </button>

                        {tooltipOpen && (
                          <div
                            id={tooltipId}
                            role="tooltip"
                            className="mz-animate-in absolute end-0 top-full z-20 mt-1.5 w-64 max-w-[calc(100vw-4rem)] rounded-xl border border-[#314742] bg-[#0F172A] px-3.5 py-2.5 text-start text-xs leading-relaxed text-[#F1F5F9] shadow-lg"
                          >
                            {tooltipText}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="font-display text-xl font-bold tracking-tight text-[var(--mz-ink-strong)]">
                        {titleText}
                      </h2>
                      <p className="text-[13.5px] leading-relaxed text-[var(--mz-muted)]">
                        {pickText(profile.description, lang)}
                      </p>
                    </div>

                    <ul className="space-y-2 border-t border-[var(--mz-border)] pt-3.5 text-[13px] leading-snug text-[var(--mz-ink)]">
                      {profile.highlights.map((item, hIdx) => (
                        <li key={hIdx} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="shrink-0 font-mono text-[var(--mz-accent)] select-none"
                          >
                            —
                          </span>
                          <span>{pickText(item, lang)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-[var(--mz-border)] pt-3.5">
                    <p className="text-[11px] font-medium text-[var(--mz-subtle)]">
                      {pickText(ONBOARDING_COPY.opensLabel, lang)}:{' '}
                      <span className="font-semibold text-[var(--mz-ink-strong)]">
                        {pickText(profile.destinationLabel, lang)}
                      </span>
                    </p>
                    <button
                      type="button"
                      data-testid={`select-experience-${profile.id}`}
                      aria-label={pickText(profile.cardAriaLabel, lang)}
                      onClick={() => onSelectExperience(profile.id)}
                      className="group/btn inline-flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--mz-border-strong)] bg-[var(--mz-surface)] px-4 py-2 text-sm font-semibold text-[var(--mz-ink-strong)] transition-colors hover:border-[var(--mz-primary)] hover:text-[var(--mz-primary)] active:translate-y-[0.5px]"
                    >
                      <span>{pickText(profile.ctaLabel, lang)}</span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover/btn:translate-x-0.5 rtl:rotate-180 rtl:group-hover/btn:-translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Plain-Language Privacy & Educational Note */}
          <div
            key={`guest-${lang}`}
            className="mz-onboard-enter mz-delay-4 mt-6 border-t border-[var(--mz-border)] pt-4"
          >
            <p className="max-w-3xl text-xs leading-relaxed text-[var(--mz-subtle)]">
              {pickText(ONBOARDING_COPY.reassuranceNote, lang)}
            </p>
          </div>
        </main>
      </div>

      {/* Discreet Institutional Colophon */}
      <footer className="relative z-10 border-t border-[var(--mz-border)] bg-[var(--mz-surface)]">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-1.5 px-4 py-3 text-xs text-[var(--mz-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-[var(--mz-ink-strong)]">
            {t.brandName} · {t.brandTagline}
          </p>
          <p>
            {isRtl
              ? 'بمبادرة من عدي عبدالقادر معتصم'
              : 'Initiated by Addi Abdelkader Mouatassim'}
          </p>
        </div>
      </footer>
    </div>
  );
}
