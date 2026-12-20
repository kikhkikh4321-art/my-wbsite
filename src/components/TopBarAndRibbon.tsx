import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Database,
  FileText,
  FlaskConical,
  HeartPulse,
  Menu,
  Moon,
  Scale,
  Search,
  Sun,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { pickText, UI_TEXT } from '../i18n/translations';
import { ActiveTab, Language, ThemeMode } from '../types/nutrition';
import { ONBOARDING_COPY } from '../utils/onboarding';
import { MizanLogoMark } from './MizanLogoMark';
import { PWAInstallButton } from './PWAControls';

interface TopBarAndRibbonProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeTab: ActiveTab;
  builderMode: 'builder' | 'compare';
  librarySubMode: 'library' | 'cms';
  onNavigate: (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
    }
  ) => void;
  onOpenGlobalSearch: () => void;
  compareCount: number;
  dishCount?: number;
  experienceLabel?: string;
  onOpenExperiencePicker?: () => void;
  conditionGuidesEnabled?: boolean;
}

type DropdownId = 'encyclopedia' | 'tools' | 'research' | null;

export function TopBarAndRibbon({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  activeTab,
  builderMode,
  librarySubMode,
  onNavigate,
  onOpenGlobalSearch,
  compareCount,
  dishCount,
  experienceLabel,
  onOpenExperiencePicker,
  conditionGuidesEnabled = true,
}: TopBarAndRibbonProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const { configured: authConfigured, user: authUser } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownId>(null);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleGo = (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
    }
  ) => {
    onNavigate(tab, sub);
    setOpenDropdown(null);
    setMobileMenuOpen(false);
  };

  const isEncyclopediaActive = activeTab === 'dishes' || activeTab === 'database';
  const isToolsActive =
    activeTab === 'conditions' ||
    activeTab === 'calculators' ||
    activeTab === 'builder_compare' ||
    activeTab === 'ramadan' ||
    activeTab === 'diary';
  const isResearchActive = activeTab === 'library_cms' || activeTab === 'quality';
  const isAboutActive = activeTab === 'about';

  const themeToggleLabel =
    theme === 'dark'
      ? tr('Switch to light mode', 'Passer en mode clair', 'التبديل إلى الوضع الفاتح')
      : tr('Switch to dark mode', 'Passer en mode sombre', 'التبديل إلى الوضع الداكن');

  return (
    <>
    <header className={`no-print mz-header-bar sticky top-0 z-40 ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3 lg:gap-8">
        {/* Zone 1: Brand Emblem & Wordmark */}
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            handleGo('dishes');
          }}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[var(--mz-ink-strong)] hover:opacity-90 sm:gap-2.5"
        >
          <MizanLogoMark className="h-6 w-6 shrink-0 sm:h-7 sm:w-7" />
          <span className="font-display text-[15px] font-bold tracking-tight sm:text-[1.2rem]">
            {t.brandName}
          </span>
        </a>

        {/* Zone 2: Organized Dropdown Menus with Icons & Short Descriptions */}
        <nav
          ref={navRef}
          aria-label={tr('Primary navigation', 'Navigation principale', 'التنقل الرئيسي')}
          className="hidden items-center gap-5 text-sm font-medium text-[var(--mz-muted)] lg:flex xl:gap-7"
        >
          {/* Encyclopedia Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === 'encyclopedia'}
              onClick={() => setOpenDropdown((v) => (v === 'encyclopedia' ? null : 'encyclopedia'))}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 py-1.5 whitespace-nowrap ${
                isEncyclopediaActive
                  ? 'font-semibold text-[var(--mz-primary)]'
                  : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
              }`}
            >
              <span>{tr('Encyclopedia', 'Encyclopédie', 'الموسوعة')}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 opacity-75 transition-transform duration-150 ${
                  openDropdown === 'encyclopedia' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
              {isEncyclopediaActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-[var(--mz-primary)]"
                />
              )}
            </button>

            {openDropdown === 'encyclopedia' && (
              <div className="mz-animate-in mz-dropdown-panel absolute left-0 top-full mt-3 w-80 p-2 rtl:left-auto rtl:right-0">
                <button
                  type="button"
                  onClick={() => handleGo('dishes')}
                  className={`flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'dishes'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <Utensils className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {t.navDishes}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        `${dishCount ?? 62} traditional dishes with regional variations and context.`,
                        `${dishCount ?? 62} plats traditionnels, variantes régionales et repères.`,
                        `${dishCount ?? 62} طبقاً تقليدياً مع التنويعات الجهوية والسياق الغذائي.`
                      )}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGo('database', { databaseSubMode: 'table' })}
                  className={`mt-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'database'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <Database className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {t.navDatabase}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Per-100 g reference table separating raw and cooked foods.',
                        'Table pour 100 g distinguant strictement cru et cuit.',
                        'جدول مرجعي لكل 100 غ يفصل بدقة بين النيء والمطبوخ.'
                      )}
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Clinical Tools Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === 'tools'}
              onClick={() => setOpenDropdown((v) => (v === 'tools' ? null : 'tools'))}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 py-1.5 whitespace-nowrap ${
                isToolsActive
                  ? 'font-semibold text-[var(--mz-primary)]'
                  : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
              }`}
            >
              <span>{tr('Clinical Tools', 'Outils Cliniques', 'الأدوات السريرية')}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 opacity-75 transition-transform duration-150 ${
                  openDropdown === 'tools' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
              {isToolsActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-[var(--mz-primary)]"
                />
              )}
            </button>

            {openDropdown === 'tools' && (
              <div className="mz-animate-in mz-dropdown-panel absolute left-0 top-full mt-3 w-80 p-2 rtl:left-auto rtl:right-0">
                {conditionGuidesEnabled && (
                  <button
                    type="button"
                    onClick={() => handleGo('conditions')}
                    className={`mb-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                      activeTab === 'conditions'
                        ? 'bg-[var(--mz-primary-soft)]'
                        : 'hover:bg-[var(--mz-surface-subtle)]'
                    }`}
                  >
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                      <HeartPulse className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                        {tr('Condition Guides', 'Guides Pathologies', 'أدلة الأمراض')}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                        {tr(
                          '15 common conditions: Allowed, Moderate & Avoid Algerian food lists.',
                          '15 pathologies : listes Autorisés, Modérés & À éviter.',
                          '15 حالة صحية: قوائم المسموح والمعتدل والممنوع من الأغذية.'
                        )}
                      </span>
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleGo('calculators')}
                  className={`flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'calculators'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <Calculator className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {t.navCalculators}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        '12 validated equations: BMI, BMR, TDEE, macros & fluid.',
                        '12 équations validées : IMC, MB, DET, macros et hydratation.',
                        '12 معادلة سريرية: مؤشر الكتلة والأيض والطاقة والمغذيات.'
                      )}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGo('builder_compare', { builderMode: 'builder' })}
                  className={`mt-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'builder_compare' && builderMode === 'builder'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {t.primaryCtaBuilder}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Combine ingredients with cooking yield factors and export CSV.',
                        'Calculez vos recettes selon la cuisson et exportez en CSV.',
                        'احسب تركيب وصفاتك حسب طريقة الطهي مع تصدير CSV.'
                      )}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGo('builder_compare', { builderMode: 'compare' })}
                  className={`mt-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'builder_compare' && builderMode === 'compare'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <Scale className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--mz-ink-strong)]">
                      <span>{t.utilityCompareCount}</span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--mz-primary)]">
                        {compareCount}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Compare up to four dishes or foods side by side.',
                        'Comparez jusqu’à quatre plats ou aliments côte à côte.',
                        'قارن حتى أربعة أطباق أو أغذية جنباً إلى جنب.'
                      )}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGo('diary')}
                  className={`mt-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'diary'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {tr('Daily Meal Diary', 'Journal Alimentaire', 'مفكرة الوجبات اليومية')}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Log meals using Algerian household measures and track targets.',
                        'Suivez vos repas quotidiens et vos cibles nutritionnelles.',
                        'سجّل وجباتك بالمقاييس المحلية وتابع أهدافك اليومية.'
                      )}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGo('ramadan')}
                  className={`mt-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'ramadan'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-accent-soft)] text-[var(--mz-accent-text)]">
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {tr('Ramadan Clinical Guide', 'Nutrition Ramadan', 'تغذية رمضان السريرية')}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Iftar & Suhoor menus, sodium pacing, and fasting safety.',
                        'Repas Iftar/Sahour équilibrés et précautions cliniques.',
                        'وجبات إفطار وسحور متوازنة وإرشادات سلامة الصيام.'
                      )}
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Research & Library Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === 'research'}
              onClick={() => setOpenDropdown((v) => (v === 'research' ? null : 'research'))}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 py-1.5 whitespace-nowrap ${
                isResearchActive
                  ? 'font-semibold text-[var(--mz-primary)]'
                  : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
              }`}
            >
              <span>{t.navLibraryCms}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 opacity-75 transition-transform duration-150 ${
                  openDropdown === 'research' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
              {isResearchActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-[var(--mz-primary)]"
                />
              )}
            </button>

            {openDropdown === 'research' && (
              <div className="mz-animate-in mz-dropdown-panel absolute left-0 top-full mt-3 w-80 p-2 rtl:left-auto rtl:right-0">
                <button
                  type="button"
                  onClick={() => handleGo('library_cms', { librarySubMode: 'library' })}
                  className={`flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'library_cms' && librarySubMode === 'library'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {tr('Scientific Library', 'Bibliothèque Scientifique', 'المكتبة العلمية')}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Traceable WHO, FAO, EFSA, and KDIGO primary guidelines.',
                        'Références primaires OMS, FAO, EFSA et KDIGO vérifiées.',
                        'مصادر مؤسسية موثقة من منظمة الصحة العالمية وFAO وKDIGO.'
                      )}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGo('library_cms', { librarySubMode: 'cms' })}
                  className={`mt-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'library_cms' && librarySubMode === 'cms'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {tr('Articles & Lessons CMS', 'Articles & Cours (CMS)', 'المقالات والدروس')}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Structured guides, student lessons, and local notes.',
                        'Guides structurés, cours étudiants et notes locales.',
                        'أدلة تعليمية ودروس منظمة للطلبة وملاحظات محلية.'
                      )}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGo('quality')}
                  className={`mt-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-start ${
                    activeTab === 'quality'
                      ? 'bg-[var(--mz-primary-soft)]'
                      : 'hover:bg-[var(--mz-surface-subtle)]'
                  }`}
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                      {tr('Data Quality & Reviewers', 'Qualité & Réviseurs', 'جودة البيانات والمراجعون')}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[var(--mz-muted)]">
                      {tr(
                        'Completeness matrix, reviewer allow-list, and data sources.',
                        'Matrice de complétude, réviseurs et sources des données.',
                        'مصفوفة الاكتمال، سجل المراجعين، ومصادر البيانات.'
                      )}
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Direct About Link */}
          <button
            type="button"
            onClick={() => handleGo('about')}
            className={`relative inline-flex shrink-0 cursor-pointer items-center py-1.5 whitespace-nowrap ${
              isAboutActive
                ? 'font-semibold text-[var(--mz-primary)]'
                : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            <span>{t.navAbout}</span>
            {isAboutActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-[var(--mz-primary)]"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Search, Theme Toggle, EN/FR/AR Segmented Control, Primary CTA */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <PWAInstallButton lang={lang} />
          <button
            type="button"
            onClick={onOpenGlobalSearch}
            aria-label={t.globalSearchLabel}
            title={t.globalSearchLabel}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] text-xs font-medium text-[var(--mz-ink)] hover:border-[var(--mz-border-strong)] hover:bg-[var(--mz-surface-subtle)] whitespace-nowrap sm:h-9 sm:w-auto sm:px-2.5"
          >
            <Search className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
            <span className="hidden xl:inline">{tr('Search', 'Rechercher', 'بحث')}</span>
          </button>

          <button
            type="button"
            data-testid="theme-toggle"
            onClick={onToggleTheme}
            aria-label={themeToggleLabel}
            title={themeToggleLabel}
            aria-pressed={theme === 'dark'}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:border-[var(--mz-border-strong)] hover:bg-[var(--mz-surface-subtle)] sm:h-9 sm:w-9"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-[var(--mz-accent)] sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[var(--mz-muted)] sm:h-4 sm:w-4" aria-hidden="true" />
            )}
          </button>

          {/* Polished Segmented Language Switcher */}
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex items-center rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
          >
            {(['en', 'fr', 'ar'] as Language[]).map((code) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  data-lang-option={code}
                  onClick={() => onChangeLang(code)}
                  aria-pressed={active}
                  className={`shrink-0 cursor-pointer rounded-md px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap sm:px-2 sm:text-[11px] ${
                    active
                      ? 'bg-[var(--mz-surface)] text-[var(--mz-primary)] shadow-xs'
                      : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                  }`}
                >
                  {code === 'en' ? t.langEnglish : code === 'fr' ? t.langFrench : t.langArabic}
                </button>
              );
            })}
          </div>

          {authConfigured && (
            <button
              type="button"
              data-testid="header-account-button"
              onClick={() => handleGo('account')}
              aria-current={activeTab === 'account' ? 'page' : undefined}
              className={`hidden h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap sm:inline-flex ${
                activeTab === 'account'
                  ? 'border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]'
                  : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:border-[var(--mz-primary)] hover:bg-[var(--mz-surface-subtle)]'
              }`}
            >
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {authUser
                  ? tr('Account', 'Compte', 'الحساب')
                  : tr('Log in', 'Connexion', 'تسجيل الدخول')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleGo('builder_compare', { builderMode: 'builder' })}
            className="hidden h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--mz-btn-primary)] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[var(--mz-btn-primary-hover)] active:translate-y-[0.5px] whitespace-nowrap sm:inline-flex"
          >
            {t.primaryCtaBuilder}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:bg-[var(--mz-surface-subtle)] sm:h-9 sm:w-9 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="mz-animate-in border-t border-[var(--mz-border)] bg-[var(--mz-surface)] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {[
              { label: t.navDishes, active: activeTab === 'dishes', fn: () => handleGo('dishes') },
              {
                label: t.navDatabase,
                active: activeTab === 'database',
                fn: () => handleGo('database', { databaseSubMode: 'table' }),
              },
              ...(conditionGuidesEnabled
                ? [
                    {
                      label: tr('Condition Dietary Guides', 'Guides Pathologies', 'أدلة الأمراض الغذائية'),
                      active: activeTab === 'conditions',
                      fn: () => handleGo('conditions'),
                    },
                  ]
                : []),
              {
                label: t.navCalculators,
                active: activeTab === 'calculators',
                fn: () => handleGo('calculators'),
              },
              {
                label: t.primaryCtaBuilder,
                active: activeTab === 'builder_compare' && builderMode === 'builder',
                fn: () => handleGo('builder_compare', { builderMode: 'builder' }),
              },
              {
                label: `${t.utilityCompareCount} (${compareCount})`,
                active: activeTab === 'builder_compare' && builderMode === 'compare',
                fn: () => handleGo('builder_compare', { builderMode: 'compare' }),
              },
              {
                label: tr('Daily Meal Diary', 'Journal Alimentaire', 'مفكرة الوجبات اليومية'),
                active: activeTab === 'diary',
                fn: () => handleGo('diary'),
              },
              {
                label: tr('Ramadan Nutrition Guide', 'Guide Ramadan', 'دليل تغذية رمضان'),
                active: activeTab === 'ramadan',
                fn: () => handleGo('ramadan'),
              },
              {
                label: t.navLibraryCms,
                active: activeTab === 'library_cms',
                fn: () => handleGo('library_cms', { librarySubMode: 'library' }),
              },
              {
                label: tr('Data Quality & Reviewers', 'Qualité & Réviseurs', 'جودة البيانات والمراجعون'),
                active: activeTab === 'quality',
                fn: () => handleGo('quality'),
              },
              { label: t.navAbout, active: activeTab === 'about', fn: () => handleGo('about') },
              ...(authConfigured
                ? [
                    {
                      label: authUser
                        ? tr('Account', 'Compte', 'الحساب')
                        : tr('Log in', 'Connexion', 'تسجيل الدخول'),
                      active: activeTab === 'account',
                      fn: () => handleGo('account'),
                    },
                  ]
                : []),
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.fn}
                className={`flex min-h-[42px] w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium ${
                  item.active
                    ? 'bg-[var(--mz-btn-primary)] text-white'
                    : 'text-[var(--mz-ink)] hover:bg-[var(--mz-surface-subtle)]'
                }`}
              >
                <span>{item.label}</span>
              </button>
            ))}

            {onOpenExperiencePicker && (
              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[var(--mz-border)] pt-2">
                <PWAInstallButton lang={lang} compact />
                <button
                  type="button"
                  data-testid="mobile-change-experience"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenExperiencePicker();
                  }}
                  title={pickText(ONBOARDING_COPY.switcherTooltip, lang)}
                  className="flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-start text-xs font-semibold text-[var(--mz-primary)] hover:border-[var(--mz-primary)]"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {pickText(ONBOARDING_COPY.switcherAction, lang)}
                    </span>
                  </span>
                  {experienceLabel && (
                    <span className="shrink-0 font-normal text-[var(--mz-muted)]">
                      {experienceLabel}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>

    {/* Mobile Bottom Tab Bar (<= 58px + safe-area, RTL-aware) */}
    <nav
      aria-label={tr('Mobile quick navigation', 'Navigation rapide mobile', 'التنقل السريع للجوال')}
      data-testid="mobile-bottom-nav"
      className="no-print mz-mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 lg:hidden"
    >
      {[
        {
          id: 'dishes',
          label: tr('Dishes', 'Plats', 'الأطباق'),
          active: activeTab === 'dishes',
          icon: Utensils,
          onClick: () => handleGo('dishes'),
        },
        {
          id: 'foods',
          label: tr('Foods', 'Aliments', 'الأطعمة'),
          active: activeTab === 'database',
          icon: Database,
          onClick: () => handleGo('database', { databaseSubMode: 'table' }),
        },
        {
          id: 'calculators',
          label: tr('Calc.', 'Calc.', 'حاسبات'),
          active: activeTab === 'calculators',
          icon: Calculator,
          onClick: () => handleGo('calculators'),
        },
        {
          id: 'diary',
          label: tr('Diary', 'Journal', 'المفكرة'),
          active: activeTab === 'diary',
          icon: CalendarDays,
          onClick: () => handleGo('diary'),
        },
        {
          id: 'more',
          label: tr('More', 'Plus', 'المزيد'),
          active: mobileMenuOpen,
          icon: Menu,
          onClick: () => setMobileMenuOpen((v) => !v),
        },
      ].map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={tab.onClick}
            aria-current={tab.active && tab.id !== 'more' ? 'page' : undefined}
            aria-expanded={tab.id === 'more' ? mobileMenuOpen : undefined}
            className={`relative flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-semibold ${
              tab.active
                ? 'text-[var(--mz-primary)]'
                : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {tab.active && tab.id !== 'more' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-3 top-0 h-[2px] rounded-b-full bg-[var(--mz-primary)]"
              />
            )}
            <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-full">{tab.label}</span>
          </button>
        );
      })}
    </nav>
    </>
  );
}
