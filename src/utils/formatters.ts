import type {
  AlgerianDish,
  Language,
  NullableNutrientProfile,
  NutrientKey,
  NutrientRangeMap,
  NutritionDataOrigin,
} from '../types/nutrition.ts';

export const UNAVAILABLE_LABEL: Record<Language, string> = {
  en: 'Unavailable',
  fr: 'Non disponible',
  ar: 'غير متوفر',
};

export const UNVERIFIED_LABEL: Record<Language, string> = {
  en: 'Unverified',
  fr: 'Non vérifié',
  ar: 'غير موثق',
};

export const WHO_SODIUM_DAILY_LIMIT_MG = 2000;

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

export function formatNutrientRange(
  range: { min: number; max: number } | undefined,
  servingG: number,
  basis: 'per100g' | 'perServing',
  decimals: number,
  unit = ''
): string | null {
  if (!range || !Number.isFinite(range.min) || !Number.isFinite(range.max)) {
    return null;
  }
  const minVal = scaleNullableNutrient(range.min, servingG, basis, decimals);
  const maxVal = scaleNullableNutrient(range.max, servingG, basis, decimals);
  if (minVal === null || maxVal === null) return null;
  const text = `${minVal}–${maxVal}`;
  return unit ? `${text} ${unit}` : text;
}

export function calculateWhoSodiumPercentPerServing(
  sodiumPer100g: number | null | undefined,
  servingSizeG: number
): number | null {
  if (
    sodiumPer100g === null ||
    sodiumPer100g === undefined ||
    !Number.isFinite(sodiumPer100g) ||
    !Number.isFinite(servingSizeG) ||
    servingSizeG <= 0
  ) {
    return null;
  }
  const mgPerServing = Math.round((sodiumPer100g * servingSizeG) / 100);
  return Math.round((mgPerServing / WHO_SODIUM_DAILY_LIMIT_MG) * 100);
}

export interface RamadanSodiumNote {
  mgRounded: number;
  percent: number;
  isHigh: boolean;
  message: string;
}

export function getIftarSodiumNote(
  sodiumMg: number | null | undefined,
  lang: Language,
  dailyLimitMg = WHO_SODIUM_DAILY_LIMIT_MG
): RamadanSodiumNote | null {
  if (
    sodiumMg === null ||
    sodiumMg === undefined ||
    !Number.isFinite(sodiumMg) ||
    sodiumMg <= 0 ||
    !Number.isFinite(dailyLimitMg) ||
    dailyLimitMg <= 0
  ) {
    return null;
  }
  const mgRounded = Math.round(sodiumMg);
  const percent = Math.round((mgRounded / dailyLimitMg) * 100);
  const mgFormatted = mgRounded
    .toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')
    .replace(/[\u00a0\u202f]/g, ' ');
  const limitFormatted = Math.round(dailyLimitMg)
    .toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')
    .replace(/[\u00a0\u202f]/g, ' ');
  const isHigh = percent >= 50;

  if (lang === 'ar') {
    return {
      mgRounded,
      percent,
      isHigh,
      message: isHigh
        ? `مرتفع الصوديوم: ~${mgFormatted} مغ، أي نحو ${percent}% من الحد اليومي — اشرب الماء واحرص على سحور قليل الملح.`
        : `الصوديوم: ~${mgFormatted} مغ، أي نحو ${percent}% من الحد اليومي (${limitFormatted} مغ).`,
    };
  }
  if (lang === 'fr') {
    return {
      mgRounded,
      percent,
      isHigh,
      message: isHigh
        ? `Riche en sodium : ~${mgFormatted} mg, soit environ ${percent} % de la limite quotidienne — buvez de l’eau et gardez un sahour pauvre en sel.`
        : `Sodium : ~${mgFormatted} mg, soit environ ${percent} % de la limite quotidienne (${limitFormatted} mg).`,
    };
  }
  return {
    mgRounded,
    percent,
    isHigh,
    message: isHigh
      ? `High in sodium: ~${mgFormatted} mg, about ${percent}% of the daily limit — drink water and keep suhoor low-salt.`
      : `Sodium: ~${mgFormatted} mg, about ${percent}% of the daily limit (${limitFormatted} mg).`,
  };
}

export type GlycemicLoadTier = 'low' | 'moderate' | 'high';

export interface DishGlycemicLoadResult {
  gi: number;
  citation: string;
  availableCarbsPerServingG: number;
  gl: number;
  tier: GlycemicLoadTier;
}

/**
 * Computes Glycemic Load per serving from a cited Glycemic Index and available carbohydrates:
 *   availableCarbsPerServing = max(0, carbsG - (fiberG ?? 0)) * servingSizeG / 100
 *   GL = (GI * availableCarbsPerServing) / 100
 * Returns null if the dish has no verified GI citation so UI never guesses a GL tier.
 */
export function calculateDishGlycemicLoad(
  dish: Pick<AlgerianDish, 'glycemicIndex' | 'per100g' | 'servingSizeG'>
): DishGlycemicLoadResult | null {
  const giEntry = dish.glycemicIndex;
  if (!giEntry || !Number.isFinite(giEntry.value) || giEntry.value <= 0) {
    return null;
  }
  const carbsG = dish.per100g.carbsG;
  if (carbsG === null || carbsG === undefined || !Number.isFinite(carbsG)) {
    return null;
  }
  const fiberG =
    dish.per100g.fiberG !== null && dish.per100g.fiberG !== undefined && Number.isFinite(dish.per100g.fiberG)
      ? Math.max(0, dish.per100g.fiberG)
      : 0;
  const availableCarbsPer100g = Math.max(0, carbsG - fiberG);
  const availableCarbsPerServingG = Number(((availableCarbsPer100g * dish.servingSizeG) / 100).toFixed(1));
  const gl = Number(((giEntry.value * availableCarbsPerServingG) / 100).toFixed(1));
  const tier: GlycemicLoadTier = gl <= 10 ? 'low' : gl < 20 ? 'moderate' : 'high';
  return {
    gi: giEntry.value,
    citation: giEntry.citation,
    availableCarbsPerServingG,
    gl,
    tier,
  };
}

export function getGlycemicLoadLabel(tier: GlycemicLoadTier, lang: Language): string {
  const map: Record<GlycemicLoadTier, Record<Language, string>> = {
    low: { en: 'Low GL', fr: 'CG Basse', ar: 'حمل سكري منخفض' },
    moderate: { en: 'Moderate GL', fr: 'CG Modérée', ar: 'حمل سكري متوسط' },
    high: { en: 'High GL', fr: 'CG Élevée', ar: 'حمل سكري مرتفع' },
  };
  return map[tier][lang];
}

export function hasUnavailableNutrients(profile: NullableNutrientProfile): boolean {
  return (Object.keys(profile) as NutrientKey[]).some((k) => profile[k] === null);
}

export function getDataOriginLabel(origin: NutritionDataOrigin | undefined, lang: Language): string {
  const resolved = origin ?? 'estimated';
  const map: Record<NutritionDataOrigin, Record<Language, string>> = {
    reference_table: {
      en: 'Reference Table',
      fr: 'Table de Référence',
      ar: 'جدول مرجعي',
    },
    laboratory_measured: {
      en: 'Lab Measured (Algerian Assay)',
      fr: 'Mesuré en Labo (Algérie)',
      ar: 'مقاس مخبرياً (عينة جزائرية)',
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
      en: 'Research in Progress',
      fr: 'Recherche en Cours',
      ar: 'بحث قيد الإجراء',
    },
  };
  return map[resolved][lang];
}

export function getDataOriginToneClass(origin: NutritionDataOrigin | undefined): string {
  switch (origin) {
    case 'reference_table':
      return 'text-[var(--mz-info-text)] font-semibold';
    case 'laboratory_measured':
      return 'text-[var(--mz-good-text)] font-semibold';
    case 'ingredient_calculated':
      return 'text-[var(--mz-info-text)] font-semibold';
    case 'estimated':
      return 'text-[var(--mz-mod-text)] font-semibold';
    case 'research_needed':
      return 'text-[var(--mz-high-text)] font-semibold';
    default:
      return 'text-[var(--mz-mod-text)] font-semibold';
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
 * Consistent per-serving educational mineral thresholds (WHO 2,000 mg Na/day; NKF/KDIGO K & P ranges):
 * - Sodium: Low <= 140 mg, Moderate 141-500 mg (<=25% WHO daily limit), High > 500 mg
 * - Potassium: Low <= 200 mg, Moderate 201-400 mg, High > 400 mg
 * - Phosphorus: Low <= 100 mg, Moderate 101-200 mg, High > 200 mg
 */
const MINERAL_THRESHOLDS_PER_SERVING: Record<ClinicalMineralKey, { lowMax: number; modMax: number }> = {
  sodiumMg: { lowMax: 140, modMax: 500 },
  potassiumMg: { lowMax: 200, modMax: 400 },
  phosphorusMg: { lowMax: 100, modMax: 200 },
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

/**
 * Classifies mineral amount per actual documented serving size for consistent reading
 * across cards and detail nutrient tables.
 * Evaluates the upper bound of any documented range when present (Phase 0.5).
 */
export function getClinicalMineralTierForServing(
  mineral: ClinicalMineralKey,
  per100gValue: number | null | undefined,
  servingSizeG: number,
  nutrientRanges?: NutrientRangeMap
): ClinicalMineralTier | null {
  const rangeMax = nutrientRanges?.[mineral]?.max;
  const effectivePer100g =
    rangeMax !== undefined && Number.isFinite(rangeMax)
      ? Math.max(rangeMax, per100gValue ?? 0)
      : per100gValue;
  if (
    effectivePer100g === null ||
    effectivePer100g === undefined ||
    !Number.isFinite(effectivePer100g) ||
    !Number.isFinite(servingSizeG) ||
    servingSizeG <= 0
  ) {
    return null;
  }
  const perServingVal = (effectivePer100g * servingSizeG) / 100;
  const { lowMax, modMax } = MINERAL_THRESHOLDS_PER_SERVING[mineral];
  if (perServingVal <= lowMax) return 'low';
  if (perServingVal <= modMax) return 'moderate';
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

export type MineralTrustLevel = 'reference' | 'calculated' | 'estimated' | 'unavailable';

/**
 * Classifies the evidentiary trust level of potassium and phosphorus values
 * for clinical nutrition display (renal/electrolyte awareness).
 */
export function getMineralTrust(record: {
  dataOrigin?: NutritionDataOrigin;
  per100g?: Partial<Record<'potassiumMg' | 'phosphorusMg', number | null>>;
  specificationConfirmed?: boolean;
}): {
  potassiumMg: MineralTrustLevel;
  phosphorusMg: MineralTrustLevel;
  overall: MineralTrustLevel;
} {
  const classify = (val: number | null | undefined): MineralTrustLevel => {
    if (
      record.dataOrigin === 'research_needed' ||
      val === null ||
      val === undefined ||
      !Number.isFinite(val)
    ) {
      return 'unavailable';
    }
    if (
      record.dataOrigin === 'laboratory_measured' ||
      (record.dataOrigin === 'reference_table' && record.specificationConfirmed !== false)
    ) {
      return 'reference';
    }
    if (record.dataOrigin === 'ingredient_calculated') {
      return 'calculated';
    }
    return 'estimated';
  };

  const potassiumMg = classify(record.per100g?.potassiumMg);
  const phosphorusMg = classify(record.per100g?.phosphorusMg);
  const overall: MineralTrustLevel =
    potassiumMg === 'unavailable' && phosphorusMg === 'unavailable'
      ? 'unavailable'
      : potassiumMg === 'estimated' || phosphorusMg === 'estimated'
      ? 'estimated'
      : potassiumMg === 'calculated' || phosphorusMg === 'calculated'
      ? 'calculated'
      : 'reference';

  return { potassiumMg, phosphorusMg, overall };
}

export function getMineralTrustTag(trust: MineralTrustLevel, lang: Language): string {
  const map: Record<MineralTrustLevel, Record<Language, string>> = {
    reference: { en: 'Reference', fr: 'Réf.', ar: 'مرجعي' },
    calculated: { en: 'Calc.', fr: 'Calc.', ar: 'محسوب' },
    estimated: { en: 'Est.', fr: 'Estim.', ar: 'تقديري' },
    unavailable: UNAVAILABLE_LABEL,
  };
  return map[trust][lang];
}

export function normalizeFoodTerm(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/['’`\-_()/.,]/g, ' ')
    .replace(/ou|oo/g, 'u')
    .replace(/ch/g, 'sh')
    .replace(/kh/g, 'x')
    .replace(/gh/g, 'g')
    .replace(/dh/g, 'd')
    .replace(/(u|a)(3|h|a)\b/g, '$1')
    .replace(/3/g, 'a')
    .replace(/7/g, 'h')
    .replace(/9/g, 'q')
    .replace(/5/g, 'x')
    .replace(/2/g, 'a')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const MULTILINGUAL_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['couscous', 'seksou', 'kouskous', 'taam', 'كسكس', 'طعام'],
  ['chakhchoukha', 'chekhchoukha', 'chakhchoka', 'shakhshukha', 'شخشوخه', 'شخشوخة'],
  ['chorba', 'shorba', 'jarri', 'djari', 'شربة', 'شوربه', 'جاري'],
  ['harira', 'hrira', 'حريرة'],
  ['frik', 'freekeh', 'فريك'],
  ['kesra', 'khobz', 'matlouh', 'matlou3', 'كسرة', 'مطلوع', 'خبز'],
  ['mhadjeb', 'mahdjouba', 'msemen', 'msemmen', 'محاجب', 'مسمن'],
  ['dobara', 'doubara', 'loubia', 'دوبارة', 'لوبيا'],
  ['makroud', 'makrout', 'مقروض', 'مقروط'],
  ['kalb el louz', 'qalb el louz', 'chamia', 'قلب اللوز', 'شامية'],
  ['deglet nour', 'degla', 'datte', 'dates', 'تمر', 'دقلة نور'],
  ['lben', 'leben', 'laban', 'لبن', 'رايب'],
  ['zitoune', 'zaitoun', 'olive', 'زيتون'],
  ['rechta', 'رشتة'],
  ['tlitli', 'تليتلي'],
  ['berkoukes', 'aich', 'بركوكس', 'عيش'],
  ['baghrir', 'بغرير'],
  ['sfenj', 'سفنج'],
  ['tamina', 'طمينة'],
  ['semolina', 'semoule', 'smid', 'سميد'],
  ['chickpeas', 'pois chiche', 'hommos', 'حمص'],
  ['lentils', 'lentilles', 'ades', 'عدس'],
];

const NORMALIZED_SYNONYM_CLUSTERS = MULTILINGUAL_SYNONYM_GROUPS.map((group) =>
  group.map((term) => normalizeFoodTerm(term))
);

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function expandNormalizedQueryVariants(qNorm: string): string[] {
  const variants = new Set<string>([qNorm]);
  for (const cluster of NORMALIZED_SYNONYM_CLUSTERS) {
    if (cluster.some((term) => term === qNorm || (qNorm.length >= 3 && term.includes(qNorm)))) {
      for (const alias of cluster) {
        variants.add(alias);
      }
    }
  }
  return Array.from(variants);
}

export function matchesMultilingualSearch(query: string, fields: (string | undefined)[]): boolean {
  const qRaw = query.trim().toLowerCase();
  if (!qRaw) return true;

  const hayRaw = fields.filter(Boolean).join(' ').toLowerCase();
  if (hayRaw.includes(qRaw)) return true;

  const qNorm = normalizeFoodTerm(query);
  if (!qNorm) return true;

  const hayNorm = normalizeFoodTerm(hayRaw);
  if (hayNorm.includes(qNorm)) return true;

  const hayPadded = ` ${hayNorm} `;
  const variants = expandNormalizedQueryVariants(qNorm);
  if (variants.some((variant) => variant !== qNorm && hayPadded.includes(` ${variant} `))) {
    return true;
  }

  const hayTokens = hayNorm.split(' ').filter((w) => w.length >= 2);
  const queryTokens = qNorm.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return true;

  return queryTokens.every((qt) => {
    if (hayNorm.includes(qt)) return true;
    const tokenVariants = expandNormalizedQueryVariants(qt);
    if (tokenVariants.some((tv) => tv !== qt && hayPadded.includes(` ${tv} `))) return true;
    const maxDist = qt.length >= 5 ? 1 : 0;
    if (maxDist === 0) return false;
    return hayTokens.some(
      (ht) =>
        ht[0] === qt[0] &&
        Math.abs(ht.length - qt.length) <= maxDist &&
        levenshteinDistance(qt, ht) <= maxDist
    );
  });
}


