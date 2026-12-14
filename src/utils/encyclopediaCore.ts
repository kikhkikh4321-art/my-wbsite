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
import { normalizeFoodTerm } from './formatters.ts';

export const BASELINE_DISH_IDS = new Set(ALGERIAN_DISHES.map((d) => d.id));
export const BASELINE_FOOD_IDS = new Set(FOOD_COMPOSITION_DB.map((f) => f.id));

function applyDishOverride(
  dish: AlgerianDish,
  override?: EncyclopediaRecordOverride
): AlgerianDish {
  if (!override) return dish;
  const mergedPer100g: NullableNutrientProfile = {
    ...dish.per100g,
    ...(override.per100g ?? {}),
  };
  const hasMissing = Object.values(mergedPer100g).some((v) => v === null);
  return {
    ...dish,
    per100g: mergedPer100g,
    servingSizeG: override.servingSizeG ?? dish.servingSizeG,
    dataSource: override.sourceRef ?? dish.dataSource,
    sourceUrl: override.sourceUrl ?? dish.sourceUrl,
    dataOrigin: override.dataOrigin ?? dish.dataOrigin,
    reviewedAt: override.reviewedAt ?? dish.reviewedAt,
    reviewedBy: override.reviewedBy ?? dish.reviewedBy,
    requiresResearch:
      hasMissing || (override.dataOrigin ?? dish.dataOrigin) === 'research_needed',
  };
}

function applyFoodOverride(
  food: FoodItem,
  override?: EncyclopediaRecordOverride
): FoodItem {
  if (!override) return food;
  const mergedPer100g: NullableNutrientProfile = {
    ...food.per100g,
    ...(override.per100g ?? {}),
  };
  const hasMissing = Object.values(mergedPer100g).some((v) => v === null);
  return {
    ...food,
    per100g: mergedPer100g,
    defaultServingG: override.servingSizeG ?? food.defaultServingG,
    sourceRef: override.sourceRef ?? food.sourceRef,
    sourceUrl: override.sourceUrl ?? food.sourceUrl,
    dataOrigin: override.dataOrigin ?? food.dataOrigin,
    reviewedAt: override.reviewedAt ?? food.reviewedAt,
    reviewedBy: override.reviewedBy ?? food.reviewedBy,
    requiresResearch:
      hasMissing || (override.dataOrigin ?? food.dataOrigin) === 'research_needed',
  };
}

export function buildUnifiedDishesFromSources(
  encyclopediaDishes: AlgerianDish[],
  adminDishes: AlgerianDish[] = [],
  approvalOverrides: Record<string, ApprovalStatus> = {},
  recordOverrides: Record<string, EncyclopediaRecordOverride> = {}
): AlgerianDish[] {
  const baseNormalized: AlgerianDish[] = ALGERIAN_DISHES.map((d) =>
    applyDishOverride(
      {
        ...d,
        isBaseline: true,
        dataOrigin: d.dataOrigin ?? 'ingredient_calculated',
        approvalStatus: 'approved',
        requiresResearch: false,
      },
      recordOverrides[`dish:${d.id}`]
    )
  );

  const encNormalized: AlgerianDish[] = encyclopediaDishes.map((d) =>
    applyDishOverride(
      {
        ...d,
        isBaseline: false,
        approvalStatus: approvalOverrides[`dish:${d.id}`] ?? d.approvalStatus ?? 'approved',
      },
      recordOverrides[`dish:${d.id}`]
    )
  );

  const customNormalized: AlgerianDish[] = adminDishes
    .filter((d) => !BASELINE_DISH_IDS.has(d.id))
    .map((d) =>
      applyDishOverride(
        {
          ...d,
          isBaseline: false,
          approvalStatus:
            approvalOverrides[`dish:${d.id}`] ?? d.approvalStatus ?? 'pending_review',
        },
        recordOverrides[`dish:${d.id}`]
      )
    );

  const seen = new Set<string>();
  const out: AlgerianDish[] = [];
  for (const d of [...baseNormalized, ...encNormalized, ...customNormalized]) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    out.push(d);
  }
  return out;
}

export function buildUnifiedFoodsFromSources(
  encyclopediaFoods: FoodItem[],
  adminFoods: FoodItem[] = [],
  approvalOverrides: Record<string, ApprovalStatus> = {},
  recordOverrides: Record<string, EncyclopediaRecordOverride> = {}
): FoodItem[] {
  const baseNormalized: FoodItem[] = FOOD_COMPOSITION_DB.map((f) =>
    applyFoodOverride(
      {
        ...f,
        isBaseline: true,
        dataOrigin: f.dataOrigin ?? 'laboratory_measured',
        approvalStatus: 'approved',
        requiresResearch: false,
      },
      recordOverrides[`food:${f.id}`]
    )
  );

  const encNormalized: FoodItem[] = encyclopediaFoods.map((f) =>
    applyFoodOverride(
      {
        ...f,
        isBaseline: false,
        approvalStatus: approvalOverrides[`food:${f.id}`] ?? f.approvalStatus ?? 'approved',
      },
      recordOverrides[`food:${f.id}`]
    )
  );

  const customNormalized: FoodItem[] = adminFoods
    .filter((f) => !BASELINE_FOOD_IDS.has(f.id))
    .map((f) =>
      applyFoodOverride(
        {
          ...f,
          isBaseline: false,
          approvalStatus:
            approvalOverrides[`food:${f.id}`] ?? f.approvalStatus ?? 'pending_review',
        },
        recordOverrides[`food:${f.id}`]
      )
    );

  const seen = new Set<string>();
  const out: FoodItem[] = [];
  for (const f of [...baseNormalized, ...encNormalized, ...customNormalized]) {
    if (seen.has(f.id)) continue;
    seen.add(f.id);
    out.push(f);
  }
  return out;
}

export function dishCategoryToFoodCategory(cat: AlgerianDish['category']): FoodCategory {
  if (cat === 'bread_dough' || cat === 'flatbread_pastry') return 'breads_pastries';
  if (cat === 'dessert') return 'desserts';
  if (cat === 'traditional_drink') return 'beverages';
  if (cat === 'legume_dish') return 'legumes';
  return 'cereals';
}

export function dishToFoodItem(dish: AlgerianDish): FoodItem {
  return {
    id: `dish-food-${dish.id}`,
    name: dish.name,
    alternativeNames: dish.alternativeNames,
    region: dish.region,
    originNote: dish.originNote,
    regionalVariations: dish.regionalVariations,
    category: dishCategoryToFoodCategory(dish.category),
    state: dish.preparationState,
    stateDetail: dish.servingLabel,
    defaultServingG: dish.servingSizeG,
    servingLabel: dish.servingLabel,
    sourceRef: dish.dataSource,
    sourceUrl: dish.sourceUrl,
    dataOrigin: dish.dataOrigin ?? 'ingredient_calculated',
    approvalStatus: dish.approvalStatus ?? 'approved',
    requiresResearch: dish.requiresResearch,
    isBaseline: dish.isBaseline,
    reviewedAt: dish.reviewedAt,
    reviewedBy: dish.reviewedBy,
    per100g: dish.per100g,
    nutrientRanges: dish.nutrientRanges,
    extendedNutrients: dish.extendedNutrients,
    moistureYieldNote: dish.description,
    linkedDishId: dish.id,
  };
}

export function computeEncyclopediaStats(
  allDishes: AlgerianDish[],
  allFoods: FoodItem[]
): EncyclopediaStats {
  const existingDishesPreserved = allDishes.filter((d) => d.isBaseline).length;
  const existingFoodsPreserved = allFoods.filter((f) => f.isBaseline).length;
  const existingPreservedCount = existingDishesPreserved + existingFoodsPreserved;

  const combined = [
    ...allDishes.map((d) => ({
      isBaseline: Boolean(d.isBaseline),
      dataOrigin: d.dataOrigin ?? 'ingredient_calculated',
      approvalStatus: d.approvalStatus ?? 'approved',
      requiresResearch: Boolean(d.requiresResearch),
    })),
    ...allFoods.map((f) => ({
      isBaseline: Boolean(f.isBaseline),
      dataOrigin: f.dataOrigin ?? 'laboratory_measured',
      approvalStatus: f.approvalStatus ?? 'approved',
      requiresResearch: Boolean(f.requiresResearch),
    })),
  ];

  const newRecordsAdded = combined.filter((c) => !c.isBaseline).length;
  const verifiedLabCount = combined.filter((c) => c.dataOrigin === 'laboratory_measured').length;
  const calculatedOrEstimatedCount = combined.filter(
    (c) => c.dataOrigin === 'ingredient_calculated' || c.dataOrigin === 'estimated'
  ).length;
  const researchNeededCount = combined.filter(
    (c) => c.dataOrigin === 'research_needed' || c.requiresResearch
  ).length;
  const pendingReviewCount = combined.filter((c) => c.approvalStatus === 'pending_review').length;

  return {
    existingPreservedCount,
    existingDishesPreserved,
    existingFoodsPreserved,
    newRecordsAdded,
    totalCatalogCount: combined.length,
    verifiedLabCount,
    calculatedOrEstimatedCount,
    researchNeededCount,
    pendingReviewCount,
  };
}

export type DuplicateMatch = {
  kind: 'dish' | 'food';
  id: string;
  nameEn: string;
  nameFr: string;
  nameAr: string;
  matchType: 'exact_name' | 'alias_or_spelling';
  matchedTerm: string;
};

export function collectRecordTerms(record: {
  name: { en: string; fr: string; ar: string };
  alternativeNames?: string[];
}): { primary: string[]; aliases: string[] } {
  const primary = [record.name.en, record.name.fr, record.name.ar]
    .map((s) => normalizeFoodTerm(s))
    .filter(Boolean);
  const aliases = (record.alternativeNames ?? [])
    .map((s) => normalizeFoodTerm(s))
    .filter(Boolean);
  return { primary, aliases };
}

export function detectDuplicateFood(
  candidate: {
    nameEn: string;
    nameFr?: string;
    nameAr?: string;
    alternativeNames?: string[];
    state?: FoodState;
  },
  allDishes: AlgerianDish[],
  allFoods: FoodItem[]
): {
  status: 'unique' | 'exact_duplicate' | 'possible_alias';
  matches: DuplicateMatch[];
} {
  const candidatePrimary = [candidate.nameEn, candidate.nameFr ?? '', candidate.nameAr ?? '']
    .map((s) => normalizeFoodTerm(s))
    .filter((s) => s.length >= 2);
  const candidateAliases = (candidate.alternativeNames ?? [])
    .map((s) => normalizeFoodTerm(s))
    .filter((s) => s.length >= 2);

  const matches: DuplicateMatch[] = [];

  const checkAgainst = (
    kind: 'dish' | 'food',
    id: string,
    name: { en: string; fr: string; ar: string },
    alternativeNames?: string[],
    itemState?: FoodState
  ) => {
    if (kind === 'food' && candidate.state && itemState && candidate.state !== itemState) {
      return;
    }

    const existing = collectRecordTerms({ name, alternativeNames });
    for (const cTerm of candidatePrimary) {
      if (existing.primary.some((eTerm) => eTerm === cTerm)) {
        matches.push({
          kind,
          id,
          nameEn: name.en,
          nameFr: name.fr,
          nameAr: name.ar,
          matchType: 'exact_name',
          matchedTerm: cTerm,
        });
        return;
      }
      if (
        existing.primary.some((eTerm) => eTerm.includes(cTerm) || cTerm.includes(eTerm)) ||
        existing.aliases.some((aTerm) => aTerm === cTerm || aTerm.includes(cTerm) || cTerm.includes(aTerm))
      ) {
        matches.push({
          kind,
          id,
          nameEn: name.en,
          nameFr: name.fr,
          nameAr: name.ar,
          matchType: 'alias_or_spelling',
          matchedTerm: cTerm,
        });
        return;
      }
    }

    for (const cAlias of candidateAliases) {
      if (
        existing.primary.some((eTerm) => eTerm === cAlias) ||
        existing.aliases.some((aTerm) => aTerm === cAlias)
      ) {
        matches.push({
          kind,
          id,
          nameEn: name.en,
          nameFr: name.fr,
          nameAr: name.ar,
          matchType: 'alias_or_spelling',
          matchedTerm: cAlias,
        });
        return;
      }
    }
  };

  for (const d of allDishes) {
    checkAgainst('dish', d.id, d.name, d.alternativeNames);
  }
  for (const f of allFoods) {
    checkAgainst('food', f.id, f.name, f.alternativeNames, f.state);
  }

  if (matches.some((m) => m.matchType === 'exact_name')) {
    return { status: 'exact_duplicate', matches };
  }
  if (matches.length > 0) {
    return { status: 'possible_alias', matches };
  }
  return { status: 'unique', matches: [] };
}

const CSV_HEADERS = [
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
] as const;

const NUTRIENT_ORDER: NutrientKey[] = [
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

function csvCell(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? 'UNAVAILABLE' : String(val);
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportEncyclopediaCsv(allDishes: AlgerianDish[], allFoods: FoodItem[]): string {
  const rows: string[] = [CSV_HEADERS.map((h) => csvCell(h)).join(',')];

  for (const d of allDishes) {
    const vals = NUTRIENT_ORDER.map((k) => csvCell(d.per100g[k]));
    rows.push(
      [
        csvCell('dish'),
        csvCell(d.id),
        csvCell(d.name.en),
        csvCell(d.name.fr),
        csvCell(d.name.ar),
        csvCell((d.alternativeNames ?? []).join(' | ')),
        csvCell(d.region.en),
        csvCell(d.category),
        csvCell(d.preparationState),
        csvCell(d.servingSizeG),
        csvCell(d.dataOrigin ?? 'ingredient_calculated'),
        csvCell(d.approvalStatus ?? 'approved'),
        csvCell(d.dataSource),
        ...vals,
      ].join(',')
    );
  }

  for (const f of allFoods) {
    const vals = NUTRIENT_ORDER.map((k) => csvCell(f.per100g[k]));
    rows.push(
      [
        csvCell('food'),
        csvCell(f.id),
        csvCell(f.name.en),
        csvCell(f.name.fr),
        csvCell(f.name.ar),
        csvCell((f.alternativeNames ?? []).join(' | ')),
        csvCell(f.region?.en ?? ''),
        csvCell(f.category),
        csvCell(f.state),
        csvCell(f.defaultServingG),
        csvCell(f.dataOrigin ?? 'laboratory_measured'),
        csvCell(f.approvalStatus ?? 'approved'),
        csvCell(f.sourceRef),
        ...vals,
      ].join(',')
    );
  }

  return rows.join('\n');
}

export function getBlankEncyclopediaCsvTemplate(): string {
  const sample = [
    csvCell('food'),
    csvCell('custom-barley-couscous-cooked'),
    csvCell('Barley Couscous, Steamed (Cooked)'),
    csvCell('Couscous d’Orge, Cuit à la Vapeur'),
    csvCell('كسكس الشعير مطهو على البخار'),
    csvCell('Sekssou chair | Couscous orge'),
    csvCell('Origin not attributed / Multi-regional'),
    csvCell('cereals'),
    csvCell('cooked'),
    csvCell(180),
    csvCell('estimated'),
    csvCell('pending_review'),
    csvCell('Estimated from steamed barley reference'),
    csvCell(124),
    csvCell(3.9),
    csvCell(24.5),
    csvCell(3.4),
    csvCell(0.4),
    csvCell(0.6),
    csvCell('UNAVAILABLE'),
    csvCell(6),
    csvCell('UNAVAILABLE'),
    csvCell('UNAVAILABLE'),
    csvCell('UNAVAILABLE'),
    csvCell('UNAVAILABLE'),
    csvCell(0),
  ].join(',');
  return [CSV_HEADERS.map((h) => csvCell(h)).join(','), sample].join('\n');
}

function parseCsvLines(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

function parseNullableNumberCell(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed || trimmed === 'UNAVAILABLE' || trimmed === 'NA' || trimmed === 'N/A' || trimmed === 'NULL' || trimmed === '-') {
    return null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export type CsvImportResult = {
  foodsToAdd: FoodItem[];
  skippedDuplicates: { name: string; reason: string }[];
  errors: string[];
};

const VALID_FOOD_CATEGORIES = new Set<FoodCategory>([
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
  'packaged',
  'spices',
  'preserved',
  'beverages',
  'breads_pastries',
  'desserts',
]);

export function parseEncyclopediaCsv(
  csvText: string,
  allDishes: AlgerianDish[],
  allFoods: FoodItem[]
): CsvImportResult {
  const lines = parseCsvLines(csvText);
  if (lines.length < 2) {
    return {
      foodsToAdd: [],
      skippedDuplicates: [],
      errors: ['CSV must contain a header row and at least one data row.'],
    };
  }

  const headerMap = new Map<string, number>();
  lines[0].forEach((col, idx) => {
    headerMap.set(col.trim().toLowerCase(), idx);
  });

  if (!headerMap.has('name_en')) {
    return {
      foodsToAdd: [],
      skippedDuplicates: [],
      errors: ['Missing required column "name_en".'],
    };
  }

  const getCol = (row: string[], col: string) => {
    const idx = headerMap.get(col);
    return idx !== undefined ? (row[idx] ?? '').trim() : '';
  };

  const foodsToAdd: FoodItem[] = [];
  const skippedDuplicates: { name: string; reason: string }[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length; r++) {
    const row = lines[r];
    const nameEn = getCol(row, 'name_en');
    if (!nameEn) {
      errors.push(`Row ${r + 1}: missing name_en.`);
      continue;
    }

    const nameFr = getCol(row, 'name_fr') || nameEn;
    const nameAr = getCol(row, 'name_ar') || nameEn;
    const aliases = getCol(row, 'alternative_names')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    const stateRaw = getCol(row, 'state').toLowerCase();
    const state: FoodState = stateRaw === 'raw' ? 'raw' : 'cooked';
    const rawCat = getCol(row, 'category').toLowerCase() as FoodCategory;
    const category: FoodCategory = VALID_FOOD_CATEGORIES.has(rawCat) ? rawCat : 'cereals';

    const dup = detectDuplicateFood(
      { nameEn, nameFr, nameAr, alternativeNames: aliases, state },
      allDishes,
      [...allFoods, ...foodsToAdd]
    );
    if (dup.status === 'exact_duplicate') {
      skippedDuplicates.push({
        name: nameEn,
        reason: `Exact duplicate of "${dup.matches[0]?.nameEn}"`,
      });
      continue;
    }

    const servingG = Number(getCol(row, 'serving_g')) || 100;
    const rawOrigin = getCol(row, 'data_origin') as NutritionDataOrigin;
    const dataOrigin: NutritionDataOrigin =
      rawOrigin === 'laboratory_measured' ||
      rawOrigin === 'ingredient_calculated' ||
      rawOrigin === 'estimated' ||
      rawOrigin === 'research_needed'
        ? rawOrigin
        : 'estimated';

    const per100g: NullableNutrientProfile = {
      energyKcal: parseNullableNumberCell(getCol(row, 'energy_kcal')),
      proteinG: parseNullableNumberCell(getCol(row, 'protein_g')),
      carbsG: parseNullableNumberCell(getCol(row, 'carbs_g')),
      fiberG: parseNullableNumberCell(getCol(row, 'fiber_g')),
      sugarG: parseNullableNumberCell(getCol(row, 'sugar_g')),
      totalFatG: parseNullableNumberCell(getCol(row, 'total_fat_g')),
      saturatedFatG: parseNullableNumberCell(getCol(row, 'saturated_fat_g')),
      sodiumMg: parseNullableNumberCell(getCol(row, 'sodium_mg')),
      potassiumMg: parseNullableNumberCell(getCol(row, 'potassium_mg')),
      phosphorusMg: parseNullableNumberCell(getCol(row, 'phosphorus_mg')),
      calciumMg: parseNullableNumberCell(getCol(row, 'calcium_mg')),
      ironMg: parseNullableNumberCell(getCol(row, 'iron_mg')),
      vitaminCMg: parseNullableNumberCell(getCol(row, 'vitamin_c_mg')),
    };

    const rawId = getCol(row, 'id').replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
    const id =
      rawId && !BASELINE_FOOD_IDS.has(rawId) && !allFoods.some((f) => f.id === rawId)
        ? rawId
        : `csv-${Date.now()}-${r}`;

    const hasMissing = NUTRIENT_ORDER.some((k) => per100g[k] === null);

    foodsToAdd.push({
      id,
      name: { en: nameEn, fr: nameFr, ar: nameAr },
      alternativeNames: aliases.length > 0 ? aliases : undefined,
      region: getCol(row, 'region_en')
        ? { en: getCol(row, 'region_en'), fr: getCol(row, 'region_en'), ar: getCol(row, 'region_en') }
        : undefined,
      category,
      state,
      stateDetail: {
        en: state === 'raw' ? 'Raw / uncooked' : 'Cooked / prepared',
        fr: state === 'raw' ? 'Cru' : 'Cuit / préparé',
        ar: state === 'raw' ? 'نيء' : 'مطبوخ / محضر',
      },
      defaultServingG: servingG,
      servingLabel: {
        en: `${servingG} g serving`,
        fr: `Portion ${servingG} g`,
        ar: `حصة ${servingG} غ`,
      },
      sourceRef: getCol(row, 'source_ref') || 'Admin CSV import (requires source audit)',
      dataOrigin: hasMissing && dataOrigin !== 'laboratory_measured' ? 'research_needed' : dataOrigin,
      approvalStatus: 'pending_review',
      requiresResearch: hasMissing || dataOrigin === 'research_needed',
      isBaseline: false,
      per100g,
      moistureYieldNote: {
        en: 'Imported via Encyclopedia Administration CSV tool. Unavailable nutrients are kept blank (never 0).',
        fr: 'Importé via l’outil CSV. Les valeurs manquantes restent non disponibles.',
        ar: 'تم الاستيراد عبر أداة الإدارة CSV؛ القيم غير المتوفرة تبقى غير متوفرة وليست صفراً.',
      },
    });
  }

  return { foodsToAdd, skippedDuplicates, errors };
}
