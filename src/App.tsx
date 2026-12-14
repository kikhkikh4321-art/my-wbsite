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
import {
  ActiveTab,
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  AuthStatusInfo,
  AuthUser,
  DailyDiaryEntry,
  EncyclopediaRecordOverride,
  FoodItem,
  Language,
  MealSlot,
  NullableNutrientProfile,
  NutritionDataOrigin,
  ThemeMode,
  UserExperienceId,
} from './types/nutrition';
import {
  createAdminDish,
  createAdminFood,
  deleteAdminCustomRecord,
  downloadAdminCsvExport,
  fetchAdminState,
  fetchAuthStatus,
  fetchPublicEncyclopedia,
  importAdminCsv,
  logoutSession,
  triggerServerBackup,
  updateApprovalStatus,
  updateRecordNutrition,
} from './utils/api';
import {
  buildUnifiedDishesFromSources,
  buildUnifiedFoodsFromSources,
  computeEncyclopediaStats,
  dishToFoodItem,
} from './utils/encyclopediaCore';
import {
  getExperienceDestination,
  getExperienceLabel,
  getOnboardingDocumentTitle,
  ONBOARDING_COPY,
  shouldShowOnboardingOnLoad,
} from './utils/onboarding';
import {
  buildPathForRoute,
  parseRouteFromPathname,
  RouteState,
} from './utils/routing';
import { syncSeoMetadata } from './utils/seo';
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
const EncyclopediaAdminPanel = lazy(() =>
  import('./components/EncyclopediaAdminPanel').then((m) => ({ default: m.EncyclopediaAdminPanel }))
);
const AdminAuthGate = lazy(() =>
  import('./components/AdminAuthGate').then((m) => ({ default: m.AdminAuthGate }))
);
const UserAuthPage = lazy(() =>
  import('./components/UserAuthPage').then((m) => ({ default: m.UserAuthPage }))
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
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(initialRoute.authMode ?? 'login');
  const [legalTab, setLegalTab] = useState<'privacy' | 'terms'>(initialRoute.legalTab ?? 'privacy');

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

  // Server-backed Auth & Encyclopedia Administration State (authToken stays strictly in JS memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo>({
    user: null,
  });
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [encyclopediaDishes, setEncyclopediaDishes] = useState<AlgerianDish[]>([]);
  const [encyclopediaFoods, setEncyclopediaFoods] = useState<FoodItem[]>([]);
  const [adminDishes, setAdminDishes] = useState<AlgerianDish[]>([]);
  const [adminFoods, setAdminFoods] = useState<FoodItem[]>([]);
  const [approvalOverrides, setApprovalOverrides] = useState<Record<string, ApprovalStatus>>({});
  const [recordOverrides, setRecordOverrides] = useState<
    Record<string, EncyclopediaRecordOverride>
  >({});
  const [auditLog, setAuditLog] = useState<AdminAuditEntry[]>([]);

  const pushToast = useCallback((tone: 'success' | 'error' | 'info', text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [encDishesMod, encFoodsMod, statusRes, pubRes] = await Promise.all([
          import('./data/algerianEncyclopediaDishes'),
          import('./data/algerianEncyclopediaFoods'),
          fetchAuthStatus(null).catch(() => ({ user: null })),
          fetchPublicEncyclopedia().catch(() => null),
        ]);
        if (!active) return;
        setEncyclopediaDishes(encDishesMod.ALGERIAN_ENCYCLOPEDIA_DISHES);
        setEncyclopediaFoods(encFoodsMod.ALGERIAN_ENCYCLOPEDIA_FOODS);
        setAuthStatus(statusRes);
        if (pubRes) {
          setAdminDishes(pubRes.publishedDishes);
          setAdminFoods(pubRes.publishedFoods);
          setApprovalOverrides(pubRes.approvalOverrides);
          setRecordOverrides(pubRes.recordOverrides);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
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
        authMode?: 'login' | 'signup';
        legalTab?: 'privacy' | 'terms';
      },
      options?: { replaceHistory?: boolean }
    ) => {
      const nextDb = sub?.databaseSubMode ?? (tab === 'database' ? 'table' : databaseSubMode);
      const nextBuilder = sub?.builderMode ?? builderCompareMode;
      const nextLib = sub?.librarySubMode ?? librarySubMode;
      const nextAuthMode = sub?.authMode ?? authMode;
      const nextLegalTab = sub?.legalTab ?? legalTab;

      setActiveTab(tab);
      if (sub?.databaseSubMode !== undefined || tab === 'database') setDatabaseSubMode(nextDb);
      if (sub?.builderMode !== undefined) setBuilderCompareMode(nextBuilder);
      if (sub?.librarySubMode !== undefined) setLibrarySubMode(nextLib);
      if (sub?.authMode !== undefined) setAuthMode(nextAuthMode);
      if (sub?.legalTab !== undefined) setLegalTab(nextLegalTab);

      const routeState: RouteState = {
        tab,
        databaseSubMode: nextDb,
        builderMode: nextBuilder,
        librarySubMode: nextLib,
        authMode: nextAuthMode,
        legalTab: nextLegalTab,
      };
      if (tab !== 'dishes') {
        setSelectedDishModal(null);
        setPendingDishId(undefined);
      }
      if (tab !== 'database') {
        setInitialFoodDetail(null);
        setPendingFoodId(undefined);
      }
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
    [authMode, builderCompareMode, databaseSubMode, legalTab, librarySubMode]
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromPathname(window.location.pathname);
      setActiveTab(parsed.tab);
      if (parsed.databaseSubMode) setDatabaseSubMode(parsed.databaseSubMode);
      if (parsed.builderMode) setBuilderCompareMode(parsed.builderMode);
      if (parsed.librarySubMode) setLibrarySubMode(parsed.librarySubMode);
      if (parsed.authMode) setAuthMode(parsed.authMode);
      if (parsed.legalTab) setLegalTab(parsed.legalTab);
      setPendingDishId(parsed.dishId);
      setPendingFoodId(parsed.foodId);
      if (!parsed.dishId) setSelectedDishModal(null);
      if (!parsed.foodId) setInitialFoodDetail(null);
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
    const currentDish = activeTab === 'dishes' ? selectedDishModal : null;
    const currentFood = activeTab === 'database' ? initialFoodDetail : null;
    syncSeoMetadata({
      routeState: {
        tab: activeTab,
        dishId: currentDish?.id,
        foodId: currentFood?.id,
        databaseSubMode,
        builderMode: builderCompareMode,
        librarySubMode,
        authMode,
        legalTab,
      },
      lang,
      selectedDish: currentDish,
      selectedFood: currentFood,
      overrideTitle: showOnboarding ? getOnboardingDocumentTitle(lang) : undefined,
    });
  }, [
    showOnboarding,
    activeTab,
    databaseSubMode,
    builderCompareMode,
    librarySubMode,
    authMode,
    legalTab,
    lang,
    selectedDishModal,
    initialFoodDetail,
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

  const allDishes = useMemo(
    () =>
      buildUnifiedDishesFromSources(
        encyclopediaDishes,
        adminDishes,
        approvalOverrides,
        recordOverrides
      ),
    [encyclopediaDishes, adminDishes, approvalOverrides, recordOverrides]
  );

  const allFoods = useMemo(
    () =>
      buildUnifiedFoodsFromSources(
        encyclopediaFoods,
        adminFoods,
        approvalOverrides,
        recordOverrides
      ),
    [encyclopediaFoods, adminFoods, approvalOverrides, recordOverrides]
  );

  const approvedDishes = useMemo(
    () => allDishes.filter((d) => (d.approvalStatus ?? 'approved') === 'approved'),
    [allDishes]
  );

  const approvedFoods = useMemo(
    () => allFoods.filter((f) => (f.approvalStatus ?? 'approved') === 'approved'),
    [allFoods]
  );

  useEffect(() => {
    if (!pendingDishId || approvedDishes.length === 0) return;
    const found = approvedDishes.find((d) => d.id === pendingDishId) ?? null;
    if (found) {
      setSelectedDishModal(found);
      setPendingDishId(undefined);
    }
  }, [pendingDishId, approvedDishes]);

  useEffect(() => {
    if (!pendingFoodId || approvedFoods.length === 0) return;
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
    const targetPath = buildPathForRoute(routeState);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(routeState, '', targetPath);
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
    const targetPath = buildPathForRoute(routeState);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(routeState, '', targetPath);
    }
  }, []);

  const recipeSelectableFoods = useMemo(() => {
    const dishFoods = approvedDishes.map(dishToFoodItem);
    return [...approvedFoods, ...dishFoods];
  }, [approvedFoods, approvedDishes]);

  const encyclopediaStats = useMemo(
    () => computeEncyclopediaStats(allDishes, allFoods),
    [allDishes, allFoods]
  );

  const publicEncyclopediaStats = useMemo(
    () => computeEncyclopediaStats(approvedDishes, approvedFoods),
    [approvedDishes, approvedFoods]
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

  const handleAuthenticated = useCallback(
    async (token: string, user: AuthUser) => {
      setAuthToken(token);
      setAuthLoading(true);
      try {
        const status = await fetchAuthStatus(token);
        setAuthStatus(status);
        if (user.role === 'admin') {
          const state = await fetchAdminState(token);
          setAdminDishes(state.adminDishes);
          setAdminFoods(state.adminFoods);
          setApprovalOverrides(state.approvalOverrides);
          setRecordOverrides(state.recordOverrides);
          setAuditLog(state.auditLog);
        }
        pushToast('success', `${user.displayName} (${user.role})`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Authentication sync failed';
        pushToast('error', msg);
      } finally {
        setAuthLoading(false);
      }
    },
    [pushToast]
  );

  const handleSignOut = useCallback(async () => {
    const currentToken = authToken;
    setAuthToken(null);
    setAuditLog([]);
    try {
      await logoutSession(currentToken);
    } catch {
      // ignore network error on logout
    }
    try {
      const [status, pub] = await Promise.all([
        fetchAuthStatus(null),
        fetchPublicEncyclopedia(),
      ]);
      setAuthStatus(status);
      setAdminDishes(pub.publishedDishes);
      setAdminFoods(pub.publishedFoods);
      setApprovalOverrides(pub.approvalOverrides);
      setRecordOverrides(pub.recordOverrides);
    } catch {
      setAuthStatus((prev) => ({ ...prev, user: null }));
    }
    pushToast('info', lang === 'ar' ? 'تم تسجيل الخروج' : lang === 'fr' ? 'Session fermée' : 'Signed out');
  }, [authToken, lang, pushToast]);

  const requireToken = useCallback((): string => {
    if (!authToken) {
      throw new Error('Administrator authentication is required.');
    }
    return authToken;
  }, [authToken]);

  const handleAddCustomDish = useCallback(
    async (dish: AlgerianDish) => {
      const token = requireToken();
      const res = await createAdminDish(token, dish);
      setAdminDishes(res.adminDishes);
      setAuditLog(res.auditLog);
      pushToast('success', pickText(res.dish.name, lang));
    },
    [lang, pushToast, requireToken]
  );

  const handleAddCustomFood = useCallback(
    async (food: FoodItem) => {
      const token = requireToken();
      const res = await createAdminFood(token, food);
      setAdminFoods(res.adminFoods);
      setAuditLog(res.auditLog);
      pushToast('success', pickText(res.food.name, lang));
    },
    [lang, pushToast, requireToken]
  );

  const handleImportCsvText = useCallback(
    async (csvText: string) => {
      const token = requireToken();
      const res = await importAdminCsv(token, csvText);
      setAdminFoods(res.adminFoods);
      setAuditLog(res.auditLog);
      if (res.importedCount > 0) {
        pushToast('success', `${res.importedCount} CSV`);
      }
      return {
        importedCount: res.importedCount,
        skippedDuplicates: res.skippedDuplicates,
        errors: res.errors,
      };
    },
    [pushToast, requireToken]
  );

  const handleUpdateRecordNutrition = useCallback(
    async (
      kind: 'dish' | 'food',
      id: string,
      payload: {
        per100g?: Partial<NullableNutrientProfile>;
        servingSizeG?: number;
        sourceRef?: string;
        dataOrigin?: NutritionDataOrigin;
      }
    ) => {
      const token = requireToken();
      const res = await updateRecordNutrition(token, kind, id, payload);
      setRecordOverrides(res.recordOverrides);
      setAuditLog(res.auditLog);
      pushToast('success', `${kind}:${id}`);
    },
    [pushToast, requireToken]
  );

  const handleSetApprovalStatus = useCallback(
    async (key: string, status: ApprovalStatus) => {
      const token = requireToken();
      const res = await updateApprovalStatus(token, key, status);
      setApprovalOverrides(res.approvalOverrides);
      setAuditLog(res.auditLog);
      pushToast('info', `${key} → ${status}`);
    },
    [pushToast, requireToken]
  );

  const handleDeleteCustomRecord = useCallback(
    async (kind: 'dish' | 'food', id: string) => {
      const token = requireToken();
      const state = await deleteAdminCustomRecord(token, kind, id);
      setAdminDishes(state.adminDishes);
      setAdminFoods(state.adminFoods);
      setApprovalOverrides(state.approvalOverrides);
      setRecordOverrides(state.recordOverrides);
      setAuditLog(state.auditLog);
      pushToast('info', id);
    },
    [pushToast, requireToken]
  );

  const handleExportAdminCsv = useCallback(async () => {
    const token = requireToken();
    const csv = await downloadAdminCsvExport(token);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mizanutra-encyclopedia-export.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast('success', 'CSV');
  }, [pushToast, requireToken]);

  const handleCreateBackup = useCallback(async () => {
    const token = requireToken();
    const res = await triggerServerBackup(token);
    setAuditLog(res.auditLog);
    pushToast('success', res.backup.filename);
  }, [pushToast, requireToken]);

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
      <Suspense fallback={<div className="mx-auto max-w-4xl p-6"><CatalogSkeleton rows={4} /></div>}>
        <OnboardingView
          lang={lang}
          onChangeLang={setLang}
          theme={theme}
          onToggleTheme={toggleTheme}
          totalCatalogCount={publicEncyclopediaStats.totalCatalogCount}
          currentExperience={userExperience}
          isSwitching={userExperience !== null}
          onSelectExperience={handleSelectExperience}
          onCancelSwitch={userExperience !== null ? () => setShowOnboarding(false) : undefined}
        />
      </Suspense>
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
        authUser={authStatus.user}
      />

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <div
          data-testid="experience-context-bar"
          className="no-print mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-[var(--mz-border)] pb-3 text-xs text-[var(--mz-muted)]"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <p className="min-w-0">
              <span>{pickText(ONBOARDING_COPY.switcherPrefix, lang)}:</span>{' '}
              <span className="font-semibold text-[var(--mz-ink-strong)]">{activeExperienceLabel}</span>
            </p>
            <span
              data-testid="readonly-server-notice"
              className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--mz-muted)]"
            >
              {lang === 'ar'
                ? 'نسخة للقراءة فقط · لا يُحفظ أي شيء على الخادم'
                : lang === 'fr'
                ? 'Édition lecture seule · Rien n’est enregistré sur le serveur'
                : 'Read-only edition · Nothing is saved on the server'}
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
            className="inline-flex min-h-[32px] items-center gap-1.5 font-semibold text-[var(--mz-primary)] underline-offset-4 hover:text-[var(--mz-primary-hover)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{pickText(ONBOARDING_COPY.switcherAction, lang)}</span>
          </button>
        </div>

        <Suspense fallback={<CatalogSkeleton rows={4} />}>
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
              onOpenAdmin={() => navigateTo('admin')}
              onOpenCompare={() => navigateTo('builder_compare', { builderMode: 'compare' })}
            />
          )}

          {activeTab === 'database' && (
            <FoodDatabaseView
              lang={lang}
              foods={approvedFoods}
              stats={encyclopediaStats}
              initialSelectedFood={initialFoodDetail}
              onSelectFoodDetail={selectFoodAndSyncUrl}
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
              onOpenAdmin={() => navigateTo('admin')}
              isAdmin={authStatus.user?.role === 'admin'}
            />
          )}

          {activeTab === 'admin' &&
            (authStatus.user?.role === 'admin' ? (
              <EncyclopediaAdminPanel
                lang={lang}
                stats={encyclopediaStats}
                allDishes={allDishes}
                allFoods={allFoods}
                adminUser={authStatus.user}
                auditLog={auditLog}
                onAddCustomDish={handleAddCustomDish}
                onAddCustomFood={handleAddCustomFood}
                onImportCsvText={handleImportCsvText}
                onUpdateRecordNutrition={handleUpdateRecordNutrition}
                onSetApprovalStatus={handleSetApprovalStatus}
                onDeleteCustomRecord={handleDeleteCustomRecord}
                onExportAdminCsv={handleExportAdminCsv}
                onCreateBackup={handleCreateBackup}
                onSignOut={handleSignOut}
                authToken={authToken}
              />
            ) : (
              <AdminAuthGate
                lang={lang}
                authStatus={authStatus}
                authLoading={authLoading}
                onAuthenticated={handleAuthenticated}
                onSignOut={handleSignOut}
                onBackToCatalog={() => navigateTo('dishes')}
              />
            ))}

          {activeTab === 'login' && (
            <UserAuthPage
              lang={lang}
              initialMode={authMode}
              authStatus={authStatus}
              authLoading={authLoading}
              onModeChange={(nextMode) => navigateTo('login', { authMode: nextMode })}
              onAuthenticated={handleAuthenticated}
              onSignOut={handleSignOut}
              onContinueExploring={() => navigateTo('dishes')}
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
            />
          )}

          {activeTab === 'diary' && (
            <MealDiaryView
              lang={lang}
              dishes={approvedDishes}
              foods={approvedFoods}
              authToken={authToken}
              authUser={authStatus.user}
              queuedEntries={queuedDiaryEntries}
              onClearQueuedEntries={() => setQueuedDiaryEntries([])}
              onNavigate={navigateTo}
              onNotify={pushToast}
            />
          )}

          {activeTab === 'about' && (
            <AboutView
              lang={lang}
              stats={publicEncyclopediaStats}
              onNavigate={navigateTo}
              onNotify={pushToast}
            />
          )}

          {activeTab === 'privacy' && (
            <PrivacyTermsView
              lang={lang}
              initialTab={legalTab}
              onTabChange={(next) => navigateTo('privacy', { legalTab: next })}
              onNavigate={navigateTo}
              authUser={authStatus.user}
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
        </Suspense>
      </main>

      <SiteFooter
        lang={lang}
        onChangeLang={setLang}
        onNavigate={navigateTo}
        experienceLabel={activeExperienceLabel}
        onChangeExperience={handleOpenExperiencePicker}
      />
      <BackToTopButton label={t.backToTop} />
      <OfflineIndicator lang={lang} />
      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />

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
            onOpenCalculator={() => navigateTo('calculators')}
            onOpenLibrary={() => navigateTo('library_cms', { librarySubMode: 'library' })}
          />
        </Suspense>
      )}
    </div>
  );
}
