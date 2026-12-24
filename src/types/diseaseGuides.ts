import type { AlgerianStapleId } from '../data/algerianStaples.ts';
import type { LocalizedText } from './nutrition.ts';

export const DISEASE_GUIDE_IDS = [
  'type-2-diabetes',
  'hypertension',
  'cardiovascular-dyslipidemia',
  'obesity-overweight',
  'ckd-non-dialysis',
  'hemodialysis',
  'crohns-disease',
  'ulcerative-colitis',
  'celiac-disease',
  'gout-hyperuricemia',
  'gastritis-gerd',
  'nafld-fatty-liver',
  'iron-deficiency-anemia',
  'osteoporosis',
  'gestational-diabetes',
] as const;

export type DiseaseGuideId = (typeof DISEASE_GUIDE_IDS)[number];

export type DiseaseGuideLevel = 'allowed' | 'moderate' | 'avoid';

export type DiseaseFoodGroup =
  | 'grains_breads'
  | 'legumes'
  | 'vegetables'
  | 'fruits'
  | 'proteins'
  | 'dairy'
  | 'fats_oils'
  | 'beverages'
  | 'spices_condiments'
  | 'sweets_snacks';

export type DiseaseClinicalCategory =
  | 'metabolic_cardio'
  | 'renal'
  | 'digestive'
  | 'bone_blood'
  | 'maternal';

export type DiseaseItemConfidence = 'standard' | 'individualize';

export interface DiseaseGuideItem {
  id: string;
  level: DiseaseGuideLevel;
  foodGroup: DiseaseFoodGroup;
  label: LocalizedText;
  foodId?: string;
  dishId?: string;
  stapleIds?: AlgerianStapleId[];
  reason: LocalizedText;
  portionNote?: LocalizedText;
  confidence?: DiseaseItemConfidence;
  archived?: boolean;
}

export interface DiseaseGuideVariant {
  id: string;
  label: LocalizedText;
  summary: LocalizedText;
  allowed: DiseaseGuideItem[];
  moderate: DiseaseGuideItem[];
  avoid: DiseaseGuideItem[];
  omittedStaples?: Partial<Record<AlgerianStapleId, LocalizedText>>;
}

export interface DiseaseGuideSource {
  organization: string;
  topic: string;
  title?: string;
  url?: string;
  verified: boolean;
  verifiedAt?: string;
}

export type DiseaseGuideEvidenceStatus =
  | 'draft_pending_clinical_review'
  | 'clinically_reviewed';

export interface DiseaseGuideReview {
  reviewerId: string;
  reviewerName: string;
  reviewedAt: string;
  notes?: string;
}

export interface DiseaseGuide {
  id: DiseaseGuideId;
  category: DiseaseClinicalCategory;
  name: LocalizedText;
  shortName: LocalizedText;
  summary: LocalizedText;
  aliases?: string[];
  variants?: DiseaseGuideVariant[];
  allowed?: DiseaseGuideItem[];
  moderate?: DiseaseGuideItem[];
  avoid?: DiseaseGuideItem[];
  omittedStaples?: Partial<Record<AlgerianStapleId, LocalizedText>>;
  generalTips: LocalizedText[];
  ramadanNote?: LocalizedText;
  ramadanNotApplicable?: LocalizedText;
  whenToSeeADoctor: LocalizedText;
  sources: DiseaseGuideSource[];
  sourcesIntroNote?: LocalizedText;
  sourcesNote?: LocalizedText;
  evidenceStatus: DiseaseGuideEvidenceStatus;
  review?: DiseaseGuideReview | null;
  archived?: boolean;
}

export type DiseaseGuideApprovalState = 'approved' | 'pending_review' | 'rejected';

export interface QuarantinedLegacyOverride {
  legacyKey: string;
  variantId: string;
  legacyItemId: string;
  reason: 'split_1_to_many' | 'unknown_item_id';
  candidateItemIds: string[];
  archivedPatch?: Partial<Omit<DiseaseGuideItem, 'id'>> & { archived?: boolean };
  legacyAddedItem?: DiseaseGuideItem;
  detectedAt: string;
}

export interface DiseaseGuideOverride {
  summary?: LocalizedText;
  generalTips?: LocalizedText[];
  ramadanNote?: LocalizedText;
  whenToSeeADoctor?: LocalizedText;
  evidenceStatus?: DiseaseGuideEvidenceStatus;
  review?: DiseaseGuideReview | null;
  archived?: boolean;
  /** Per-source human verification overrides keyed by 0-based source index */
  sourceVerifications?: Record<number, { verified: boolean; verifiedAt?: string }>;
  /** Keyed by `${variantId || 'default'}:${itemId}` */
  itemOverrides?: Record<
    string,
    Partial<Omit<DiseaseGuideItem, 'id'>> & { archived?: boolean }
  >;
  /** Custom items keyed by variantId ('default' when guide has no variants) */
  addedItems?: Record<string, DiseaseGuideItem[]>;
  /**
   * Legacy 1->many split or unknown item overrides that could not be auto-applied safely
   * and are quarantined for clinical re-review. Never applied publicly.
   */
  legacyNeedsReReview?: QuarantinedLegacyOverride[];
  updatedAt: string;
  updatedBy?: string;
}

export const DISEASE_GUIDE_LABELS: Record<DiseaseGuideId, LocalizedText> = {
  'type-2-diabetes': {
    en: 'Type 2 Diabetes & Prediabetes',
    fr: 'Diabète de Type 2 & Prédiabète',
    ar: 'السكري من النوع الثاني ومقدمات السكري',
  },
  hypertension: {
    en: 'Hypertension (High Blood Pressure)',
    fr: 'Hypertension Artérielle (HTA)',
    ar: 'ارتفاع ضغط الدم',
  },
  'cardiovascular-dyslipidemia': {
    en: 'Dyslipidemia & Cardiovascular Risk',
    fr: 'Dyslipidémie & Risque Cardiovasculaire',
    ar: 'اضطراب الدهون وصحة القلب والأوعية',
  },
  'obesity-overweight': {
    en: 'Overweight & Obesity Management',
    fr: 'Surpoids & Obésité',
    ar: 'زيادة الوزن والسمنة',
  },
  'ckd-non-dialysis': {
    en: 'Chronic Kidney Disease (Non-Dialysis)',
    fr: 'Maladie Rénale Chronique (Hors Dialyse)',
    ar: 'مرض الكلى المزمن (قبل غسيل الكلى)',
  },
  hemodialysis: {
    en: 'Hemodialysis',
    fr: 'Hémodialyse',
    ar: 'مرضى غسيل الكلى (تصفية الدم)',
  },
  'crohns-disease': {
    en: "Crohn's Disease",
    fr: 'Maladie de Crohn',
    ar: 'داء كرون',
  },
  'ulcerative-colitis': {
    en: 'Ulcerative Colitis',
    fr: 'Rectocolite Hémorragique (RCH)',
    ar: 'التهاب القولون التقرحي',
  },
  'celiac-disease': {
    en: 'Celiac Disease (Gluten-Free)',
    fr: 'Maladie Cœliaque (Sans Gluten)',
    ar: 'السيلياك (حساسية القمح / الداء البطني)',
  },
  'gout-hyperuricemia': {
    en: 'Gout & Hyperuricemia',
    fr: 'Goutte & Hyperuricémie',
    ar: 'النقرس وارتفاع حمض اليوريك',
  },
  'gastritis-gerd': {
    en: 'Gastritis & Acid Reflux (GERD)',
    fr: 'Gastrite & Reflux Gastro-Œsophagien (RGO)',
    ar: 'التهاب المعدة والارتجاع المريئي',
  },
  'nafld-fatty-liver': {
    en: 'Fatty Liver Disease (NAFLD / MASLD)',
    fr: 'Stéatose Hépatique (NAFLD / MASLD)',
    ar: 'تشحم الكبد (الكبد الدهني)',
  },
  'iron-deficiency-anemia': {
    en: 'Iron-Deficiency Anemia',
    fr: 'Anémie Ferriprive (Carence en Fer)',
    ar: 'فقر الدم الناجم عن نقص الحديد',
  },
  osteoporosis: {
    en: 'Osteoporosis & Bone Health',
    fr: 'Ostéoporose & Santé Osseuse',
    ar: 'هشاشة العظام وصحة العظام',
  },
  'gestational-diabetes': {
    en: 'Gestational Diabetes',
    fr: 'Diabète Gestationnel',
    ar: 'سكري الحمل',
  },
};
