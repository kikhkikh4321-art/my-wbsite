import type {
  CookingMethod,
  FoodItem,
  FoodState,
  Language,
  LocalizedText,
  NullableNutrientProfile,
  NutrientKey,
  NutrientProfile,
  RecipeIngredientEntry,
} from '../types/nutrition.ts';

export const EMPTY_NUTRIENT_PROFILE: NutrientProfile = {
  energyKcal: 0,
  proteinG: 0,
  carbsG: 0,
  fiberG: 0,
  sugarG: 0,
  totalFatG: 0,
  saturatedFatG: 0,
  sodiumMg: 0,
  potassiumMg: 0,
  phosphorusMg: 0,
  calciumMg: 0,
  ironMg: 0,
  vitaminCMg: 0,
};

export const NULL_NUTRIENT_PROFILE: NullableNutrientProfile = {
  energyKcal: null,
  proteinG: null,
  carbsG: null,
  fiberG: null,
  sugarG: null,
  totalFatG: null,
  saturatedFatG: null,
  sodiumMg: null,
  potassiumMg: null,
  phosphorusMg: null,
  calciumMg: null,
  ironMg: null,
  vitaminCMg: null,
};

export const COOKING_METHOD_INFO: Record<
  CookingMethod,
  {
    label: LocalizedText;
    yieldMultiplier: number;
    vitaminCRetention: number;
    fatNote: LocalizedText;
  }
> = {
  steaming: {
    label: { en: 'Steaming (Couscoussier)', fr: 'Cuisson Vapeur (Couscoussier)', ar: 'طهي بالبخار (كسكاس)' },
    yieldMultiplier: 1.02,
    vitaminCRetention: 0.85,
    fatNote: {
      en: 'Preserves minerals and avoids added frying lipids; minimal vitamin C loss (~15%).',
      fr: 'Préserve les minéraux sans graisse de friture ; perte modérée de vitamine C (~15 %).',
      ar: 'يحفظ المعادن دون دهون قلي مضافة، مع فقدان محدود لفيتامين C (~15%).',
    },
  },
  simmering: {
    label: { en: 'Simmering / Tajine Stew', fr: 'Mijotage / Tajine', ar: 'طهي هادئ / طاجين' },
    yieldMultiplier: 0.95,
    vitaminCRetention: 0.6,
    fatNote: {
      en: 'Broth retains leached water-soluble minerals; heat-sensitive vitamin C drops ~40%.',
      fr: 'Le bouillon retient les minéraux dissous ; la vitamine C diminue d’environ 40 %.',
      ar: 'يحتفظ المرق بالمعادن الذائبة، بينما ينخفض فيتامين C بنحو 40%.',
    },
  },
  grilling: {
    label: { en: 'Grilling / Broiling', fr: 'Grillade / Rôtissage', ar: 'شواء' },
    yieldMultiplier: 0.82,
    vitaminCRetention: 0.75,
    fatNote: {
      en: 'Moisture evaporation (~18% weight loss) concentrates energy and minerals per 100 g.',
      fr: 'L’évaporation d’eau (~18 % de perte de poids) concentre énergie et minéraux aux 100 g.',
      ar: 'تبخر الماء (~18% نقص في الوزن) يركّز السعرات والمعادن لكل 100 غ.',
    },
  },
  baking: {
    label: { en: 'Oven Baking', fr: 'Cuisson au Four', ar: 'خبز في الفرن' },
    yieldMultiplier: 0.88,
    vitaminCRetention: 0.7,
    fatNote: {
      en: 'Dry oven heat reduces moisture ~12% while avoiding deep-frying oil uptake.',
      fr: 'La chaleur sèche réduit l’eau de ~12 % sans absorption d’huile de friture.',
      ar: 'الحرارة الجافة تقلل الرطوبة ~12% مع تجنب امتصاص زيت القلي.',
    },
  },
  pan_frying: {
    label: { en: 'Pan-Frying (Shallow Oil)', fr: 'Cuisson Poêle / Friture Légère', ar: 'قلي سطحي في المقلاة' },
    yieldMultiplier: 0.86,
    vitaminCRetention: 0.65,
    fatNote: {
      en: 'Remember to enter any absorbed cooking oil explicitly as an ingredient in the recipe list.',
      fr: 'Pensez à ajouter explicitement l’huile absorbée dans la liste des ingrédients.',
      ar: 'تذكر إضافة كمية الزيت الممتصة صراحةً ضمن مكونات الوصفة.',
    },
  },
  raw: {
    label: { en: 'No-Cook / Cold Assembly', fr: 'Sans Cuisson / Assemblage à Froid', ar: 'دون طهي / تحضير بارد' },
    yieldMultiplier: 1.0,
    vitaminCRetention: 1.0,
    fatNote: {
      en: '100% weight and heat-sensitive micronutrient retention.',
      fr: 'Conservation intégrale du poids et des micronutriments sensibles à la chaleur.',
      ar: 'احتفاظ كامل بالوزن والفيتامينات الحساسة للحرارة.',
    },
  },
};

/**
 * Known cooked-grams-per-1-raw-gram yield factors for documented raw/cooked pairs,
 * preserving approximate energy and macronutrient equivalence when switching state.
 */
export const RAW_COOKED_YIELD_FACTORS: Record<string, number> = {
  'semolina-durum-raw::couscous-semolina-cooked': 3.214,
  'chickpeas-raw::chickpeas-cooked': 2.305,
  'lentils-raw::lentils-cooked': 3.034,
  'zucchini-raw::zucchini-cooked': 1.133,
  'chicken-breast-raw::chicken-breast-cooked': 0.727,
  'sardines-raw::sardines-grilled-cooked': 0.793,
  'egg-whole-raw::egg-boiled-cooked': 0.923,
  'broad-beans-dry-raw::broad-beans-boiled-cooked': 3.1,
  'white-beans-dry-raw::white-beans-boiled-cooked': 2.396,
  'carrot-raw::carrot-boiled-cooked': 1.171,
};

export function getRawCookedYieldFactor(
  fromFood: Pick<FoodItem, 'id' | 'state' | 'dataOrigin'>,
  toFood: Pick<FoodItem, 'id' | 'state' | 'dataOrigin'>
): number | null {
  if (fromFood.state === toFood.state) return null;
  if (fromFood.dataOrigin === 'research_needed' || toFood.dataOrigin === 'research_needed') {
    return null;
  }
  const rawId = fromFood.state === 'raw' ? fromFood.id : toFood.id;
  const cookedId = fromFood.state === 'cooked' ? fromFood.id : toFood.id;
  const factor = RAW_COOKED_YIELD_FACTORS[`${rawId}::${cookedId}`];
  return typeof factor === 'number' && Number.isFinite(factor) && factor > 0 ? factor : null;
}

export type StateSwitchConversionResult =
  | {
      converted: true;
      grams: number;
      fromGrams: number;
      toGrams: number;
      fromState: FoodState;
      toState: FoodState;
      yieldFactor: number;
    }
  | {
      converted: false;
      grams: number;
      fromGrams: number;
      toGrams: number;
      fromState: FoodState;
      toState: FoodState;
      reason: 'no_yield_factor';
    };

export function convertIngredientWeightForStateSwitch(
  grams: number,
  fromFood: Pick<FoodItem, 'id' | 'state' | 'dataOrigin'>,
  toFood: Pick<FoodItem, 'id' | 'state' | 'dataOrigin'>
): StateSwitchConversionResult {
  const yieldFactor = getRawCookedYieldFactor(fromFood, toFood);
  if (yieldFactor === null || !Number.isFinite(grams) || grams <= 0) {
    return {
      converted: false,
      grams,
      fromGrams: grams,
      toGrams: grams,
      fromState: fromFood.state,
      toState: toFood.state,
      reason: 'no_yield_factor',
    };
  }
  const equivalent = fromFood.state === 'raw' ? grams * yieldFactor : grams / yieldFactor;
  const toGrams = Math.max(1, Math.round(equivalent));
  return {
    converted: true,
    grams: toGrams,
    fromGrams: grams,
    toGrams,
    fromState: fromFood.state,
    toState: toFood.state,
    yieldFactor,
  };
}

export function formatStateSwitchNote(
  result: StateSwitchConversionResult,
  lang: Language
): string {
  const stateLabel = (s: FoodState) =>
    s === 'raw'
      ? lang === 'ar'
        ? 'نيء'
        : lang === 'fr'
        ? 'cru'
        : 'raw'
      : lang === 'ar'
      ? 'مطبوخ'
      : lang === 'fr'
      ? 'cuit'
      : 'cooked';
  const unit = lang === 'ar' ? 'غ' : 'g';

  if (result.converted) {
    if (lang === 'ar') {
      return `تم التحويل: ${result.fromGrams} ${unit} ${stateLabel(result.fromState)} ≈ ${result.toGrams} ${unit} ${stateLabel(result.toState)}`;
    }
    if (lang === 'fr') {
      return `Converti : ${result.fromGrams} ${unit} ${stateLabel(result.fromState)} ≈ ${result.toGrams} ${unit} ${stateLabel(result.toState)}`;
    }
    return `Converted: ${result.fromGrams} ${unit} ${stateLabel(result.fromState)} ≈ ${result.toGrams} ${unit} ${stateLabel(result.toState)}`;
  }

  if (lang === 'ar') {
    return `لا يوجد معامل تغير وزن معروف لهذا الغذاء. أُبقي الوزن على ${result.grams} غ — ستتغير القيم الغذائية.`;
  }
  if (lang === 'fr') {
    return `Aucun facteur de rendement connu pour cet aliment. Poids conservé à ${result.grams} g — les valeurs nutritionnelles vont changer.`;
  }
  return `No yield factor is known for this food. Weight kept at ${result.grams} g — nutrition values will change.`;
}

export type RecipeCalculationOutput = {
  valid: boolean;
  totalRawWeightG: number;
  estimatedCookedWeightG: number;
  totals: NullableNutrientProfile;
  perServing: NullableNutrientProfile;
  per100gCooked: NullableNutrientProfile;
  incompleteNutrients: NutrientKey[];
  estimatedNutrients: NutrientKey[];
  excludedResearchItems: { foodId: string; name: LocalizedText; grams: number }[];
};

const ALL_NUTRIENT_KEYS: NutrientKey[] = [
  'energyKcal',
  'proteinG',
  'carbsG',
  'fiberG',
  'sugarG',
  'totalFatG',
  'saturatedFatG',
  'sodiumMg',
  'potassiumMg',
  'phosphorusMg',
  'calciumMg',
  'ironMg',
  'vitaminCMg',
];

export function calculateRecipeNutrition(
  ingredients: RecipeIngredientEntry[],
  foodLookup: Record<string, FoodItem>,
  servings: number,
  cookingMethod: CookingMethod
): RecipeCalculationOutput {
  if (ingredients.length === 0 || !Number.isFinite(servings) || servings < 1) {
    return {
      valid: false,
      totalRawWeightG: 0,
      estimatedCookedWeightG: 0,
      totals: { ...NULL_NUTRIENT_PROFILE },
      perServing: { ...NULL_NUTRIENT_PROFILE },
      per100gCooked: { ...NULL_NUTRIENT_PROFILE },
      incompleteNutrients: [],
      estimatedNutrients: [],
      excludedResearchItems: [],
    };
  }

  const methodMeta = COOKING_METHOD_INFO[cookingMethod];
  const totals: NutrientProfile = { ...EMPTY_NUTRIENT_PROFILE };
  const availableCount: Record<NutrientKey, number> = {
    energyKcal: 0,
    proteinG: 0,
    carbsG: 0,
    fiberG: 0,
    sugarG: 0,
    totalFatG: 0,
    saturatedFatG: 0,
    sodiumMg: 0,
    potassiumMg: 0,
    phosphorusMg: 0,
    calciumMg: 0,
    ironMg: 0,
    vitaminCMg: 0,
  };
  const missingSet = new Set<NutrientKey>();
  const estimatedSet = new Set<NutrientKey>();
  const excludedResearchItems: { foodId: string; name: LocalizedText; grams: number }[] = [];

  let totalRawWeightG = 0;
  let validEntries = 0;

  for (const entry of ingredients) {
    const food = foodLookup[entry.foodId];
    if (!food || !Number.isFinite(entry.grams) || entry.grams <= 0) continue;

    if (food.dataOrigin === 'research_needed') {
      excludedResearchItems.push({ foodId: food.id, name: food.name, grams: entry.grams });
      continue;
    }

    const isEstimatedOrigin =
      food.dataOrigin === 'estimated' ||
      food.dataOrigin === 'ingredient_calculated' ||
      (food.dataOrigin === 'reference_table' && food.specificationConfirmed === false);

    validEntries += 1;
    totalRawWeightG += entry.grams;
    const factor = entry.grams / 100;

    for (const key of ALL_NUTRIENT_KEYS) {
      const rawVal = food.per100g[key];
      if (rawVal === null || rawVal === undefined || !Number.isFinite(rawVal)) {
        missingSet.add(key);
        continue;
      }
      if (isEstimatedOrigin) {
        estimatedSet.add(key);
      }
      availableCount[key] += 1;
      const retention = key === 'vitaminCMg' ? methodMeta.vitaminCRetention : 1;
      totals[key] += rawVal * factor * retention;
    }
  }

  if (totalRawWeightG <= 0 || validEntries === 0) {
    return {
      valid: false,
      totalRawWeightG: 0,
      estimatedCookedWeightG: 0,
      totals: { ...NULL_NUTRIENT_PROFILE },
      perServing: { ...NULL_NUTRIENT_PROFILE },
      per100gCooked: { ...NULL_NUTRIENT_PROFILE },
      incompleteNutrients: [],
      estimatedNutrients: [],
      excludedResearchItems,
    };
  }

  const estimatedCookedWeightG = Math.max(1, Number((totalRawWeightG * methodMeta.yieldMultiplier).toFixed(1)));

  const roundProfile = (profile: NutrientProfile, divisor: number, multiplier = 1): NullableNutrientProfile => {
    const valOrNull = (key: NutrientKey, dec: number): number | null => {
      // If NO ingredients have documented data for this nutrient, keep null (unavailable, never 0)
      if (availableCount[key] === 0) return null;
      const v = (profile[key] / divisor) * multiplier;
      return dec === 0 ? Math.round(v) : Number(v.toFixed(dec));
    };

    return {
      energyKcal: valOrNull('energyKcal', 0),
      proteinG: valOrNull('proteinG', 1),
      carbsG: valOrNull('carbsG', 1),
      fiberG: valOrNull('fiberG', 1),
      sugarG: valOrNull('sugarG', 1),
      totalFatG: valOrNull('totalFatG', 1),
      saturatedFatG: valOrNull('saturatedFatG', 1),
      sodiumMg: valOrNull('sodiumMg', 0),
      potassiumMg: valOrNull('potassiumMg', 0),
      phosphorusMg: valOrNull('phosphorusMg', 0),
      calciumMg: valOrNull('calciumMg', 0),
      ironMg: valOrNull('ironMg', 2),
      vitaminCMg: valOrNull('vitaminCMg', 1),
    };
  };

  return {
    valid: true,
    totalRawWeightG: Number(totalRawWeightG.toFixed(1)),
    estimatedCookedWeightG,
    totals: roundProfile(totals, 1, 1),
    perServing: roundProfile(totals, servings, 1),
    per100gCooked: roundProfile(totals, estimatedCookedWeightG, 100),
    incompleteNutrients: Array.from(missingSet),
    estimatedNutrients: Array.from(estimatedSet),
    excludedResearchItems,
  };
}

export function buildRecipeCsvReport(
  title: string,
  servings: number,
  cookingMethod: CookingMethod,
  calc: RecipeCalculationOutput
): string {
  const fmt = (v: number | null) => (v === null ? 'Unavailable' : String(v));
  const rows = [
    ['Recipe Title', title],
    ['Servings', String(servings)],
    ['Cooking Method', cookingMethod],
    ['Input Weight (g)', String(calc.totalRawWeightG)],
    ['Estimated Final Weight (g)', String(calc.estimatedCookedWeightG)],
    [
      'Partial / Incomplete Nutrients Note',
      calc.incompleteNutrients.length > 0
        ? `Partial data for: ${calc.incompleteNutrients.join('; ')}`
        : 'All listed nutrients computed from available entries',
    ],
    [],
    ['Nutrient', 'Total Recipe', 'Per Serving', 'Per 100 g Final'],
    ['Energy (kcal)', fmt(calc.totals.energyKcal), fmt(calc.perServing.energyKcal), fmt(calc.per100gCooked.energyKcal)],
    ['Protein (g)', fmt(calc.totals.proteinG), fmt(calc.perServing.proteinG), fmt(calc.per100gCooked.proteinG)],
    ['Carbohydrates (g)', fmt(calc.totals.carbsG), fmt(calc.perServing.carbsG), fmt(calc.per100gCooked.carbsG)],
    ['Fiber (g)', fmt(calc.totals.fiberG), fmt(calc.perServing.fiberG), fmt(calc.per100gCooked.fiberG)],
    ['Sugar (g)', fmt(calc.totals.sugarG), fmt(calc.perServing.sugarG), fmt(calc.per100gCooked.sugarG)],
    ['Total Fat (g)', fmt(calc.totals.totalFatG), fmt(calc.perServing.totalFatG), fmt(calc.per100gCooked.totalFatG)],
    ['Saturated Fat (g)', fmt(calc.totals.saturatedFatG), fmt(calc.perServing.saturatedFatG), fmt(calc.per100gCooked.saturatedFatG)],
    ['Sodium (mg)', fmt(calc.totals.sodiumMg), fmt(calc.perServing.sodiumMg), fmt(calc.per100gCooked.sodiumMg)],
    ['Potassium (mg)', fmt(calc.totals.potassiumMg), fmt(calc.perServing.potassiumMg), fmt(calc.per100gCooked.potassiumMg)],
    ['Phosphorus (mg)', fmt(calc.totals.phosphorusMg), fmt(calc.perServing.phosphorusMg), fmt(calc.per100gCooked.phosphorusMg)],
    ['Calcium (mg)', fmt(calc.totals.calciumMg), fmt(calc.perServing.calciumMg), fmt(calc.per100gCooked.calciumMg)],
    ['Iron (mg)', fmt(calc.totals.ironMg), fmt(calc.perServing.ironMg), fmt(calc.per100gCooked.ironMg)],
    ['Vitamin C (mg)', fmt(calc.totals.vitaminCMg), fmt(calc.perServing.vitaminCMg), fmt(calc.per100gCooked.vitaminCMg)],
  ];
  return rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
}
