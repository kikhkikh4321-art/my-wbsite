import {
  Language,
  NullableNutrientProfile,
  NutrientKey,
  NutritionDataOrigin,
} from '../types/nutrition';

export const UNAVAILABLE_LABEL: Record<Language, string> = {
  en: 'Unavailable',
  fr: 'Non disponible',
  ar: 'غير متوفر',
};

export function formatNutrientValue(
  value: number | null | undefined,
  decimals: number,
  lang: Language,
  unit = ''
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_LABEL[lang];
  }
  const formatted = decimals === 0 ? String(Math.round(value)) : Number(value.toFixed(decimals)).toString();
  return unit ? `${formatted} ${unit}` : formatted;
}

export function scaleNullableNutrient(
  value: number | null | undefined,
  servingG: number,
  basis: 'per100g' | 'perServing',
  decimals = 1
): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  const scaled = basis === 'per100g' ? value : (value * servingG) / 100;
  return decimals === 0 ? Math.round(scaled) : Number(scaled.toFixed(decimals));
}

export function hasUnavailableNutrients(profile: NullableNutrientProfile): boolean {
  return (Object.keys(profile) as NutrientKey[]).some((k) => profile[k] === null);
}

export function getDataOriginLabel(origin: NutritionDataOrigin | undefined, lang: Language): string {
  const resolved = origin ?? 'ingredient_calculated';
  const map: Record<NutritionDataOrigin, Record<Language, string>> = {
    laboratory_measured: {
      en: 'Lab Measured',
      fr: 'Mesuré en Labo',
      ar: 'مقاس مخبرياً',
    },
    ingredient_calculated: {
      en: 'Ingredient Calculated',
      fr: 'Calculé par Ingrédients',
      ar: 'محسوب من المكونات',
    },
    estimated: {
      en: 'Estimated Value',
      fr: 'Valeur Estimée',
      ar: 'قيمة تقديرية',
    },
    research_needed: {
      en: 'Research Needed',
      fr: 'Recherche Requise',
      ar: 'يتطلب بحثاً علمياً',
    },
  };
  return map[resolved][lang];
}

export function getDataOriginToneClass(origin: NutritionDataOrigin | undefined): string {
  switch (origin) {
    case 'laboratory_measured':
      return 'text-[var(--mz-good-text)] font-semibold';
    case 'ingredient_calculated':
      return 'text-[var(--mz-info-text)] font-semibold';
    case 'estimated':
      return 'text-[var(--mz-mod-text)] font-semibold';
    case 'research_needed':
      return 'text-[var(--mz-high-text)] font-semibold';
    default:
      return 'text-[var(--mz-info-text)] font-semibold';
  }
}

export type ClinicalMineralKey = 'sodiumMg' | 'potassiumMg' | 'phosphorusMg';
export type ClinicalMineralTier = 'low' | 'moderate' | 'high';

const MINERAL_THRESHOLDS_PER_100G: Record<ClinicalMineralKey, { lowMax: number; modMax: number }> = {
  sodiumMg: { lowMax: 140, modMax: 400 },
  potassiumMg: { lowMax: 200, modMax: 400 },
  phosphorusMg: { lowMax: 100, modMax: 250 },
};

/**
 * Classifies relative mineral density per 100 g for educational reading context.
 * Does NOT label any food universally safe or unsafe for a medical condition.
 */
export function getClinicalMineralTier(
  mineral: ClinicalMineralKey,
  per100gValue: number | null | undefined
): ClinicalMineralTier | null {
  if (per100gValue === null || per100gValue === undefined || !Number.isFinite(per100gValue)) {
    return null;
  }
  const { lowMax, modMax } = MINERAL_THRESHOLDS_PER_100G[mineral];
  if (per100gValue <= lowMax) return 'low';
  if (per100gValue <= modMax) return 'moderate';
  return 'high';
}

export function getClinicalMineralTextClass(tier: ClinicalMineralTier | null): string {
  if (tier === 'low') return 'text-[var(--mz-good-text)]';
  if (tier === 'moderate') return 'text-[var(--mz-mod-text)]';
  if (tier === 'high') return 'text-[var(--mz-high-text)]';
  return 'text-[var(--mz-subtle)]';
}

export function getClinicalMineralLabel(tier: ClinicalMineralTier, lang: Language): string {
  const map: Record<ClinicalMineralTier, Record<Language, string>> = {
    low: { en: 'Low', fr: 'Bas', ar: 'منخفض' },
    moderate: { en: 'Moderate', fr: 'Modéré', ar: 'متوسط' },
    high: { en: 'High', fr: 'Élevé', ar: 'مرتفع' },
  };
  return map[tier][lang];
}

export function normalizeFoodTerm(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/['’`\-_()/.,]/g, ' ')
    .replace(/ou/g, 'u')
    .replace(/(u|a)(3|h|a)\b/g, '$1')
    .replace(/3/g, 'a')
    .replace(/7/g, 'h')
    .replace(/9/g, 'q')
    .replace(/\s+/g, ' ')
    .trim();
}
