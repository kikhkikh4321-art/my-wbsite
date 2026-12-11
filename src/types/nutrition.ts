export type Language = 'en' | 'fr' | 'ar';

export type LocalizedText = {
  en: string;
  fr: string;
  ar: string;
};

export type UserExperienceId = 'public' | 'student' | 'professional' | 'guest';

export type ThemeMode = 'light' | 'dark';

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

export type NullableNutrientProfile = {
  [K in NutrientKey]: number | null;
};

export type NutritionDataOrigin =
  | 'laboratory_measured'
  | 'ingredient_calculated'
  | 'estimated'
  | 'research_needed';

export type ApprovalStatus = 'approved' | 'pending_review' | 'rejected';

export type RegionalVariation = {
  region: LocalizedText;
  variationName: LocalizedText;
  differences: LocalizedText;
};

export type AdditionalMicronutrient = {
  label: LocalizedText;
  value: number | null;
  unit: string;
};

export type ConditionConsideration = {
  condition: MedicalCondition;
  focusLevel: 'awareness' | 'moderate_attention' | 'high_attention';
  note: LocalizedText;
  preparationTip: LocalizedText;
};

export type DishCategory =
  | 'couscous'
  | 'soup'
  | 'tajine_stew'
  | 'flatbread_pastry'
  | 'legume_dish'
  | 'regional_dish'
  | 'bread_dough'
  | 'dessert'
  | 'traditional_drink';

export type AlgerianDish = {
  id: string;
  name: LocalizedText;
  alternativeNames?: string[];
  region: LocalizedText;
  originNote?: LocalizedText;
  regionalVariations?: RegionalVariation[];
  category: DishCategory;
  preparationState: 'cooked' | 'raw';
  servingSizeG: number;
  servingLabel: LocalizedText;
  imagePath?: string;
  description: LocalizedText;
  keyIngredients: LocalizedText;
  cookingMethod: LocalizedText;
  per100g: NullableNutrientProfile;
  additionalMicronutrients?: AdditionalMicronutrient[];
  glycemicContext: LocalizedText;
  conditionNotes: ConditionConsideration[];
  dataSource: string;
  dataOrigin?: NutritionDataOrigin;
  approvalStatus?: ApprovalStatus;
  requiresResearch?: boolean;
  isBaseline?: boolean;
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
  | 'packaged'
  | 'spices'
  | 'preserved'
  | 'beverages'
  | 'breads_pastries'
  | 'desserts';

export type FoodState = 'raw' | 'cooked';

export type FoodItem = {
  id: string;
  name: LocalizedText;
  alternativeNames?: string[];
  region?: LocalizedText;
  originNote?: LocalizedText;
  regionalVariations?: RegionalVariation[];
  category: FoodCategory;
  state: FoodState;
  stateDetail: LocalizedText;
  brand?: string;
  defaultServingG: number;
  servingLabel: LocalizedText;
  sourceRef: string;
  dataOrigin?: NutritionDataOrigin;
  approvalStatus?: ApprovalStatus;
  requiresResearch?: boolean;
  isBaseline?: boolean;
  per100g: NullableNutrientProfile;
  additionalMicronutrients?: AdditionalMicronutrient[];
  rawCookedPairId?: string;
  moistureYieldNote: LocalizedText;
  linkedDishId?: string;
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
  | 'library_cms'
  | 'about'
  | 'not_found';

export type EncyclopediaStats = {
  existingPreservedCount: number;
  existingDishesPreserved: number;
  existingFoodsPreserved: number;
  newRecordsAdded: number;
  totalCatalogCount: number;
  verifiedLabCount: number;
  calculatedOrEstimatedCount: number;
  researchNeededCount: number;
  pendingReviewCount: number;
};
