import {
  AlgerianDish,
  ApprovalStatus,
  EducationalArticle,
  FoodItem,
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
  adminDishes: 'mizan_nutrition_admin_dishes_v1',
  adminFoods: 'mizan_nutrition_admin_foods_v1',
  approvals: 'mizan_nutrition_approvals_v1',
};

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
  return 'light';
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

export function loadAdminDishes(): AlgerianDish[] {
  try {
    const raw = window.localStorage.getItem(KEYS.adminDishes);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAdminDishes(dishes: AlgerianDish[]): void {
  try {
    window.localStorage.setItem(KEYS.adminDishes, JSON.stringify(dishes));
  } catch {
    // ignore
  }
}

export function loadAdminFoods(): FoodItem[] {
  try {
    const raw = window.localStorage.getItem(KEYS.adminFoods);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAdminFoods(foods: FoodItem[]): void {
  try {
    window.localStorage.setItem(KEYS.adminFoods, JSON.stringify(foods));
  } catch {
    // ignore
  }
}

export function loadApprovalOverrides(): Record<string, ApprovalStatus> {
  try {
    const raw = window.localStorage.getItem(KEYS.approvals);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveApprovalOverrides(map: Record<string, ApprovalStatus>): void {
  try {
    window.localStorage.setItem(KEYS.approvals, JSON.stringify(map));
  } catch {
    // ignore
  }
}
