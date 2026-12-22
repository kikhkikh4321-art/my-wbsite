import { pickText } from '../i18n/translations';
import type { DiseaseGuide } from '../types/diseaseGuides';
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
  selectedFood?: FoodItem | null,
  selectedCondition?: DiseaseGuide | null
): string {
  if (selectedCondition) {
    return pickText(selectedCondition.summary, lang);
  }
  if (selectedDish) {
    return pickText(selectedDish.description, lang);
  }
  if (selectedFood) {
    return `${pickText(selectedFood.name, lang)} — ${pickText(selectedFood.moistureYieldNote, lang)}`;
  }

  const descriptions: Record<Language, string> = {
    en: 'MIZANUTRA: Algerian nutrition education platform with documented dish profiles, raw/cooked composition tables, 12 nutrition calculators, and documented WHO/FAO guidelines.',
    fr: 'MIZANUTRA : plateforme d’éducation nutritionnelle algérienne avec fiches de plats traditionnels, table cru/cuit, 12 calculateurs et références OMS/FAO documentées.',
    ar: 'ميزانوترا: منصة تعليمية للتغذية الجزائرية تضم ملفات الأطباق التقليدية وجدول التركيب النيء والمطبوخ و12 حاسبة ومراجع منشورة.',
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
      en: 'Evidence-based Algerian Ramadan nutrition guide featuring balanced Iftar & Suhoor menus, hydration pacing, and nutrient breakdowns.',
      fr: 'Guide nutritionnel algérien du Ramadan : suggestions équilibrées d’Iftar et Sahour, hydratation et analyse nutritionnelle.',
      ar: 'دليل التغذية الجزائرية في رمضان: وجبات إفطار وسحور متوازنة وتوزيع السوائل وتحليل المغذيات.',
    }[lang];
  }
  if (routeState.tab === 'quality') {
    return {
      en: 'Live MIZANUTRA catalog completeness matrix, provenance audit, expert reviewer roster, and curated data sources.',
      fr: 'Matrice de complétude en direct de MIZANUTRA, audit des sources, registre des réviseurs et sources des données.',
      ar: 'مصفوفة اكتمال بيانات ميزانوترا، تدقيق المصادر العلمية، سجل المراجعين الخبراء، ومصادر البيانات.',
    }[lang];
  }
  if (routeState.tab === 'conditions') {
    return {
      en: 'Dietary guidance by common Algerian health condition (Allowed, Acceptable in moderation, Avoid) with cultural food pairings and guideline sources.',
      fr: 'Guides alimentaires par pathologie fréquente en Algérie (Autorisés, Modérés, À éviter) avec repères culturels et sources cliniques.',
      ar: 'الأدلة الغذائية لأكثر الحالات الصحية شيوعاً في الجزائر (مسموح، مقبول باعتدال، يُتجنب) مع أمثلة من المطبخ الجزائري ومصادر سريرية.',
    }[lang];
  }
  return descriptions[lang];
}

export function syncSeoMetadata(params: {
  routeState: RouteState;
  lang: Language;
  selectedDish?: AlgerianDish | null;
  selectedFood?: FoodItem | null;
  selectedCondition?: DiseaseGuide | null;
  overrideTitle?: string;
}): void {
  const {
    routeState,
    lang,
    selectedDish,
    selectedFood,
    selectedCondition,
    overrideTitle,
  } = params;
  const baseHref = window.location.href.split('#')[0];
  const routePath = buildPathForRoute(routeState);
  const canonicalUrl = routePath === '/' ? baseHref : `${baseHref}#${routePath}`;
  const ogImage = new URL('./og-card.jpg', baseHref).href;

  let title = overrideTitle ?? getDocumentTitle(routeState, lang);
  if (selectedCondition) {
    title = `${pickText(selectedCondition.name, lang)} | MIZANUTRA`;
  } else if (selectedDish) {
    title = `${pickText(selectedDish.name, lang)} (${selectedDish.servingSizeG} g) | MIZANUTRA`;
  } else if (selectedFood) {
    title = `${pickText(selectedFood.name, lang)} | MIZANUTRA`;
  }

  const description = buildDescription(
    routeState,
    lang,
    selectedDish,
    selectedFood,
    selectedCondition
  );

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImage);
  upsertMeta('property', 'og:type', selectedDish || selectedCondition ? 'article' : 'website');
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
    const isResearchPending = selectedDish.dataOrigin === 'research_needed';
    const nutritionInfo: Record<string, string> | undefined = isResearchPending
      ? undefined
      : (() => {
          const info: Record<string, string> = {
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
          if (cal !== undefined) info.calories = `${cal} kcal`;
          if (pro !== undefined) info.proteinContent = `${pro} g`;
          if (carb !== undefined) info.carbohydrateContent = `${carb} g`;
          if (fib !== undefined) info.fiberContent = `${fib} g`;
          if (sug !== undefined) info.sugarContent = `${sug} g`;
          if (fat !== undefined) info.fatContent = `${fat} g`;
          if (sat !== undefined) info.saturatedFatContent = `${sat} g`;
          if (sod !== undefined) info.sodiumContent = `${sod} mg`;
          return info;
        })();

    const recipePayload: Record<string, unknown> = {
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
        : selectedDish.assumedRecipe?.ingredients
        ? selectedDish.assumedRecipe.ingredients.map((i) => `${pickText(i.name, lang)} (${i.weightG} g)`)
        : [pickText(selectedDish.keyIngredients, lang)],
      additionalType: `https://schema.org/${selectedDish.dataOrigin}`,
    };
    if (nutritionInfo) {
      recipePayload.nutrition = nutritionInfo;
    }

    scriptEl.textContent = JSON.stringify(recipePayload);
  } else if (selectedCondition || routeState.tab === 'conditions') {
    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      inLanguage: lang,
      url: canonicalUrl,
      image: ogImage,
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
