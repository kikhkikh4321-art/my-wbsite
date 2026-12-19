import type { DiseaseGuideId } from './diseaseGuides.ts';

export type Language = 'en' | 'fr' | 'ar';

export type LocalizedText = {
  en: string;
  fr: string;
  ar: string;
};

export type UserExperienceId = 'public' | 'student' | 'professional' | 'guest';

export type ThemeMode = 'light' | 'dark';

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

export type ExtendedNutrientKey =
  | 'vitaminAUg'
  | 'vitaminB12Ug'
  | 'folateUg'
  | 'zincMg'
  | 'magnesiumMg'
  | 'cholesterolMg'
  | 'addedSugarG';

export type ExtendedNutrientProfile = {
  [K in ExtendedNutrientKey]: number | null;
};

export type NutrientRangeMap = Partial<Record<NutrientKey, { min: number; max: number }>>;

export type NutritionDataOrigin =
  | 'reference_table'
  | 'laboratory_measured'
  | 'ingredient_calculated'
  | 'estimated'
  | 'research_needed';

export type ReviewScope = 'nutrient-values' | 'recipe' | 'clinical-notes';

export type ReviewRecord = {
  reviewerId: string;
  reviewedAt: string;
  scope: ReviewScope;
  notes?: string;
};

export type SourceMetadata = {
  name: string;
  id?: string;
  fdcId?: string;
  url?: string;
  retrievedAt?: string | null;
};

export type SaltAssumption = {
  addedSaltG: number;
  basis: string;
};

export type AssumedRecipe = {
  ingredients: DishIngredientReference[];
  notes?: LocalizedText;
};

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

export type DishIngredientReference = {
  name: LocalizedText;
  weightG: number;
  fdcId: string | null;
  proxyNote?: LocalizedText;
};

export type GlycemicIndexReference = {
  value: number;
  citation: string;
  note?: LocalizedText;
};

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
  ingredients?: DishIngredientReference[];
  assumedRecipe?: AssumedRecipe;
  saltAssumption?: SaltAssumption;
  cookingMethod: LocalizedText;
  per100g: NullableNutrientProfile;
  provisionalPer100g?: NullableNutrientProfile;
  nutrientRanges?: NutrientRangeMap;
  extendedNutrients?: Partial<ExtendedNutrientProfile>;
  additionalMicronutrients?: AdditionalMicronutrient[];
  glycemicIndex?: GlycemicIndexReference | null;
  glycemicContext: LocalizedText;
  dataSource: string;
  source?: SourceMetadata;
  dataOrigin: NutritionDataOrigin;
  approvalStatus?: ApprovalStatus;
  requiresResearch?: boolean;
  isBaseline?: boolean;
  review?: ReviewRecord | null;
  sourceUrl?: string;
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
  | 'desserts'
  | 'prepared_dishes';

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
  source?: SourceMetadata;
  specification?: LocalizedText;
  specificationConfirmed?: boolean;
  proxyFor?: LocalizedText;
  dataOrigin: NutritionDataOrigin;
  approvalStatus?: ApprovalStatus;
  requiresResearch?: boolean;
  isBaseline?: boolean;
  review?: ReviewRecord | null;
  sourceUrl?: string;
  per100g: NullableNutrientProfile;
  provisionalPer100g?: NullableNutrientProfile;
  nutrientRanges?: NutrientRangeMap;
  extendedNutrients?: Partial<ExtendedNutrientProfile>;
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
  diseases: DiseaseGuideId[];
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
  | 'conditions'
  | 'calculators'
  | 'builder_compare'
  | 'library_cms'
  | 'ramadan'
  | 'diary'
  | 'about'
  | 'quality'
  | 'privacy'
  | 'admin'
  | 'login'
  | 'not_found';

export type EncyclopediaStats = {
  existingPreservedCount: number;
  existingDishesPreserved: number;
  existingFoodsPreserved: number;
  newRecordsAdded: number;
  totalCatalogCount: number;
  referenceTableCount: number;
  verifiedLabCount: number;
  calculatedOrEstimatedCount: number;
  researchNeededCount: number;
  pendingReviewCount: number;
};

export type AuthRole = 'user' | 'admin';

export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  role: AuthRole;
  reviewerId?: string | null;
  emailVerified?: boolean;
  totpEnabled?: boolean;
};

export type AuthStatusInfo = {
  user: AuthUser | null;
  features?: {
    publicSignupEnabled: boolean;
    emailFlowsEnabled: boolean;
    smtpConfigured: boolean;
    totpSupported: boolean;
    conditionGuidesEnabled?: boolean;
  };
};

export type EncyclopediaRecordOverride = {
  per100g?: Partial<NullableNutrientProfile>;
  provisionalPer100g?: Partial<NullableNutrientProfile>;
  nutrientRanges?: NutrientRangeMap;
  extendedNutrients?: Partial<ExtendedNutrientProfile>;
  servingSizeG?: number;
  sourceRef?: string;
  sourceUrl?: string;
  source?: SourceMetadata;
  assumedRecipe?: AssumedRecipe;
  saltAssumption?: SaltAssumption;
  specification?: LocalizedText;
  specificationConfirmed?: boolean;
  dataOrigin?: NutritionDataOrigin;
  review?: ReviewRecord | null;
  updatedAt: string;
  updatedBy?: string;
};

export type AdminAuditEntry = {
  id: string;
  at: string;
  actorEmail: string;
  action: string;
  target: string;
};

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'iftar' | 'suhoor';

export type DailyDiaryEntry = {
  id: string;
  mealSlot: MealSlot;
  itemKind: 'dish' | 'food';
  itemId: string;
  label: LocalizedText;
  grams: number;
  unitLabel?: string;
};

export type DailyDiaryTargets = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sodiumMg: number;
};

export type DailyDiaryRecord = {
  date: string;
  entries: DailyDiaryEntry[];
  targets?: DailyDiaryTargets;
  updatedAt: string;
};

export type FeedbackCategory =
  | 'nutrient_error'
  | 'source_correction'
  | 'missing_item'
  | 'translation'
  | 'other';

export type FeedbackStatus = 'open' | 'reviewed' | 'resolved';

export type FeedbackReport = {
  id: string;
  recordKey?: string | null;
  category: FeedbackCategory;
  message: string;
  suggestedSourceUrl?: string | null;
  contactEmail?: string | null;
  status: FeedbackStatus;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt: string;
};
