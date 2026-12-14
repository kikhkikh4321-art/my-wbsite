import { pickText } from '../i18n/translations';
import { AlgerianDish, FoodItem, Language } from '../types/nutrition';
import { buildPathForRoute, getDocumentTitle, RouteState } from './routing';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string): void {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function perServingValue(per100g: number | null, servingSizeG: number): string | undefined {
  if (per100g === null) return undefined;
  return String(Math.round(((per100g * servingSizeG) / 100) * 10) / 10);
}

function buildDescription(
  routeState: RouteState,
  lang: Language,
  selectedDish?: AlgerianDish | null,
  selectedFood?: FoodItem | null
): string {
  if (selectedDish) {
    return pickText(selectedDish.description, lang);
  }
  if (selectedFood) {
    return `${pickText(selectedFood.name, lang)} — ${pickText(selectedFood.moistureYieldNote, lang)}`;
  }

  const descriptions: Record<Language, string> = {
    en: 'MIZANUTRA: Algerian clinical nutrition platform with verified dish profiles, raw/cooked composition tables, 12 clinical calculators, and traceable WHO/FAO guidelines.',
    fr: 'MIZANUTRA : plateforme de nutrition clinique algérienne avec fiches de plats traditionnels, table cru/cuit, 12 calculateurs et sources OMS/FAO vérifiées.',
    ar: 'ميزانوترا: منصة تغذية سريرية جزائرية تضم ملفات الأطباق التقليدية وجدول التركيب النيء والمطبوخ و12 حاسبة ومراجع علمية موثقة.',
  };

  if (routeState.tab === 'calculators') {
    return {
      en: '12 clinical nutrition equations for adults: BMI, Mifflin-St Jeor BMR, TDEE, Calorie Targets, Macros, Protein, Water, and Food Portion Scaling.',
      fr: '12 équations de nutrition clinique pour adultes : IMC, MB Mifflin-St Jeor, DET, besoins énergétiques, protéines, hydratation et portions.',
      ar: '12 معادلة تغذية سريرية للبالغين: مؤشر كتلة الجسم، معدل الأيض، احتياجات السعرات والبروتين والسوائل وحساب الحصص.',
    }[lang];
  }
  if (routeState.tab === 'ramadan') {
    return {
      en: 'Evidence-based Algerian Ramadan nutrition guide featuring balanced Iftar & Suhoor menus plus diabetes and hypertension fasting safety.',
      fr: 'Guide nutritionnel algérien du Ramadan : suggestions équilibrées d’Iftar et Sahour et précautions cliniques pour diabète et hypertension.',
      ar: 'دليل التغذية الجزائرية في رمضان: وجبات إفطار وسحور متوازنة مع إرشادات السلامة لمرضى السكري وارتفاع الضغط.',
    }[lang];
  }
  return descriptions[lang];
}

export function syncSeoMetadata(params: {
  routeState: RouteState;
  lang: Language;
  selectedDish?: AlgerianDish | null;
  selectedFood?: FoodItem | null;
  overrideTitle?: string;
}): void {
  const { routeState, lang, selectedDish, selectedFood, overrideTitle } = params;
  const baseOrigin = window.location.origin;
  const routePath = buildPathForRoute(routeState);
  const canonicalUrl = `${baseOrigin}${routePath}`;
  const ogImage = `${baseOrigin}/og-card.jpg`;

  let title = overrideTitle ?? getDocumentTitle(routeState, lang);
  if (selectedDish) {
    title = `${pickText(selectedDish.name, lang)} (${selectedDish.servingSizeG} g) | MIZANUTRA`;
  } else if (selectedFood) {
    title = `${pickText(selectedFood.name, lang)} | MIZANUTRA`;
  }

  const description = buildDescription(routeState, lang, selectedDish, selectedFood);

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImage);
  upsertMeta('property', 'og:type', selectedDish ? 'article' : 'website');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', ogImage);

  upsertLink('canonical', canonicalUrl);
  for (const altLang of ['en', 'fr', 'ar', 'x-default'] as const) {
    upsertLink('alternate', canonicalUrl, altLang);
  }

  let scriptEl = document.getElementById('mz-jsonld') as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = 'mz-jsonld';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }

  if (selectedDish) {
    const nutritionInfo: Record<string, string> = {
      '@type': 'NutritionInformation',
      servingSize: `${selectedDish.servingSizeG} g`,
    };
    const cal = perServingValue(selectedDish.per100g.energyKcal, selectedDish.servingSizeG);
    const pro = perServingValue(selectedDish.per100g.proteinG, selectedDish.servingSizeG);
    const carb = perServingValue(selectedDish.per100g.carbsG, selectedDish.servingSizeG);
    const fib = perServingValue(selectedDish.per100g.fiberG, selectedDish.servingSizeG);
    const sug = perServingValue(selectedDish.per100g.sugarG, selectedDish.servingSizeG);
    const fat = perServingValue(selectedDish.per100g.totalFatG, selectedDish.servingSizeG);
    const sat = perServingValue(selectedDish.per100g.saturatedFatG, selectedDish.servingSizeG);
    const sod = perServingValue(selectedDish.per100g.sodiumMg, selectedDish.servingSizeG);
    if (cal !== undefined) nutritionInfo.calories = `${cal} kcal`;
    if (pro !== undefined) nutritionInfo.proteinContent = `${pro} g`;
    if (carb !== undefined) nutritionInfo.carbohydrateContent = `${carb} g`;
    if (fib !== undefined) nutritionInfo.fiberContent = `${fib} g`;
    if (sug !== undefined) nutritionInfo.sugarContent = `${sug} g`;
    if (fat !== undefined) nutritionInfo.fatContent = `${fat} g`;
    if (sat !== undefined) nutritionInfo.saturatedFatContent = `${sat} g`;
    if (sod !== undefined) nutritionInfo.sodiumContent = `${sod} mg`;

    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: pickText(selectedDish.name, lang),
      description,
      recipeCuisine: 'Algerian',
      recipeCategory: selectedDish.category,
      inLanguage: lang,
      url: canonicalUrl,
      image: ogImage,
      recipeYield: pickText(selectedDish.servingLabel, lang),
      recipeIngredient: selectedDish.ingredients
        ? selectedDish.ingredients.map((i) => `${pickText(i.name, lang)} (${i.weightG} g)`)
        : [pickText(selectedDish.keyIngredients, lang)],
      nutrition: nutritionInfo,
    });
  } else {
    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'MIZANUTRA',
      applicationCategory: 'HealthApplication',
      operatingSystem: 'All',
      inLanguage: ['en', 'fr', 'ar'],
      url: canonicalUrl,
      image: ogImage,
      description,
    });
  }
}
