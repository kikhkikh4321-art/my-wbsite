import { NullableNutrientProfile } from '../types/nutrition';

export interface MacroEnergyBreakdown {
  proteinKcal: number;
  carbsKcal: number;
  fatKcal: number;
  totalMacroKcal: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

/**
 * Computes macronutrient energy distribution (4 kcal/g protein, 4 kcal/g carbs, 9 kcal/g fat).
 * Returns null cleanly if any macronutrient is unavailable (null) or total macro energy <= 0.
 */
export function calculateMacroEnergyBreakdown(
  profile: NullableNutrientProfile
): MacroEnergyBreakdown | null {
  const { proteinG, carbsG, totalFatG } = profile;
  if (
    proteinG === null ||
    carbsG === null ||
    totalFatG === null ||
    !Number.isFinite(proteinG) ||
    !Number.isFinite(carbsG) ||
    !Number.isFinite(totalFatG)
  ) {
    return null;
  }

  const proteinKcal = Math.max(0, proteinG) * 4;
  const carbsKcal = Math.max(0, carbsG) * 4;
  const fatKcal = Math.max(0, totalFatG) * 9;
  const totalMacroKcal = proteinKcal + carbsKcal + fatKcal;

  if (totalMacroKcal <= 0) return null;

  const proteinPct = Math.round((proteinKcal / totalMacroKcal) * 100);
  const carbsPct = Math.round((carbsKcal / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  return {
    proteinKcal: Math.round(proteinKcal),
    carbsKcal: Math.round(carbsKcal),
    fatKcal: Math.round(fatKcal),
    totalMacroKcal: Math.round(totalMacroKcal),
    proteinPct,
    carbsPct,
    fatPct,
  };
}
