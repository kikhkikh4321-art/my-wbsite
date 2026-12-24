import { Language } from '../types/nutrition';

export type TranslationKeys = {
  brandName: string;
  brandTagline: string;
  founderSignature: string;
  navDishes: string;
  navDatabase: string;
  navCalculators: string;
  navBuilderCompare: string;
  navLibraryCms: string;
  navAbout: string;
  primaryCtaBuilder: string;
  langEnglish: string;
  langFrench: string;
  langArabic: string;
  utilityRibbonScope: string;
  utilityCompareCount: string;
  globalSearchLabel: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroActionExplore: string;
  heroActionCalculators: string;
  clinicalNoticeTitle: string;
  clinicalNoticeBody: string;
  per100g: string;
  perServing: string;
  rawState: string;
  cookedState: string;
  addToCompare: string;
  addedToCompare: string;
  removeFromCompare: string;
  openInPortionCalc: string;
  useInRecipe: string;
  printReport: string;
  exportJson: string;
  exportCsv: string;
  saveLocally: string;
  localPersistenceNote: string;
  scientificEvidenceLabel: string;
  educationalContentLabel: string;
  editorialPerspectiveLabel: string;
  searchPlaceholder: string;
  noResultsTitle: string;
  noResultsBody: string;
  clearFilters: string;
  unavailable: string;
  nonExhaustiveNotice: string;
  dataSourceNote: string;
  backToTop: string;
  researchInProgress: string;
  notYetReviewed: string;
  estimatedDishNote: string;
  researchExcludedWarning: string;
  addedSaltWarning: string;
};

export const UI_TEXT: Record<Language, TranslationKeys> = {
  en: {
    brandName: 'MIZANUTRA',
    brandTagline: 'Where Food Meets Science.',
    founderSignature: 'Initiated by Addi Abdelkader Mouatassim',
    navDishes: 'Algerian Dishes',
    navDatabase: 'Food Database',
    navCalculators: 'Calculators',
    navBuilderCompare: 'Recipe & Compare',
    navLibraryCms: 'Library & Articles',
    navAbout: 'About',
    primaryCtaBuilder: 'Recipe Builder',
    langEnglish: 'EN',
    langFrench: 'FR',
    langArabic: 'AR',
    utilityRibbonScope: 'Empirical Reference · Raw vs. Cooked Distinction · EN / FR / AR',
    utilityCompareCount: 'Compare Tray',
    globalSearchLabel: 'Search platform',
    heroEyebrow: 'MIZANUTRA · Algerian Food Composition & Clinical Nutrition Platform',
    heroTitle: 'Evidence-grounded nutrition across traditional Algerian cuisine and raw-to-cooked staples.',
    heroSubtitle:
      'Analyze energy, macronutrients, sodium, potassium, phosphorus, and fiber across regional dishes and documented foods, paired with 12 nutrition calculators and traceable scientific literature.',
    heroActionExplore: 'Explore Algerian Dishes',
    heroActionCalculators: 'Open 12 Calculators',
    clinicalNoticeTitle: 'Clinical & Educational Context — Not a Universal Safety Label',
    clinicalNoticeBody:
      'No food or traditional dish is universally safe or unsafe for any medical condition. Nutritional suitability always depends on portion size, preparation method (broth concentration, soaking, added salt or fat), individual lab targets, and the complete daily dietary pattern.',
    per100g: 'Per 100 g',
    perServing: 'Per Serving',
    rawState: 'Raw',
    cookedState: 'Cooked',
    addToCompare: 'Compare',
    addedToCompare: 'In Compare',
    removeFromCompare: 'Remove',
    openInPortionCalc: 'Portion Calc',
    useInRecipe: 'Add to Recipe',
    printReport: 'Print Report',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    saveLocally: 'Save Recipe Locally',
    localPersistenceNote: 'Saved locally in your browser storage (cloud sync disabled).',
    scientificEvidenceLabel: 'Scientific Evidence',
    educationalContentLabel: 'Educational Content',
    editorialPerspectiveLabel: 'Editorial Perspective',
    searchPlaceholder: 'Search food name, spelling alias, nutrient, or brand...',
    noResultsTitle: 'No matching entries found',
    noResultsBody: 'Adjust your search query, category filter, or nutritional threshold.',
    clearFilters: 'Reset Filters',
    unavailable: 'Unavailable',
    nonExhaustiveNotice:
      'Ongoing non-exhaustive Algerian food encyclopedia — regional recipes vary by household and unverified measurements are explicitly shown as Unavailable.',
    dataSourceNote: 'Data source: curated catalog updated directly by the site owner.',
    backToTop: 'Back to top',
    researchInProgress: 'Research in progress',
    notYetReviewed: 'Not yet expert-reviewed',
    estimatedDishNote: 'Estimated — no verified recipe or laboratory analysis yet',
    researchExcludedWarning: 'This item has no verified nutrition data and is not included in totals.',
    addedSaltWarning: 'Sodium depends heavily on added salt; restaurant, street-food and industrial versions are usually higher.',
  },
  fr: {
    brandName: 'MIZANUTRA',
    brandTagline: 'Là où l’alimentation rencontre la science.',
    founderSignature: 'Initié par Addi Abdelkader Mouatassim',
    navDishes: 'Plats Algériens',
    navDatabase: 'Table Alimentaire',
    navCalculators: 'Calculateurs',
    navBuilderCompare: 'Recettes & Comparateur',
    navLibraryCms: 'Bibliothèque & Articles',
    navAbout: 'À propos',
    primaryCtaBuilder: 'Créer une Recette',
    langEnglish: 'EN',
    langFrench: 'FR',
    langArabic: 'AR',
    utilityRibbonScope: 'Référence Empirique · Distinction Cru / Cuit · EN / FR / AR',
    utilityCompareCount: 'Comparateur',
    globalSearchLabel: 'Rechercher',
    heroEyebrow: 'MIZANUTRA · Plateforme Algérienne de Composition Alimentaire et Nutrition Clinique',
    heroTitle: 'Nutrition fondée sur les preuves : cuisine algérienne et tables cru/cuit.',
    heroSubtitle:
      'Analysez énergie, macronutriments, sodium, potassium, phosphore et fibres des plats régionaux et aliments documentés, avec 12 calculateurs nutritionnels et des sources scientifiques traçables.',
    heroActionExplore: 'Explorer les Plats',
    heroActionCalculators: 'Ouvrir les 12 Calculateurs',
    clinicalNoticeTitle: 'Contexte Clinique & Éducatif — Aucun Aliment Universellement Sûr ou Interdit',
    clinicalNoticeBody:
      'Aucun aliment ni plat traditionnel n’est universellement sûr ou dangereux pour une pathologie donnée. L’adéquation nutritionnelle dépend toujours de la taille de la portion, du mode de préparation (sel, corps gras, trempage, cuisson), des besoins individuels et du profil alimentaire global.',
    per100g: 'Pour 100 g',
    perServing: 'Par Portion',
    rawState: 'Cru',
    cookedState: 'Cuit',
    addToCompare: 'Comparer',
    addedToCompare: 'Sélectionné',
    removeFromCompare: 'Retirer',
    openInPortionCalc: 'Calculer Portion',
    useInRecipe: 'Ajouter à la Recette',
    printReport: 'Imprimer le Rapport',
    exportJson: 'Exporter JSON',
    exportCsv: 'Exporter CSV',
    saveLocally: 'Enregistrer Localement',
    localPersistenceNote: 'Enregistré localement dans votre navigateur (synchronisation cloud désactivée).',
    scientificEvidenceLabel: 'Preuve Scientifique',
    educationalContentLabel: 'Contenu Éducatif',
    editorialPerspectiveLabel: 'Perspective Éditoriale',
    searchPlaceholder: 'Rechercher un aliment, synonyme, nutriment ou marque...',
    noResultsTitle: 'Aucun résultat correspondant',
    noResultsBody: 'Modifiez votre recherche, la catégorie ou le seuil nutritionnel.',
    clearFilters: 'Réinitialiser',
    unavailable: 'Non disponible',
    nonExhaustiveNotice:
      'Encyclopédie algérienne évolutive et non exhaustive — les recettes varient selon les foyers et les mesures manquantes sont affichées « Non disponible ».',
    dataSourceNote: 'Source des données : catalogue mis à jour directement par le propriétaire du site.',
    backToTop: 'Haut de page',
    researchInProgress: 'Recherche en cours',
    notYetReviewed: 'Pas encore révisé par un expert',
    estimatedDishNote: 'Estimé — aucune recette vérifiée ni analyse de laboratoire pour le moment',
    researchExcludedWarning: 'Cet élément ne dispose d’aucune donnée nutritionnelle vérifiée et n’est pas inclus dans les totaux.',
    addedSaltWarning: 'Le sodium dépend fortement du sel ajouté ; les versions de restaurant, de rue et industrielles sont généralement plus élevées.',
  },
  ar: {
    brandName: 'MIZANUTRA',
    brandTagline: 'حيث يلتقي الغذاء بالعلم.',
    founderSignature: 'بمبادرة من عدي عبدالقادر معتصم',
    navDishes: 'الأطباق الجزائرية',
    navDatabase: 'قاعدة الأغذية',
    navCalculators: 'الحاسبات',
    navBuilderCompare: 'الوصفات والمقارنة',
    navLibraryCms: 'المكتبة والمقالات',
    navAbout: 'حول المنصة',
    primaryCtaBuilder: 'مُنشئ الوصفات',
    langEnglish: 'EN',
    langFrench: 'FR',
    langArabic: 'AR',
    utilityRibbonScope: 'مرجع علمي · التمييز بين النيء والمطبوخ · عربي / فرنسي / إنجليزي',
    utilityCompareCount: 'سلة المقارنة',
    globalSearchLabel: 'بحث شامل',
    heroEyebrow: 'MIZANUTRA · منصة التثقيف الغذائي وتركيب الأغذية الجزائرية',
    heroTitle: 'تغذية قائمة على الأدلة عبر الأطباق الجزائرية التقليدية والأغذية النيئة والمطبوخة.',
    heroSubtitle:
      'حلّل الطاقة، المغذيات الكبرى، الصوديوم، البوتاسيوم، الفوسفور والألياف في الأطباق الجهوية والأغذية المسجّلة، مع 12 حاسبة تغذوية ومكتبة مراجع علمية مذكورة المصدر.',
    heroActionExplore: 'استكشاف الأطباق الجزائرية',
    heroActionCalculators: 'فتح الحاسبات الـ 12',
    clinicalNoticeTitle: 'تنبيه سريري وتعليمي — لا يوجد غذاء آمن أو ممنوع بشكل مطلق',
    clinicalNoticeBody:
      'لا يُصنَّف أي غذاء أو طبق تقليدي كآمن أو غير آمن بشكل مطلق لأي حالة مرضية. يعتمد التقييم التغذوي دائماً على حجم الحصة، طريقة التحضير والطبخ، الاحتياجات الفردية والتحاليل، والنمط الغذائي اليومي الكامل.',
    per100g: 'لكل 100 غ',
    perServing: 'لكل حصة',
    rawState: 'نيء',
    cookedState: 'مطبوخ',
    addToCompare: 'مقارنة',
    addedToCompare: 'في المقارنة',
    removeFromCompare: 'إزالة',
    openInPortionCalc: 'حاسبة الحصة',
    useInRecipe: 'إضافة للوصفة',
    printReport: 'طباعة التقرير',
    exportJson: 'تصدير JSON',
    exportCsv: 'تصدير CSV',
    saveLocally: 'حفظ محلياً',
    localPersistenceNote: 'يتم الحفظ محلياً في متصفحك (المزامنة السحابية غير مفعلة).',
    scientificEvidenceLabel: 'دليل علمي',
    educationalContentLabel: 'محتوى تعليمي',
    editorialPerspectiveLabel: 'رأي تحريري',
    searchPlaceholder: 'ابحث باسم الغذاء، التهجئة البديلة، المغذي، أو العلامة...',
    noResultsTitle: 'لم يتم العثور على نتائج مطابقة',
    noResultsBody: 'جرّب تعديل كلمة البحث، التصنيف، أو القيمة الغذائية المطلوبة.',
    clearFilters: 'إعادة ضبط الفلاتر',
    unavailable: 'غير متوفر',
    nonExhaustiveNotice:
      'موسوعة غذائية جزائرية متجددة وغير شاملة — تختلف الوصفات حسب المناطق والبيوت، وتُعرض أي قيم غير موثقة كـ«غير متوفر».',
    dataSourceNote: 'مصدر البيانات: محتوى مُنتقى يُحدَّث مباشرة من طرف مالك الموقع.',
    backToTop: 'العودة للأعلى',
    researchInProgress: 'بحث قيد الإجراء',
    notYetReviewed: 'لم يُراجع من قِبل خبير بعد',
    estimatedDishNote: 'تقديري — لا توجد وصفة موثقة أو تحليل مخبري بعد',
    researchExcludedWarning: 'لا يحتوي هذا العنصر على بيانات غذائية موثقة ولا يُحتسب ضمن المجاميع.',
    addedSaltWarning: 'يعتمد الصوديوم بدرجة كبيرة على الملح المضاف؛ غالباً ما تكون نسخ المطاعم وأطعمة الشارع والمنتجات الصناعية أعلى.',
  },
};

export function pickText(text: { en: string; fr: string; ar: string }, lang: Language): string {
  return text[lang] || text.en;
}
