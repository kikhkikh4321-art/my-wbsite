import type { Language } from './nutrition.ts';

export type CiqualTier = 'core' | 'extended';

export type CiqualCoreCategory =
  | 'vegetables'
  | 'fruits'
  | 'legumes'
  | 'nuts_seeds'
  | 'tubers'
  | 'cereals_grains'
  | 'bread'
  | 'meat'
  | 'eggs'
  | 'fish_seafood'
  | 'dairy'
  | 'fats_oils'
  | 'herbs_spices'
  | 'seaweed'
  | 'salt';

export type CiqualExtendedCategory =
  | 'beverages'
  | 'sugars_sweets'
  | 'breakfast_cereals'
  | 'condiments_sauces'
  | 'processed_meat'
  | 'processed_fish'
  | 'biscuits_pastry';

export type CiqualAppCategory = CiqualCoreCategory | CiqualExtendedCategory;

export const CIQUAL_CORE_CATEGORIES: readonly CiqualCoreCategory[] = [
  'vegetables',
  'fruits',
  'legumes',
  'nuts_seeds',
  'tubers',
  'cereals_grains',
  'bread',
  'meat',
  'eggs',
  'fish_seafood',
  'dairy',
  'fats_oils',
  'herbs_spices',
  'seaweed',
  'salt',
] as const;

export const CIQUAL_EXTENDED_CATEGORIES: readonly CiqualExtendedCategory[] = [
  'beverages',
  'sugars_sweets',
  'breakfast_cereals',
  'condiments_sauces',
  'processed_meat',
  'processed_fish',
  'biscuits_pastry',
] as const;

export const CIQUAL_CATEGORY_LABELS: Record<CiqualAppCategory, Record<Language, string>> = {
  // Core (plain foods)
  vegetables: { en: 'Vegetables', fr: 'Légumes', ar: 'خضروات' },
  fruits: { en: 'Fruits', fr: 'Fruits', ar: 'فواكه' },
  legumes: { en: 'Legumes', fr: 'Légumineuses', ar: 'بقوليات' },
  nuts_seeds: { en: 'Nuts & seeds', fr: 'Fruits à coque et graines', ar: 'مكسرات وبذور' },
  tubers: { en: 'Tubers & roots', fr: 'Tubercules et racines', ar: 'درنات وجذور' },
  cereals_grains: { en: 'Cereals & grains', fr: 'Céréales et grains', ar: 'حبوب' },
  bread: { en: 'Bread', fr: 'Pains', ar: 'خبز' },
  meat: { en: 'Meat', fr: 'Viandes', ar: 'لحوم' },
  eggs: { en: 'Eggs', fr: 'Œufs', ar: 'بيض' },
  fish_seafood: { en: 'Fish & seafood', fr: 'Poissons et fruits de mer', ar: 'أسماك ومأكولات بحرية' },
  dairy: { en: 'Dairy', fr: 'Produits laitiers', ar: 'ألبان ومشتقاتها' },
  fats_oils: { en: 'Fats & oils', fr: 'Matières grasses et huiles', ar: 'دهون وزيوت' },
  herbs_spices: { en: 'Herbs & spices', fr: 'Herbes et épices', ar: 'أعشاب وتوابل' },
  seaweed: { en: 'Seaweed', fr: 'Algues', ar: 'طحالب بحرية' },
  salt: { en: 'Salt', fr: 'Sel', ar: 'ملح' },
  // Extended (processed & composite foods)
  beverages: { en: 'Beverages', fr: 'Boissons', ar: 'مشروبات' },
  sugars_sweets: { en: 'Sugars & sweets', fr: 'Sucres et confiseries', ar: 'سكريات وحلويات' },
  breakfast_cereals: { en: 'Breakfast cereals', fr: 'Céréales pour petit-déjeuner', ar: 'حبوب الإفطار' },
  condiments_sauces: { en: 'Condiments & sauces', fr: 'Condiments et sauces', ar: 'توابل وصلصات' },
  processed_meat: { en: 'Processed meat', fr: 'Charcuteries et viandes transformées', ar: 'لحوم مصنعة' },
  processed_fish: { en: 'Processed fish', fr: 'Poissons transformés', ar: 'أسماك مصنعة' },
  biscuits_pastry: { en: 'Biscuits & pastries', fr: 'Biscuits et pâtisseries', ar: 'بسكويت ومعجنات' },
};

export const CIQUAL_SOURCE_NAME = 'Anses. 2025. Ciqual French food composition table';
export const CIQUAL_SOURCE_DOI = 'https://doi.org/10.5281/zenodo.17550133';
export const CIQUAL_SOURCE_VERSION_DATE = '2025-11-03';

export const CIQUAL_CREDIT_TEXT: Record<Language, string> = {
  en: 'Data: Anses. 2025. Ciqual French food composition table, https://doi.org/10.5281/zenodo.17550133. Open Licence. Values reproduced without alteration; version 2025-11-03. French names: Ciqual 2025.',
  fr: 'Données : Anses. 2025. Table de composition nutritionnelle des aliments Ciqual, https://doi.org/10.5281/zenodo.17550133. Licence Ouverte. Valeurs reproduites sans modification ; version 2025-11-03. Noms français : Ciqual 2025.',
  ar: 'البيانات: Anses. 2025. جدول التركيب الغذائي للأطعمة الفرنسية Ciqual، https://doi.org/10.5281/zenodo.17550133. رخصة مفتوحة. القيم منقولة دون تعديل؛ إصدار 2025-11-03. الأسماء الفرنسية: Ciqual 2025.',
};

export const CIQUAL_NUTRIENT_COLUMNS = [
  'energy_kcal',
  'energy_kj',
  'water_g',
  'protein_g',
  'protein_crude_g',
  'carbs_g',
  'fat_g',
  'sugars_g',
  'starch_g',
  'fibre_g',
  'sat_fat_g',
  'mono_fat_g',
  'poly_fat_g',
  'cholesterol_mg',
  'salt_g',
  'sodium_mg',
  'potassium_mg',
  'phosphorus_mg',
  'calcium_mg',
  'magnesium_mg',
  'iron_mg',
  'zinc_mg',
  'iodine_ug',
  'selenium_ug',
  'vitamin_a_re_ug',
  'vitamin_c_mg',
  'vitamin_d_ug',
  'vitamin_e_mg',
  'vitamin_k1_ug',
  'vitamin_b1_mg',
  'vitamin_b2_mg',
  'vitamin_b3_mg',
  'vitamin_b6_mg',
  'folate_dfe_ug',
  'vitamin_b12_ug',
] as const;

export type CiqualNutrientKey = (typeof CIQUAL_NUTRIENT_COLUMNS)[number];

export type CiqualNutrients = Record<CiqualNutrientKey, number | null>;

export interface CiqualFoodRecord {
  id: string; // `ciqual-${alim_code}`
  alim_code: string;
  name_en: string;
  name_fr: string;
  name_ar: string;
  name_ar_status: '' | 'machine_composed_needs_review';
  search_terms: string[];
  name_sci: string;
  tier: CiqualTier;
  app_category: CiqualAppCategory;
  state_from_name: string;
  is_average_of_products: boolean;
  is_prepacked_product: boolean;
  already_cited_in_site: boolean;
  ciqual_group: string;
  ciqual_subgroup: string;
  ciqual_subsubgroup: string;
  nutrients: CiqualNutrients;
  qualifiers: Partial<Record<string, string>>;
  source: string;
  source_doi: string;
  source_version_date: string;
  origin: 'reference_table';
  review: null;
}

/**
 * Compact search entry loaded lazily when entering the Food Database.
 * Full nutrient profiles stay in per-category lazy chunks loaded on demand.
 */
export interface CiqualSearchEntry {
  id: string;
  c: string; // alim_code
  t: CiqualTier; // tier
  cat: CiqualAppCategory; // app_category
  en: string; // name_en
  fr: string; // name_fr
  ar: string; // name_ar
  ars: '' | 'machine_composed_needs_review'; // name_ar_status
  st: string; // search_terms (pipe-separated)
  sn: string; // state_from_name
  avg: 0 | 1; // is_average_of_products
  pk: 0 | 1; // is_prepacked_product
}

export interface CiqualSkippedRow {
  alim_code: string;
  tier: CiqualTier;
  app_category: string;
  name_en: string;
  reason: string;
  existing_citation?: string;
}

export interface CiqualAlreadyCitedCase {
  alim_code: string;
  tier: CiqualTier;
  app_category: string;
  name_en: string;
  name_fr: string;
  skipped: boolean;
  existing_files: string[];
  note: string;
}

export interface CiqualManifest {
  source: string;
  source_doi: string;
  source_version_date: string;
  total_csv_rows: {
    core: number;
    extended: number;
    total: number;
  };
  imported_counts: {
    core: number;
    extended: number;
    total: number;
    by_category: Record<string, number>;
  };
  skipped_rows: CiqualSkippedRow[];
  already_cited_cases: CiqualAlreadyCitedCase[];
}
