import type { ActiveTab, Language } from '../types/nutrition.ts';

export interface RouteState {
  tab: ActiveTab;
  dishId?: string;
  foodId?: string;
  conditionId?: string;
  conditionVariantId?: string;
  databaseSubMode?: 'table';
  builderMode?: 'builder' | 'compare';
  librarySubMode?: 'library' | 'cms';
  articleSlug?: string;
  legalTab?: 'privacy' | 'terms';
}

export function getArticleSlug(articleId: string): string {
  return articleId.replace(/^art-/, '');
}

export function matchesArticleSlug(articleId: string, slug: string): boolean {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return false;
  return (
    articleId.toLowerCase() === normalized ||
    getArticleSlug(articleId).toLowerCase() === normalized
  );
}

export function parseRouteFromPathname(pathname: string, search = ''): RouteState {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean.startsWith('/dishes/')) {
    const id = decodeURIComponent(clean.slice('/dishes/'.length)).trim();
    if (id) {
      return { tab: 'dishes', dishId: id };
    }
  }

  if (clean.startsWith('/foods/')) {
    const id = decodeURIComponent(clean.slice('/foods/'.length)).trim();
    if (id) {
      return { tab: 'database', databaseSubMode: 'table', foodId: id };
    }
  }

  if (clean.startsWith('/conditions/')) {
    const id = decodeURIComponent(clean.slice('/conditions/'.length)).trim();
    if (id) {
      const variantParam = search ? new URLSearchParams(search).get('variant') : null;
      return {
        tab: 'conditions',
        conditionId: id,
        ...(variantParam ? { conditionVariantId: variantParam } : {}),
      };
    }
  }

  if (clean.startsWith('/articles/')) {
    const slug = decodeURIComponent(clean.slice('/articles/'.length)).trim();
    if (slug) {
      return { tab: 'library_cms', librarySubMode: 'cms', articleSlug: slug };
    }
  }

  switch (clean) {
    case '/':
    case '/dishes':
      return { tab: 'dishes' };
    case '/database':
      return { tab: 'database', databaseSubMode: 'table' };
    case '/conditions':
      return { tab: 'conditions' };
    case '/calculators':
      return { tab: 'calculators' };
    case '/recipes':
      return { tab: 'builder_compare', builderMode: 'builder' };
    case '/compare':
      return { tab: 'builder_compare', builderMode: 'compare' };
    case '/library':
      return { tab: 'library_cms', librarySubMode: 'library' };
    case '/articles':
      return { tab: 'library_cms', librarySubMode: 'cms' };
    case '/ramadan':
      return { tab: 'ramadan' };
    case '/diary':
      return { tab: 'diary' };
    case '/about':
      return { tab: 'about' };
    case '/quality':
      return { tab: 'quality' };
    case '/privacy':
      return { tab: 'privacy', legalTab: 'privacy' };
    case '/terms':
      return { tab: 'privacy', legalTab: 'terms' };
    case '/account':
      return { tab: 'account' };
    default:
      return { tab: 'not_found' };
  }
}

export function parseRouteFromHash(hash: string): RouteState | null {
  const trimmed = hash.replace(/^#/, '');
  if (!trimmed || !trimmed.startsWith('/')) {
    return null;
  }
  const qIndex = trimmed.indexOf('?');
  const pathname = qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed;
  const search = qIndex >= 0 ? trimmed.slice(qIndex) : '';
  return parseRouteFromPathname(pathname, search);
}

export function buildPathForRoute(state: RouteState): string {
  if (state.tab === 'dishes') {
    return state.dishId ? `/dishes/${encodeURIComponent(state.dishId)}` : '/';
  }
  if (state.tab === 'database') {
    return state.foodId ? `/foods/${encodeURIComponent(state.foodId)}` : '/database';
  }
  if (state.tab === 'conditions') {
    if (!state.conditionId) return '/conditions';
    const base = `/conditions/${encodeURIComponent(state.conditionId)}`;
    return state.conditionVariantId
      ? `${base}?variant=${encodeURIComponent(state.conditionVariantId)}`
      : base;
  }
  if (state.tab === 'calculators') return '/calculators';
  if (state.tab === 'builder_compare') return state.builderMode === 'compare' ? '/compare' : '/recipes';
  if (state.tab === 'library_cms') {
    if (state.librarySubMode === 'cms') {
      return state.articleSlug
        ? `/articles/${encodeURIComponent(state.articleSlug)}`
        : '/articles';
    }
    return '/library';
  }
  if (state.tab === 'ramadan') return '/ramadan';
  if (state.tab === 'diary') return '/diary';
  if (state.tab === 'about') return '/about';
  if (state.tab === 'quality') return '/quality';
  if (state.tab === 'privacy') return state.legalTab === 'terms' ? '/terms' : '/privacy';
  if (state.tab === 'account') return '/account';
  return '/404';
}

export function buildHashForRoute(state: RouteState): string {
  return `#${buildPathForRoute(state)}`;
}

export function readRouteFromWindow(): { route: RouteState; search: string; pathname: string } {
  const hashRoute = parseRouteFromHash(window.location.hash);
  if (hashRoute) {
    const trimmed = window.location.hash.replace(/^#/, '');
    const qIndex = trimmed.indexOf('?');
    return {
      route: hashRoute,
      pathname: qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed,
      search: qIndex >= 0 ? trimmed.slice(qIndex) : window.location.search,
    };
  }
  return {
    route: parseRouteFromPathname(window.location.pathname, window.location.search),
    pathname: window.location.pathname,
    search: window.location.search,
  };
}

export function getDocumentTitle(state: RouteState, lang: Language): string {
  const map: Record<ActiveTab, Record<Language, string>> = {
    dishes: {
      en: 'MIZANUTRA — Where Food Meets Science | Algerian Food Encyclopedia',
      fr: 'MIZANUTRA — Encyclopédie Nutritionnelle Algérienne',
      ar: 'MIZANUTRA — حيث يلتقي الغذاء بالعلم | الموسوعة الغذائية الجزائرية',
    },
    database: {
      en: 'Food Composition Database | MIZANUTRA',
      fr: 'Table de Composition Alimentaire | MIZANUTRA',
      ar: 'قاعدة بيانات تركيب الأغذية | MIZANUTRA',
    },
    conditions: {
      en: 'Dietary Guidance by Health Condition | MIZANUTRA',
      fr: 'Guides Alimentaires par Pathologie | MIZANUTRA',
      ar: 'الأدلة الغذائية حسب الحالة الصحية | MIZANUTRA',
    },
    calculators: {
      en: '12 Clinical Nutrition Calculators | MIZANUTRA',
      fr: '12 Calculateurs Nutritionnels | MIZANUTRA',
      ar: 'الحاسبات التغذوية السريرية | MIZANUTRA',
    },
    builder_compare: {
      en:
        state.builderMode === 'compare'
          ? 'Food & Dish Comparison Lab | MIZANUTRA'
          : 'Interactive Recipe Builder | MIZANUTRA',
      fr:
        state.builderMode === 'compare'
          ? 'Comparateur Nutritionnel | MIZANUTRA'
          : 'Créateur de Recettes | MIZANUTRA',
      ar:
        state.builderMode === 'compare'
          ? 'مختبر المقارنة الغذائية | MIZANUTRA'
          : 'مُنشئ الوصفات التفاعلي | MIZANUTRA',
    },
    library_cms: {
      en:
        state.librarySubMode === 'cms'
          ? 'Articles & Educational CMS | MIZANUTRA'
          : 'Scientific Resource Center | MIZANUTRA',
      fr:
        state.librarySubMode === 'cms'
          ? 'Articles & Cours Éducatifs | MIZANUTRA'
          : 'Bibliothèque Scientifique | MIZANUTRA',
      ar:
        state.librarySubMode === 'cms'
          ? 'المقالات والدروس | MIZANUTRA'
          : 'المكتبة العلمية الموثقة | MIZANUTRA',
    },
    ramadan: {
      en: 'Ramadan Fasting Clinical Nutrition Guide | MIZANUTRA',
      fr: 'Nutrition Clinique & Ramadan | MIZANUTRA',
      ar: 'دليل التغذية العلاجية في رمضان | MIZANUTRA',
    },
    diary: {
      en: 'Daily Meal Diary & Target Tracker | MIZANUTRA',
      fr: 'Journal Alimentaire Quotidien | MIZANUTRA',
      ar: 'مفكرة الوجبات اليومية وتتبع الأهداف | MIZANUTRA',
    },
    about: {
      en: 'About MIZANUTRA — Where Food Meets Science',
      fr: 'À propos de MIZANUTRA — Science & Nutrition',
      ar: 'حول MIZANUTRA — حيث يلتقي الغذاء بالعلم',
    },
    quality: {
      en: 'Data Quality, Completeness & Expert Reviewers | MIZANUTRA',
      fr: 'Qualité des Données, Complétude & Réviseurs | MIZANUTRA',
      ar: 'جودة البيانات والاكتمال والمراجعون | MIZANUTRA',
    },
    privacy: {
      en:
        state.legalTab === 'terms'
          ? 'Terms of Use & Clinical Disclaimer | MIZANUTRA'
          : 'Privacy Policy (Law 18-07) | MIZANUTRA',
      fr:
        state.legalTab === 'terms'
          ? 'Conditions d’Utilisation & Avertissement | MIZANUTRA'
          : 'Politique de Confidentialité (Loi 18-07) | MIZANUTRA',
      ar:
        state.legalTab === 'terms'
          ? 'شروط الاستخدام وإخلاء المسؤولية | MIZANUTRA'
          : 'سياسة الخصوصية وحماية المعطيات | MIZANUTRA',
    },
    account: {
      en: 'Account & Diary Sync | MIZANUTRA',
      fr: 'Compte & Synchronisation du Journal | MIZANUTRA',
      ar: 'الحساب ومزامنة المفكرة | MIZANUTRA',
    },
    not_found: {
      en: 'Page Not Found (404) | MIZANUTRA',
      fr: 'Page Introuvable (404) | MIZANUTRA',
      ar: 'الصفحة غير موجودة (404) | MIZANUTRA',
    },
  };
  return map[state.tab][lang];
}
