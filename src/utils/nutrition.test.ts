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
import {
  buildRecipeCsvReport,
  calculateRecipeNutrition,
  convertIngredientWeightForStateSwitch,
  formatStateSwitchNote,
  getRawCookedYieldFactor,
} from './recipeMath';
import {
  calculateDishGlycemicLoad,
  calculateWhoSodiumPercentPerServing,
  formatNutrientValue,
  getClinicalMineralTier,
  getClinicalMineralTierForServing,
  getMineralTrust,
  getMineralTrustTag,
  normalizeFoodTerm,
} from './formatters';
import {
  buildUnifiedDishes,
  buildUnifiedFoods,
  computeEncyclopediaStats,
  detectDuplicateFood,
  dishToFoodItem,
  exportEncyclopediaCsv,
  parseEncyclopediaCsv,
} from './encyclopediaEngine';
import {
  computeAllCatalogCompletenessMatrix,
  validateAllNutritionData,
  validateNutritionCatalog,
} from './dataValidation';
import { ALGERIAN_DISHES } from '../data/algerianDishes';
import { ALGERIAN_ENCYCLOPEDIA_DISHES } from '../data/algerianEncyclopediaDishes';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../data/algerianEncyclopediaFoods';
import { FOOD_COMPOSITION_DB } from '../data/foodComposition';
import { SCIENTIFIC_LIBRARY } from '../data/scientificLibrary';
import { FoodItem } from '../types/nutrition';

test('BMI, BMR, TDEE, and Calorie Target enforce adult 18+ restriction, reference math, and sex-specific floors', () => {
  const invalid = calculateBMI(-10, 175);
  assert.equal(invalid.ok, false);

  const pediatricBmi = calculateBMI(55, 165, 15);
  assert.equal(pediatricBmi.ok, false);
  if (!pediatricBmi.ok) {
    assert.match(pediatricBmi.error.en, /WHO BMI-for-age/i);
  }

  const valid = calculateBMI(70, 175, 25);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.bmi, 22.9);
  }

  const pediatricBmr = calculateBMR(55, 165, 16, 'female');
  assert.equal(pediatricBmr.ok, false);

  // Reference check: male 70kg, 175cm, 30y -> Mifflin = 700 + 1093.75 - 150 + 5 = 1648.75 -> 1649
  const bmrMale = calculateBMR(70, 175, 30, 'male');
  assert.equal(bmrMale.ok, true);
  if (bmrMale.ok) {
    assert.equal(bmrMale.data.mifflinKcal, 1649);
    assert.equal(bmrMale.data.harrisBenedictKcal, 1696);
  }

  // Reference check: female 60kg, 165cm, 30y -> Mifflin = 600 + 1031.25 - 150 - 161 = 1320.25 -> 1320
  const bmrFemale = calculateBMR(60, 165, 30, 'female');
  assert.equal(bmrFemale.ok, true);
  if (bmrFemale.ok) {
    assert.equal(bmrFemale.data.mifflinKcal, 1320);
  }

  const tdee = calculateTDEE(70, 175, 30, 'male', 'moderate');
  assert.equal(tdee.ok, true);
  if (tdee.ok) {
    assert.equal(tdee.data.tdeeKcal, Math.round(1649 * 1.55));
  }

  const target = calculateCalorieTarget(2556, 'loss_moderate', 'male');
  assert.equal(target.ok, true);
  if (target.ok) {
    assert.equal(target.data.targetKcal, 2056);
    assert.equal(target.data.floorApplied, false);
  }

  // Sex-specific safe minimum floors: 1500 male, 1200 female
  const maleFloored = calculateCalorieTarget(1800, 'loss_moderate', 'male');
  assert.equal(maleFloored.ok, true);
  if (maleFloored.ok) {
    assert.equal(maleFloored.data.targetKcal, 1500);
    assert.equal(maleFloored.data.floorApplied, true);
    assert.ok(maleFloored.data.floorNotice);
  }

  const femaleFloored = calculateCalorieTarget(1550, 'loss_moderate', 'female');
  assert.equal(femaleFloored.ok, true);
  if (femaleFloored.ok) {
    assert.equal(femaleFloored.data.targetKcal, 1200);
    assert.equal(femaleFloored.data.floorApplied, true);
    assert.ok(femaleFloored.data.floorNotice);
  }
});

test('Macro, Protein (>2.0/CKD warning), Carb, Fat, Water heuristic, and Weight Loss calculators validate bounds and math', () => {
  const prot = calculateProteinRequirement(70, 1.2);
  assert.equal(prot.ok, true);
  if (prot.ok) {
    assert.equal(prot.data.gramsPerDay, 84);
    assert.equal(prot.data.highIntakeWarning, undefined);
  }

  const highProt = calculateProteinRequirement(70, 2.3, { hasCkd: true });
  assert.equal(highProt.ok, true);
  if (highProt.ok) {
    assert.ok(highProt.data.highIntakeWarning);
    assert.ok(highProt.data.ckdNotice);
  }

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
    assert.match(water.data.heuristicNote.en, /heuristic/i);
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
  assert.equal(klila.dataOrigin, 'research_needed');
  assert.equal(klila.per100g.energyKcal, null);
  assert.equal(klila.provisionalPer100g?.energyKcal, 365);
  const scaledKlila = calculateFoodPortion(klila.per100g, 50);
  assert.equal(scaledKlila.ok, true);
  if (scaledKlila.ok) {
    assert.equal(scaledKlila.data.energyKcal, null);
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

test('All Algerian dishes omit disease conditionNotes from dish objects', () => {
  const allDishes = buildUnifiedDishes();
  for (const dish of allDishes) {
    assert.equal('conditionNotes' in dish, false, `${dish.id} must not expose conditionNotes`);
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

  // Now calculate with a research-needed ingredient: excluded from totals and flagged
  const klilaOnlyCalc = calculateRecipeNutrition(
    [{ uid: 'k1', foodId: 'klila-dried-cheese', grams: 50, selectedState: 'raw' }],
    lookup,
    1,
    'raw'
  );
  assert.equal(klilaOnlyCalc.valid, false);
  assert.ok(klilaOnlyCalc.excludedResearchItems.some((item) => item.foodId === 'klila-dried-cheese'));
  assert.equal(klilaOnlyCalc.totals.energyKcal, null);
  assert.equal(klilaOnlyCalc.totals.potassiumMg, null);

  // Mixed recipe ignores research_needed entry and computes only from verified ingredients
  const mixedCalc = calculateRecipeNutrition(
    [
      { uid: 'c1', foodId: 'couscous-semolina-cooked', grams: 200, selectedState: 'cooked' },
      { uid: 'k2', foodId: 'klila-dried-cheese', grams: 50, selectedState: 'raw' },
    ],
    lookup,
    1,
    'raw'
  );
  assert.equal(mixedCalc.valid, true);
  assert.equal(mixedCalc.totals.energyKcal, 224);
  assert.ok(mixedCalc.excludedResearchItems.some((item) => item.foodId === 'klila-dried-cheese'));

  const csv = buildRecipeCsvReport('Klila Test', 1, 'raw', klilaOnlyCalc);
  assert.ok(csv.includes('"Potassium (mg)","Unavailable"'));
});

test('Recipe Builder raw/cooked switch converts grams via yield factor and warns when unknown', () => {
  const allFoods = buildUnifiedFoods();
  const lookup = Object.fromEntries(allFoods.map((f) => [f.id, f]));
  const cookedCouscous = lookup['couscous-semolina-cooked'];
  const rawSemolina = lookup['semolina-durum-raw'];
  assert.ok(cookedCouscous && rawSemolina);

  // 320 g cooked couscous (358 kcal) -> ~100 g raw semolina (360 kcal), NOT 320 g / 1,152 kcal
  const toRaw = convertIngredientWeightForStateSwitch(320, cookedCouscous, rawSemolina);
  assert.equal(toRaw.converted, true);
  assert.equal(toRaw.grams, 100);

  const beforeCalc = calculateRecipeNutrition(
    [{ uid: 'c1', foodId: cookedCouscous.id, grams: 320, selectedState: 'cooked' }],
    lookup,
    1,
    'raw'
  );
  const afterCalc = calculateRecipeNutrition(
    [{ uid: 'c1', foodId: rawSemolina.id, grams: toRaw.grams, selectedState: 'raw' }],
    lookup,
    1,
    'raw'
  );
  assert.equal(beforeCalc.totals.energyKcal, 358);
  assert.equal(afterCalc.totals.energyKcal, 360);
  assert.ok(Math.abs((afterCalc.totals.energyKcal ?? 0) - (beforeCalc.totals.energyKcal ?? 0)) <= 5);

  // EN/FR/AR notes
  assert.equal(formatStateSwitchNote(toRaw, 'en'), 'Converted: 320 g cooked ≈ 100 g raw');
  assert.equal(formatStateSwitchNote(toRaw, 'fr'), 'Converti : 320 g cuit ≈ 100 g cru');
  assert.equal(formatStateSwitchNote(toRaw, 'ar'), 'تم التحويل: 320 غ مطبوخ ≈ 100 غ نيء');

  // Round-trip back to cooked restores exact original grams
  const backToCooked = convertIngredientWeightForStateSwitch(
    toRaw.grams,
    rawSemolina,
    cookedCouscous,
    { foodId: cookedCouscous.id, grams: 320 }
  );
  assert.equal(backToCooked.converted, true);
  assert.equal(backToCooked.grams, 320);

  // Chickpeas acceptance test: 140 g cooked (164 kcal/100g) -> 61 g raw (378 kcal/100g) -> 140 g cooked
  const cookedChickpeas = lookup['chickpeas-cooked'];
  const rawChickpeas = lookup['chickpeas-raw'];
  assert.ok(cookedChickpeas && rawChickpeas);
  const cpToRaw = convertIngredientWeightForStateSwitch(140, cookedChickpeas, rawChickpeas);
  assert.equal(cpToRaw.converted, true);
  assert.equal(cpToRaw.grams, 61);
  const cpBack = convertIngredientWeightForStateSwitch(cpToRaw.grams, rawChickpeas, cookedChickpeas, {
    foodId: cookedChickpeas.id,
    grams: 140,
  });
  assert.equal(cpBack.converted, true);
  assert.equal(cpBack.grams, 140);

  // Every documented pair in the catalog has a yield factor
  for (const food of allFoods) {
    if (!food.rawCookedPairId) continue;
    const pair = lookup[food.rawCookedPairId];
    if (!pair) continue;
    assert.ok(
      getRawCookedYieldFactor(food, pair) !== null,
      `Missing yield factor for ${food.id} <-> ${pair.id}`
    );
  }

  // Missing kcal keeps grams and warns clearly in EN/FR/AR
  const unknownRaw = {
    id: 'custom-raw',
    state: 'raw' as const,
    dataOrigin: 'reference_table' as const,
    per100g: { ...rawSemolina.per100g, energyKcal: null },
  };
  const unknownCooked = {
    id: 'custom-cooked',
    state: 'cooked' as const,
    dataOrigin: 'reference_table' as const,
    per100g: { ...cookedCouscous.per100g, energyKcal: 120 },
  };
  const noYield = convertIngredientWeightForStateSwitch(200, unknownCooked, unknownRaw);
  assert.equal(noYield.converted, false);
  assert.equal(noYield.grams, 200);
  assert.ok(formatStateSwitchNote(noYield, 'en').includes('No yield factor'));
  assert.ok(formatStateSwitchNote(noYield, 'en').includes('200 g'));
  assert.ok(formatStateSwitchNote(noYield, 'fr').includes('Aucun facteur de rendement'));
  assert.ok(formatStateSwitchNote(noYield, 'ar').includes('لا يوجد معامل'));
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
  assert.equal(stats.verifiedLabCount, 0, 'No Algerian lab assay records exist yet');
  assert.ok(stats.referenceTableCount >= 40, 'USDA FDC & CIQUAL records classify as reference_table');
  assert.equal(
    stats.referenceTableCount + stats.verifiedLabCount + stats.calculatedOrEstimatedCount + stats.researchNeededCount >= stats.totalCatalogCount,
    true
  );
  assert.ok(stats.researchNeededCount >= 9);
});

test('Scientific library records include valid specific document URLs or pending citation flag', () => {
  assert.ok(SCIENTIFIC_LIBRARY.length >= 8);
  for (const ref of SCIENTIFIC_LIBRARY) {
    assert.ok(ref.authors.trim().length > 0);
    assert.ok(ref.organization.trim().length > 0);
    assert.ok(ref.title.trim().length > 0);
    assert.ok(ref.publicationYear >= 2010);
    if (ref.officialUrl) {
      assert.ok(ref.officialUrl.startsWith('https://'));
      const parsed = new URL(ref.officialUrl);
      assert.ok(parsed.pathname.length > 1, `Expected non-root path for ${ref.id}: ${ref.officialUrl}`);
    } else {
      assert.equal(ref.citationDetailsPending, true, `Expected citationDetailsPending for ${ref.id} without URL`);
    }
  }
});

import { buildHashForRoute, buildPathForRoute, getDocumentTitle, parseRouteFromHash, parseRouteFromPathname } from './routing';
import { calculateMacroEnergyBreakdown } from './nutritionMathVisuals';

test('Routing parser resolves clean static paths and hash routes and falls back to not_found', () => {
  assert.deepEqual(parseRouteFromPathname('/'), { tab: 'dishes' });
  assert.deepEqual(parseRouteFromPathname('/dishes/'), { tab: 'dishes' });
  assert.deepEqual(parseRouteFromPathname('/database'), { tab: 'database', databaseSubMode: 'table' });
  assert.deepEqual(parseRouteFromPathname('/calculators'), { tab: 'calculators' });
  assert.deepEqual(parseRouteFromPathname('/recipes'), { tab: 'builder_compare', builderMode: 'builder' });
  assert.deepEqual(parseRouteFromPathname('/compare'), { tab: 'builder_compare', builderMode: 'compare' });
  assert.deepEqual(parseRouteFromPathname('/library'), { tab: 'library_cms', librarySubMode: 'library' });
  assert.deepEqual(parseRouteFromPathname('/articles'), { tab: 'library_cms', librarySubMode: 'cms' });
  assert.deepEqual(parseRouteFromPathname('/articles/raw-vs-cooked'), {
    tab: 'library_cms',
    librarySubMode: 'cms',
    articleSlug: 'raw-vs-cooked',
  });
  assert.deepEqual(parseRouteFromHash('#/articles/algerian-broth-sodium'), {
    tab: 'library_cms',
    librarySubMode: 'cms',
    articleSlug: 'algerian-broth-sodium',
  });
  assert.deepEqual(parseRouteFromPathname('/dishes/couscous-algerois'), {
    tab: 'dishes',
    dishId: 'couscous-algerois',
  });
  assert.deepEqual(parseRouteFromPathname('/foods/dates-deglet-nour'), {
    tab: 'database',
    databaseSubMode: 'table',
    foodId: 'dates-deglet-nour',
  });
  assert.deepEqual(parseRouteFromPathname('/ramadan'), { tab: 'ramadan' });
  assert.deepEqual(parseRouteFromPathname('/diary'), { tab: 'diary' });
  assert.deepEqual(parseRouteFromPathname('/privacy'), { tab: 'privacy', legalTab: 'privacy' });
  assert.deepEqual(parseRouteFromPathname('/terms'), { tab: 'privacy', legalTab: 'terms' });
  assert.deepEqual(parseRouteFromPathname('/about'), { tab: 'about' });
  assert.deepEqual(parseRouteFromPathname('/unknown-path-xyz'), { tab: 'not_found' });

  assert.deepEqual(parseRouteFromHash('#/calculators'), { tab: 'calculators' });
  assert.deepEqual(parseRouteFromHash('#/conditions/ckd-non-dialysis?variant=stages-4-5'), {
    tab: 'conditions',
    conditionId: 'ckd-non-dialysis',
    conditionVariantId: 'stages-4-5',
  });
  assert.equal(buildPathForRoute({ tab: 'about' }), '/about');
  assert.equal(buildHashForRoute({ tab: 'about' }), '#/about');
  assert.equal(buildPathForRoute({ tab: 'dishes', dishId: 'chorba-frik' }), '/dishes/chorba-frik');
  assert.equal(buildPathForRoute({ tab: 'database', foodId: 'dates-deglet-nour' }), '/foods/dates-deglet-nour');
  assert.equal(
    buildPathForRoute({ tab: 'library_cms', librarySubMode: 'cms', articleSlug: 'raw-vs-cooked' }),
    '/articles/raw-vs-cooked'
  );
  assert.equal(
    buildHashForRoute({ tab: 'library_cms', librarySubMode: 'cms', articleSlug: 'raw-vs-cooked' }),
    '#/articles/raw-vs-cooked'
  );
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
  assert.equal(shouldShowOnboardingOnLoad(null, '', '/conditions/hemodialysis'), false);
  assert.equal(shouldShowOnboardingOnLoad(null, '', '/articles/raw-vs-cooked'), false);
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

test('Glycemic Load, WHO Sodium %, and serving-size mineral consistency on verified dishes', () => {
  const couscous = ALGERIAN_DISHES.find((d) => d.id === 'couscous-algerois');
  assert.ok(couscous);
  const gl = calculateDishGlycemicLoad(couscous);
  assert.ok(gl !== null, 'Couscous Algérois must compute GL from cited GI 65');
  assert.equal(gl.gi, 65);
  assert.ok(gl.gl >= 20, `Expected High GL >= 20, got ${gl.gl}`);
  assert.equal(gl.tier, 'high');

  // Next 4 audited dishes have no reliable GI citation -> GL must remain null (never guessed)
  for (const id of ['couscous-kabyle', 'chorba-frik', 'harira-oranaise', 'chakhchoukha-biskria']) {
    const dish = ALGERIAN_DISHES.find((d) => d.id === id);
    assert.ok(dish, `Expected dish ${id}`);
    assert.equal(calculateDishGlycemicLoad(dish), null, `${id} must not guess GL without cited GI`);
    assert.ok(Array.isArray(dish.ingredients) && dish.ingredients.length > 0, `${id} must include standardized ingredients`);
    assert.ok(!dish.dataSource.includes('FAO/INFOODS'), `${id} must not cite fabricated FAO/INFOODS source`);
  }

  // WHO sodium limit (2,000 mg) & consistent per-serving mineral tiers
  assert.equal(calculateWhoSodiumPercentPerServing(186, 350), 33);
  assert.equal(calculateWhoSodiumPercentPerServing(181, 350), 32);
  // Rounding consistency: displayed integer mg divided by 2000 matches displayed %
  assert.equal(Math.round((Math.round((186 * 350) / 100) / 2000) * 100), calculateWhoSodiumPercentPerServing(186, 350));
  assert.equal(Math.round((Math.round((181 * 350) / 100) / 2000) * 100), calculateWhoSodiumPercentPerServing(181, 350));
  assert.equal(Math.round((Math.round((28 * 35) / 100) / 2000) * 100), calculateWhoSodiumPercentPerServing(28, 35));
  assert.equal(getClinicalMineralTierForServing('sodiumMg', 186, 350), 'high');
  assert.equal(getClinicalMineralTierForServing('potassiumMg', 146, 350), 'high');
  assert.equal(getClinicalMineralTierForServing('phosphorusMg', 72, 350), 'high');
  assert.equal(getClinicalMineralTierForServing('sodiumMg', 126, 320), 'moderate');
  assert.equal(getClinicalMineralTierForServing('phosphorusMg', 55, 320), 'moderate');
});

test('Full nutrition dataset passes validation with zero errors and propagates review provenance & nullable extended nutrients', () => {
  const report = validateAllNutritionData();
  assert.equal(report.errors.length, 0, `Unexpected data validation errors: ${JSON.stringify(report.errors)}`);
  assert.ok(report.totalDishes >= 60);
  assert.ok(report.totalFoods >= 60);

  const dishes = buildUnifiedDishes();
  const couscous = dishes.find((d) => d.id === 'couscous-algerois');
  assert.ok(couscous);
  assert.equal(couscous.review, undefined, 'No fabricated expert review may ship in static data');
  assert.equal(couscous.saltAssumption?.addedSaltG, 1.5);
  assert.ok(couscous.sourceUrl?.startsWith('https://'));
  assert.ok(couscous.nutrientRanges?.energyKcal);
  assert.ok(couscous.nutrientRanges?.sodiumMg);
  assert.equal(couscous.extendedNutrients?.addedSugarG, 0);
  assert.equal(couscous.extendedNutrients?.cholesterolMg, null);

  const linkedFood = dishToFoodItem(couscous);
  assert.equal(linkedFood.review, undefined);
  assert.equal(linkedFood.sourceUrl, couscous.sourceUrl);
  assert.equal(linkedFood.extendedNutrients?.cholesterolMg, null);
});

import {
  getClinicalMineralTierForServing as _unusedTierCheck,
  getIftarSodiumNote,
  matchesMultilingualSearch,
} from './formatters';
import {
  getCustomGramsErrorMessage,
  getDefaultCustomGrams,
  getMeasuresForDish,
  getMeasuresForFood,
  resolveDishDiaryPortion,
  validateCustomGramsInput,
} from './householdMeasures';

test('Diary custom grams reject negative/zero/invalid values and default to item serving or 100 g', () => {
  assert.deepEqual(validateCustomGramsInput('-10'), { valid: false, error: 'not_positive' });
  assert.deepEqual(validateCustomGramsInput('0'), { valid: false, error: 'not_positive' });
  assert.deepEqual(validateCustomGramsInput('0.2'), { valid: false, error: 'not_positive' });
  assert.deepEqual(validateCustomGramsInput(''), { valid: false, error: 'empty' });
  assert.deepEqual(validateCustomGramsInput('   '), { valid: false, error: 'empty' });
  assert.deepEqual(validateCustomGramsInput('abc'), { valid: false, error: 'invalid' });
  assert.deepEqual(validateCustomGramsInput('3001'), { valid: false, error: 'too_large' });
  assert.deepEqual(validateCustomGramsInput('14'), { valid: true, grams: 14 });
  assert.deepEqual(validateCustomGramsInput('25.6'), { valid: true, grams: 26 });

  assert.ok(getCustomGramsErrorMessage('not_positive', 'en').includes('greater than 0'));
  assert.ok(getCustomGramsErrorMessage('not_positive', 'fr').includes('supérieur à 0'));
  assert.ok(getCustomGramsErrorMessage('not_positive', 'ar').includes('أكبر من 0'));

  const oliveMeasures = getMeasuresForFood({ defaultServingG: 14, category: 'oils' });
  assert.equal(getDefaultCustomGrams(oliveMeasures), 14);
  assert.equal(getDefaultCustomGrams([]), 100);
});

test('Dish Add to diary uses the selected preview portion instead of defaulting to standard serving', () => {
  const couscous = ALGERIAN_DISHES.find((d) => d.id === 'couscous-algerois');
  assert.ok(couscous);
  const measures = getMeasuresForDish(couscous);
  const bowl = measures.find((m) => m.id === 'bowl');
  assert.ok(bowl);
  assert.equal(bowl.gramsPerUnit, 250);

  const selectedEn = resolveDishDiaryPortion(couscous, 'en', bowl);
  assert.equal(selectedEn.grams, 250);
  assert.equal(selectedEn.unitLabel, '1 × Traditional Zlafa bowl (250 g)');

  const selectedFr = resolveDishDiaryPortion(couscous, 'fr', bowl);
  assert.equal(selectedFr.grams, 250);
  assert.equal(selectedFr.unitLabel, '1 × Bol Zlafa (250 g)');

  const selectedAr = resolveDishDiaryPortion(couscous, 'ar', bowl);
  assert.equal(selectedAr.grams, 250);
  assert.equal(selectedAr.unitLabel, '1 × زلافة متوسطة (250 غ)');

  assert.equal(Math.round((couscous.per100g.energyKcal ?? 0) * selectedEn.grams / 100), 298);

  const fallback = resolveDishDiaryPortion(couscous, 'en');
  assert.equal(fallback.grams, 350);
  assert.equal(Math.round((couscous.per100g.energyKcal ?? 0) * fallback.grams / 100), 417);
});

test('Multilingual search handles Arabic normalization, Darija aliases, and typo tolerance', () => {
  const fields = ['Chakhchoukha Biskria', 'شخشوخة بسكرية', 'semolina flatbread'];
  assert.equal(matchesMultilingualSearch('shakhshukha', fields), true);
  assert.equal(matchesMultilingualSearch('chakhchoka', fields), true);
  assert.equal(matchesMultilingualSearch('شَخْشُوخَة', fields), true);

  assert.equal(matchesMultilingualSearch('hrira', ['Harira Oranaise', 'حريرة وهرانية']), true);
  assert.equal(matchesMultilingualSearch('chamia', ['Kalb El Louz', 'قلب اللوز']), true);
  assert.equal(matchesMultilingualSearch('couscos', ['Couscous Algérois']), true);
  assert.equal(matchesMultilingualSearch('quantum-entanglement-soup', fields), false);
});

test('Household measures and upper-bound sodium range evaluation work without disease labels', () => {
  const chorba = ALGERIAN_DISHES.find((d) => d.id === 'chorba-frik');
  assert.ok(chorba);
  const measures = getMeasuresForDish(chorba);
  assert.ok(measures.some((m) => m.id === 'ladle'));
  assert.ok(measures.some((m) => m.id === 'bowl'));

  const dates = FOOD_COMPOSITION_DB.find((f) => f.id === 'dates-deglet-nour-raw');
  assert.ok(dates);
  const foodMeasures = getMeasuresForFood(dates);
  assert.ok(foodMeasures.some((m) => m.id === 'date_piece'));

  const couscous = ALGERIAN_DISHES.find((d) => d.id === 'couscous-algerois');
  assert.ok(couscous);
  assert.equal(
    _unusedTierCheck('sodiumMg', 90, 350, { sodiumMg: { min: 70, max: 220 } }),
    'high'
  );
});

test('Data validator rejects fake reviewers, future dates, unmasked research_needed values, and mismatched ingredient weights', () => {
  const baseDish = structuredClone(ALGERIAN_DISHES[0]);
  const badReviewerReport = validateNutritionCatalog(
    [
      {
        ...baseDish,
        id: 'test-fake-review',
        review: { reviewerId: 'non-existent-reviewer', reviewedAt: '2026-01-10', scope: 'nutrient-values' },
      },
    ],
    []
  );
  assert.ok(badReviewerReport.errors.some((e) => e.code === 'INVALID_REVIEWER'));

  const unmaskedResearchFood = structuredClone(FOOD_COMPOSITION_DB[0]);
  const badResearchReport = validateNutritionCatalog([], [
    {
      ...unmaskedResearchFood,
      id: 'test-unmasked-research',
      dataOrigin: 'research_needed',
    },
  ]);
  assert.ok(badResearchReport.errors.some((e) => e.code === 'UNMASKED_RESEARCH_NUTRIENTS'));

  const badWeightDish = structuredClone(ALGERIAN_DISHES[0]);
  badWeightDish.id = 'test-bad-weight';
  badWeightDish.servingSizeG = 500; // Ingredients still sum to 350g (>2% off)
  const badWeightReport = validateNutritionCatalog([badWeightDish], []);
  assert.ok(badWeightReport.errors.some((e) => e.code === 'RECIPE_WEIGHT_MISMATCH'));
});


test('Phase 6: Completeness matrix computes provenance, non-null nutrient coverage, and unconfirmed specs', () => {
  const matrix = computeAllCatalogCompletenessMatrix();
  assert.ok(matrix.totalDishes > 0 && matrix.totalFoods > 0);
  assert.equal(matrix.totalRecords, matrix.totalDishes + matrix.totalFoods);
  assert.equal(matrix.originCounts.laboratory_measured, 0);
  assert.equal(matrix.reviewAttestation.count, 0);
  assert.ok(matrix.unconfirmedSpecs.some((s) => s.id === 'green-olives-brined'));
  assert.ok(matrix.nutrientCoverage.energyKcal.pct > 50 && matrix.nutrientCoverage.energyKcal.pct < 100);
  assert.ok(matrix.dishRecipeIngredients.count < matrix.totalDishes);
});

test('Phase 6: CSV export & import preserves provenance, sodium range, and never fabricates reviews', () => {
  const csv = exportEncyclopediaCsv(ALGERIAN_DISHES.slice(0, 2), FOOD_COMPOSITION_DB.slice(0, 2));
  const lines = csv.split('\n');
  assert.ok(lines[0].includes('source_name,source_id,source_url,added_salt_g,salt_basis,specification_confirmed,sodium_range_min,sodium_range_max'));
  assert.equal(lines[0].includes('reviewed'), false);

  const importCsv = [
    `${lines[0]},conditionNotes`,
    '"food","test-cardoon-boiled","Wild Cardoon, Boiled","Cardon sauvage, Bouilli","خرشف مسلوق","Khorchof","Tell Atlas","vegetables","cooked","150","reference_table","pending_review","CIQUAL #20010","22","0.9","4.2","2.1","1.2","0.2","0.0","14","280","35","70","0.7","5.0","CIQUAL","20010","https://ciqual.anses.fr","","","true","10","20","[{""condition"":""diabetes""}]"',
  ].join('\n');

  const outcome = parseEncyclopediaCsv(importCsv, [], []);
  assert.equal(outcome.errors.length, 0);
  assert.equal(outcome.foodsToAdd.length, 1);
  const imported = outcome.foodsToAdd[0];
  assert.equal(imported.source?.name, 'CIQUAL');
  assert.equal(imported.source?.id, '20010');
  assert.equal(imported.source?.url, 'https://ciqual.anses.fr');
  assert.equal(imported.specificationConfirmed, true);
  assert.deepEqual(imported.nutrientRanges?.sodiumMg, { min: 10, max: 20 });
  assert.equal(imported.review, undefined);
  assert.equal('conditionNotes' in imported, false);
});

import { DISEASE_GUIDES, isRelaxationLevelMove } from '../data/diseaseGuides';
import { validateDiseaseGuides } from './dataValidation';

test('Condition Guides catalog includes 15 unreviewed Algerian guides, zero validator errors, and clean routing', () => {
  assert.equal(DISEASE_GUIDES.length, 15);

  for (const g of DISEASE_GUIDES) {
    assert.equal(g.evidenceStatus, 'draft_pending_clinical_review', `${g.id} must be unreviewed draft`);
    assert.equal(g.review, null, `${g.id} must not ship fabricated review`);
    assert.ok(g.sources.length > 0, `${g.id} must cite at least one named clinical source`);
  }

  const guideIssues = validateDiseaseGuides(DISEASE_GUIDES);
  const guideErrors = guideIssues.filter((i) => i.severity === 'error');
  assert.equal(guideErrors.length, 0, `Unexpected guide validation errors: ${JSON.stringify(guideErrors)}`);
  const fullReport = validateAllNutritionData();
  assert.equal(fullReport.totalConditions, 15);

  // Check routing helpers for /conditions and variants
  assert.deepEqual(parseRouteFromPathname('/conditions'), { tab: 'conditions' });
  assert.deepEqual(parseRouteFromPathname('/conditions/hemodialysis'), {
    tab: 'conditions',
    conditionId: 'hemodialysis',
  });
  assert.deepEqual(parseRouteFromPathname('/conditions/ckd-non-dialysis', '?variant=stages-4-5'), {
    tab: 'conditions',
    conditionId: 'ckd-non-dialysis',
    conditionVariantId: 'stages-4-5',
  });
  assert.equal(
    buildPathForRoute({ tab: 'conditions', conditionId: 'ckd-non-dialysis', conditionVariantId: 'stages-4-5' }),
    '/conditions/ckd-non-dialysis?variant=stages-4-5'
  );
  assert.ok(getDocumentTitle({ tab: 'conditions', conditionId: 'hemodialysis' }, 'ar').includes('MIZANUTRA'));
});

test('Relaxation governance matrix and Condition Guides validator checks', () => {
  // All 9 level transitions
  assert.equal(isRelaxationLevelMove('avoid', 'moderate'), true);
  assert.equal(isRelaxationLevelMove('avoid', 'allowed'), true);
  assert.equal(isRelaxationLevelMove('moderate', 'allowed'), true);
  assert.equal(isRelaxationLevelMove('allowed', 'moderate'), false);
  assert.equal(isRelaxationLevelMove('allowed', 'avoid'), false);
  assert.equal(isRelaxationLevelMove('moderate', 'avoid'), false);
  assert.equal(isRelaxationLevelMove('allowed', 'allowed'), false);
  assert.equal(isRelaxationLevelMove('moderate', 'moderate'), false);
  assert.equal(isRelaxationLevelMove('avoid', 'avoid'), false);

  // Validator rejects fake reviewer, duplicate foodId, broken foodId, and unsafe clinical claims
  const badReviewGuide = structuredClone(DISEASE_GUIDES[0]);
  badReviewGuide.evidenceStatus = 'clinically_reviewed';
  badReviewGuide.review = { reviewerId: 'fake-reviewer', reviewerName: 'Fake', reviewedAt: '2026-01-01' };

  const duplicateFoodGuide = structuredClone(DISEASE_GUIDES[1]);
  if (duplicateFoodGuide.allowed && duplicateFoodGuide.avoid && duplicateFoodGuide.allowed[0]?.foodId) {
    duplicateFoodGuide.avoid.push({
      ...structuredClone(duplicateFoodGuide.allowed[0]),
      id: 'dup-food-item-test',
      level: 'avoid',
    });
  }

  const unsafeClaimGuide = structuredClone(DISEASE_GUIDES[2]);
  if (unsafeClaimGuide.allowed) {
    unsafeClaimGuide.allowed[0].foodId = 'nonexistent-food-xyz';
    unsafeClaimGuide.allowed[0].reason.en = 'Guaranteed cure; discontinue insulin and stop taking your medication.';
  }

  const badIssues = validateDiseaseGuides([badReviewGuide, duplicateFoodGuide, unsafeClaimGuide]);
  assert.ok(badIssues.some((i) => i.code === 'INVALID_REVIEWER'));
  assert.ok(badIssues.some((i) => i.code === 'DUPLICATE_FOOD_IN_VARIANT'));
  assert.ok(badIssues.some((i) => i.code === 'BROKEN_FOOD_REF'));
  assert.ok(badIssues.some((i) => i.code === 'UNSAFE_CLINICAL_CLAIM'));
});

test('Phase 4: All 60 foods provide EN/FR/AR specifications and honest unconfirmed flags', () => {
  const fullReport = validateAllNutritionData();
  assert.equal(fullReport.errors.length, 0);
  const missingSpecWarnings = fullReport.warnings.filter((w) => w.code === 'MISSING_FOOD_SPECIFICATION');
  assert.equal(missingSpecWarnings.length, 0);

  const allFoods = [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS];
  assert.equal(allFoods.length, 60);
  for (const food of allFoods) {
    assert.ok(food.specification?.en && food.specification.fr && food.specification.ar, `${food.id} must have localized specification`);
  }

  const unconfirmed = new Set(
    fullReport.warnings.filter((w) => w.code === 'UNCONFIRMED_SPECIFICATION').map((w) => w.recordId)
  );
  assert.ok(unconfirmed.has('green-olives-brined'));
  assert.ok(unconfirmed.has('frik-wheat-raw'));
  assert.ok(unconfirmed.has('raib-fermented-milk'));
  assert.ok(unconfirmed.has('lben-fermented-buttermilk'));
});

import { ALGERIAN_STAPLES, inferItemStapleIds } from '../data/algerianStaples';

test('Phase 1 (Final Pass): Renal and non-renal guides cover Algerian staples without errors or bundled labels', () => {
  const hd = DISEASE_GUIDES.find((g) => g.id === 'hemodialysis');
  const ckd = DISEASE_GUIDES.find((g) => g.id === 'ckd-non-dialysis');
  assert.ok(hd && ckd);
  assert.equal(ALGERIAN_STAPLES.length, 34);
  for (const legId of ['lentils', 'chickpeas', 'fava-beans', 'white-beans', 'dried-peas']) {
    assert.ok(ALGERIAN_STAPLES.some((s) => s.id === legId), `Missing split legume staple ${legId}`);
  }

  // Hemodialysis & CKD variants cover every required staple and carry zero BUNDLED_ITEM_LABEL warnings
  const renalIssues = validateDiseaseGuides([hd, ckd]);
  assert.equal(
    renalIssues.filter((i) => i.severity === 'error').length,
    0,
    `Renal errors: ${JSON.stringify(renalIssues.filter((i) => i.severity === 'error'))}`
  );
  assert.equal(
    renalIssues.filter((i) => i.code === 'BUNDLED_ITEM_LABEL').length,
    0,
    'Renal guides must have zero bundled labels'
  );

  // Hemodialysis explicitly differentiates dietary protein from CKD non-dialysis
  const hdItems = [...(hd.allowed ?? []), ...(hd.moderate ?? []), ...(hd.avoid ?? [])];
  assert.ok(
    hdItems.some((i) => i.level === 'allowed' && /protein|egg|chicken|sardine/i.test(i.label.en)),
    'Hemodialysis must explicitly allow high-biological-value protein'
  );
  const ckd45 = ckd.variants?.find((v) => v.id === 'stages-4-5');
  assert.ok(ckd45);
  assert.ok(
    [...ckd45.moderate, ...ckd45.avoid].some((i) => /protein|chicken|beef/i.test(i.label.en)),
    'CKD stage 4-5 must moderate/restrict excess protein compared with hemodialysis'
  );

  // Validator catches missing renal staple as error and missing non-renal staple as warning
  const incompleteHd = structuredClone(hd);
  incompleteHd.allowed = (incompleteHd.allowed ?? []).filter((i) => !inferItemStapleIds(i).includes('yogurt'));
  incompleteHd.moderate = (incompleteHd.moderate ?? []).filter((i) => !inferItemStapleIds(i).includes('yogurt'));
  incompleteHd.avoid = (incompleteHd.avoid ?? []).filter((i) => !inferItemStapleIds(i).includes('yogurt'));
  const hdMissingIssues = validateDiseaseGuides([incompleteHd]);
  assert.ok(hdMissingIssues.some((i) => i.severity === 'error' && i.code === 'MISSING_RENAL_STAPLE'));

  const incompleteT2d = structuredClone(DISEASE_GUIDES[0]);
  if (incompleteT2d.omittedStaples) {
    delete incompleteT2d.omittedStaples['canned-fish'];
  }
  const t2dMissingIssues = validateDiseaseGuides([incompleteT2d]);
  assert.ok(t2dMissingIssues.some((i) => i.severity === 'warning' && i.code === 'MISSING_STAPLE_COVERAGE'));
});

test('Phase 2 (Final Pass): Wording quality linter passes all 15 guides and catches EN/FR/AR overclaims', () => {
  const cleanIssues = validateDiseaseGuides(DISEASE_GUIDES);
  const wordingWarnings = cleanIssues.filter((i) => i.code === 'WORDING_QUALITY');
  assert.equal(
    wordingWarnings.length,
    0,
    `Unexpected wording warnings: ${JSON.stringify(wordingWarnings)}`
  );

  // Negative fixtures across EN, FR, AR
  const badWordingGuide = structuredClone(DISEASE_GUIDES[0]);
  if (badWordingGuide.allowed && badWordingGuide.allowed.length >= 3) {
    badWordingGuide.allowed[0].reason.en = 'Ideal miracle food that completely prevents heart disease.';
    badWordingGuide.allowed[1].reason.fr = 'Aliment miracle parfait qui prévient toujours le diabète.';
    badWordingGuide.allowed[2].reason.ar = 'غذاء معجزة مثالي يمنع ارتفاع السكر نهائياً.';
  }
  const flagged = validateDiseaseGuides([badWordingGuide]).filter((i) => i.code === 'WORDING_QUALITY');
  assert.ok(flagged.some((i) => i.message.includes('(en)')));
  assert.ok(flagged.some((i) => i.message.includes('(fr)')));
  assert.ok(flagged.some((i) => i.message.includes('(ar)')));
});

test('Phase 3 (Final Pass): Every guide has EN/FR/AR ramadanNote and omission triggers validator error', () => {
  for (const g of DISEASE_GUIDES) {
    assert.ok(
      (g.ramadanNote?.en && g.ramadanNote.fr && g.ramadanNote.ar) ||
        (g.ramadanNotApplicable?.en && g.ramadanNotApplicable.fr && g.ramadanNotApplicable.ar),
      `${g.id} must have complete ramadanNote or ramadanNotApplicable`
    );
  }
  const missingRamadanGuide = structuredClone(DISEASE_GUIDES[0]);
  delete missingRamadanGuide.ramadanNote;
  delete missingRamadanGuide.ramadanNotApplicable;
  const issues = validateDiseaseGuides([missingRamadanGuide]);
  assert.ok(
    issues.some((i) => i.severity === 'error' && i.code === 'MISSING_RAMADAN_NOTE'),
    'Missing ramadanNote without ramadanNotApplicable must emit an error'
  );
});

test('Phase 1 (Pass 2): Renal guides cover lentils, chickpeas, fava beans, and white beans individually', () => {
  const hd = DISEASE_GUIDES.find((g) => g.id === 'hemodialysis');
  const ckd = DISEASE_GUIDES.find((g) => g.id === 'ckd-non-dialysis');
  assert.ok(hd && ckd);
  const ckd13 = ckd.variants?.find((v) => v.id === 'stages-1-3');
  const ckd45 = ckd.variants?.find((v) => v.id === 'stages-4-5');
  assert.ok(ckd13 && ckd45);

  const requiredLegumes = ['lentils', 'chickpeas', 'fava-beans', 'white-beans'] as const;
  for (const [name, items] of [
    ['hemodialysis', [...(hd.allowed ?? []), ...(hd.moderate ?? []), ...(hd.avoid ?? [])]],
    ['ckd stages 1-3', [...ckd13.allowed, ...ckd13.moderate, ...ckd13.avoid]],
    ['ckd stages 4-5', [...ckd45.allowed, ...ckd45.moderate, ...ckd45.avoid]],
  ] as const) {
    const present = new Set(items.flatMap((i) => inferItemStapleIds(i)));
    for (const leg of requiredLegumes) {
      assert.ok(present.has(leg), `${name} must contain individual staple item for ${leg}`);
    }
    for (const item of items) {
      assert.ok(
        !/\s&\s|\sand\s/i.test(item.label.en),
        `${name} item "${item.label.en}" must not bundle multiple foods`
      );
    }
  }

  // Removing lentils from hemodialysis fails validation
  const missingLentils = structuredClone(hd);
  missingLentils.allowed = (missingLentils.allowed ?? []).filter((i) => !inferItemStapleIds(i).includes('lentils'));
  missingLentils.moderate = (missingLentils.moderate ?? []).filter((i) => !inferItemStapleIds(i).includes('lentils'));
  missingLentils.avoid = (missingLentils.avoid ?? []).filter((i) => !inferItemStapleIds(i).includes('lentils'));
  const missingLentilsIssues = validateDiseaseGuides([missingLentils]);
  assert.ok(
    missingLentilsIssues.some((i) => i.severity === 'error' && i.code === 'MISSING_RENAL_STAPLE' && i.message.includes('lentils')),
    'Removing lentils from hemodialysis must fail renal staple validation'
  );

  // Explicit omittedStaples entry with localized reason is accepted
  missingLentils.omittedStaples = {
    ...(missingLentils.omittedStaples ?? {}),
    lentils: { en: 'Omitted in test fixture.', fr: 'Omis dans le test.', ar: 'مستبعد في الاختبار.' },
  };
  const omittedAcceptedIssues = validateDiseaseGuides([missingLentils]);
  assert.ok(
    !omittedAcceptedIssues.some((i) => i.code === 'MISSING_RENAL_STAPLE' && i.message.includes('lentils')),
    'Explicit omittedStaples entry with EN/FR/AR reason should be accepted'
  );
});

test('Phase 2 (Pass 2): getMineralTrust and recipeMath estimatedNutrients classify trust honestly', () => {
  assert.deepEqual(
    getMineralTrust({ dataOrigin: 'reference_table', per100g: { potassiumMg: 120, phosphorusMg: 80 } }),
    { potassiumMg: 'reference', phosphorusMg: 'reference', overall: 'reference' }
  );
  assert.deepEqual(
    getMineralTrust({ dataOrigin: 'laboratory_measured', per100g: { potassiumMg: 120, phosphorusMg: 80 } }),
    { potassiumMg: 'reference', phosphorusMg: 'reference', overall: 'reference' }
  );
  assert.deepEqual(
    getMineralTrust({
      dataOrigin: 'reference_table',
      specificationConfirmed: false,
      per100g: { potassiumMg: 120, phosphorusMg: 80 },
    }),
    { potassiumMg: 'estimated', phosphorusMg: 'estimated', overall: 'estimated' }
  );
  assert.deepEqual(
    getMineralTrust({ dataOrigin: 'ingredient_calculated', per100g: { potassiumMg: 120, phosphorusMg: 80 } }),
    { potassiumMg: 'calculated', phosphorusMg: 'calculated', overall: 'calculated' }
  );
  assert.deepEqual(
    getMineralTrust({ dataOrigin: 'estimated', per100g: { potassiumMg: 250, phosphorusMg: null } }),
    { potassiumMg: 'estimated', phosphorusMg: 'unavailable', overall: 'estimated' }
  );
  assert.deepEqual(
    getMineralTrust({ dataOrigin: 'research_needed', per100g: { potassiumMg: 250, phosphorusMg: 90 } }),
    { potassiumMg: 'unavailable', phosphorusMg: 'unavailable', overall: 'unavailable' }
  );
  assert.equal(getMineralTrustTag('estimated', 'en'), 'Est.');
  assert.equal(getMineralTrustTag('estimated', 'fr'), 'Estim.');
  assert.equal(getMineralTrustTag('estimated', 'ar'), 'تقديري');
  assert.equal(getMineralTrustTag('calculated', 'ar'), 'محسوب');

  const estimatedFood = [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS].find(
    (f) => f.dataOrigin === 'estimated' && f.per100g.potassiumMg !== null
  );
  if (estimatedFood) {
    const res = calculateRecipeNutrition(
      [{ uid: 'est-1', foodId: estimatedFood.id, grams: 100, selectedState: estimatedFood.state }],
      { [estimatedFood.id]: estimatedFood },
      1,
      'raw'
    );
    assert.ok(res.estimatedNutrients.includes('potassiumMg'));
  }
});



test('Phase 1 (Final Pass): MISSING_PROXY_DISCLOSURE catches unconfirmed foods exposing public numbers without proxyFor', () => {
  const baseFood = structuredClone(FOOD_COMPOSITION_DB[0]);
  const badProxyFood: FoodItem = {
    ...baseFood,
    id: 'test-unconfirmed-no-proxy',
    dataOrigin: 'reference_table',
    specificationConfirmed: false,
    proxyFor: undefined,
  };
  const report = validateNutritionCatalog([], [badProxyFood]);
  assert.ok(
    report.errors.some((e) => e.code === 'MISSING_PROXY_DISCLOSURE' && e.recordId === 'test-unconfirmed-no-proxy'),
    'Unconfirmed food with public nutrient numbers and no proxyFor must emit MISSING_PROXY_DISCLOSURE error'
  );

  const validProxyFood: FoodItem = {
    ...badProxyFood,
    id: 'test-unconfirmed-with-proxy',
    proxyFor: {
      en: 'Proxy reference value pending local assay.',
      fr: 'Valeur proxy en attente d’analyse locale.',
      ar: 'قيمة تقريبية بانتظار التحليل المحلي.',
    },
  };
  const cleanReport = validateNutritionCatalog([], [validProxyFood]);
  assert.equal(
    cleanReport.errors.some((e) => e.code === 'MISSING_PROXY_DISCLOSURE'),
    false
  );
});

test('Balanced Iftar Plate sodium note computes dynamic WHO percentage and localizes EN/FR/AR', () => {
  assert.equal(getIftarSodiumNote(null, 'en'), null);
  assert.equal(getIftarSodiumNote(0, 'en'), null);
  assert.equal(getIftarSodiumNote(-50, 'en'), null);

  const highEn = getIftarSodiumNote(1727, 'en');
  assert.ok(highEn);
  assert.equal(highEn.mgRounded, 1727);
  assert.equal(highEn.percent, 86);
  assert.equal(highEn.isHigh, true);
  assert.ok(highEn.message.includes('1,727 mg'));
  assert.ok(highEn.message.includes('86%'));
  assert.ok(/drink water/i.test(highEn.message) && /suhoor/i.test(highEn.message));

  const highFr = getIftarSodiumNote(1727, 'fr');
  assert.ok(highFr);
  assert.equal(highFr.percent, 86);
  assert.ok(highFr.message.includes('1 727 mg'));
  assert.ok(highFr.message.includes('86 %'));
  assert.ok(/eau/i.test(highFr.message) && /sahour/i.test(highFr.message));

  const highAr = getIftarSodiumNote(1727, 'ar');
  assert.ok(highAr);
  assert.equal(highAr.percent, 86);
  assert.ok(highAr.message.includes('1,727 مغ'));
  assert.ok(highAr.message.includes('86%'));
  assert.ok(highAr.message.includes('الماء') && highAr.message.includes('سحور'));

  const differentTotal = getIftarSodiumNote(1200, 'en');
  assert.ok(differentTotal);
  assert.equal(differentTotal.percent, 60);
  assert.equal(differentTotal.isHigh, true);
  assert.ok(differentTotal.message.includes('60%'));

  const moderateTotal = getIftarSodiumNote(800, 'en');
  assert.ok(moderateTotal);
  assert.equal(moderateTotal.percent, 40);
  assert.equal(moderateTotal.isHigh, false);
  assert.ok(moderateTotal.message.includes('40%'));
});

import { searchCalculators } from './calculatorSearch';

test('Global search matches all 12 calculators across EN/FR/AR keywords and abbreviations', () => {
  assert.equal(searchCalculators('calculator').length, 12);
  assert.equal(searchCalculators('calculateur').length, 12);
  assert.equal(searchCalculators('حاسبة').length, 12);

  assert.ok(searchCalculators('BMI').some((c) => c.id === 'bmi'));
  assert.ok(searchCalculators('IMC').some((c) => c.id === 'bmi'));
  assert.ok(searchCalculators('مؤشر كتلة الجسم').some((c) => c.id === 'bmi'));

  assert.ok(searchCalculators('TDEE').some((c) => c.id === 'tdee'));
  assert.ok(searchCalculators('BMR').some((c) => c.id === 'bmr'));
  assert.ok(searchCalculators('protein').some((c) => c.id === 'protein'));
  assert.ok(searchCalculators('water').some((c) => c.id === 'water'));
  assert.ok(searchCalculators('ماء').some((c) => c.id === 'water'));
  assert.equal(searchCalculators('zzzz-nonexistent-calc').length, 0);
});

import { INITIAL_ARTICLES } from '../data/articlesCms';
import { estimateArticleReadTimeMin, formatArticleReadTime } from './articleReadTime';

test('Article read time computes from actual word count (~200 wpm, min 1 min) with EN/FR/AR labels', () => {
  assert.equal(estimateArticleReadTimeMin(''), 1);
  assert.equal(estimateArticleReadTimeMin('One short paragraph of text.'), 1);
  assert.equal(estimateArticleReadTimeMin(Array(200).fill('word').join(' ')), 1);
  assert.equal(estimateArticleReadTimeMin(Array(201).fill('word').join(' ')), 2);
  assert.equal(estimateArticleReadTimeMin(Array(600).fill('word').join(' ')), 3);

  for (const art of INITIAL_ARTICLES) {
    for (const lang of ['en', 'fr', 'ar'] as const) {
      const mins = estimateArticleReadTimeMin(art.body[lang]);
      assert.equal(mins, 1, `${art.id} (${lang}) body is one paragraph so expected 1 min read, got ${mins}`);
    }
  }

  assert.equal(formatArticleReadTime(1, 'en'), '1 min read');
  assert.equal(formatArticleReadTime(3, 'en'), '3 min read');
  assert.equal(formatArticleReadTime(1, 'fr'), '1 min de lecture');
  assert.equal(formatArticleReadTime(1, 'ar'), 'دقيقة واحدة للقراءة');
  assert.equal(formatArticleReadTime(2, 'ar'), 'دقيقتان للقراءة');
  assert.equal(formatArticleReadTime(4, 'ar'), '4 دقائق للقراءة');
});


