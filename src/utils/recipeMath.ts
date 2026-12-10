import {
  CookingMethod,
  FoodItem,
  LocalizedText,
  NutrientProfile,
  RecipeIngredientEntry,
} from '../types/nutrition';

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

export type RecipeCalculationOutput = {
  valid: boolean;
  totalRawWeightG: number;
  estimatedCookedWeightG: number;
  totals: NutrientProfile;
  perServing: NutrientProfile;
  per100gCooked: NutrientProfile;
};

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
      totals: { ...EMPTY_NUTRIENT_PROFILE },
      perServing: { ...EMPTY_NUTRIENT_PROFILE },
      per100gCooked: { ...EMPTY_NUTRIENT_PROFILE },
    };
  }

  const methodMeta = COOKING_METHOD_INFO[cookingMethod];
  const totals: NutrientProfile = { ...EMPTY_NUTRIENT_PROFILE };
  let totalRawWeightG = 0;

  for (const entry of ingredients) {
    const food = foodLookup[entry.foodId];
    if (!food || !Number.isFinite(entry.grams) || entry.grams <= 0) continue;

    totalRawWeightG += entry.grams;
    const factor = entry.grams / 100;
    totals.energyKcal += food.per100g.energyKcal * factor;
    totals.proteinG += food.per100g.proteinG * factor;
    totals.carbsG += food.per100g.carbsG * factor;
    totals.fiberG += food.per100g.fiberG * factor;
    totals.sugarG += food.per100g.sugarG * factor;
    totals.totalFatG += food.per100g.totalFatG * factor;
    totals.saturatedFatG += food.per100g.saturatedFatG * factor;
    totals.sodiumMg += food.per100g.sodiumMg * factor;
    totals.potassiumMg += food.per100g.potassiumMg * factor;
    totals.phosphorusMg += food.per100g.phosphorusMg * factor;
    totals.calciumMg += food.per100g.calciumMg * factor;
    totals.ironMg += food.per100g.ironMg * factor;
    totals.vitaminCMg += food.per100g.vitaminCMg * factor * methodMeta.vitaminCRetention;
  }

  if (totalRawWeightG <= 0) {
    return {
      valid: false,
      totalRawWeightG: 0,
      estimatedCookedWeightG: 0,
      totals: { ...EMPTY_NUTRIENT_PROFILE },
      perServing: { ...EMPTY_NUTRIENT_PROFILE },
      per100gCooked: { ...EMPTY_NUTRIENT_PROFILE },
    };
  }

  const estimatedCookedWeightG = Math.max(1, Number((totalRawWeightG * methodMeta.yieldMultiplier).toFixed(1)));

  const roundProfile = (profile: NutrientProfile, divisor: number, multiplier = 1): NutrientProfile => ({
    energyKcal: Math.round((profile.energyKcal / divisor) * multiplier),
    proteinG: Number(((profile.proteinG / divisor) * multiplier).toFixed(1)),
    carbsG: Number(((profile.carbsG / divisor) * multiplier).toFixed(1)),
    fiberG: Number(((profile.fiberG / divisor) * multiplier).toFixed(1)),
    sugarG: Number(((profile.sugarG / divisor) * multiplier).toFixed(1)),
    totalFatG: Number(((profile.totalFatG / divisor) * multiplier).toFixed(1)),
    saturatedFatG: Number(((profile.saturatedFatG / divisor) * multiplier).toFixed(1)),
    sodiumMg: Math.round((profile.sodiumMg / divisor) * multiplier),
    potassiumMg: Math.round((profile.potassiumMg / divisor) * multiplier),
    phosphorusMg: Math.round((profile.phosphorusMg / divisor) * multiplier),
    calciumMg: Math.round((profile.calciumMg / divisor) * multiplier),
    ironMg: Number(((profile.ironMg / divisor) * multiplier).toFixed(2)),
    vitaminCMg: Number(((profile.vitaminCMg / divisor) * multiplier).toFixed(1)),
  });

  return {
    valid: true,
    totalRawWeightG: Number(totalRawWeightG.toFixed(1)),
    estimatedCookedWeightG,
    totals: roundProfile(totals, 1, 1),
    perServing: roundProfile(totals, servings, 1),
    per100gCooked: roundProfile(totals, estimatedCookedWeightG, 100),
  };
}

export function buildRecipeCsvReport(
  title: string,
  servings: number,
  cookingMethod: CookingMethod,
  calc: RecipeCalculationOutput
): string {
  const rows = [
    ['Recipe Title', title],
    ['Servings', String(servings)],
    ['Cooking Method', cookingMethod],
    ['Input Weight (g)', String(calc.totalRawWeightG)],
    ['Estimated Final Weight (g)', String(calc.estimatedCookedWeightG)],
    [],
    ['Nutrient', 'Total Recipe', 'Per Serving', 'Per 100 g Final'],
    ['Energy (kcal)', String(calc.totals.energyKcal), String(calc.perServing.energyKcal), String(calc.per100gCooked.energyKcal)],
    ['Protein (g)', String(calc.totals.proteinG), String(calc.perServing.proteinG), String(calc.per100gCooked.proteinG)],
    ['Carbohydrates (g)', String(calc.totals.carbsG), String(calc.perServing.carbsG), String(calc.per100gCooked.carbsG)],
    ['Fiber (g)', String(calc.totals.fiberG), String(calc.perServing.fiberG), String(calc.per100gCooked.fiberG)],
    ['Sugar (g)', String(calc.totals.sugarG), String(calc.perServing.sugarG), String(calc.per100gCooked.sugarG)],
    ['Total Fat (g)', String(calc.totals.totalFatG), String(calc.perServing.totalFatG), String(calc.per100gCooked.totalFatG)],
    ['Saturated Fat (g)', String(calc.totals.saturatedFatG), String(calc.perServing.saturatedFatG), String(calc.per100gCooked.saturatedFatG)],
    ['Sodium (mg)', String(calc.totals.sodiumMg), String(calc.perServing.sodiumMg), String(calc.per100gCooked.sodiumMg)],
    ['Potassium (mg)', String(calc.totals.potassiumMg), String(calc.perServing.potassiumMg), String(calc.per100gCooked.potassiumMg)],
    ['Phosphorus (mg)', String(calc.totals.phosphorusMg), String(calc.perServing.phosphorusMg), String(calc.per100gCooked.phosphorusMg)],
    ['Calcium (mg)', String(calc.totals.calciumMg), String(calc.perServing.calciumMg), String(calc.per100gCooked.calciumMg)],
    ['Iron (mg)', String(calc.totals.ironMg), String(calc.perServing.ironMg), String(calc.per100gCooked.ironMg)],
    ['Vitamin C (mg)', String(calc.totals.vitaminCMg), String(calc.perServing.vitaminCMg), String(calc.per100gCooked.vitaminCMg)],
  ];
  return rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
}
