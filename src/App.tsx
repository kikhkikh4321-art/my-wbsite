import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { CalculatorId } from './components/CalculatorsView';
import {
  BackToTopButton,
  CatalogSkeleton,
  ToastMessage,
  ToastNotification,
} from './components/ScientificComponents';
import { SiteFooter } from './components/SiteFooter';
import { TopBarAndRibbon } from './components/TopBarAndRibbon';
import { OfflineIndicator } from './components/PWAControls';
import { pickText, UI_TEXT } from './i18n/translations';
import { DISEASE_GUIDES } from './data/diseaseGuides';
import { DISEASE_GUIDE_IDS } from './types/diseaseGuides';
import ciqualManifest from './data/ciqual/manifest.json';
import {
  ActiveTab,
  AlgerianDish,
  DailyDiaryEntry,
  FoodItem,
  Language,
  MealSlot,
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
  buildHashForRoute,
  readRouteFromWindow,
  RouteState,
} from './utils/routing';
import { syncSeoMetadata } from './utils/seo';
import { isConditionGuidesEnabledClient } from './utils/featureFlags';
import {
  getMeasuresForDish,
  getMeasuresForFood,
  resolveDishDiaryPortion,
} from './utils/householdMeasures';
import { loadLocalDiaryRecord, saveLocalDiaryRecord } from './utils/diarySync';
import { WHO_SODIUM_DAILY_LIMIT_MG } from './utils/formatters';
import { SUPABASE_CONFIGURED } from './config/supabase';
import { AuthProvider } from './contexts/AuthContext';
import {
  loadLanguage,
  loadTheme,
  loadUserExperience,
  saveLanguage,
  saveTheme,
  saveUserExperience,
} from './utils/storage';

const OnboardingView = lazy(() =>
  import('./components/OnboardingView').then((m) => ({ default: m.OnboardingView }))
);
const AlgerianDishesView = lazy(() =>
  import('./components/AlgerianDishesView').then((m) => ({ default: m.AlgerianDishesView }))
);
const FoodDatabaseView = lazy(() =>
  import('./components/FoodDatabaseView').then((m) => ({ default: m.FoodDatabaseView }))
);
const CalculatorsView = lazy(() =>
  import('./components/CalculatorsView').then((m) => ({ default: m.CalculatorsView }))
);
const RecipeBuilderAndCompareView = lazy(() =>
  import('./components/RecipeBuilderAndCompareView').then((m) => ({
    default: m.RecipeBuilderAndCompareView,
  }))
);
const LibraryAndCmsView = lazy(() =>
  import('./components/LibraryAndCmsView').then((m) => ({ default: m.LibraryAndCmsView }))
);
const AboutView = lazy(() =>
  import('./components/AboutView').then((m) => ({ default: m.AboutView }))
);
const NotFoundView = lazy(() =>
  import('./components/NotFoundView').then((m) => ({ default: m.NotFoundView }))
);
const GlobalSearchModal = lazy(() =>
  import('./components/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal }))
);
const RamadanView = lazy(() =>
  import('./components/RamadanView').then((m) => ({ default: m.RamadanView }))
);
const MealDiaryView = lazy(() =>
  import('./components/MealDiaryView').then((m) => ({ default: m.MealDiaryView }))
);
const PrivacyTermsView = lazy(() =>
  import('./components/PrivacyTermsView').then((m) => ({ default: m.PrivacyTermsView }))
);
const DataQualityView = lazy(() =>
  import('./components/DataQualityView').then((m) => ({ default: m.DataQualityView }))
);
const DiseaseGuidesView = lazy(() =>
  import('./components/DiseaseGuidesView').then((m) => ({ default: m.DiseaseGuidesView }))
);
const AccountView = lazy(() =>
  import('./components/AccountView').then((m) => ({ default: m.AccountView }))
);

export default function App() {
  const conditionGuidesEnabled = isConditionGuidesEnabledClient();

  const initialWindow = useMemo(() => {
    const info = readRouteFromWindow();
    const parsed = info.route;
    if (
      parsed.tab === 'conditions' &&
      (!conditionGuidesEnabled ||
        (parsed.conditionId &&
          !(DISEASE_GUIDE_IDS as readonly string[]).includes(parsed.conditionId)))
    ) {
      return { ...info, route: { tab: 'not_found' as ActiveTab } };
    }
    return info;
  }, [conditionGuidesEnabled]);

  const initialRoute = initialWindow.route;

  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mizan_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [userExperience, setUserExperience] = useState<UserExperienceId | null>(() =>
    loadUserExperience()
  );
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() =>
    shouldShowOnboardingOnLoad(
      loadUserExperience(),
      initialWindow.search,
      initialWindow.pathname
    )
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [builderCompareMode, setBuilderCompareMode] = useState<'builder' | 'compare'>(
    initialRoute.builderMode ?? 'builder'
  );
  const [librarySubMode, setLibrarySubMode] = useState<'library' | 'cms'>(
    initialRoute.librarySubMode ?? 'library'
  );
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string | undefined>(
    initialRoute.articleSlug
  );
  const [legalTab, setLegalTab] = useState<'privacy' | 'terms'>(initialRoute.legalTab ?? 'privacy');
  const [selectedConditionId, setSelectedConditionId] = useState<string | undefined>(
    initialRoute.conditionId
  );
  const [selectedConditionVariantId, setSelectedConditionVariantId] = useState<string | undefined>(
    initialRoute.conditionVariantId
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
  const [pendingDishId, setPendingDishId] = useState<string | undefined>(initialRoute.dishId);
  const [pendingFoodId, setPendingFoodId] = useState<string | undefined>(initialRoute.foodId);
  const [queuedDiaryEntries, setQueuedDiaryEntries] = useState<Omit<DailyDiaryEntry, 'id'>[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const pushToast = useCallback((tone: 'success' | 'error' | 'info', text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  // Load static catalog directly from src/data
  const approvedDishes = useMemo(
    () => buildUnifiedDishes().filter((d) => (d.approvalStatus ?? 'approved') === 'approved'),
    []
  );
  const approvedFoods = useMemo(
    () => buildUnifiedFoods().filter((f) => (f.approvalStatus ?? 'approved') === 'approved'),
    []
  );

  const resolvedDiseaseGuides = DISEASE_GUIDES;

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const navigateTo = useCallback(
    (
      tab: ActiveTab,
      sub?: {
        databaseSubMode?: 'table';
        builderMode?: 'builder' | 'compare';
        librarySubMode?: 'library' | 'cms';
        articleSlug?: string;
        legalTab?: 'privacy' | 'terms';
        conditionId?: string;
        conditionVariantId?: string;
      },
      options?: { replaceHistory?: boolean; skipScrollTop?: boolean }
    ) => {
      const resolvedTab: ActiveTab =
        tab === 'conditions' && !conditionGuidesEnabled ? 'not_found' : tab;
      const nextBuilder = sub?.builderMode ?? builderCompareMode;
      const nextLib = sub?.librarySubMode ?? librarySubMode;
      const nextArticleSlug =
        resolvedTab === 'library_cms' && nextLib === 'cms' ? sub?.articleSlug : undefined;
      const nextLegalTab = sub?.legalTab ?? legalTab;
      const nextConditionId = resolvedTab === 'conditions' ? sub?.conditionId : undefined;
      const nextConditionVariantId =
        resolvedTab === 'conditions' && nextConditionId ? sub?.conditionVariantId : undefined;

      setActiveTab(resolvedTab);
      if (sub?.builderMode !== undefined) setBuilderCompareMode(nextBuilder);
      if (sub?.librarySubMode !== undefined) setLibrarySubMode(nextLib);
      setSelectedArticleSlug(nextArticleSlug);
      if (sub?.legalTab !== undefined) setLegalTab(nextLegalTab);
      setSelectedConditionId(nextConditionId);
      setSelectedConditionVariantId(nextConditionVariantId);

      const routeState: RouteState = {
        tab: resolvedTab,
        databaseSubMode: resolvedTab === 'database' ? 'table' : undefined,
        builderMode: nextBuilder,
        librarySubMode: nextLib,
        articleSlug: nextArticleSlug,
        legalTab: nextLegalTab,
        conditionId: nextConditionId,
        conditionVariantId: nextConditionVariantId,
      };
      if (resolvedTab !== 'dishes') {
        setSelectedDishModal(null);
        setPendingDishId(undefined);
      }
      if (resolvedTab !== 'database') {
        setInitialFoodDetail(null);
        setPendingFoodId(undefined);
      }
      const targetHash = buildHashForRoute(routeState);
      if (window.location.hash !== targetHash && resolvedTab !== 'not_found') {
        if (options?.replaceHistory) {
          window.history.replaceState(routeState, '', targetHash);
        } else {
          window.history.pushState(routeState, '', targetHash);
        }
      }
      if (!options?.skipScrollTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [builderCompareMode, conditionGuidesEnabled, legalTab, librarySubMode]
  );

  const navigateToContactForm = useCallback(() => {
    navigateTo('about', undefined, { skipScrollTop: true });
    let attempts = 0;
    const scrollToForm = () => {
      const section = document.getElementById('contact-form');
      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const input = document.getElementById('contact-name');
        if (input instanceof HTMLInputElement) {
          input.focus({ preventScroll: true });
        }
        return;
      }
      attempts += 1;
      if (attempts < 25) {
        window.setTimeout(scrollToForm, 80);
      }
    };
    window.setTimeout(scrollToForm, 80);
  }, [navigateTo]);

  useEffect(() => {
    const syncFromLocation = () => {
      const { route: parsed } = readRouteFromWindow();
      if (
        parsed.tab === 'conditions' &&
        (!conditionGuidesEnabled ||
          (parsed.conditionId &&
            !(DISEASE_GUIDE_IDS as readonly string[]).includes(parsed.conditionId)))
      ) {
        setActiveTab('not_found');
        setSelectedConditionId(undefined);
        setSelectedConditionVariantId(undefined);
        return;
      }
      setActiveTab(parsed.tab);
      if (parsed.builderMode) setBuilderCompareMode(parsed.builderMode);
      if (parsed.librarySubMode) setLibrarySubMode(parsed.librarySubMode);
      setSelectedArticleSlug(parsed.articleSlug);
      if (parsed.legalTab) setLegalTab(parsed.legalTab);
      setSelectedConditionId(parsed.conditionId);
      setSelectedConditionVariantId(parsed.conditionVariantId);
      setPendingDishId(parsed.dishId);
      setPendingFoodId(parsed.foodId);
      if (!parsed.dishId) setSelectedDishModal(null);
      if (!parsed.foodId) setInitialFoodDetail(null);
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, [conditionGuidesEnabled]);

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
      metaTheme.setAttribute('content', isDark ? '#0B0F0E' : '#F6F4EF');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('mizan_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const activeConditionGuide = useMemo(() => {
    if (activeTab !== 'conditions' || !selectedConditionId) return null;
    return resolvedDiseaseGuides.find((g) => g.id === selectedConditionId) ?? null;
  }, [activeTab, selectedConditionId, resolvedDiseaseGuides]);

  useEffect(() => {
    const currentDish = activeTab === 'dishes' ? selectedDishModal : null;
    const currentFood = activeTab === 'database' ? initialFoodDetail : null;
    const effectiveTab: ActiveTab =
      activeTab === 'conditions' && !conditionGuidesEnabled ? 'not_found' : activeTab;
    syncSeoMetadata({
      routeState: {
        tab: effectiveTab,
        dishId: currentDish?.id,
        foodId: currentFood?.id,
        conditionId:
          effectiveTab === 'conditions'
            ? activeConditionGuide?.id ?? selectedConditionId
            : undefined,
        conditionVariantId:
          effectiveTab === 'conditions' ? selectedConditionVariantId : undefined,
        databaseSubMode: effectiveTab === 'database' ? 'table' : undefined,
        builderMode: builderCompareMode,
        librarySubMode,
        articleSlug:
          effectiveTab === 'library_cms' && librarySubMode === 'cms'
            ? selectedArticleSlug
            : undefined,
        legalTab,
      },
      lang,
      selectedDish: currentDish,
      selectedFood: currentFood,
      selectedCondition: effectiveTab === 'conditions' ? activeConditionGuide : null,
      overrideTitle: showOnboarding ? getOnboardingDocumentTitle(lang) : undefined,
    });
  }, [
    showOnboarding,
    activeTab,
    conditionGuidesEnabled,
    builderCompareMode,
    librarySubMode,
    selectedArticleSlug,
    legalTab,
    lang,
    selectedDishModal,
    initialFoodDetail,
    activeConditionGuide,
    selectedConditionId,
    selectedConditionVariantId,
  ]);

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

  useEffect(() => {
    if (!pendingDishId) return;
    const found = approvedDishes.find((d) => d.id === pendingDishId) ?? null;
    if (found) {
      setSelectedDishModal(found);
      setPendingDishId(undefined);
    }
  }, [pendingDishId, approvedDishes]);

  useEffect(() => {
    if (!pendingFoodId) return;
    const found = approvedFoods.find((f) => f.id === pendingFoodId) ?? null;
    if (found) {
      setInitialFoodDetail(found);
      setPendingFoodId(undefined);
    }
  }, [pendingFoodId, approvedFoods]);

  const openDishAndSyncUrl = useCallback((dish: AlgerianDish | null) => {
    setSelectedDishModal(dish);
    setPendingDishId(undefined);
    const routeState: RouteState = { tab: 'dishes', dishId: dish?.id };
    const targetHash = buildHashForRoute(routeState);
    if (window.location.hash !== targetHash) {
      window.history.pushState(routeState, '', targetHash);
    }
  }, []);

  const selectFoodAndSyncUrl = useCallback((food: FoodItem | null) => {
    setInitialFoodDetail(food);
    setPendingFoodId(undefined);
    const routeState: RouteState = {
      tab: 'database',
      databaseSubMode: 'table',
      foodId: food?.id,
    };
    const targetHash = buildHashForRoute(routeState);
    if (window.location.hash !== targetHash) {
      window.history.pushState(routeState, '', targetHash);
    }
  }, []);

  const selectArticleAndSyncUrl = useCallback((slug: string | undefined) => {
    setSelectedArticleSlug(slug);
    const routeState: RouteState = {
      tab: 'library_cms',
      librarySubMode: 'cms',
      articleSlug: slug,
    };
    const targetHash = buildHashForRoute(routeState);
    if (window.location.hash !== targetHash) {
      window.history.pushState(routeState, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectConditionAndSyncUrl = useCallback(
    (conditionId: string | undefined, variantId?: string) => {
      setSelectedConditionId(conditionId);
      setSelectedConditionVariantId(variantId);
      const routeState: RouteState = {
        tab: 'conditions',
        conditionId,
        conditionVariantId: variantId,
      };
      const targetHash = buildHashForRoute(routeState);
      if (window.location.hash !== targetHash) {
        window.history.pushState(routeState, '', targetHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const recipeSelectableFoods = useMemo(() => {
    const dishFoods = approvedDishes.map(dishToFoodItem);
    return [...approvedFoods, ...dishFoods];
  }, [approvedFoods, approvedDishes]);

  const publicEncyclopediaStats = useMemo(
    () => computeEncyclopediaStats(approvedDishes, approvedFoods),
    [approvedDishes, approvedFoods]
  );

  const ciqualFoodCount = ciqualManifest.imported_counts.total;
  const totalFoodCount = approvedFoods.length + ciqualFoodCount;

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
      <AuthProvider>
      <Suspense fallback={<div className="mx-auto max-w-4xl p-6"><CatalogSkeleton rows={4} lang={lang} /></div>}>
        <OnboardingView
          lang={lang}
          onChangeLang={setLang}
          theme={theme}
          onToggleTheme={toggleTheme}
          totalCatalogCount={publicEncyclopediaStats.totalCatalogCount}
          dishCount={approvedDishes.length}
          curatedFoodCount={approvedFoods.length}
          ciqualFoodCount={ciqualFoodCount}
          currentExperience={userExperience}
          isSwitching={userExperience !== null}
          onSelectExperience={handleSelectExperience}
          onCancelSwitch={userExperience !== null ? () => setShowOnboarding(false) : undefined}
        />
      </Suspense>
      </AuthProvider>
    );
  }

  return (
    <AuthProvider>
    <div
      id="top"
      className={`flex min-h-screen flex-col bg-[var(--bg-canvas)] pb-16 text-[var(--text-secondary)] transition-[padding] duration-200 lg:pb-0 ${
        sidebarCollapsed ? 'lg:ps-[72px]' : 'lg:ps-[248px]'
      }`}
    >
      <TopBarAndRibbon
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={toggleTheme}
        activeTab={activeTab}
        builderMode={builderCompareMode}
        librarySubMode={librarySubMode}
        legalTab={legalTab}
        onNavigate={navigateTo}
        onNavigateToContact={navigateToContactForm}
        onOpenGlobalSearch={() => setSearchModalOpen(true)}
        compareCount={compareIds.length}
        dishCount={approvedDishes.length}
        experienceLabel={activeExperienceLabel}
        onOpenExperiencePicker={handleOpenExperiencePicker}
        conditionGuidesEnabled={conditionGuidesEnabled}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={toggleSidebar}
      />

      <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div
          data-testid="experience-context-bar"
          className="no-print mb-7 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-[var(--border-hairline)] pb-3 text-xs text-[var(--text-muted)]"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <p className="min-w-0">
              <span>{pickText(ONBOARDING_COPY.switcherPrefix, lang)}:</span>{' '}
              <span className="font-semibold text-[var(--text-primary)]">{activeExperienceLabel}</span>
            </p>
            <span aria-hidden="true" className="hidden text-[var(--border-strong)] sm:inline">·</span>
            <span data-testid="data-source-notice" className="text-[11px] text-[var(--text-muted)]">
              {t.dataSourceNote}
            </span>
          </div>
          <button
            type="button"
            data-testid="open-experience-switcher"
            onClick={handleOpenExperiencePicker}
            title={pickText(ONBOARDING_COPY.switcherTooltip, lang)}
            aria-label={`${pickText(ONBOARDING_COPY.switcherAction, lang)} — ${pickText(
              ONBOARDING_COPY.switcherTooltip,
              lang
            )}`}
            className="inline-flex min-h-[32px] items-center gap-1.5 font-medium text-[var(--accent-primary)] underline-offset-4 hover:text-[var(--accent-primary-hover)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{pickText(ONBOARDING_COPY.switcherAction, lang)}</span>
          </button>
        </div>

        <Suspense fallback={<CatalogSkeleton rows={4} lang={lang} />}>
          {activeTab === 'dishes' && (
            <AlgerianDishesView
              lang={lang}
              dishes={approvedDishes}
              stats={publicEncyclopediaStats}
              compareIds={compareIds}
              selectedDishModal={selectedDishModal}
              onOpenDishModal={openDishAndSyncUrl}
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
              onAddDishToDiary={(dish, selectedMeasure) => {
                const { grams, unitLabel } = resolveDishDiaryPortion(dish, lang, selectedMeasure);
                setQueuedDiaryEntries((prev) => [
                  ...prev,
                  {
                    mealSlot: 'lunch',
                    itemKind: 'dish',
                    itemId: dish.id,
                    label: dish.name,
                    grams,
                    unitLabel,
                  },
                ]);
                openDishAndSyncUrl(null);
                navigateTo('diary');
                pushToast(
                  'success',
                  lang === 'ar'
                    ? `تمت إضافة ${pickText(dish.name, lang)} (${grams} غ) إلى مفكرة اليوم`
                    : lang === 'fr'
                    ? `${pickText(dish.name, lang)} (${grams} g) ajouté au journal du jour`
                    : `Added ${pickText(dish.name, lang)} (${grams} g) to today's diary`
                );
              }}
              onOpenCompare={() => navigateTo('builder_compare', { builderMode: 'compare' })}
              onOpenGlobalSearch={() => setSearchModalOpen(true)}
              onNavigate={navigateTo}
              foodCount={totalFoodCount}
              curatedFoodCount={approvedFoods.length}
              conditionGuidesEnabled={conditionGuidesEnabled}
            />
          )}

          {activeTab === 'database' && (
            <FoodDatabaseView
              lang={lang}
              foods={approvedFoods}
              stats={publicEncyclopediaStats}
              initialSelectedFood={initialFoodDetail}
              onSelectFoodDetail={selectFoodAndSyncUrl}
              compareIds={compareIds}
              onToggleCompareFood={toggleCompareKey}
              onAddFoodToRecipe={(food) => {
                setIncomingRecipeFood(food);
                navigateTo('builder_compare', { builderMode: 'builder' });
              }}
              onAddFoodToDiary={(food) => {
                const defaultMeasure = getMeasuresForFood(food)[0];
                const grams = defaultMeasure?.gramsPerUnit ?? food.defaultServingG;
                const unitLabel = defaultMeasure
                  ? `1 × ${defaultMeasure.label[lang]}`
                  : `${grams} g`;
                setQueuedDiaryEntries((prev) => [
                  ...prev,
                  {
                    mealSlot: 'lunch',
                    itemKind: 'food',
                    itemId: food.id,
                    label: food.name,
                    grams,
                    unitLabel,
                  },
                ]);
                navigateTo('diary');
                pushToast(
                  'success',
                  lang === 'ar'
                    ? `تمت إضافة ${pickText(food.name, lang)} (${grams} غ) إلى مفكرة اليوم`
                    : lang === 'fr'
                    ? `${pickText(food.name, lang)} (${grams} g) ajouté au journal du jour`
                    : `Added ${pickText(food.name, lang)} (${grams} g) to today's diary`
                );
              }}
              onOpenFoodInPortion={(foodId) => {
                setInitialPortionKey(`food:${foodId}`);
                setInitialCalcId('portion');
                navigateTo('calculators');
              }}
              onNavigateToContact={navigateToContactForm}
            />
          )}

          {activeTab === 'conditions' &&
            (conditionGuidesEnabled ? (
              <DiseaseGuidesView
                lang={lang}
                guides={resolvedDiseaseGuides}
                foods={approvedFoods}
                dishes={approvedDishes}
                selectedGuideId={selectedConditionId}
                selectedVariantId={selectedConditionVariantId}
                onSelectGuide={selectConditionAndSyncUrl}
                onInspectFood={(food) => {
                  navigateTo('database', { databaseSubMode: 'table' });
                  selectFoodAndSyncUrl(food);
                }}
                onInspectDish={(dish) => {
                  navigateTo('dishes');
                  openDishAndSyncUrl(dish);
                }}
                onAddFoodToDiary={(food) => {
                  const defaultMeasure = getMeasuresForFood(food)[0];
                  const grams = defaultMeasure?.gramsPerUnit ?? food.defaultServingG;
                  const unitLabel = defaultMeasure
                    ? `1 × ${defaultMeasure.label[lang]}`
                    : `${grams} g`;
                  setQueuedDiaryEntries((prev) => [
                    ...prev,
                    {
                      mealSlot: 'lunch',
                      itemKind: 'food',
                      itemId: food.id,
                      label: food.name,
                      grams,
                      unitLabel,
                    },
                  ]);
                  navigateTo('diary');
                  pushToast(
                    'success',
                    lang === 'ar'
                      ? `تمت إضافة ${pickText(food.name, lang)} (${grams} غ) إلى مفكرة اليوم`
                      : lang === 'fr'
                      ? `${pickText(food.name, lang)} (${grams} g) ajouté au journal du jour`
                      : `Added ${pickText(food.name, lang)} (${grams} g) to today's diary`
                  );
                }}
                onAddDishToDiary={(dish) => {
                  const defaultMeasure = getMeasuresForDish(dish)[0];
                  const grams = defaultMeasure?.gramsPerUnit ?? dish.servingSizeG;
                  const unitLabel = defaultMeasure
                    ? `1 × ${defaultMeasure.label[lang]}`
                    : `${grams} g`;
                  setQueuedDiaryEntries((prev) => [
                    ...prev,
                    {
                      mealSlot: 'lunch',
                      itemKind: 'dish',
                      itemId: dish.id,
                      label: dish.name,
                      grams,
                      unitLabel,
                    },
                  ]);
                  navigateTo('diary');
                  pushToast(
                    'success',
                    lang === 'ar'
                      ? `تمت إضافة ${pickText(dish.name, lang)} (${grams} غ) إلى مفكرة اليوم`
                      : lang === 'fr'
                      ? `${pickText(dish.name, lang)} (${grams} g) ajouté au journal du jour`
                      : `Added ${pickText(dish.name, lang)} (${grams} g) to today's diary`
                  );
                }}
                onNavigate={navigateTo}
              />
            ) : (
              <NotFoundView
                lang={lang}
                onNavigate={navigateTo}
                onOpenSearch={() => setSearchModalOpen(true)}
              />
            ))}

          {activeTab === 'calculators' && (
            <CalculatorsView
              lang={lang}
              dishes={approvedDishes}
              foods={approvedFoods}
              initialCalculator={initialCalcId}
              initialPortionTargetId={initialPortionKey}
              onOpenFullRecipeBuilder={() => navigateTo('builder_compare', { builderMode: 'builder' })}
              onUseTdeeAsDiaryTarget={(calories) => {
                const kcal = Math.round(calories);
                const today = new Date().toISOString().slice(0, 10);
                const existing = loadLocalDiaryRecord(today);
                const baseTargets = existing?.targets ?? {
                  calories: 2000,
                  proteinG: 75,
                  carbsG: 240,
                  fatG: 65,
                  sodiumMg: WHO_SODIUM_DAILY_LIMIT_MG,
                };
                const saved = saveLocalDiaryRecord(today, {
                  date: today,
                  entries: existing?.entries ?? [],
                  targets: { ...baseTargets, calories: kcal },
                  updatedAt: new Date().toISOString(),
                });
                if (!saved) {
                  pushToast(
                    'error',
                    lang === 'ar'
                      ? 'تعذر حفظ الهدف اليومي في تخزين المتصفح.'
                      : lang === 'fr'
                      ? 'Impossible d’enregistrer l’objectif dans le navigateur.'
                      : 'Unable to save diary target to browser storage.'
                  );
                  return;
                }
                pushToast(
                  'success',
                  lang === 'ar'
                    ? `تم تعيين هدف السعرات اليومي في المفكرة إلى ${kcal} سعرة`
                    : lang === 'fr'
                    ? `Objectif calorique du journal défini à ${kcal} kcal`
                    : `Daily diary calorie target set to ${kcal} kcal`
                );
              }}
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
              onSetCompareIds={(ids) => setCompareIds(Array.from(new Set(ids)))}
              incomingRecipeFood={incomingRecipeFood}
              onClearIncomingFood={() => setIncomingRecipeFood(null)}
              onNotify={pushToast}
            />
          )}

          {activeTab === 'library_cms' && (
            <LibraryAndCmsView
              lang={lang}
              initialSubMode={librarySubMode}
              selectedArticleSlug={selectedArticleSlug}
              onSelectArticle={selectArticleAndSyncUrl}
              onChangeSubMode={(mode) =>
                navigateTo('library_cms', { librarySubMode: mode })
              }
              onNotify={pushToast}
            />
          )}

          {activeTab === 'ramadan' && (
            <RamadanView
              lang={lang}
              dishes={approvedDishes}
              foods={approvedFoods}
              onInspectDish={(dish) => {
                navigateTo('dishes');
                openDishAndSyncUrl(dish);
              }}
              onLogDiaryItems={(_slot: MealSlot, entries) => {
                setQueuedDiaryEntries((prev) => [...prev, ...entries]);
                navigateTo('diary');
                pushToast(
                  'success',
                  lang === 'ar'
                    ? 'تمت إضافة وجبة رمضان إلى المفكرة'
                    : lang === 'fr'
                    ? 'Assiette Ramadan ajoutée au Journal'
                    : 'Ramadan plate queued into Daily Meal Diary'
                );
              }}
              onNavigate={navigateTo}
              conditionGuidesEnabled={conditionGuidesEnabled}
            />
          )}

          {activeTab === 'diary' && (
            <MealDiaryView
              lang={lang}
              dishes={approvedDishes}
              foods={approvedFoods}
              queuedEntries={queuedDiaryEntries}
              onClearQueuedEntries={() => setQueuedDiaryEntries([])}
              onNotify={pushToast}
            />
          )}

          {activeTab === 'about' && (
            <AboutView
              lang={lang}
              stats={publicEncyclopediaStats}
              dishCount={approvedDishes.length}
              curatedFoodCount={approvedFoods.length}
              ciqualFoodCount={ciqualFoodCount}
              onNavigate={navigateTo}
              onNotify={pushToast}
              conditionGuidesEnabled={conditionGuidesEnabled}
            />
          )}

          {activeTab === 'quality' && (
            <DataQualityView
              lang={lang}
              dishes={approvedDishes}
              foods={approvedFoods}
              onInspectDish={(dish) => {
                navigateTo('dishes');
                openDishAndSyncUrl(dish);
              }}
              onInspectFood={(food) => {
                navigateTo('database', { databaseSubMode: 'table' });
                selectFoodAndSyncUrl(food);
              }}
              onNavigate={navigateTo}
            />
          )}

          {activeTab === 'privacy' && (
            <PrivacyTermsView
              lang={lang}
              initialTab={legalTab}
              onTabChange={(next) => navigateTo('privacy', { legalTab: next })}
              onNavigate={navigateTo}
              onNotify={pushToast}
            />
          )}

          {activeTab === 'account' &&
            (SUPABASE_CONFIGURED ? (
              <AccountView lang={lang} onNavigate={navigateTo} onNotify={pushToast} />
            ) : (
              <NotFoundView
                lang={lang}
                onNavigate={navigateTo}
                onOpenSearch={() => setSearchModalOpen(true)}
              />
            ))}

          {activeTab === 'not_found' && (
            <NotFoundView
              lang={lang}
              onNavigate={navigateTo}
              onOpenSearch={() => setSearchModalOpen(true)}
            />
          )}
        </Suspense>
      </main>

      <SiteFooter
        lang={lang}
        onChangeLang={setLang}
        onNavigate={navigateTo}
        onNavigateToContact={navigateToContactForm}
        experienceLabel={activeExperienceLabel}
        onChangeExperience={handleOpenExperiencePicker}
        conditionGuidesEnabled={conditionGuidesEnabled}
      />
      <BackToTopButton label={t.backToTop} />
      <OfflineIndicator lang={lang} />
      <ToastNotification toast={toast} onDismiss={() => setToast(null)} lang={lang} />

      {searchModalOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal
            open={searchModalOpen}
            onClose={() => setSearchModalOpen(false)}
            lang={lang}
            dishes={approvedDishes}
            foods={approvedFoods}
            onSelectDish={(dish) => {
              navigateTo('dishes');
              openDishAndSyncUrl(dish);
            }}
            onSelectFood={(food) => {
              navigateTo('database', { databaseSubMode: 'table' });
              selectFoodAndSyncUrl(food);
            }}
            onSelectCondition={
              conditionGuidesEnabled
                ? (conditionId) => {
                    navigateTo('conditions', { conditionId });
                  }
                : undefined
            }
            onOpenCalculator={(calcId) => {
              if (calcId) setInitialCalcId(calcId);
              navigateTo('calculators');
            }}
            onOpenLibrary={() => navigateTo('library_cms', { librarySubMode: 'library' })}
            conditionGuidesEnabled={conditionGuidesEnabled}
          />
        </Suspense>
      )}
    </div>
    </AuthProvider>
  );
}
