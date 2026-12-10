export type Language = 'en' | 'fr' | 'ar';

export type LocalizedText = {
  en: string;
  fr: string;
  ar: string;
};

export type MedicalCondition =
  | 'diabetes'
  | 'hypertension'
  | 'cardiovascular'
  | 'obesity'
  | 'ckd';

export type NutrientProfile = {
  energyKcal: number;
  proteinG: number;
  carbsG: number;
  fiberG: number;
  sugarG: number;
  totalFatG: number;
  saturatedFatG: number;
  sodiumMg: number;
  potassiumMg: number;
  phosphorusMg: number;
  calciumMg: number;
  ironMg: number;
  vitaminCMg: number;
};

export type NutrientKey = keyof NutrientProfile;

export type ConditionConsideration = {
  condition: MedicalCondition;
  focusLevel: 'awareness' | 'moderate_attention' | 'high_attention';
  note: LocalizedText;
  preparationTip: LocalizedText;
};

export type AlgerianDish = {
  id: string;
  name: LocalizedText;
  region: LocalizedText;
  category: 'couscous' | 'soup' | 'tajine_stew' | 'flatbread_pastry' | 'legume_dish';
  preparationState: 'cooked';
  servingSizeG: number;
  servingLabel: LocalizedText;
  imagePath?: string;
  description: LocalizedText;
  keyIngredients: LocalizedText;
  cookingMethod: LocalizedText;
  per100g: NutrientProfile;
  glycemicContext: LocalizedText;
  conditionNotes: ConditionConsideration[];
  dataSource: string;
};

export type FoodCategory =
  | 'fruits'
  | 'vegetables'
  | 'cereals'
  | 'legumes'
  | 'meat'
  | 'fish'
  | 'eggs'
  | 'dairy'
  | 'oils'
  | 'nuts'
  | 'seeds'
  | 'packaged';

export type FoodState = 'raw' | 'cooked';

export type FoodItem = {
  id: string;
  name: LocalizedText;
  category: FoodCategory;
  state: FoodState;
  stateDetail: LocalizedText;
  brand?: string;
  defaultServingG: number;
  servingLabel: LocalizedText;
  sourceRef: string;
  per100g: NutrientProfile;
  rawCookedPairId?: string;
  moistureYieldNote: LocalizedText;
};

export type CookingMethod =
  | 'steaming'
  | 'simmering'
  | 'grilling'
  | 'baking'
  | 'pan_frying'
  | 'raw';

export type RecipeIngredientEntry = {
  uid: string;
  foodId: string;
  grams: number;
  selectedState: FoodState;
};

export type SavedRecipe = {
  id: string;
  title: string;
  servings: number;
  cookingMethod: CookingMethod;
  notes: string;
  ingredients: RecipeIngredientEntry[];
  updatedAt: string;
};

export type EvidenceTier = 'scientific_evidence' | 'educational_content' | 'editorial_perspective';

export type ResearchType =
  | 'clinical_guideline'
  | 'food_composition_standard'
  | 'consensus_report'
  | 'reference_values';

export type ScientificReference = {
  id: string;
  title: string;
  organization: string;
  authors: string;
  publicationYear: number;
  journalOrSeries: string;
  officialUrl: string;
  doi?: string;
  evidenceTier: EvidenceTier;
  researchType: ResearchType;
  diseases: MedicalCondition[];
  nutrients: string[];
  population: LocalizedText;
  clinicalTopic: LocalizedText;
  summary: LocalizedText;
  scientificRelevance: LocalizedText;
};

export type ArticleCategory =
  | 'scientific_article'
  | 'beginner_guide'
  | 'student_lesson'
  | 'clinical_note';

export type EducationalArticle = {
  id: string;
  title: LocalizedText;
  category: ArticleCategory;
  evidenceTier: EvidenceTier;
  topic: LocalizedText;
  author: string;
  publishedDate: string;
  readTimeMin: number;
  status: 'published' | 'draft';
  summary: LocalizedText;
  body: LocalizedText;
  isCustom?: boolean;
};

export type ActiveTab =
  | 'dishes'
  | 'database'
  | 'calculators'
  | 'builder_compare'
  | 'library_cms';
