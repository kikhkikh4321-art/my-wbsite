import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import {
  AlgerianDish,
  CookingMethod,
  FoodItem,
  Language,
  NullableNutrientProfile,
  NutrientKey,
  RecipeIngredientEntry,
  SavedRecipe,
} from '../types/nutrition';
import {
  formatNutrientValue,
  getDataOriginLabel,
  getMineralTrust,
  getMineralTrustTag,
  scaleNullableNutrient,
} from '../utils/formatters';
import {
  buildRecipeCsvReport,
  calculateRecipeNutrition,
  convertIngredientWeightForStateSwitch,
  COOKING_METHOD_INFO,
  formatStateSwitchNote,
  type StateSwitchConversionResult,
} from '../utils/recipeMath';
import { loadSavedRecipes, saveSavedRecipes } from '../utils/storage';
import { MacroDistributionChart, ScientificTooltip } from './ScientificComponents';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';

interface RecipeBuilderAndCompareViewProps {
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  recipeFoods: FoodItem[];
  initialMode?: 'builder' | 'compare';
  compareIds: string[];
  onSetCompareIds: (ids: string[]) => void;
  incomingRecipeFood?: FoodItem | null;
  onClearIncomingFood: () => void;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const COMPARE_METRICS: {
  key: NutrientKey;
  label: { en: string; fr: string; ar: string };
  unit: string;
  color: string;
}[] = [
  { key: 'energyKcal', label: { en: 'Energy', fr: 'Énergie', ar: 'الطاقة' }, unit: 'kcal', color: 'var(--mz-primary)' },
  { key: 'proteinG', label: { en: 'Protein', fr: 'Protéines', ar: 'البروتين' }, unit: 'g', color: 'var(--mz-info-text)' },
  { key: 'carbsG', label: { en: 'Carbs', fr: 'Glucides', ar: 'الكربوهيدرات' }, unit: 'g', color: 'var(--mz-accent)' },
  { key: 'fiberG', label: { en: 'Fiber', fr: 'Fibres', ar: 'الألياف' }, unit: 'g', color: 'var(--mz-primary)' },
  { key: 'totalFatG', label: { en: 'Total Fat', fr: 'Lipides', ar: 'الدهون' }, unit: 'g', color: 'var(--mz-mod-text)' },
  { key: 'sodiumMg', label: { en: 'Sodium', fr: 'Sodium', ar: 'الصوديوم' }, unit: 'mg', color: 'var(--mz-purple-text)' },
  { key: 'potassiumMg', label: { en: 'Potassium', fr: 'Potassium', ar: 'البوتاسيوم' }, unit: 'mg', color: 'var(--mz-info-text)' },
];

export function RecipeBuilderAndCompareView({
  lang,
  dishes,
  foods,
  recipeFoods,
  initialMode = 'builder',
  compareIds,
  onSetCompareIds,
  incomingRecipeFood,
  onClearIncomingFood,
  onNotify,
}: RecipeBuilderAndCompareViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const [mode, setMode] = useState<'builder' | 'compare'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Recipe Builder State
  const foodLookup = useMemo(
    () => Object.fromEntries(recipeFoods.map((f) => [f.id, f])),
    [recipeFoods]
  );

  const [recipeTitle, setRecipeTitle] = useState('Home Couscous Bowl (Custom)');
  const [servingsStr, setServingsStr] = useState('2');
  const [cookingMethod, setCookingMethod] = useState<CookingMethod>('steaming');
  const [recipeNotes, setRecipeNotes] = useState(
    'Steamed durum couscous with boiled chickpeas, zucchini, and extra virgin olive oil.'
  );
  const [ingredients, setIngredients] = useState<RecipeIngredientEntry[]>([
    { uid: 'seed-1', foodId: 'couscous-semolina-cooked', grams: 320, selectedState: 'cooked' },
    { uid: 'seed-2', foodId: 'chickpeas-cooked', grams: 140, selectedState: 'cooked' },
    { uid: 'seed-3', foodId: 'zucchini-cooked', grams: 200, selectedState: 'cooked' },
    { uid: 'seed-4', foodId: 'chicken-breast-cooked', grams: 180, selectedState: 'cooked' },
    { uid: 'seed-5', foodId: 'olive-oil-evoo', grams: 14, selectedState: 'raw' },
  ]);
  const [selectedAddFoodId, setSelectedAddFoodId] = useState(recipeFoods[0]?.id ?? 'semolina-durum-raw');
  const [addGramsStr, setAddGramsStr] = useState('100');
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>(() => loadSavedRecipes());
  const [switchNotes, setSwitchNotes] = useState<Record<string, StateSwitchConversionResult>>({});
  const [switchOrigins, setSwitchOrigins] = useState<
    Record<string, { foodId: string; grams: number }>
  >({});

  useEffect(() => {
    if (incomingRecipeFood) {
      setMode('builder');
      setIngredients((prev) => [
        ...prev,
        {
          uid: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          foodId: incomingRecipeFood.id,
          grams: incomingRecipeFood.defaultServingG,
          selectedState: incomingRecipeFood.state,
        },
      ]);
      onClearIncomingFood();
    }
  }, [incomingRecipeFood, onClearIncomingFood]);

  const servingsNum = servingsStr.trim() === '' ? Number.NaN : Number(servingsStr);
  const recipeCalc = useMemo(
    () => calculateRecipeNutrition(ingredients, foodLookup, servingsNum, cookingMethod),
    [ingredients, foodLookup, servingsNum, cookingMethod]
  );

  const handleAddIngredient = () => {
    const grams = Number(addGramsStr);
    if (!Number.isFinite(grams) || grams <= 0 || grams > 10000) {
      setBuilderError(
        lang === 'ar'
          ? 'أدخل وزناً صحيحاً للمكوّن بالغرام (1 إلى 10000).'
          : lang === 'fr'
          ? 'Saisissez une quantité valide en grammes (1 à 10000).'
          : 'Enter a valid ingredient weight between 1 and 10,000 g.'
      );
      return;
    }
    const food = foodLookup[selectedAddFoodId];
    if (!food) return;
    setBuilderError(null);
    setIngredients((prev) => [
      ...prev,
      {
        uid: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        foodId: food.id,
        grams,
        selectedState: food.state,
      },
    ]);
    onNotify?.('success', `${pickText(food.name, lang)} (${grams} g)`);
  };

  const handleToggleIngredientState = (uid: string) => {
    const entry = ingredients.find((item) => item.uid === uid);
    if (!entry) return;
    const currentFood = foodLookup[entry.foodId];
    if (!currentFood?.rawCookedPairId) return;
    const pair = foodLookup[currentFood.rawCookedPairId];
    if (!pair) return;

    const existingOrigin = switchOrigins[uid];
    const isRestoringOrigin = Boolean(existingOrigin && existingOrigin.foodId === pair.id);
    const conversion = convertIngredientWeightForStateSwitch(
      entry.grams,
      currentFood,
      pair,
      isRestoringOrigin ? existingOrigin : undefined
    );

    setIngredients((prev) =>
      prev.map((item) =>
        item.uid === uid
          ? {
              ...item,
              foodId: pair.id,
              selectedState: pair.state,
              grams: conversion.grams,
            }
          : item
      )
    );
    setSwitchOrigins((prev) => {
      const next = { ...prev };
      if (!conversion.converted || isRestoringOrigin) {
        delete next[uid];
      } else {
        next[uid] = { foodId: currentFood.id, grams: entry.grams };
      }
      return next;
    });
    setSwitchNotes((prev) => ({ ...prev, [uid]: conversion }));
    onNotify?.(conversion.converted ? 'info' : 'error', formatStateSwitchNote(conversion, lang));
  };

  const handleSaveRecipe = () => {
    if (!recipeTitle.trim() || !recipeCalc.valid) {
      const msg =
        lang === 'ar'
          ? 'تأكد من وجود اسم للوصفة ومكوّن واحد صالح على الأقل وعدد حصص صحيح.'
          : 'Provide a recipe title, at least one valid ingredient, and valid servings.';
      setBuilderError(msg);
      onNotify?.('error', msg);
      return;
    }
    setBuilderError(null);
    const record: SavedRecipe = {
      id: `rec-${Date.now()}`,
      title: recipeTitle.trim(),
      servings: servingsNum,
      cookingMethod,
      notes: recipeNotes.trim(),
      ingredients,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const next = [record, ...savedRecipes];
    setSavedRecipes(next);
    saveSavedRecipes(next);
    setSaveFeedback(t.localPersistenceNote);
    onNotify?.('success', `${recipeTitle.trim()} — ${t.localPersistenceNote}`);
    setTimeout(() => setSaveFeedback(null), 3500);
  };

  const handleLoadRecipe = (rec: SavedRecipe) => {
    setRecipeTitle(rec.title);
    setServingsStr(String(rec.servings));
    setCookingMethod(rec.cookingMethod);
    setRecipeNotes(rec.notes);
    setIngredients(rec.ingredients);
    setSwitchNotes({});
    setSwitchOrigins({});
    onNotify?.('info', rec.title);
  };

  const handleDeleteRecipe = (id: string) => {
    const next = savedRecipes.filter((r) => r.id !== id);
    setSavedRecipes(next);
    saveSavedRecipes(next);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('success', filename);
  };

  // Comparison Lab State
  const [compareBasis, setCompareBasis] = useState<'per100g' | 'perServing'>('per100g');
  const [chartMetric, setChartMetric] = useState<NutrientKey>('energyKcal');
  const [addCompareCandidate, setAddCompareCandidate] = useState('dish:couscous-kabyle');
  const [duplicateCompareKey, setDuplicateCompareKey] = useState<string | null>(null);
  const alreadyInCompareMsg = tr(
    'Already in compare tray',
    'Déjà dans le comparateur',
    'موجود بالفعل في سلة المقارنة'
  );

  const allComparableCatalog = useMemo(() => {
    const dishEntries = dishes.map((d) => ({
      compareKey: `dish:${d.id}`,
      name: pickText(d.name, lang),
      sub: `${pickText(d.region, lang)} · ${d.preparationState === 'raw' ? t.rawState : t.cookedState} · ${getDataOriginLabel(d.dataOrigin, lang)}`,
      servingG: d.servingSizeG,
      per100g: d.per100g,
      dataOrigin: d.dataOrigin,
      specificationConfirmed: undefined as boolean | undefined,
      proxyFor: undefined as string | undefined,
    }));
    const foodEntries = foods.map((f) => ({
      compareKey: `food:${f.id}`,
      name: pickText(f.name, lang),
      sub: `${f.state === 'raw' ? t.rawState : t.cookedState} · ${f.defaultServingG} g · ${getDataOriginLabel(f.dataOrigin, lang)}`,
      servingG: f.defaultServingG,
      per100g: f.per100g,
      dataOrigin: f.dataOrigin,
      specificationConfirmed: f.specificationConfirmed,
      proxyFor:
        f.specificationConfirmed === false && f.dataOrigin !== 'research_needed' && f.proxyFor
          ? pickText(f.proxyFor, lang)
          : undefined,
    }));
    return [...dishEntries, ...foodEntries];
  }, [dishes, foods, lang, t.cookedState, t.rawState]);

  const activeComparedItems = useMemo(
    () =>
      Array.from(new Set(compareIds))
        .map((id) => allComparableCatalog.find((c) => c.compareKey === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [compareIds, allComparableCatalog]
  );

  const getCompareValue = (
    profile: NullableNutrientProfile,
    servingG: number,
    key: NutrientKey,
    decimals = 1
  ): number | null => {
    return scaleNullableNutrient(profile[key], servingG, compareBasis, decimals);
  };

  const maxChartVal = useMemo(() => {
    const vals = activeComparedItems
      .map((it) => getCompareValue(it.per100g, it.servingG, chartMetric, 1))
      .filter((v): v is number => v !== null);
    return Math.max(1, ...vals);
  }, [activeComparedItems, chartMetric, compareBasis]);

  return (
    <div className="space-y-8">
      {/* Header + Sub-mode Switcher */}
      <div className="no-print flex flex-col gap-4 border-b border-[var(--mz-border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--mz-ink-strong)]">
            {mode === 'builder'
              ? lang === 'ar'
                ? 'مُنشئ الوصفات التفاعلي'
                : lang === 'fr'
                ? 'Créateur de Recettes & Analyse Nutritionnelle'
                : 'Interactive Recipe Builder'
              : lang === 'ar'
              ? 'مختبر مقارنة الأغذية والأطباق'
              : lang === 'fr'
              ? 'Comparateur de Plats, Variantes & Cru/Cuit'
              : 'Food & Dish Comparison Lab'}
          </h1>
          <p className="mt-1 text-sm text-[var(--mz-muted)]">
            {mode === 'builder'
              ? lang === 'ar'
                ? 'ركّب وصفتك باختيار المكونات وحالة النيء/المطبوخ وطريقة الطهي واحصل على القيم لكل حصة ولكل 100 غ.'
                : 'Combine ingredients, select raw or cooked state and cooking method, adjust servings, and export printable reports.'
              : lang === 'ar'
              ? 'قارن الأطباق الجزائرية، التنويعات الجهوية، والأغذية النيئة مقابل المطبوخة بالرسوم البيانية والجداول.'
              : 'Compare Algerian dishes, regional variations, raw vs. cooked pairs, and ingredients per 100 g or per serving.'}
          </p>
        </div>

        <div className="inline-flex self-start rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] p-0.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'builder'}
            onClick={() => setMode('builder')}
            className={`rounded px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              mode === 'builder' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {lang === 'ar' ? 'مُنشئ الوصفات' : lang === 'fr' ? 'Créateur de Recettes' : 'Recipe Builder'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'compare'}
            onClick={() => setMode('compare')}
            className={`rounded px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              mode === 'compare' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
            }`}
          >
            {lang === 'ar' ? `المقارنة (${activeComparedItems.length})` : lang === 'fr' ? `Comparer (${activeComparedItems.length})` : `Compare (${activeComparedItems.length})`}
          </button>
        </div>
      </div>

      {/* MODE 1: INTERACTIVE RECIPE BUILDER */}
      {mode === 'builder' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Form & Ingredients */}
          <div className="no-print space-y-6 lg:col-span-7">
            <section className="mz-card p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="recipe-title" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {lang === 'ar' ? 'اسم الوصفة' : lang === 'fr' ? 'Nom de la recette' : 'Recipe Title'}
                  </label>
                  <input
                    id="recipe-title"
                    type="text"
                    value={recipeTitle}
                    onChange={(e) => setRecipeTitle(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)]"
                  />
                </div>
                <div>
                  <label htmlFor="recipe-servings" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {lang === 'ar' ? 'عدد الحصص' : lang === 'fr' ? 'Portions' : 'Servings'}
                  </label>
                  <input
                    id="recipe-servings"
                    type="number"
                    min="1"
                    max="50"
                    value={servingsStr}
                    onChange={(e) => setServingsStr(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="recipe-method" className="block text-xs font-semibold text-[var(--mz-muted)]">
                    {lang === 'ar' ? 'طريقة الطهي' : lang === 'fr' ? 'Méthode de cuisson' : 'Cooking Method'}
                  </label>
                  <select
                    id="recipe-method"
                    value={cookingMethod}
                    onChange={(e) => setCookingMethod(e.target.value as CookingMethod)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  >
                    {(Object.keys(COOKING_METHOD_INFO) as CookingMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {pickText(COOKING_METHOD_INFO[m].label, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                    {pickText(COOKING_METHOD_INFO[cookingMethod].fatNote, lang)}
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="recipe-notes" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Preparation Notes', 'Notes de préparation', 'ملاحظات التحضير')}
                </label>
                <input
                  id="recipe-notes"
                  type="text"
                  value={recipeNotes}
                  onChange={(e) => setRecipeNotes(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                />
              </div>
            </section>

            {/* Add Ingredient Row */}
            <section className="mz-card p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[var(--mz-ink-strong)]">
                {lang === 'ar' ? 'إضافة مكوّن من قاعدة الأغذية' : lang === 'fr' ? 'Ajouter un ingrédient' : 'Add Ingredient from Database'}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label htmlFor="add-food-select" className="sr-only">Select ingredient</label>
                  <select
                    id="add-food-select"
                    value={selectedAddFoodId}
                    onChange={(e) => setSelectedAddFoodId(e.target.value)}
                    className="w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  >
                    {recipeFoods.map((f) => (
                      <option key={f.id} value={f.id}>
                        [{f.linkedDishId ? tr('Encyclopedia', 'Encyclopédie', 'موسوعة') : f.state === 'raw' ? t.rawState : t.cookedState}] {pickText(f.name, lang)}{f.dataOrigin === 'research_needed' ? ` (${t.researchInProgress})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="add-grams-input" className="sr-only">Grams</label>
                  <input
                    id="add-grams-input"
                    type="number"
                    min="1"
                    value={addGramsStr}
                    onChange={(e) => setAddGramsStr(e.target.value)}
                    placeholder="100 g"
                    className="w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddIngredient}
                    className="w-full rounded-md bg-[var(--mz-btn-primary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] active:scale-[0.99]"
                  >
                    {lang === 'ar' ? 'إضافة' : lang === 'fr' ? 'Ajouter' : 'Add'}
                  </button>
                </div>
              </div>

              {builderError && (
                <div role="alert" className="rounded-md border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]">
                  {builderError}
                </div>
              )}

              {recipeCalc.excludedResearchItems.length > 0 && (
                <div
                  role="alert"
                  className="rounded-md border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
                >
                  <p>{t.researchExcludedWarning}</p>
                  <p className="mt-1 font-normal">
                    {recipeCalc.excludedResearchItems.map((it) => pickText(it.name, lang)).join(' · ')}
                  </p>
                </div>
              )}

              {/* Current Ingredient List */}
              <div className="divide-y divide-[var(--mz-border)] border-t border-[var(--mz-border)]">
                {ingredients.map((entry) => {
                  const food = foodLookup[entry.foodId];
                  if (!food) return null;
                  const hasPair = Boolean(
                    food.rawCookedPairId && foodLookup[food.rawCookedPairId]
                  );
                  const switchNote = switchNotes[entry.uid];
                  return (
                    <div key={entry.uid} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-[180px] flex-1">
                          <p className="text-sm font-semibold text-[var(--mz-ink-strong)]">
                            {pickText(food.name, lang)}{' '}
                            {food.dataOrigin === 'research_needed' && (
                              <span className="ms-1.5 rounded bg-[var(--mz-high-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-high-text)]">
                                {t.researchInProgress}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[var(--mz-subtle)]">
                            {food.state === 'raw' ? t.rawState : t.cookedState} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatNutrientValue(food.per100g.energyKcal, 0, lang, 'kcal/100g')}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {hasPair && (
                            <button
                              type="button"
                              onClick={() => handleToggleIngredientState(entry.uid)}
                              className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)]"
                            >
                              {food.state === 'raw'
                                ? tr('Switch → Cooked', 'Passer → Cuit', 'تحويل → مطبوخ')
                                : tr('Switch → Raw', 'Passer → Cru', 'تحويل → نيء')}
                            </button>
                          )}
                          <input
                            type="number"
                            min="1"
                            aria-label={`Quantity in grams for ${pickText(food.name, lang)}`}
                            value={entry.grams}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value);
                              setIngredients((prev) =>
                                prev.map((p) => (p.uid === entry.uid ? { ...p, grams: Number.isFinite(nextVal) ? nextVal : 0 } : p))
                              );
                              setSwitchNotes((prev) => {
                                if (!(entry.uid in prev)) return prev;
                                const next = { ...prev };
                                delete next[entry.uid];
                                return next;
                              });
                              setSwitchOrigins((prev) => {
                                if (!(entry.uid in prev)) return prev;
                                const next = { ...prev };
                                delete next[entry.uid];
                                return next;
                              });
                            }}
                            className="w-20 rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2 py-1 text-right font-mono text-xs tabular-nums"
                          />
                          <span className="text-xs text-[var(--mz-subtle)]">g</span>
                          <button
                            type="button"
                            onClick={() => {
                              setIngredients((prev) => prev.filter((p) => p.uid !== entry.uid));
                              setSwitchNotes((prev) => {
                                if (!(entry.uid in prev)) return prev;
                                const next = { ...prev };
                                delete next[entry.uid];
                                return next;
                              });
                              setSwitchOrigins((prev) => {
                                if (!(entry.uid in prev)) return prev;
                                const next = { ...prev };
                                delete next[entry.uid];
                                return next;
                              });
                            }}
                            aria-label={`Remove ${pickText(food.name, lang)}`}
                            className="rounded border border-[var(--mz-high-border)] px-2 py-1 text-xs font-medium text-[var(--mz-high-text)] hover:bg-[var(--mz-high-bg)]"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                      {switchNote && (
                        <div
                          role={switchNote.converted ? 'status' : 'alert'}
                          className={`mt-2 flex items-start gap-1.5 rounded-md border px-2.5 py-1.5 text-xs ${
                            switchNote.converted
                              ? 'border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-muted)]'
                              : 'border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] font-medium text-[var(--mz-mod-text)]'
                          }`}
                        >
                          {!switchNote.converted && (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{formatStateSwitchNote(switchNote, lang)}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Saved Local Recipes */}
            <section className="mz-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--mz-ink-strong)]">
                  {lang === 'ar' ? 'الوصفات المحفوظة محلياً' : lang === 'fr' ? 'Recettes enregistrées (Local)' : 'Saved Recipes (Local Storage)'}
                </h2>
                <button
                  type="button"
                  onClick={handleSaveRecipe}
                  className="rounded-md bg-[var(--mz-btn-dark)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
                >
                  {t.saveLocally}
                </button>
              </div>
              {saveFeedback && <p className="text-xs font-medium text-[var(--mz-primary)]">{saveFeedback}</p>}
              {savedRecipes.length === 0 ? (
                <p className="text-xs text-[var(--mz-subtle)]">
                  {tr(
                    'No locally saved recipes yet. Save your current build to reload it later.',
                    'Aucune recette enregistrée localement. Enregistrez votre préparation pour la recharger.',
                    'لا توجد وصفات محفوظة بعد. احفظ وصفتك الحالية للعودة إليها لاحقاً.'
                  )}
                </p>
              ) : (
                <div className="space-y-2">
                  {savedRecipes.map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between gap-3 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2">
                      <div>
                        <p className="text-sm font-semibold text-[var(--mz-ink-strong)]">{rec.title}</p>
                        <p className="text-xs text-[var(--mz-subtle)] font-mono tabular-nums">
                          {rec.servings} {tr('servings', 'portions', 'حصص')} · {rec.ingredients.length} {tr('ingredients', 'ingrédients', 'مكونات')} · {rec.updatedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleLoadRecipe(rec)}
                          className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
                        >
                          {tr('Load', 'Charger', 'تحميل')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecipe(rec.id)}
                          aria-label={`Delete saved recipe ${rec.title}`}
                          className="rounded border border-[var(--mz-high-border)] bg-[var(--mz-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--mz-high-text)]"
                        >
                          {tr('Delete', 'Supprimer', 'حذف')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Live Nutrition Report & Export */}
          <div className="space-y-4 lg:col-span-5">
            <section className="mz-card p-6 space-y-5">
              <div className="border-b border-[var(--mz-border)] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--mz-primary)]">
                    {pickText(COOKING_METHOD_INFO[cookingMethod].label, lang)} · {servingsNum || 0} {tr('servings', 'portions', 'حصص')}
                  </p>
                  <ScientificTooltip
                    term={tr('Cooking Yield Adjustment', 'Facteur de rendement', 'معامل تغير الوزن')}
                    explanation={tr(
                      'Final cooked weight reflects moisture gain or loss based on the selected culinary method.',
                      'Le poids final reflète l’absorption ou perte d’eau selon la cuisson.',
                      'يعكس الوزن النهائي تغير الرطوبة أثناء الطهي حسب الطريقة المختارة.'
                    )}
                  />
                </div>
                <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">{recipeTitle}</h2>
                {recipeCalc.valid && (
                  <p className="mt-1 font-mono text-xs text-[var(--mz-muted)] tabular-nums">
                    {tr('Input:', 'Entrée :', 'المكونات:')} {recipeCalc.totalRawWeightG} g → {tr('Estimated Final:', 'Poids final estimé :', 'الوزن النهائي المقدر:')} {recipeCalc.estimatedCookedWeightG} g
                  </p>
                )}
              </div>

              {!recipeCalc.valid ? (
                <p className="text-sm text-[var(--mz-high-text)]">
                  {tr(
                    'Add at least one valid ingredient and a valid serving count (>= 1).',
                    'Ajoutez au moins un ingrédient valide et un nombre de portions (>= 1).',
                    'أضف مكوّناً واحداً على الأقل وعدداً صحيحاً للحصص.'
                  )}
                </p>
              ) : (
                <div className="space-y-4">
                  <MacroDistributionChart profile={recipeCalc.perServing} basis="perServing" lang={lang} />

                  <div className="overflow-x-auto">
                    {recipeCalc.incompleteNutrients.length > 0 && (
                      <div className="mb-3 rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-3 text-xs text-[var(--mz-mod-text)]">
                        {tr(
                          `Note: One or more ingredients lack documented values for: ${recipeCalc.incompleteNutrients.join(', ')}. Totals below reflect available verified fields only (completely unavailable fields display "${t.unavailable}").`,
                          `Note : certains ingrédients manquent de données pour : ${recipeCalc.incompleteNutrients.join(', ')}.`,
                          `تنبيه: بعض المكونات تفتقر لقيم موثقة لـ: ${recipeCalc.incompleteNutrients.join('، ')}.`
                        )}
                      </div>
                    )}
                    {(recipeCalc.estimatedNutrients.includes('potassiumMg') ||
                      recipeCalc.estimatedNutrients.includes('phosphorusMg') ||
                      recipeCalc.estimatedNutrients.length > 0) && (
                      <div
                        role="status"
                        className="mb-3 rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-3 text-xs text-[var(--mz-mod-text)]"
                      >
                        {recipeCalc.estimatedNutrients.includes('potassiumMg') ||
                        recipeCalc.estimatedNutrients.includes('phosphorusMg')
                          ? tr(
                              'Estimated mineral notice: One or more ingredients use estimated or calculated potassium/phosphorus values rather than laboratory-verified reference tables. Verify carefully if managing kidney disease.',
                              'Avis sur les minéraux estimés : un ou plusieurs ingrédients utilisent des valeurs estimées ou calculées de potassium/phosphore. À vérifier avec un professionnel en cas de maladie rénale.',
                              'تنبيه تقديري للمعادن: يحتوي واحد أو أكثر من المكونات على قيم بوتاسيوم أو فوسفور تقديرية أو محسوبة وليست من جدول مرجعي مخبري. يرجى التحقق عند المتابعة الكلوية.'
                            )
                          : tr(
                              'Notice: One or more ingredients use estimated or calculated nutrient values rather than reference tables.',
                              'Note : un ou plusieurs ingrédients utilisent des valeurs nutritionnelles estimées ou calculées.',
                              'ملاحظة: يعتمد واحد أو أكثر من المكونات على قيم غذائية تقديرية أو محسوبة.'
                            )}
                      </div>
                    )}
                    <table className="mz-table w-full text-start text-xs sm:text-sm">
                      <thead className="border-b border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-xs font-semibold text-[var(--mz-muted)]">
                        <tr>
                          <th className="px-2.5 py-2">{tr('Nutrient', 'Nutriment', 'العنصر الغذائي')}</th>
                          <th className="px-2.5 py-2 text-right font-mono">{t.perServing}</th>
                          <th className="px-2.5 py-2 text-right font-mono">{t.per100g}</th>
                          <th className="px-2.5 py-2 text-right font-mono">{tr('Total', 'Total', 'المجموع')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--mz-border)] font-mono tabular-nums text-xs">
                        {([
                          [tr('Energy (kcal)', 'Énergie (kcal)', 'الطاقة (kcal)'), 'energyKcal', 0],
                          [tr('Protein (g)', 'Protéines (g)', 'البروتين (g)'), 'proteinG', 1],
                          [tr('Carbs (g)', 'Glucides (g)', 'الكربوهيدرات (g)'), 'carbsG', 1],
                          [tr('Fiber (g)', 'Fibres (g)', 'الألياف (g)'), 'fiberG', 1],
                          [tr('Sugar (g)', 'Sucres (g)', 'السكريات (g)'), 'sugarG', 1],
                          [tr('Total Fat (g)', 'Lipides (g)', 'الدهون (g)'), 'totalFatG', 1],
                          [tr('Sat. Fat (g)', 'Saturés (g)', 'الدهون المشبعة (g)'), 'saturatedFatG', 1],
                          [tr('Sodium (mg)', 'Sodium (mg)', 'الصوديوم (mg)'), 'sodiumMg', 0],
                          [tr('Potassium (mg)', 'Potassium (mg)', 'البوتاسيوم (mg)'), 'potassiumMg', 0],
                          [tr('Phosphorus (mg)', 'Phosphore (mg)', 'الفوسفور (mg)'), 'phosphorusMg', 0],
                          [tr('Calcium (mg)', 'Calcium (mg)', 'الكالسيوم (mg)'), 'calciumMg', 0],
                          [tr('Iron (mg)', 'Fer (mg)', 'الحديد (mg)'), 'ironMg', 2],
                          [tr('Vitamin C (mg)', 'Vitamine C (mg)', 'فيتامين ج (mg)'), 'vitaminCMg', 1],
                        ] as const).map(([label, key, dec]) => {
                          const k = key as NutrientKey;
                          const d = dec as number;
                          const isEstMineral =
                            (k === 'potassiumMg' || k === 'phosphorusMg') &&
                            recipeCalc.estimatedNutrients.includes(k);
                          return (
                            <tr key={k} className="hover:bg-[var(--mz-surface-hover)]">
                              <td className="px-2.5 py-2 font-sans font-medium text-[var(--mz-ink-strong)]">
                                <span>{label}</span>
                                {isEstMineral && (
                                  <span className="ms-1.5 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2">
                                    {getMineralTrustTag('estimated', lang)}
                                  </span>
                                )}
                              </td>
                              <td className="px-2.5 py-2 text-right font-semibold text-[var(--mz-primary)]">
                                {formatNutrientValue(recipeCalc.perServing[k], d, lang)}
                              </td>
                              <td className="px-2.5 py-2 text-right">
                                {formatNutrientValue(recipeCalc.per100gCooked[k], d, lang)}
                              </td>
                              <td className="px-2.5 py-2 text-right text-[var(--mz-subtle)]">
                                {formatNutrientValue(recipeCalc.totals[k], d, lang)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="no-print flex flex-wrap gap-2 border-t border-[var(--mz-border)] pt-4">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-md bg-[var(--mz-btn-dark)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
                >
                  {t.printReport}
                </button>
                <button
                  type="button"
                  disabled={!recipeCalc.valid}
                  onClick={() =>
                    downloadFile(
                      buildRecipeCsvReport(recipeTitle, servingsNum, cookingMethod, recipeCalc),
                      `${recipeTitle.toLowerCase().replace(/\s+/g, '-')}-nutrition.csv`,
                      'text/csv'
                    )
                  }
                  className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)] disabled:opacity-50"
                >
                  {t.exportCsv}
                </button>
                <button
                  type="button"
                  disabled={!recipeCalc.valid}
                  onClick={() =>
                    downloadFile(
                      JSON.stringify({ recipeTitle, servings: servingsNum, cookingMethod, recipeCalc }, null, 2),
                      `${recipeTitle.toLowerCase().replace(/\s+/g, '-')}-nutrition.json`,
                      'application/json'
                    )
                  }
                  className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)] disabled:opacity-50"
                >
                  {t.exportJson}
                </button>
              </div>
              <MedicalDisclaimerBanner lang={lang} compact />
            </section>
          </div>
        </div>
      )}

      {/* MODE 2: FOOD & DISH COMPARISON LAB */}
      {mode === 'compare' && (
        <div className="space-y-6">
          {/* Presets & Add Selector */}
          <section className="mz-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Presets:', 'Modèles :', 'مقارنات سريعة:')}
                </span>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['dish:couscous-algerois', 'dish:couscous-kabyle'])}
                  className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)]"
                >
                  {tr('Couscous Algérois vs Kabyle', 'Couscous Algérois vs Kabyle', 'كسكس عاصمي مقابل قبائلي')}
                </button>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['dish:chorba-frik', 'dish:harira-oranaise'])}
                  className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)]"
                >
                  {tr('Chorba Frik vs Harira Oranaise', 'Chorba Frik vs Harira Oranaise', 'شربة فريك مقابل حريرة وهرانية')}
                </button>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['food:semolina-durum-raw', 'food:couscous-semolina-cooked'])}
                  className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)]"
                >
                  {tr('Raw Semolina vs Cooked Couscous', 'Semoule crue vs Couscous cuit', 'سميد نيء مقابل كسكس مطبوخ')}
                </button>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['food:chickpeas-raw', 'food:chickpeas-cooked'])}
                  className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)]"
                >
                  {tr('Raw vs Boiled Chickpeas', 'Pois chiches crus vs cuits', 'حمص نيء مقابل حمص مسلوق')}
                </button>
              </div>

              <div className="inline-flex rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5" role="group">
                <button
                  type="button"
                  onClick={() => setCompareBasis('per100g')}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    compareBasis === 'per100g' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)]'
                  }`}
                >
                  {t.per100g}
                </button>
                <button
                  type="button"
                  onClick={() => setCompareBasis('perServing')}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    compareBasis === 'perServing' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)]'
                  }`}
                >
                  {t.perServing}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--mz-border)] pt-4">
              <label htmlFor="compare-add-select" className="text-xs font-semibold text-[var(--mz-muted)]">
                {lang === 'ar'
                  ? 'أضف للمقارنة (حتى 4 عناصر):'
                  : lang === 'fr'
                  ? 'Ajouter à la comparaison (max 4) :'
                  : 'Add item to compare (up to 4):'}
              </label>
              <select
                id="compare-add-select"
                value={addCompareCandidate}
                onChange={(e) => {
                  setAddCompareCandidate(e.target.value);
                  setDuplicateCompareKey(null);
                }}
                className="min-w-[240px] max-w-xl flex-1 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-sm"
              >
                {allComparableCatalog.map((item) => (
                  <option key={item.compareKey} value={item.compareKey}>
                    {item.name} ({item.sub})
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="compare-add-button"
                onClick={() => {
                  if (compareIds.includes(addCompareCandidate)) {
                    setDuplicateCompareKey(addCompareCandidate);
                    onNotify?.('info', alreadyInCompareMsg);
                    return;
                  }
                  setDuplicateCompareKey(null);
                  const uniqueExisting = Array.from(new Set(compareIds));
                  if (uniqueExisting.length >= 4) {
                    onSetCompareIds([...uniqueExisting.slice(1), addCompareCandidate]);
                  } else {
                    onSetCompareIds([...uniqueExisting, addCompareCandidate]);
                  }
                }}
                className="rounded-md bg-[var(--mz-btn-primary)] px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[var(--mz-btn-primary-hover)]"
              >
                {t.addToCompare}
              </button>
            </div>
            {duplicateCompareKey && compareIds.includes(duplicateCompareKey) && (
              <p
                role="status"
                data-testid="compare-duplicate-notice"
                className="rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-3 py-2 text-xs font-medium text-[var(--mz-mod-text)]"
              >
                {alreadyInCompareMsg}
              </p>
            )}
          </section>

          {activeComparedItems.length === 0 ? (
            <div className="mz-card p-8 text-center text-sm text-[var(--mz-muted)]">
              {lang === 'ar'
                ? 'اختر مقارنة سريعة أعلاه أو أضف عنصرين أو أكثر من الجدول للمقارنة.'
                : lang === 'fr'
                ? 'Sélectionnez un modèle ci-dessus ou ajoutez au moins 2 aliments.'
                : 'Select a preset above or add 2+ dishes/foods from the catalog to compare them side by side.'}
            </div>
          ) : (
            <>
              {/* SVG Chart Comparison */}
              <section className="mz-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-semibold text-[var(--mz-ink-strong)]">
                    {lang === 'ar' ? 'مقارنة بيانية' : lang === 'fr' ? 'Comparaison Graphique' : 'Visual Nutrient Comparison'}
                  </h2>
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={
                      lang === 'ar'
                        ? 'اختيار مؤشر الرسم البياني'
                        : lang === 'fr'
                        ? 'Sélecteur d’indicateur du graphique'
                        : 'Chart metric selector'
                    }
                  >
                    {COMPARE_METRICS.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setChartMetric(m.key)}
                        className={`rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          chartMetric === m.key
                            ? 'bg-[var(--mz-btn-primary)] text-white'
                            : 'border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-muted)] hover:border-[var(--mz-primary)]'
                        }`}
                      >
                        {pickText(m.label, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  {activeComparedItems.map((item) => {
                    const val = getCompareValue(item.per100g, item.servingG, chartMetric, 1);
                    const pct = val === null ? 0 : Math.max(2, Math.round((val / maxChartVal) * 100));
                    const metricMeta = COMPARE_METRICS.find((m) => m.key === chartMetric)!;
                    return (
                      <div key={item.compareKey} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[var(--mz-ink-strong)]">
                            {item.name} <span className="font-normal text-[var(--mz-subtle)]">({item.sub})</span>
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                              {item.dataOrigin === 'research_needed'
                                ? `${t.unavailable} (${t.researchInProgress})`
                                : formatNutrientValue(val, 1, lang, metricMeta.unit)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSetCompareIds(compareIds.filter((x) => x !== item.compareKey))}
                              aria-label={`Remove ${item.name} from comparison`}
                              className="text-[var(--mz-high-text)] hover:underline"
                            >
                              {t.removeFromCompare}
                            </button>
                          </div>
                        </div>
                        <svg width="100%" height="14" className="overflow-visible" aria-hidden="true">
                          <rect x="0" y="2" width="100%" height="10" rx="5" fill="var(--mz-surface-hover)" />
                          {val !== null && (
                            <rect x="0" y="2" width={`${pct}%`} height="10" rx="5" fill={metricMeta.color} />
                          )}
                        </svg>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between border-t border-[var(--mz-border)] pt-2 font-mono text-[11px] tabular-nums text-[var(--mz-subtle)]">
                    <span>0 {COMPARE_METRICS.find((m) => m.key === chartMetric)?.unit}</span>
                    <span>
                      {tr('Max:', 'Max :', 'الحد الأقصى:')} {Number(maxChartVal.toFixed(1))} {COMPARE_METRICS.find((m) => m.key === chartMetric)?.unit}
                    </span>
                  </div>
                </div>
              </section>

              {/* Side-by-Side Tabular Matrix */}
              <section className="mz-card">
                <div className="w-full overflow-x-auto">
                  <table className="mz-table w-full text-start text-sm">
                    <thead className="border-b border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-xs font-semibold text-[var(--mz-muted)]">
                      <tr>
                        <th className="sticky left-0 z-20 min-w-[132px] border-r border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-3 text-left max-[480px]:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)]">
                          {compareBasis === 'per100g' ? `${t.per100g}` : `${t.perServing}`}
                        </th>
                        {activeComparedItems.map((it) => (
                          <th key={it.compareKey} className="min-w-[140px] px-4 py-3 text-right align-top">
                            <div className="font-semibold text-[var(--mz-ink-strong)]">{it.name}</div>
                            <div className="font-normal text-[var(--mz-subtle)]">{it.sub}</div>
                            {it.proxyFor && (
                              <div
                                className="mt-0.5 inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-[var(--mz-mod-text)]"
                                title={it.proxyFor}
                              >
                                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{tr('Proxy value', 'Valeur proxy', 'قيمة تقريبية')}</span>
                              </div>
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--mz-border)] font-mono tabular-nums text-xs sm:text-sm">
                      {([
                        [tr('Energy (kcal)', 'Énergie (kcal)', 'الطاقة (kcal)'), 'energyKcal', 0],
                        [tr('Protein (g)', 'Protéines (g)', 'البروتين (g)'), 'proteinG', 1],
                        [tr('Carbohydrates (g)', 'Glucides (g)', 'الكربوهيدرات (g)'), 'carbsG', 1],
                        [tr('Fiber (g)', 'Fibres (g)', 'الألياف (g)'), 'fiberG', 1],
                        [tr('Sugar (g)', 'Sucres (g)', 'السكريات (g)'), 'sugarG', 1],
                        [tr('Total Fat (g)', 'Lipides (g)', 'الدهون (g)'), 'totalFatG', 1],
                        [tr('Saturated Fat (g)', 'Graisses saturées (g)', 'الدهون المشبعة (g)'), 'saturatedFatG', 1],
                        [tr('Sodium (mg)', 'Sodium (mg)', 'الصوديوم (mg)'), 'sodiumMg', 0],
                        [tr('Potassium (mg)', 'Potassium (mg)', 'البوتاسيوم (mg)'), 'potassiumMg', 0],
                        [tr('Phosphorus (mg)', 'Phosphore (mg)', 'الفوسفور (mg)'), 'phosphorusMg', 0],
                        [tr('Calcium (mg)', 'Calcium (mg)', 'الكالسيوم (mg)'), 'calciumMg', 0],
                        [tr('Iron (mg)', 'Fer (mg)', 'الحديد (mg)'), 'ironMg', 2],
                      ] as const).map(([label, key, dec]) => {
                        const k = key as NutrientKey;
                        const d = dec as number;
                        return (
                          <tr key={k} className="group hover:bg-[var(--mz-surface-hover)]">
                            <td className="sticky left-0 z-10 min-w-[132px] border-r border-[var(--mz-border)] bg-[var(--mz-surface)] px-4 py-2.5 font-sans font-medium text-[var(--mz-ink-strong)] group-hover:bg-[var(--mz-surface-hover)] max-[480px]:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)]">
                              {label}
                            </td>
                            {activeComparedItems.map((it) => {
                              const val = getCompareValue(it.per100g, it.servingG, k, d);
                              const trust =
                                k === 'potassiumMg' || k === 'phosphorusMg'
                                  ? getMineralTrust(it)[k]
                                  : null;
                              const showTrust = trust === 'estimated' || trust === 'calculated';
                              return (
                                <td key={it.compareKey} className="min-w-[140px] whitespace-nowrap px-4 py-2.5 text-right">
                                  <span>{formatNutrientValue(val, d, lang)}</span>
                                  {showTrust && trust && (
                                    <span className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2">
                                      {getMineralTrustTag(trust, lang)}
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
