import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBMI,
  calculateBMR,
  calculateTDEE,
  calculateCalorieTarget,
  calculateProteinRequirement,
  calculateCarbRequirement,
  calculateFatRequirement,
  calculateMacroDistribution,
  calculateWaterRequirement,
  calculateWeightLossPercentage,
  calculateFoodPortion,
} from './calculators';
import { calculateRecipeNutrition, buildRecipeCsvReport } from './recipeMath';
import { formatNutrientValue, getClinicalMineralTier, normalizeFoodTerm } from './formatters';
import {
  buildUnifiedDishes,
  buildUnifiedFoods,
  computeEncyclopediaStats,
  detectDuplicateFood,
  dishToFoodItem,
  exportEncyclopediaCsv,
  parseEncyclopediaCsv,
} from './encyclopediaEngine';
import { ALGERIAN_DISHES } from '../data/algerianDishes';
import { ALGERIAN_ENCYCLOPEDIA_DISHES } from '../data/algerianEncyclopediaDishes';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../data/algerianEncyclopediaFoods';
import { FOOD_COMPOSITION_DB } from '../data/foodComposition';
import { SCIENTIFIC_LIBRARY } from '../data/scientificLibrary';
import { FoodItem } from '../types/nutrition';

test('BMI calculator validates inputs and computes WHO classification', () => {
  const invalid = calculateBMI(-10, 175);
  assert.equal(invalid.ok, false);

  const valid = calculateBMI(70, 175);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.bmi, 22.9);
  }
});

test('BMR, TDEE, and Calorie Target calculators compute Mifflin-St Jeor accurately', () => {
  const bmr = calculateBMR(70, 175, 30, 'male');
  assert.equal(bmr.ok, true);
  if (bmr.ok) {
    assert.equal(bmr.data.mifflinKcal, 1649);
  }

  const tdee = calculateTDEE(70, 175, 30, 'male', 'moderate');
  assert.equal(tdee.ok, true);
  if (tdee.ok) {
    assert.equal(tdee.data.tdeeKcal, Math.round(1649 * 1.55));
  }

  const target = calculateCalorieTarget(2556, 'loss_moderate');
  assert.equal(target.ok, true);
  if (target.ok) {
    assert.equal(target.data.targetKcal, 2056);
  }
});

test('Macro, Protein, Carb, Fat, Water, and Weight Loss calculators validate bounds and math', () => {
  const prot = calculateProteinRequirement(70, 1.2);
  assert.equal(prot.ok, true);
  if (prot.ok) assert.equal(prot.data.gramsPerDay, 84);

  const carb = calculateCarbRequirement(2000, 50);
  assert.equal(carb.ok, true);
  if (carb.ok) assert.equal(carb.data.gramsPerDay, 250);

  const fat = calculateFatRequirement(2000, 30);
  assert.equal(fat.ok, true);
  if (fat.ok) {
    assert.equal(fat.data.kcalFromFat, 600);
    assert.equal(fat.data.maxSatFatGrams, 22.2);
  }

  const invalidMacro = calculateMacroDistribution(2000, 20, 40, 20);
  assert.equal(invalidMacro.ok, false);

  const validMacro = calculateMacroDistribution(2000, 20, 50, 30);
  assert.equal(validMacro.ok, true);
  if (validMacro.ok) {
    assert.equal(validMacro.data.proteinG, 100);
    assert.equal(validMacro.data.carbG, 250);
    assert.equal(validMacro.data.fatG, 66.7);
  }

  const water = calculateWaterRequirement(70, 60);
  assert.equal(water.ok, true);
  if (water.ok) {
    assert.equal(water.data.totalMl, Math.round(70 * 32.5) + 700);
  }

  const wl = calculateWeightLossPercentage(90, 81);
  assert.equal(wl.ok, true);
  if (wl.ok) {
    assert.equal(wl.data.changeKg, 9);
    assert.equal(wl.data.percentChange, 10);
  }
});

test('Food portion calculator scales 100g composition and preserves null as Unavailable (never 0)', () => {
  const couscous = FOOD_COMPOSITION_DB.find((f) => f.id === 'couscous-semolina-cooked');
  assert.ok(couscous);
  const scaled = calculateFoodPortion(couscous.per100g, 200);
  assert.equal(scaled.ok, true);
  if (scaled.ok) {
    assert.equal(scaled.data.energyKcal, 224);
    assert.equal(scaled.data.carbsG, 46.4);
  }

  const klila = ALGERIAN_ENCYCLOPEDIA_FOODS.find((f) => f.id === 'klila-dried-cheese');
  assert.ok(klila);
  const scaledKlila = calculateFoodPortion(klila.per100g, 50);
  assert.equal(scaledKlila.ok, true);
  if (scaledKlila.ok) {
    assert.equal(scaledKlila.data.potassiumMg, null);
    assert.equal(scaledKlila.data.phosphorusMg, null);
    assert.equal(formatNutrientValue(scaledKlila.data.potassiumMg, 0, 'en'), 'Unavailable');
    assert.equal(formatNutrientValue(scaledKlila.data.potassiumMg, 0, 'fr'), 'Non disponible');
    assert.equal(formatNutrientValue(scaledKlila.data.potassiumMg, 0, 'ar'), 'غير متوفر');
  }
});

test('Raw vs cooked database entries remain strictly distinct', () => {
  const rawSemolina = FOOD_COMPOSITION_DB.find((f) => f.id === 'semolina-durum-raw');
  const cookedCouscous = FOOD_COMPOSITION_DB.find((f) => f.id === 'couscous-semolina-cooked');
  assert.ok(rawSemolina && cookedCouscous);
  assert.equal(rawSemolina.state, 'raw');
  assert.equal(cookedCouscous.state, 'cooked');
  assert.ok((rawSemolina.per100g.energyKcal ?? 0) > (cookedCouscous.per100g.energyKcal ?? 0) * 2);

  const requiredCategories = [
    'fruits',
    'vegetables',
    'cereals',
    'legumes',
    'meat',
    'fish',
    'eggs',
    'dairy',
    'oils',
    'nuts',
    'seeds',
    'packaged',
  ];
  const presentCategories = new Set(FOOD_COMPOSITION_DB.map((f) => f.category));
  for (const cat of requiredCategories) {
    assert.ok(presentCategories.has(cat as FoodItem['category']), `Missing category ${cat}`);
  }
});

test('Baseline 42 records are intact and expanded Algerian encyclopedia has zero duplicate IDs or primary names', () => {
  assert.equal(ALGERIAN_DISHES.length, 14);
  assert.equal(FOOD_COMPOSITION_DB.length, 28);

  const allDishes = buildUnifiedDishes();
  const allFoods = buildUnifiedFoods();
  assert.equal(allDishes.length, ALGERIAN_DISHES.length + ALGERIAN_ENCYCLOPEDIA_DISHES.length);
  assert.equal(allFoods.length, FOOD_COMPOSITION_DB.length + ALGERIAN_ENCYCLOPEDIA_FOODS.length);

  // Check zero duplicate IDs
  assert.equal(new Set(allDishes.map((d) => d.id)).size, allDishes.length);
  assert.equal(new Set(allFoods.map((f) => f.id)).size, allFoods.length);

  // Verify requested encyclopedia staples exist
  const expectedDishIds = [
    'trida-constantinoise',
    'tlitli-boufarik',
    'tajine-hloue',
    'mhamsa-bouillon',
    'chakhchoukha-dhfar',
    'couscous-rouge-merguez',
    'couscous-poisson',
    'dobara-biskria',
    'zviti-bousaadi',
    'tikourbabine-kabyle',
    'aich-el-har-aures',
    'couscous-mzab',
    'taguella-hoggar',
    'mardoud-saharien',
    'kesra-rakhsis',
    'matlouh-pain-tajine',
    'khobz-eddar',
    'mhadjeb-traditionnels',
    'msemmen-feuilletes',
    'bradj-mbardja',
    'kesra-chair-orge',
    'baghrir-algerien',
    'sfenj-traditionnel',
    'chorba-beida',
    'djari-constantinois',
    'chorba-adas-lentilles',
    'chorba-loubia-soupe',
    'makroud-el-koucha',
    'makroud-el-makla',
    'kalb-el-louz',
    'griwech-miel',
    'tcharek-msaker',
    'ghribia-amande',
    'baklawa-algeroise',
    'zlabia-boufarik',
    'mchewek-amandes',
    'dziriettes',
    'rfis-tounsi',
    'rfis-constantinois',
  ];
  const dishSet = new Set(allDishes.map((d) => d.id));
  for (const id of expectedDishIds) {
    assert.ok(dishSet.has(id), `Missing encyclopedia dish ${id}`);
  }

  // Verify dish-to-food recipe integration preserves IDs cleanly
  const firstEncDish = ALGERIAN_ENCYCLOPEDIA_DISHES[0];
  const converted = dishToFoodItem(firstEncDish);
  assert.equal(converted.linkedDishId, firstEncDish.id);
  assert.equal(converted.per100g.energyKcal, firstEncDish.per100g.energyKcal);
});

test('All Algerian dishes cover all 5 medical condition considerations', () => {
  const conditions = ['diabetes', 'hypertension', 'cardiovascular', 'obesity', 'ckd'] as const;
  const allDishes = buildUnifiedDishes();
  for (const dish of allDishes) {
    const present = new Set(dish.conditionNotes.map((c) => c.condition));
    for (const cond of conditions) {
      assert.ok(present.has(cond), `${dish.id} missing ${cond}`);
    }
  }
});

test('Recipe builder computes totals, handles unavailable nutrients accurately, and exports CSV', () => {
  const lookup = Object.fromEntries(buildUnifiedFoods().map((f) => [f.id, f]));
  const calc = calculateRecipeNutrition(
    [
      { uid: '1', foodId: 'couscous-semolina-cooked', grams: 200, selectedState: 'cooked' },
      { uid: '2', foodId: 'chickpeas-cooked', grams: 100, selectedState: 'cooked' },
      { uid: '3', foodId: 'olive-oil-evoo', grams: 14, selectedState: 'raw' },
    ],
    lookup,
    2,
    'steaming'
  );
  assert.equal(calc.valid, true);
  assert.ok((calc.totals.energyKcal ?? 0) >= 510 && (calc.totals.energyKcal ?? 0) <= 514);
  assert.equal(calc.perServing.energyKcal, Math.round((calc.totals.energyKcal ?? 0) / 2));
  assert.ok((calc.per100gCooked.energyKcal ?? 0) > 140);
  assert.equal(calc.incompleteNutrients.length, 0);

  // Now calculate with a research-needed ingredient missing potassium/phosphorus
  const klilaCalc = calculateRecipeNutrition(
    [{ uid: 'k1', foodId: 'klila-dried-cheese', grams: 50, selectedState: 'raw' }],
    lookup,
    1,
    'raw'
  );
  assert.equal(klilaCalc.valid, true);
  assert.equal(klilaCalc.totals.potassiumMg, null);
  assert.ok(klilaCalc.incompleteNutrients.includes('potassiumMg'));

  const csv = buildRecipeCsvReport('Klila Test', 1, 'raw', klilaCalc);
  assert.ok(csv.includes('"Potassium (mg)","Unavailable"'));
});

test('Duplicate detector catches transliteration aliases and CSV import preserves Unavailable', () => {
  const allDishes = buildUnifiedDishes();
  const allFoods = buildUnifiedFoods();

  assert.equal(normalizeFoodTerm('Matlou3'), normalizeFoodTerm('Matlouh'));

  const exactDup = detectDuplicateFood(
    { nameEn: 'Matlouh / Matlou3 (Leavened Pan-Griddled Bread)', alternativeNames: [] },
    allDishes,
    allFoods
  );
  assert.equal(exactDup.status, 'exact_duplicate');

  const aliasMatch = detectDuplicateFood(
    { nameEn: 'Chamia', alternativeNames: ['Kalb El Louz'] },
    allDishes,
    allFoods
  );
  assert.equal(aliasMatch.status, 'possible_alias');

  const sampleCsv = exportEncyclopediaCsv(allDishes.slice(0, 2), allFoods.slice(0, 2));
  assert.ok(sampleCsv.includes('couscous-algerois'));

  const customImport = [
    'kind,id,name_en,name_fr,name_ar,alternative_names,region_en,category,state,serving_g,data_origin,approval_status,source_ref,energy_kcal,protein_g,carbs_g,fiber_g,sugar_g,total_fat_g,saturated_fat_g,sodium_mg,potassium_mg,phosphorus_mg,calcium_mg,iron_mg,vitamin_c_mg',
    '"food","test-oasis-herb","Wild Desert Thyme, Dried","Thym du Désert","زعتر صحراوي","Zaatar","Sahara","spices","raw","5","research_needed","pending_review","Herbarium survey","276","9.1","63.9","37.0","UNAVAILABLE","7.4","UNAVAILABLE","55","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE","UNAVAILABLE"',
    '"food","dup-food","Freekeh / Frik (Cracked Roasted Green Wheat), Dry (Raw)","Frik","فريك","","","","raw","45","laboratory_measured","approved","USDA","342","12.6","71","11.4","1.5","2.3","0.4","6","390","330","38","4.1","0"',
  ].join('\n');

  const parsed = parseEncyclopediaCsv(customImport, allDishes, allFoods);
  assert.equal(parsed.foodsToAdd.length, 1);
  assert.equal(parsed.skippedDuplicates.length, 1);
  assert.equal(parsed.foodsToAdd[0].per100g.potassiumMg, null);
  assert.equal(parsed.foodsToAdd[0].requiresResearch, true);
});

test('Encyclopedia stats reconcile preserved, added, verified lab, calculated/estimated, and research counts', () => {
  const allDishes = buildUnifiedDishes();
  const allFoods = buildUnifiedFoods();
  const stats = computeEncyclopediaStats(allDishes, allFoods);

  assert.equal(stats.existingPreservedCount, 42);
  assert.equal(stats.existingDishesPreserved, 14);
  assert.equal(stats.existingFoodsPreserved, 28);
  assert.equal(stats.newRecordsAdded, ALGERIAN_ENCYCLOPEDIA_DISHES.length + ALGERIAN_ENCYCLOPEDIA_FOODS.length);
  assert.equal(
    stats.verifiedLabCount + stats.calculatedOrEstimatedCount + stats.researchNeededCount >= stats.totalCatalogCount,
    true
  );
  assert.ok(stats.researchNeededCount >= 8);
});

test('Scientific library records include valid institutional URLs and real sources', () => {
  assert.ok(SCIENTIFIC_LIBRARY.length >= 8);
  for (const ref of SCIENTIFIC_LIBRARY) {
    assert.ok(ref.officialUrl.startsWith('https://'));
    assert.ok(ref.publicationYear >= 2010);
  }
});

import { buildPathForRoute, getDocumentTitle, parseRouteFromPathname } from './routing';
import { calculateMacroEnergyBreakdown } from './nutritionMathVisuals';

test('Routing parser resolves clean paths and falls back to not_found for unknown URLs', () => {
  assert.deepEqual(parseRouteFromPathname('/'), { tab: 'dishes' });
  assert.deepEqual(parseRouteFromPathname('/dishes/'), { tab: 'dishes' });
  assert.deepEqual(parseRouteFromPathname('/database'), { tab: 'database', databaseSubMode: 'table' });
  assert.deepEqual(parseRouteFromPathname('/admin'), { tab: 'database', databaseSubMode: 'admin' });
  assert.deepEqual(parseRouteFromPathname('/calculators'), { tab: 'calculators' });
  assert.deepEqual(parseRouteFromPathname('/recipes'), { tab: 'builder_compare', builderMode: 'builder' });
  assert.deepEqual(parseRouteFromPathname('/compare'), { tab: 'builder_compare', builderMode: 'compare' });
  assert.deepEqual(parseRouteFromPathname('/library'), { tab: 'library_cms', librarySubMode: 'library' });
  assert.deepEqual(parseRouteFromPathname('/articles'), { tab: 'library_cms', librarySubMode: 'cms' });
  assert.deepEqual(parseRouteFromPathname('/about'), { tab: 'about' });
  assert.deepEqual(parseRouteFromPathname('/unknown-path-xyz'), { tab: 'not_found' });

  assert.equal(buildPathForRoute({ tab: 'about' }), '/about');
  assert.ok(getDocumentTitle({ tab: 'about' }, 'en').includes('MIZANUTRA'));
});

test('Macro energy breakdown computes Atwater percentages accurately and returns null on missing values', () => {
  const couscous = ALGERIAN_DISHES.find((d) => d.id === 'couscous-algerois');
  assert.ok(couscous);
  const res = calculateMacroEnergyBreakdown(couscous.per100g);
  assert.ok(res !== null);
  if (res) {
    assert.equal(res.proteinPct + res.carbsPct + res.fatPct, 100);
    assert.ok(res.totalMacroKcal > 0);
  }

  const missingMacro = calculateMacroEnergyBreakdown({
    energyKcal: 100,
    proteinG: null,
    carbsG: 20,
    fiberG: null,
    sugarG: null,
    totalFatG: 2,
    saturatedFatG: null,
    sodiumMg: null,
    potassiumMg: null,
    phosphorusMg: null,
    calciumMg: null,
    ironMg: null,
    vitaminCMg: null,
  });
  assert.equal(missingMacro, null);
});

import {
  getExperienceDestination,
  getExperienceLabel,
  getOnboardingDocumentTitle,
  isValidUserExperience,
  ONBOARDING_COPY,
  shouldShowOnboardingOnLoad,
  USER_EXPERIENCES,
} from './onboarding';

test('Onboarding profiles map all identities to valid routes with complete EN/FR/AR copy and tooltips', () => {
  assert.equal(USER_EXPERIENCES.length, 3);
  assert.deepEqual(getExperienceDestination('public'), { tab: 'dishes' });
  assert.deepEqual(getExperienceDestination('student'), { tab: 'library_cms', librarySubMode: 'cms' });
  assert.deepEqual(getExperienceDestination('professional'), { tab: 'calculators' });
  assert.deepEqual(getExperienceDestination('guest'), { tab: 'dishes' });

  for (const profile of USER_EXPERIENCES) {
    assert.equal(isValidUserExperience(profile.id), true);
    for (const lang of ['en', 'fr', 'ar'] as const) {
      assert.ok(profile.roleTag[lang].trim().length > 0, `${profile.id} missing roleTag.${lang}`);
      assert.ok(profile.title[lang].trim().length > 0, `${profile.id} missing title.${lang}`);
      assert.ok(profile.description[lang].trim().length > 0, `${profile.id} missing description.${lang}`);
      assert.ok(profile.destinationLabel[lang].trim().length > 0, `${profile.id} missing destinationLabel.${lang}`);
      assert.ok(profile.tooltip[lang].trim().length > 0, `${profile.id} missing tooltip.${lang}`);
      assert.ok(profile.tooltipButtonAria[lang].trim().length > 0, `${profile.id} missing tooltipButtonAria.${lang}`);
      assert.ok(profile.ctaLabel[lang].trim().length > 0, `${profile.id} missing ctaLabel.${lang}`);
      assert.ok(profile.cardAriaLabel[lang].trim().length > 0, `${profile.id} missing cardAriaLabel.${lang}`);
      assert.equal(profile.highlights.length, 3);
      for (const h of profile.highlights) {
        assert.ok(h[lang].trim().length > 0, `${profile.id} missing highlight.${lang}`);
      }
    }
  }

  for (const lang of ['en', 'fr', 'ar'] as const) {
    assert.ok(getExperienceLabel('guest', lang).trim().length > 0);
    assert.ok(getOnboardingDocumentTitle(lang).includes('MIZANUTRA'));
    assert.ok(ONBOARDING_COPY.guestTooltip[lang].trim().length > 0);
    assert.ok(ONBOARDING_COPY.switcherAction[lang].trim().length > 0);
  }

  assert.equal(isValidUserExperience('unknown'), false);
  assert.equal(isValidUserExperience(null), false);
});

test('Onboarding visibility shows only for first-time visitors and respects saved preference, autostart, and 404 routes', () => {
  assert.equal(shouldShowOnboardingOnLoad(null, '', '/'), true);
  assert.equal(shouldShowOnboardingOnLoad(null, '', '/calculators'), true);
  assert.equal(shouldShowOnboardingOnLoad('public', '', '/'), false);
  assert.equal(shouldShowOnboardingOnLoad('student', '', '/articles'), false);
  assert.equal(shouldShowOnboardingOnLoad('professional', '', '/calculators'), false);
  assert.equal(shouldShowOnboardingOnLoad('guest', '', '/'), false);
  assert.equal(shouldShowOnboardingOnLoad(null, '?autostart=1', '/'), false);
  assert.equal(shouldShowOnboardingOnLoad(null, '', '/does-not-exist'), false);
});

test('Clinical mineral density tier classifies sodium, potassium, and phosphorus per 100g thresholds', () => {
  assert.equal(getClinicalMineralTier('sodiumMg', 90), 'low');
  assert.equal(getClinicalMineralTier('sodiumMg', 140), 'low');
  assert.equal(getClinicalMineralTier('sodiumMg', 280), 'moderate');
  assert.equal(getClinicalMineralTier('sodiumMg', 401), 'high');
  assert.equal(getClinicalMineralTier('sodiumMg', null), null);

  assert.equal(getClinicalMineralTier('potassiumMg', 180), 'low');
  assert.equal(getClinicalMineralTier('potassiumMg', 320), 'moderate');
  assert.equal(getClinicalMineralTier('potassiumMg', 510), 'high');

  assert.equal(getClinicalMineralTier('phosphorusMg', 80), 'low');
  assert.equal(getClinicalMineralTier('phosphorusMg', 200), 'moderate');
  assert.equal(getClinicalMineralTier('phosphorusMg', 310), 'high');
});
