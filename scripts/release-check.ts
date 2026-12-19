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
import {
  evaluateProductionConfig,
  resolveBuildSiteUrl,
  resolveConditionGuidesEnabled,
} from '../server/releaseConfig.ts';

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

// 3. Verify production release-gate guards
const missingAllProdReport = evaluateProductionConfig({
  isProduction: true,
  sessionSecret: '',
  siteUrl: '',
  databaseUrl: '',
  allowSqliteInProduction: false,
  trustProxyEnvRaw: '',
  adminPasscode: 'short',
  publicSignupEnabled: true,
  smtpConfigured: false,
});

const validProdReport = evaluateProductionConfig({
  isProduction: true,
  sessionSecret: 'a'.repeat(40).replace(/a/g, (_, idx) => String.fromCharCode(97 + (idx % 10))),
  siteUrl: 'https://example.org',
  databaseUrl: 'postgres://user:pass@localhost:5432/mizanutra',
  trustProxyEnvRaw: '1',
  adminPasscode: 'Strong-Admin-Pass-2026',
  publicSignupEnabled: false,
  smtpConfigured: false,
});

// Verify default ENABLE_CONDITION_GUIDES behavior in production when unset
const prevNodeEnv = process.env.NODE_ENV;
const prevFlag1 = process.env.ENABLE_CONDITION_GUIDES;
const prevFlag2 = process.env.VITE_ENABLE_CONDITION_GUIDES;
const prevSiteUrl = process.env.SITE_URL;
const prevViteSiteUrl = process.env.VITE_SITE_URL;

let prodDefaultGuidesFlag = true;
let missingSiteUrlThrows = false;
let prodHttpsSiteUrlWorks = false;

try {
  process.env.NODE_ENV = 'production';
  delete process.env.ENABLE_CONDITION_GUIDES;
  delete process.env.VITE_ENABLE_CONDITION_GUIDES;
  prodDefaultGuidesFlag = resolveConditionGuidesEnabled();
  process.env.ENABLE_CONDITION_GUIDES = 'false';
  const prodKillSwitchFlag = resolveConditionGuidesEnabled();
  delete process.env.ENABLE_CONDITION_GUIDES;
  if (prodKillSwitchFlag !== false) {
    throw new Error('ENABLE_CONDITION_GUIDES=false did not disable condition guides.');
  }

  delete process.env.SITE_URL;
  delete process.env.VITE_SITE_URL;
  try {
    resolveBuildSiteUrl();
  } catch {
    missingSiteUrlThrows = true;
  }

  prodHttpsSiteUrlWorks = resolveBuildSiteUrl('https://example.org/') === 'https://example.org';
} finally {
  if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = prevNodeEnv;

  if (prevFlag1 === undefined) delete process.env.ENABLE_CONDITION_GUIDES;
  else process.env.ENABLE_CONDITION_GUIDES = prevFlag1;

  if (prevFlag2 === undefined) delete process.env.VITE_ENABLE_CONDITION_GUIDES;
  else process.env.VITE_ENABLE_CONDITION_GUIDES = prevFlag2;

  if (prevSiteUrl === undefined) delete process.env.SITE_URL;
  else process.env.SITE_URL = prevSiteUrl;

  if (prevViteSiteUrl === undefined) delete process.env.VITE_SITE_URL;
  else process.env.VITE_SITE_URL = prevViteSiteUrl;
}

checks.push({
  id: 'PROD_FAIL_FAST_GUARDS',
  label: 'Production Startup Fail-Fast Config & SITE_URL Enforcement',
  passed:
    !missingAllProdReport.ok &&
    missingAllProdReport.errors.length >= 6 &&
    validProdReport.ok &&
    missingSiteUrlThrows &&
    prodHttpsSiteUrlWorks,
  details: `Invalid prod rejected ${missingAllProdReport.errors.length} misconfigs; missing SITE_URL threw=${missingSiteUrlThrows}; valid prod ok=${validProdReport.ok}`,
});

checks.push({
  id: 'CONDITION_GUIDES_KILL_SWITCH',
  label: 'Condition Guides Visible by Default (Draft Banner) with Explicit Off Switch',
  passed: prodDefaultGuidesFlag === true,
  details: `resolveConditionGuidesEnabled() in NODE_ENV=production: unset => ${prodDefaultGuidesFlag}; ENABLE_CONDITION_GUIDES=false => false`,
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

// Count potassium / phosphorus nulls
const publicNullK = [...allDishes, ...allFoods].filter(
  (r) => r.dataOrigin === 'research_needed' || r.per100g.potassiumMg === null
).length;
const publicNullP = [...allDishes, ...allFoods].filter(
  (r) => r.dataOrigin === 'research_needed' || r.per100g.phosphorusMg === null
).length;

const generatedAt = new Date().toISOString();

const markdown = `# MIZANUTRA — Pre-Publication Release Readiness Report

Generated automatically by \`npm run release:check\` on \`${generatedAt}\`.

> **CRITICAL HONESTY & SCOPE STATEMENT**
> Automated engineering checks passing does **NOT** make MIZANUTRA ready for medical or clinical use.
> Clinical readiness remains **BLOCKED (NO-GO)** until qualified Algerian clinicians, nutrition researchers, legal/DPO reviewers, and infrastructure operators sign off every item in Section B below.

---

## Section A — Technical & Engineering Readiness (Automated Checks)

**Status:** ${technicalPassed ? '**PASS** (all automated technical checks succeeded)' : '**FAIL** (one or more technical checks failed)'}

| Check ID | Gate / Control | Status | Details |
| :--- | :--- | :---: | :--- |
${checks
  .map((c) => `| \`${c.id}\` | ${c.label} | ${c.passed ? 'PASS' : 'FAIL'} | ${c.details} |`)
  .join('\n')}

### Live Catalog & Guide Telemetry Snapshot
- **Catalog Size:** ${matrix.totalRecords} total records (${matrix.totalDishes} dishes, ${matrix.totalFoods} foods)
- **Origin Distribution:**
  - \`reference_table\`: ${matrix.originCounts.reference_table}
  - \`ingredient_calculated\`: ${matrix.originCounts.ingredient_calculated}
  - \`estimated\`: ${matrix.originCounts.estimated}
  - \`research_needed\` (masked as \`Unavailable\` publicly): ${matrix.originCounts.research_needed}
  - \`laboratory_measured\`: ${matrix.originCounts.laboratory_measured}
- **Dishes Documentation:** weighed recipes ${matrix.dishRecipeIngredients.count}/${matrix.dishRecipeIngredients.total} (${matrix.dishRecipeIngredients.pct}%), explicit salt assumptions ${matrix.dishSaltAssumption.count}/${matrix.dishSaltAssumption.total} (${matrix.dishSaltAssumption.pct}%), sodium min–max ranges ${matrix.dishSodiumRange.count}/${matrix.dishSodiumRange.total} (${matrix.dishSodiumRange.pct}%)
- **Renal Mineral Completeness:** public potassium available on ${matrix.nutrientCoverage.potassiumMg.count}/${matrix.nutrientCoverage.potassiumMg.total} records (${publicNullK} masked/null); public phosphorus available on ${matrix.nutrientCoverage.phosphorusMg.count}/${matrix.nutrientCoverage.phosphorusMg.total} records (${publicNullP} masked/null)
- **Condition Dietary Guides:** ${DISEASE_GUIDES.length} total guides (${guidesDraftCount} in \`draft_pending_clinical_review\`, ${guidesClinicallyReviewed} clinically reviewed); ${guideSourcesVerified}/${guideSourcesTotal} guideline sources verified; ${guidesWithRamadanNoteOrExplicitNA}/${DISEASE_GUIDES.length} with Ramadan guidance or explicit not-applicable rationale; ${guideItemsLinked}/${guideItemsTotal} items linked to a catalog \`foodId\`/\`dishId\`

---

## Section B — Human, Clinical & Operational Blockers (NO-GO for Medical / Clinical Launch)

| Blocker | Current State | Required Human Owner & Resolution |
| :--- | :--- | :--- |
| **1. Expert Reviewer Allow-List (\`src/data/reviewers.ts\`)** | **0** registered reviewers | Add real credentialed Algerian physicians / registered dietitians and link admin accounts (\`reviewerId\`). |
| **2. Condition Guide Clinical Sign-Off** | **${guidesDraftCount}/${DISEASE_GUIDES.length}** guides remain \`draft_pending_clinical_review\` | Clinical endocrinology, nephrology, gastroenterology, and dietetics review + sign-off before enabling \`ENABLE_CONDITION_GUIDES=true\` in production. |
| **3. Primary Clinical Guideline Verification** | **${guideSourcesVerified}/${guideSourcesTotal}** sources marked \`verified: true\` | Verify exact edition, year, title, and stable official URLs for every cited organization in \`docs/DISEASE_GUIDES_TODO.md\`. |
| **4. Unconfirmed FDC Food Specifications** | **${matrix.unconfirmedSpecs.length}** foods flagged \`specificationConfirmed: false\` | Resolve mismatches such as \`green-olives-brined\` (currently linked to USDA #169094 ripe canned olives), \`frik-wheat-raw\`, \`whole-wheat-couscous-cooked\`, \`ghars-date-paste\`, and proxy items tracked in \`docs/DATA_REVIEW_TODO.md\`. |
| **5. Estimated Dishes & Salt Assumptions** | **${matrix.totalDishes - matrix.dishRecipeIngredients.count}** dishes lack weighed ingredients; **${matrix.originCounts.estimated}** records marked \`estimated\` | Weigh regional recipes + cooked yields and document household vs restaurant salt assumptions (\`nutrientRanges.sodiumMg\`). |
| **6. Research-Needed & Renal Mineral Gaps** | **${matrix.originCounts.research_needed}** records masked \`research_needed\`; **${publicNullK}** records missing K/P publicly | Source primary Algerian lab assays or validated nutrient data for \`raib-fermented-milk\`, \`klila-dried-cheese\`, \`gueddid-dried-meat\`, \`zviti-bousaadi\`, \`taguella-hoggar\`, etc. |
| **7. Legal, Medical Disclaimer & Law 18-07 DPO Review** | Draft informational disclaimers only | Qualified legal/regulatory review of medical liability notices, privacy policy, Law 18-07 data handling, and terms of use. |
| **8. Production Domain & Origin Config** | Requires target environment values | Set canonical \`SITE_URL=https://...\`, \`APP_URL\`, and \`CORS_ALLOWED_ORIGINS\` for the live domain. |
| **9. Hosted PostgreSQL & Backup/Restore Drill** | Local SQLite default in dev | Provision managed PostgreSQL (\`DATABASE_URL\`), run \`npm run migrate:db\`, and verify a full backup + restore drill. |
| **10. Secrets, 2FA Key & SMTP Provisioning** | Dev defaults only | Generate production \`SESSION_SECRET\` (>=32 chars), \`ADMIN_PASSCODE\` (>=16 chars), dedicated \`TOTP_ENCRYPTION_KEY\`, and configure SMTP if \`PUBLIC_SIGNUP_ENABLED=true\` or \`EMAIL_FLOWS_ENABLED=true\`. |
| **11. Independent Pre-Launch Audit** | Not yet signed off externally | Final independent security + clinical governance audit prior to public medical announcement. |

---

## Decision Matrix
- **Engineering / Staging Build Gate:** ${technicalPassed ? 'PASS — safe for technical staging with \`ENABLE_CONDITION_GUIDES=false\`' : 'FAIL — resolve Section A errors'}
- **Public Medical / Clinical Launch Gate:** **NO-GO** — blocked on human clinical, data-verification, legal, and production-operations sign-offs in Section B.
`;

const outPath = path.resolve(process.cwd(), 'docs', 'RELEASE_READINESS.md');
fs.writeFileSync(outPath, markdown, 'utf8');

console.log('=== MIZANUTRA Release Check Summary ===');
for (const c of checks) {
  console.log(`[${c.passed ? 'PASS' : 'FAIL'}] ${c.label} -> ${c.details}`);
}
console.log(
  `[BLOCKED - HUMAN ACTION] Medical/Clinical Launch Readiness -> 0 verified reviewers, ${guidesDraftCount}/${DISEASE_GUIDES.length} guides pending review, ${guideSourcesVerified}/${guideSourcesTotal} sources verified, ${matrix.unconfirmedSpecs.length} unconfirmed FDC specs.`
);
console.log(`Written report: ${outPath}`);

if (!technicalPassed) {
  process.exit(1);
}
