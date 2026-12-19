import { ALGERIAN_DISHES } from '../data/algerianDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_DISHES } from '../data/algerianEncyclopediaDishes.ts';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../data/algerianEncyclopediaFoods.ts';
import { ALGERIAN_STAPLE_MAP, ALGERIAN_STAPLES, inferItemStapleIds, type AlgerianStapleId } from '../data/algerianStaples.ts';
import { DISEASE_GUIDES, getAllGuideItems } from '../data/diseaseGuides.ts';
import { FOOD_COMPOSITION_DB } from '../data/foodComposition.ts';
import { findExpertReviewer } from '../data/reviewers.ts';
import { isAllowListedWording } from '../data/wordingAllowList.ts';
import type { DiseaseGuide, DiseaseGuideItem } from '../types/diseaseGuides.ts';
import type {
  AlgerianDish,
  FoodItem,
  NullableNutrientProfile,
  NutrientKey,
  NutritionDataOrigin,
} from '../types/nutrition.ts';

export interface DataValidationIssue {
  severity: 'error' | 'warning';
  recordType: 'dish' | 'food' | 'condition';
  recordId: string;
  code: string;
  message: string;
}

export interface DataValidationReport {
  valid: boolean;
  totalDishes: number;
  totalFoods: number;
  totalConditions: number;
  errors: DataValidationIssue[];
  warnings: DataValidationIssue[];
}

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

const VALID_ORIGINS: Set<NutritionDataOrigin> = new Set([
  'reference_table',
  'laboratory_measured',
  'ingredient_calculated',
  'estimated',
  'research_needed',
]);

const PLACEHOLDER_TERMS = [
  'lorem ipsum',
  'todo',
  'tbd',
  'placeholder',
  'unknown author',
  'dummy source',
];

function isValidIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const parsed = Date.parse(`${raw}T00:00:00Z`);
  return !Number.isNaN(parsed);
}

function checkProfile(
  recordType: 'dish' | 'food',
  recordId: string,
  profile: NullableNutrientProfile,
  issues: DataValidationIssue[],
  label = 'per100g'
) {
  for (const key of ALL_NUTRIENT_KEYS) {
    const val = profile[key];
    if (val !== null) {
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        issues.push({
          severity: 'error',
          recordType,
          recordId,
          code: 'NON_FINITE_VALUE',
          message: `${label}.${key} must be a finite number or null.`,
        });
      } else if (val < 0) {
        issues.push({
          severity: 'error',
          recordType,
          recordId,
          code: 'NEGATIVE_VALUE',
          message: `${label}.${key} (${val}) cannot be negative.`,
        });
      }
    }
  }

  if (profile.saturatedFatG !== null && profile.totalFatG !== null) {
    if (profile.saturatedFatG > profile.totalFatG + 0.25) {
      issues.push({
        severity: 'error',
        recordType,
        recordId,
        code: 'SAT_FAT_EXCEEDS_TOTAL',
        message: `${label} saturatedFatG (${profile.saturatedFatG}) exceeds totalFatG (${profile.totalFatG}).`,
      });
    }
  }

  if (profile.sugarG !== null && profile.carbsG !== null) {
    if (profile.sugarG > profile.carbsG + 0.5) {
      issues.push({
        severity: 'error',
        recordType,
        recordId,
        code: 'SUGAR_EXCEEDS_CARBS',
        message: `${label} sugarG (${profile.sugarG}) exceeds carbsG (${profile.carbsG}).`,
      });
    }
  }

  if (
    profile.energyKcal !== null &&
    profile.proteinG !== null &&
    profile.carbsG !== null &&
    profile.totalFatG !== null
  ) {
    const atwater = profile.proteinG * 4 + profile.carbsG * 4 + profile.totalFatG * 9;
    const diff = Math.abs(profile.energyKcal - atwater);
    const allowed = Math.max(45, atwater * 0.28);
    if (diff > allowed) {
      issues.push({
        severity: 'warning',
        recordType,
        recordId,
        code: 'ATWATER_DEVIATION',
        message: `${label} energyKcal (${profile.energyKcal}) differs from Atwater estimate (${atwater.toFixed(1)}).`,
      });
    }
  }
}

export function validateNutritionCatalog(
  dishes: AlgerianDish[],
  foods: FoodItem[]
): DataValidationReport {
  const issues: DataValidationIssue[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);

  const dishIds = new Set<string>();
  for (const d of dishes) {
    if (dishIds.has(d.id)) {
      issues.push({
        severity: 'error',
        recordType: 'dish',
        recordId: d.id,
        code: 'DUPLICATE_ID',
        message: `Duplicate dish id "${d.id}".`,
      });
    }
    dishIds.add(d.id);

    const rawDish = d as unknown as Record<string, unknown>;
    if ('reviewedAt' in rawDish || 'reviewedBy' in rawDish) {
      issues.push({
        severity: 'error',
        recordType: 'dish',
        recordId: d.id,
        code: 'LEGACY_REVIEW_FIELD',
        message: 'Dish still contains legacy reviewedAt/reviewedBy string fields instead of structured review.',
      });
    }

    if (!d.dataOrigin || !VALID_ORIGINS.has(d.dataOrigin)) {
      issues.push({
        severity: 'error',
        recordType: 'dish',
        recordId: d.id,
        code: 'MISSING_DATA_ORIGIN',
        message: 'Dish is missing a valid dataOrigin classification.',
      });
    }

    if (d.review) {
      if (!d.review.reviewerId || !d.review.reviewedAt) {
        issues.push({
          severity: 'error',
          recordType: 'dish',
          recordId: d.id,
          code: 'MISSING_REVIEW_FIELD',
          message: 'Review object must specify both reviewerId and reviewedAt.',
        });
      } else {
        if (!findExpertReviewer(d.review.reviewerId)) {
          issues.push({
            severity: 'error',
            recordType: 'dish',
            recordId: d.id,
            code: 'INVALID_REVIEWER',
            message: `reviewerId "${d.review.reviewerId}" is not in EXPERT_REVIEWERS allow-list.`,
          });
        }
        if (!isValidIsoDate(d.review.reviewedAt) || d.review.reviewedAt > todayIso) {
          issues.push({
            severity: 'error',
            recordType: 'dish',
            recordId: d.id,
            code: 'FUTURE_REVIEW_DATE',
            message: `reviewedAt "${d.review.reviewedAt}" must be a valid YYYY-MM-DD date on or before ${todayIso}.`,
          });
        }
      }
    }

    if (!d.name.en.trim() || !d.name.fr.trim() || !d.name.ar.trim()) {
      issues.push({
        severity: 'error',
        recordType: 'dish',
        recordId: d.id,
        code: 'MISSING_LOCALE_NAME',
        message: 'Dish must have non-empty EN, FR, and AR names.',
      });
    }

    if (!d.servingSizeG || d.servingSizeG <= 0) {
      issues.push({
        severity: 'error',
        recordType: 'dish',
        recordId: d.id,
        code: 'INVALID_SERVING',
        message: `Dish servingSizeG (${d.servingSizeG}) must be > 0.`,
      });
    }

    const src = d.source;
    const hasStructuredSource = Boolean(
      src && src.name?.trim() && (src.id?.trim() || src.fdcId?.trim() || src.url?.trim())
    );
    if (!hasStructuredSource) {
      const strictOrigin = d.dataOrigin === 'reference_table' || d.dataOrigin === 'laboratory_measured';
      issues.push({
        severity: strictOrigin ? 'error' : 'warning',
        recordType: 'dish',
        recordId: d.id,
        code: 'MISSING_SOURCE_METADATA',
        message: `Dish with dataOrigin "${d.dataOrigin}" is missing structured source metadata (name + id/fdcId/url).`,
      });
    }

    if (d.dataOrigin === 'ingredient_calculated') {
      if (!d.ingredients || d.ingredients.length === 0) {
        issues.push({
          severity: 'error',
          recordType: 'dish',
          recordId: d.id,
          code: 'MISSING_RECIPE_INGREDIENTS',
          message: 'ingredient_calculated dish must list weighed ingredients[].',
        });
      } else {
        let totalWeightG = 0;
        for (const ing of d.ingredients) {
          totalWeightG += ing.weightG;
          if (!ing.fdcId || !ing.fdcId.trim()) {
            issues.push({
              severity: 'error',
              recordType: 'dish',
              recordId: d.id,
              code: 'INGREDIENT_MISSING_REFERENCE',
              message: `Ingredient "${ing.name.en}" in ingredient_calculated dish lacks an FDC/food reference id.`,
            });
          }
          if (!Number.isFinite(ing.weightG) || ing.weightG <= 0) {
            issues.push({
              severity: 'error',
              recordType: 'dish',
              recordId: d.id,
              code: 'INVALID_INGREDIENT_WEIGHT',
              message: `Ingredient "${ing.name.en}" weightG (${ing.weightG}) must be > 0.`,
            });
          }
        }
        const toleranceG = Math.max(1, d.servingSizeG * 0.02);
        if (Math.abs(totalWeightG - d.servingSizeG) > toleranceG) {
          issues.push({
            severity: 'error',
            recordType: 'dish',
            recordId: d.id,
            code: 'RECIPE_WEIGHT_MISMATCH',
            message: `Ingredient weights sum to ${totalWeightG} g, outside ±2% of servingSizeG (${d.servingSizeG} g).`,
          });
        }
      }
    }

    if (d.dataOrigin === 'research_needed') {
      const nonNullKeys = ALL_NUTRIENT_KEYS.filter((k) => d.per100g[k] !== null);
      if (nonNullKeys.length > 0) {
        issues.push({
          severity: 'error',
          recordType: 'dish',
          recordId: d.id,
          code: 'UNMASKED_RESEARCH_NUTRIENTS',
          message: `research_needed dish exposes non-null public nutrients (${nonNullKeys.join(', ')}); move them to provisionalPer100g.`,
        });
      }
      if (d.provisionalPer100g) {
        checkProfile('dish', d.id, d.provisionalPer100g, issues, 'provisionalPer100g');
      }
    } else {
      checkProfile('dish', d.id, d.per100g, issues);
    }

    if (!d.dataSource || !d.dataSource.trim()) {
      issues.push({
        severity: 'error',
        recordType: 'dish',
        recordId: d.id,
        code: 'MISSING_DATA_SOURCE',
        message: 'Dish is missing dataSource string.',
      });
    } else {
      const lower = d.dataSource.toLowerCase();
      if (PLACEHOLDER_TERMS.some((term) => lower.includes(term))) {
        issues.push({
          severity: 'error',
          recordType: 'dish',
          recordId: d.id,
          code: 'PLACEHOLDER_SOURCE',
          message: `Dish dataSource contains disallowed placeholder text: "${d.dataSource}".`,
        });
      }
    }

    if (d.glycemicIndex != null) {
      if (d.glycemicIndex.value <= 0 || d.glycemicIndex.value > 110) {
        issues.push({
          severity: 'error',
          recordType: 'dish',
          recordId: d.id,
          code: 'INVALID_GI',
          message: `glycemicIndex.value (${d.glycemicIndex.value}) out of physiological bounds (1..110).`,
        });
      }
      if (!d.glycemicIndex.citation?.trim()) {
        issues.push({
          severity: 'error',
          recordType: 'dish',
          recordId: d.id,
          code: 'MISSING_GI_CITATION',
          message: 'glycemicIndex is present without glycemicIndex.citation.',
        });
      }
    }
  }

  const foodIds = new Set<string>();
  for (const f of foods) {
    if (foodIds.has(f.id)) {
      issues.push({
        severity: 'error',
        recordType: 'food',
        recordId: f.id,
        code: 'DUPLICATE_ID',
        message: `Duplicate food id "${f.id}".`,
      });
    }
    foodIds.add(f.id);

    const rawFood = f as unknown as Record<string, unknown>;
    if ('reviewedAt' in rawFood || 'reviewedBy' in rawFood) {
      issues.push({
        severity: 'error',
        recordType: 'food',
        recordId: f.id,
        code: 'LEGACY_REVIEW_FIELD',
        message: 'Food still contains legacy reviewedAt/reviewedBy string fields instead of structured review.',
      });
    }

    if (!f.dataOrigin || !VALID_ORIGINS.has(f.dataOrigin)) {
      issues.push({
        severity: 'error',
        recordType: 'food',
        recordId: f.id,
        code: 'MISSING_DATA_ORIGIN',
        message: 'Food is missing a valid dataOrigin classification.',
      });
    }

    if (f.review) {
      if (!f.review.reviewerId || !f.review.reviewedAt) {
        issues.push({
          severity: 'error',
          recordType: 'food',
          recordId: f.id,
          code: 'MISSING_REVIEW_FIELD',
          message: 'Review object must specify both reviewerId and reviewedAt.',
        });
      } else {
        if (!findExpertReviewer(f.review.reviewerId)) {
          issues.push({
            severity: 'error',
            recordType: 'food',
            recordId: f.id,
            code: 'INVALID_REVIEWER',
            message: `reviewerId "${f.review.reviewerId}" is not in EXPERT_REVIEWERS allow-list.`,
          });
        }
        if (!isValidIsoDate(f.review.reviewedAt) || f.review.reviewedAt > todayIso) {
          issues.push({
            severity: 'error',
            recordType: 'food',
            recordId: f.id,
            code: 'FUTURE_REVIEW_DATE',
            message: `reviewedAt "${f.review.reviewedAt}" must be a valid YYYY-MM-DD date on or before ${todayIso}.`,
          });
        }
      }
    }

    if (!f.name.en.trim() || !f.name.fr.trim() || !f.name.ar.trim()) {
      issues.push({
        severity: 'error',
        recordType: 'food',
        recordId: f.id,
        code: 'MISSING_LOCALE_NAME',
        message: 'Food must have non-empty EN, FR, and AR names.',
      });
    }

    if (!f.defaultServingG || f.defaultServingG <= 0) {
      issues.push({
        severity: 'error',
        recordType: 'food',
        recordId: f.id,
        code: 'INVALID_SERVING',
        message: `Food defaultServingG (${f.defaultServingG}) must be > 0.`,
      });
    }

    const src = f.source;
    const hasStructuredSource = Boolean(
      src && src.name?.trim() && (src.id?.trim() || src.fdcId?.trim() || src.url?.trim())
    );
    if (!hasStructuredSource) {
      const strictOrigin = f.dataOrigin === 'reference_table' || f.dataOrigin === 'laboratory_measured';
      issues.push({
        severity: strictOrigin ? 'error' : 'warning',
        recordType: 'food',
        recordId: f.id,
        code: 'MISSING_SOURCE_METADATA',
        message: `Food with dataOrigin "${f.dataOrigin}" is missing structured source metadata (name + id/fdcId/url).`,
      });
    }

    if (
      !f.specification ||
      !f.specification.en.trim() ||
      !f.specification.fr.trim() ||
      !f.specification.ar.trim()
    ) {
      issues.push({
        severity: 'warning',
        recordType: 'food',
        recordId: f.id,
        code: 'MISSING_FOOD_SPECIFICATION',
        message: 'Food is missing a complete EN/FR/AR specification.',
      });
    }

    if (f.specificationConfirmed === false) {
      issues.push({
        severity: 'warning',
        recordType: 'food',
        recordId: f.id,
        code: 'UNCONFIRMED_SPECIFICATION',
        message: f.specification?.en ?? 'Reference source specification does not match Algerian food description.',
      });
      const hasPublicNutrients =
        f.dataOrigin !== 'research_needed' &&
        ALL_NUTRIENT_KEYS.some((k) => f.per100g[k] !== null);
      const hasCompleteProxyDisclosure = Boolean(
        f.proxyFor && f.proxyFor.en.trim() && f.proxyFor.fr.trim() && f.proxyFor.ar.trim()
      );
      if (hasPublicNutrients && !hasCompleteProxyDisclosure) {
        issues.push({
          severity: 'error',
          recordType: 'food',
          recordId: f.id,
          code: 'MISSING_PROXY_DISCLOSURE',
          message:
            'Food has specificationConfirmed=false and exposes non-null public nutrients without a complete EN/FR/AR proxyFor explanation. Add proxyFor or mask public values as research_needed.',
        });
      }
    }

    if (f.dataOrigin === 'research_needed') {
      const nonNullKeys = ALL_NUTRIENT_KEYS.filter((k) => f.per100g[k] !== null);
      if (nonNullKeys.length > 0) {
        issues.push({
          severity: 'error',
          recordType: 'food',
          recordId: f.id,
          code: 'UNMASKED_RESEARCH_NUTRIENTS',
          message: `research_needed food exposes non-null public nutrients (${nonNullKeys.join(', ')}); move them to provisionalPer100g.`,
        });
      }
      if (f.provisionalPer100g) {
        checkProfile('food', f.id, f.provisionalPer100g, issues, 'provisionalPer100g');
      }
    } else {
      checkProfile('food', f.id, f.per100g, issues);
    }

    if (!f.sourceRef || !f.sourceRef.trim()) {
      issues.push({
        severity: 'error',
        recordType: 'food',
        recordId: f.id,
        code: 'MISSING_SOURCE_REF',
        message: 'Food is missing sourceRef.',
      });
    }

    if (f.rawCookedPairId && !foodIds.has(f.rawCookedPairId)) {
      const existsAnywhere = foods.some((other) => other.id === f.rawCookedPairId);
      if (!existsAnywhere) {
        issues.push({
          severity: 'error',
          recordType: 'food',
          recordId: f.id,
          code: 'BROKEN_PAIR_ID',
          message: `rawCookedPairId "${f.rawCookedPairId}" does not resolve to an existing food.`,
        });
      }
    }
  }

  const diseaseIssues = validateDiseaseGuides(DISEASE_GUIDES, dishes, foods);
  issues.push(...diseaseIssues);

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  return {
    valid: errors.length === 0,
    totalDishes: dishes.length,
    totalFoods: foods.length,
    totalConditions: DISEASE_GUIDES.length,
    errors,
    warnings,
  };
}

const UNSAFE_CLINICAL_CLAIM_RE =
  /\b(guaranteed cure|cures?\s+(the\s+)?disease|stop\s+(taking\s+)?your\s+medication|discontinue\s+insulin|replace\s+your\s+medication|remplace\s+(vos|les)\s+m[ée]dicaments|arr[êe]tez\s+votre\s+traitement|يشفي\s+نهائياً|توقف\s+عن\s+الدواء)\b/i;

const WORDING_QUALITY_EN_RE =
  /\b(ideal|perfect|zero|virtually|completely|always|never|prevents?|miracle|detox|boosts?\s+immunity|protective|lycopene|endothelial|lowers?\s+cholesterol|100%)\b/i;
const WORDING_QUALITY_FR_RE =
  /\b(id[ée]al\w*|parfait\w*|z[ée]ro|quasi(?:ment)?|compl[èe]tement|toujours|jamais|pr[ée]vient|miracle|d[ée]tox\w*|booste\w*|protect\w*|lycop[èe]ne|endoth[ée]l\w*|baisse\s+le\s+cholest[ée]rol)\b/i;
const WORDING_QUALITY_AR_RE =
  /(?:^|[\s،.(])(مثالي\S*|تامة|صفر|شبه\s+خال\S*|تماماً|نهائياً|دائماً|أبداً|يمنع|تمنع|معجز\S*|ليكوبين\S*|يخفض\s+الكوليسترول)(?=$|[\s،.)])/;

function checkTrilingualWordingQuality(
  issues: DataValidationIssue[],
  guideId: string,
  fieldPath: string,
  text: { en?: string; fr?: string; ar?: string } | undefined
): void {
  if (!text) return;
  const checks: [string, string | undefined, RegExp][] = [
    ['en', text.en, WORDING_QUALITY_EN_RE],
    ['fr', text.fr, WORDING_QUALITY_FR_RE],
    ['ar', text.ar, WORDING_QUALITY_AR_RE],
  ];
  for (const [locale, val, regex] of checks) {
    if (!val || isAllowListedWording(val)) continue;
    const m = val.match(regex);
    if (m) {
      issues.push({
        severity: 'warning',
        recordType: 'condition',
        recordId: guideId,
        code: 'WORDING_QUALITY',
        message: `Field "${fieldPath}" (${locale}) uses absolutist or unhedged wording ("${m[1] ?? m[0]}"); soften or hedge unless backed by a cited quantitative source.`,
      });
    }
  }
}

export function validateDiseaseGuides(
  guides: DiseaseGuide[],
  dishes: AlgerianDish[] = [...ALGERIAN_DISHES, ...ALGERIAN_ENCYCLOPEDIA_DISHES],
  foods: FoodItem[] = [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS]
): DataValidationIssue[] {
  const issues: DataValidationIssue[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const dishIds = new Set(dishes.map((d) => d.id));
  const foodIds = new Set(foods.map((f) => f.id));
  const guideIds = new Set<string>();

  for (const g of guides) {
    if (guideIds.has(g.id)) {
      issues.push({
        severity: 'error',
        recordType: 'condition',
        recordId: g.id,
        code: 'DUPLICATE_GUIDE_ID',
        message: `Duplicate disease guide ID "${g.id}".`,
      });
    }
    guideIds.add(g.id);

    for (const field of ['name', 'shortName', 'summary', 'whenToSeeADoctor'] as const) {
      const text = g[field];
      if (!text.en.trim() || !text.fr.trim() || !text.ar.trim()) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'MISSING_LOCALE_TEXT',
          message: `Guide ${field} must include non-empty EN, FR, and AR translations.`,
        });
      }
      if (
        UNSAFE_CLINICAL_CLAIM_RE.test(text.en) ||
        UNSAFE_CLINICAL_CLAIM_RE.test(text.fr) ||
        UNSAFE_CLINICAL_CLAIM_RE.test(text.ar)
      ) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'UNSAFE_CLINICAL_CLAIM',
          message: `Guide ${field} contains disallowed medical cure or stop-medication directive.`,
        });
      }
      checkTrilingualWordingQuality(issues, g.id, field, text);
    }
    if (g.ramadanNote) {
      checkTrilingualWordingQuality(issues, g.id, 'ramadanNote', g.ramadanNote);
    }
    g.generalTips.forEach((tip, idx) => {
      checkTrilingualWordingQuality(issues, g.id, `generalTips[${idx}]`, tip);
    });

    if (!Array.isArray(g.sources) || g.sources.length === 0) {
      issues.push({
        severity: 'error',
        recordType: 'condition',
        recordId: g.id,
        code: 'MISSING_GUIDE_SOURCES',
        message: 'Disease guide must include at least one public organizational guideline source.',
      });
    } else {
      for (const src of g.sources) {
        if (!src.organization.trim() || !src.topic.trim()) {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'INCOMPLETE_GUIDE_SOURCE',
            message: 'Every guide source must specify both organization and topic.',
          });
        }
        if (src.url !== undefined) {
          let parsedUrl: URL | null = null;
          try {
            parsedUrl = new URL(src.url);
          } catch {
            parsedUrl = null;
          }
          if (!parsedUrl || parsedUrl.protocol !== 'https:') {
            issues.push({
              severity: 'error',
              recordType: 'condition',
              recordId: g.id,
              code: 'INVALID_SOURCE_URL',
              message: `Guide source URL "${src.url}" must be a valid https:// URL.`,
            });
          } else {
            const pathClean = parsedUrl.pathname.replace(/\/+$/, '').toLowerCase();
            if (
              !pathClean ||
              pathClean === '/guidelines' ||
              pathClean === '/publications' ||
              pathClean === '/care' ||
              pathClean === '/professionals/guidelines' ||
              pathClean === '/guidelines-home/espen-guidelines'
            ) {
              issues.push({
                severity: 'warning',
                recordType: 'condition',
                recordId: g.id,
                code: 'GENERIC_SOURCE_URL',
                message: `Guide source URL "${src.url}" appears to be a generic portal rather than a specific document; remove url or cite the exact guideline document.`,
              });
            }
          }
        }
      }
      if (!g.sources.some((s) => s.verified === true)) {
        issues.push({
          severity: 'warning',
          recordType: 'condition',
          recordId: g.id,
          code: 'UNVERIFIED_GUIDE_SOURCES',
          message: 'Guide has no sources marked verified: true yet; clinical human verification is required.',
        });
      }
    }

    if (g.evidenceStatus === 'clinically_reviewed' && !g.review) {
      issues.push({
        severity: 'error',
        recordType: 'condition',
        recordId: g.id,
        code: 'REVIEW_STATUS_WITHOUT_SIGN_OFF',
        message: 'Guide marked clinically_reviewed without a valid review record.',
      });
    }

    if (g.review) {
      if (!findExpertReviewer(g.review.reviewerId)) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'INVALID_REVIEWER',
          message: `Guide reviewerId "${g.review.reviewerId}" is not in EXPERT_REVIEWERS allow-list.`,
        });
      }
      if (!isValidIsoDate(g.review.reviewedAt) || g.review.reviewedAt > todayIso) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'FUTURE_REVIEW_DATE',
          message: `Guide reviewedAt "${g.review.reviewedAt}" must be valid YYYY-MM-DD on or before ${todayIso}.`,
        });
      }
    }

    const hasRamadanNote = Boolean(
      g.ramadanNote?.en?.trim() && g.ramadanNote?.fr?.trim() && g.ramadanNote?.ar?.trim()
    );
    const hasRamadanNa = Boolean(
      g.ramadanNotApplicable?.en?.trim() &&
      g.ramadanNotApplicable?.fr?.trim() &&
      g.ramadanNotApplicable?.ar?.trim()
    );
    if (!hasRamadanNote && !hasRamadanNa) {
      issues.push({
        severity: 'error',
        recordType: 'condition',
        recordId: g.id,
        code: 'MISSING_RAMADAN_NOTE',
        message: 'Guide must provide EN/FR/AR ramadanNote or explicit EN/FR/AR ramadanNotApplicable explanation.',
      });
    } else if (g.ramadanNotApplicable) {
      checkTrilingualWordingQuality(issues, g.id, 'ramadanNotApplicable', g.ramadanNotApplicable);
    }

    const bucketsToCheck = g.variants && g.variants.length > 0
      ? g.variants.map((v) => ({
          variantId: v.id,
          allowed: v.allowed.filter((i) => !i.archived).length,
          moderate: v.moderate.filter((i) => !i.archived).length,
          avoid: v.avoid.filter((i) => !i.archived).length,
        }))
      : [
          {
            variantId: 'default',
            allowed: (g.allowed ?? []).filter((i) => !i.archived).length,
            moderate: (g.moderate ?? []).filter((i) => !i.archived).length,
            avoid: (g.avoid ?? []).filter((i) => !i.archived).length,
          },
        ];

    for (const bucket of bucketsToCheck) {
      if (bucket.allowed < 10 || bucket.moderate < 6 || bucket.avoid < 8) {
        issues.push({
          severity: 'warning',
          recordType: 'condition',
          recordId: g.id,
          code: 'GUIDE_LOW_ITEM_COUNT',
          message: `Guide "${g.id}" (${bucket.variantId}) has ${bucket.allowed}/${bucket.moderate}/${bucket.avoid} items; target minimum is 10/6/8 (allowed/moderate/avoid).`,
        });
      }
    }

    const entries = getAllGuideItems(g);
    const seenItemIdsByVariant = new Map<string, Set<string>>();
    const seenFoodIdsByVariant = new Map<string, Set<string>>();
    const seenDishIdsByVariant = new Map<string, Set<string>>();

    for (const { variantId, item } of entries) {
      if (!seenItemIdsByVariant.has(variantId)) seenItemIdsByVariant.set(variantId, new Set());
      if (!seenFoodIdsByVariant.has(variantId)) seenFoodIdsByVariant.set(variantId, new Set());
      if (!seenDishIdsByVariant.has(variantId)) seenDishIdsByVariant.set(variantId, new Set());

      const idSet = seenItemIdsByVariant.get(variantId)!;
      if (idSet.has(item.id)) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'DUPLICATE_ITEM_ID',
          message: `Duplicate item id "${item.id}" in variant "${variantId}".`,
        });
      }
      idSet.add(item.id);

      if (
        !item.label.en.trim() ||
        !item.label.fr.trim() ||
        !item.label.ar.trim() ||
        !item.reason.en.trim() ||
        !item.reason.fr.trim() ||
        !item.reason.ar.trim()
      ) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'MISSING_ITEM_LOCALE',
          message: `Item "${item.id}" (${variantId}) is missing EN, FR, or AR label/reason.`,
        });
      }

      if (item.label.en.trim().length > 80) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'ITEM_LABEL_TOO_LONG',
          message: `Item "${item.id}" English label (${item.label.en.trim().length} chars) exceeds 80 characters.`,
        });
      }

      if (/\s(&|and)\s|[,/;]/i.test(item.label.en)) {
        issues.push({
          severity: 'warning',
          recordType: 'condition',
          recordId: g.id,
          code: 'BUNDLED_ITEM_LABEL',
          message: `Item "${item.id}" label ("${item.label.en}") looks bundled (contains &, "and", comma, slash, or semicolon); prefer one food per item.`,
        });
      }

      if (
        UNSAFE_CLINICAL_CLAIM_RE.test(item.reason.en) ||
        UNSAFE_CLINICAL_CLAIM_RE.test(item.reason.fr) ||
        UNSAFE_CLINICAL_CLAIM_RE.test(item.reason.ar)
      ) {
        issues.push({
          severity: 'error',
          recordType: 'condition',
          recordId: g.id,
          code: 'UNSAFE_CLINICAL_CLAIM',
          message: `Item "${item.id}" reason contains disallowed medical claim phrasing.`,
        });
      }
      checkTrilingualWordingQuality(issues, g.id, `${variantId}.${item.id}.label`, item.label);
      checkTrilingualWordingQuality(issues, g.id, `${variantId}.${item.id}.reason`, item.reason);
      if (item.portionNote) {
        checkTrilingualWordingQuality(issues, g.id, `${variantId}.${item.id}.portionNote`, item.portionNote);
      }

      if (item.foodId) {
        if (!foodIds.has(item.foodId)) {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'BROKEN_FOOD_REF',
            message: `Item "${item.id}" references unknown foodId "${item.foodId}".`,
          });
        }
        const fSet = seenFoodIdsByVariant.get(variantId)!;
        if (fSet.has(item.foodId)) {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'DUPLICATE_FOOD_IN_VARIANT',
            message: `foodId "${item.foodId}" appears more than once in variant "${variantId}".`,
          });
        }
        fSet.add(item.foodId);
      }

      if (item.dishId) {
        if (!dishIds.has(item.dishId)) {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'BROKEN_DISH_REF',
            message: `Item "${item.id}" references unknown dishId "${item.dishId}".`,
          });
        }
        const dSet = seenDishIdsByVariant.get(variantId)!;
        if (dSet.has(item.dishId)) {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'DUPLICATE_DISH_IN_VARIANT',
            message: `dishId "${item.dishId}" appears more than once in variant "${variantId}".`,
          });
        }
        dSet.add(item.dishId);
      }
    }

    // Phase 1: Algerian staple coverage & conflict checks per variant
    const checkOmittedMap = (
      map: Partial<Record<AlgerianStapleId, { en?: string; fr?: string; ar?: string }>> | undefined,
      scopeLabel: string
    ) => {
      if (!map) return;
      for (const [k, reason] of Object.entries(map)) {
        if (!(k in ALGERIAN_STAPLE_MAP)) {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'INVALID_OMITTED_STAPLE',
            message: `Unknown staple id "${k}" in omittedStaples (${scopeLabel}).`,
          });
        } else if (!reason?.en?.trim() || !reason?.fr?.trim() || !reason?.ar?.trim()) {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'INVALID_OMITTED_STAPLE',
            message: `Omitted staple "${k}" (${scopeLabel}) must provide non-empty EN, FR, and AR explanations.`,
          });
        } else {
          checkTrilingualWordingQuality(issues, g.id, `${scopeLabel}.omittedStaples.${k}`, reason);
        }
      }
    };

    checkOmittedMap(g.omittedStaples, 'guide');

    const variantBuckets = g.variants && g.variants.length > 0
      ? g.variants.map((v) => ({
          variantId: v.id,
          allowed: v.allowed.filter((i) => !i.archived),
          moderate: v.moderate.filter((i) => !i.archived),
          avoid: v.avoid.filter((i) => !i.archived),
          omittedStaples: v.omittedStaples,
        }))
      : [
          {
            variantId: 'default',
            allowed: (g.allowed ?? []).filter((i) => !i.archived),
            moderate: (g.moderate ?? []).filter((i) => !i.archived),
            avoid: (g.avoid ?? []).filter((i) => !i.archived),
            omittedStaples: undefined,
          },
        ];

    const FORM_DISTINCTION_RE =
      /\b(whole|juice|cherbet|sweetened|unsweetened|sugar|fried|boiled|baked|skinless|lean|soaked|raw|pasteurized|certified|low[- ]sodium|salted|brined|fresh|canned|dried|white|whole[- ]wheat|strong|weak)\b/i;

    for (const vb of variantBuckets) {
      checkOmittedMap(vb.omittedStaples, vb.variantId);
      const mergedOmitted = { ...(g.omittedStaples ?? {}), ...(vb.omittedStaples ?? {}) };
      const coveredStaples = new Set<AlgerianStapleId>();
      const allowedByStaple = new Map<AlgerianStapleId, DiseaseGuideItem[]>();
      const avoidByStaple = new Map<AlgerianStapleId, DiseaseGuideItem[]>();

      for (const item of vb.allowed) {
        for (const sid of inferItemStapleIds(item)) {
          coveredStaples.add(sid);
          const list = allowedByStaple.get(sid) ?? [];
          list.push(item);
          allowedByStaple.set(sid, list);
        }
      }
      for (const item of vb.moderate) {
        for (const sid of inferItemStapleIds(item)) {
          coveredStaples.add(sid);
        }
      }
      for (const item of vb.avoid) {
        for (const sid of inferItemStapleIds(item)) {
          coveredStaples.add(sid);
          const list = avoidByStaple.get(sid) ?? [];
          list.push(item);
          avoidByStaple.set(sid, list);
        }
      }

      for (const [sid, allowedItems] of allowedByStaple.entries()) {
        const avoidItems = avoidByStaple.get(sid);
        if (!avoidItems) continue;
        for (const al of allowedItems) {
          for (const av of avoidItems) {
            const sameLinkedFood = Boolean(al.foodId && av.foodId && al.foodId === av.foodId);
            const sameLinkedDish = Boolean(al.dishId && av.dishId && al.dishId === av.dishId);
            const distinctLinkedRecord = Boolean(
              (al.foodId && av.foodId && al.foodId !== av.foodId) ||
              (al.dishId && av.dishId && al.dishId !== av.dishId)
            );
            const hasPrepDistinction =
              FORM_DISTINCTION_RE.test(al.label.en) || FORM_DISTINCTION_RE.test(av.label.en);
            if (sameLinkedFood || sameLinkedDish || (!distinctLinkedRecord && !hasPrepDistinction)) {
              issues.push({
                severity: 'error',
                recordType: 'condition',
                recordId: g.id,
                code: 'CONFLICTING_STAPLE_LEVEL',
                message: `Staple "${sid}" in "${g.id}" (${vb.variantId}) appears in both allowed ("${al.id}") and avoid ("${av.id}") without a distinct food/preparation distinction.`,
              });
            }
          }
        }
      }

      for (const staple of ALGERIAN_STAPLES) {
        if (coveredStaples.has(staple.id)) continue;
        const omitReason = mergedOmitted[staple.id];
        const hasOmit = Boolean(omitReason?.en?.trim() && omitReason?.fr?.trim() && omitReason?.ar?.trim());
        if (hasOmit) continue;
        if (g.category === 'renal') {
          issues.push({
            severity: 'error',
            recordType: 'condition',
            recordId: g.id,
            code: 'MISSING_RENAL_STAPLE',
            message: `Renal guide "${g.id}" (${vb.variantId}) omits staple "${staple.id}" (${staple.label.en}) and lacks an omittedStaples note.`,
          });
        } else {
          issues.push({
            severity: 'warning',
            recordType: 'condition',
            recordId: g.id,
            code: 'MISSING_STAPLE_COVERAGE',
            message: `Guide "${g.id}" (${vb.variantId}) does not cover staple "${staple.id}" (${staple.label.en}) and lacks an omittedStaples note.`,
          });
        }
      }
    }
  }

  return issues;
}

export function validateAllNutritionData(): DataValidationReport {
  return validateNutritionCatalog(
    [...ALGERIAN_DISHES, ...ALGERIAN_ENCYCLOPEDIA_DISHES],
    [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS]
  );
}

export interface CoverageStat {
  count: number;
  total: number;
  pct: number;
}

export interface CatalogCompletenessMatrix {
  totalDishes: number;
  totalFoods: number;
  totalRecords: number;
  originCounts: Record<NutritionDataOrigin, number>;
  originCoverage: Record<NutritionDataOrigin, CoverageStat>;
  nutrientCoverage: Record<NutrientKey, CoverageStat>;
  sourceMetadata: CoverageStat;
  reviewAttestation: CoverageStat;
  dishRecipeIngredients: CoverageStat;
  dishSaltAssumption: CoverageStat;
  dishSodiumRange: CoverageStat;
  unconfirmedSpecs: { id: string; nameEn: string; specificationEn: string }[];
  researchPendingRecords: { kind: 'dish' | 'food'; id: string; nameEn: string }[];
}

function pct(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 1000) / 10;
}

export function computeCatalogCompletenessMatrix(
  dishes: AlgerianDish[],
  foods: FoodItem[]
): CatalogCompletenessMatrix {
  const totalDishes = dishes.length;
  const totalFoods = foods.length;
  const totalRecords = totalDishes + totalFoods;

  const originCounts: Record<NutritionDataOrigin, number> = {
    reference_table: 0,
    laboratory_measured: 0,
    ingredient_calculated: 0,
    estimated: 0,
    research_needed: 0,
  };

  for (const d of dishes) {
    const origin = d.dataOrigin ?? 'estimated';
    originCounts[origin] += 1;
  }
  for (const f of foods) {
    const origin = f.dataOrigin ?? 'reference_table';
    originCounts[origin] += 1;
  }

  const originCoverage = {} as Record<NutritionDataOrigin, CoverageStat>;
  for (const origin of VALID_ORIGINS) {
    originCoverage[origin] = {
      count: originCounts[origin],
      total: totalRecords,
      pct: pct(originCounts[origin], totalRecords),
    };
  }

  const nutrientCoverage = {} as Record<NutrientKey, CoverageStat>;
  for (const key of ALL_NUTRIENT_KEYS) {
    let nonNull = 0;
    for (const d of dishes) {
      if (d.dataOrigin !== 'research_needed' && d.per100g[key] !== null) nonNull += 1;
    }
    for (const f of foods) {
      if (f.dataOrigin !== 'research_needed' && f.per100g[key] !== null) nonNull += 1;
    }
    nutrientCoverage[key] = {
      count: nonNull,
      total: totalRecords,
      pct: pct(nonNull, totalRecords),
    };
  }

  let sourceCount = 0;
  let reviewCount = 0;
  let recipeCount = 0;
  let saltCount = 0;
  let naRangeCount = 0;
  const unconfirmedSpecs: { id: string; nameEn: string; specificationEn: string }[] = [];
  const researchPendingRecords: { kind: 'dish' | 'food'; id: string; nameEn: string }[] = [];

  for (const d of dishes) {
    if (d.source?.name?.trim() && (d.source.id?.trim() || d.source.fdcId?.trim() || d.source.url?.trim())) {
      sourceCount += 1;
    }
    if (d.review?.reviewerId && findExpertReviewer(d.review.reviewerId)) {
      reviewCount += 1;
    }
    if ((d.ingredients && d.ingredients.length > 0) || (d.assumedRecipe?.ingredients && d.assumedRecipe.ingredients.length > 0)) {
      recipeCount += 1;
    }
    if (d.saltAssumption) {
      saltCount += 1;
    }
    if (d.nutrientRanges?.sodiumMg) {
      naRangeCount += 1;
    }
    if (d.dataOrigin === 'research_needed') {
      researchPendingRecords.push({ kind: 'dish', id: d.id, nameEn: d.name.en });
    }
  }

  for (const f of foods) {
    if (f.source?.name?.trim() && (f.source.id?.trim() || f.source.fdcId?.trim() || f.source.url?.trim())) {
      sourceCount += 1;
    }
    if (f.review?.reviewerId && findExpertReviewer(f.review.reviewerId)) {
      reviewCount += 1;
    }
    if (f.specificationConfirmed === false) {
      unconfirmedSpecs.push({
        id: f.id,
        nameEn: f.name.en,
        specificationEn: f.specification?.en ?? 'Unconfirmed source mapping',
      });
    }
    if (f.dataOrigin === 'research_needed') {
      researchPendingRecords.push({ kind: 'food', id: f.id, nameEn: f.name.en });
    }
  }

  return {
    totalDishes,
    totalFoods,
    totalRecords,
    originCounts,
    originCoverage,
    nutrientCoverage,
    sourceMetadata: { count: sourceCount, total: totalRecords, pct: pct(sourceCount, totalRecords) },
    reviewAttestation: { count: reviewCount, total: totalRecords, pct: pct(reviewCount, totalRecords) },
    dishRecipeIngredients: { count: recipeCount, total: totalDishes, pct: pct(recipeCount, totalDishes) },
    dishSaltAssumption: { count: saltCount, total: totalDishes, pct: pct(saltCount, totalDishes) },
    dishSodiumRange: { count: naRangeCount, total: totalDishes, pct: pct(naRangeCount, totalDishes) },
    unconfirmedSpecs,
    researchPendingRecords,
  };
}

export function computeAllCatalogCompletenessMatrix(): CatalogCompletenessMatrix {
  return computeCatalogCompletenessMatrix(
    [...ALGERIAN_DISHES, ...ALGERIAN_ENCYCLOPEDIA_DISHES],
    [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS]
  );
}

