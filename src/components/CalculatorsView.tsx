import { useEffect, useMemo, useState } from 'react';
import { Target } from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import { AlgerianDish, FoodItem, Language, LocalizedText } from '../types/nutrition';
import { formatNutrientValue, getMineralTrust, getMineralTrustTag } from '../utils/formatters';
import { ALGERIAN_HOUSEHOLD_UNITS } from '../utils/householdMeasures';
import {
  ActivityLevel,
  calculateBMI,
  calculateBMR,
  calculateCalorieTarget,
  calculateCarbRequirement,
  calculateFatRequirement,
  calculateFoodPortion,
  calculateMacroDistribution,
  calculateProteinRequirement,
  calculateTDEE,
  calculateWaterRequirement,
  calculateWeightLossPercentage,
  CalorieGoal,
  getActivityLabel,
  SexOption,
} from '../utils/calculators';
import { ScientificTooltip } from './ScientificComponents';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';
import { loadCalculatorInputs, saveCalculatorInputs } from '../utils/storage';

export type CalculatorId =
  | 'bmi'
  | 'bmr'
  | 'tdee'
  | 'calories'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'macros'
  | 'water'
  | 'weight_loss'
  | 'recipe_comp'
  | 'portion';

interface CalculatorsViewProps {
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  initialCalculator?: CalculatorId;
  initialPortionTargetId?: string;
  onOpenFullRecipeBuilder: () => void;
  onUseTdeeAsDiaryTarget?: (calories: number) => void;
}

type CalcMeta = {
  id: CalculatorId;
  num: string;
  title: LocalizedText;
  formula: LocalizedText;
  assumptions: LocalizedText;
  limitations: LocalizedText;
};

const CALCULATOR_CATALOG: CalcMeta[] = [
  {
    id: 'bmi',
    num: '01',
    title: { en: 'BMI Calculator', fr: 'Calculateur IMC', ar: 'حاسبة مؤشر كتلة الجسم (BMI)' },
    formula: {
      en: 'BMI = weight (kg) / [height (m)]²',
      fr: 'IMC = poids (kg) / [taille (m)]²',
      ar: 'مؤشر كتلة الجسم = الوزن (كغ) ÷ [الطول (م)]²',
    },
    assumptions: {
      en: 'Uses WHO adult anthropometric cutoffs (<18.5, 18.5–24.9, 25–29.9, ≥30 kg/m²).',
      fr: 'Utilise les seuils anthropométriques OMS pour l’adulte.',
      ar: 'تعتمد تصنيفات منظمة الصحة العالمية للبالغين.',
    },
    limitations: {
      en: 'Does not distinguish lean muscle mass from adipose tissue or central fat distribution; not a standalone medical diagnosis.',
      fr: 'Ne distingue pas la masse musculaire de la masse grasse ni la répartition abdominale ; ne constitue pas un diagnostic médical.',
      ar: 'لا يميّز بين الكتلة العضلية والدهون أو توزيعها في البطن؛ وليس تشخيصاً طبياً بحد ذاته.',
    },
  },
  {
    id: 'bmr',
    num: '02',
    title: { en: 'Basal Metabolic Rate (BMR)', fr: 'Métabolisme de Base (MB)', ar: 'حاسبة معدل الأيض الأساسي (BMR)' },
    formula: {
      en: 'Mifflin-St Jeor: (10 × kg) + (6.25 × cm) − (5 × age) + 5 (M) or − 161 (F)',
      fr: 'Mifflin-St Jeor : (10 × kg) + (6,25 × cm) − (5 × âge) + 5 (H) ou − 161 (F)',
      ar: 'ميفلين-سانت جور: (10 × كغ) + (6.25 × سم) − (5 × العمر) + 5 (ذكر) أو − 161 (أنثى)',
    },
    assumptions: {
      en: 'Estimates resting fasting energy expenditure under thermoneutral conditions.',
      fr: 'Estime la dépense énergétique au repos à jeun et neutralité thermique.',
      ar: 'يقدّر الطاقة الأساسية أثناء الراحة التامة والصيام.',
    },
    limitations: {
      en: 'Predictive equations vary ±10–15% from indirect calorimetry; altered in thyroid disorders, acute illness, or extreme body composition.',
      fr: 'Écart de ±10–15 % par rapport à la calorimétrie indirecte ; influencé par la masse maigre ou l’état clinique.',
      ar: 'تختلف المعادلات التقديرية بنسبة \u2066±10–15%\u2069 عن القياس المخبري؛ وتتأثر بالحالات المرضية وتكوين الجسم.',
    },
  },
  {
    id: 'tdee',
    num: '03',
    title: { en: 'Total Daily Energy Expenditure (TDEE)', fr: 'Dépense Énergétique Totale (TDEE)', ar: 'حاسبة إجمالي الطاقة اليومية (TDEE)' },
    formula: {
      en: 'TDEE = BMR (Mifflin-St Jeor) × Physical Activity Factor (1.20–1.90)',
      fr: 'TDEE = MB (Mifflin-St Jeor) × Facteur d’activité physique (1,20–1,90)',
      ar: 'إجمالي الطاقة اليومية = الأيض الأساسي × معامل النشاط البدني (1.20–1.90)',
    },
    assumptions: {
      en: 'Applies standard physical activity multipliers over resting energy expenditure.',
      fr: 'Applique un facteur d’activité physique standard sur le métabolisme de base.',
      ar: 'يضرب معدل الأيض الأساسي في معامل النشاط البدني اليومي.',
    },
    limitations: {
      en: 'Self-reported activity levels are frequently overestimated; verify against real weight trend over 2–4 weeks.',
      fr: 'L’activité déclarée est souvent surestimée ; ajuster selon l’évolution réelle sur 2–4 semaines.',
      ar: 'غالباً ما يُبالَغ في تقدير النشاط البدني؛ يُستحسن المعايرة حسب تغيّر الوزن الفعلي خلال 2–4 أسابيع.',
    },
  },
  {
    id: 'calories',
    num: '04',
    title: { en: 'Calorie Requirements', fr: 'Besoins Caloriques Quotidiens', ar: 'حاسبة الاحتياج اليومي من السعرات' },
    formula: {
      en: 'Target Energy = TDEE + Goal Delta (−500 / −300 / 0 / +300 kcal/day)',
      fr: 'Énergie cible = TDEE + Écart objectif (−500 / −300 / 0 / +300 kcal/j)',
      ar: 'الطاقة المستهدفة = إجمالي الطاقة + فرق الهدف (−500 / −300 / 0 / +300 سعرة/يوم)',
    },
    assumptions: {
      en: 'Uses a gradual ±300 to 500 kcal/day adjustment around estimated TDEE, with sex-specific safety floors (1200 kcal/day women, 1500 kcal/day men) for adults 18+.',
      fr: 'Applique un ajustement progressif de ±300 à 500 kcal/jour avec plancher clinique (1200 kcal femme, 1500 kcal homme) pour adultes 18+.',
      ar: 'يطبّق تعديلاً تدريجياً (±300 إلى 500 سعرة/يوم) مع حد أدنى سريري آمن (1200 للنساء / 1500 للرجال) للبالغين فوق 18 سنة.',
    },
    limitations: {
      en: 'Metabolic adaptation occurs during prolonged energy deficits; clinical supervision is advised for chronic conditions, pregnancy, or lactation.',
      fr: 'Une adaptation métabolique survient lors de déficits prolongés ; suivi médical conseillé en cas de pathologie, grossesse ou allaitement.',
      ar: 'يحدث تكيّف استقلابي مع العجز المستمر؛ ويُوصى بالمتابعة الطبية في الأمراض المزمنة والحمل والرضاعة.',
    },
  },
  {
    id: 'protein',
    num: '05',
    title: { en: 'Protein Requirements', fr: 'Besoins en Protéines', ar: 'حاسبة احتياج البروتين' },
    formula: {
      en: 'Protein (g/day) = Body Weight (kg) × Target Factor (0.8–2.0 g/kg)',
      fr: 'Protéines (g/j) = Poids corporel (kg) × Facteur cible (0,8–2,0 g/kg)',
      ar: 'البروتين (غ/يوم) = الوزن (كغ) × المعامل المستهدف (0.8–2.0 غ/كغ)',
    },
    assumptions: {
      en: 'EFSA/WHO adult baseline is 0.8–0.83 g/kg/day; active/older adults often target 1.0–1.4 g/kg/day.',
      fr: 'Base adulte EFSA/OMS : 0,8–0,83 g/kg/j ; sujets actifs ou âgés souvent 1,0–1,4 g/kg/j.',
      ar: 'الحد المرجعي للبالغين 0.8–0.83 غ/كغ/يوم؛ وقد يرتفع للرياضيين أو كبار السن إلى 1.0–1.4 غ/كغ.',
    },
    limitations: {
      en: 'In non-dialysis CKD (G3–G5) or hepatic encephalopathy, protein targets require nephrology/clinical adjustment; obese individuals often use adjusted body weight.',
      fr: 'En maladie rénale chronique non dialysée ou obésité importante, la cible doit être ajustée par le clinicien.',
      ar: 'في أمراض الكلى المزمنة قبل الغسيل أو السمنة المفرطة، يجب تعديل الوزن المرجعي والمعامل طبياً.',
    },
  },
  {
    id: 'carbs',
    num: '06',
    title: { en: 'Carbohydrate Requirements', fr: 'Besoins en Glucides', ar: 'حاسبة احتياج الكربوهيدرات' },
    formula: {
      en: 'Carbs (g/day) = [Target Energy (kcal) × (% / 100)] / 4 kcal/g',
      fr: 'Glucides (g/j) = [Énergie cible (kcal) × (% / 100)] / 4 kcal/g',
      ar: 'الكربوهيدرات (غ/يوم) = [الطاقة المستهدفة (سعرة) × (النسبة ÷ 100)] ÷ 4 سعرة/غ',
    },
    assumptions: {
      en: 'EFSA reference intake spans 45–60% of total energy, prioritizing high-fiber whole grains and legumes.',
      fr: 'Plage de référence EFSA : 45–60 % de l’énergie, en privilégiant fibres et céréales complètes.',
      ar: 'المرجع الأوروبي يتراوح بين \u206645–60%\u2069 من الطاقة، مع تفضيل الحبوب الكاملة والبقوليات.',
    },
    limitations: {
      en: 'People with diabetes may individualize distribution (e.g., 35–50%) based on glycemic monitoring and medication.',
      fr: 'Les personnes diabétiques individualisent souvent la répartition selon leur glycémie et traitement.',
      ar: 'قد يخصص مرضى السكري النسبة (مثلاً \u206635–50%\u2069) حسب قراءات السكر والأدوية.',
    },
  },
  {
    id: 'fat',
    num: '07',
    title: { en: 'Fat Requirements', fr: 'Besoins en Lipides', ar: 'حاسبة احتياج الدهون' },
    formula: {
      en: 'Fat (g/day) = [Target Energy (kcal) × (% / 100)] / 9 kcal/g · Sat Fat < 10% E',
      fr: 'Lipides (g/j) = [Énergie cible (kcal) × (% / 100)] / 9 kcal/g · Saturés < 10 %',
      ar: 'الدهون (غ/يوم) = [الطاقة المستهدفة (سعرة) × (النسبة ÷ 100)] ÷ 9 سعرة/غ · المشبعة أقل من 10%',
    },
    assumptions: {
      en: 'EFSA reference span is 20–35% of energy; WHO advises keeping saturated fat under 10% of total energy.',
      fr: 'Plage EFSA : 20–35 % de l’énergie ; l’OMS recommande < 10 % d’acides gras saturés.',
      ar: 'المجال المرجعي \u206620–35%\u2069 من الطاقة، مع توصية منظمة الصحة العالمية بأقل من \u206610%\u2069 دهون مشبعة.',
    },
    limitations: {
      en: 'Fat quality (extra virgin olive oil, nuts, fish vs. butter/smen) matters as much as total grams.',
      fr: 'La qualité des lipides (huile d’olive, poissons vs beurre/smen) compte autant que la quantité.',
      ar: 'نوعية الدهون (زيت الزيتون والأسماك مقابل السمن والزبدة) لا تقل أهمية عن الكمية.',
    },
  },
  {
    id: 'macros',
    num: '08',
    title: { en: 'Macronutrient Distribution', fr: 'Répartition des Macronutriments', ar: 'حاسبة توزيع المغذيات الكبرى' },
    formula: {
      en: 'Protein (4 kcal/g) + Carbs (4 kcal/g) + Fat (9 kcal/g) = 100% Energy',
      fr: 'Protéines (4 kcal/g) + Glucides (4 kcal/g) + Lipides (9 kcal/g) = 100 %',
      ar: 'البروتين (4 سعرة/غ) + الكربوهيدرات (4 سعرة/غ) + الدهون (9 سعرة/غ) = 100%',
    },
    assumptions: {
      en: 'Requires the three macronutrient percentages to sum to 100%.',
      fr: 'Exige que la somme des trois pourcentages égale 100 %.',
      ar: 'يشترط أن يساوي مجموع نسب البروتين والكربوهيدرات والدهون 100%.',
    },
    limitations: {
      en: 'Does not capture micronutrients, sodium, potassium, or dietary fiber quality.',
      fr: 'Ne reflète ni les micronutriments ni la qualité des fibres ou minéraux.',
      ar: 'لا يعكس جودة الألياف أو الفيتامينات والمعادن مثل الصوديوم والبوتاسيوم.',
    },
  },
  {
    id: 'water',
    num: '09',
    title: { en: 'Estimated Water Requirements', fr: 'Besoins Hydriques Estimés', ar: 'حاسبة الاحتياج التقديري للماء' },
    formula: {
      en: 'Water (mL/day) = (Weight kg × 32.5 mL) + (Exercise min / 30 × 350 mL)',
      fr: 'Eau (mL/j) = (Poids kg × 32,5 mL) + (Exercice min / 30 × 350 mL)',
      ar: 'الماء (مل/يوم) = (الوزن كغ × 32.5 مل) + (النشاط د ÷ 30 × 350 مل)',
    },
    assumptions: {
      en: 'Approximate heuristic (~30–35 mL/kg baseline + sweat estimate) in temperate climate, NOT a clinical hydration measurement.',
      fr: 'Heuristique approximative (~30–35 mL/kg + activité) en climat tempéré, et NON une mesure clinique exacte.',
      ar: 'معادلة تقديرية تقريبية (~30–35 مل/كغ + النشاط) في المناخ المعتدل وليست قياساً سريرياً دقيقاً.',
    },
    limitations: {
      en: 'NOT valid for patients under fluid restriction (advanced CKD, heart failure, ascites) or extreme Saharan heat; follow clinician fluid limits.',
      fr: 'NON valide en cas de restriction hydrique (MRC avancée, insuffisance cardiaque) ou chaleur extrême ; suivre l’avis médical.',
      ar: 'غير صالح لمن لديهم تقييد للسوائل (قصور الكلى المتقدم أو القلب) أو في الحرارة الشديدة؛ التزم بتوجيه الطبيب.',
    },
  },
  {
    id: 'weight_loss',
    num: '10',
    title: { en: 'Percentage Weight Loss', fr: 'Pourcentage de Perte de Poids', ar: 'حاسبة نسبة فقدان الوزن' },
    formula: {
      en: 'Change (%) = [(Initial Weight − Current Weight) / Initial Weight] × 100',
      fr: 'Variation (%) = [(Poids initial − Poids actuel) / Poids initial] × 100',
      ar: 'نسبة التغيّر (%) = [(الوزن الأولي − الوزن الحالي) ÷ الوزن الأولي] × 100',
    },
    assumptions: {
      en: 'Compares documented baseline weight against current calibrated weight.',
      fr: 'Compare le poids initial documenté au poids actuel mesuré.',
      ar: 'تقارن الوزن الأولي الموثق بالوزن الحالي المقاس.',
    },
    limitations: {
      en: 'Rapid unintentional weight loss (>5% in 1 month or >10% in 6 months) is a malnutrition screening flag requiring medical evaluation.',
      fr: 'Une perte involontaire rapide (>5 % en 1 mois ou >10 % en 6 mois) nécessite une évaluation clinique.',
      ar: 'الفقدان السريع غير المقصود (\u2066>5%\u2069 في شهر أو \u2066>10%\u2069 في 6 أشهر) يستدعي تقييماً طبياً.',
    },
  },
  {
    id: 'recipe_comp',
    num: '11',
    title: { en: 'Recipe Nutritional Composition', fr: 'Composition Nutritionnelle de Recette', ar: 'حاسبة تركيب الوصفات الغذائية' },
    formula: {
      en: 'Total = Σ (Ingredient g / 100 × Nutrient_100g) · Serving = Total / N',
      fr: 'Total = Σ (Ingrédient g / 100 × Nutriment_100g) · Portion = Total / N',
      ar: 'الإجمالي = مجموع (غرام المكوّن ÷ 100 × القيمة لكل 100 غ) · الحصة = الإجمالي ÷ العدد',
    },
    assumptions: {
      en: 'Sums raw or cooked ingredient composition and adjusts final weight by cooking method yield.',
      fr: 'Additionne la composition des ingrédients crus/cuits avec facteur de rendement.',
      ar: 'تجمع قيم المكونات النيئة أو المطبوخة مع احتساب معامل تغير الوزن بالطبخ.',
    },
    limitations: {
      en: 'Estimated values do not substitute for chemical bomb calorimetry or laboratory analysis.',
      fr: 'Les valeurs estimées ne remplacent pas une analyse chimique de laboratoire.',
      ar: 'القيم المقدّرة تعليمية ولا تغني عن التحليل المخبري الفعلي.',
    },
  },
  {
    id: 'portion',
    num: '12',
    title: { en: 'Food Portion Calculator', fr: 'Calculateur de Portion Alimentaire', ar: 'حاسبة الحصص الغذائية' },
    formula: {
      en: 'Portion Nutrient = (Per_100g_Value × Portion_Grams) / 100',
      fr: 'Nutriment portion = (Valeur_100g × Grammes_portion) / 100',
      ar: 'قيمة الحصة = (القيمة لكل 100 غ × وزن الحصة بالغرام) ÷ 100',
    },
    assumptions: {
      en: 'Scales any reference dish or raw/cooked food proportionally from its 100 g baseline.',
      fr: 'Adapte proportionnellement tout aliment ou plat à partir de sa référence pour 100 g.',
      ar: 'يحسب المغذيات بدقة لأي وزن مطلوب انطلاقاً من مرجع 100 غ.',
    },
    limitations: {
      en: 'Ensure you select the matching raw or cooked form of the food actually weighed on the scale.',
      fr: 'Veillez à sélectionner l’état cru ou cuit correspondant réellement à l’aliment pesé.',
      ar: 'تأكد من اختيار الحالة الصحيحة (نيء أم مطبوخ) المطابقة لما تَزِنه على الميزان.',
    },
  },
];

export const CALCULATOR_COUNT = CALCULATOR_CATALOG.length;

export function CalculatorsView({
  lang,
  dishes,
  foods,
  initialCalculator,
  initialPortionTargetId,
  onOpenFullRecipeBuilder,
  onUseTdeeAsDiaryTarget,
}: CalculatorsViewProps) {
  const [activeId, setActiveId] = useState<CalculatorId>(initialCalculator ?? 'bmi');

  useEffect(() => {
    if (initialCalculator) setActiveId(initialCalculator);
  }, [initialCalculator]);

  // Hydrate persisted calculator inputs once per mount (survives navigation & reload)
  const [initialInputs] = useState(() => loadCalculatorInputs());

  // Shared numeric states (start empty until user enters values; persisted in localStorage)
  const [weightStr, setWeightStr] = useState(initialInputs.weightStr);
  const [heightStr, setHeightStr] = useState(initialInputs.heightStr);
  const [ageStr, setAgeStr] = useState(initialInputs.ageStr);
  const [sex, setSex] = useState<SexOption>(initialInputs.sex);
  const [activity, setActivity] = useState<ActivityLevel>(initialInputs.activity);
  const [goal, setGoal] = useState<CalorieGoal>(initialInputs.goal);
  const [tdeeOverrideStr, setTdeeOverrideStr] = useState(initialInputs.tdeeOverrideStr);
  const [proteinFactorStr, setProteinFactorStr] = useState(initialInputs.proteinFactorStr);
  const [targetKcalStr, setTargetKcalStr] = useState(initialInputs.targetKcalStr);
  const [carbPctStr, setCarbPctStr] = useState(initialInputs.carbPctStr);
  const [fatPctStr, setFatPctStr] = useState(initialInputs.fatPctStr);
  const [macroProtPctStr, setMacroProtPctStr] = useState(initialInputs.macroProtPctStr);
  const [macroCarbPctStr, setMacroCarbPctStr] = useState(initialInputs.macroCarbPctStr);
  const [macroFatPctStr, setMacroFatPctStr] = useState(initialInputs.macroFatPctStr);
  const [exerciseMinStr, setExerciseMinStr] = useState(initialInputs.exerciseMinStr);
  const [initWeightStr, setInitWeightStr] = useState(initialInputs.initWeightStr);
  const [currWeightStr, setCurrWeightStr] = useState(initialInputs.currWeightStr);

  // Optional clinical safety flags (pregnancy/lactation, CKD, diabetes)
  const [flagPregnantOrLactating, setFlagPregnantOrLactating] = useState(
    initialInputs.flagPregnantOrLactating
  );
  const [flagCkd, setFlagCkd] = useState(initialInputs.flagCkd);
  const [flagDiabetes, setFlagDiabetes] = useState(initialInputs.flagDiabetes);

  // Portion calculator states
  const portionItems = useMemo(() => {
    const dishOpts = dishes.map((d) => ({
      key: `dish:${d.id}`,
      label: `[${lang === 'ar' ? 'طبق' : lang === 'fr' ? 'Plat' : 'Dish'}] ${pickText(d.name, lang)}${d.dataOrigin === 'research_needed' ? ` (${UI_TEXT[lang].researchInProgress})` : ''}`,
      defaultG: d.servingSizeG,
      per100g: d.per100g,
      dataOrigin: d.dataOrigin,
      specificationConfirmed: undefined as boolean | undefined,
      note: `${pickText(d.servingLabel, lang)} · ${d.dataSource}`,
    }));
    const foodOpts = foods.map((f) => ({
      key: `food:${f.id}`,
      label: `[${f.state === 'raw' ? (lang === 'ar' ? 'نيء' : lang === 'fr' ? 'Cru' : 'Raw') : (lang === 'ar' ? 'مطبوخ' : lang === 'fr' ? 'Cuit' : 'Cooked')}] ${pickText(f.name, lang)}${f.dataOrigin === 'research_needed' ? ` (${UI_TEXT[lang].researchInProgress})` : ''}`,
      defaultG: f.defaultServingG,
      per100g: f.per100g,
      dataOrigin: f.dataOrigin,
      specificationConfirmed: f.specificationConfirmed,
      note: `${pickText(f.moistureYieldNote, lang)} · ${f.sourceRef}`,
    }));
    return [...dishOpts, ...foodOpts];
  }, [dishes, foods, lang]);

  const [selectedPortionKey, setSelectedPortionKey] = useState(
    initialPortionTargetId ?? initialInputs.selectedPortionKey
  );
  const [portionGramsStr, setPortionGramsStr] = useState(initialInputs.portionGramsStr);

  useEffect(() => {
    if (initialPortionTargetId) {
      setSelectedPortionKey(initialPortionTargetId);
      const found = portionItems.find((p) => p.key === initialPortionTargetId);
      if (found) setPortionGramsStr(String(found.defaultG));
    }
  }, [initialPortionTargetId, portionItems]);

  useEffect(() => {
    saveCalculatorInputs({
      weightStr,
      heightStr,
      ageStr,
      sex,
      activity,
      goal,
      tdeeOverrideStr,
      proteinFactorStr,
      targetKcalStr,
      carbPctStr,
      fatPctStr,
      macroProtPctStr,
      macroCarbPctStr,
      macroFatPctStr,
      exerciseMinStr,
      initWeightStr,
      currWeightStr,
      flagPregnantOrLactating,
      flagCkd,
      flagDiabetes,
      selectedPortionKey,
      portionGramsStr,
    });
  }, [
    weightStr,
    heightStr,
    ageStr,
    sex,
    activity,
    goal,
    tdeeOverrideStr,
    proteinFactorStr,
    targetKcalStr,
    carbPctStr,
    fatPctStr,
    macroProtPctStr,
    macroCarbPctStr,
    macroFatPctStr,
    exerciseMinStr,
    initWeightStr,
    currWeightStr,
    flagPregnantOrLactating,
    flagCkd,
    flagDiabetes,
    selectedPortionKey,
    portionGramsStr,
  ]);

  const parseInput = (raw: string): number => (raw.trim() === '' ? Number.NaN : Number(raw));

  const meta = CALCULATOR_CATALOG.find((c) => c.id === activeId)!;

  // Evaluate active calculator
  const ageNum = parseInput(ageStr);
  const bmiRes = calculateBMI(parseInput(weightStr), parseInput(heightStr), ageNum);
  const bmrRes = calculateBMR(parseInput(weightStr), parseInput(heightStr), ageNum, sex);
  const tdeeRes = calculateTDEE(parseInput(weightStr), parseInput(heightStr), ageNum, sex, activity);
  const calRes = calculateCalorieTarget(
    parseInput(tdeeOverrideStr),
    goal,
    sex,
    ageStr.trim() === '' ? undefined : ageNum
  );
  const protRes = calculateProteinRequirement(parseInput(weightStr), parseInput(proteinFactorStr), {
    hasCkd: flagCkd,
  });
  const carbRes = calculateCarbRequirement(parseInput(targetKcalStr), parseInput(carbPctStr));
  const fatRes = calculateFatRequirement(parseInput(targetKcalStr), parseInput(fatPctStr));
  const macroRes = calculateMacroDistribution(
    parseInput(targetKcalStr),
    parseInput(macroProtPctStr),
    parseInput(macroCarbPctStr),
    parseInput(macroFatPctStr)
  );
  const waterRes = calculateWaterRequirement(parseInput(weightStr), parseInput(exerciseMinStr));
  const wlRes = calculateWeightLossPercentage(parseInput(initWeightStr), parseInput(currWeightStr));
  const activePortionItem = portionItems.find((p) => p.key === selectedPortionKey) ?? portionItems[0];
  const portionRes = calculateFoodPortion(activePortionItem.per100g, parseInput(portionGramsStr));

  const isBlank = (...vals: string[]) => vals.some((v) => v.trim() === '');

  const renderHint = (msg: string) => (
    <div className="rounded-lg border border-dashed border-[var(--mz-border-strong)] bg-[var(--mz-surface-subtle)] p-4 text-sm text-[var(--mz-muted)]">
      {msg}
    </div>
  );

  const renderError = (err: LocalizedText) => (
    <div
      role="alert"
      className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-sm font-medium text-[var(--mz-high-text)]"
    >
      {pickText(err, lang)}
    </div>
  );

  const tr = (en: string, fr: string, ar: string) =>
    lang === 'ar' ? ar : lang === 'fr' ? fr : en;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[var(--mz-border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--mz-ink-strong)]">
            {lang === 'ar'
              ? 'حاسبات التغذية (12 حاسبة)'
              : lang === 'fr'
              ? '12 Calculateurs Nutritionnels Validés'
              : '12 Nutrition Calculators'}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-[var(--mz-muted)]">
            {lang === 'ar'
              ? 'حاسبات مبنية على معادلات مرجعية موثقة مع شرح المعادلة، الوحدات، الافتراضات والقيود. هذه التقديرات تعليمية وليست قياساً مخبرياً أو تشخيصاً طبياً.'
              : lang === 'fr'
              ? 'Équations documentées avec unités explicites, hypothèses et limites cliniques. Ces estimations ne remplacent ni une mesure de laboratoire ni un diagnostic médical.'
              : 'Documented clinical equations with explicit units, assumptions, and limitations. Estimated outputs are educational and never laboratory measurements or medical diagnoses.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print self-start rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] hover:bg-[var(--mz-surface-hover)]"
        >
          {tr('Print Result', 'Imprimer', 'طباعة النتيجة')}
        </button>
      </div>

      <MedicalDisclaimerBanner lang={lang} />

      {/* Optional Clinical Condition Caution Flags */}
      <div className="no-print mz-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[var(--mz-ink-strong)]">
            {tr(
              'Clinical Context Flags (check if applicable for safety notices)',
              'Contexte clinique particulier (cocher pour afficher les précautions)',
              'سياقات سريرية خاصة (حدّد ما ينطبق لعرض تنبيهات السلامة)'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-xs font-medium text-[var(--mz-ink)]">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={flagPregnantOrLactating}
              onChange={(e) => setFlagPregnantOrLactating(e.target.checked)}
              className="rounded border-[var(--mz-border)]"
            />
            <span>{tr('Pregnancy / Lactation', 'Grossesse / Allaitement', 'الحمل / الرضاعة')}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={flagCkd}
              onChange={(e) => setFlagCkd(e.target.checked)}
              className="rounded border-[var(--mz-border)]"
            />
            <span>{tr('Chronic Kidney Disease (CKD)', 'Maladie Rénale Chronique (MRC)', 'مرض الكلى المزمن (CKD)')}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={flagDiabetes}
              onChange={(e) => setFlagDiabetes(e.target.checked)}
              className="rounded border-[var(--mz-border)]"
            />
            <span>{tr('Diabetes / Glucose Monitoring', 'Diabète', 'السكري')}</span>
          </label>
        </div>
        {(flagPregnantOrLactating || flagCkd || flagDiabetes) && (
          <div className="space-y-1.5 rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs text-[var(--mz-high-text)]">
            {flagPregnantOrLactating && (
              <p>
                •{' '}
                {tr(
                  'Pregnancy / Lactation: Standard adult deficit equations and BMI cutoffs do not apply; extra energy (+300–500 kcal), folate, iron, and obstetric nutrition supervision are required.',
                  'Grossesse / Allaitement : Les déficits énergétiques et seuils IMC standards ne s’appliquent pas ; suivi obstétrical et apports accrus requis.',
                  'الحمل والرضاعة: لا تُطبق معادلات خفض الوزن أو تصنيف مؤشر كتلة الجسم القياسي؛ يجب المتابعة مع الطبيب لضمان زيادة الطاقة والحديد والفولات.'
                )}
              </p>
            )}
            {flagCkd && (
              <p>
                •{' '}
                {tr(
                  'Chronic Kidney Disease (CKD): Protein, sodium, potassium, phosphorus, and fluid limits vary strictly by CKD stage (conservative G3–G5 vs. dialysis). Use nephrologist prescriptions rather than general formulas.',
                  'Maladie Rénale Chronique (MRC) : Protéines, sodium, potassium, phosphore et liquides dépendent du stade (G3–G5 vs dialyse). Suivez les cibles néphrologiques.',
                  'مرض الكلى المزمن: تختلف حدود البروتين والصوديوم والبوتاسيوم والفوسفور والسوائل بدقة حسب مرحلة المرض (ما قبل الغسيل أو أثناءه). التزم بوصفة طبيب الكلى.'
                )}
              </p>
            )}
            {flagDiabetes && (
              <p>
                •{' '}
                {tr(
                  'Diabetes: Carbohydrate percentage, meal timing, and caloric deficit interact directly with insulin/hypoglycemic medication; align adjustments with glycemic logs.',
                  'Diabète : La part glucidique et le déficit calorique interagissent avec l’insuline et les antidiabétiques ; adaptez selon votre surveillance glycémique.',
                  'السكري: تتفاعل نسبة الكربوهيدرات وعجز السعرات مباشرة مع الأنسولين وأدوية السكر؛ طابق التعديلات مع قياسات السكر والطبيب.'
                )}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Navigation List of all 12 Calculators */}
        <aside className="no-print lg:col-span-4">
          <div className="mz-card p-3">
            <div
              className="space-y-1"
              role="tablist"
              aria-label={tr('Nutrition calculators', 'Calculateurs nutritionnels', 'حاسبات التغذية')}
            >
              {CALCULATOR_CATALOG.map((c) => {
                const active = activeId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveId(c.id)}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-start text-sm transition-colors ${
                      active
                        ? 'bg-[var(--mz-btn-primary)] font-semibold text-white'
                        : 'text-[var(--mz-muted)] hover:bg-[var(--mz-surface-hover)] hover:text-[var(--mz-ink-strong)]'
                    }`}
                  >
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-white' : 'text-[var(--mz-subtle)]'
                      }`}
                    >
                      {c.num}.
                    </span>
                    <span className="truncate">{pickText(c.title, lang)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Interactive Calculator Stage */}
        <section className="space-y-6 lg:col-span-8">
          <div className="mz-card p-6">
            <div className="border-b border-[var(--mz-border)] pb-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs text-[var(--mz-subtle)]">
                  {meta.num} · {pickText(meta.formula, lang)}
                </p>
                <ScientificTooltip
                  term={pickText(meta.title, lang)}
                  explanation={pickText(meta.assumptions, lang)}
                />
              </div>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
                {pickText(meta.title, lang)}
              </h2>
            </div>

            <div className="mt-6 space-y-6">
              {/* 1. BMI */}
              {activeId === 'bmi' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="calc-weight" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {lang === 'ar' ? 'الوزن (كغ)' : lang === 'fr' ? 'Poids (kg)' : 'Weight (kg)'}
                      </label>
                      <input
                        id="calc-weight"
                        type="number"
                        step="0.1"
                        value={weightStr}
                        onChange={(e) => setWeightStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="calc-height" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {lang === 'ar' ? 'الطول (سم)' : lang === 'fr' ? 'Taille (cm)' : 'Height (cm)'}
                      </label>
                      <input
                        id="calc-height"
                        type="number"
                        step="0.5"
                        value={heightStr}
                        onChange={(e) => setHeightStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="calc-age-bmi" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {lang === 'ar' ? (
                          <>
                            العمر (سنة · <bdi dir="ltr">≥18</bdi>)
                          </>
                        ) : lang === 'fr' ? (
                          'Âge (ans · ≥18)'
                        ) : (
                          'Age (years · ≥18)'
                        )}
                      </label>
                      <input
                        id="calc-age-bmi"
                        type="number"
                        step="1"
                        value={ageStr}
                        onChange={(e) => setAgeStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  {isBlank(weightStr, heightStr, ageStr) ? (
                    renderHint(
                      tr(
                        'Enter your weight, height, and age to calculate your BMI.',
                        'Entrez votre poids, votre taille et votre âge pour calculer votre IMC.',
                        'أدخل وزنك وطولك وعمرك لحساب مؤشر كتلة الجسم.'
                      )
                    )
                  ) : !bmiRes.ok ? (
                    renderError(bmiRes.error)
                  ) : (
                    <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                      <p className="text-xs font-semibold text-[var(--mz-muted)]">
                        {lang === 'ar' ? 'النتيجة المقدرة' : lang === 'fr' ? 'Résultat estimé' : 'Estimated BMI'}
                      </p>
                      <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                        {bmiRes.data.bmi}{' '}
                        <span className="text-sm font-normal text-[var(--mz-muted)]">
                          {lang === 'ar' ? 'كغ/م²' : 'kg/m²'}
                        </span>
                      </p>
                      <p className="mt-2 text-sm font-medium text-[var(--mz-ink-strong)]">
                        {pickText(bmiRes.data.category, lang)}
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* 2. BMR */}
              {activeId === 'bmr' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label htmlFor="bmr-weight" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Weight (kg)', 'Poids (kg)', 'الوزن (كغ)')}
                      </label>
                      <input
                        id="bmr-weight"
                        type="number"
                        value={weightStr}
                        onChange={(e) => setWeightStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="bmr-height" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Height (cm)', 'Taille (cm)', 'الطول (سم)')}
                      </label>
                      <input
                        id="bmr-height"
                        type="number"
                        value={heightStr}
                        onChange={(e) => setHeightStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="bmr-age" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {lang === 'ar' ? 'العمر (سنة)' : lang === 'fr' ? 'Âge (ans)' : 'Age (years)'}
                      </label>
                      <input
                        id="bmr-age"
                        type="number"
                        value={ageStr}
                        onChange={(e) => setAgeStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="bmr-sex" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {lang === 'ar' ? 'الجنس' : lang === 'fr' ? 'Sexe' : 'Sex'}
                      </label>
                      <select
                        id="bmr-sex"
                        value={sex}
                        onChange={(e) => setSex(e.target.value as SexOption)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                      >
                        <option value="male">{lang === 'ar' ? 'ذكر' : lang === 'fr' ? 'Homme' : 'Male'}</option>
                        <option value="female">{lang === 'ar' ? 'أنثى' : lang === 'fr' ? 'Femme' : 'Female'}</option>
                      </select>
                    </div>
                  </div>
                  {isBlank(weightStr, heightStr, ageStr) ? (
                    renderHint(
                      tr(
                        'Enter your weight, height, and age to calculate your BMR.',
                        'Entrez votre poids, votre taille et votre âge pour calculer votre métabolisme de base.',
                        'أدخل وزنك وطولك وعمرك لحساب معدل الأيض الأساسي.'
                      )
                    )
                  ) : !bmrRes.ok ? (
                    renderError(bmrRes.error)
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                        <p className="text-xs font-semibold text-[var(--mz-muted)]">
                          {tr('Mifflin-St Jeor (Primary)', 'Mifflin-St Jeor (Principale)', 'Mifflin-St Jeor (الأساسية)')}
                        </p>
                        <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                          {bmrRes.data.mifflinKcal}{' '}
                          <span className="text-sm font-normal text-[var(--mz-muted)]">
                            {tr('kcal/day', 'kcal/j', 'سعرة/يوم')}
                          </span>
                        </p>
                      </div>
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                        <p className="text-xs font-semibold text-[var(--mz-muted)]">
                          {tr('Revised Harris-Benedict', 'Harris-Benedict révisée', 'Harris-Benedict المعدّلة')}
                        </p>
                        <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
                          {bmrRes.data.harrisBenedictKcal}{' '}
                          <span className="text-sm font-normal text-[var(--mz-muted)]">
                            {tr('kcal/day', 'kcal/j', 'سعرة/يوم')}
                          </span>
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* 3. TDEE */}
              {activeId === 'tdee' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label htmlFor="tdee-weight" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Weight (kg)', 'Poids (kg)', 'الوزن (كغ)')}</label>
                      <input id="tdee-weight" type="number" value={weightStr} onChange={(e) => setWeightStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="tdee-height" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Height (cm)', 'Taille (cm)', 'الطول (سم)')}</label>
                      <input id="tdee-height" type="number" value={heightStr} onChange={(e) => setHeightStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="tdee-age" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Age (years)', 'Âge (ans)', 'العمر (سنة)')}</label>
                      <input id="tdee-age" type="number" value={ageStr} onChange={(e) => setAgeStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="tdee-sex" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Sex', 'Sexe', 'الجنس')}</label>
                      <select id="tdee-sex" value={sex} onChange={(e) => setSex(e.target.value as SexOption)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm">
                        <option value="male">{tr('Male', 'Homme', 'ذكر')}</option>
                        <option value="female">{tr('Female', 'Femme', 'أنثى')}</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="tdee-activity" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Physical Activity Level', 'Niveau d’activité', 'مستوى النشاط البدني')}
                      </label>
                      <select id="tdee-activity" value={activity} onChange={(e) => setActivity(e.target.value as ActivityLevel)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm">
                        {(['sedentary', 'light', 'moderate', 'active', 'very_active'] as ActivityLevel[]).map((lvl) => (
                          <option key={lvl} value={lvl}>{getActivityLabel(lvl, lang)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {isBlank(weightStr, heightStr, ageStr) ? (
                    renderHint(
                      tr(
                        'Enter your weight, height, and age to calculate your daily energy expenditure.',
                        'Entrez votre poids, votre taille et votre âge pour calculer votre dépense énergétique.',
                        'أدخل وزنك وطولك وعمرك لحساب إجمالي الطاقة اليومية.'
                      )
                    )
                  ) : !tdeeRes.ok ? (
                    renderError(tdeeRes.error)
                  ) : (
                    <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                      <p className="text-xs font-semibold text-[var(--mz-muted)]">
                        <bdi dir="ltr">BMR ({tdeeRes.data.bmrKcal} kcal) × {tdeeRes.data.multiplier}</bdi>
                      </p>
                      <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                        {tdeeRes.data.tdeeKcal}{' '}
                        <span className="text-sm font-normal text-[var(--mz-muted)]">
                          {tr('kcal/day', 'kcal/j', 'سعرة/يوم')}
                        </span>
                      </p>
                      {onUseTdeeAsDiaryTarget && (
                        <button
                          type="button"
                          onClick={() => onUseTdeeAsDiaryTarget(Math.round(tdeeRes.data.tdeeKcal))}
                          className="no-print mt-4 inline-flex cursor-pointer items-center gap-2 rounded-md bg-[var(--mz-btn-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--mz-btn-primary-hover)]"
                        >
                          <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {tr(
                              'Use as my diary target',
                              'Utiliser comme objectif du journal',
                              'استخدام كهدف في مفكرة الوجبات'
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* 4. Calorie Requirements */}
              {activeId === 'calories' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="cal-tdee" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Estimated TDEE (kcal/day)', 'Dépense estimée TDEE (kcal/j)', 'إجمالي الطاقة اليومية TDEE (سعرة)')}
                      </label>
                      <input id="cal-tdee" type="number" value={tdeeOverrideStr} onChange={(e) => setTdeeOverrideStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="cal-sex" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Sex (floor: 1200 F / 1500 M)', 'Sexe (plancher 1200 F / 1500 H)', 'الجنس (الحد 1200 أ / 1500 ذ)')}
                      </label>
                      <select id="cal-sex" value={sex} onChange={(e) => setSex(e.target.value as SexOption)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm">
                        <option value="male">{tr('Male (min 1500 kcal)', 'Homme (min 1500 kcal)', 'ذكر (الحد 1500)')}</option>
                        <option value="female">{tr('Female (min 1200 kcal)', 'Femme (min 1200 kcal)', 'أنثى (الحد 1200)')}</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cal-goal" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Energy Goal', 'Objectif', 'الهدف الغذائي')}
                      </label>
                      <select id="cal-goal" value={goal} onChange={(e) => setGoal(e.target.value as CalorieGoal)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm">
                        <option value="loss_mild" disabled={flagPregnantOrLactating}>
                          {tr('Gradual Deficit (−300 kcal/day)', 'Déficit progressif (−300 kcal/j)', 'عجز خفيف (−300 سعرة/يوم)')}
                        </option>
                        <option value="loss_moderate" disabled={flagPregnantOrLactating}>
                          {tr('Moderate Deficit (−500 kcal/day)', 'Déficit modéré (−500 kcal/j)', 'عجز متوسط (−500 سعرة/يوم)')}
                        </option>
                        <option value="maintain">
                          {tr('Weight Maintenance (0)', 'Maintien du poids (0)', 'تثبيت الوزن (0)')}
                        </option>
                        <option value="gain_lean">
                          {tr('Gradual Surplus (+300 kcal/day)', 'Surplus progressif (+300 kcal/j)', 'زيادة تدريجية (+300 سعرة/يوم)')}
                        </option>
                      </select>
                    </div>
                  </div>
                  {flagPregnantOrLactating && (
                    <div
                      role={goal === 'loss_mild' || goal === 'loss_moderate' ? 'alert' : 'status'}
                      data-testid="pregnancy-deficit-note"
                      className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-xs font-medium text-[var(--mz-high-text)]"
                    >
                      {tr(
                        'Calorie-deficit and weight-loss targets are disabled when Pregnancy / Lactation is flagged. Please discuss your energy needs with your clinician.',
                        'Les objectifs de déficit calorique et de perte de poids sont désactivés lorsque Grossesse / Allaitement est coché. Discutez de vos besoins énergétiques avec votre clinicien.',
                        'تم تعطيل أهداف عجز السعرات وخسارة الوزن عند تحديد الحمل / الرضاعة. يُرجى مناقشة احتياجاتك من الطاقة مع طبيبك.'
                      )}
                    </div>
                  )}
                  {flagPregnantOrLactating && (goal === 'loss_mild' || goal === 'loss_moderate') ? (
                    <div
                      role="status"
                      data-testid="pregnancy-deficit-blocked-note"
                      className="rounded-lg border border-dashed border-[var(--mz-border-strong)] bg-[var(--mz-surface-subtle)] p-4 text-sm text-[var(--mz-muted)]"
                    >
                      {tr(
                        'Select Weight Maintenance or Gradual Surplus, or uncheck Pregnancy / Lactation if it does not apply.',
                        'Sélectionnez Maintien du poids ou Surplus progressif, ou décochez Grossesse / Allaitement si cela ne s’applique pas.',
                        'اختر تثبيت الوزن أو الزيادة التدريجية، أو أزل تحديد الحمل / الرضاعة إذا لم يكن منطبقاً.'
                      )}
                    </div>
                  ) : isBlank(tdeeOverrideStr) ? (
                    renderHint(
                      tr(
                        'Enter your estimated TDEE (kcal/day) to see your calorie target.',
                        'Entrez votre dépense énergétique (TDEE) pour voir votre objectif calorique.',
                        'أدخل إجمالي الطاقة اليومية (TDEE) لعرض هدف السعرات.'
                      )
                    )
                  ) : !calRes.ok ? (
                    renderError(calRes.error)
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                        <p className="text-xs font-semibold text-[var(--mz-muted)]">
                          {tr('Delta:', 'Écart :', 'الفرق:')}{' '}
                          <bdi dir="ltr">{calRes.data.deltaKcal >= 0 ? `+${calRes.data.deltaKcal}` : calRes.data.deltaKcal}</bdi>{' '}
                          {tr('kcal/day', 'kcal/j', 'سعرة/يوم')} ·{' '}
                          {tr(`Minimum floor: ${calRes.data.minSafeKcal} kcal`, `Plancher : ${calRes.data.minSafeKcal} kcal`, `الحد الأدنى الآمن: ${calRes.data.minSafeKcal} سعرة`)}
                        </p>
                        <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                          {calRes.data.targetKcal}{' '}
                          <span className="text-sm font-normal text-[var(--mz-muted)]">
                            {tr('kcal/day', 'kcal/j', 'سعرة/يوم')}
                          </span>
                        </p>
                      </div>
                      {calRes.data.floorNotice && (
                        <div role="status" className="rounded-lg border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-3.5 text-xs font-medium text-[var(--mz-mod-text)]">
                          {pickText(calRes.data.floorNotice, lang)}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* 5. Protein */}
              {activeId === 'protein' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prot-weight" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Weight (kg)', 'Poids (kg)', 'الوزن (كغ)')}</label>
                      <input id="prot-weight" type="number" step="0.1" value={weightStr} onChange={(e) => setWeightStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="prot-factor" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Target Factor (g/kg body weight)', 'Facteur cible (g/kg)', 'معامل البروتين (غ/كغ)')}
                      </label>
                      <input
                        id="prot-factor"
                        type="number"
                        step="0.1"
                        max={flagCkd ? '1.0' : undefined}
                        aria-describedby={flagCkd ? 'ckd-protein-limit-note' : undefined}
                        value={proteinFactorStr}
                        onChange={(e) => setProteinFactorStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  {flagCkd && (
                    <div
                      id="ckd-protein-limit-note"
                      role={parseInput(proteinFactorStr) > 1.0 ? 'alert' : 'status'}
                      data-testid="ckd-protein-limit-note"
                      className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-xs font-medium text-[var(--mz-high-text)]"
                    >
                      {lang === 'ar' ? (
                        <>
                          تم تعطيل أهداف البروتين المرتفعة (أعلى من{' '}
                          <span dir="ltr" className="inline-block">1.0 g/kg</span>) عند تحديد مرض
                          الكلى المزمن. يُرجى مناقشة هدف البروتين المناسب مع طبيب الكلى أو مقدم
                          الرعاية.
                        </>
                      ) : lang === 'fr' ? (
                        'Les objectifs protéiques élevés (> 1,0 g/kg) sont désactivés lorsque la Maladie Rénale Chronique (MRC) est cochée. Discutez de votre cible protéique avec votre néphrologue ou clinicien.'
                      ) : (
                        'High-protein targets (> 1.0 g/kg) are disabled when Chronic Kidney Disease (CKD) is flagged. Please discuss your protein target with your clinician or nephrologist.'
                      )}
                    </div>
                  )}
                  {flagCkd && parseInput(proteinFactorStr) > 1.0 ? (
                    <div
                      role="status"
                      data-testid="ckd-high-protein-blocked-note"
                      className="rounded-lg border border-dashed border-[var(--mz-border-strong)] bg-[var(--mz-surface-subtle)] p-4 text-sm text-[var(--mz-muted)]"
                    >
                      {lang === 'ar' ? (
                        <>
                          أدخل قيمة{' '}
                          <span dir="ltr" className="inline-block">≤ 1.0 g/kg</span> أو أزل تحديد
                          مرض الكلى المزمن لعرض النتيجة.
                        </>
                      ) : lang === 'fr' ? (
                        'Saisissez une valeur ≤ 1,0 g/kg ou décochez la MRC pour afficher le résultat.'
                      ) : (
                        'Enter a value ≤ 1.0 g/kg or uncheck CKD to view a result.'
                      )}
                    </div>
                  ) : isBlank(weightStr, proteinFactorStr) ? (
                    renderHint(
                      tr(
                        'Enter your weight and target factor (g/kg) to calculate your protein needs.',
                        'Entrez votre poids et votre facteur cible (g/kg) pour calculer vos besoins en protéines.',
                        'أدخل وزنك ومعامل البروتين (غ/كغ) لحساب احتياجك اليومي من البروتين.'
                      )
                    )
                  ) : !protRes.ok ? (
                    renderError(protRes.error)
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                        <p className="font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                          {protRes.data.gramsPerDay}{' '}
                          <span className="text-sm font-normal text-[var(--mz-muted)]">
                            {tr('g/day', 'g/j', 'غ/يوم')} (<bdi dir="ltr">{protRes.data.kcalFromProtein} {tr('kcal', 'kcal', 'سعرة')}</bdi>)
                          </span>
                        </p>
                      </div>
                      {protRes.data.highIntakeWarning && (
                        <div role="alert" className="rounded-lg border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-3.5 text-xs font-medium text-[var(--mz-mod-text)]">
                          {pickText(protRes.data.highIntakeWarning, lang)}
                        </div>
                      )}
                      {protRes.data.ckdNotice && (
                        <div role="alert" className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-xs font-medium text-[var(--mz-high-text)]">
                          {pickText(protRes.data.ckdNotice, lang)}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* 6. Carbs */}
              {activeId === 'carbs' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="carb-kcal" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Daily Energy Target (kcal)', 'Objectif énergétique (kcal)', 'هدف السعرات اليومي (سعرة)')}</label>
                      <input id="carb-kcal" type="number" value={targetKcalStr} onChange={(e) => setTargetKcalStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="carb-pct" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Carbohydrate Share (% of energy)', 'Part glucidique (% énergie)', 'نسبة الكربوهيدرات (%)')}</label>
                      <input id="carb-pct" type="number" step="1" value={carbPctStr} onChange={(e) => setCarbPctStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                  </div>
                  {isBlank(targetKcalStr, carbPctStr) ? (
                    renderHint(
                      tr(
                        'Enter your daily calorie target and carbohydrate share (%) to see the result.',
                        'Entrez votre objectif calorique et la part des glucides (%) pour voir le résultat.',
                        'أدخل هدف السعرات اليومي ونسبة الكربوهيدرات (%) لعرض النتيجة.'
                      )
                    )
                  ) : !carbRes.ok ? (
                    renderError(carbRes.error)
                  ) : (
                    <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                      <p className="font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                        {carbRes.data.gramsPerDay}{' '}
                        <span className="text-sm font-normal text-[var(--mz-muted)]">
                          {tr('g/day', 'g/j', 'غ/يوم')} (<bdi dir="ltr">{carbRes.data.kcalFromCarbs} {tr('kcal', 'kcal', 'سعرة')}</bdi>)
                        </span>
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* 7. Fat */}
              {activeId === 'fat' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="fat-kcal" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Daily Energy Target (kcal)', 'Objectif énergétique (kcal)', 'هدف السعرات اليومي (سعرة)')}</label>
                      <input id="fat-kcal" type="number" value={targetKcalStr} onChange={(e) => setTargetKcalStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="fat-pct" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Fat Share (% of energy)', 'Part lipidique (% énergie)', 'نسبة الدهون (%)')}</label>
                      <input id="fat-pct" type="number" step="1" value={fatPctStr} onChange={(e) => setFatPctStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                  </div>
                  {isBlank(targetKcalStr, fatPctStr) ? (
                    renderHint(
                      tr(
                        'Enter your daily calorie target and fat share (%) to see the result.',
                        'Entrez votre objectif calorique et la part des lipides (%) pour voir le résultat.',
                        'أدخل هدف السعرات اليومي ونسبة الدهون (%) لعرض النتيجة.'
                      )
                    )
                  ) : !fatRes.ok ? (
                    renderError(fatRes.error)
                  ) : (
                    <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                      <p className="font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                        {fatRes.data.gramsPerDay}{' '}
                        <span className="text-sm font-normal text-[var(--mz-muted)]">
                          {tr('g/day', 'g/j', 'غ/يوم')} (<bdi dir="ltr">{fatRes.data.kcalFromFat} {tr('kcal', 'kcal', 'سعرة')}</bdi>)
                        </span>
                      </p>
                      <p className="mt-2 font-mono text-xs text-[var(--mz-muted)]">
                        {tr('WHO Saturated Fat Upper Cap (<10% E):', 'Plafond OMS graisses saturées (<10 % E) :', 'سقف الدهون المشبعة (منظمة الصحة العالمية أقل من \u206610%\u2069):')}{' '}
                        <bdi dir="ltr">&lt; {fatRes.data.maxSatFatGrams} {tr('g/day', 'g/j', 'غ/يوم')}</bdi>
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* 8. Macro Distribution */}
              {activeId === 'macros' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                    <div>
                      <label htmlFor="macro-kcal" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Calories (kcal)', 'Calories (kcal)', 'السعرات (سعرة)')}</label>
                      <input id="macro-kcal" type="number" value={targetKcalStr} onChange={(e) => setTargetKcalStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="macro-prot" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Protein (%)', 'Protéines (%)', 'البروتين (%)')}</label>
                      <input id="macro-prot" type="number" value={macroProtPctStr} onChange={(e) => setMacroProtPctStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="macro-carb" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Carbs (%)', 'Glucides (%)', 'الكربوهيدرات (%)')}</label>
                      <input id="macro-carb" type="number" value={macroCarbPctStr} onChange={(e) => setMacroCarbPctStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="macro-fat" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Fat (%)', 'Lipides (%)', 'الدهون (%)')}</label>
                      <input id="macro-fat" type="number" value={macroFatPctStr} onChange={(e) => setMacroFatPctStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMacroProtPctStr('20');
                        setMacroCarbPctStr('50');
                        setMacroFatPctStr('30');
                      }}
                      className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink)] hover:bg-[var(--mz-surface-hover)]"
                    >
                      {tr('Balanced (20 / 50 / 30)', 'Équilibré (20 / 50 / 30)', 'متوازن (20 / 50 / 30)')}
                    </button>
                    <button
                      type="button"
                      disabled={flagCkd}
                      data-testid="macro-preset-high-protein"
                      onClick={() => {
                        setMacroProtPctStr('25');
                        setMacroCarbPctStr('40');
                        setMacroFatPctStr('35');
                      }}
                      className={`rounded border px-3 py-1.5 text-xs font-semibold ${
                        flagCkd
                          ? 'cursor-not-allowed border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-subtle)] opacity-60'
                          : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)] hover:bg-[var(--mz-surface-hover)]'
                      }`}
                    >
                      {tr('Mediterranean-Olive (25 / 40 / 35)', 'Méditerranéen-Olive (25 / 40 / 35)', 'متوسطي بزيت الزيتون (25 / 40 / 35)')}
                    </button>
                  </div>
                  {flagCkd && (
                    <p
                      role="status"
                      data-testid="ckd-macro-note"
                      className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
                    >
                      {lang === 'ar' ? (
                        <>
                          تم تعطيل القالب المرتفع البروتين (<span dir="ltr" className="inline-block">25%</span>)
                          عند تحديد مرض الكلى المزمن. يُرجى مناقشة توزيع المغذيات مع طبيبك.
                        </>
                      ) : lang === 'fr' ? (
                        'Le préréglage riche en protéines (25 %) est désactivé lorsque la MRC est cochée. Discutez de votre répartition avec votre clinicien.'
                      ) : (
                        'The higher-protein preset (25%) is disabled when CKD is flagged. Please discuss your macro targets with your clinician.'
                      )}
                    </p>
                  )}
                  {isBlank(targetKcalStr, macroProtPctStr, macroCarbPctStr, macroFatPctStr) ? (
                    renderHint(
                      tr(
                        'Enter your calorie target and all three percentages (protein, carbs, fat) to see the breakdown.',
                        'Entrez votre objectif calorique et les trois pourcentages (protéines, glucides, lipides) pour voir la répartition.',
                        'أدخل هدف السعرات والنسب الثلاث (البروتين، الكربوهيدرات، الدهون) لعرض التوزيع.'
                      )
                    )
                  ) : !macroRes.ok ? (
                    renderError(macroRes.error)
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                        <p className="text-xs font-semibold text-[var(--mz-muted)]">{tr('Protein', 'Protéines', 'البروتين')}</p>
                        <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-primary)]">{macroRes.data.proteinG} g</p>
                        <p className="font-mono text-xs text-[var(--mz-subtle)]">{macroRes.data.proteinKcal} kcal</p>
                      </div>
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                        <p className="text-xs font-semibold text-[var(--mz-muted)]">{tr('Carbohydrates', 'Glucides', 'الكربوهيدرات')}</p>
                        <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">{macroRes.data.carbG} g</p>
                        <p className="font-mono text-xs text-[var(--mz-subtle)]">{macroRes.data.carbKcal} kcal</p>
                      </div>
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                        <p className="text-xs font-semibold text-[var(--mz-muted)]">{tr('Fat', 'Lipides', 'الدهون')}</p>
                        <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">{macroRes.data.fatG} g</p>
                        <p className="font-mono text-xs text-[var(--mz-subtle)]">{macroRes.data.fatKcal} kcal</p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* 9. Water */}
              {activeId === 'water' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="water-weight" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Weight (kg)', 'Poids (kg)', 'الوزن (كغ)')}</label>
                      <input id="water-weight" type="number" step="0.1" value={weightStr} onChange={(e) => setWeightStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="water-ex" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Daily Exercise (minutes)', 'Exercice quotidien (min)', 'النشاط اليومي (دقائق)')}</label>
                      <input id="water-ex" type="number" step="5" value={exerciseMinStr} onChange={(e) => setExerciseMinStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums" />
                    </div>
                  </div>
                  {isBlank(weightStr, exerciseMinStr) ? (
                    renderHint(
                      tr(
                        'Enter your weight and daily exercise minutes to estimate your water needs.',
                        'Entrez votre poids et vos minutes d’exercice pour estimer vos besoins en eau.',
                        'أدخل وزنك ودقائق النشاط اليومي لتقدير احتياجك للماء.'
                      )
                    )
                  ) : !waterRes.ok ? (
                    renderError(waterRes.error)
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                        <p className="font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                          {waterRes.data.totalLiters}{' '}
                          <span className="text-sm font-normal text-[var(--mz-muted)]">
                            {tr('L/day', 'L/j', 'لتر/يوم')} (<bdi dir="ltr">{waterRes.data.totalMl} mL</bdi>)
                          </span>
                        </p>
                        <p className="mt-1 font-mono text-xs text-[var(--mz-muted)]">
                          {tr('Baseline:', 'Base :', 'الأساس:')} {waterRes.data.baseMl} mL + {tr('Activity:', 'Activité :', 'النشاط:')} {waterRes.data.activityMl} mL
                        </p>
                      </div>
                      <p className="text-xs text-[var(--mz-muted)]">{pickText(waterRes.data.heuristicNote, lang)}</p>
                    </div>
                  )}
                </>
              )}

              {/* 10. Percentage Weight Loss */}
              {activeId === 'weight_loss' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="wl-init" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Initial Weight (kg)', 'Poids initial (kg)', 'الوزن الأولي (كغ)')}</label>
                      <input id="wl-init" type="number" step="0.1" disabled={flagPregnantOrLactating} value={initWeightStr} onChange={(e) => setInitWeightStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-60" />
                    </div>
                    <div>
                      <label htmlFor="wl-curr" className="block text-xs font-semibold text-[var(--mz-muted)]">{tr('Current Weight (kg)', 'Poids actuel (kg)', 'الوزن الحالي (كغ)')}</label>
                      <input id="wl-curr" type="number" step="0.1" disabled={flagPregnantOrLactating} value={currWeightStr} onChange={(e) => setCurrWeightStr(e.target.value)} className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-60" />
                    </div>
                  </div>
                  {flagPregnantOrLactating ? (
                    <div
                      role="alert"
                      data-testid="pregnancy-wl-disabled-note"
                      className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-4 text-sm font-medium text-[var(--mz-high-text)]"
                    >
                      {tr(
                        'Weight-loss tracking is disabled when Pregnancy / Lactation is flagged. Please discuss weight changes with your clinician.',
                        'Le suivi de perte de poids est désactivé lorsque Grossesse / Allaitement est coché. Discutez de votre évolution pondérale avec votre clinicien.',
                        'تم تعطيل حاسبة فقدان الوزن عند تحديد الحمل / الرضاعة. يُرجى مناقشة تغيرات الوزن مع طبيبك.'
                      )}
                    </div>
                  ) : isBlank(initWeightStr, currWeightStr) ? (
                    renderHint(
                      tr(
                        'Enter your initial and current weight to calculate the percentage change.',
                        'Entrez votre poids initial et votre poids actuel pour calculer le pourcentage de variation.',
                        'أدخل وزنك الأولي والحالي لحساب نسبة التغيير.'
                      )
                    )
                  ) : !wlRes.ok ? (
                    renderError(wlRes.error)
                  ) : (
                    <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                      <p className="font-mono text-3xl font-bold tabular-nums text-[var(--mz-primary)]">
                        {wlRes.data.percentChange}%{' '}
                        <span className="text-sm font-normal text-[var(--mz-muted)]">({wlRes.data.changeKg} kg)</span>
                      </p>
                      <p className="mt-2 text-sm text-[var(--mz-ink-strong)]">{pickText(wlRes.data.clinicalContext, lang)}</p>
                    </div>
                  )}
                </>
              )}

              {/* 11. Recipe Nutritional Composition */}
              {activeId === 'recipe_comp' && (
                <div className="space-y-4 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-5">
                  <p className="text-sm leading-relaxed text-[var(--mz-ink)]">
                    {lang === 'ar'
                      ? 'لحساب القيمة الغذائية الكاملة لأي وصفة مع اختيار المكونات النيئة أو المطبوخة وطريقة الطهي وعدد الحصص وتصدير التقارير، استخدم مُنشئ الوصفات التفاعلي.'
                      : lang === 'fr'
                      ? 'Pour calculer la composition complète d’une recette avec ingrédients crus/cuits, méthode de cuisson, portions et export PDF/CSV, ouvrez le Créateur de Recettes.'
                      : 'Build custom multi-ingredient recipes with raw/cooked states, cooking methods, serving adjustments, per-100g & per-serving breakdowns, and CSV/Print reports inside the Interactive Recipe Builder.'}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenFullRecipeBuilder}
                    className="rounded-md bg-[var(--mz-btn-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
                  >
                    {lang === 'ar' ? 'فتح مُنشئ الوصفات التفاعلي' : lang === 'fr' ? 'Ouvrir le Créateur de Recettes' : 'Launch Interactive Recipe Builder'}
                  </button>
                </div>
              )}

              {/* 12. Food Portion Calculator */}
              {activeId === 'portion' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="portion-item" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Select Dish or Food Item', 'Sélectionner un plat ou aliment', 'اختر الطبق أو الغذاء (نيء / مطبوخ)')}
                      </label>
                      <select
                        id="portion-item"
                        value={selectedPortionKey}
                        onChange={(e) => {
                          setSelectedPortionKey(e.target.value);
                          const found = portionItems.find((p) => p.key === e.target.value);
                          if (found) setPortionGramsStr(String(found.defaultG));
                        }}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                      >
                        {portionItems.map((item) => (
                          <option key={item.key} value={item.key}>{item.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="portion-grams" className="block text-xs font-semibold text-[var(--mz-muted)]">
                        {tr('Portion Weight (g)', 'Poids de la portion (g)', 'وزن الحصة (غ)')}
                      </label>
                      <input
                        id="portion-grams"
                        type="number"
                        step="1"
                        value={portionGramsStr}
                        onChange={(e) => setPortionGramsStr(e.target.value)}
                        className="mt-1.5 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[var(--mz-subtle)]">
                      {tr('Household measures:', 'Mesures locales :', 'المقاييس المنزلية:')}
                    </span>
                    {Object.values(ALGERIAN_HOUSEHOLD_UNITS).map((unit) => (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => setPortionGramsStr(String(unit.grams))}
                        className="cursor-pointer rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2 py-1 text-[11px] font-medium text-[var(--mz-ink)] hover:border-[var(--mz-primary)] hover:text-[var(--mz-primary)]"
                      >
                        {unit.label[lang]}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--mz-muted)]">{activePortionItem.note}</p>
                  {activePortionItem.dataOrigin === 'research_needed' && (
                    <div
                      role="status"
                      className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
                    >
                      {UI_TEXT[lang].researchInProgress} — {UI_TEXT[lang].researchExcludedWarning}
                    </div>
                  )}
                  {isBlank(portionGramsStr) ? (
                    renderHint(
                      tr(
                        'Enter a portion weight (g) or pick a household measure above to see nutrients.',
                        'Entrez un poids de portion (g) ou choisissez une mesure locale ci-dessus pour voir les valeurs.',
                        'أدخل وزن الحصة (غ) أو اختر مقياساً منزلياً أعلاه لعرض العناصر الغذائية.'
                      )
                    )
                  ) : !portionRes.ok ? (
                    renderError(portionRes.error)
                  ) : (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 font-mono tabular-nums sm:grid-cols-4">
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Energy', 'Énergie', 'الطاقة')}</span>
                        <span className="text-lg font-bold text-[var(--mz-primary)]">
                          {formatNutrientValue(portionRes.data.energyKcal, 0, lang, 'kcal')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Protein', 'Protéines', 'البروتين')}</span>
                        <span className="text-lg font-bold">
                          {formatNutrientValue(portionRes.data.proteinG, 1, lang, 'g')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Carbs', 'Glucides', 'الكربوهيدرات')}</span>
                        <span className="text-lg font-bold">
                          {formatNutrientValue(portionRes.data.carbsG, 1, lang, 'g')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Fiber', 'Fibres', 'الألياف')}</span>
                        <span className="text-lg font-bold">
                          {formatNutrientValue(portionRes.data.fiberG, 1, lang, 'g')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Total Fat', 'Lipides', 'الدهون')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.totalFatG, 1, lang, 'g')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Sat. Fat', 'Saturés', 'المشبعة')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.saturatedFatG, 1, lang, 'g')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Sodium', 'Sodium', 'الصوديوم')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.sodiumMg, 0, lang, 'mg')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Potassium', 'Potassium', 'البوتاسيوم')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.potassiumMg, 0, lang, 'mg')}
                        </span>
                        {(() => {
                          const t = getMineralTrust(activePortionItem).potassiumMg;
                          return t === 'estimated' || t === 'calculated' ? (
                            <span className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2">
                              {getMineralTrustTag(t, lang)}
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Phosphorus', 'Phosphore', 'الفوسفور')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.phosphorusMg, 0, lang, 'mg')}
                        </span>
                        {(() => {
                          const t = getMineralTrust(activePortionItem).phosphorusMg;
                          return t === 'estimated' || t === 'calculated' ? (
                            <span className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2">
                              {getMineralTrustTag(t, lang)}
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Calcium', 'Calcium', 'الكالسيوم')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.calciumMg, 0, lang, 'mg')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Iron', 'Fer', 'الحديد')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.ironMg, 2, lang, 'mg')}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">{tr('Sugar', 'Sucres', 'السكريات')}</span>
                        <span className="text-sm font-semibold">
                          {formatNutrientValue(portionRes.data.sugarG, 1, lang, 'g')}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Explicit Assumptions & Limitations Footer on EVERY calculator */}
              <div className="grid grid-cols-1 gap-4 border-t border-[var(--mz-border)] pt-4 text-xs leading-relaxed text-[var(--mz-muted)] sm:grid-cols-2">
                <div>
                  <h3 className="font-semibold text-[var(--mz-ink-strong)]">
                    {lang === 'ar' ? 'الافتراضات العلمية' : lang === 'fr' ? 'Hypothèses' : 'Methodological Assumptions'}
                  </h3>
                  <p className="mt-1">{pickText(meta.assumptions, lang)}</p>
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--mz-ink-strong)]">
                    {lang === 'ar' ? 'الحدود والقيود' : lang === 'fr' ? 'Limites cliniques' : 'Clinical Limitations'}
                  </h3>
                  <p className="mt-1">{pickText(meta.limitations, lang)}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
