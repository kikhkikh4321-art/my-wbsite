import { EducationalArticle, Language, SavedRecipe } from '../types/nutrition';

const KEYS = {
  lang: 'mizan_nutrition_lang_v1',
  recipes: 'mizan_nutrition_saved_recipes_v1',
  customArticles: 'mizan_nutrition_custom_articles_v1',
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
