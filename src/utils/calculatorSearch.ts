import type { CalculatorId } from '../components/CalculatorsView.tsx';
import type { LocalizedText } from '../types/nutrition.ts';
import { matchesMultilingualSearch } from './formatters.ts';

export interface SearchableCalculator {
  id: CalculatorId;
  title: LocalizedText;
  subtitle: LocalizedText;
  keywords: string[];
}

const SHARED_CALCULATOR_TERMS = ['calculator', 'calculators', 'calculateur', 'calculateurs', 'calcul', 'حاسبة', 'حاسبات', 'حساب'];

export const SEARCHABLE_CALCULATORS: SearchableCalculator[] = [
  {
    id: 'bmi',
    title: {
      en: 'BMI Calculator',
      fr: 'Calculateur IMC',
      ar: 'حاسبة مؤشر كتلة الجسم (BMI)',
    },
    subtitle: {
      en: 'Body Mass Index · WHO adult cutoffs',
      fr: 'Indice de masse corporelle · Seuils OMS adulte',
      ar: 'مؤشر كتلة الجسم وفق تصنيفات منظمة الصحة العالمية',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'bmi',
      'imc',
      'body mass index',
      'indice de masse corporelle',
      'weight status',
      'poids',
      'taille',
      'مؤشر كتلة الجسم',
      'كتلة الجسم',
      'الوزن والطول',
    ],
  },
  {
    id: 'bmr',
    title: {
      en: 'Basal Metabolic Rate (BMR)',
      fr: 'Métabolisme de Base (MB)',
      ar: 'حاسبة معدل الأيض الأساسي (BMR)',
    },
    subtitle: {
      en: 'Resting energy expenditure · Mifflin-St Jeor',
      fr: 'Dépense énergétique au repos · Mifflin-St Jeor',
      ar: 'الطاقة الأساسية أثناء الراحة وفق معادلة ميفلين سانت جيور',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'bmr',
      'mb',
      'basal',
      'metabolic',
      'metabolism',
      'resting energy',
      'metabolisme de base',
      'mifflin',
      'الأيض الأساسي',
      'معدل الأيض',
    ],
  },
  {
    id: 'tdee',
    title: {
      en: 'Total Daily Energy Expenditure (TDEE)',
      fr: 'Dépense Énergétique Totale (TDEE)',
      ar: 'حاسبة إجمالي الطاقة اليومية (TDEE)',
    },
    subtitle: {
      en: 'Daily energy burned with activity factor',
      fr: 'Dépense calorique quotidienne selon l’activité',
      ar: 'إجمالي السعرات اليومية حسب مستوى النشاط البدني',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'tdee',
      'det',
      'energy expenditure',
      'daily calories',
      'depense energetique',
      'maintenance',
      'activity',
      'إجمالي الطاقة',
      'الطاقة اليومية',
      'السعرات اليومية',
    ],
  },
  {
    id: 'calories',
    title: {
      en: 'Calorie Requirements',
      fr: 'Besoins Caloriques Quotidiens',
      ar: 'حاسبة الاحتياج اليومي من السعرات',
    },
    subtitle: {
      en: 'Daily calorie target for deficit, maintenance, or gain',
      fr: 'Objectif calorique selon votre objectif de poids',
      ar: 'هدف السعرات اليومية للتنحيف أو التثبيت أو الزيادة',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'calorie',
      'calories',
      'kcal',
      'energy target',
      'deficit',
      'besoins caloriques',
      'سعرات',
      'السعرات الحرارية',
      'احتياج السعرات',
    ],
  },
  {
    id: 'protein',
    title: {
      en: 'Protein Requirements',
      fr: 'Besoins en Protéines',
      ar: 'حاسبة احتياج البروتين',
    },
    subtitle: {
      en: 'Daily protein grams per kg of body weight',
      fr: 'Grammes de protéines par kg de poids corporel',
      ar: 'احتياج البروتين اليومي بالغرام لكل كيلوغرام من الوزن',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'protein',
      'proteins',
      'proteine',
      'proteines',
      'efsa',
      'بروتين',
      'البروتين',
    ],
  },
  {
    id: 'carbs',
    title: {
      en: 'Carbohydrate Requirements',
      fr: 'Besoins en Glucides',
      ar: 'حاسبة احتياج الكربوهيدرات',
    },
    subtitle: {
      en: 'Daily carbohydrate grams from energy share',
      fr: 'Grammes de glucides selon la part énergétique',
      ar: 'احتياج الكربوهيدرات اليومي بالغرام من إجمالي الطاقة',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'carb',
      'carbs',
      'carbohydrate',
      'carbohydrates',
      'glucide',
      'glucides',
      'كربوهيدرات',
      'النشويات',
    ],
  },
  {
    id: 'fat',
    title: {
      en: 'Fat Requirements',
      fr: 'Besoins en Lipides',
      ar: 'حاسبة احتياج الدهون',
    },
    subtitle: {
      en: 'Daily total & saturated fat targets',
      fr: 'Apports conseillés en lipides totaux et saturés',
      ar: 'الاحتياج اليومي من الدهون الكلية والمشبعة',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'fat',
      'fats',
      'lipid',
      'lipids',
      'lipide',
      'lipides',
      'graisses',
      'دهون',
      'الدهون',
    ],
  },
  {
    id: 'macros',
    title: {
      en: 'Macronutrient Distribution',
      fr: 'Répartition des Macronutriments',
      ar: 'حاسبة توزيع المغذيات الكبرى',
    },
    subtitle: {
      en: 'Protein / carbs / fat split summing to 100%',
      fr: 'Répartition protéines / glucides / lipides (100 %)',
      ar: 'توزيع نسب البروتين والكربوهيدرات والدهون (100%)',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'macro',
      'macros',
      'macronutrient',
      'macronutrients',
      'macronutriment',
      'repartition',
      'ماكرو',
      'المغذيات الكبرى',
    ],
  },
  {
    id: 'water',
    title: {
      en: 'Estimated Water Requirements',
      fr: 'Besoins Hydriques Estimés',
      ar: 'حاسبة الاحتياج التقديري للماء',
    },
    subtitle: {
      en: 'Daily fluid estimate from weight and exercise',
      fr: 'Estimation hydrique quotidienne selon poids et sport',
      ar: 'تقدير الاحتياج اليومي من السوائل حسب الوزن والنشاط',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'water',
      'hydration',
      'fluid',
      'fluids',
      'eau',
      'hydrique',
      'hydratation',
      'ماء',
      'الماء',
      'السوائل',
    ],
  },
  {
    id: 'weight_loss',
    title: {
      en: 'Percentage Weight Loss',
      fr: 'Pourcentage de Perte de Poids',
      ar: 'حاسبة نسبة فقدان الوزن',
    },
    subtitle: {
      en: 'Track % change from initial to current weight',
      fr: 'Calculer l’écart en % entre poids initial et actuel',
      ar: 'حساب نسبة تغير الوزن بين الوزن الأولي والحالي',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'weight loss',
      'percentage weight',
      'perte de poids',
      'malnutrition',
      'فقدان الوزن',
      'نسبة فقدان الوزن',
    ],
  },
  {
    id: 'recipe_comp',
    title: {
      en: 'Recipe Nutritional Composition',
      fr: 'Composition Nutritionnelle de Recette',
      ar: 'حاسبة تركيب الوصفات الغذائية',
    },
    subtitle: {
      en: 'Total and per-serving recipe nutrients',
      fr: 'Nutriments totaux et par portion d’une recette',
      ar: 'حساب القيم الغذائية الكلية ولكل حصة من الوصفة',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'recipe',
      'composition',
      'recette',
      'cooking yield',
      'وصفة',
      'وصفات',
      'تركيب الوصفات',
    ],
  },
  {
    id: 'portion',
    title: {
      en: 'Food Portion Calculator',
      fr: 'Calculateur de Portion Alimentaire',
      ar: 'حاسبة الحصص الغذائية',
    },
    subtitle: {
      en: 'Scale any food or dish from 100 g to your portion',
      fr: 'Adapter un aliment ou plat depuis la base 100 g',
      ar: 'تحويل قيم أي غذاء أو طبق من 100 غ إلى حصتك',
    },
    keywords: [
      ...SHARED_CALCULATOR_TERMS,
      'portion',
      'serving',
      'scale',
      'grams',
      'حصص',
      'حصة',
      'وزن',
    ],
  },
];

export function searchCalculators(query: string): SearchableCalculator[] {
  const qRaw = query.trim();
  if (!qRaw) {
    return SEARCHABLE_CALCULATORS.slice(0, 3);
  }
  return SEARCHABLE_CALCULATORS.filter((calc) =>
    matchesMultilingualSearch(qRaw, [
      calc.id,
      calc.title.en,
      calc.title.fr,
      calc.title.ar,
      calc.subtitle.en,
      calc.subtitle.fr,
      calc.subtitle.ar,
      ...calc.keywords,
    ])
  );
}
