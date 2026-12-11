import { ActiveTab, Language } from '../types/nutrition';

export interface RouteState {
  tab: ActiveTab;
  databaseSubMode?: 'table' | 'admin';
  builderMode?: 'builder' | 'compare';
  librarySubMode?: 'library' | 'cms';
}

export function parseRouteFromPathname(pathname: string): RouteState {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/':
    case '/dishes':
      return { tab: 'dishes' };
    case '/database':
      return { tab: 'database', databaseSubMode: 'table' };
    case '/admin':
      return { tab: 'database', databaseSubMode: 'admin' };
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
    case '/about':
      return { tab: 'about' };
    default:
      return { tab: 'not_found' };
  }
}

export function buildPathForRoute(state: RouteState): string {
  if (state.tab === 'dishes') return '/';
  if (state.tab === 'database') return state.databaseSubMode === 'admin' ? '/admin' : '/database';
  if (state.tab === 'calculators') return '/calculators';
  if (state.tab === 'builder_compare') return state.builderMode === 'compare' ? '/compare' : '/recipes';
  if (state.tab === 'library_cms') return state.librarySubMode === 'cms' ? '/articles' : '/library';
  if (state.tab === 'about') return '/about';
  return '/404';
}

export function getDocumentTitle(state: RouteState, lang: Language): string {
  const map: Record<ActiveTab, Record<Language, string>> = {
    dishes: {
      en: 'MIZANUTRA — Where Food Meets Science | Algerian Food Encyclopedia',
      fr: 'MIZANUTRA — Encyclopédie Nutritionnelle Algérienne',
      ar: 'MIZANUTRA — حيث يلتقي الغذاء بالعلم | الموسوعة الغذائية الجزائرية',
    },
    database: {
      en:
        state.databaseSubMode === 'admin'
          ? 'Encyclopedia Admin & CSV | MIZANUTRA'
          : 'Food Composition Database | MIZANUTRA',
      fr:
        state.databaseSubMode === 'admin'
          ? 'Administration Encyclopédie | MIZANUTRA'
          : 'Table de Composition Alimentaire | MIZANUTRA',
      ar:
        state.databaseSubMode === 'admin'
          ? 'إدارة الموسوعة | MIZANUTRA'
          : 'قاعدة بيانات تركيب الأغذية | MIZANUTRA',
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
    about: {
      en: 'About MIZANUTRA — Where Food Meets Science',
      fr: 'À propos de MIZANUTRA — Science & Nutrition',
      ar: 'حول MIZANUTRA — حيث يلتقي الغذاء بالعلم',
    },
    not_found: {
      en: 'Page Not Found (404) | MIZANUTRA',
      fr: 'Page Introuvable (404) | MIZANUTRA',
      ar: 'الصفحة غير موجودة (404) | MIZANUTRA',
    },
  };
  return map[state.tab][lang];
}
