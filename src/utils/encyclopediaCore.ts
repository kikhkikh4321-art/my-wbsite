import { ALGERIAN_DISHES } from '../data/algerianDishes.ts';
import { FOOD_COMPOSITION_DB } from '../data/foodComposition.ts';
import type {
  AlgerianDish,
  ApprovalStatus,
  EncyclopediaRecordOverride,
  EncyclopediaStats,
  FoodCategory,
  FoodItem,
  FoodState,
  NullableNutrientProfile,
  NutrientKey,
  NutritionDataOrigin,
} from '../types/nutrition.ts';
import { NULL_NUTRIENT_PROFILE } from './recipeMath.ts';

export { NULL_NUTRIENT_PROFILE };

export const BASELINE_DISH_IDS = new Set(ALGERIAN_DISHES.map((d) => d.id));
export const BASELINE_FOOD_IDS = new Set(FOOD_COMPOSITION_DB.map((f) => f.id));

const VALID_ORIGINS: Set<NutritionDataOrigin> = new Set([
  'reference_table',
  'laboratory_measured',
  'ingredient_calculated',
  'estimated',
  'research_needed',
]);

function normalizeNullableProfile(
  partial: Partial<NullableNutrientProfile>
): NullableNutrientProfile {
  return {
    ...NULL_NUTRIENT_PROFILE,
    ...partial,
  };
}

function maskResearchProfile(
  origin: NutritionDataOrigin,
  per100g: NullableNutrientProfile,
  existingProvisional?: Partial<NullableNutrientProfile>
): { per100g: NullableNutrientProfile; provisionalPer100g?: NullableNutrientProfile } {
  const normalizedExisting = existingProvisional
    ? normalizeNullableProfile(existingProvisional)
    : undefined;
  if (origin === 'research_needed') {
    const hasNumbers = Object.values(per100g).some((v) => v !== null);
    return {
      per100g: { ...NULL_NUTRIENT_PROFILE },
      provisionalPer100g: normalizedExisting ?? (hasNumbers ? { ...per100g } : undefined),
    };
  }
  return {
    per100g,
    provisionalPer100g: normalizedExisting,
  };
}

export function applyDishOverride(
  dish: AlgerianDish,
  override?: EncyclopediaRecordOverride
): AlgerianDish {
  if (!override) {
    const origin = dish.dataOrigin ?? 'estimated';
    const masked = maskResearchProfile(origin, dish.per100g, dish.provisionalPer100g);
    return {
      ...dish,
      dataOrigin: origin,
      per100g: masked.per100g,
      provisionalPer100g: masked.provisionalPer100g,
      nutrientRanges: origin === 'research_needed' ? undefined : dish.nutrientRanges,
      requiresResearch:
        origin === 'research_needed' || Object.values(masked.per100g).some((v) => v === null),
    };
  }
  const mergedProfile: NullableNutrientProfile = {
    ...dish.per100g,
    ...(override.per100g ?? {}),
  };
  const nextOrigin: NutritionDataOrigin = override.dataOrigin ?? dish.dataOrigin ?? 'estimated';
  const masked = maskResearchProfile(
    nextOrigin,
    mergedProfile,
    override.provisionalPer100g ?? dish.provisionalPer100g
  );
  const hasMissing = Object.values(masked.per100g).some((v) => v === null);
  return {
    ...dish,
    per100g: masked.per100g,
    provisionalPer100g: masked.provisionalPer100g,
    nutrientRanges: nextOrigin === 'research_needed' ? undefined : dish.nutrientRanges,
    servingSizeG: override.servingSizeG ?? dish.servingSizeG,
    dataSource: override.sourceRef ?? dish.dataSource,
    source: override.source ?? dish.source,
    saltAssumption: override.saltAssumption ?? dish.saltAssumption,
    assumedRecipe: override.assumedRecipe ?? dish.assumedRecipe,
    dataOrigin: nextOrigin,
    review: override.review ?? dish.review,
    requiresResearch: hasMissing || nextOrigin === 'research_needed',
  };
}

export function applyFoodOverride(
  food: FoodItem,
  override?: EncyclopediaRecordOverride
): FoodItem {
  if (!override) {
    const origin = food.dataOrigin ?? 'reference_table';
    const masked = maskResearchProfile(origin, food.per100g, food.provisionalPer100g);
    return {
      ...food,
      dataOrigin: origin,
      per100g: masked.per100g,
      provisionalPer100g: masked.provisionalPer100g,
      nutrientRanges: origin === 'research_needed' ? undefined : food.nutrientRanges,
      requiresResearch:
        origin === 'research_needed' || Object.values(masked.per100g).some((v) => v === null),
    };
  }
  const mergedProfile: NullableNutrientProfile = {
    ...food.per100g,
    ...(override.per100g ?? {}),
  };
  const nextOrigin: NutritionDataOrigin =
    override.dataOrigin ?? food.dataOrigin ?? 'reference_table';
  const masked = maskResearchProfile(
    nextOrigin,
    mergedProfile,
    override.provisionalPer100g ?? food.provisionalPer100g
  );
  const hasMissing = Object.values(masked.per100g).some((v) => v === null);
  return {
    ...food,
    per100g: masked.per100g,
    provisionalPer100g: masked.provisionalPer100g,
    nutrientRanges: nextOrigin === 'research_needed' ? undefined : food.nutrientRanges,
    defaultServingG: override.servingSizeG ?? food.defaultServingG,
    sourceRef: override.sourceRef ?? food.sourceRef,
    source: override.source ?? food.source,
    specification: override.specification ?? food.specification,
    specificationConfirmed: override.specificationConfirmed ?? food.specificationConfirmed,
    dataOrigin: nextOrigin,
    review: override.review ?? food.review,
    requiresResearch: hasMissing || nextOrigin === 'research_needed',
  };
}

export function buildUnifiedDishesFromSources(
  encyclopediaDishes: AlgerianDish[],
  customDishes: AlgerianDish[] = [],
  approvalOverrides: Record<string, ApprovalStatus> = {},
  recordOverrides: Record<string, EncyclopediaRecordOverride> = {}
): AlgerianDish[] {
  const baselineIds = new Set(ALGERIAN_DISHES.map((d) => d.id));
  const combined = [...ALGERIAN_DISHES, ...encyclopediaDishes, ...customDishes];
  const seen = new Set<string>();

  return combined
    .filter((d) => {
      if (seen.has(d.id)) return false;
      seen.add(d.id);
      return true;
    })
    .map((d) => {
      const ov = recordOverrides[`dish:${d.id}`];
      const updated = applyDishOverride(d, ov);
      const isBaseline = d.isBaseline ?? baselineIds.has(d.id);
      return {
        ...updated,
        isBaseline,
        dataOrigin: updated.dataOrigin ?? 'estimated',
        approvalStatus: approvalOverrides[`dish:${d.id}`] ?? updated.approvalStatus ?? 'approved',
      };
    });
}

export function buildUnifiedFoodsFromSources(
  encyclopediaFoods: FoodItem[],
  customFoods: FoodItem[] = [],
  approvalOverrides: Record<string, ApprovalStatus> = {},
  recordOverrides: Record<string, EncyclopediaRecordOverride> = {}
): FoodItem[] {
  const baselineIds = new Set(FOOD_COMPOSITION_DB.map((f) => f.id));
  const combined = [...FOOD_COMPOSITION_DB, ...encyclopediaFoods, ...customFoods];
  const seen = new Set<string>();

  return combined
    .filter((f) => {
      if (seen.has(f.id)) return false;
      seen.add(f.id);
      return true;
    })
    .map((f) => {
      const ov = recordOverrides[`food:${f.id}`];
      const updated = applyFoodOverride(f, ov);
      const isBaseline = f.isBaseline ?? baselineIds.has(f.id);
      return {
        ...updated,
        isBaseline,
        dataOrigin: updated.dataOrigin ?? 'reference_table',
        approvalStatus: approvalOverrides[`food:${f.id}`] ?? updated.approvalStatus ?? 'approved',
      };
    });
}

const DISH_CATEGORY_TO_FOOD: Record<AlgerianDish['category'], FoodCategory> = {
  couscous: 'cereals',
  tajine_stew: 'prepared_dishes',
  soup: 'prepared_dishes',
  legume_dish: 'legumes',
  flatbread_pastry: 'breads_pastries',
  bread_dough: 'breads_pastries',
  regional_dish: 'prepared_dishes',
  dessert: 'desserts',
  traditional_drink: 'beverages',
};

export function dishToFoodItem(dish: AlgerianDish): FoodItem {
  const origin: NutritionDataOrigin = dish.dataOrigin ?? 'estimated';
  const masked = maskResearchProfile(origin, dish.per100g, dish.provisionalPer100g);
  return {
    id: `dish-food-${dish.id}`,
    linkedDishId: dish.id,
    name: dish.name,
    alternativeNames: dish.alternativeNames,
    region: dish.region,
    originNote: dish.originNote,
    category: DISH_CATEGORY_TO_FOOD[dish.category] ?? 'prepared_dishes',
    state: dish.preparationState,
    stateDetail:
      dish.preparationState === 'cooked'
        ? {
            en: 'Prepared Algerian encyclopedia dish',
            fr: 'Plat algérien préparé (encyclopédie)',
            ar: 'طبق جزائري محضر (من الموسوعة)',
          }
        : {
            en: 'Unheated / raw encyclopedia preparation',
            fr: 'Préparation crue (encyclopédie)',
            ar: 'تحضير غير مطهو (من الموسوعة)',
          },
    defaultServingG: dish.servingSizeG,
    servingLabel: dish.servingLabel,
    sourceRef: dish.dataSource,
    source: dish.source,
    sourceUrl: dish.sourceUrl,
    review: dish.review,
    dataOrigin: origin,
    approvalStatus: dish.approvalStatus ?? 'approved',
    requiresResearch: dish.requiresResearch ?? origin === 'research_needed',
    isBaseline: dish.isBaseline,
    per100g: masked.per100g,
    provisionalPer100g: masked.provisionalPer100g,
    nutrientRanges: origin === 'research_needed' ? undefined : dish.nutrientRanges,
    extendedNutrients: dish.extendedNutrients,
    moistureYieldNote: dish.cookingMethod,
  };
}

export function computeEncyclopediaStats(
  dishes: AlgerianDish[],
  foods: FoodItem[]
): EncyclopediaStats {
  const combined = [
    ...dishes.map((d) => ({
      dataOrigin: d.dataOrigin ?? ('estimated' as NutritionDataOrigin),
      approvalStatus: d.approvalStatus ?? 'approved',
      isBaseline: Boolean(d.isBaseline),
      requiresResearch: Boolean(d.requiresResearch),
    })),
    ...foods.map((f) => ({
      dataOrigin: f.dataOrigin ?? ('reference_table' as NutritionDataOrigin),
      approvalStatus: f.approvalStatus ?? 'approved',
      isBaseline: Boolean(f.isBaseline),
      requiresResearch: Boolean(f.requiresResearch),
    })),
  ];

  const existingDishesPreserved = dishes.filter((d) => d.isBaseline).length;
  const existingFoodsPreserved = foods.filter((f) => f.isBaseline).length;
  const existingPreservedCount = existingDishesPreserved + existingFoodsPreserved;
  const totalCatalogCount = combined.length;
  const newRecordsAdded = Math.max(0, totalCatalogCount - existingPreservedCount);

  const referenceTableCount = combined.filter(
    (c) => c.dataOrigin === 'reference_table'
  ).length;
  const verifiedLabCount = combined.filter(
    (c) => c.dataOrigin === 'laboratory_measured'
  ).length;
  const calculatedOrEstimatedCount = combined.filter(
    (c) => c.dataOrigin === 'ingredient_calculated' || c.dataOrigin === 'estimated'
  ).length;
  const researchNeededCount = combined.filter(
    (c) => c.dataOrigin === 'research_needed' || c.requiresResearch
  ).length;
  const pendingReviewCount = combined.filter(
    (c) => c.approvalStatus === 'pending_review'
  ).length;

  return {
    existingPreservedCount,
    existingDishesPreserved,
    existingFoodsPreserved,
    newRecordsAdded,
    totalCatalogCount,
    referenceTableCount,
    verifiedLabCount,
    calculatedOrEstimatedCount,
    researchNeededCount,
    pendingReviewCount,
  };
}

/** Normalize Latin/French/Arabic/Darija text & numbers (3->a/ain, 7->h, 9->q, ch->sh, ou->u) for duplicate detection */
export function normalizeFoodTerm(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/3/g, 'h')
    .replace(/7/g, 'h')
    .replace(/9/g, 'q')
    .replace(/kh/g, 'x')
    .replace(/gh/g, 'g')
    .replace(/ch|sh/g, 's')
    .replace(/ou|oo/g, 'u')
    .replace(/ee|ea/g, 'i')
    .replace(/aa/g, 'a')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface DuplicateMatch {
  kind: 'dish' | 'food';
  id: string;
  nameEn: string;
  nameFr: string;
  nameAr: string;
  matchedTerm: string;
  matchType: 'exact_name' | 'alias_similarity';
}

export interface DuplicateCheckResult {
  status: 'unique' | 'exact_duplicate' | 'possible_alias';
  matches: DuplicateMatch[];
}

function tokenOverlapScore(a: string, b: string): number {
  const ta = new Set(a.split(' ').filter((w) => w.length >= 3));
  const tb = new Set(b.split(' ').filter((w) => w.length >= 3));
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const w of ta) {
    if (tb.has(w)) shared += 1;
  }
  return shared / Math.max(ta.size, tb.size);
}

export function detectDuplicateFood(
  candidate: {
    nameEn?: string;
    nameFr?: string;
    nameAr?: string;
    alternativeNames?: string[];
    state?: FoodState;
  },
  existingDishes: AlgerianDish[],
  existingFoods: FoodItem[]
): DuplicateCheckResult {
  const candidateTerms = [
    candidate.nameEn ?? '',
    candidate.nameFr ?? '',
    candidate.nameAr ?? '',
    ...(candidate.alternativeNames ?? []),
  ]
    .map((s) => normalizeFoodTerm(s))
    .filter((s) => s.length >= 2);

  if (candidateTerms.length === 0) {
    return { status: 'unique', matches: [] };
  }

  const matches: DuplicateMatch[] = [];

  const scanEntry = (
    kind: 'dish' | 'food',
    id: string,
    name: { en: string; fr: string; ar: string },
    aliases: string[] | undefined,
    entryState?: FoodState
  ) => {
    // Allow raw and cooked pairs of the same food to coexist cleanly!
    if (candidate.state && entryState && candidate.state !== entryState) {
      return;
    }

    const targetPrimary = [name.en, name.fr, name.ar]
      .map(normalizeFoodTerm)
      .filter(Boolean);
    const targetAliases = (aliases ?? []).map(normalizeFoodTerm).filter(Boolean);

    // 1. Exact normalized match on primary name -> exact duplicate
    for (const ct of candidateTerms) {
      if (targetPrimary.includes(ct)) {
        matches.push({
          kind,
          id,
          nameEn: name.en,
          nameFr: name.fr,
          nameAr: name.ar,
          matchedTerm: ct,
          matchType: 'exact_name',
        });
        return;
      }
    }

    // 2. Alias match or high token similarity -> possible duplicate / alias warning
    for (const ct of candidateTerms) {
      if (targetAliases.includes(ct)) {
        matches.push({
          kind,
          id,
          nameEn: name.en,
          nameFr: name.fr,
          nameAr: name.ar,
          matchedTerm: ct,
          matchType: 'alias_similarity',
        });
        return;
      }
      for (const tp of targetPrimary) {
        if (tokenOverlapScore(ct, tp) >= 0.72) {
          matches.push({
            kind,
            id,
            nameEn: name.en,
            nameFr: name.fr,
            nameAr: name.ar,
            matchedTerm: tp,
            matchType: 'alias_similarity',
          });
          return;
        }
      }
    }
  };

  for (const d of existingDishes) {
    scanEntry('dish', d.id, d.name, d.alternativeNames, d.preparationState);
  }
  for (const f of existingFoods) {
    scanEntry('food', f.id, f.name, f.alternativeNames, f.state);
  }

  if (matches.some((m) => m.matchType === 'exact_name')) {
    return { status: 'exact_duplicate', matches };
  }
  if (matches.length > 0) {
    return { status: 'possible_alias', matches };
  }
  return { status: 'unique', matches: [] };
}

const NUTRIENT_COLUMNS: NutrientKey[] = [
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

function csvEscape(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return 'UNAVAILABLE';
  const str = String(val);
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportEncyclopediaCsv(
  dishes: AlgerianDish[],
  foods: FoodItem[]
): string {
  const header = [
    'kind',
    'id',
    'name_en',
    'name_fr',
    'name_ar',
    'alternative_names',
    'region_en',
    'category',
    'state',
    'serving_g',
    'data_origin',
    'approval_status',
    'source_ref',
    'energy_kcal',
    'protein_g',
    'carbs_g',
    'fiber_g',
    'sugar_g',
    'total_fat_g',
    'saturated_fat_g',
    'sodium_mg',
    'potassium_mg',
    'phosphorus_mg',
    'calcium_mg',
    'iron_mg',
    'vitamin_c_mg',
    'source_name',
    'source_id',
    'source_url',
    'added_salt_g',
    'salt_basis',
    'specification_confirmed',
    'sodium_range_min',
    'sodium_range_max',
  ].join(',');

  const rows: string[] = [header];

  for (const d of dishes) {
    rows.push(
      [
        csvEscape('dish'),
        csvEscape(d.id),
        csvEscape(d.name.en),
        csvEscape(d.name.fr),
        csvEscape(d.name.ar),
        csvEscape((d.alternativeNames ?? []).join(' | ')),
        csvEscape(d.region.en),
        csvEscape(d.category),
        csvEscape(d.preparationState),
        csvEscape(d.servingSizeG),
        csvEscape(d.dataOrigin ?? 'estimated'),
        csvEscape(d.approvalStatus ?? 'approved'),
        csvEscape(d.dataSource),
        ...NUTRIENT_COLUMNS.map((k) => csvEscape(d.per100g[k])),
        csvEscape(d.source?.name ?? ''),
        csvEscape(d.source?.fdcId ?? d.source?.id ?? ''),
        csvEscape(d.source?.url ?? d.sourceUrl ?? ''),
        csvEscape(d.saltAssumption?.addedSaltG ?? null),
        csvEscape(d.saltAssumption?.basis ?? ''),
        csvEscape(''),
        csvEscape(d.nutrientRanges?.sodiumMg?.min ?? null),
        csvEscape(d.nutrientRanges?.sodiumMg?.max ?? null),
      ].join(',')
    );
  }

  for (const f of foods) {
    rows.push(
      [
        csvEscape('food'),
        csvEscape(f.id),
        csvEscape(f.name.en),
        csvEscape(f.name.fr),
        csvEscape(f.name.ar),
        csvEscape((f.alternativeNames ?? []).join(' | ')),
        csvEscape(f.region?.en ?? ''),
        csvEscape(f.category),
        csvEscape(f.state),
        csvEscape(f.defaultServingG),
        csvEscape(f.dataOrigin ?? 'reference_table'),
        csvEscape(f.approvalStatus ?? 'approved'),
        csvEscape(f.sourceRef),
        ...NUTRIENT_COLUMNS.map((k) => csvEscape(f.per100g[k])),
        csvEscape(f.source?.name ?? ''),
        csvEscape(f.source?.fdcId ?? f.source?.id ?? ''),
        csvEscape(f.source?.url ?? f.sourceUrl ?? ''),
        csvEscape(null),
        csvEscape(''),
        csvEscape(f.specificationConfirmed === undefined ? '' : f.specificationConfirmed),
        csvEscape(f.nutrientRanges?.sodiumMg?.min ?? null),
        csvEscape(f.nutrientRanges?.sodiumMg?.max ?? null),
      ].join(',')
    );
  }

  return rows.join('\n');
}

export function getBlankEncyclopediaCsvTemplate(): string {
  return [
    'kind,id,name_en,name_fr,name_ar,alternative_names,region_en,category,state,serving_g,data_origin,approval_status,source_ref,energy_kcal,protein_g,carbs_g,fiber_g,sugar_g,total_fat_g,saturated_fat_g,sodium_mg,potassium_mg,phosphorus_mg,calcium_mg,iron_mg,vitamin_c_mg,source_name,source_id,source_url,added_salt_g,salt_basis,specification_confirmed,sodium_range_min,sodium_range_max',
    '"food","sample-desert-truffle","Desert Truffle (Terfass), Boiled","Terfass (Truffe du Désert), Bouilli","الترفاس مسلوق","Terfes | Terfass","Sahara & Steppe","vegetables","cooked","120","research_needed","pending_review","Needs local lab analysis","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","","","","UNAVAILABLE","","","UNAVAILABLE","UNAVAILABLE"',
  ].join('\n');
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseNullableNumber(cell: string | undefined): number | null {
  if (!cell) return null;
  const clean = cell.trim().toUpperCase();
  if (!clean || clean === 'UNAVAILABLE' || clean === 'NULL' || clean === 'NA' || clean === '-') {
    return null;
  }
  const n = Number(cell.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export interface CsvImportOutcome {
  foodsToAdd: FoodItem[];
  skippedDuplicates: { name: string; reason: string }[];
  errors: string[];
}

export function parseEncyclopediaCsv(
  csvText: string,
  existingDishes: AlgerianDish[],
  existingFoods: FoodItem[]
): CsvImportOutcome {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      foodsToAdd: [],
      skippedDuplicates: [],
      errors: ['CSV must contain a header row and at least one data row.'],
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (row: string[], name: string): string => {
    const idx = headers.indexOf(name);
    return idx >= 0 ? row[idx] ?? '' : '';
  };

  const foodsToAdd: FoodItem[] = [];
  const skippedDuplicates: { name: string; reason: string }[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const nameEn = col(cells, 'name_en');
    if (!nameEn) {
      errors.push(`Row ${i + 1}: Missing required name_en.`);
      continue;
    }
    const nameFr = col(cells, 'name_fr') || nameEn;
    const nameAr = col(cells, 'name_ar') || nameEn;
    const aliases = col(cells, 'alternative_names')
      .split(/[|;]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const stateRaw = col(cells, 'state').toLowerCase();
    const state: FoodState = stateRaw === 'raw' ? 'raw' : 'cooked';

    const dup = detectDuplicateFood(
      { nameEn, nameFr, nameAr, alternativeNames: aliases, state },
      existingDishes,
      [...existingFoods, ...foodsToAdd]
    );
    if (dup.status === 'exact_duplicate') {
      skippedDuplicates.push({
        name: nameEn,
        reason: `Exact duplicate of ${dup.matches[0]?.nameEn ?? 'existing record'}`,
      });
      continue;
    }

    const rawId = col(cells, 'id')
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '');
    const id = rawId || `csv-${nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${i}`;

    const rawOrigin = col(cells, 'data_origin').toLowerCase() as NutritionDataOrigin;
    const parsedProfile: NullableNutrientProfile = {
      energyKcal: parseNullableNumber(col(cells, 'energy_kcal')),
      proteinG: parseNullableNumber(col(cells, 'protein_g')),
      carbsG: parseNullableNumber(col(cells, 'carbs_g')),
      fiberG: parseNullableNumber(col(cells, 'fiber_g')),
      sugarG: parseNullableNumber(col(cells, 'sugar_g')),
      totalFatG: parseNullableNumber(col(cells, 'total_fat_g')),
      saturatedFatG: parseNullableNumber(col(cells, 'saturated_fat_g')),
      sodiumMg: parseNullableNumber(col(cells, 'sodium_mg')),
      potassiumMg: parseNullableNumber(col(cells, 'potassium_mg')),
      phosphorusMg: parseNullableNumber(col(cells, 'phosphorus_mg')),
      calciumMg: parseNullableNumber(col(cells, 'calcium_mg')),
      ironMg: parseNullableNumber(col(cells, 'iron_mg')),
      vitaminCMg: parseNullableNumber(col(cells, 'vitamin_c_mg')),
    };

    const hasMissing = Object.values(parsedProfile).some((v) => v === null);
    let dataOrigin: NutritionDataOrigin = VALID_ORIGINS.has(rawOrigin)
      ? rawOrigin
      : hasMissing
      ? 'research_needed'
      : 'estimated';

    if (dataOrigin === 'laboratory_measured' && hasMissing) {
      dataOrigin = 'research_needed';
    }

    const masked = maskResearchProfile(dataOrigin, parsedProfile);
    const servingG = Math.max(1, Number(col(cells, 'serving_g')) || 100);
    const categoryRaw = col(cells, 'category') as FoodCategory;
    const validCategories: FoodCategory[] = [
      'fruits',
      'vegetables',
      'cereals',
      'legumes',
      'meat',
      'fish',
      'eggs',
      'dairy',
      'oils',
      'nuts',
      'seeds',
      'spices',
      'preserved',
      'beverages',
      'packaged',
      'breads_pastries',
      'desserts',
      'prepared_dishes',
    ];
    const category: FoodCategory = validCategories.includes(categoryRaw)
      ? categoryRaw
      : 'prepared_dishes';

    const regionEn = col(cells, 'region_en');
    const sourceName = col(cells, 'source_name').trim();
    const sourceId = col(cells, 'source_id').trim();
    const sourceUrlRaw = col(cells, 'source_url').trim();
    const validSourceUrl = /^https?:\/\//i.test(sourceUrlRaw) ? sourceUrlRaw : undefined;
    const sourceMeta =
      sourceName && (sourceId || validSourceUrl)
        ? {
            name: sourceName,
            ...(sourceId ? { id: sourceId } : {}),
            ...(validSourceUrl ? { url: validSourceUrl } : {}),
          }
        : undefined;

    const specConfirmedCell = col(cells, 'specification_confirmed').trim().toLowerCase();
    const specificationConfirmed =
      specConfirmedCell === 'true'
        ? true
        : specConfirmedCell === 'false'
        ? false
        : undefined;

    const naMin = parseNullableNumber(col(cells, 'sodium_range_min'));
    const naMax = parseNullableNumber(col(cells, 'sodium_range_max'));
    const nutrientRanges =
      dataOrigin !== 'research_needed' &&
      naMin !== null &&
      naMax !== null &&
      naMax >= naMin
        ? { sodiumMg: { min: naMin, max: naMax } }
        : undefined;

    foodsToAdd.push({
      id,
      name: { en: nameEn, fr: nameFr, ar: nameAr },
      alternativeNames: aliases.length > 0 ? aliases : undefined,
      region: regionEn
        ? { en: regionEn, fr: regionEn, ar: regionEn }
        : {
            en: 'Origin not attributed (regional variant unverified)',
            fr: 'Origine non attribuée',
            ar: 'الأصل الجهوي غير منسوب دون مصدر موثق',
          },
      category,
      state,
      stateDetail: {
        en: state === 'raw' ? 'Raw / uncooked' : 'Cooked / prepared',
        fr: state === 'raw' ? 'Cru' : 'Cuit',
        ar: state === 'raw' ? 'نيء' : 'مطبوخ',
      },
      defaultServingG: servingG,
      servingLabel: {
        en: `${servingG} g serving`,
        fr: `Portion ${servingG} g`,
        ar: `حصة ${servingG} غ`,
      },
      sourceRef: col(cells, 'source_ref') || 'CSV imported catalog entry (pending reference verification)',
      ...(sourceMeta ? { source: sourceMeta } : {}),
      ...(validSourceUrl ? { sourceUrl: validSourceUrl } : {}),
      ...(specificationConfirmed !== undefined ? { specificationConfirmed } : {}),
      dataOrigin,
      approvalStatus: 'pending_review',
      requiresResearch: hasMissing || dataOrigin === 'research_needed',
      isBaseline: false,
      per100g: masked.per100g,
      provisionalPer100g: masked.provisionalPer100g,
      ...(nutrientRanges ? { nutrientRanges } : {}),
      moistureYieldNote: {
        en: 'Imported via CSV template; missing fields remain Unavailable rather than 0.',
        fr: 'Importé via CSV ; les valeurs absentes restent Non disponibles.',
        ar: 'تم الاستيراد عبر CSV؛ القيم الناقصة تبقى غير متوفرة.',
      },
    });
  }

  return { foodsToAdd, skippedDuplicates, errors };
}
