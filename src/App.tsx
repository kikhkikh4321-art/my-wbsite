import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { AboutView } from './components/AboutView';
import { AlgerianDishesView } from './components/AlgerianDishesView';
import { CalculatorId, CalculatorsView } from './components/CalculatorsView';
import { FoodDatabaseView } from './components/FoodDatabaseView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { LibraryAndCmsView } from './components/LibraryAndCmsView';
import { NotFoundView } from './components/NotFoundView';
import { OnboardingView } from './components/OnboardingView';
import { RecipeBuilderAndCompareView } from './components/RecipeBuilderAndCompareView';
import { BackToTopButton, ToastMessage, ToastNotification } from './components/ScientificComponents';
import { SiteFooter } from './components/SiteFooter';
import { TopBarAndRibbon } from './components/TopBarAndRibbon';
import { pickText, UI_TEXT } from './i18n/translations';
import {
  ActiveTab,
  AlgerianDish,
  ApprovalStatus,
  FoodItem,
  Language,
  ThemeMode,
  UserExperienceId,
} from './types/nutrition';
import {
  buildUnifiedDishes,
  buildUnifiedFoods,
  computeEncyclopediaStats,
  dishToFoodItem,
} from './utils/encyclopediaEngine';
import {
  getExperienceDestination,
  getExperienceLabel,
  getOnboardingDocumentTitle,
  ONBOARDING_COPY,
  shouldShowOnboardingOnLoad,
} from './utils/onboarding';
import {
  buildPathForRoute,
  getDocumentTitle,
  parseRouteFromPathname,
  RouteState,
} from './utils/routing';
import {
  loadAdminDishes,
  loadAdminFoods,
  loadApprovalOverrides,
  loadLanguage,
  loadTheme,
  loadUserExperience,
  saveAdminDishes,
  saveAdminFoods,
  saveApprovalOverrides,
  saveLanguage,
  saveTheme,
  saveUserExperience,
} from './utils/storage';

export default function App() {
  const initialRoute = useMemo(() => parseRouteFromPathname(window.location.pathname), []);

  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [userExperience, setUserExperience] = useState<UserExperienceId | null>(() =>
    loadUserExperience()
  );
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() =>
    shouldShowOnboardingOnLoad(
      loadUserExperience(),
      window.location.search,
      window.location.pathname
    )
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [databaseSubMode, setDatabaseSubMode] = useState<'table' | 'admin'>(
    initialRoute.databaseSubMode ?? 'table'
  );
  const [builderCompareMode, setBuilderCompareMode] = useState<'builder' | 'compare'>(
    initialRoute.builderMode ?? 'builder'
  );
  const [librarySubMode, setLibrarySubMode] = useState<'library' | 'cms'>(
    initialRoute.librarySubMode ?? 'library'
  );

  const [compareIds, setCompareIds] = useState<string[]>([
    'dish:couscous-algerois',
    'dish:couscous-kabyle',
  ]);
  const [incomingRecipeFood, setIncomingRecipeFood] = useState<FoodItem | null>(null);
  const [initialCalcId, setInitialCalcId] = useState<CalculatorId | undefined>(undefined);
  const [initialPortionKey, setInitialPortionKey] = useState<string | undefined>(undefined);

  // Global search & deep modal inspection state
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [selectedDishModal, setSelectedDishModal] = useState<AlgerianDish | null>(null);
  const [initialFoodDetail, setInitialFoodDetail] = useState<FoodItem | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Continuous Encyclopedia Administration State (persisted locally)
  const [adminDishes, setAdminDishes] = useState<AlgerianDish[]>(() => loadAdminDishes());
  const [adminFoods, setAdminFoods] = useState<FoodItem[]>(() => loadAdminFoods());
  const [approvalOverrides, setApprovalOverrides] = useState<Record<string, ApprovalStatus>>(() =>
    loadApprovalOverrides()
  );

  const pushToast = useCallback((tone: 'success' | 'error' | 'info', text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const navigateTo = useCallback(
    (
      tab: ActiveTab,
      sub?: {
        databaseSubMode?: 'table' | 'admin';
        builderMode?: 'builder' | 'compare';
        librarySubMode?: 'library' | 'cms';
      },
      options?: { replaceHistory?: boolean }
    ) => {
      const nextDb = sub?.databaseSubMode ?? (tab === 'database' ? 'table' : databaseSubMode);
      const nextBuilder = sub?.builderMode ?? builderCompareMode;
      const nextLib = sub?.librarySubMode ?? librarySubMode;

      setActiveTab(tab);
      if (sub?.databaseSubMode !== undefined || tab === 'database') setDatabaseSubMode(nextDb);
      if (sub?.builderMode !== undefined) setBuilderCompareMode(nextBuilder);
      if (sub?.librarySubMode !== undefined) setLibrarySubMode(nextLib);

      const routeState: RouteState = {
        tab,
        databaseSubMode: nextDb,
        builderMode: nextBuilder,
        librarySubMode: nextLib,
      };
      const targetPath = buildPathForRoute(routeState);
      if (window.location.pathname !== targetPath && tab !== 'not_found') {
        if (options?.replaceHistory) {
          window.history.replaceState(routeState, '', targetPath);
        } else {
          window.history.pushState(routeState, '', targetPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [builderCompareMode, databaseSubMode, librarySubMode]
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromPathname(window.location.pathname);
      setActiveTab(parsed.tab);
      if (parsed.databaseSubMode) setDatabaseSubMode(parsed.databaseSubMode);
      if (parsed.builderMode) setBuilderCompareMode(parsed.builderMode);
      if (parsed.librarySubMode) setLibrarySubMode(parsed.librarySubMode);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    saveLanguage(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    saveTheme(theme);
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0B1110' : '#0F4C45');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    if (showOnboarding) {
      document.title = getOnboardingDocumentTitle(lang);
      return;
    }
    document.title = getDocumentTitle(
      {
        tab: activeTab,
        databaseSubMode,
        builderMode: builderCompareMode,
        librarySubMode,
      },
      lang
    );
  }, [showOnboarding, activeTab, databaseSubMode, builderCompareMode, librarySubMode, lang]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showOnboarding) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showOnboarding]);

  const allDishes = useMemo(
    () => buildUnifiedDishes(adminDishes, approvalOverrides),
    [adminDishes, approvalOverrides]
  );

  const allFoods = useMemo(
    () => buildUnifiedFoods(adminFoods, approvalOverrides),
    [adminFoods, approvalOverrides]
  );

  const approvedDishes = useMemo(
    () => allDishes.filter((d) => (d.approvalStatus ?? 'approved') === 'approved'),
    [allDishes]
  );

  const approvedFoods = useMemo(
    () => allFoods.filter((f) => (f.approvalStatus ?? 'approved') === 'approved'),
    [allFoods]
  );

  const recipeSelectableFoods = useMemo(() => {
    const dishFoods = approvedDishes.map(dishToFoodItem);
    return [...approvedFoods, ...dishFoods];
  }, [approvedFoods, approvedDishes]);

  const encyclopediaStats = useMemo(
    () => computeEncyclopediaStats(allDishes, allFoods),
    [allDishes, allFoods]
  );

  const t = UI_TEXT[lang];

  const toggleCompareKey = (key: string) => {
    setCompareIds((prev) => {
      if (prev.includes(key)) {
        return prev.filter((k) => k !== key);
      }
      const next = prev.length >= 4 ? [...prev.slice(1), key] : [...prev, key];
      pushToast('info', `${t.addedToCompare} (${next.length}/4)`);
      return next;
    });
  };

  const handleAddCustomDish = (dish: AlgerianDish) => {
    const next = [dish, ...adminDishes];
    setAdminDishes(next);
    saveAdminDishes(next);
    pushToast('success', pickText(dish.name, lang));
  };

  const handleAddCustomFood = (food: FoodItem) => {
    const next = [food, ...adminFoods];
    setAdminFoods(next);
    saveAdminFoods(next);
    pushToast('success', pickText(food.name, lang));
  };

  const handleBatchImportFoods = (foods: FoodItem[]) => {
    const next = [...foods, ...adminFoods];
    setAdminFoods(next);
    saveAdminFoods(next);
    pushToast('success', `${foods.length} CSV`);
  };

  const handleSetApprovalStatus = (key: string, status: ApprovalStatus) => {
    const next = { ...approvalOverrides, [key]: status };
    setApprovalOverrides(next);
    saveApprovalOverrides(next);
    pushToast('info', `${key} → ${status}`);
  };

  const handleDeleteCustomRecord = (kind: 'dish' | 'food', id: string) => {
    if (kind === 'dish') {
      const next = adminDishes.filter((d) => d.id !== id);
      setAdminDishes(next);
      saveAdminDishes(next);
    } else {
      const next = adminFoods.filter((f) => f.id !== id);
      setAdminFoods(next);
      saveAdminFoods(next);
    }
    pushToast('info', id);
  };

  const activeExperienceLabel = getExperienceLabel(userExperience ?? 'guest', lang);

  const handleSelectExperience = (id: UserExperienceId) => {
    saveUserExperience(id);
    setUserExperience(id);
    setShowOnboarding(false);
    const dest = getExperienceDestination(id);
    navigateTo(dest.tab, dest);
    pushToast(
      'info',
      `${pickText(ONBOARDING_COPY.toastUpdated, lang)}: ${getExperienceLabel(id, lang)}`
    );
  };

  const handleOpenExperiencePicker = () => {
    setSearchModalOpen(false);
    setShowOnboarding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (showOnboarding) {
    return (
      <OnboardingView
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={toggleTheme}
        totalCatalogCount={encyclopediaStats.totalCatalogCount}
        currentExperience={userExperience}
        isSwitching={userExperience !== null}
        onSelectExperience={handleSelectExperience}
        onCancelSwitch={userExperience !== null ? () => setShowOnboarding(false) : undefined}
      />
    );
  }

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[var(--mz-bg)] text-[var(--mz-ink)]">
      <TopBarAndRibbon
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={toggleTheme}
        activeTab={activeTab}
        databaseSubMode={databaseSubMode}
        builderMode={builderCompareMode}
        librarySubMode={librarySubMode}
        onNavigate={navigateTo}
        onOpenGlobalSearch={() => setSearchModalOpen(true)}
        compareCount={compareIds.length}
        dishCount={approvedDishes.length}
        experienceLabel={activeExperienceLabel}
        onOpenExperiencePicker={handleOpenExperiencePicker}
      />

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <div
          data-testid="experience-context-bar"
          className="no-print mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-[var(--mz-border)] pb-3 text-xs text-[var(--mz-muted)]"
        >
          <p className="min-w-0">
            <span>{pickText(ONBOARDING_COPY.switcherPrefix, lang)}:</span>{' '}
            <span className="font-semibold text-[var(--mz-ink-strong)]">{activeExperienceLabel}</span>
          </p>
          <button
            type="button"
            data-testid="open-experience-switcher"
            onClick={handleOpenExperiencePicker}
            title={pickText(ONBOARDING_COPY.switcherTooltip, lang)}
            aria-label={`${pickText(ONBOARDING_COPY.switcherAction, lang)} — ${pickText(
              ONBOARDING_COPY.switcherTooltip,
              lang
            )}`}
            className="inline-flex min-h-[32px] items-center gap-1.5 font-semibold text-[var(--mz-primary)] underline-offset-4 hover:text-[var(--mz-primary-hover)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{pickText(ONBOARDING_COPY.switcherAction, lang)}</span>
          </button>
        </div>

        {activeTab === 'dishes' && (
          <AlgerianDishesView
            lang={lang}
            dishes={approvedDishes}
            stats={encyclopediaStats}
            compareIds={compareIds}
            selectedDishModal={selectedDishModal}
            onOpenDishModal={setSelectedDishModal}
            onToggleCompareDish={toggleCompareKey}
            onNavigateToCalculators={() => {
              setInitialCalcId('bmi');
              navigateTo('calculators');
            }}
            onOpenDishInPortion={(dishId) => {
              setInitialPortionKey(`dish:${dishId}`);
              setInitialCalcId('portion');
              navigateTo('calculators');
            }}
            onAddDishToRecipe={(dish) => {
              setIncomingRecipeFood(dishToFoodItem(dish));
              navigateTo('builder_compare', { builderMode: 'builder' });
            }}
            onOpenAdmin={() => navigateTo('database', { databaseSubMode: 'admin' })}
            onOpenCompare={() => navigateTo('builder_compare', { builderMode: 'compare' })}
          />
        )}

        {activeTab === 'database' && (
          <FoodDatabaseView
            lang={lang}
            foods={approvedFoods}
            allDishes={allDishes}
            allFoods={allFoods}
            stats={encyclopediaStats}
            subMode={databaseSubMode}
            initialSelectedFood={initialFoodDetail}
            onChangeSubMode={(mode) => navigateTo('database', { databaseSubMode: mode })}
            compareIds={compareIds}
            onToggleCompareFood={toggleCompareKey}
            onAddFoodToRecipe={(food) => {
              setIncomingRecipeFood(food);
              navigateTo('builder_compare', { builderMode: 'builder' });
            }}
            onOpenFoodInPortion={(foodId) => {
              setInitialPortionKey(`food:${foodId}`);
              setInitialCalcId('portion');
              navigateTo('calculators');
            }}
            onAddCustomDish={handleAddCustomDish}
            onAddCustomFood={handleAddCustomFood}
            onBatchImportFoods={handleBatchImportFoods}
            onSetApprovalStatus={handleSetApprovalStatus}
            onDeleteCustomRecord={handleDeleteCustomRecord}
          />
        )}

        {activeTab === 'calculators' && (
          <CalculatorsView
            lang={lang}
            dishes={approvedDishes}
            foods={approvedFoods}
            initialCalculator={initialCalcId}
            initialPortionTargetId={initialPortionKey}
            onOpenFullRecipeBuilder={() => navigateTo('builder_compare', { builderMode: 'builder' })}
          />
        )}

        {activeTab === 'builder_compare' && (
          <RecipeBuilderAndCompareView
            lang={lang}
            dishes={approvedDishes}
            foods={approvedFoods}
            recipeFoods={recipeSelectableFoods}
            initialMode={builderCompareMode}
            compareIds={compareIds}
            onSetCompareIds={setCompareIds}
            incomingRecipeFood={incomingRecipeFood}
            onClearIncomingFood={() => setIncomingRecipeFood(null)}
            onNotify={pushToast}
          />
        )}

        {activeTab === 'library_cms' && (
          <LibraryAndCmsView lang={lang} initialSubMode={librarySubMode} onNotify={pushToast} />
        )}

        {activeTab === 'about' && (
          <AboutView
            lang={lang}
            stats={encyclopediaStats}
            onNavigate={navigateTo}
            onNotify={pushToast}
          />
        )}

        {activeTab === 'not_found' && (
          <NotFoundView
            lang={lang}
            onNavigate={navigateTo}
            onOpenSearch={() => setSearchModalOpen(true)}
          />
        )}
      </main>

      <SiteFooter
        lang={lang}
        onChangeLang={setLang}
        onNavigate={navigateTo}
        experienceLabel={activeExperienceLabel}
        onChangeExperience={handleOpenExperiencePicker}
      />
      <BackToTopButton label={t.backToTop} />
      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />

      <GlobalSearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        lang={lang}
        dishes={approvedDishes}
        foods={approvedFoods}
        onSelectDish={(dish) => {
          navigateTo('dishes');
          setSelectedDishModal(dish);
        }}
        onSelectFood={(food) => {
          setInitialFoodDetail(food);
          navigateTo('database', { databaseSubMode: 'table' });
        }}
        onOpenCalculator={() => navigateTo('calculators')}
        onOpenLibrary={() => navigateTo('library_cms', { librarySubMode: 'library' })}
      />
    </div>
  );
}
