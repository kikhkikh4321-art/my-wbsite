import fs from 'node:fs';
import path from 'node:path';
import { ALGERIAN_DISHES } from '../src/data/algerianDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_DISHES } from '../src/data/algerianEncyclopediaDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../src/data/algerianEncyclopediaFoods.ts';
import { DISEASE_GUIDES, getAllGuideItems } from '../src/data/diseaseGuides.ts';
import {
  DISEASE_ITEM_RENAMES_1_TO_1,
  DISEASE_ITEM_SPLITS_1_TO_MANY,
} from '../src/data/diseaseGuideIdMap.ts';
import { FOOD_COMPOSITION_DB } from '../src/data/foodComposition.ts';
import { EXPERT_REVIEWERS } from '../src/data/reviewers.ts';
import {
  computeAllCatalogCompletenessMatrix,
  validateAllNutritionData,
} from '../src/utils/dataValidation.ts';

interface CheckResult {
  id: string;
  label: string;
  passed: boolean;
  details: string;
}

const checks: CheckResult[] = [];

// 1. Validate catalog & condition guides
const validationReport = validateAllNutritionData();
const matrix = computeAllCatalogCompletenessMatrix();

checks.push({
  id: 'DATA_VALIDATION',
  label: 'Catalog & Condition Guide Validation (0 errors)',
  passed: validationReport.valid && validationReport.errors.length === 0,
  details: `${validationReport.totalDishes} dishes, ${validationReport.totalFoods} foods, ${validationReport.totalConditions} guides; ${validationReport.errors.length} error(s), ${validationReport.warnings.length} warning(s)`,
});

// 2. Verify clinical honesty invariants (do NOT invent sign-offs/sources/reviewers)
const allDishes = [...ALGERIAN_DISHES, ...ALGERIAN_ENCYCLOPEDIA_DISHES];
const allFoods = [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS];
const catalogReviewed = [...allDishes, ...allFoods].filter((r) => Boolean(r.review)).length;
const guidesDraftCount = DISEASE_GUIDES.filter(
  (g) => g.evidenceStatus === 'draft_pending_clinical_review'
).length;
const guidesClinicallyReviewed = DISEASE_GUIDES.filter(
  (g) => g.evidenceStatus === 'clinically_reviewed'
).length;
const guideSourcesTotal = DISEASE_GUIDES.reduce((acc, g) => acc + g.sources.length, 0);
const guideSourcesVerified = DISEASE_GUIDES.reduce(
  (acc, g) => acc + g.sources.filter((s) => s.verified === true).length,
  0
);
const guidesWithRamadanNoteOrExplicitNA = DISEASE_GUIDES.filter(
  (g) => Boolean(g.ramadanNote || g.ramadanNotApplicable)
).length;
let guideItemsTotal = 0;
let guideItemsLinked = 0;
for (const g of DISEASE_GUIDES) {
  for (const { item } of getAllGuideItems(g)) {
    guideItemsTotal += 1;
    if (item.foodId || item.dishId) guideItemsLinked += 1;
  }
}

checks.push({
  id: 'NO_FABRICATED_CLINICAL_SIGNOFF',
  label: 'Honest Draft / Zero-Fabrication Policy Enforced',
  passed:
    EXPERT_REVIEWERS.length === 0 &&
    catalogReviewed === 0 &&
    guidesClinicallyReviewed === 0 &&
    guideSourcesVerified === 0,
  details: `EXPERT_REVIEWERS=${EXPERT_REVIEWERS.length}, catalogReviewed=${catalogReviewed}, guidesClinicallyReviewed=${guidesClinicallyReviewed}/${DISEASE_GUIDES.length}, verifiedSources=${guideSourcesVerified}/${guideSourcesTotal}`,
});

// 3. Repository hygiene gate: no screenshots/aistudio under public/, no dev-dist/, no public file > 1.5 MB
const MAX_PUBLIC_BYTES = Math.round(1.5 * 1024 * 1024);
const hygieneViolations: string[] = [];
const devDistPath = path.resolve(process.cwd(), 'dev-dist');
if (fs.existsSync(devDistPath)) {
  hygieneViolations.push('dev-dist/ directory must not exist in repository');
}
function scanPublicDir(dir: string, relBase = 'public') {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = `${relBase}/${entry.name}`;
    if (/(^screenshot|\.screenshot\.|aistudio)/i.test(entry.name)) {
      hygieneViolations.push(`Forbidden asset name under public/: ${rel}`);
    }
    if (entry.isDirectory()) {
      scanPublicDir(abs, rel);
    } else if (entry.isFile()) {
      const size = fs.statSync(abs).size;
      if (size > MAX_PUBLIC_BYTES) {
        hygieneViolations.push(`Public asset exceeds 1.5 MB: ${rel} (${(size / 1024 / 1024).toFixed(2)} MB)`);
      }
    }
  }
}
scanPublicDir(path.resolve(process.cwd(), 'public'));

checks.push({
  id: 'PUBLIC_HYGIENE',
  label: 'Repository & Public Asset Hygiene (No Screenshots, aistudio, dev-dist, or >1.5 MB files)',
  passed: hygieneViolations.length === 0,
  details:
    hygieneViolations.length === 0
      ? 'public/ clean (0 forbidden assets, all <= 1.5 MB); dev-dist/ absent'
      : hygieneViolations.join('; '),
});

// 4. Verify split-ID quarantine map integrity
const renameCount = Object.keys(DISEASE_ITEM_RENAMES_1_TO_1).length;
const splitCount = Object.keys(DISEASE_ITEM_SPLITS_1_TO_MANY).length;
checks.push({
  id: 'SPLIT_ID_MIGRATION_MAP',
  label: 'Legacy Condition Item Split Quarantine Map',
  passed: splitCount > 0,
  details: `${renameCount} auto-migrated 1->1 renames, ${splitCount} quarantined 1->many splits`,
});

const technicalPassed = checks.every((c) => c.passed);

const publicNullK = [...allDishes, ...allFoods].filter(
  (r) => r.dataOrigin === 'research_needed' || r.per100g.potassiumMg === null
).length;
const publicNullP = [...allDishes, ...allFoods].filter(
  (r) => r.dataOrigin === 'research_needed' || r.per100g.phosphorusMg === null
).length;

const generatedAt = new Date().toISOString();

const markdown = `# MIZANUTRA — Pre-Publication Release Readiness Report

Generated on \`${generatedAt}\`.

> **CRITICAL HONESTY & SCOPE STATEMENT**
> Automated engineering checks passing does **NOT** make MIZANUTRA ready for medical or clinical use.
> Clinical readiness remains **BLOCKED (NO-GO)** until qualified Algerian clinicians, nutrition researchers, and reviewers sign off every item below.

---

## Section A — Technical & Engineering Readiness (Automated Checks)

**Status:** ${technicalPassed ? '**PASS**' : '**FAIL**'}

| Check ID | Gate / Control | Status | Details |
| :--- | :--- | :---: | :--- |
${checks
  .map((c) => `| \`${c.id}\` | ${c.label} | ${c.passed ? 'PASS' : 'FAIL'} | ${c.details} |`)
  .join('\n')}

### Live Catalog Snapshot
- **Catalog Size:** ${matrix.totalRecords} total records (${matrix.totalDishes} dishes, ${matrix.totalFoods} foods)
- **Origin Distribution:** \`reference_table\`: ${matrix.originCounts.reference_table}, \`ingredient_calculated\`: ${matrix.originCounts.ingredient_calculated}, \`estimated\`: ${matrix.originCounts.estimated}, \`research_needed\`: ${matrix.originCounts.research_needed}, \`laboratory_measured\`: ${matrix.originCounts.laboratory_measured}
- **Dishes Documentation:** weighed recipes ${matrix.dishRecipeIngredients.count}/${matrix.dishRecipeIngredients.total} (${matrix.dishRecipeIngredients.pct}%), explicit salt assumptions ${matrix.dishSaltAssumption.count}/${matrix.dishSaltAssumption.total} (${matrix.dishSaltAssumption.pct}%), sodium ranges ${matrix.dishSodiumRange.count}/${matrix.dishSodiumRange.total} (${matrix.dishSodiumRange.pct}%)
- **Renal Mineral Completeness:** public potassium available on ${matrix.nutrientCoverage.potassiumMg.count}/${matrix.nutrientCoverage.potassiumMg.total} (${publicNullK} null/masked); public phosphorus available on ${matrix.nutrientCoverage.phosphorusMg.count}/${matrix.nutrientCoverage.phosphorusMg.total} (${publicNullP} null/masked)
- **Condition Dietary Guides:** ${DISEASE_GUIDES.length} total guides (${guidesDraftCount} in \`draft_pending_clinical_review\`, ${guidesClinicallyReviewed} clinically reviewed); ${guideSourcesVerified}/${guideSourcesTotal} guideline sources verified; ${guidesWithRamadanNoteOrExplicitNA}/${DISEASE_GUIDES.length} with Ramadan note; ${guideItemsLinked}/${guideItemsTotal} items linked to catalog IDs
`;

const outPath = path.resolve(process.cwd(), 'docs', 'RELEASE_READINESS.md');
fs.writeFileSync(outPath, markdown, 'utf8');

console.log('=== MIZANUTRA Static Release Check Summary ===');
for (const c of checks) {
  console.log(`[${c.passed ? 'PASS' : 'FAIL'}] ${c.label} -> ${c.details}`);
}
if (!technicalPassed) {
  process.exit(1);
}
