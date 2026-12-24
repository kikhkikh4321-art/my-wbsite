import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  CalendarDays,
  ClipboardCheck,
  Database,
  FileText,
  FlaskConical,
  HeartPulse,
  Info,
  Mail,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  ScrollText,
  Search,
  ShieldCheck,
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
  legalTab?: 'privacy' | 'terms';
  onNavigate: (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
      legalTab?: 'privacy' | 'terms';
    }
  ) => void;
  onNavigateToContact?: () => void;
  onOpenGlobalSearch: () => void;
  compareCount: number;
  dishCount?: number;
  experienceLabel?: string;
  onOpenExperiencePicker?: () => void;
  conditionGuidesEnabled?: boolean;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: typeof Utensils;
  active: boolean;
  accentAmber?: boolean;
  trailing?: number;
  onClick: () => void;
}

export function TopBarAndRibbon({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  activeTab,
  builderMode,
  librarySubMode,
  legalTab = 'privacy',
  onNavigate,
  onNavigateToContact,
  onOpenGlobalSearch,
  compareCount,
  experienceLabel,
  onOpenExperiencePicker,
  conditionGuidesEnabled = true,
  sidebarCollapsed = false,
  onToggleSidebar,
}: TopBarAndRibbonProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const { configured: authConfigured, user: authUser } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleGo = (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
      legalTab?: 'privacy' | 'terms';
    }
  ) => {
    onNavigate(tab, sub);
    setMobileMenuOpen(false);
  };

  const themeToggleLabel =
    theme === 'dark'
      ? tr('Switch to light mode', 'Passer en mode clair', 'التبديل إلى الوضع الفاتح')
      : tr('Switch to dark mode', 'Passer en mode sombre', 'التبديل إلى الوضع الداكن');

  const navGroups: { heading: string; items: NavItem[] }[] = [
    {
      heading: tr('Encyclopedia', 'Encyclopédie', 'الموسوعة'),
      items: [
        {
          id: 'dishes',
          label: t.navDishes,
          icon: Utensils,
          active: activeTab === 'dishes',
          onClick: () => handleGo('dishes'),
        },
        {
          id: 'database',
          label: t.navDatabase,
          icon: Database,
          active: activeTab === 'database',
          onClick: () => handleGo('database', { databaseSubMode: 'table' }),
        },
      ],
    },
    {
      heading: tr('Tools & Tracking', 'Outils & Suivi', 'الأدوات والمتابعة'),
      items: [
        {
          id: 'diary',
          label: tr('Daily Meal Diary', 'Journal Alimentaire', 'مفكرة الوجبات'),
          icon: CalendarDays,
          active: activeTab === 'diary',
          onClick: () => handleGo('diary'),
        },
        {
          id: 'ramadan',
          label: tr('Ramadan Guide', 'Guide Ramadan', 'تغذية رمضان'),
          icon: Moon,
          active: activeTab === 'ramadan',
          accentAmber: true,
          onClick: () => handleGo('ramadan'),
        },
        {
          id: 'calculators',
          label: t.navCalculators,
          icon: Calculator,
          active: activeTab === 'calculators',
          onClick: () => handleGo('calculators'),
        },
        {
          id: 'builder',
          label: t.primaryCtaBuilder,
          icon: FlaskConical,
          active: activeTab === 'builder_compare' && builderMode === 'builder',
          onClick: () => handleGo('builder_compare', { builderMode: 'builder' }),
        },
        {
          id: 'compare',
          label: t.utilityCompareCount,
          icon: Scale,
          active: activeTab === 'builder_compare' && builderMode === 'compare',
          trailing: compareCount,
          onClick: () => handleGo('builder_compare', { builderMode: 'compare' }),
        },
        ...(conditionGuidesEnabled
          ? [
              {
                id: 'conditions',
                label: tr('Condition Guides', 'Guides Pathologies', 'الأدلة الصحية'),
                icon: HeartPulse,
                active: activeTab === 'conditions',
                onClick: () => handleGo('conditions'),
              },
            ]
          : []),
      ],
    },
    {
      heading: tr('Research & Info', 'Recherche & Info', 'المصادر والمعلومات'),
      items: [
        {
          id: 'library',
          label: tr('Scientific Library', 'Bibliothèque', 'المكتبة العلمية'),
          icon: BookOpen,
          active: activeTab === 'library_cms' && librarySubMode === 'library',
          onClick: () => handleGo('library_cms', { librarySubMode: 'library' }),
        },
        {
          id: 'articles',
          label: tr('Articles & Lessons', 'Articles & Cours', 'المقالات والدروس'),
          icon: FileText,
          active: activeTab === 'library_cms' && librarySubMode === 'cms',
          onClick: () => handleGo('library_cms', { librarySubMode: 'cms' }),
        },
        {
          id: 'quality',
          label: tr('Data Quality', 'Qualité Données', 'جودة البيانات'),
          icon: ClipboardCheck,
          active: activeTab === 'quality',
          onClick: () => handleGo('quality'),
        },
        {
          id: 'about',
          label: t.navAbout,
          icon: Info,
          active: activeTab === 'about',
          onClick: () => handleGo('about'),
        },
      ],
    },
  ];

  const legalContactItems: NavItem[] = [
    {
      id: 'privacy',
      label: tr('Privacy Policy', 'Confidentialité', 'سياسة الخصوصية'),
      icon: ShieldCheck,
      active: activeTab === 'privacy' && legalTab === 'privacy',
      onClick: () => handleGo('privacy', { legalTab: 'privacy' }),
    },
    {
      id: 'terms',
      label: tr('Terms', 'Conditions', 'الشروط'),
      icon: ScrollText,
      active: activeTab === 'privacy' && legalTab === 'terms',
      onClick: () => handleGo('privacy', { legalTab: 'terms' }),
    },
    {
      id: 'contact',
      label: tr('Contact', 'Contact', 'التواصل'),
      icon: Mail,
      active: false,
      onClick: () => {
        setMobileMenuOpen(false);
        if (onNavigateToContact) {
          onNavigateToContact();
        } else {
          handleGo('about');
        }
      },
    },
  ];

  const activeSectionLabel = (() => {
    switch (activeTab) {
      case 'dishes':
        return t.navDishes;
      case 'database':
        return t.navDatabase;
      case 'conditions':
        return tr('Condition Guides', 'Guides Pathologies', 'الأدلة الصحية');
      case 'calculators':
        return t.navCalculators;
      case 'builder_compare':
        return builderMode === 'compare' ? t.utilityCompareCount : t.primaryCtaBuilder;
      case 'library_cms':
        return librarySubMode === 'cms'
          ? tr('Articles & Lessons', 'Articles & Cours', 'المقالات والدروس')
          : tr('Scientific Library', 'Bibliothèque Scientifique', 'المكتبة العلمية');
      case 'ramadan':
        return tr('Ramadan Nutrition Guide', 'Guide Ramadan', 'دليل تغذية رمضان');
      case 'diary':
        return tr('Daily Meal Diary', 'Journal Alimentaire', 'مفكرة الوجبات اليومية');
      case 'quality':
        return tr('Data Quality & Reviewers', 'Qualité & Réviseurs', 'جودة البيانات والمراجعون');
      case 'about':
        return t.navAbout;
      case 'privacy':
        return tr('Privacy & Terms', 'Confidentialité & Conditions', 'الخصوصية والشروط');
      case 'account':
        return tr('Account', 'Compte', 'الحساب');
      default:
        return t.brandName;
    }
  })();

  return (
    <>
      {/* Desktop Collapsible Sidebar Rail */}
      <aside
        aria-label={tr('Primary navigation', 'Navigation principale', 'التنقل الرئيسي')}
        className={`no-print mz-sidebar-rail fixed inset-y-0 start-0 z-40 hidden flex-col lg:flex ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {/* Rail Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[var(--border-hairline)] ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              handleGo('dishes');
            }}
            className="inline-flex min-w-0 items-center gap-2.5 text-[var(--text-primary)] hover:opacity-90"
            title={t.brandName}
          >
            <MizanLogoMark className="h-7 w-7 shrink-0" />
            {!sidebarCollapsed && (
              <span className="truncate font-display text-[1.08rem] font-bold tracking-tight whitespace-nowrap">
                {t.brandName}
              </span>
            )}
          </a>

          {!sidebarCollapsed && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={tr('Collapse sidebar', 'Réduire la barre latérale', 'طي الشريط الجانبي')}
              title={tr('Collapse sidebar', 'Réduire la barre latérale', 'طي الشريط الجانبي')}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <PanelLeftClose className="h-4 w-4 rtl:scale-x-[-1]" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Grouped Rail Navigation */}
        <nav className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5">
          {sidebarCollapsed && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={tr('Expand sidebar', 'Déplier la barre latérale', 'توسيع الشريط الجانبي')}
              title={tr('Expand sidebar', 'Déplier la barre latérale', 'توسيع الشريط الجانبي')}
              className="mx-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <PanelLeftOpen className="h-4 w-4 rtl:scale-x-[-1]" aria-hidden="true" />
            </button>
          )}

          {authConfigured && !(activeTab === 'account' && !authUser) && (
            <button
              type="button"
              data-testid="sidebar-account-button"
              onClick={() => handleGo('account')}
              aria-current={activeTab === 'account' ? 'page' : undefined}
              title={
                sidebarCollapsed
                  ? authUser
                    ? tr('Account', 'Compte', 'الحساب')
                    : tr('Log in', 'Connexion', 'تسجيل الدخول')
                  : undefined
              }
              className={`flex min-h-[36px] w-full cursor-pointer items-center rounded-xl border border-[var(--border-hairline)] text-xs font-semibold ${
                sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3 text-start'
              } ${
                activeTab === 'account'
                  ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && (
                <span className="truncate whitespace-nowrap">
                  {authUser
                    ? tr('Account', 'Compte', 'الحساب')
                    : tr('Log in', 'Connexion', 'تسجيل الدخول')}
                </span>
              )}
            </button>
          )}

          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-0.5">
              {!sidebarCollapsed && (
                <p className="px-3 pb-0.5 text-[10.5px] font-medium leading-tight tracking-wide text-[var(--text-muted)]">
                  {group.heading}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    aria-current={item.active ? 'page' : undefined}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`group flex min-h-[34px] w-full cursor-pointer items-center rounded-xl text-[13px] font-medium ${
                      sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3 text-start'
                    } ${
                      item.active
                        ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon
                      className={`h-[16px] w-[16px] shrink-0 ${
                        item.active
                          ? 'text-[var(--accent-primary)]'
                          : item.accentAmber
                          ? 'text-[var(--accent-secondary)]'
                          : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                      }`}
                      aria-hidden="true"
                    />
                    {!sidebarCollapsed && (
                      <>
                        <span className="min-w-0 flex-1 truncate whitespace-nowrap">{item.label}</span>
                        {typeof item.trailing === 'number' && (
                          <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                            {item.trailing}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          <div className="space-y-0.5 border-t border-[var(--border-hairline)] pt-2.5">
            {!sidebarCollapsed && (
              <p className="px-3 pb-0.5 text-[10.5px] font-medium leading-tight tracking-wide text-[var(--text-muted)]">
                {tr('Legal & Contact', 'Mentions & Contact', 'القانونية والتواصل')}
              </p>
            )}
            {legalContactItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`sidebar-${item.id}-link`}
                  onClick={item.onClick}
                  aria-current={item.active ? 'page' : undefined}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`group flex min-h-[34px] w-full cursor-pointer items-center rounded-xl text-[13px] font-medium ${
                    sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3 text-start'
                  } ${
                    item.active
                      ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    className={`h-[16px] w-[16px] shrink-0 ${
                      item.active
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                    }`}
                    aria-hidden="true"
                  />
                  {!sidebarCollapsed && (
                    <span className="min-w-0 flex-1 truncate whitespace-nowrap">{item.label}</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Bottom Utility Area in Sidebar */}
        {onOpenExperiencePicker && (
          <div className="shrink-0 border-t border-[var(--border-hairline)] p-2.5">
            <button
              type="button"
              onClick={onOpenExperiencePicker}
              title={pickText(ONBOARDING_COPY.switcherTooltip, lang)}
              className={`flex min-h-[34px] w-full cursor-pointer items-center rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${
                sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3 text-start'
              }`}
            >
              <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && (
                <span className="min-w-0 flex-1 truncate whitespace-nowrap">
                  {experienceLabel ?? pickText(ONBOARDING_COPY.switcherAction, lang)}
                </span>
              )}
            </button>
          </div>
        )}
      </aside>

      {/* Glass Top Utility Header (Offset cleanly on desktop via CSS class passed or sibling layout) */}
      <header
        className={`no-print mz-header-bar sticky top-0 z-30 h-14 w-full sm:h-16 ${
          scrolled ? 'is-scrolled' : ''
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1260px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          {/* Mobile Brand Mark / Desktop Active Section Title */}
          <div className="flex min-w-0 items-center gap-2.5">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                handleGo('dishes');
              }}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[var(--text-primary)] lg:hidden"
            >
              <MizanLogoMark className="h-6 w-6 shrink-0" />
              <span className="font-display text-[15px] font-bold tracking-tight">
                {t.brandName}
              </span>
            </a>

            <div className="hidden min-w-0 items-center gap-2 lg:flex">
              <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {activeSectionLabel}
              </span>
            </div>
          </div>

          {/* Utility Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PWAInstallButton lang={lang} />

            <button
              type="button"
              onClick={onOpenGlobalSearch}
              aria-label={t.globalSearchLabel}
              title={t.globalSearchLabel}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] whitespace-nowrap sm:h-10 sm:w-auto sm:px-3"
            >
              <Search className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="hidden sm:inline">{tr('Search', 'Rechercher', 'بحث')}</span>
              <kbd className="hidden rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] xl:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              data-testid="theme-toggle"
              onClick={onToggleTheme}
              aria-label={themeToggleLabel}
              title={themeToggleLabel}
              aria-pressed={theme === 'dark'}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] sm:h-10 sm:w-10"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--accent-secondary)]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              )}
            </button>

            <div
              role="group"
              aria-label={tr('Language switcher', 'Sélecteur de langue', 'تبديل اللغة')}
              className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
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
                    className={`shrink-0 cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap sm:min-h-[32px] sm:px-2.5 ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {code === 'en' ? t.langEnglish : code === 'fr' ? t.langFrench : t.langArabic}
                  </button>
                );
              })}
            </div>

            {authConfigured && !(activeTab === 'account' && !authUser) && (
              <button
                type="button"
                data-testid="header-account-button"
                onClick={() => handleGo('account')}
                aria-current={activeTab === 'account' ? 'page' : undefined}
                className={`hidden h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap sm:inline-flex ${
                  activeTab === 'account'
                    ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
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
              aria-label={
                mobileMenuOpen
                  ? tr('Close navigation menu', 'Fermer le menu de navigation', 'إغلاق قائمة التنقل')
                  : tr('Open navigation menu', 'Ouvrir le menu de navigation', 'فتح قائمة التنقل')
              }
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Sheet Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={tr('Mobile navigation', 'Navigation mobile', 'قائمة التنقل')}
        >
          <div
            className="fixed inset-0 bg-[var(--mz-backdrop)] backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <nav className="mz-animate-in relative z-10 flex h-full w-[min(320px,84vw)] flex-col bg-[var(--bg-surface)] border-inline-end border-[var(--border-hairline)] shadow-2xl">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4">
              <div className="inline-flex items-center gap-2">
                <MizanLogoMark className="h-6 w-6 shrink-0" />
                <span className="font-display text-base font-bold text-[var(--text-primary)]">
                  {t.brandName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={tr('Close menu', 'Fermer le menu', 'إغلاق القائمة')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {authConfigured && !(activeTab === 'account' && !authUser) && (
                <button
                  type="button"
                  data-testid="drawer-account-button"
                  onClick={() => handleGo('account')}
                  aria-current={activeTab === 'account' ? 'page' : undefined}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm font-semibold ${
                    activeTab === 'account'
                      ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {authUser
                      ? tr('Account', 'Compte', 'الحساب')
                      : tr('Log in', 'Connexion', 'تسجيل الدخول')}
                  </span>
                </button>
              )}

              {navGroups.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-[var(--text-muted)]">
                    {group.heading}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className={`flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                          item.active
                            ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)]'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            item.active
                              ? 'text-[var(--accent-primary)]'
                              : item.accentAmber
                              ? 'text-[var(--accent-secondary)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="flex-1 text-start">{item.label}</span>
                        {typeof item.trailing === 'number' && (
                          <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                            {item.trailing}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}

              <div className="space-y-1 border-t border-[var(--border-hairline)] pt-4">
                <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-[var(--text-muted)]">
                  {tr('Legal & Contact', 'Mentions & Contact', 'القانونية والتواصل')}
                </p>
                {legalContactItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`drawer-${item.id}-link`}
                      onClick={item.onClick}
                      aria-current={item.active ? 'page' : undefined}
                      className={`flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                        item.active
                          ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          item.active
                            ? 'text-[var(--accent-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="flex-1 text-start">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {onOpenExperiencePicker && (
              <div className="shrink-0 space-y-2 border-t border-[var(--border-hairline)] p-3">
                <PWAInstallButton lang={lang} compact />
                <button
                  type="button"
                  data-testid="mobile-change-experience"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenExperiencePicker();
                  }}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--accent-primary)]"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{pickText(ONBOARDING_COPY.switcherAction, lang)}</span>
                  </span>
                  {experienceLabel && (
                    <span className="shrink-0 font-normal text-[var(--text-muted)]">
                      {experienceLabel}
                    </span>
                  )}
                </button>
              </div>
            )}
          </nav>
        </div>
      )}

      {/* Thumb-Friendly Mobile Bottom Navigation Bar (5 destinations + safe-area inset) */}
      <nav
        aria-label={tr('Mobile quick navigation', 'Navigation rapide mobile', 'التنقل السريع للجوال')}
        data-testid="mobile-bottom-nav"
        className="no-print mz-mobile-bottom-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 lg:hidden"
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
            id: 'diary',
            label: tr('Diary', 'Journal', 'المفكرة'),
            active: activeTab === 'diary',
            icon: CalendarDays,
            onClick: () => handleGo('diary'),
          },
          {
            id: 'ramadan',
            label: tr('Ramadan', 'Ramadan', 'رمضان'),
            active: activeTab === 'ramadan',
            icon: Moon,
            onClick: () => handleGo('ramadan'),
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
              className={`relative flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium ${
                tab.active
                  ? 'font-semibold text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.active && tab.id !== 'more' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 top-0 h-[2px] rounded-b-full bg-[var(--accent-primary)]"
                />
              )}
              <Icon className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
