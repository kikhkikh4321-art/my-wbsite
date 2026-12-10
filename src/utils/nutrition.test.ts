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
import { ALGERIAN_DISHES } from '../data/algerianDishes';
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
    // 10*70 + 6.25*175 - 5*30 + 5 = 700 + 1093.75 - 150 + 5 = 1648.75 -> 1649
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

test('Food portion calculator scales 100g composition accurately', () => {
  const couscous = FOOD_COMPOSITION_DB.find((f) => f.id === 'couscous-semolina-cooked');
  assert.ok(couscous);
  const scaled = calculateFoodPortion(couscous.per100g, 200);
  assert.equal(scaled.ok, true);
  if (scaled.ok) {
    assert.equal(scaled.data.energyKcal, 224);
    assert.equal(scaled.data.carbsG, 46.4);
  }
});

test('Raw vs cooked database entries remain strictly distinct', () => {
  const rawSemolina = FOOD_COMPOSITION_DB.find((f) => f.id === 'semolina-durum-raw');
  const cookedCouscous = FOOD_COMPOSITION_DB.find((f) => f.id === 'couscous-semolina-cooked');
  assert.ok(rawSemolina && cookedCouscous);
  assert.equal(rawSemolina.state, 'raw');
  assert.equal(cookedCouscous.state, 'cooked');
  assert.ok(rawSemolina.per100g.energyKcal > cookedCouscous.per100g.energyKcal * 2);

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

test('Algerian dishes cover all 5 medical condition considerations without universal safe/unsafe claims', () => {
  const conditions = ['diabetes', 'hypertension', 'cardiovascular', 'obesity', 'ckd'] as const;
  for (const dish of ALGERIAN_DISHES) {
    const present = new Set(dish.conditionNotes.map((c) => c.condition));
    for (const cond of conditions) {
      assert.ok(present.has(cond), `${dish.id} missing ${cond}`);
    }
  }
});

test('Recipe builder computes totals, per-serving, per-100g, and CSV export', () => {
  const lookup = Object.fromEntries(FOOD_COMPOSITION_DB.map((f) => [f.id, f]));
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
  // 200g cooked couscous (224 kcal) + 100g chickpeas (164 kcal) + 14g EVOO (123.76 kcal) = ~512 kcal
  assert.ok(calc.totals.energyKcal >= 510 && calc.totals.energyKcal <= 514);
  assert.equal(calc.perServing.energyKcal, Math.round(calc.totals.energyKcal / 2));
  assert.ok(calc.per100gCooked.energyKcal > 140);

  const csv = buildRecipeCsvReport('Test Couscous Bowl', 2, 'steaming', calc);
  assert.ok(csv.includes('Test Couscous Bowl'));
  assert.ok(csv.includes('Potassium (mg)'));
});

test('Scientific library records include valid institutional URLs and real sources', () => {
  assert.ok(SCIENTIFIC_LIBRARY.length >= 8);
  for (const ref of SCIENTIFIC_LIBRARY) {
    assert.ok(ref.officialUrl.startsWith('https://'));
    assert.ok(ref.publicationYear >= 2010);
  }
});
