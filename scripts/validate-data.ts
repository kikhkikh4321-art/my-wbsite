import { ALGERIAN_DISHES } from '../src/data/algerianDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_DISHES } from '../src/data/algerianEncyclopediaDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../src/data/algerianEncyclopediaFoods.ts';
import { FOOD_COMPOSITION_DB } from '../src/data/foodComposition.ts';
import { EXPERT_REVIEWERS } from '../src/data/reviewers.ts';
import type { NutrientKey, NutritionDataOrigin } from '../src/types/nutrition.ts';
import {
  computeAllCatalogCompletenessMatrix,
  validateAllNutritionData,
} from '../src/utils/dataValidation.ts';

const report = validateAllNutritionData();
const matrix = computeAllCatalogCompletenessMatrix();

const allRecords = [
  ...ALGERIAN_DISHES,
  ...ALGERIAN_ENCYCLOPEDIA_DISHES,
  ...FOOD_COMPOSITION_DB,
  ...ALGERIAN_ENCYCLOPEDIA_FOODS,
];

const originCounts: Record<NutritionDataOrigin, number> = {
  reference_table: 0,
  laboratory_measured: 0,
  ingredient_calculated: 0,
  estimated: 0,
  research_needed: 0,
};

for (const r of allRecords) {
  originCounts[r.dataOrigin] += 1;
}

const reviewedCount = allRecords.filter((r) => Boolean(r.review)).length;

console.log(
  `MIZANUTRA Data Validation: ${report.totalDishes} dishes, ${report.totalFoods} foods, ${report.totalConditions} condition guides checked.`
);
console.log(
  `Origins: reference_table=${originCounts.reference_table}, laboratory_measured=${originCounts.laboratory_measured}, ingredient_calculated=${originCounts.ingredient_calculated}, estimated=${originCounts.estimated}, research_needed=${originCounts.research_needed}`
);
console.log(
  `Allow-listed expert reviewers: ${EXPERT_REVIEWERS.length} | Records with expert review: ${reviewedCount}`
);
console.log(
  `Completeness: structured_source=${matrix.sourceMetadata.count}/${matrix.sourceMetadata.total} (${matrix.sourceMetadata.pct}%), dish_recipes=${matrix.dishRecipeIngredients.count}/${matrix.dishRecipeIngredients.total} (${matrix.dishRecipeIngredients.pct}%), dish_salt_assumptions=${matrix.dishSaltAssumption.count}/${matrix.dishSaltAssumption.total} (${matrix.dishSaltAssumption.pct}%), dish_na_ranges=${matrix.dishSodiumRange.count}/${matrix.dishSodiumRange.total} (${matrix.dishSodiumRange.pct}%), unconfirmed_specs=${matrix.unconfirmedSpecs.length}`
);
const nutrientSummary = (Object.keys(matrix.nutrientCoverage) as NutrientKey[])
  .map((k) => `${k}=${matrix.nutrientCoverage[k].pct}%`)
  .join(', ');
console.log(`Nutrient coverage (public non-null): ${nutrientSummary}`);
console.log(`Errors: ${report.errors.length} | Warnings: ${report.warnings.length}`);

for (const w of report.warnings) {
  console.warn(`[WARN] [${w.recordType}:${w.recordId}] (${w.code}) ${w.message}`);
}

for (const e of report.errors) {
  console.error(`[ERROR] [${e.recordType}:${e.recordId}] (${e.code}) ${e.message}`);
}

if (report.errors.length > 0) {
  process.exit(1);
}
