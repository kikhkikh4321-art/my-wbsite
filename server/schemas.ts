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

export const ConditionConsiderationSchema = z
  .object({
    condition: z.enum(['diabetes', 'hypertension', 'cardiovascular', 'obesity', 'ckd']),
    focusLevel: z.enum(['awareness', 'moderate_attention', 'high_attention']),
    note: LocalizedTextSchema,
    preparationTip: LocalizedTextSchema,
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
]);

export const DataOriginSchema = z.enum([
  'laboratory_measured',
  'ingredient_calculated',
  'estimated',
  'research_needed',
]);

export const ApprovalStatusSchema = z.enum(['approved', 'pending_review', 'rejected']);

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
    cookingMethod: LocalizedTextSchema.optional(),
    per100g: Per100gNutrientsSchema.optional(),
    glycemicContext: LocalizedTextSchema.optional(),
    conditionNotes: z.array(ConditionConsiderationSchema).max(10).optional(),
    dataSource: z.string().trim().min(1).max(280),
    dataOrigin: DataOriginSchema.optional(),
    approvalStatus: ApprovalStatusSchema.optional(),
    requiresResearch: z.boolean().optional(),
    isBaseline: z.boolean().optional(),
    reviewedAt: z.string().trim().max(40).optional(),
    reviewedBy: z.string().trim().max(160).optional(),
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
    dataOrigin: DataOriginSchema.optional(),
    approvalStatus: ApprovalStatusSchema.optional(),
    requiresResearch: z.boolean().optional(),
    isBaseline: z.boolean().optional(),
    per100g: Per100gNutrientsSchema.optional(),
    moistureYieldNote: LocalizedTextSchema.optional(),
    reviewedAt: z.string().trim().max(40).optional(),
    reviewedBy: z.string().trim().max(160).optional(),
  })
  .strict();

export const PatchRecordBodySchema = z
  .object({
    per100g: Per100gNutrientsSchema.optional(),
    servingSizeG: z.number().finite().min(1).max(2000).optional(),
    sourceRef: z.string().trim().min(1).max(280).optional(),
    dataOrigin: DataOriginSchema.optional(),
    reviewedAt: z.string().trim().max(40).optional(),
    reviewedBy: z.string().trim().max(160).optional(),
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
    })
    .strict(),
  z
    .object({
      email: z.string().trim().min(3).max(160),
      password: z.string().min(1).max(128),
      totpCode: z.string().trim().max(12).optional(),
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
    code: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit authentication code.'),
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
