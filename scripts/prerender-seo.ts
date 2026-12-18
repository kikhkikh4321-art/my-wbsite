import fs from 'node:fs';
import path from 'node:path';
import {
  resolveBuildSiteUrl,
  resolveConditionGuidesEnabled,
} from '../server/releaseConfig.ts';
import { DISEASE_GUIDES } from '../src/data/diseaseGuides.ts';
import type { DiseaseGuide } from '../src/types/diseaseGuides.ts';
import { buildUnifiedDishes, buildUnifiedFoods } from '../src/utils/encyclopediaEngine.ts';
import type { AlgerianDish, FoodItem } from '../src/types/nutrition.ts';
import { getDocumentTitle, type RouteState } from '../src/utils/routing.ts';

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeHtmlText(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeJsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function perServingValue(per100g: number | null, servingSizeG: number): string | undefined {
  if (per100g === null) return undefined;
  return String(Math.round(((per100g * servingSizeG) / 100) * 10) / 10);
}

interface PageMetaSpec {
  relOutputPath: string;
  routePath: string;
  title: string;
  description: string;
  ogType: 'website' | 'article';
  noindex?: boolean;
  jsonLd: Record<string, unknown>;
}

function injectHeadMetadata(templateHtml: string, spec: PageMetaSpec, siteUrl: string): string {
  const canonicalUrl = `${siteUrl}${spec.routePath === '/' ? '/' : spec.routePath}`;
  const ogImage = `${siteUrl}/og-card.jpg`;

  let html = templateHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlText(spec.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(spec.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(spec.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(spec.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${spec.ogType}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`
  );

  const extraTags = [
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(spec.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(spec.description)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    spec.noindex ? '<meta name="robots" content="noindex, nofollow" />' : '',
    `<script id="mz-jsonld" type="application/ld+json">${escapeJsonLd(spec.jsonLd)}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');

  return html.replace('</head>', `    ${extraTags}\n  </head>`);
}

function buildStaticSpecs(siteUrl: string, conditionGuidesEnabled: boolean): PageMetaSpec[] {
  const routes: Array<{
    routePath: string;
    relOutputPath: string;
    state: RouteState;
    description: string;
    noindex?: boolean;
  }> = [
    {
      routePath: '/',
      relOutputPath: 'index.html',
      state: { tab: 'dishes' },
      description:
        'MIZANUTRA: Algerian clinical nutrition platform with traditional dish profiles, raw/cooked food composition tables, 12 adult calculators, and traceable WHO/FAO sources.',
    },
    {
      routePath: '/database',
      relOutputPath: 'database/index.html',
      state: { tab: 'database', databaseSubMode: 'table' },
      description:
        'Raw vs. cooked Algerian and Maghrebi food composition table with clinical sodium, potassium, phosphorus, and source traceability.',
    },
    ...(conditionGuidesEnabled
      ? [
          {
            routePath: '/conditions',
            relOutputPath: 'conditions/index.html',
            state: { tab: 'conditions' } as RouteState,
            description:
              'Dietary guidance for common Algerian health conditions: Allowed, Acceptable in moderation, and Avoid food lists with clinical guideline sources.',
          },
        ]
      : []),
    {
      routePath: '/calculators',
      relOutputPath: 'calculators/index.html',
      state: { tab: 'calculators' },
      description:
        '12 clinical nutrition equations for adults: BMI, Mifflin-St Jeor BMR, TDEE, Calorie Targets, Macros, Protein, Hydration, and Portion Scaling.',
    },
    {
      routePath: '/recipes',
      relOutputPath: 'recipes/index.html',
      state: { tab: 'builder_compare', builderMode: 'builder' },
      description:
        'Interactive Algerian recipe analyzer calculating total and per-serving macros and clinical minerals while preserving Unavailable data.',
    },
    {
      routePath: '/compare',
      relOutputPath: 'compare/index.html',
      state: { tab: 'builder_compare', builderMode: 'compare' },
      description:
        'Side-by-side Algerian dish and food comparison lab for energy, carbohydrate, glycemic context, sodium, potassium, and phosphorus.',
    },
    {
      routePath: '/ramadan',
      relOutputPath: 'ramadan/index.html',
      state: { tab: 'ramadan' },
      description:
        'Evidence-based Algerian Ramadan nutrition guide featuring balanced Iftar and Suhoor meal planning and evening hydration.',
    },
    {
      routePath: '/diary',
      relOutputPath: 'diary/index.html',
      state: { tab: 'diary' },
      description:
        'Daily meal diary and clinical nutrient intake tracker using Algerian household measures.',
    },
    {
      routePath: '/library',
      relOutputPath: 'library/index.html',
      state: { tab: 'library_cms', librarySubMode: 'library' },
      description:
        'Curated clinical nutrition resource center with WHO, FAO, ADA, KDIGO, and USDA FoodData Central references.',
    },
    {
      routePath: '/articles',
      relOutputPath: 'articles/index.html',
      state: { tab: 'library_cms', librarySubMode: 'cms' },
      description:
        'Clinical nutrition articles and educational lessons covering Algerian dietary patterns in diabetes, hypertension, and CKD.',
    },
    {
      routePath: '/about',
      relOutputPath: 'about/index.html',
      state: { tab: 'about' },
      description:
        'Methodology, data provenance standards, and clinical governance principles behind MIZANUTRA.',
    },
    {
      routePath: '/quality',
      relOutputPath: 'quality/index.html',
      state: { tab: 'quality' },
      description:
        'Live MIZANUTRA catalog completeness matrix, provenance audit, expert reviewer allow-list, and correction submission.',
    },
    {
      routePath: '/privacy',
      relOutputPath: 'privacy/index.html',
      state: { tab: 'privacy', legalTab: 'privacy' },
      description:
        'MIZANUTRA privacy policy aligned with Algerian Law No. 18-07 on personal data protection and self-service data export.',
    },
    {
      routePath: '/terms',
      relOutputPath: 'terms/index.html',
      state: { tab: 'privacy', legalTab: 'terms' },
      description:
        'Terms of use and educational clinical nutrition disclaimer for MIZANUTRA.',
    },
    {
      routePath: '/login',
      relOutputPath: 'login/index.html',
      state: { tab: 'login', authMode: 'login' },
      description: 'Sign in to MIZANUTRA member or curator features.',
      noindex: true,
    },
    {
      routePath: '/signup',
      relOutputPath: 'signup/index.html',
      state: { tab: 'login', authMode: 'signup' },
      description: 'Member account access status for MIZANUTRA.',
      noindex: true,
    },
    {
      routePath: '/admin',
      relOutputPath: 'admin/index.html',
      state: { tab: 'admin' },
      description: 'MIZANUTRA protected encyclopedia administration portal.',
      noindex: true,
    },
    {
      routePath: '/404',
      relOutputPath: '404.html',
      state: { tab: 'not_found' },
      description: 'The requested page could not be found on MIZANUTRA.',
      noindex: true,
    },
  ];

  return routes.map((r) => {
    const title = getDocumentTitle(r.state, 'en');
    return {
      relOutputPath: r.relOutputPath,
      routePath: r.routePath,
      title,
      description: r.description,
      ogType: 'website',
      noindex: r.noindex,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'MIZANUTRA',
        applicationCategory: 'HealthApplication',
        operatingSystem: 'All',
        inLanguage: ['en', 'fr', 'ar'],
        url: `${siteUrl}${r.routePath === '/' ? '/' : r.routePath}`,
        description: r.description,
      },
    };
  });
}

function buildDishSpec(dish: AlgerianDish, siteUrl: string): PageMetaSpec {
  const routePath = `/dishes/${encodeURIComponent(dish.id)}`;
  const isResearchPending = dish.dataOrigin === 'research_needed';
  const nutritionInfo: Record<string, string> | undefined = isResearchPending
    ? undefined
    : (() => {
        const info: Record<string, string> = {
          '@type': 'NutritionInformation',
          servingSize: `${dish.servingSizeG} g`,
        };
        const cal = perServingValue(dish.per100g.energyKcal, dish.servingSizeG);
        const pro = perServingValue(dish.per100g.proteinG, dish.servingSizeG);
        const carb = perServingValue(dish.per100g.carbsG, dish.servingSizeG);
        const fib = perServingValue(dish.per100g.fiberG, dish.servingSizeG);
        const sug = perServingValue(dish.per100g.sugarG, dish.servingSizeG);
        const fat = perServingValue(dish.per100g.totalFatG, dish.servingSizeG);
        const sat = perServingValue(dish.per100g.saturatedFatG, dish.servingSizeG);
        const sod = perServingValue(dish.per100g.sodiumMg, dish.servingSizeG);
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

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: dish.name.en,
    description: dish.description.en,
    recipeCuisine: 'Algerian',
    recipeCategory: dish.category,
    inLanguage: 'en',
    url: `${siteUrl}${routePath}`,
    image: `${siteUrl}/og-card.jpg`,
    recipeYield: dish.servingLabel.en,
    recipeIngredient: dish.ingredients
      ? dish.ingredients.map((i) => `${i.name.en} (${i.weightG} g)`)
      : dish.assumedRecipe?.ingredients
      ? dish.assumedRecipe.ingredients.map((i) => `${i.name.en} (${i.weightG} g)`)
      : [dish.keyIngredients.en],
    additionalType: `https://schema.org/${dish.dataOrigin}`,
  };
  if (nutritionInfo) {
    jsonLd.nutrition = nutritionInfo;
  }

  return {
    relOutputPath: path.join('dishes', dish.id, 'index.html'),
    routePath,
    title: `${dish.name.en} (${dish.servingSizeG} g) | MIZANUTRA`,
    description: dish.description.en,
    ogType: 'article',
    jsonLd,
  };
}

function buildFoodSpec(food: FoodItem, siteUrl: string): PageMetaSpec {
  const routePath = `/foods/${encodeURIComponent(food.id)}`;
  const description = `${food.name.en} (${food.state}) — ${food.moistureYieldNote.en}`;
  const isResearchPending = food.dataOrigin === 'research_needed';

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: `${food.name.en} | MIZANUTRA`,
    description,
    url: `${siteUrl}${routePath}`,
    inLanguage: 'en',
    additionalType: `https://schema.org/${food.dataOrigin}`,
    ...(isResearchPending
      ? {}
      : {
          mainEntity: {
            '@type': 'NutritionInformation',
            servingSize: '100 g',
            ...(food.per100g.energyKcal !== null
              ? { calories: `${food.per100g.energyKcal} kcal` }
              : {}),
            ...(food.per100g.proteinG !== null
              ? { proteinContent: `${food.per100g.proteinG} g` }
              : {}),
            ...(food.per100g.carbsG !== null
              ? { carbohydrateContent: `${food.per100g.carbsG} g` }
              : {}),
            ...(food.per100g.totalFatG !== null
              ? { fatContent: `${food.per100g.totalFatG} g` }
              : {}),
            ...(food.per100g.sodiumMg !== null
              ? { sodiumContent: `${food.per100g.sodiumMg} mg` }
              : {}),
          },
        }),
  };

  return {
    relOutputPath: path.join('foods', food.id, 'index.html'),
    routePath,
    title: `${food.name.en} | MIZANUTRA`,
    description,
    ogType: 'article',
    jsonLd,
  };
}

function buildConditionSpec(guide: DiseaseGuide, siteUrl: string): PageMetaSpec {
  const routePath = `/conditions/${encodeURIComponent(guide.id)}`;
  const title = `${guide.name.en} | MIZANUTRA`;
  return {
    relOutputPath: path.join('conditions', guide.id, 'index.html'),
    routePath,
    title,
    description: guide.summary.en,
    ogType: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description: guide.summary.en,
      url: `${siteUrl}${routePath}`,
      inLanguage: 'en',
    },
  };
}

export function prerenderDistHtml(
  distDir: string,
  siteUrlRaw?: string,
  enableConditionGuides?: boolean
): number {
  const templatePath = path.join(distDir, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Missing built template HTML at ${templatePath}`);
  }
  const templateHtml = fs.readFileSync(templatePath, 'utf8');
  const siteUrl = resolveBuildSiteUrl(siteUrlRaw);
  const conditionGuidesEnabled = resolveConditionGuidesEnabled(enableConditionGuides);

  const dishes = buildUnifiedDishes().filter(
    (d) => (d.approvalStatus ?? 'approved') === 'approved'
  );
  const foods = buildUnifiedFoods().filter(
    (f) => (f.approvalStatus ?? 'approved') === 'approved'
  );

  const specs: PageMetaSpec[] = [
    ...buildStaticSpecs(siteUrl, conditionGuidesEnabled),
    ...dishes.map((d) => buildDishSpec(d, siteUrl)),
    ...foods.map((f) => buildFoodSpec(f, siteUrl)),
    ...(conditionGuidesEnabled
      ? DISEASE_GUIDES.map((g) => buildConditionSpec(g, siteUrl))
      : []),
  ];

  for (const spec of specs) {
    const outFile = path.join(distDir, spec.relOutputPath);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, injectHeadMetadata(templateHtml, spec, siteUrl), 'utf8');
  }
  return specs.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const distDir = path.resolve(process.cwd(), 'dist');
  const count = prerenderDistHtml(distDir);
  console.log(`Prerendered ${count} static SEO HTML pages into ${distDir}`);
}
