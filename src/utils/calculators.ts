import { Language, LocalizedText, NullableNutrientProfile } from '../types/nutrition';

export type SexOption = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type CalorieGoal = 'loss_mild' | 'loss_moderate' | 'maintain' | 'gain_lean';

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: LocalizedText };

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

function isFinitePositive(val: number, min: number, max: number): boolean {
  return Number.isFinite(val) && val >= min && val <= max;
}

// 1. BMI Calculator
export function calculateBMI(weightKg: number, heightCm: number): ValidationResult<{
  bmi: number;
  category: LocalizedText;
}> {
  if (!isFinitePositive(weightKg, 20, 350)) {
    return {
      ok: false,
      error: {
        en: 'Enter a valid weight between 20 and 350 kg.',
        fr: 'Saisissez un poids valide entre 20 et 350 kg.',
        ar: 'أدخل وزناً صحيحاً بين 20 و 350 كغ.',
      },
    };
  }
  if (!isFinitePositive(heightCm, 90, 250)) {
    return {
      ok: false,
      error: {
        en: 'Enter a valid height between 90 and 250 cm.',
        fr: 'Saisissez une taille valide entre 90 et 250 cm.',
        ar: 'أدخل طولاً صحيحاً بين 90 و 250 سم.',
      },
    };
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  let category: LocalizedText;
  if (bmi < 18.5) {
    category = { en: 'Underweight (< 18.5 kg/m²)', fr: 'Insuffisance pondérale (< 18,5 kg/m²)', ar: 'نقص الوزن (< 18.5 كغ/م²)' };
  } else if (bmi < 25) {
    category = { en: 'Normal range (18.5–24.9 kg/m²)', fr: 'Corpulence normale (18,5–24,9 kg/m²)', ar: 'الوزن الطبيعي (18.5–24.9 كغ/م²)' };
  } else if (bmi < 30) {
    category = { en: 'Overweight (25.0–29.9 kg/m²)', fr: 'Surpoids (25,0–29,9 kg/m²)', ar: 'زيادة الوزن (25.0–29.9 كغ/م²)' };
  } else {
    category = { en: 'Obesity range (≥ 30.0 kg/m²)', fr: 'Obésité (≥ 30,0 kg/m²)', ar: 'السمنة (≥ 30.0 كغ/م²)' };
  }
  return { ok: true, data: { bmi, category } };
}

// 2. BMR Calculator (Mifflin-St Jeor + Revised Harris-Benedict comparison)
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: SexOption
): ValidationResult<{
  mifflinKcal: number;
  harrisBenedictKcal: number;
}> {
  if (!isFinitePositive(weightKg, 20, 350)) {
    return {
      ok: false,
      error: {
        en: 'Weight must be between 20 and 350 kg.',
        fr: 'Le poids doit être compris entre 20 et 350 kg.',
        ar: 'يجب أن يكون الوزن بين 20 و 350 كغ.',
      },
    };
  }
  if (!isFinitePositive(heightCm, 90, 250)) {
    return {
      ok: false,
      error: {
        en: 'Height must be between 90 and 250 cm.',
        fr: 'La taille doit être comprise entre 90 et 250 cm.',
        ar: 'يجب أن يكون الطول بين 90 و 250 سم.',
      },
    };
  }
  if (!isFinitePositive(ageYears, 10, 110)) {
    return {
      ok: false,
      error: {
        en: 'Age must be between 10 and 110 years.',
        fr: 'L’âge doit être compris entre 10 et 110 ans.',
        ar: 'يجب أن يكون العمر بين 10 و 110 سنوات.',
      },
    };
  }
  const mifflinRaw =
    sex === 'male'
      ? 10 * weightKg + 6.25 * heightCm - 5 * ageYears + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * ageYears - 161;
  const harrisRaw =
    sex === 'male'
      ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * ageYears
      : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * ageYears;
  return {
    ok: true,
    data: {
      mifflinKcal: Math.round(mifflinRaw),
      harrisBenedictKcal: Math.round(harrisRaw),
    },
  };
}

// 3. TDEE Calculator
export function calculateTDEE(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: SexOption,
  activity: ActivityLevel
): ValidationResult<{ bmrKcal: number; multiplier: number; tdeeKcal: number }> {
  const bmrRes = calculateBMR(weightKg, heightCm, ageYears, sex);
  if (!bmrRes.ok) return bmrRes;
  const multiplier = ACTIVITY_FACTORS[activity];
  return {
    ok: true,
    data: {
      bmrKcal: bmrRes.data.mifflinKcal,
      multiplier,
      tdeeKcal: Math.round(bmrRes.data.mifflinKcal * multiplier),
    },
  };
}

// 4. Calorie Requirements Calculator
export function calculateCalorieTarget(
  tdeeKcal: number,
  goal: CalorieGoal
): ValidationResult<{ targetKcal: number; deltaKcal: number }> {
  if (!isFinitePositive(tdeeKcal, 700, 7500)) {
    return {
      ok: false,
      error: {
        en: 'Baseline TDEE must be between 700 and 7500 kcal/day.',
        fr: 'La dépense totale (TDEE) doit être comprise entre 700 et 7500 kcal/jour.',
        ar: 'يجب أن يكون إجمالي الطاقة اليومية بين 700 و 7500 سعرة/يوم.',
      },
    };
  }
  const deltas: Record<CalorieGoal, number> = {
    loss_mild: -300,
    loss_moderate: -500,
    maintain: 0,
    gain_lean: 300,
  };
  const deltaKcal = deltas[goal];
  return {
    ok: true,
    data: {
      targetKcal: Math.max(1100, Math.round(tdeeKcal + deltaKcal)),
      deltaKcal,
    },
  };
}

// 5. Protein Requirements Calculator
export function calculateProteinRequirement(
  weightKg: number,
  factorGPerKg: number
): ValidationResult<{ gramsPerDay: number; kcalFromProtein: number }> {
  if (!isFinitePositive(weightKg, 20, 350)) {
    return {
      ok: false,
      error: {
        en: 'Weight must be between 20 and 350 kg.',
        fr: 'Le poids doit être entre 20 et 350 kg.',
        ar: 'يجب أن يكون الوزن بين 20 و 350 كغ.',
      },
    };
  }
  if (!isFinitePositive(factorGPerKg, 0.5, 3.0)) {
    return {
      ok: false,
      error: {
        en: 'Protein factor must be between 0.5 and 3.0 g/kg.',
        fr: 'Le facteur protéique doit être entre 0,5 et 3,0 g/kg.',
        ar: 'يجب أن يكون معامل البروتين بين 0.5 و 3.0 غ/كغ.',
      },
    };
  }
  const gramsPerDay = Number((weightKg * factorGPerKg).toFixed(1));
  return {
    ok: true,
    data: {
      gramsPerDay,
      kcalFromProtein: Math.round(gramsPerDay * 4),
    },
  };
}

// 6. Carbohydrate Requirements Calculator
export function calculateCarbRequirement(
  targetKcal: number,
  carbPercent: number
): ValidationResult<{ gramsPerDay: number; kcalFromCarbs: number }> {
  if (!isFinitePositive(targetKcal, 800, 7500)) {
    return {
      ok: false,
      error: {
        en: 'Daily energy target must be between 800 and 7500 kcal.',
        fr: 'L’objectif énergétique doit être entre 800 et 7500 kcal.',
        ar: 'يجب أن يكون هدف السعرات بين 800 و 7500 سعرة.',
      },
    };
  }
  if (!isFinitePositive(carbPercent, 15, 75)) {
    return {
      ok: false,
      error: {
        en: 'Carbohydrate share must be between 15% and 75%.',
        fr: 'La part glucidique doit être entre 15 % et 75 %.',
        ar: 'يجب أن تكون نسبة الكربوهيدرات بين 15% و 75%.',
      },
    };
  }
  const kcalFromCarbs = Math.round((targetKcal * carbPercent) / 100);
  const gramsPerDay = Number((kcalFromCarbs / 4).toFixed(1));
  return { ok: true, data: { gramsPerDay, kcalFromCarbs } };
}

// 7. Fat Requirements Calculator
export function calculateFatRequirement(
  targetKcal: number,
  fatPercent: number
): ValidationResult<{ gramsPerDay: number; kcalFromFat: number; maxSatFatGrams: number }> {
  if (!isFinitePositive(targetKcal, 800, 7500)) {
    return {
      ok: false,
      error: {
        en: 'Daily energy target must be between 800 and 7500 kcal.',
        fr: 'L’objectif énergétique doit être entre 800 et 7500 kcal.',
        ar: 'يجب أن يكون هدف السعرات بين 800 و 7500 سعرة.',
      },
    };
  }
  if (!isFinitePositive(fatPercent, 15, 50)) {
    return {
      ok: false,
      error: {
        en: 'Fat share must be between 15% and 50%.',
        fr: 'La part lipidique doit être entre 15 % et 50 %.',
        ar: 'يجب أن تكون نسبة الدهون بين 15% و 50%.',
      },
    };
  }
  const kcalFromFat = Math.round((targetKcal * fatPercent) / 100);
  const gramsPerDay = Number((kcalFromFat / 9).toFixed(1));
  const maxSatFatGrams = Number(((targetKcal * 0.1) / 9).toFixed(1));
  return { ok: true, data: { gramsPerDay, kcalFromFat, maxSatFatGrams } };
}

// 8. Macronutrient Distribution Calculator
export function calculateMacroDistribution(
  targetKcal: number,
  proteinPct: number,
  carbPct: number,
  fatPct: number
): ValidationResult<{
  proteinG: number;
  carbG: number;
  fatG: number;
  proteinKcal: number;
  carbKcal: number;
  fatKcal: number;
}> {
  if (!isFinitePositive(targetKcal, 800, 7500)) {
    return {
      ok: false,
      error: {
        en: 'Daily calories must be between 800 and 7500 kcal.',
        fr: 'L’apport calorique doit être entre 800 et 7500 kcal.',
        ar: 'يجب أن تكون السعرات اليومية بين 800 و 7500 سعرة.',
      },
    };
  }
  if (
    !Number.isFinite(proteinPct) ||
    !Number.isFinite(carbPct) ||
    !Number.isFinite(fatPct) ||
    proteinPct <= 0 ||
    carbPct <= 0 ||
    fatPct <= 0
  ) {
    return {
      ok: false,
      error: {
        en: 'All macronutrient percentages must be positive numbers.',
        fr: 'Tous les pourcentages doivent être positifs.',
        ar: 'يجب أن تكون جميع النسب المئوية أرقاماً موجبة.',
      },
    };
  }
  const sum = Math.round((proteinPct + carbPct + fatPct) * 10) / 10;
  if (Math.abs(sum - 100) > 0.5) {
    return {
      ok: false,
      error: {
        en: `Macronutrient percentages must sum to 100% (currently ${sum}%).`,
        fr: `La somme des macronutriments doit égaler 100 % (actuellement ${sum} %).`,
        ar: `يجب أن يساوي مجموع نسب المغذيات 100% (المجموع الحالي ${sum}%).`,
      },
    };
  }
  const proteinKcal = Math.round((targetKcal * proteinPct) / 100);
  const carbKcal = Math.round((targetKcal * carbPct) / 100);
  const fatKcal = Math.round((targetKcal * fatPct) / 100);
  return {
    ok: true,
    data: {
      proteinG: Number((proteinKcal / 4).toFixed(1)),
      carbG: Number((carbKcal / 4).toFixed(1)),
      fatG: Number((fatKcal / 9).toFixed(1)),
      proteinKcal,
      carbKcal,
      fatKcal,
    },
  };
}

// 9. Estimated Water Requirements
export function calculateWaterRequirement(
  weightKg: number,
  exerciseMinutesPerDay: number
): ValidationResult<{ baseMl: number; activityMl: number; totalMl: number; totalLiters: number }> {
  if (!isFinitePositive(weightKg, 15, 350)) {
    return {
      ok: false,
      error: {
        en: 'Weight must be between 15 and 350 kg.',
        fr: 'Le poids doit être entre 15 et 350 kg.',
        ar: 'يجب أن يكون الوزن بين 15 و 350 كغ.',
      },
    };
  }
  if (!Number.isFinite(exerciseMinutesPerDay) || exerciseMinutesPerDay < 0 || exerciseMinutesPerDay > 360) {
    return {
      ok: false,
      error: {
        en: 'Exercise duration must be between 0 and 360 minutes/day.',
        fr: 'La durée d’exercice doit être entre 0 et 360 minutes/jour.',
        ar: 'يجب أن تكون مدة النشاط بين 0 و 360 دقيقة/يوم.',
      },
    };
  }
  const baseMl = Math.round(weightKg * 32.5);
  const activityMl = Math.round((exerciseMinutesPerDay / 30) * 350);
  const totalMl = baseMl + activityMl;
  return {
    ok: true,
    data: {
      baseMl,
      activityMl,
      totalMl,
      totalLiters: Number((totalMl / 1000).toFixed(2)),
    },
  };
}

// 10. Percentage Weight Loss Calculator
export function calculateWeightLossPercentage(
  initialWeightKg: number,
  currentWeightKg: number
): ValidationResult<{
  changeKg: number;
  percentChange: number;
  clinicalContext: LocalizedText;
}> {
  if (!isFinitePositive(initialWeightKg, 20, 350)) {
    return {
      ok: false,
      error: {
        en: 'Initial weight must be between 20 and 350 kg.',
        fr: 'Le poids initial doit être entre 20 et 350 kg.',
        ar: 'يجب أن يكون الوزن الأولي بين 20 و 350 كغ.',
      },
    };
  }
  if (!isFinitePositive(currentWeightKg, 20, 350)) {
    return {
      ok: false,
      error: {
        en: 'Current weight must be between 20 and 350 kg.',
        fr: 'Le poids actuel doit être entre 20 et 350 kg.',
        ar: 'يجب أن يكون الوزن الحالي بين 20 و 350 كغ.',
      },
    };
  }
  const changeKg = Number((initialWeightKg - currentWeightKg).toFixed(1));
  const percentChange = Number(((changeKg / initialWeightKg) * 100).toFixed(1));
  let clinicalContext: LocalizedText;
  if (percentChange >= 10) {
    clinicalContext = {
      en: '≥ 10% weight reduction: clinically significant metabolic shift; evaluate nutrition adequacy and unintentional loss if rapid.',
      fr: '≥ 10 % de perte : changement métabolique majeur ; vérifier l’adéquation nutritionnelle et exclure une perte involontaire.',
      ar: 'نقص ≥ 10%: تغيّر استقلابي ملموس؛ يُنصح بمراقبة الكفاية الغذائية والتحقق من عدم كونه فقداناً غير مقصود.',
    };
  } else if (percentChange >= 5) {
    clinicalContext = {
      en: '5–9.9% weight reduction: clinically meaningful threshold associated with blood pressure and glycemic improvement.',
      fr: '5–9,9 % de perte : seuil cliniquement significatif associé à une amélioration glycémique et tensionnelle.',
      ar: 'نقص 5–9.9%: عتبة سريرية مهمة ترتبط بتحسّن السكر وضغط الدم.',
    };
  } else if (percentChange > 0) {
    clinicalContext = {
      en: 'Modest weight reduction (< 5%). Gradual progress supports lean mass preservation.',
      fr: 'Perte modeste (< 5 %). Une progression graduelle préserve la masse maigre.',
      ar: 'نقص طفيف (< 5%). التدرج يساعد على الحفاظ على الكتلة العضلية.',
    };
  } else if (percentChange === 0) {
    clinicalContext = {
      en: 'Weight stable (0% change).',
      fr: 'Poids stable (0 % de variation).',
      ar: 'ثبات في الوزن (0% تغير).',
    };
  } else {
    clinicalContext = {
      en: `Weight gain of ${Math.abs(percentChange)}% relative to baseline.`,
      fr: `Prise de poids de ${Math.abs(percentChange)} % par rapport au poids initial.`,
      ar: `زيادة في الوزن بنسبة ${Math.abs(percentChange)}% مقارنة بالوزن الأولي.`,
    };
  }
  return { ok: true, data: { changeKg, percentChange, clinicalContext } };
}

// 12. Food Portion Calculator (scales any 100g NullableNutrientProfile to target grams)
export function calculateFoodPortion(
  per100g: NullableNutrientProfile,
  portionGrams: number
): ValidationResult<NullableNutrientProfile> {
  if (!isFinitePositive(portionGrams, 1, 5000)) {
    return {
      ok: false,
      error: {
        en: 'Portion weight must be between 1 and 5000 g.',
        fr: 'La portion doit être comprise entre 1 et 5000 g.',
        ar: 'يجب أن يكون وزن الحصة بين 1 و 5000 غ.',
      },
    };
  }
  const factor = portionGrams / 100;
  const scale = (n: number | null, decimals = 1): number | null =>
    n === null || !Number.isFinite(n) ? null : Number((n * factor).toFixed(decimals));
  const scaleInt = (n: number | null): number | null =>
    n === null || !Number.isFinite(n) ? null : Math.round(n * factor);

  return {
    ok: true,
    data: {
      energyKcal: scaleInt(per100g.energyKcal),
      proteinG: scale(per100g.proteinG),
      carbsG: scale(per100g.carbsG),
      fiberG: scale(per100g.fiberG),
      sugarG: scale(per100g.sugarG),
      totalFatG: scale(per100g.totalFatG),
      saturatedFatG: scale(per100g.saturatedFatG),
      sodiumMg: scaleInt(per100g.sodiumMg),
      potassiumMg: scaleInt(per100g.potassiumMg),
      phosphorusMg: scaleInt(per100g.phosphorusMg),
      calciumMg: scaleInt(per100g.calciumMg),
      ironMg: scale(per100g.ironMg, 2),
      vitaminCMg: scale(per100g.vitaminCMg),
    },
  };
}

export function getActivityLabel(level: ActivityLevel, lang: Language): string {
  const labels: Record<ActivityLevel, LocalizedText> = {
    sedentary: { en: 'Sedentary (1.20 — desk work)', fr: 'Sédentaire (1,20)', ar: 'خامل (1.20 — عمل مكتبي)' },
    light: { en: 'Lightly Active (1.375 — 1–3 d/wk)', fr: 'Légèrement actif (1,375)', ar: 'نشاط خفيف (1.375)' },
    moderate: { en: 'Moderately Active (1.55 — 3–5 d/wk)', fr: 'Modérément actif (1,55)', ar: 'نشاط معتدل (1.55)' },
    active: { en: 'Very Active (1.725 — 6–7 d/wk)', fr: 'Très actif (1,725)', ar: 'نشيط جداً (1.725)' },
    very_active: { en: 'Athlete / Heavy Labor (1.90)', fr: 'Intense / Sportif (1,90)', ar: 'رياضي / جهد بدني عالٍ (1.90)' },
  };
  return labels[level][lang];
}
