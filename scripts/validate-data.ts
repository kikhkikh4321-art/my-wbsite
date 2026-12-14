import { validateAllNutritionData } from '../src/utils/dataValidation.ts';

const report = validateAllNutritionData();

console.log(
  `MIZANUTRA Data Validation: ${report.totalDishes} dishes, ${report.totalFoods} foods checked.`
);
console.log(`Errors: ${report.errors.length} | Warnings: ${report.warnings.length}`);

for (const w of report.warnings) {
  console.warn(`[WARN] [${w.kind}:${w.id}] (${w.code}) ${w.message}`);
}

for (const e of report.errors) {
  console.error(`[ERROR] [${e.kind}:${e.id}] (${e.code}) ${e.message}`);
}

if (report.errors.length > 0) {
  process.exit(1);
}
