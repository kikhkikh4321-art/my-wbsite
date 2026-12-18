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
      en: 'Everyday Reference',
      fr: 'Repères Quotidiens',
      ar: 'مرجع يومي',
    },
    title: {
      en: 'General Public & Families',
      fr: 'Grand Public & Familles',
      ar: 'الجمهور العام والعائلات',
    },
    shortLabel: {
      en: 'General Public',
      fr: 'Grand Public',
      ar: 'الجمهور العام',
    },
    description: {
      en: 'Explore documented Algerian dishes with per-100g and serving nutrition, regional variations, and everyday dietary context.',
      fr: 'Explorez les plats algériens documentés avec leur composition par 100 g et par portion, leurs variantes régionales et leur contexte alimentaire.',
      ar: 'استكشف الأطباق الجزائرية الموثقة بتركيبها الغذائي لكل 100 غرام وللحصة الواحدة، مع التنويعات الجهوية والسياق التغذوي اليومي.',
    },
    highlights: [
      {
        en: 'Traditional dishes with regional recipes and serving visuals',
        fr: 'Plats traditionnels, variantes régionales et repères de portions',
        ar: 'أطباق تقليدية وتنويعات جهوية وتوضيحات للحصص',
      },
      {
        en: 'Neutral nutrient tables per 100 g and serving without disease alerts',
        fr: 'Tables nutritionnelles neutres par 100 g et par portion sans alertes par plat',
        ar: 'جداول غذائية محايدة لكل 100 غ وللحصة دون تنبيهات مرضية على الأطباق',
      },
      {
        en: 'Interactive recipe builder for home cooking adjustments',
        fr: 'Créateur de recettes pour adapter les préparations maison',
        ar: 'مُنشئ وصفات تفاعلي لضبط التحضير المنزلي',
      },
    ],
    destinationLabel: {
      en: 'Algerian Food Encyclopedia',
      fr: 'Encyclopédie des Plats Algériens',
      ar: 'موسوعة الأطباق الجزائرية',
    },
    tooltip: {
      en: 'Starts in the illustrated Algerian Food Encyclopedia. You still have full access to calculators, the raw/cooked database, and the scientific library anytime.',
      fr: 'Ouvre directement l’Encyclopédie des plats algériens. Vous conservez un accès complet aux calculateurs, à la table cru/cuit et à la bibliothèque scientifique.',
      ar: 'يبدأ من موسوعة الأطباق الجزائرية المصوّرة، مع بقاء الوصول كاملاً إلى الحاسبات وقاعدة النيء والمطبوخ والمكتبة العلمية في أي وقت.',
    },
    tooltipButtonAria: {
      en: 'More details about the General Public & Families experience',
      fr: 'Plus de détails sur l’expérience Grand Public & Familles',
      ar: 'مزيد من التفاصيل حول تجربة الجمهور العام والعائلات',
    },
    ctaLabel: {
      en: 'Explore Encyclopedia',
      fr: 'Explorer l’Encyclopédie',
      ar: 'استكشف الموسوعة',
    },
    cardAriaLabel: {
      en: 'Enter MIZANUTRA as General Public & Families — opens Algerian Food Encyclopedia',
      fr: 'Accéder à MIZANUTRA en tant que Grand Public & Familles — ouvre l’Encyclopédie des Plats Algériens',
      ar: 'الدخول إلى MIZANUTRA بصفة الجمهور العام والعائلات — يفتح موسوعة الأطباق الجزائرية',
    },
    destination: { tab: 'dishes' },
  },
  {
    id: 'student',
    index: '02',
    roleTag: {
      en: 'Academic Learning',
      fr: 'Formation Académique',
      ar: 'تعلّم أكاديمي',
    },
    title: {
      en: 'Nutrition Students',
      fr: 'Étudiants en Nutrition',
      ar: 'طلبة التغذية وعلوم الأغذية',
    },
    shortLabel: {
      en: 'Nutrition Students',
      fr: 'Étudiants',
      ar: 'طلبة التغذية',
    },
    description: {
      en: 'Study structured nutrition lessons, raw-to-cooked moisture shifts, transparent calculation methods, and traceable scientific citations.',
      fr: 'Étudiez des cours structurés, les variations cru/cuit, la méthodologie des formules nutritionnelles et des références scientifiques traçables.',
      ar: 'ادرس دروساً تغذوية مهيكلة، والفروق بين الغذاء النيء والمطبوخ، ومنهجية المعادلات الحسابية، والمراجع العلمية الموثقة.',
    },
    highlights: [
      {
        en: 'Structured articles, beginner guides, and student lessons',
        fr: 'Articles scientifiques, guides d’initiation et cours structurés',
        ar: 'مقالات علمية وأدلة تمهيدية ودروس مخصصة للطلبة',
      },
      {
        en: 'Curated WHO, FAO, EFSA, and KDIGO institutional sources',
        fr: 'Sources institutionnelles OMS, FAO, EFSA et KDIGO',
        ar: 'مصادر مؤسسية منتقاة من OMS وFAO وEFSA وKDIGO',
      },
      {
        en: 'Raw vs. cooked separation and side-by-side comparison lab',
        fr: 'Distinction cru/cuit et laboratoire de comparaison directe',
        ar: 'فصل دقيق بين النيء والمطبوخ ومختبر للمقارنة المباشرة',
      },
    ],
    destinationLabel: {
      en: 'Articles & Student Lessons',
      fr: 'Articles & Cours Éducatifs',
      ar: 'المقالات والدروس التعليمية',
    },
    tooltip: {
      en: 'Starts in the Articles & Student Lessons center, one click away from institutional references, food comparison tools, and step-by-step equations.',
      fr: 'Ouvre l’espace Articles & Cours éducatifs, avec un accès direct aux références institutionnelles, au comparateur et aux équations détaillées.',
      ar: 'يبدأ من قسم المقالات والدروس التعليمية، مع وصول فوري إلى المراجع المؤسسية ومختبر المقارنة والمعادلات المشروحة خطوة بخطوة.',
    },
    tooltipButtonAria: {
      en: 'More details about the Nutrition Students experience',
      fr: 'Plus de détails sur l’expérience Étudiants en Nutrition',
      ar: 'مزيد من التفاصيل حول تجربة طلبة التغذية وعلوم الأغذية',
    },
    ctaLabel: {
      en: 'Open Lessons & Articles',
      fr: 'Ouvrir les Cours & Articles',
      ar: 'افتح الدروس والمقالات',
    },
    cardAriaLabel: {
      en: 'Enter MIZANUTRA as Nutrition Students — opens Articles & Student Lessons',
      fr: 'Accéder à MIZANUTRA en tant qu’Étudiants en Nutrition — ouvre Articles & Cours Éducatifs',
      ar: 'الدخول إلى MIZANUTRA بصفة طلبة التغذية — يفتح المقالات والدروس التعليمية',
    },
    destination: { tab: 'library_cms', librarySubMode: 'cms' },
  },
  {
    id: 'professional',
    index: '03',
    roleTag: {
      en: 'Clinical Practice',
      fr: 'Pratique Clinique',
      ar: 'الممارسة السريرية',
    },
    title: {
      en: 'Healthcare Professionals',
      fr: 'Professionnels de Santé',
      ar: 'المختصون في الرعاية الصحية',
    },
    shortLabel: {
      en: 'Healthcare Professionals',
      fr: 'Professionnels de Santé',
      ar: 'المختصون الصحيون',
    },
    description: {
      en: 'Access 12 documented nutrition calculators with explicit equations, missing-data integrity, and Algerian food composition for counseling.',
      fr: 'Accédez à 12 calculateurs nutritionnels avec formules explicites, traçabilité des valeurs manquantes et composition algérienne pour la consultation.',
      ar: 'استخدم 12 حاسبة تغذوية سريرية بمعادلات واضحة، وشفافية كاملة في البيانات غير المتوفرة، وتركيب الأغذية الجزائرية لدعم الاستشارة.',
    },
    highlights: [
      {
        en: 'BMI, Mifflin-St Jeor BMR, TDEE, macros, fluid, and portion tools',
        fr: 'IMC, MB Mifflin-St Jeor, DET, macros, hydratation et portions',
        ar: 'حاسبات مؤشر الكتلة والأيض الأساسي والطاقة والمغذيات والسوائل',
      },
      {
        en: 'Unavailable nutrients explicitly marked — never coerced to zero',
        fr: 'Valeurs manquantes signalées explicitement, jamais forcées à zéro',
        ar: 'وسم القيم غير المتوفرة بوضوح دون تحويلها إلى صفر',
      },
      {
        en: 'CSV export and custom record administration workspace',
        fr: 'Export CSV et espace d’administration de l’encyclopédie',
        ar: 'تصدير CSV ومساحة لإدارة سجلات الموسوعة',
      },
    ],
    destinationLabel: {
      en: '12 Clinical Nutrition Calculators',
      fr: '12 Calculateurs Nutritionnels',
      ar: 'الحاسبات التغذوية السريرية (12)',
    },
    tooltip: {
      en: 'Starts in the 12 Clinical Nutrition Calculators suite. Every equation displays its formula, units, and educational scope boundary.',
      fr: 'Ouvre directement les 12 calculateurs nutritionnels cliniques. Chaque outil affiche sa formule, ses unités et ses limites éducatives.',
      ar: 'يبدأ من مجموعة الحاسبات التغذوية السريرية الاثنتي عشرة، مع عرض الصيغة الرياضية والوحدات والنطاق التعليمي لكل أداة.',
    },
    tooltipButtonAria: {
      en: 'More details about the Healthcare Professionals experience',
      fr: 'Plus de détails sur l’expérience Professionnels de Santé',
      ar: 'مزيد من التفاصيل حول تجربة المختصين في الرعاية الصحية',
    },
    ctaLabel: {
      en: 'Launch Calculators',
      fr: 'Ouvrir les Calculateurs',
      ar: 'افتح الحاسبات السريرية',
    },
    cardAriaLabel: {
      en: 'Enter MIZANUTRA as Healthcare Professionals — opens 12 Clinical Nutrition Calculators',
      fr: 'Accéder à MIZANUTRA en tant que Professionnels de Santé — ouvre les 12 Calculateurs Nutritionnels',
      ar: 'الدخول إلى MIZANUTRA بصفة مختص في الرعاية الصحية — يفتح الحاسبات التغذوية السريرية',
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
    en: 'MIZANUTRA onboarding',
    fr: 'Accueil personnalisé MIZANUTRA',
    ar: 'شاشة الترحيب واختيار التجربة في MIZANUTRA',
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
    ar: 'كيف تود البدء في المنصة؟',
  },
  headingSwitching: {
    en: 'Choose your starting experience',
    fr: 'Modifier votre expérience d’entrée',
    ar: 'تغيير تجربة الدخول المفضّلة',
  },
  subtitleFirstVisit: {
    en: 'Select the perspective that best matches your goals to enter the most relevant workspace. Every section of the platform remains open to explore.',
    fr: 'Sélectionnez le profil qui correspond le mieux à vos objectifs pour accéder à l’espace adapté. Toutes les sections de la plateforme restent librement accessibles.',
    ar: 'اختر المسار الأنسب لاحتياجاتك للدخول مباشرة إلى المساحة الملائمة لك. تبقى جميع أقسام المنصة وأدواتها مفتوحة ومتاحة للاستكشاف بحرية.',
  },
  subtitleSwitching: {
    en: 'Switch to another starting workspace at any time. Your saved recipes, language setting, and custom encyclopedia entries will remain untouched.',
    fr: 'Passez à un autre espace de départ à tout moment. Vos recettes enregistrées, votre langue et vos fiches personnalisées sont intégralement conservées.',
    ar: 'يمكنك التبديل إلى مسار بدء آخر في أي وقت دون أي تأثير على وصفاتك المحفوظة أو لغتك المختارة أو سجلاتك المضافة.',
  },
  statsEntries: {
    en: 'documented entries',
    fr: 'fiches documentées',
    ar: 'سجلاً غذائياً موثقاً',
  },
  statsCalculators: {
    en: '12 clinical equations',
    fr: '12 équations cliniques',
    ar: '12 معادلة سريرية',
  },
  statsContexts: {
    en: '15 condition food guides',
    fr: '15 guides alimentaires par pathologie',
    ar: '15 دليلاً غذائياً للأمراض',
  },
  cardsGroupAria: {
    en: 'Select your user experience',
    fr: 'Sélectionnez votre expérience utilisateur',
    ar: 'اختر ملف تجربتك في المنصة',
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
    en: 'Continue as Guest',
    fr: 'Continuer en tant qu’invité',
    ar: 'المتابعة كزائر',
  },
  guestCurrent: {
    en: 'Continue as Guest (current)',
    fr: 'Continuer en tant qu’invité (actuel)',
    ar: 'المتابعة كزائر (الحالي)',
  },
  guestTooltip: {
    en: 'Browse the full platform starting from the Algerian Food Encyclopedia without choosing a specific profile.',
    fr: 'Parcourez toute la plateforme depuis l’Encyclopédie des plats algériens sans choisir de profil spécifique.',
    ar: 'تصفّح كامل المنصة بدءاً من موسوعة الأطباق الجزائرية دون تحديد فئة معينة.',
  },
  guestLabel: {
    en: 'Guest',
    fr: 'Invité',
    ar: 'زائر',
  },
  reassuranceNote: {
    en: 'Read-only edition: nothing you enter is saved on the server (browser-local only on this device) · Educational use only, not medical diagnosis.',
    fr: 'Édition lecture seule : rien n’est enregistré sur le serveur (mémorisé uniquement dans votre navigateur) · Contenu éducatif uniquement.',
    ar: 'نسخة للقراءة فقط: لا يُحفظ أي شيء تدخله على الخادم (يُحفظ في متصفحك فقط) · محتوى تعليمي وليس تشخيصاً طبياً.',
  },
  returnButton: {
    en: 'Back to platform',
    fr: 'Retour à la plateforme',
    ar: 'العودة إلى المنصة',
  },
  returnButtonAria: {
    en: 'Close experience selector and return to your current page without making changes',
    fr: 'Fermer le sélecteur d’expérience et revenir à la page actuelle sans modification',
    ar: 'إغلاق شاشة اختيار التجربة والعودة إلى صفحتك الحالية دون تغيير',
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
    en: 'Switch between General Public, Nutrition Students, Healthcare Professionals, or Guest without clearing saved data.',
    fr: 'Basculer entre Grand Public, Étudiants, Professionnels de Santé ou Invité sans effacer vos données enregistrées.',
    ar: 'التبديل بين الجمهور العام وطلبة التغذية والمختصين الصحيين أو الزائر دون مسح بياناتك المحفوظة.',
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
    route.tab === 'admin' ||
    route.tab === 'login' ||
    route.tab === 'privacy' ||
    Boolean(route.dishId) ||
    Boolean(route.foodId) ||
    Boolean(route.conditionId)
  ) {
    return false;
  }
  return true;
}
