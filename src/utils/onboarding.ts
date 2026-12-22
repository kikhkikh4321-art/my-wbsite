import { Language, LocalizedText, UserExperienceId } from '../types/nutrition';
import { parseRouteFromPathname, RouteState } from './routing';

export type SelectableExperienceId = Exclude<UserExperienceId, 'guest'>;

export interface UserExperienceProfile {
  id: SelectableExperienceId;
  index: string;
  roleTag: LocalizedText;
  title: LocalizedText;
  shortLabel: LocalizedText;
  description: LocalizedText;
  highlights: [LocalizedText, LocalizedText, LocalizedText];
  destinationLabel: LocalizedText;
  tooltip: LocalizedText;
  tooltipButtonAria: LocalizedText;
  ctaLabel: LocalizedText;
  cardAriaLabel: LocalizedText;
  destination: RouteState;
}

export const USER_EXPERIENCES: readonly UserExperienceProfile[] = [
  {
    id: 'public',
    index: '01',
    roleTag: {
      en: 'Everyday food',
      fr: 'Au quotidien',
      ar: 'الأكل اليومي',
    },
    title: {
      en: "I'm just exploring",
      fr: 'Je découvre simplement',
      ar: 'أستكشف فقط',
    },
    shortLabel: {
      en: 'Just exploring',
      fr: 'Découverte',
      ar: 'استكشاف',
    },
    description: {
      en: 'Browse traditional Algerian dishes and everyday foods to see calories, nutrients, and typical serving sizes.',
      fr: 'Découvrez les plats algériens et les aliments du quotidien avec leurs calories, nutriments et portions habituelles.',
      ar: 'تصفّح الأطباق الجزائرية التقليدية والأطعمة اليومية للتعرّف على السعرات والعناصر الغذائية وحجم الحصة.',
    },
    highlights: [
      {
        en: 'Traditional dishes with regional versions and serving photos',
        fr: 'Plats traditionnels, variantes régionales et repères de portions',
        ar: 'أطباق تقليدية وتنويعات جهوية وتوضيحات للحصص',
      },
      {
        en: 'Easy nutrition facts per 100 g and per serving',
        fr: 'Valeurs nutritionnelles claires pour 100 g et par portion',
        ar: 'معلومات غذائية مبسّطة لكل 100 غرام وللحصة الواحدة',
      },
      {
        en: 'Build and tweak your own home recipes',
        fr: 'Créez et adaptez vos propres recettes maison',
        ar: 'أنشئ وصفاتك المنزلية وعدّل مكوناتها بسهولة',
      },
    ],
    destinationLabel: {
      en: 'Algerian Dishes',
      fr: 'Plats Algériens',
      ar: 'الأطباق الجزائرية',
    },
    tooltip: {
      en: 'Opens the Algerian Dishes guide. You can also visit the food list, calculators, and articles anytime.',
      fr: 'Ouvre le guide des plats algériens. Vous pouvez aussi accéder à la liste des aliments, aux calculateurs et aux articles à tout moment.',
      ar: 'يفتح دليل الأطباق الجزائرية، ويمكنك الانتقال إلى قائمة الأطعمة والحاسبات والمقالات في أي وقت.',
    },
    tooltipButtonAria: {
      en: 'More details about exploring the app',
      fr: 'Plus de détails sur la découverte de l’application',
      ar: 'مزيد من التفاصيل حول خيار الاستكشاف',
    },
    ctaLabel: {
      en: 'Start exploring',
      fr: 'Commencer à explorer',
      ar: 'ابدأ الاستكشاف',
    },
    cardAriaLabel: {
      en: "I'm just exploring — opens Algerian Dishes",
      fr: 'Je découvre simplement — ouvre les Plats Algériens',
      ar: 'أستكشف فقط — يفتح الأطباق الجزائرية',
    },
    destination: { tab: 'dishes' },
  },
  {
    id: 'student',
    index: '02',
    roleTag: {
      en: 'Study & practice',
      fr: 'Études et pratique',
      ar: 'دراسة وممارسة',
    },
    title: {
      en: "I'm a student or health professional",
      fr: 'Je suis étudiant ou professionnel de santé',
      ar: 'أنا طالب أو مختص صحي',
    },
    shortLabel: {
      en: 'Student / Pro',
      fr: 'Étudiant / Pro',
      ar: 'طالب / مختص',
    },
    description: {
      en: 'Read clear nutrition lessons, compare raw and cooked foods, and check trusted health references.',
      fr: 'Lisez des cours clairs, comparez les aliments crus et cuits, et consultez des références de santé fiables.',
      ar: 'اقرأ دروساً تغذوية واضحة، وقارن بين الأطعمة النيئة والمطبوخة، واطّلع على المراجع الصحية المذكورة المصدر.',
    },
    highlights: [
      {
        en: 'Clear articles, beginner guides, and study lessons',
        fr: 'Articles clairs, guides simples et cours structurés',
        ar: 'مقالات واضحة وأدلة تمهيدية ودروس تعليمية',
      },
      {
        en: 'Trusted references from WHO, FAO, EFSA, and KDIGO',
        fr: 'Références reconnues : OMS, FAO, EFSA et KDIGO',
        ar: 'مراجع مرجعية من منظمة الصحة العالمية وFAO وEFSA وKDIGO',
      },
      {
        en: 'Compare raw vs. cooked foods side by side',
        fr: 'Comparez les aliments crus et cuits côte à côte',
        ar: 'قارن الأطعمة النيئة والمطبوخة جنباً إلى جنب',
      },
    ],
    destinationLabel: {
      en: 'Articles & Lessons',
      fr: 'Articles & Cours',
      ar: 'المقالات والدروس',
    },
    tooltip: {
      en: 'Opens Articles & Lessons, with quick links to health references, food comparisons, and calculators.',
      fr: 'Ouvre Articles & Cours, avec un accès rapide aux références, au comparateur et aux calculateurs.',
      ar: 'يفتح قسم المقالات والدروس، مع وصول سريع إلى المراجع وأداة المقارنة والحاسبات.',
    },
    tooltipButtonAria: {
      en: 'More details for students and health professionals',
      fr: 'Plus de détails pour les étudiants et professionnels de santé',
      ar: 'مزيد من التفاصيل للطلبة والمختصين الصحيين',
    },
    ctaLabel: {
      en: 'Open lessons & articles',
      fr: 'Ouvrir les cours et articles',
      ar: 'افتح الدروس والمقالات',
    },
    cardAriaLabel: {
      en: "I'm a student or health professional — opens Articles & Lessons",
      fr: 'Je suis étudiant ou professionnel de santé — ouvre Articles & Cours',
      ar: 'أنا طالب أو مختص صحي — يفتح المقالات والدروس',
    },
    destination: { tab: 'library_cms', librarySubMode: 'cms' },
  },
  {
    id: 'professional',
    index: '03',
    roleTag: {
      en: 'Daily nutrition',
      fr: 'Nutrition quotidienne',
      ar: 'التغذية اليومية',
    },
    title: {
      en: 'I manage a health condition',
      fr: 'Je gère un problème de santé',
      ar: 'أتابع حالة صحية',
    },
    shortLabel: {
      en: 'Health condition',
      fr: 'Suivi santé',
      ar: 'متابعة صحية',
    },
    description: {
      en: 'Use simple calculators for daily calories, protein, water, and portion sizes, with food guides close at hand.',
      fr: 'Utilisez des calculateurs simples pour les calories, les protéines, l’eau et les portions, avec les guides alimentaires à portée de main.',
      ar: 'استخدم حاسبات مبسّطة للسعرات اليومية والبروتين والماء وحجم الحصص، مع أدلة الأطعمة في متناول يدك.',
    },
    highlights: [
      {
        en: 'Simple tools for daily calories, nutrients, water, and portions',
        fr: 'Outils simples pour calories, nutriments, eau et portions',
        ar: 'أدوات سهلة للسعرات والعناصر الغذائية والماء والحصص',
      },
      {
        en: 'Unknown values are clearly marked instead of shown as zero',
        fr: 'Les valeurs inconnues sont indiquées clairement au lieu de zéro',
        ar: 'توضيح القيم غير المعروفة صراحةً بدلاً من إظهارها صفراً',
      },
      {
        en: 'Save meal plans and print easy summary sheets for visits',
        fr: 'Enregistrez vos repas et imprimez des fiches simples',
        ar: 'احفظ وجباتك واطبع ملخصات واضحة لمتابعتك',
      },
    ],
    destinationLabel: {
      en: 'Nutrition Calculators',
      fr: 'Calculateurs Nutrition',
      ar: 'حاسبات التغذية',
    },
    tooltip: {
      en: 'Opens the nutrition calculators to estimate daily needs. Each tool shows how it works and reminds you when to ask a doctor.',
      fr: 'Ouvre les calculateurs pour estimer vos besoins quotidiens. Chaque outil explique le calcul et rappelle de demander l’avis d’un médecin.',
      ar: 'يفتح حاسبات التغذية لتقدير احتياجاتك اليومية، مع شرح مبسّط وتنبيه لاستشارة الطبيب عند الحاجة.',
    },
    tooltipButtonAria: {
      en: 'More details about managing a health condition',
      fr: 'Plus de détails sur la gestion d’un problème de santé',
      ar: 'مزيد من التفاصيل حول متابعة الحالة الصحية',
    },
    ctaLabel: {
      en: 'Open calculators',
      fr: 'Ouvrir les calculateurs',
      ar: 'افتح الحاسبات',
    },
    cardAriaLabel: {
      en: 'I manage a health condition — opens Nutrition Calculators',
      fr: 'Je gère un problème de santé — ouvre les Calculateurs Nutrition',
      ar: 'أتابع حالة صحية — يفتح حاسبات التغذية',
    },
    destination: { tab: 'calculators' },
  },
] as const;

export const ONBOARDING_COPY = {
  documentTitle: {
    en: 'Choose Your Experience | MIZANUTRA — Where Food Meets Science',
    fr: 'Choisissez Votre Expérience | MIZANUTRA — Science & Nutrition',
    ar: 'اختر تجربتك | MIZANUTRA — حيث يلتقي الغذاء بالعلم',
  },
  brandRegionAria: {
    en: 'MIZANUTRA welcome screen',
    fr: 'Écran d’accueil MIZANUTRA',
    ar: 'شاشة الترحيب في MIZANUTRA',
  },
  languageGroupAria: {
    en: 'Onboarding language selector',
    fr: 'Sélecteur de langue de l’accueil',
    ar: 'اختيار لغة شاشة الترحيب',
  },
  languageNames: {
    en: { en: 'Switch language to English', fr: 'Passer la langue en anglais', ar: 'تغيير اللغة إلى الإنجليزية' },
    fr: { en: 'Switch language to French', fr: 'Passer la langue en français', ar: 'تغيير اللغة إلى الفرنسية' },
    ar: { en: 'Switch language to Arabic', fr: 'Passer la langue en arabe', ar: 'تغيير اللغة إلى العربية' },
  },
  kicker: {
    en: 'MIZANUTRA · WHERE FOOD MEETS SCIENCE',
    fr: 'MIZANUTRA · OÙ L’ALIMENTATION RENCONTRE LA SCIENCE',
    ar: 'MIZANUTRA · حيث يلتقي الغذاء بالعلم',
  },
  headingFirstVisit: {
    en: 'How would you like to begin?',
    fr: 'Comment souhaitez-vous commencer ?',
    ar: 'كيف تود البدء؟',
  },
  headingSwitching: {
    en: 'Choose your starting view',
    fr: 'Choisissez votre page de départ',
    ar: 'اختر صفحة البداية المفضّلة',
  },
  subtitleFirstVisit: {
    en: 'Jump straight in as a guest, or pick the option that fits you best. Every part of the app stays open to you.',
    fr: 'Commencez tout de suite en tant qu’invité, ou choisissez l’option qui vous convient. Tout reste accessible.',
    ar: 'ابدأ فوراً كزائر، أو اختر ما يناسبك. جميع أقسام المنصة تبقى مفتوحة لك دائماً.',
  },
  subtitleSwitching: {
    en: 'Switch to another starting page anytime. Your saved recipes, language, and meal diary stay safe.',
    fr: 'Changez de page de départ à tout moment. Vos recettes, votre langue et votre journal restent conservés.',
    ar: 'يمكنك تغيير صفحة البداية في أي وقت دون فقدان وصفاتك أو لغتك أو مفكرتك.',
  },
  statsEntries: {
    en: 'foods & dishes',
    fr: 'aliments et plats',
    ar: 'أطعمة وأطباق',
  },
  statsCalculators: {
    en: '12 simple calculators',
    fr: '12 calculateurs simples',
    ar: '12 حاسبة مبسّطة',
  },
  statsContexts: {
    en: '15 health food guides',
    fr: '15 guides santé',
    ar: '15 دليلاً غذائياً صحياً',
  },
  cardsGroupAria: {
    en: 'Choose a starting option',
    fr: 'Choisir une option de départ',
    ar: 'اختر خيار البداية',
  },
  cardsDividerLabel: {
    en: 'Or pick what fits you best',
    fr: 'Ou choisissez ce qui vous convient',
    ar: 'أو اختر ما يناسب احتياجك',
  },
  opensLabel: {
    en: 'Opens',
    fr: 'Ouvre',
    ar: 'يفتح قسم',
  },
  currentSelection: {
    en: 'Current selection',
    fr: 'Sélection actuelle',
    ar: 'الاختيار الحالي',
  },
  guestButton: {
    en: 'Explore as guest',
    fr: 'Explorer en tant qu’invité',
    ar: 'استكشف كزائر',
  },
  guestHint: {
    en: 'No sign-up needed — go straight to the full food guide.',
    fr: 'Sans inscription — accédez directement au guide complet.',
    ar: 'دون تسجيل — ادخل مباشرة إلى الدليل الكامل.',
  },
  guestCurrent: {
    en: 'Explore as guest (current)',
    fr: 'Explorer en tant qu’invité (actuel)',
    ar: 'استكشف كزائر (الحالي)',
  },
  guestTooltip: {
    en: 'Browse the full app starting from Algerian Dishes without picking a profile.',
    fr: 'Parcourez toute l’application à partir des Plats Algériens sans choisir de profil.',
    ar: 'تصفّح كامل التطبيق بدءاً من الأطباق الجزائرية دون اختيار فئة.',
  },
  guestLabel: {
    en: 'Guest',
    fr: 'Invité',
    ar: 'زائر',
  },
  reassuranceNote: {
    en: 'Your preferences, recipes, and meal diary stay on your device unless you choose to sign in · For learning only, not medical advice.',
    fr: 'Vos préférences, recettes et journal restent sur votre appareil sauf si vous vous connectez · À but éducatif uniquement, ne remplace pas un avis médical.',
    ar: 'تبقى تفضيلاتك ووصفاتك ومفكرتك على جهازك ما لم تسجّل الدخول · للتوعية فقط ولا يُغني عن استشارة الطبيب.',
  },
  returnButton: {
    en: 'Back to platform',
    fr: 'Retour à la plateforme',
    ar: 'العودة إلى المنصة',
  },
  returnButtonAria: {
    en: 'Close this screen and return to your current page without making changes',
    fr: 'Fermer cet écran et revenir à la page actuelle sans changement',
    ar: 'إغلاق هذه الشاشة والعودة إلى صفحتك الحالية دون تغيير',
  },
  switcherPrefix: {
    en: 'Experience',
    fr: 'Expérience',
    ar: 'التجربة الحالية',
  },
  switcherAction: {
    en: 'Change experience',
    fr: 'Changer d’expérience',
    ar: 'تغيير التجربة',
  },
  switcherTooltip: {
    en: 'Switch your starting option anytime without clearing your saved data.',
    fr: 'Changez votre option de départ à tout moment sans effacer vos données.',
    ar: 'غيّر خيار البداية في أي وقت دون مسح بياناتك المحفوظة.',
  },
  toastUpdated: {
    en: 'Experience set to',
    fr: 'Expérience définie sur',
    ar: 'تم ضبط التجربة على',
  },
} as const;

export function isValidUserExperience(value: unknown): value is UserExperienceId {
  return value === 'public' || value === 'student' || value === 'professional' || value === 'guest';
}

export function getExperienceProfile(id: SelectableExperienceId): UserExperienceProfile {
  const match = USER_EXPERIENCES.find((p) => p.id === id);
  return match ?? USER_EXPERIENCES[0];
}

export function getExperienceDestination(id: UserExperienceId): RouteState {
  if (id === 'guest') {
    return { tab: 'dishes' };
  }
  return getExperienceProfile(id).destination;
}

export function getExperienceLabel(id: UserExperienceId, lang: Language): string {
  if (id === 'guest') {
    return ONBOARDING_COPY.guestLabel[lang];
  }
  return getExperienceProfile(id).title[lang];
}

export function getOnboardingDocumentTitle(lang: Language): string {
  return ONBOARDING_COPY.documentTitle[lang];
}

export function shouldShowOnboardingOnLoad(
  savedExperience: UserExperienceId | null,
  search: string,
  pathname: string
): boolean {
  if (savedExperience !== null) return false;
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1') return false;
  const route = parseRouteFromPathname(pathname);
  if (
    route.tab === 'not_found' ||
    route.tab === 'privacy' ||
    route.tab === 'account' ||
    Boolean(route.dishId) ||
    Boolean(route.foodId) ||
    Boolean(route.conditionId) ||
    Boolean(route.articleSlug)
  ) {
    return false;
  }
  return true;
}
