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
  DISEASE_GUIDE_IDS,
  type DiseaseGuide,
  type DiseaseGuideApprovalState,
  type DiseaseGuideOverride,
} from './types/diseaseGuides';
import {
  ActiveTab,
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  AssumedRecipe,
  AuthStatusInfo,
  AuthUser,
  DailyDiaryEntry,
  EncyclopediaRecordOverride,
  FoodItem,
  Language,
  LocalizedText,
  MealSlot,
  NullableNutrientProfile,
  NutrientRangeMap,
  NutritionDataOrigin,
  ReviewRecord,
  SaltAssumption,
  SourceMetadata,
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
  fetchPublicConditions,
  fetchPublicEncyclopedia,
  importAdminCsv,
  logoutSession,
  triggerServerBackup,
  updateApprovalStatus,
  updateRecordNutrition,
} from './utils/api';
import { formatApiError } from './utils/errorMessages';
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
import { isConditionGuidesEnabledClient } from './utils/featureFlags';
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
const DataQualityView = lazy(() =>
  import('./components/DataQualityView').then((m) => ({ default: m.DataQualityView }))
);
const DiseaseGuidesView = lazy(() =>
  import('./components/DiseaseGuidesView').then((m) => ({ default: m.DiseaseGuidesView }))
);

export default function App() {
  const initialRoute = useMemo(() => {
    const parsed = parseRouteFromPathname(window.location.pathname, window.location.search);
    if (
      parsed.tab === 'conditions' &&
      parsed.conditionId &&
      !(DISEASE_GUIDE_IDS as readonly string[]).includes(parsed.conditionId)
    ) {
      return { tab: 'not_found' as ActiveTab };
    }
    return parsed;
  }, []);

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
  const [feedbackRecordKey, setFeedbackRecordKey] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Server-backed Auth & Encyclopedia Administration State (authToken stays strictly in JS memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo>({
    user: null,
  });
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [encyclopediaDishes, setEncyclopediaDishes] = useState<AlgerianDish[]>([]);
  const [encyclopediaFoods, setEncyclopediaFoods] = useState<FoodItem[]>([]);
  const [baseDiseaseGuides, setBaseDiseaseGuides] = useState<DiseaseGuide[]>([]);
  const [diseaseGuideOverrides, setDiseaseGuideOverrides] = useState<
    Record<string, DiseaseGuideOverride>
  >({});
  const [diseaseGuideApprovals, setDiseaseGuideApprovals] = useState<
    Record<string, DiseaseGuideApprovalState>
  >({});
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

  const conditionGuidesEnabled = isConditionGuidesEnabledClient(authStatus);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [encDishesMod, encFoodsMod, diseaseMod, statusRes, pubRes] = await Promise.all([
          import('./data/algerianEncyclopediaDishes'),
          import('./data/algerianEncyclopediaFoods'),
          import('./data/diseaseGuides'),
          fetchAuthStatus(null).catch(() => ({ user: null })),
          fetchPublicEncyclopedia().catch(() => null),
        ]);
        if (!active) return;
        setEncyclopediaDishes(encDishesMod.ALGERIAN_ENCYCLOPEDIA_DISHES);
        setEncyclopediaFoods(encFoodsMod.ALGERIAN_ENCYCLOPEDIA_FOODS);
        setBaseDiseaseGuides(diseaseMod.DISEASE_GUIDES);
        setAuthStatus(statusRes);
        if (pubRes) {
          setAdminDishes(pubRes.publishedDishes);
          setAdminFoods(pubRes.publishedFoods);
          setApprovalOverrides(pubRes.approvalOverrides);
          setRecordOverrides(pubRes.recordOverrides);
        }
        const guidesActive = isConditionGuidesEnabledClient(statusRes);
        if (guidesActive) {
          const condRes = await fetchPublicConditions().catch(() => null);
          if (active && condRes) {
            setDiseaseGuideOverrides(condRes.diseaseGuideOverrides);
            setDiseaseGuideApprovals(condRes.diseaseGuideApprovals);
          }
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
        conditionId?: string;
        conditionVariantId?: string;
      },
      options?: { replaceHistory?: boolean }
    ) => {
      const resolvedTab: ActiveTab =
        tab === 'conditions' && !conditionGuidesEnabled ? 'not_found' : tab;
      const nextDb = sub?.databaseSubMode ?? (resolvedTab === 'database' ? 'table' : databaseSubMode);
      const nextBuilder = sub?.builderMode ?? builderCompareMode;
      const nextLib = sub?.librarySubMode ?? librarySubMode;
      const nextAuthMode = sub?.authMode ?? authMode;
      const nextLegalTab = sub?.legalTab ?? legalTab;
      const nextConditionId = resolvedTab === 'conditions' ? sub?.conditionId : undefined;
      const nextConditionVariantId =
        resolvedTab === 'conditions' && nextConditionId ? sub?.conditionVariantId : undefined;

      setActiveTab(resolvedTab);
      if (sub?.databaseSubMode !== undefined || tab === 'database') setDatabaseSubMode(nextDb);
      if (sub?.builderMode !== undefined) setBuilderCompareMode(nextBuilder);
      if (sub?.librarySubMode !== undefined) setLibrarySubMode(nextLib);
      if (sub?.authMode !== undefined) setAuthMode(nextAuthMode);
      if (sub?.legalTab !== undefined) setLegalTab(nextLegalTab);
      setSelectedConditionId(nextConditionId);
      setSelectedConditionVariantId(nextConditionVariantId);

      const routeState: RouteState = {
        tab: resolvedTab,
        databaseSubMode: nextDb,
        builderMode: nextBuilder,
        librarySubMode: nextLib,
        authMode: nextAuthMode,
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
      const targetPath = buildPathForRoute(routeState);
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath && resolvedTab !== 'not_found') {
        if (options?.replaceHistory) {
          window.history.replaceState(routeState, '', targetPath);
        } else {
          window.history.pushState(routeState, '', targetPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [authMode, builderCompareMode, conditionGuidesEnabled, databaseSubMode, legalTab, librarySubMode]
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromPathname(window.location.pathname, window.location.search);
      if (
        parsed.tab === 'conditions' &&
        parsed.conditionId &&
        !(DISEASE_GUIDE_IDS as readonly string[]).includes(parsed.conditionId)
      ) {
        setActiveTab('not_found');
        setSelectedConditionId(undefined);
        setSelectedConditionVariantId(undefined);
        return;
      }
      setActiveTab(parsed.tab);
      if (parsed.databaseSubMode) setDatabaseSubMode(parsed.databaseSubMode);
      if (parsed.builderMode) setBuilderCompareMode(parsed.builderMode);
      if (parsed.librarySubMode) setLibrarySubMode(parsed.librarySubMode);
      if (parsed.authMode) setAuthMode(parsed.authMode);
      if (parsed.legalTab) setLegalTab(parsed.legalTab);
      setSelectedConditionId(parsed.conditionId);
      setSelectedConditionVariantId(parsed.conditionVariantId);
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

  const resolvedDiseaseGuides = useMemo(() => {
    return baseDiseaseGuides
      .map((base) => {
        const ov = diseaseGuideOverrides[base.id];
        if (!ov) return base;
        const mergeList = (
          items: NonNullable<DiseaseGuide['allowed']>,
          variantKey: string
        ) => {
          const added = ov.addedItems?.[variantKey] ?? [];
          return [...items, ...added]
            .map((item) => {
              const patch = ov.itemOverrides?.[`${variantKey}:${item.id}`];
              return patch ? { ...item, ...patch, id: item.id } : item;
            })
            .filter((i) => !i.archived);
        };
        if (base.variants && base.variants.length > 0) {
          return {
            ...base,
            summary: ov.summary ?? base.summary,
            generalTips: ov.generalTips ?? base.generalTips,
            ramadanNote: ov.ramadanNote !== undefined ? ov.ramadanNote : base.ramadanNote,
            whenToSeeADoctor: ov.whenToSeeADoctor ?? base.whenToSeeADoctor,
            evidenceStatus: ov.evidenceStatus ?? base.evidenceStatus,
            review: ov.review !== undefined ? ov.review : base.review,
            archived: ov.archived ?? base.archived,
            variants: base.variants.map((v) => {
              const merged = mergeList([...v.allowed, ...v.moderate, ...v.avoid], v.id);
              return {
                ...v,
                allowed: merged.filter((i) => i.level === 'allowed'),
                moderate: merged.filter((i) => i.level === 'moderate'),
                avoid: merged.filter((i) => i.level === 'avoid'),
              };
            }),
          };
        }
        const merged = mergeList(
          [...(base.allowed ?? []), ...(base.moderate ?? []), ...(base.avoid ?? [])],
          'default'
        );
        return {
          ...base,
          summary: ov.summary ?? base.summary,
          generalTips: ov.generalTips ?? base.generalTips,
          ramadanNote: ov.ramadanNote !== undefined ? ov.ramadanNote : base.ramadanNote,
          whenToSeeADoctor: ov.whenToSeeADoctor ?? base.whenToSeeADoctor,
          evidenceStatus: ov.evidenceStatus ?? base.evidenceStatus,
          review: ov.review !== undefined ? ov.review : base.review,
          archived: ov.archived ?? base.archived,
          allowed: merged.filter((i) => i.level === 'allowed'),
          moderate: merged.filter((i) => i.level === 'moderate'),
          avoid: merged.filter((i) => i.level === 'avoid'),
        };
      })
      .filter((g) => !g.archived && diseaseGuideApprovals[g.id] !== 'rejected');
  }, [baseDiseaseGuides, diseaseGuideOverrides, diseaseGuideApprovals]);

  const activeConditionGuide = useMemo(() => {
    if (activeTab !== 'conditions' || !selectedConditionId) return null;
    return resolvedDiseaseGuides.find((g) => g.id === selectedConditionId) ?? null;
  }, [activeTab, selectedConditionId, resolvedDiseaseGuides]);

  useEffect(() => {
    if (!authLoading && activeTab === 'conditions' && !conditionGuidesEnabled) {
      setActiveTab('not_found');
      setSelectedConditionId(undefined);
      setSelectedConditionVariantId(undefined);
    }
  }, [authLoading, activeTab, conditionGuidesEnabled]);

  useEffect(() => {
    if (
      activeTab === 'conditions' &&
      conditionGuidesEnabled &&
      selectedConditionId &&
      baseDiseaseGuides.length > 0 &&
      !activeConditionGuide
    ) {
      setActiveTab('not_found');
    }
  }, [activeTab, conditionGuidesEnabled, selectedConditionId, baseDiseaseGuides.length, activeConditionGuide]);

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
        databaseSubMode,
        builderMode: builderCompareMode,
        librarySubMode,
        authMode,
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
    databaseSubMode,
    builderCompareMode,
    librarySubMode,
    authMode,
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

  const selectConditionAndSyncUrl = useCallback(
    (conditionId: string | undefined, variantId?: string) => {
      setSelectedConditionId(conditionId);
      setSelectedConditionVariantId(variantId);
      const routeState: RouteState = {
        tab: 'conditions',
        conditionId,
        conditionVariantId: variantId,
      };
      const targetPath = buildPathForRoute(routeState);
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath) {
        window.history.pushState(routeState, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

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
        pushToast(
          'error',
          formatApiError(err, lang, {
            en: 'Authentication sync failed.',
            fr: 'Échec de synchronisation de session.',
            ar: 'تعذر مزامنة جلسة الدخول.',
          })
        );
      } finally {
        setAuthLoading(false);
      }
    },
    [lang, pushToast]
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
      const [status, pub, cond] = await Promise.all([
        fetchAuthStatus(null),
        fetchPublicEncyclopedia(),
        fetchPublicConditions(),
      ]);
      setAuthStatus(status);
      setAdminDishes(pub.publishedDishes);
      setAdminFoods(pub.publishedFoods);
      setApprovalOverrides(pub.approvalOverrides);
      setRecordOverrides(pub.recordOverrides);
      setDiseaseGuideOverrides(cond.diseaseGuideOverrides);
      setDiseaseGuideApprovals(cond.diseaseGuideApprovals);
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

  const openFeedbackForRecord = useCallback(
    (recordKey: string) => {
      setFeedbackRecordKey(recordKey);
      navigateTo('quality');
      setTimeout(() => {
        document.getElementById('report-error-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    },
    [navigateTo]
  );

  const handleUpdateRecordNutrition = useCallback(
    async (
      kind: 'dish' | 'food',
      id: string,
      payload: {
        per100g?: Partial<NullableNutrientProfile>;
        provisionalPer100g?: Partial<NullableNutrientProfile>;
        nutrientRanges?: NutrientRangeMap;
        servingSizeG?: number;
        sourceRef?: string;
        sourceUrl?: string;
        source?: SourceMetadata;
        assumedRecipe?: AssumedRecipe;
        saltAssumption?: SaltAssumption;
        specification?: LocalizedText;
        specificationConfirmed?: boolean;
        dataOrigin?: NutritionDataOrigin;
        review?: ReviewRecord | null;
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
        conditionGuidesEnabled={conditionGuidesEnabled}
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
              onReportError={openFeedbackForRecord}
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
              onReportError={openFeedbackForRecord}
            />
          )}

          {activeTab === 'conditions' &&
            (authLoading && !conditionGuidesEnabled ? (
              <CatalogSkeleton rows={4} />
            ) : conditionGuidesEnabled ? (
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
                onNavigate={navigateTo}
                onReportError={openFeedbackForRecord}
              />
            ) : (
              <NotFoundView
                lang={lang}
                onNavigate={navigateTo}
                onOpenSearch={() => setSearchModalOpen(true)}
              />
            ))}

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
                onSyncPublicConditions={(payload) => {
                  setDiseaseGuideOverrides(payload.diseaseGuideOverrides);
                  if (payload.diseaseGuideApprovals) {
                    setDiseaseGuideApprovals(payload.diseaseGuideApprovals);
                  }
                  if (payload.auditLog) {
                    setAuditLog(payload.auditLog);
                  }
                }}
                onRefreshAuth={async () => {
                  if (!authToken) return;
                  const status = await fetchAuthStatus(authToken);
                  setAuthStatus(status);
                }}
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
              conditionGuidesEnabled={conditionGuidesEnabled}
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
              conditionGuidesEnabled={conditionGuidesEnabled}
            />
          )}

          {activeTab === 'quality' && (
            <DataQualityView
              lang={lang}
              dishes={approvedDishes}
              foods={approvedFoods}
              initialRecordKey={feedbackRecordKey}
              onInspectDish={(dish) => {
                navigateTo('dishes');
                openDishAndSyncUrl(dish);
              }}
              onInspectFood={(food) => {
                navigateTo('database', { databaseSubMode: 'table' });
                selectFoodAndSyncUrl(food);
              }}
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
              authToken={authToken}
              onAccountDeleted={() => {
                setAuthToken(null);
                setAuditLog([]);
                setAuthStatus((prev) => ({ ...prev, user: null }));
                navigateTo('dishes');
              }}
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
        conditionGuidesEnabled={conditionGuidesEnabled}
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
            onSelectCondition={
              conditionGuidesEnabled
                ? (conditionId) => {
                    navigateTo('conditions', { conditionId });
                  }
                : undefined
            }
            onOpenCalculator={() => navigateTo('calculators')}
            onOpenLibrary={() => navigateTo('library_cms', { librarySubMode: 'library' })}
            conditionGuidesEnabled={conditionGuidesEnabled}
          />
        </Suspense>
      )}
    </div>
  );
}
