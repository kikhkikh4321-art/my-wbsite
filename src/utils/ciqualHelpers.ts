import type {
  CiqualAppCategory,
  CiqualFoodRecord,
  CiqualNutrientKey,
  CiqualSearchEntry,
  CiqualTier,
} from '../types/ciqual.ts';
import type { FoodCategory, FoodItem, Language } from '../types/nutrition.ts';
import { matchesMultilingualSearch, UNAVAILABLE_LABEL } from './formatters.ts';

/**
 * RFC-4180 compliant CSV parser that safely handles quoted fields, escaped quotes (""),
 * and embedded CR/LF newlines inside quoted cells (e.g., Ciqual qualifiers column).
 */
export function parseRfc4180Csv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const cleaned = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0];
  const rows: Record<string, string>[] = [];
  for (let r = 1; r < records.length; r += 1) {
    const rawRow = records[r];
    if (rawRow.length === 1 && rawRow[0] === '') continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      obj[headers[c]] = rawRow[c] ?? '';
    }
    rows.push(obj);
  }

  return { headers, rows };
}

/**
 * Parses the semicolon-separated `qualifiers` column into a map of column -> clean qualifier text.
 * Collapses embedded newlines (e.g. `<\n0.048`) to a single space (`< 0.048`) while preserving meaning.
 */
export function parseCiqualQualifiers(raw: string): Partial<Record<string, string>> {
  const result: Partial<Record<string, string>> = {};
  if (!raw || !raw.trim()) return result;

  const entries = raw.split(';');
  for (const entry of entries) {
    const trimmed = entry.replace(/\s+/g, ' ').trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;
    const col = trimmed.slice(0, colonIdx).trim();
    const val = trimmed.slice(colonIdx + 1).trim();
    if (col && val) {
      result[col] = val;
    }
  }
  return result;
}

/**
 * Display name selector following strict fallback order:
 * current language -> name_fr -> name_en (never invents or machine-translates).
 */
export function getCiqualDisplayName(
  item: Pick<CiqualFoodRecord, 'name_en' | 'name_fr' | 'name_ar'>,
  lang: Language
): { text: string; resolvedLang: Language; isFallback: boolean } {
  const en = item.name_en.trim();
  const fr = item.name_fr.trim();
  const ar = item.name_ar.trim();

  if (lang === 'ar') {
    if (ar) return { text: ar, resolvedLang: 'ar', isFallback: false };
    if (fr) return { text: fr, resolvedLang: 'fr', isFallback: true };
    return { text: en, resolvedLang: 'en', isFallback: true };
  }
  if (lang === 'fr') {
    if (fr) return { text: fr, resolvedLang: 'fr', isFallback: false };
    return { text: en, resolvedLang: 'en', isFallback: true };
  }
  if (en) return { text: en, resolvedLang: 'en', isFallback: false };
  return { text: fr, resolvedLang: 'fr', isFallback: true };
}

export interface FormattedCiqualValue {
  text: string;
  isQualifier: boolean;
  isUnavailable: boolean;
}

/**
 * Formats an exact Ciqual nutrient value (per 100 g edible portion):
 * - Qualifier takes precedence and renders as text ("traces" or "< x"), never a number.
 * - Null renders as localized "Unavailable", never 0.
 * - Numeric value renders verbatim without rounding away source precision.
 */
export function formatCiqualNutrientValue(
  record: Pick<CiqualFoodRecord, 'nutrients' | 'qualifiers'>,
  key: CiqualNutrientKey,
  lang: Language,
  unit = ''
): FormattedCiqualValue {
  const qualifier = record.qualifiers[key];
  if (qualifier) {
    const label =
      qualifier.toLowerCase() === 'traces'
        ? lang === 'ar'
          ? 'آثار'
          : lang === 'fr'
          ? 'traces'
          : 'traces'
        : qualifier;
    return {
      text: qualifier.toLowerCase() === 'traces' ? label : unit ? `${label} ${unit}` : label,
      isQualifier: true,
      isUnavailable: false,
    };
  }

  const val = record.nutrients[key];
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return {
      text: UNAVAILABLE_LABEL[lang],
      isQualifier: false,
      isUnavailable: true,
    };
  }

  const numText = String(val);
  return {
    text: unit ? `${numText} ${unit}` : numText,
    isQualifier: false,
    isUnavailable: false,
  };
}

/**
 * Formats state tokens from `state_from_name` (e.g. "raw|dried" -> "Raw / Dried").
 */
export function formatCiqualStateLabel(stateFromName: string, lang: Language): string {
  if (!stateFromName || !stateFromName.trim()) {
    return lang === 'ar' ? 'غير محدد' : lang === 'fr' ? 'Non précisé' : 'Unspecified';
  }
  const map: Record<string, Record<Language, string>> = {
    raw: { en: 'Raw', fr: 'Cru', ar: 'نيء' },
    cooked: { en: 'Cooked', fr: 'Cuit', ar: 'مطبوخ' },
    boiled: { en: 'Boiled', fr: 'Bouilli', ar: 'مسلوق' },
    steamed: { en: 'Steamed', fr: 'Vapeur', ar: 'مطهو على البخار' },
    grilled: { en: 'Grilled', fr: 'Grillé', ar: 'مشوي' },
    fried: { en: 'Fried', fr: 'Frit', ar: 'مقلي' },
    roasted: { en: 'Roasted', fr: 'Rôti', ar: 'محمص' },
    baked: { en: 'Baked', fr: 'Cuit au four', ar: 'مخبوز' },
    braised: { en: 'Braised', fr: 'Braisé', ar: 'مطهى ببطء' },
    stewed: { en: 'Stewed', fr: 'Mijoté', ar: 'يخنة' },
    dried: { en: 'Dried', fr: 'Sec', ar: 'مجفف' },
    canned: { en: 'Canned', fr: 'Conserve', ar: 'معلب' },
    frozen: { en: 'Frozen', fr: 'Surgelé', ar: 'مجمد' },
    smoked: { en: 'Smoked', fr: 'Fumé', ar: 'مدخن' },
    salted: { en: 'Salted', fr: 'Salé', ar: 'مملح' },
    pickled: { en: 'Pickled', fr: 'Saumuré', ar: 'مخلل' },
    flour: { en: 'Flour', fr: 'Farine', ar: 'دقيق' },
    compote: { en: 'Compote', fr: 'Compote', ar: 'كمبوت' },
    juice: { en: 'Juice', fr: 'Jus', ar: 'عصير' },
    puree: { en: 'Puree', fr: 'Purée', ar: 'هريس' },
  };
  return stateFromName
    .split('|')
    .map((tok) => tok.trim().toLowerCase())
    .filter(Boolean)
    .map((tok) => map[tok]?.[lang] ?? tok)
    .join(' / ');
}

const CIQUAL_COOKED_STATE_TOKENS = new Set([
  'cooked',
  'boiled',
  'steamed',
  'grilled',
  'fried',
  'roasted',
  'baked',
  'braised',
  'stewed',
]);

/**
 * Matches a Ciqual entry's `state_from_name` against the Raw/Cooked filter.
 * Entries without an explicit raw/cooked state (e.g. empty, dried, canned, flour)
 * match only when stateFilter is 'all'.
 */
export function matchesCiqualStateFilter(
  stateFromName: string,
  stateFilter: 'all' | 'raw' | 'cooked'
): boolean {
  if (stateFilter === 'all') return true;
  if (!stateFromName) return false;
  const tokens = stateFromName
    .toLowerCase()
    .split('|')
    .map((tok) => tok.trim())
    .filter(Boolean);
  if (stateFilter === 'raw') return tokens.includes('raw');
  return tokens.some((tok) => CIQUAL_COOKED_STATE_TOKENS.has(tok));
}

/**
 * Matches a Ciqual search index entry against a user query across name_en, name_fr, name_ar,
 * and every pipe-separated term in search_terms (strict fuzzy matching via matchesMultilingualSearch).
 */
export function matchesCiqualSearch(query: string, entry: CiqualSearchEntry): boolean {
  const q = query.trim();
  if (!q) return true;
  const searchTerms = entry.st ? entry.st.split('|').filter(Boolean) : [];
  return matchesMultilingualSearch(q, [
    entry.en,
    entry.fr,
    entry.ar,
    entry.c,
    ...searchTerms,
  ]);
}

/**
 * Lazy-load cache for Ciqual search index and per-category JSON chunks.
 */
let searchIndexPromise: Promise<CiqualSearchEntry[]> | null = null;
const categoryChunkCache = new Map<string, Promise<CiqualFoodRecord[]>>();

export function loadCiqualSearchIndex(): Promise<CiqualSearchEntry[]> {
  if (!searchIndexPromise) {
    searchIndexPromise = import('../data/ciqual/search_index.json').then(
      (mod) => (mod.default ?? mod) as CiqualSearchEntry[]
    );
  }
  return searchIndexPromise;
}

const CHUNK_LOADERS: Record<string, () => Promise<{ default: CiqualFoodRecord[] }>> = {
  'core:vegetables': () =>
    import('../data/ciqual/chunks/core/vegetables.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:fruits': () =>
    import('../data/ciqual/chunks/core/fruits.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:legumes': () =>
    import('../data/ciqual/chunks/core/legumes.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:nuts_seeds': () =>
    import('../data/ciqual/chunks/core/nuts_seeds.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:tubers': () =>
    import('../data/ciqual/chunks/core/tubers.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:cereals_grains': () =>
    import('../data/ciqual/chunks/core/cereals_grains.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:bread': () =>
    import('../data/ciqual/chunks/core/bread.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:meat': () =>
    import('../data/ciqual/chunks/core/meat.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:eggs': () =>
    import('../data/ciqual/chunks/core/eggs.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:fish_seafood': () =>
    import('../data/ciqual/chunks/core/fish_seafood.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:dairy': () =>
    import('../data/ciqual/chunks/core/dairy.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:fats_oils': () =>
    import('../data/ciqual/chunks/core/fats_oils.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:herbs_spices': () =>
    import('../data/ciqual/chunks/core/herbs_spices.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:seaweed': () =>
    import('../data/ciqual/chunks/core/seaweed.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'core:salt': () =>
    import('../data/ciqual/chunks/core/salt.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'extended:beverages': () =>
    import('../data/ciqual/chunks/extended/beverages.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'extended:sugars_sweets': () =>
    import('../data/ciqual/chunks/extended/sugars_sweets.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'extended:breakfast_cereals': () =>
    import('../data/ciqual/chunks/extended/breakfast_cereals.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'extended:condiments_sauces': () =>
    import('../data/ciqual/chunks/extended/condiments_sauces.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'extended:processed_meat': () =>
    import('../data/ciqual/chunks/extended/processed_meat.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'extended:processed_fish': () =>
    import('../data/ciqual/chunks/extended/processed_fish.json') as Promise<{ default: CiqualFoodRecord[] }>,
  'extended:biscuits_pastry': () =>
    import('../data/ciqual/chunks/extended/biscuits_pastry.json') as Promise<{ default: CiqualFoodRecord[] }>,
};

export function loadCiqualCategoryChunk(
  tier: CiqualTier,
  category: CiqualAppCategory
): Promise<CiqualFoodRecord[]> {
  const key = `${tier}:${category}`;
  const cached = categoryChunkCache.get(key);
  if (cached) return cached;

  const loader = CHUNK_LOADERS[key];
  if (!loader) {
    return Promise.resolve([]);
  }
  const promise = loader().then((mod) => (mod.default ?? mod) as CiqualFoodRecord[]);
  categoryChunkCache.set(key, promise);
  return promise;
}

const CIQUAL_TO_FOOD_CATEGORY: Record<CiqualAppCategory, FoodCategory> = {
  vegetables: 'vegetables',
  fruits: 'fruits',
  legumes: 'legumes',
  nuts_seeds: 'nuts',
  tubers: 'vegetables',
  cereals_grains: 'cereals',
  bread: 'breads_pastries',
  meat: 'meat',
  eggs: 'eggs',
  fish_seafood: 'fish',
  dairy: 'dairy',
  fats_oils: 'oils',
  herbs_spices: 'spices',
  seaweed: 'vegetables',
  salt: 'spices',
  beverages: 'beverages',
  sugars_sweets: 'desserts',
  breakfast_cereals: 'cereals',
  condiments_sauces: 'spices',
  processed_meat: 'meat',
  processed_fish: 'fish',
  biscuits_pastry: 'breads_pastries',
};

/**
 * Converts a Ciqual 2025 record into a FoodItem suitable for the Meal Diary.
 * Preserves exact source values per 100 g edible portion: null remains null (never 0),
 * uses protein_g (Jones factor, never protein_crude_g), and keeps fibre_g separate from carbs_g.
 */
export function ciqualRecordToFoodItem(record: CiqualFoodRecord): FoodItem {
  const en = record.name_en.trim() || record.name_fr.trim();
  const fr = record.name_fr.trim() || record.name_en.trim();
  const ar = record.name_ar.trim() || record.name_fr.trim() || record.name_en.trim();
  const stateTokens = record.state_from_name.toLowerCase().split('|').map((s) => s.trim());
  const isRaw = stateTokens.includes('raw');

  return {
    id: record.id,
    name: { en, fr, ar },
    alternativeNames: record.search_terms,
    category: CIQUAL_TO_FOOD_CATEGORY[record.app_category] ?? 'packaged',
    state: isRaw ? 'raw' : 'cooked',
    stateDetail: {
      en: formatCiqualStateLabel(record.state_from_name, 'en'),
      fr: formatCiqualStateLabel(record.state_from_name, 'fr'),
      ar: formatCiqualStateLabel(record.state_from_name, 'ar'),
    },
    defaultServingG: 100,
    servingLabel: {
      en: '100 g edible portion',
      fr: '100 g de portion comestible',
      ar: '100 غ جزء صالح للأكل',
    },
    sourceRef: record.source,
    sourceUrl: record.source_doi,
    dataOrigin: 'reference_table',
    approvalStatus: 'approved',
    review: null,
    per100g: {
      energyKcal: record.nutrients.energy_kcal,
      proteinG: record.nutrients.protein_g,
      carbsG: record.nutrients.carbs_g,
      fiberG: record.nutrients.fibre_g,
      sugarG: record.nutrients.sugars_g,
      totalFatG: record.nutrients.fat_g,
      saturatedFatG: record.nutrients.sat_fat_g,
      sodiumMg: record.nutrients.sodium_mg,
      potassiumMg: record.nutrients.potassium_mg,
      phosphorusMg: record.nutrients.phosphorus_mg,
      calciumMg: record.nutrients.calcium_mg,
      ironMg: record.nutrients.iron_mg,
      vitaminCMg: record.nutrients.vitamin_c_mg,
    },
    moistureYieldNote: {
      en: 'Values reproduced per 100 g edible portion from Anses Ciqual 2025.',
      fr: 'Valeurs reproduites pour 100 g de portion comestible depuis Anses Ciqual 2025.',
      ar: 'قيم منقولة لكل 100 غ جزء صالح للأكل من جدول Anses Ciqual 2025.',
    },
  };
}
