import { ALGERIAN_DISHES } from '../data/algerianDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_DISHES } from '../data/algerianEncyclopediaDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../data/algerianEncyclopediaFoods.ts';
import { FOOD_COMPOSITION_DB } from '../data/foodComposition.ts';
import type {
  AlgerianDish,
  ExtendedNutrientKey,
  ExtendedNutrientProfile,
  FoodItem,
  NullableNutrientProfile,
  NutrientKey,
  NutrientRangeMap,
  NutritionDataOrigin,
} from '../types/nutrition.ts';

const EXTENDED_NUTRIENT_KEYS: ExtendedNutrientKey[] = [
  'vitaminAUg',
  'vitaminB12Ug',
  'folateUg',
  'zincMg',
  'magnesiumMg',
  'cholesterolMg',
  'addedSugarG',
];

const VALID_DATA_ORIGINS = new Set<NutritionDataOrigin>([
  'laboratory_measured',
  'ingredient_calculated',
  'estimated',
  'research_needed',
]);

const NUTRIENT_KEYS: NutrientKey[] = [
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

export interface ValidationIssue {
  severity: 'error' | 'warning';
  kind: 'dish' | 'food';
  id: string;
  code: string;
  message: string;
}

export interface DataValidationReport {
  totalDishes: number;
  totalFoods: number;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

function checkProfile(
  kind: 'dish' | 'food',
  id: string,
  p: NullableNutrientProfile,
  errors: ValidationIssue[],
  warnings: ValidationIssue[]
) {
  for (const key of NUTRIENT_KEYS) {
    const v = p[key];
    if (v !== null && (!Number.isFinite(v) || v < 0)) {
      errors.push({
        severity: 'error',
        kind,
        id,
        code: 'INVALID_NUTRIENT_NUMBER',
        message: `Nutrient ${key} must be null or >= 0 (got ${String(v)}).`,
      });
    }
  }

  if (p.sugarG !== null && p.carbsG !== null && p.sugarG > p.carbsG + 0.1) {
    errors.push({
      severity: 'error',
      kind,
      id,
      code: 'SUGAR_EXCEEDS_CARBS',
      message: `sugarG (${p.sugarG}) exceeds carbsG (${p.carbsG}).`,
    });
  }

  if (
    p.saturatedFatG !== null &&
    p.totalFatG !== null &&
    p.saturatedFatG > p.totalFatG + 0.1
  ) {
    errors.push({
      severity: 'error',
      kind,
      id,
      code: 'SAT_FAT_EXCEEDS_TOTAL_FAT',
      message: `saturatedFatG (${p.saturatedFatG}) exceeds totalFatG (${p.totalFatG}).`,
    });
  }

  if (
    p.energyKcal !== null &&
    p.proteinG !== null &&
    p.carbsG !== null &&
    p.totalFatG !== null
  ) {
    const standardAtwater = 4 * p.proteinG + 4 * p.carbsG + 9 * p.totalFatG;
    const fiber = p.fiberG ?? 0;
    const netCarbs = Math.max(0, p.carbsG - Math.min(fiber, p.carbsG));
    // Lower Atwater bound excludes non-digestible dietary fiber (0 kcal/g, e.g. carob, legumes, vegetables)
    const netCarbsAtwater = 4 * p.proteinG + 4 * netCarbs + 9 * p.totalFatG;

    const minAllowed = Math.max(0, netCarbsAtwater * 0.8 - 2);
    const maxAllowed = standardAtwater * 1.2 + 2;

    if (p.energyKcal < minAllowed || p.energyKcal > maxAllowed) {
      errors.push({
        severity: 'error',
        kind,
        id,
        code: 'ATWATER_DEVIATION',
        message: `energyKcal (${p.energyKcal}) lies outside fiber-aware Atwater band [${netCarbsAtwater.toFixed(
          1
        )}, ${standardAtwater.toFixed(1)}] kcal ±20%.`,
      });
    } else if (
      standardAtwater > 0 &&
      Math.abs(p.energyKcal - standardAtwater) / standardAtwater > 0.2 &&
      Math.abs(p.energyKcal - standardAtwater) > 2
    ) {
      warnings.push({
        severity: 'warning',
        kind,
        id,
        code: 'ATWATER_FIBER_ADJUSTED',
        message: `energyKcal (${p.energyKcal}) reflects dietary fiber adjustment (${fiber} g fiber; raw 4-4-9 is ${standardAtwater.toFixed(
          1
        )} kcal).`,
      });
    }
  }
}

function checkExtendedAndRanges(
  kind: 'dish' | 'food',
  id: string,
  ranges: NutrientRangeMap | undefined,
  extended: Partial<ExtendedNutrientProfile> | undefined,
  errors: ValidationIssue[]
) {
  if (ranges) {
    for (const [key, range] of Object.entries(ranges)) {
      if (!range) continue;
      if (
        !Number.isFinite(range.min) ||
        !Number.isFinite(range.max) ||
        range.min < 0 ||
        range.min > range.max
      ) {
        errors.push({
          severity: 'error',
          kind,
          id,
          code: 'INVALID_NUTRIENT_RANGE',
          message: `Range for ${key} must satisfy 0 <= min <= max (got ${range.min}..${range.max}).`,
        });
      }
    }
  }

  if (extended) {
    for (const key of EXTENDED_NUTRIENT_KEYS) {
      const val = extended[key];
      if (val !== undefined && val !== null && (!Number.isFinite(val) || val < 0)) {
        errors.push({
          severity: 'error',
          kind,
          id,
          code: 'INVALID_EXTENDED_NUTRIENT',
          message: `Extended nutrient ${key} must be null or >= 0 (got ${String(val)}).`,
        });
      }
    }
  }
}

export function validateAllNutritionData(
  dishes: AlgerianDish[] = [...ALGERIAN_DISHES, ...ALGERIAN_ENCYCLOPEDIA_DISHES],
  foods: FoodItem[] = [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS]
): DataValidationReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const dishIds = new Set<string>();
  for (const d of dishes) {
    if (!d.id || dishIds.has(d.id)) {
      errors.push({
        severity: 'error',
        kind: 'dish',
        id: d.id || 'missing-id',
        code: 'DUPLICATE_OR_EMPTY_ID',
        message: `Duplicate or empty dish ID: ${d.id}`,
      });
    }
    dishIds.add(d.id);

    if (!d.name?.en?.trim() || !d.name?.fr?.trim() || !d.name?.ar?.trim()) {
      errors.push({
        severity: 'error',
        kind: 'dish',
        id: d.id,
        code: 'MISSING_LOCALIZED_NAME',
        message: 'Dish must have EN, FR, and AR names.',
      });
    }

    if (!Number.isFinite(d.servingSizeG) || d.servingSizeG <= 0) {
      errors.push({
        severity: 'error',
        kind: 'dish',
        id: d.id,
        code: 'INVALID_SERVING_SIZE',
        message: `servingSizeG must be > 0 (got ${d.servingSizeG}).`,
      });
    }

    if (!d.dataSource?.trim()) {
      errors.push({
        severity: 'error',
        kind: 'dish',
        id: d.id,
        code: 'MISSING_SOURCE',
        message: 'Dish dataSource cannot be empty.',
      });
    }

    if (d.dataOrigin && !VALID_DATA_ORIGINS.has(d.dataOrigin)) {
      errors.push({
        severity: 'error',
        kind: 'dish',
        id: d.id,
        code: 'INVALID_DATA_ORIGIN',
        message: `Invalid dataOrigin: ${d.dataOrigin}`,
      });
    }

    checkProfile('dish', d.id, d.per100g, errors, warnings);
    checkExtendedAndRanges('dish', d.id, d.nutrientRanges, d.extendedNutrients, errors);
  }

  const foodIds = new Set<string>();
  for (const f of foods) {
    if (!f.id || foodIds.has(f.id)) {
      errors.push({
        severity: 'error',
        kind: 'food',
        id: f.id || 'missing-id',
        code: 'DUPLICATE_OR_EMPTY_ID',
        message: `Duplicate or empty food ID: ${f.id}`,
      });
    }
    foodIds.add(f.id);

    if (!f.name?.en?.trim() || !f.name?.fr?.trim() || !f.name?.ar?.trim()) {
      errors.push({
        severity: 'error',
        kind: 'food',
        id: f.id,
        code: 'MISSING_LOCALIZED_NAME',
        message: 'Food must have EN, FR, and AR names.',
      });
    }

    if (!Number.isFinite(f.defaultServingG) || f.defaultServingG <= 0) {
      errors.push({
        severity: 'error',
        kind: 'food',
        id: f.id,
        code: 'INVALID_SERVING_SIZE',
        message: `defaultServingG must be > 0 (got ${f.defaultServingG}).`,
      });
    }

    if (!f.sourceRef?.trim()) {
      errors.push({
        severity: 'error',
        kind: 'food',
        id: f.id,
        code: 'MISSING_SOURCE',
        message: 'Food sourceRef cannot be empty.',
      });
    }

    if (f.dataOrigin && !VALID_DATA_ORIGINS.has(f.dataOrigin)) {
      errors.push({
        severity: 'error',
        kind: 'food',
        id: f.id,
        code: 'INVALID_DATA_ORIGIN',
        message: `Invalid dataOrigin: ${f.dataOrigin}`,
      });
    }

    checkProfile('food', f.id, f.per100g, errors, warnings);
    checkExtendedAndRanges('food', f.id, f.nutrientRanges, f.extendedNutrients, errors);
  }

  return {
    totalDishes: dishes.length,
    totalFoods: foods.length,
    errors,
    warnings,
  };
}
