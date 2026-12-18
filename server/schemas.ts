import { z } from 'zod';

export const MAX_CSV_BYTES = 250_000;
export const MAX_CSV_ROWS = 500;

export const LocalizedTextSchema = z
  .object({
    en: z.string().trim().min(1).max(600),
    fr: z.string().trim().max(600).optional(),
    ar: z.string().trim().max(600).optional(),
  })
  .strict();

export const CompleteLocalizedTextSchema = z
  .object({
    en: z.string().trim().min(1).max(600),
    fr: z.string().trim().min(1).max(600),
    ar: z.string().trim().min(1).max(600),
  })
  .strict();

export const RegionalVariationSchema = z
  .object({
    region: LocalizedTextSchema,
    variationName: LocalizedTextSchema,
    differences: LocalizedTextSchema,
  })
  .strict();


export const DishCategorySchema = z.enum([
  'couscous',
  'soup',
  'tajine_stew',
  'flatbread_pastry',
  'legume_dish',
  'regional_dish',
  'bread_dough',
  'dessert',
  'traditional_drink',
]);

export const FoodCategorySchema = z.enum([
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
  'prepared_dishes',
]);

export const DataOriginSchema = z.enum([
  'reference_table',
  'laboratory_measured',
  'ingredient_calculated',
  'estimated',
  'research_needed',
]);

export const ApprovalStatusSchema = z.enum(['approved', 'pending_review', 'rejected']);

export const ReviewScopeSchema = z.enum(['nutrient-values', 'recipe', 'clinical-notes']);

export const ReviewSchema = z
  .object({
    reviewerId: z.string().trim().min(1).max(120),
    reviewedAt: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'reviewedAt must be YYYY-MM-DD.'),
    scope: ReviewScopeSchema,
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const SourceMetadataSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    id: z.string().trim().max(120).optional(),
    fdcId: z.string().trim().max(60).optional(),
    url: z.string().trim().url().max(400).optional(),
    retrievedAt: z.string().trim().max(40).nullable().optional(),
  })
  .strict();

export const SaltAssumptionSchema = z
  .object({
    addedSaltG: z.number().finite().min(0).max(50),
    basis: z.string().trim().min(1).max(240),
  })
  .strict();

export const DishIngredientReferenceSchema = z
  .object({
    name: LocalizedTextSchema,
    weightG: z.number().finite().min(0.1).max(5000),
    fdcId: z.string().trim().max(80).nullable(),
    proxyNote: LocalizedTextSchema.optional(),
  })
  .strict();

export const AssumedRecipeSchema = z
  .object({
    ingredients: z.array(DishIngredientReferenceSchema).min(1).max(60),
    notes: LocalizedTextSchema.optional(),
  })
  .strict();

const NutrientRangeEntrySchema = z
  .object({
    min: z.number().finite().min(0).max(50000),
    max: z.number().finite().min(0).max(50000),
  })
  .strict()
  .refine((v) => v.max >= v.min, { message: 'Range max must be >= min.' });

export const NutrientRangeMapSchema = z
  .object({
    energyKcal: NutrientRangeEntrySchema.optional(),
    proteinG: NutrientRangeEntrySchema.optional(),
    carbsG: NutrientRangeEntrySchema.optional(),
    fiberG: NutrientRangeEntrySchema.optional(),
    sugarG: NutrientRangeEntrySchema.optional(),
    totalFatG: NutrientRangeEntrySchema.optional(),
    saturatedFatG: NutrientRangeEntrySchema.optional(),
    sodiumMg: NutrientRangeEntrySchema.optional(),
    potassiumMg: NutrientRangeEntrySchema.optional(),
    phosphorusMg: NutrientRangeEntrySchema.optional(),
    calciumMg: NutrientRangeEntrySchema.optional(),
    ironMg: NutrientRangeEntrySchema.optional(),
    vitaminCMg: NutrientRangeEntrySchema.optional(),
  })
  .strict();

const NullableNutrientValue = z.union([
  z.number().finite().min(0).max(50000),
  z.null(),
]);

export const Per100gNutrientsSchema = z
  .object({
    energyKcal: NullableNutrientValue.optional(),
    proteinG: NullableNutrientValue.optional(),
    carbsG: NullableNutrientValue.optional(),
    fiberG: NullableNutrientValue.optional(),
    sugarG: NullableNutrientValue.optional(),
    totalFatG: NullableNutrientValue.optional(),
    saturatedFatG: NullableNutrientValue.optional(),
    sodiumMg: NullableNutrientValue.optional(),
    potassiumMg: NullableNutrientValue.optional(),
    phosphorusMg: NullableNutrientValue.optional(),
    calciumMg: NullableNutrientValue.optional(),
    ironMg: NullableNutrientValue.optional(),
    vitaminCMg: NullableNutrientValue.optional(),
    vitaminAUg: NullableNutrientValue.optional(),
    vitaminB12Ug: NullableNutrientValue.optional(),
    folateUg: NullableNutrientValue.optional(),
    zincMg: NullableNutrientValue.optional(),
    magnesiumMg: NullableNutrientValue.optional(),
    cholesterolMg: NullableNutrientValue.optional(),
    addedSugarG: NullableNutrientValue.optional(),
  })
  .strict();

export const CreateDishBodySchema = z
  .object({
    id: z.string().trim().max(120).optional(),
    name: LocalizedTextSchema,
    alternativeNames: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    region: LocalizedTextSchema.optional(),
    originNote: LocalizedTextSchema.optional(),
    regionalVariations: z.array(RegionalVariationSchema).max(5).optional(),
    category: DishCategorySchema.optional(),
    preparationState: z.enum(['cooked', 'raw']).optional(),
    servingSizeG: z.number().finite().min(1).max(2000).optional(),
    servingLabel: LocalizedTextSchema.optional(),
    description: LocalizedTextSchema.optional(),
    keyIngredients: LocalizedTextSchema.optional(),
    ingredients: z.array(DishIngredientReferenceSchema).max(60).optional(),
    assumedRecipe: AssumedRecipeSchema.optional(),
    saltAssumption: SaltAssumptionSchema.optional(),
    cookingMethod: LocalizedTextSchema.optional(),
    per100g: Per100gNutrientsSchema.optional(),
    provisionalPer100g: Per100gNutrientsSchema.optional(),
    nutrientRanges: NutrientRangeMapSchema.optional(),
    glycemicContext: LocalizedTextSchema.optional(),
    conditionNotes: z.unknown().optional(),
    dataSource: z.string().trim().min(1).max(280),
    source: SourceMetadataSchema.optional(),
    sourceUrl: z.string().trim().url().max(400).optional(),
    dataOrigin: DataOriginSchema.optional(),
    approvalStatus: ApprovalStatusSchema.optional(),
    requiresResearch: z.boolean().optional(),
    isBaseline: z.boolean().optional(),
    review: ReviewSchema.nullable().optional(),
  })
  .strict();

export const CreateFoodBodySchema = z
  .object({
    id: z.string().trim().max(120).optional(),
    name: LocalizedTextSchema,
    alternativeNames: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    region: LocalizedTextSchema.optional(),
    originNote: LocalizedTextSchema.optional(),
    regionalVariations: z.array(RegionalVariationSchema).max(5).optional(),
    category: FoodCategorySchema.optional(),
    state: z.enum(['raw', 'cooked']).optional(),
    stateDetail: LocalizedTextSchema.optional(),
    brand: z.string().trim().max(120).optional(),
    defaultServingG: z.number().finite().min(1).max(2000).optional(),
    servingSizeG: z.number().finite().min(1).max(2000).optional(),
    servingLabel: LocalizedTextSchema.optional(),
    sourceRef: z.string().trim().min(1).max(280),
    source: SourceMetadataSchema.optional(),
    sourceUrl: z.string().trim().url().max(400).optional(),
    specification: LocalizedTextSchema.optional(),
    specificationConfirmed: z.boolean().optional(),
    dataOrigin: DataOriginSchema.optional(),
    approvalStatus: ApprovalStatusSchema.optional(),
    requiresResearch: z.boolean().optional(),
    isBaseline: z.boolean().optional(),
    per100g: Per100gNutrientsSchema.optional(),
    provisionalPer100g: Per100gNutrientsSchema.optional(),
    nutrientRanges: NutrientRangeMapSchema.optional(),
    moistureYieldNote: LocalizedTextSchema.optional(),
    review: ReviewSchema.nullable().optional(),
  })
  .strict();

export const PatchRecordBodySchema = z
  .object({
    per100g: Per100gNutrientsSchema.optional(),
    provisionalPer100g: Per100gNutrientsSchema.optional(),
    nutrientRanges: NutrientRangeMapSchema.optional(),
    servingSizeG: z.number().finite().min(1).max(2000).optional(),
    sourceRef: z.string().trim().min(1).max(280).optional(),
    sourceUrl: z.string().trim().url().max(400).optional(),
    source: SourceMetadataSchema.optional(),
    assumedRecipe: AssumedRecipeSchema.optional(),
    saltAssumption: SaltAssumptionSchema.optional(),
    specification: LocalizedTextSchema.optional(),
    specificationConfirmed: z.boolean().optional(),
    dataOrigin: DataOriginSchema.optional(),
    conditionNotes: z.unknown().optional(),
    review: ReviewSchema.nullable().optional(),
  })
  .strict();

export const ApprovalPatchBodySchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(3)
      .max(200)
      .regex(/^(dish|food):[a-zA-Z0-9._-]+$/),
    status: ApprovalStatusSchema,
  })
  .strict();

export const ImportCsvBodySchema = z
  .object({
    csvText: z
      .string()
      .trim()
      .min(1)
      .max(MAX_CSV_BYTES, `CSV exceeds maximum size of ${MAX_CSV_BYTES} characters.`)
      .refine((txt) => {
        const lineCount = txt.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
        return lineCount <= MAX_CSV_ROWS + 1;
      }, `CSV exceeds maximum of ${MAX_CSV_ROWS} data rows.`),
  })
  .strict();

export const RegisterBodySchema = z
  .object({
    email: z.string().trim().min(3).max(160),
    displayName: z.string().trim().min(1).max(80).optional(),
    password: z.string().min(10).max(128),
  })
  .passthrough();

export const LoginBodySchema = z
  .object({
    email: z.string().trim().min(3).max(160),
    password: z.string().min(1).max(128),
  })
  .strict();

export const AdminLoginBodySchema = z.union([
  z
    .object({
      passcode: z.string().min(1).max(256),
      totpCode: z.string().trim().max(12).optional(),
      recoveryCode: z.string().trim().max(32).optional(),
    })
    .strict(),
  z
    .object({
      email: z.string().trim().min(3).max(160),
      password: z.string().min(1).max(128),
      totpCode: z.string().trim().max(12).optional(),
      recoveryCode: z.string().trim().max(32).optional(),
    })
    .strict(),
]);

export const EmailOnlyBodySchema = z
  .object({
    email: z.string().trim().min(3).max(160),
  })
  .strict();

export const VerifyEmailBodySchema = z
  .object({
    token: z.string().trim().min(8).max(256),
  })
  .strict();

export const ResetPasswordBodySchema = z
  .object({
    token: z.string().trim().min(8).max(256),
    newPassword: z.string().min(10).max(128),
  })
  .strict();

export const TotpCodeBodySchema = z
  .object({
    code: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit authentication code.'),
  })
  .strict();

export const TotpDisableBodySchema = z
  .object({
    password: z.string().min(1).max(128),
    code: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit authentication code.').optional(),
    recoveryCode: z.string().trim().min(6).max(32).optional(),
  })
  .strict()
  .refine((val) => Boolean(val.code || val.recoveryCode), {
    message: 'Either a 6-digit TOTP code or a recovery code is required.',
  });

export const DeleteAccountBodySchema = z
  .object({
    password: z.string().min(1).max(128),
  })
  .strict();

export const DiaryEntrySchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'iftar', 'suhoor']),
    itemKind: z.enum(['dish', 'food']),
    itemId: z.string().trim().min(1).max(160),
    label: LocalizedTextSchema,
    grams: z.number().finite().min(1).max(3000),
    unitLabel: z.string().trim().max(60).optional(),
  })
  .strict();

export const SaveDiaryDayBodySchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    entries: z.array(DiaryEntrySchema).max(60),
    targets: z
      .object({
        calories: z.number().finite().min(500).max(8000),
        proteinG: z.number().finite().min(10).max(500),
        carbsG: z.number().finite().min(10).max(1000),
        fatG: z.number().finite().min(10).max(400),
        sodiumMg: z.number().finite().min(200).max(6000),
      })
      .strict()
      .optional(),
  })
  .strict();

export const FeedbackCategorySchema = z.enum([
  'nutrient_error',
  'source_correction',
  'missing_item',
  'translation',
  'other',
]);

export const FeedbackStatusSchema = z.enum(['open', 'reviewed', 'resolved']);

export const FeedbackReportBodySchema = z
  .object({
    recordKey: z
      .string()
      .trim()
      .max(200)
      .regex(/^(dish|food|condition):[a-zA-Z0-9._-]+$/, 'Record key must use dish:<id>, food:<id>, or condition:<id> format.')
      .optional()
      .nullable(),
    category: FeedbackCategorySchema,
    message: z.string().trim().min(10, 'Description must be at least 10 characters.').max(1500),
    suggestedSourceUrl: z
      .string()
      .trim()
      .url('Suggested source URL must be valid http(s).')
      .max(400)
      .refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://.')
      .optional()
      .nullable(),
    contactEmail: z.string().trim().max(160).optional().nullable(),
  })
  .strict();

export const FeedbackStatusPatchSchema = z
  .object({
    status: FeedbackStatusSchema,
    adminNotes: z.string().trim().max(500).optional().nullable(),
  })
  .strict();

export const DiseaseGuideLevelSchema = z.enum(['allowed', 'moderate', 'avoid']);

export const DiseaseFoodGroupSchema = z.enum([
  'grains_breads',
  'legumes',
  'vegetables',
  'fruits',
  'proteins',
  'dairy',
  'fats_oils',
  'beverages',
  'spices_condiments',
  'sweets_snacks',
]);

export const DiseaseGuidePatchSchema = z
  .object({
    summary: CompleteLocalizedTextSchema.optional(),
    generalTips: z.array(CompleteLocalizedTextSchema).min(1).max(12).optional(),
    ramadanNote: CompleteLocalizedTextSchema.nullable().optional(),
    whenToSeeADoctor: CompleteLocalizedTextSchema.optional(),
    archived: z.boolean().optional(),
    approvalStatus: ApprovalStatusSchema.optional(),
  })
  .strict();

export const DiseaseItemConfidenceSchema = z.enum(['standard', 'individualize']);

export const DiseaseGuideItemCreateSchema = z
  .object({
    id: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9._-]{2,120}$/)
      .optional(),
    variantId: z.string().trim().min(1).max(80).optional(),
    level: DiseaseGuideLevelSchema,
    foodGroup: DiseaseFoodGroupSchema,
    label: CompleteLocalizedTextSchema,
    foodId: z.string().trim().min(1).max(160).optional().nullable(),
    dishId: z.string().trim().min(1).max(160).optional().nullable(),
    reason: CompleteLocalizedTextSchema,
    portionNote: CompleteLocalizedTextSchema.optional().nullable(),
    confidence: DiseaseItemConfidenceSchema.optional(),
  })
  .strict();

export const DiseaseGuideItemPatchSchema = z
  .object({
    variantId: z.string().trim().min(1).max(80).optional(),
    level: DiseaseGuideLevelSchema.optional(),
    foodGroup: DiseaseFoodGroupSchema.optional(),
    label: CompleteLocalizedTextSchema.optional(),
    foodId: z.string().trim().min(1).max(160).optional().nullable(),
    dishId: z.string().trim().min(1).max(160).optional().nullable(),
    reason: CompleteLocalizedTextSchema.optional(),
    portionNote: CompleteLocalizedTextSchema.optional().nullable(),
    confidence: DiseaseItemConfidenceSchema.optional(),
    archived: z.boolean().optional(),
    justification: z.string().trim().max(500).optional(),
  })
  .strict();

export const DiseaseGuideReviewBodySchema = z
  .object({
    action: z.enum(['sign_off', 'clear']).default('sign_off'),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const DiseaseGuideSourceVerificationBodySchema = z
  .object({
    verified: z.boolean(),
  })
  .strict();

export const DiseaseGuideCsvImportSchema = z
  .object({
    csvText: z
      .string()
      .trim()
      .min(1)
      .max(MAX_CSV_BYTES, `CSV exceeds maximum size of ${MAX_CSV_BYTES} characters.`),
    justification: z.string().trim().max(500).optional(),
  })
  .strict();
