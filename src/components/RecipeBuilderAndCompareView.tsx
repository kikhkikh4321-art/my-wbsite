import { useEffect, useMemo, useState } from 'react';
import { ALGERIAN_DISHES } from '../data/algerianDishes';
import { FOOD_COMPOSITION_DB } from '../data/foodComposition';
import { pickText, UI_TEXT } from '../i18n/translations';
import {
  CookingMethod,
  FoodItem,
  Language,
  NutrientKey,
  NutrientProfile,
  RecipeIngredientEntry,
  SavedRecipe,
} from '../types/nutrition';
import {
  buildRecipeCsvReport,
  calculateRecipeNutrition,
  COOKING_METHOD_INFO,
} from '../utils/recipeMath';
import { loadSavedRecipes, saveSavedRecipes } from '../utils/storage';

interface RecipeBuilderAndCompareViewProps {
  lang: Language;
  initialMode?: 'builder' | 'compare';
  compareIds: string[];
  onSetCompareIds: (ids: string[]) => void;
  incomingRecipeFood?: FoodItem | null;
  onClearIncomingFood: () => void;
}

const COMPARE_METRICS: {
  key: NutrientKey;
  label: { en: string; fr: string; ar: string };
  unit: string;
  color: string;
}[] = [
  { key: 'energyKcal', label: { en: 'Energy', fr: 'Énergie', ar: 'الطاقة' }, unit: 'kcal', color: '#1B5E3F' },
  { key: 'proteinG', label: { en: 'Protein', fr: 'Protéines', ar: 'البروتين' }, unit: 'g', color: '#1D4ED8' },
  { key: 'carbsG', label: { en: 'Carbs', fr: 'Glucides', ar: 'الكربوهيدرات' }, unit: 'g', color: '#B45309' },
  { key: 'fiberG', label: { en: 'Fiber', fr: 'Fibres', ar: 'الألياف' }, unit: 'g', color: '#047857' },
  { key: 'totalFatG', label: { en: 'Total Fat', fr: 'Lipides', ar: 'الدهون' }, unit: 'g', color: '#9A3412' },
  { key: 'sodiumMg', label: { en: 'Sodium', fr: 'Sodium', ar: 'الصوديوم' }, unit: 'mg', color: '#6D28D9' },
  { key: 'potassiumMg', label: { en: 'Potassium', fr: 'Potassium', ar: 'البوتاسيوم' }, unit: 'mg', color: '#0369A1' },
];

export function RecipeBuilderAndCompareView({
  lang,
  initialMode = 'builder',
  compareIds,
  onSetCompareIds,
  incomingRecipeFood,
  onClearIncomingFood,
}: RecipeBuilderAndCompareViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const [mode, setMode] = useState<'builder' | 'compare'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Recipe Builder State
  const foodLookup = useMemo(
    () => Object.fromEntries(FOOD_COMPOSITION_DB.map((f) => [f.id, f])),
    []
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
  const [selectedAddFoodId, setSelectedAddFoodId] = useState(FOOD_COMPOSITION_DB[0].id);
  const [addGramsStr, setAddGramsStr] = useState('100');
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>(() => loadSavedRecipes());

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
  };

  const handleToggleIngredientState = (uid: string) => {
    setIngredients((prev) =>
      prev.map((entry) => {
        if (entry.uid !== uid) return entry;
        const currentFood = foodLookup[entry.foodId];
        if (!currentFood?.rawCookedPairId) return entry;
        const pair = foodLookup[currentFood.rawCookedPairId];
        if (!pair) return entry;
        return {
          ...entry,
          foodId: pair.id,
          selectedState: pair.state,
        };
      })
    );
  };

  const handleSaveRecipe = () => {
    if (!recipeTitle.trim() || !recipeCalc.valid) {
      setBuilderError(
        lang === 'ar'
          ? 'تأكد من وجود اسم للوصفة ومكوّن واحد صالح على الأقل وعدد حصص صحيح.'
          : 'Provide a recipe title, at least one valid ingredient, and valid servings.'
      );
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
    setTimeout(() => setSaveFeedback(null), 3500);
  };

  const handleLoadRecipe = (rec: SavedRecipe) => {
    setRecipeTitle(rec.title);
    setServingsStr(String(rec.servings));
    setCookingMethod(rec.cookingMethod);
    setRecipeNotes(rec.notes);
    setIngredients(rec.ingredients);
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
  };

  // Comparison Lab State
  const [compareBasis, setCompareBasis] = useState<'per100g' | 'perServing'>('per100g');
  const [chartMetric, setChartMetric] = useState<NutrientKey>('energyKcal');
  const [addCompareCandidate, setAddCompareCandidate] = useState('dish:couscous-kabyle');

  const allComparableCatalog = useMemo(() => {
    const dishEntries = ALGERIAN_DISHES.map((d) => ({
      compareKey: `dish:${d.id}`,
      name: pickText(d.name, lang),
      sub: `${pickText(d.region, lang)} · ${t.cookedState}`,
      servingG: d.servingSizeG,
      per100g: d.per100g,
    }));
    const foodEntries = FOOD_COMPOSITION_DB.map((f) => ({
      compareKey: `food:${f.id}`,
      name: pickText(f.name, lang),
      sub: `${f.state === 'raw' ? t.rawState : t.cookedState} · ${f.defaultServingG} g`,
      servingG: f.defaultServingG,
      per100g: f.per100g,
    }));
    return [...dishEntries, ...foodEntries];
  }, [lang, t.cookedState, t.rawState]);

  const activeComparedItems = useMemo(
    () =>
      compareIds
        .map((id) => allComparableCatalog.find((c) => c.compareKey === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [compareIds, allComparableCatalog]
  );

  const getCompareValue = (profile: NutrientProfile, servingG: number, key: NutrientKey) => {
    const v = profile[key];
    return compareBasis === 'per100g' ? v : (v * servingG) / 100;
  };

  const maxChartVal = useMemo(() => {
    const vals = activeComparedItems.map((it) => getCompareValue(it.per100g, it.servingG, chartMetric));
    return Math.max(1, ...vals);
  }, [activeComparedItems, chartMetric, compareBasis]);

  return (
    <div className="space-y-8">
      {/* Header + Sub-mode Switcher */}
      <div className="no-print flex flex-col gap-4 border-b border-[#E5E2DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1917]">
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
          <p className="mt-1 text-sm text-[#57534E]">
            {mode === 'builder'
              ? lang === 'ar'
                ? 'ركّب وصفتك باختيار المكونات وحالة النيء/المطبوخ وطريقة الطهي واحصل على القيم لكل حصة ولكل 100 غ.'
                : 'Combine ingredients, select raw or cooked state and cooking method, adjust servings, and export printable reports.'
              : lang === 'ar'
              ? 'قارن الأطباق الجزائرية، التنويعات الجهوية، والأغذية النيئة مقابل المطبوخة بالرسوم البيانية والجداول.'
              : 'Compare Algerian dishes, regional variations, raw vs. cooked pairs, and ingredients per 100 g or per serving.'}
          </p>
        </div>

        <div className="inline-flex self-start rounded-md border border-[#E5E2DC] bg-white p-0.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'builder'}
            onClick={() => setMode('builder')}
            className={`rounded px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
              mode === 'builder' ? 'bg-[#1B5E3F] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {lang === 'ar' ? 'مُنشئ الوصفات' : lang === 'fr' ? 'Créateur de Recettes' : 'Recipe Builder'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'compare'}
            onClick={() => setMode('compare')}
            className={`rounded px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
              mode === 'compare' ? 'bg-[#1B5E3F] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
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
            <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="recipe-title" className="block text-xs font-semibold text-[#57534E]">
                    {lang === 'ar' ? 'اسم الوصفة' : lang === 'fr' ? 'Nom de la recette' : 'Recipe Title'}
                  </label>
                  <input
                    id="recipe-title"
                    type="text"
                    value={recipeTitle}
                    onChange={(e) => setRecipeTitle(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>
                <div>
                  <label htmlFor="recipe-servings" className="block text-xs font-semibold text-[#57534E]">
                    {lang === 'ar' ? 'عدد الحصص' : lang === 'fr' ? 'Portions' : 'Servings'}
                  </label>
                  <input
                    id="recipe-servings"
                    type="number"
                    min="1"
                    max="50"
                    value={servingsStr}
                    onChange={(e) => setServingsStr(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="recipe-method" className="block text-xs font-semibold text-[#57534E]">
                    {lang === 'ar' ? 'طريقة الطهي' : lang === 'fr' ? 'Méthode de cuisson' : 'Cooking Method'}
                  </label>
                  <select
                    id="recipe-method"
                    value={cookingMethod}
                    onChange={(e) => setCookingMethod(e.target.value as CookingMethod)}
                    className="mt-1 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-sm"
                  >
                    {(Object.keys(COOKING_METHOD_INFO) as CookingMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {pickText(COOKING_METHOD_INFO[m].label, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <p className="text-xs leading-relaxed text-[#57534E]">
                    {pickText(COOKING_METHOD_INFO[cookingMethod].fatNote, lang)}
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="recipe-notes" className="block text-xs font-semibold text-[#57534E]">
                  {tr('Preparation Notes', 'Notes de préparation', 'ملاحظات التحضير')}
                </label>
                <input
                  id="recipe-notes"
                  type="text"
                  value={recipeNotes}
                  onChange={(e) => setRecipeNotes(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-sm"
                />
              </div>
            </section>

            {/* Add Ingredient Row */}
            <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                {lang === 'ar' ? 'إضافة مكوّن من قاعدة الأغذية' : lang === 'fr' ? 'Ajouter un ingrédient' : 'Add Ingredient from Database'}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label htmlFor="add-food-select" className="sr-only">Select ingredient</label>
                  <select
                    id="add-food-select"
                    value={selectedAddFoodId}
                    onChange={(e) => setSelectedAddFoodId(e.target.value)}
                    className="w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-sm"
                  >
                    {FOOD_COMPOSITION_DB.map((f) => (
                      <option key={f.id} value={f.id}>
                        [{f.state === 'raw' ? t.rawState : t.cookedState}] {pickText(f.name, lang)}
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
                    className="w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddIngredient}
                    className="w-full rounded-md bg-[#1B5E3F] px-3 py-2 text-sm font-semibold text-white hover:bg-[#154A31]"
                  >
                    {lang === 'ar' ? 'إضافة' : lang === 'fr' ? 'Ajouter' : 'Add'}
                  </button>
                </div>
              </div>

              {builderError && (
                <div role="alert" className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
                  {builderError}
                </div>
              )}

              {/* Current Ingredient List */}
              <div className="divide-y divide-[#E5E2DC] border-t border-[#E5E2DC]">
                {ingredients.map((entry) => {
                  const food = foodLookup[entry.foodId];
                  if (!food) return null;
                  const hasPair = Boolean(food.rawCookedPairId);
                  return (
                    <div key={entry.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-[180px] flex-1">
                        <p className="text-sm font-semibold text-[#1C1917]">{pickText(food.name, lang)}</p>
                        <p className="text-xs text-[#78716C]">
                          {food.state === 'raw' ? t.rawState : t.cookedState} ·{' '}
                          <span className="font-mono tabular-nums">{food.per100g.energyKcal} kcal/100g</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {hasPair && (
                          <button
                            type="button"
                            onClick={() => handleToggleIngredientState(entry.uid)}
                            className="rounded border border-[#D6D2C9] bg-[#F9F8F5] px-2.5 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#EFECE6]"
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
                          }}
                          className="w-20 rounded border border-[#D6D2C9] bg-[#F9F8F5] px-2 py-1 text-right font-mono text-xs tabular-nums"
                        />
                        <span className="text-xs text-[#78716C]">g</span>
                        <button
                          type="button"
                          onClick={() => setIngredients((prev) => prev.filter((p) => p.uid !== entry.uid))}
                          aria-label={`Remove ${pickText(food.name, lang)}`}
                          className="rounded border border-[#FECACA] px-2 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Saved Local Recipes */}
            <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#1C1917]">
                  {lang === 'ar' ? 'الوصفات المحفوظة محلياً' : lang === 'fr' ? 'Recettes enregistrées (Local)' : 'Saved Recipes (Local Storage)'}
                </h2>
                <button
                  type="button"
                  onClick={handleSaveRecipe}
                  className="rounded-md bg-[#1C1917] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#332E2B]"
                >
                  {t.saveLocally}
                </button>
              </div>
              {saveFeedback && <p className="text-xs font-medium text-[#1B5E3F]">{saveFeedback}</p>}
              {savedRecipes.length === 0 ? (
                <p className="text-xs text-[#78716C]">
                  {tr(
                    'No locally saved recipes yet. Save your current build to reload it later.',
                    'Aucune recette enregistrée localement. Enregistrez votre préparation pour la recharger.',
                    'لا توجد وصفات محفوظة بعد. احفظ وصفتك الحالية للعودة إليها لاحقاً.'
                  )}
                </p>
              ) : (
                <div className="space-y-2">
                  {savedRecipes.map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E2DC] bg-[#F9F8F5] px-3 py-2">
                      <div>
                        <p className="text-sm font-semibold text-[#1C1917]">{rec.title}</p>
                        <p className="text-xs text-[#78716C] font-mono tabular-nums">
                          {rec.servings} {tr('servings', 'portions', 'حصص')} · {rec.ingredients.length} {tr('ingredients', 'ingrédients', 'مكونات')} · {rec.updatedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleLoadRecipe(rec)}
                          className="rounded border border-[#D6D2C9] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1917]"
                        >
                          {tr('Load', 'Charger', 'تحميل')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecipe(rec.id)}
                          aria-label={`Delete saved recipe ${rec.title}`}
                          className="rounded border border-[#FECACA] bg-white px-2.5 py-1 text-xs font-semibold text-[#991B1B]"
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
            <section className="rounded-xl border border-[#E5E2DC] bg-white p-6 space-y-5">
              <div className="border-b border-[#E5E2DC] pb-4">
                <p className="text-xs font-semibold text-[#1B5E3F]">
                  {pickText(COOKING_METHOD_INFO[cookingMethod].label, lang)} · {servingsNum || 0} {tr('servings', 'portions', 'حصص')}
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-[#1C1917]">{recipeTitle}</h2>
                {recipeCalc.valid && (
                  <p className="mt-1 font-mono text-xs text-[#57534E] tabular-nums">
                    {tr('Input:', 'Entrée :', 'المكونات:')} {recipeCalc.totalRawWeightG} g → {tr('Estimated Final:', 'Poids final estimé :', 'الوزن النهائي المقدر:')} {recipeCalc.estimatedCookedWeightG} g
                  </p>
                )}
              </div>

              {!recipeCalc.valid ? (
                <p className="text-sm text-[#991B1B]">
                  {tr(
                    'Add at least one valid ingredient and a valid serving count (>= 1).',
                    'Ajoutez au moins un ingrédient valide et un nombre de portions (>= 1).',
                    'أضف مكوّناً واحداً على الأقل وعدداً صحيحاً للحصص.'
                  )}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-[#E5E2DC] bg-[#F4F2EC] text-xs font-semibold text-[#57534E]">
                      <tr>
                        <th className="px-2.5 py-2">{tr('Nutrient', 'Nutriment', 'العنصر الغذائي')}</th>
                        <th className="px-2.5 py-2 text-right font-mono">{t.perServing}</th>
                        <th className="px-2.5 py-2 text-right font-mono">{t.per100g}</th>
                        <th className="px-2.5 py-2 text-right font-mono">{tr('Total', 'Total', 'المجموع')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E2DC] font-mono tabular-nums text-xs">
                      {([
                        [tr('Energy (kcal)', 'Énergie (kcal)', 'الطاقة (kcal)'), 'energyKcal'],
                        [tr('Protein (g)', 'Protéines (g)', 'البروتين (g)'), 'proteinG'],
                        [tr('Carbs (g)', 'Glucides (g)', 'الكربوهيدرات (g)'), 'carbsG'],
                        [tr('Fiber (g)', 'Fibres (g)', 'الألياف (g)'), 'fiberG'],
                        [tr('Sugar (g)', 'Sucres (g)', 'السكريات (g)'), 'sugarG'],
                        [tr('Total Fat (g)', 'Lipides (g)', 'الدهون (g)'), 'totalFatG'],
                        [tr('Sat. Fat (g)', 'Saturés (g)', 'الدهون المشبعة (g)'), 'saturatedFatG'],
                        [tr('Sodium (mg)', 'Sodium (mg)', 'الصوديوم (mg)'), 'sodiumMg'],
                        [tr('Potassium (mg)', 'Potassium (mg)', 'البوتاسيوم (mg)'), 'potassiumMg'],
                        [tr('Phosphorus (mg)', 'Phosphore (mg)', 'الفوسفور (mg)'), 'phosphorusMg'],
                        [tr('Calcium (mg)', 'Calcium (mg)', 'الكالسيوم (mg)'), 'calciumMg'],
                        [tr('Iron (mg)', 'Fer (mg)', 'الحديد (mg)'), 'ironMg'],
                        [tr('Vitamin C (mg)', 'Vitamine C (mg)', 'فيتامين ج (mg)'), 'vitaminCMg'],
                      ] as const).map(([label, key]) => {
                        const k = key as NutrientKey;
                        return (
                          <tr key={k}>
                            <td className="px-2.5 py-2 font-sans font-medium text-[#1C1917]">{label}</td>
                            <td className="px-2.5 py-2 text-right font-semibold text-[#1B5E3F]">
                              {recipeCalc.perServing[k]}
                            </td>
                            <td className="px-2.5 py-2 text-right">{recipeCalc.per100gCooked[k]}</td>
                            <td className="px-2.5 py-2 text-right text-[#78716C]">{recipeCalc.totals[k]}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="no-print flex flex-wrap gap-2 border-t border-[#E5E2DC] pt-4">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-md bg-[#1C1917] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#332E2B]"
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
                  className="rounded-md border border-[#D6D2C9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F4F2EC] disabled:opacity-50"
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
                  className="rounded-md border border-[#D6D2C9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F4F2EC] disabled:opacity-50"
                >
                  {t.exportJson}
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* MODE 2: FOOD & DISH COMPARISON LAB */}
      {mode === 'compare' && (
        <div className="space-y-6">
          {/* Presets & Add Selector */}
          <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#57534E]">
                  {tr('Presets:', 'Modèles :', 'مقارنات سريعة:')}
                </span>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['dish:couscous-algerois', 'dish:couscous-kabyle'])}
                  className="rounded border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
                >
                  {tr('Couscous Algérois vs Kabyle', 'Couscous Algérois vs Kabyle', 'كسكس عاصمي مقابل قبائلي')}
                </button>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['dish:chorba-frik', 'dish:harira-oranaise'])}
                  className="rounded border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
                >
                  {tr('Chorba Frik vs Harira Oranaise', 'Chorba Frik vs Harira Oranaise', 'شربة فريك مقابل حريرة وهرانية')}
                </button>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['food:semolina-durum-raw', 'food:couscous-semolina-cooked'])}
                  className="rounded border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
                >
                  {tr('Raw Semolina vs Cooked Couscous', 'Semoule crue vs Couscous cuit', 'سميد نيء مقابل كسكس مطبوخ')}
                </button>
                <button
                  type="button"
                  onClick={() => onSetCompareIds(['food:chickpeas-raw', 'food:chickpeas-cooked'])}
                  className="rounded border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
                >
                  {tr('Raw vs Boiled Chickpeas', 'Pois chiches crus vs cuits', 'حمص نيء مقابل حمص مسلوق')}
                </button>
              </div>

              <div className="inline-flex rounded-md border border-[#E5E2DC] bg-[#F9F8F5] p-0.5" role="group">
                <button
                  type="button"
                  onClick={() => setCompareBasis('per100g')}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    compareBasis === 'per100g' ? 'bg-[#1C1917] text-white' : 'text-[#57534E]'
                  }`}
                >
                  {t.per100g}
                </button>
                <button
                  type="button"
                  onClick={() => setCompareBasis('perServing')}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    compareBasis === 'perServing' ? 'bg-[#1C1917] text-white' : 'text-[#57534E]'
                  }`}
                >
                  {t.perServing}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#E5E2DC] pt-4">
              <label htmlFor="compare-add-select" className="text-xs font-semibold text-[#57534E]">
                {lang === 'ar'
                  ? 'أضف للمقارنة (حتى 4 عناصر):'
                  : lang === 'fr'
                  ? 'Ajouter à la comparaison (max 4) :'
                  : 'Add item to compare (up to 4):'}
              </label>
              <select
                id="compare-add-select"
                value={addCompareCandidate}
                onChange={(e) => setAddCompareCandidate(e.target.value)}
                className="min-w-[240px] max-w-xl flex-1 rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-1.5 text-sm"
              >
                {allComparableCatalog.map((item) => (
                  <option key={item.compareKey} value={item.compareKey}>
                    {item.name} ({item.sub})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (compareIds.includes(addCompareCandidate)) return;
                  if (compareIds.length >= 4) {
                    onSetCompareIds([...compareIds.slice(1), addCompareCandidate]);
                  } else {
                    onSetCompareIds([...compareIds, addCompareCandidate]);
                  }
                }}
                className="rounded-md bg-[#1B5E3F] px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                {t.addToCompare}
              </button>
            </div>
          </section>

          {activeComparedItems.length === 0 ? (
            <div className="rounded-xl border border-[#E5E2DC] bg-white p-8 text-center text-sm text-[#57534E]">
              {lang === 'ar'
                ? 'اختر مقارنة سريعة أعلاه أو أضف عنصرين أو أكثر من الجدول للمقارنة.'
                : lang === 'fr'
                ? 'Sélectionnez un modèle ci-dessus ou ajoutez au moins 2 aliments.'
                : 'Select a preset above or add 2+ dishes/foods from the catalog to compare them side by side.'}
            </div>
          ) : (
            <>
              {/* SVG Chart Comparison */}
              <section className="rounded-xl border border-[#E5E2DC] bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                    {lang === 'ar' ? 'مقارنة بيانية' : lang === 'fr' ? 'Comparaison Graphique' : 'Visual Nutrient Comparison'}
                  </h2>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chart metric selector">
                    {COMPARE_METRICS.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setChartMetric(m.key)}
                        className={`rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                          chartMetric === m.key
                            ? 'bg-[#1D4ED8] text-white'
                            : 'border border-[#E5E2DC] bg-[#F9F8F5] text-[#44403C]'
                        }`}
                      >
                        {pickText(m.label, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  {activeComparedItems.map((item) => {
                    const val = getCompareValue(item.per100g, item.servingG, chartMetric);
                    const pct = Math.max(2, Math.round((val / maxChartVal) * 100));
                    const metricMeta = COMPARE_METRICS.find((m) => m.key === chartMetric)!;
                    return (
                      <div key={item.compareKey} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#1C1917]">
                            {item.name} <span className="font-normal text-[#78716C]">({item.sub})</span>
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono font-semibold tabular-nums text-[#1C1917]">
                              {Number(val.toFixed(1))} {metricMeta.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSetCompareIds(compareIds.filter((x) => x !== item.compareKey))}
                              aria-label={`Remove ${item.name} from comparison`}
                              className="text-[#991B1B] hover:underline"
                            >
                              {t.removeFromCompare}
                            </button>
                          </div>
                        </div>
                        <svg width="100%" height="14" className="overflow-visible" aria-hidden="true">
                          <rect x="0" y="2" width="100%" height="10" rx="5" fill="#F1EFEA" />
                          <rect x="0" y="2" width={`${pct}%`} height="10" rx="5" fill={metricMeta.color} />
                        </svg>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between border-t border-[#E5E2DC] pt-2 font-mono text-[11px] tabular-nums text-[#78716C]">
                    <span>0 {COMPARE_METRICS.find((m) => m.key === chartMetric)?.unit}</span>
                    <span>
                      {tr('Max:', 'Max :', 'الحد الأقصى:')} {Number(maxChartVal.toFixed(1))} {COMPARE_METRICS.find((m) => m.key === chartMetric)?.unit}
                    </span>
                  </div>
                </div>
              </section>

              {/* Side-by-Side Tabular Matrix */}
              <section className="overflow-x-auto rounded-xl border border-[#E5E2DC] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E5E2DC] bg-[#F4F2EC] text-xs font-semibold text-[#57534E]">
                    <tr>
                      <th className="px-4 py-3">
                        {compareBasis === 'per100g' ? `${t.per100g}` : `${t.perServing}`}
                      </th>
                      {activeComparedItems.map((it) => (
                        <th key={it.compareKey} className="px-4 py-3 text-right">
                          <div className="font-semibold text-[#1C1917]">{it.name}</div>
                          <div className="font-normal text-[#78716C]">{it.sub}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2DC] font-mono tabular-nums text-xs sm:text-sm">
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
                        <tr key={k}>
                          <td className="px-4 py-2.5 font-sans font-medium text-[#1C1917]">{label}</td>
                          {activeComparedItems.map((it) => {
                            const val = getCompareValue(it.per100g, it.servingG, k);
                            return (
                              <td key={it.compareKey} className="px-4 py-2.5 text-right">
                                {d === 0 ? Math.round(val) : val.toFixed(d)}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
