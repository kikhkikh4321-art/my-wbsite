import {
  EducationalArticle,
  Language,
  SavedRecipe,
  ThemeMode,
  UserExperienceId,
} from '../types/nutrition';
import { isValidUserExperience } from './onboarding';

const KEYS = {
  lang: 'mizan_nutrition_lang_v1',
  theme: 'mizan_nutrition_theme_v1',
  experience: 'mizan_nutrition_experience_v1',
  recipes: 'mizan_nutrition_saved_recipes_v1',
  customArticles: 'mizan_nutrition_custom_articles_v1',
  calculators: 'mizan_nutrition_calculators_v1',
};

export interface CalculatorInputsState {
  weightStr: string;
  heightStr: string;
  ageStr: string;
  sex: 'male' | 'female';
  activity: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goal: 'loss_mild' | 'loss_moderate' | 'maintain' | 'gain_lean';
  tdeeOverrideStr: string;
  proteinFactorStr: string;
  targetKcalStr: string;
  carbPctStr: string;
  fatPctStr: string;
  macroProtPctStr: string;
  macroCarbPctStr: string;
  macroFatPctStr: string;
  exerciseMinStr: string;
  initWeightStr: string;
  currWeightStr: string;
  flagPregnantOrLactating: boolean;
  flagCkd: boolean;
  flagDiabetes: boolean;
  selectedPortionKey: string;
  portionGramsStr: string;
}

export const DEFAULT_CALCULATOR_INPUTS: CalculatorInputsState = {
  weightStr: '',
  heightStr: '',
  ageStr: '',
  sex: 'male',
  activity: 'moderate',
  goal: 'maintain',
  tdeeOverrideStr: '',
  proteinFactorStr: '',
  targetKcalStr: '',
  carbPctStr: '',
  fatPctStr: '',
  macroProtPctStr: '',
  macroCarbPctStr: '',
  macroFatPctStr: '',
  exerciseMinStr: '',
  initWeightStr: '',
  currWeightStr: '',
  flagPregnantOrLactating: false,
  flagCkd: false,
  flagDiabetes: false,
  selectedPortionKey: 'dish:couscous-algerois',
  portionGramsStr: '',
};

const VALID_SEX = new Set(['male', 'female']);
const VALID_ACTIVITY = new Set(['sedentary', 'light', 'moderate', 'active', 'very_active']);
const VALID_GOAL = new Set(['loss_mild', 'loss_moderate', 'maintain', 'gain_lean']);

const asStr = (val: unknown, fallback: string): string => (typeof val === 'string' ? val : fallback);
const asBool = (val: unknown, fallback: boolean): boolean => (typeof val === 'boolean' ? val : fallback);

export function loadCalculatorInputs(): CalculatorInputsState {
  try {
    const raw = window.localStorage.getItem(KEYS.calculators);
    if (!raw) return DEFAULT_CALCULATOR_INPUTS;
    const p = JSON.parse(raw) as Record<string, unknown> | null;
    if (!p || typeof p !== 'object') return DEFAULT_CALCULATOR_INPUTS;
    return {
      weightStr: asStr(p.weightStr, DEFAULT_CALCULATOR_INPUTS.weightStr),
      heightStr: asStr(p.heightStr, DEFAULT_CALCULATOR_INPUTS.heightStr),
      ageStr: asStr(p.ageStr, DEFAULT_CALCULATOR_INPUTS.ageStr),
      sex:
        typeof p.sex === 'string' && VALID_SEX.has(p.sex)
          ? (p.sex as CalculatorInputsState['sex'])
          : DEFAULT_CALCULATOR_INPUTS.sex,
      activity:
        typeof p.activity === 'string' && VALID_ACTIVITY.has(p.activity)
          ? (p.activity as CalculatorInputsState['activity'])
          : DEFAULT_CALCULATOR_INPUTS.activity,
      goal:
        typeof p.goal === 'string' && VALID_GOAL.has(p.goal)
          ? (p.goal as CalculatorInputsState['goal'])
          : DEFAULT_CALCULATOR_INPUTS.goal,
      tdeeOverrideStr: asStr(p.tdeeOverrideStr, DEFAULT_CALCULATOR_INPUTS.tdeeOverrideStr),
      proteinFactorStr: asStr(p.proteinFactorStr, DEFAULT_CALCULATOR_INPUTS.proteinFactorStr),
      targetKcalStr: asStr(p.targetKcalStr, DEFAULT_CALCULATOR_INPUTS.targetKcalStr),
      carbPctStr: asStr(p.carbPctStr, DEFAULT_CALCULATOR_INPUTS.carbPctStr),
      fatPctStr: asStr(p.fatPctStr, DEFAULT_CALCULATOR_INPUTS.fatPctStr),
      macroProtPctStr: asStr(p.macroProtPctStr, DEFAULT_CALCULATOR_INPUTS.macroProtPctStr),
      macroCarbPctStr: asStr(p.macroCarbPctStr, DEFAULT_CALCULATOR_INPUTS.macroCarbPctStr),
      macroFatPctStr: asStr(p.macroFatPctStr, DEFAULT_CALCULATOR_INPUTS.macroFatPctStr),
      exerciseMinStr: asStr(p.exerciseMinStr, DEFAULT_CALCULATOR_INPUTS.exerciseMinStr),
      initWeightStr: asStr(p.initWeightStr, DEFAULT_CALCULATOR_INPUTS.initWeightStr),
      currWeightStr: asStr(p.currWeightStr, DEFAULT_CALCULATOR_INPUTS.currWeightStr),
      flagPregnantOrLactating: asBool(p.flagPregnantOrLactating, false),
      flagCkd: asBool(p.flagCkd, false),
      flagDiabetes: asBool(p.flagDiabetes, false),
      selectedPortionKey: asStr(p.selectedPortionKey, DEFAULT_CALCULATOR_INPUTS.selectedPortionKey),
      portionGramsStr: asStr(p.portionGramsStr, DEFAULT_CALCULATOR_INPUTS.portionGramsStr),
    };
  } catch {
    return DEFAULT_CALCULATOR_INPUTS;
  }
}

export function saveCalculatorInputs(state: CalculatorInputsState): void {
  try {
    window.localStorage.setItem(KEYS.calculators, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function loadLanguage(): Language {
  try {
    const raw = window.localStorage.getItem(KEYS.lang);
    if (raw === 'en' || raw === 'fr' || raw === 'ar') return raw;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(KEYS.lang, lang);
  } catch {
    // ignore
  }
}

export function loadTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(KEYS.theme);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}

export function loadUserExperience(): UserExperienceId | null {
  try {
    const raw = window.localStorage.getItem(KEYS.experience);
    return isValidUserExperience(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveUserExperience(experience: UserExperienceId): void {
  try {
    window.localStorage.setItem(KEYS.experience, experience);
  } catch {
    // ignore
  }
}

export function loadSavedRecipes(): SavedRecipe[] {
  try {
    const raw = window.localStorage.getItem(KEYS.recipes);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedRecipes(recipes: SavedRecipe[]): void {
  try {
    window.localStorage.setItem(KEYS.recipes, JSON.stringify(recipes));
  } catch {
    // ignore
  }
}

export function loadCustomArticles(): EducationalArticle[] {
  try {
    const raw = window.localStorage.getItem(KEYS.customArticles);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomArticles(articles: EducationalArticle[]): void {
  try {
    window.localStorage.setItem(KEYS.customArticles, JSON.stringify(articles));
  } catch {
    // ignore
  }
}
