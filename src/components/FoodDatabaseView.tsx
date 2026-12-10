import { useMemo, useState } from 'react';
import { FOOD_COMPOSITION_DB } from '../data/foodComposition';
import { pickText, UI_TEXT } from '../i18n/translations';
import { FoodCategory, FoodItem, FoodState, Language, NutrientKey } from '../types/nutrition';

interface FoodDatabaseViewProps {
  lang: Language;
  compareIds: string[];
  onToggleCompareFood: (foodId: string) => void;
  onAddFoodToRecipe: (food: FoodItem) => void;
  onOpenFoodInPortion: (foodId: string) => void;
}

const CATEGORIES: { id: FoodCategory | 'all'; en: string; fr: string; ar: string }[] = [
  { id: 'all', en: 'All Categories', fr: 'Toutes Catégories', ar: 'كل التصنيفات' },
  { id: 'cereals', en: 'Cereals', fr: 'Céréales', ar: 'حبوب' },
  { id: 'legumes', en: 'Legumes', fr: 'Légumes Secs', ar: 'بقوليات' },
  { id: 'vegetables', en: 'Vegetables', fr: 'Légumes', ar: 'خضروات' },
  { id: 'fruits', en: 'Fruits', fr: 'Fruits', ar: 'فواكه' },
  { id: 'meat', en: 'Meat', fr: 'Viandes', ar: 'لحوم' },
  { id: 'fish', en: 'Fish', fr: 'Poissons', ar: 'أسماك' },
  { id: 'eggs', en: 'Eggs', fr: 'Œufs', ar: 'بيض' },
  { id: 'dairy', en: 'Dairy', fr: 'Produits Laitiers', ar: 'ألبان' },
  { id: 'oils', en: 'Oils', fr: 'Huiles', ar: 'زيوت' },
  { id: 'nuts', en: 'Nuts', fr: 'Fruits à Coque', ar: 'مكسرات' },
  { id: 'seeds', en: 'Seeds', fr: 'Graines', ar: 'بذور' },
  { id: 'packaged', en: 'Packaged', fr: 'Produits Emballés', ar: 'منتجات معلبة' },
];

const NUTRIENT_OPTIONS: { key: NutrientKey; en: string; fr: string; ar: string; unit: string }[] = [
  { key: 'energyKcal', en: 'Energy', fr: 'Énergie', ar: 'الطاقة', unit: 'kcal' },
  { key: 'proteinG', en: 'Protein', fr: 'Protéines', ar: 'البروتين', unit: 'g' },
  { key: 'carbsG', en: 'Carbohydrates', fr: 'Glucides', ar: 'الكربوهيدرات', unit: 'g' },
  { key: 'fiberG', en: 'Fiber', fr: 'Fibres', ar: 'الألياف', unit: 'g' },
  { key: 'sugarG', en: 'Sugar', fr: 'Sucres', ar: 'السكريات', unit: 'g' },
  { key: 'saturatedFatG', en: 'Saturated Fat', fr: 'Graisses Saturées', ar: 'دهون مشبعة', unit: 'g' },
  { key: 'sodiumMg', en: 'Sodium', fr: 'Sodium', ar: 'الصوديوم', unit: 'mg' },
  { key: 'potassiumMg', en: 'Potassium', fr: 'Potassium', ar: 'البوتاسيوم', unit: 'mg' },
  { key: 'phosphorusMg', en: 'Phosphorus', fr: 'Phosphore', ar: 'الفوسفور', unit: 'mg' },
];

export function FoodDatabaseView({
  lang,
  compareIds,
  onToggleCompareFood,
  onAddFoodToRecipe,
  onOpenFoodInPortion,
}: FoodDatabaseViewProps) {
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'all'>('all');
  const [stateFilter, setStateFilter] = useState<FoodState | 'all'>('all');
  const [selectedNutrient, setSelectedNutrient] = useState<NutrientKey>('proteinG');
  const [minThreshold, setMinThreshold] = useState<string>('');
  const [maxThreshold, setMaxThreshold] = useState<string>('');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [selectedDetail, setSelectedDetail] = useState<FoodItem | null>(null);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minVal = minThreshold.trim() !== '' ? Number(minThreshold) : null;
    const maxVal = maxThreshold.trim() !== '' ? Number(maxThreshold) : null;

    return FOOD_COMPOSITION_DB.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (stateFilter !== 'all' && item.state !== stateFilter) return false;
      if (q) {
        const hay = [
          item.name.en,
          item.name.fr,
          item.name.ar,
          item.brand ?? '',
          item.category,
          item.sourceRef,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const nVal = item.per100g[selectedNutrient];
      if (minVal !== null && Number.isFinite(minVal) && nVal < minVal) return false;
      if (maxVal !== null && Number.isFinite(maxVal) && nVal > maxVal) return false;
      return true;
    }).sort((a, b) => {
      const va = a.per100g[selectedNutrient];
      const vb = b.per100g[selectedNutrient];
      return sortDir === 'desc' ? vb - va : va - vb;
    });
  }, [query, category, stateFilter, selectedNutrient, minThreshold, maxThreshold, sortDir]);

  const activeNutrientMeta = NUTRIENT_OPTIONS.find((n) => n.key === selectedNutrient)!;

  const resetAll = () => {
    setQuery('');
    setCategory('all');
    setStateFilter('all');
    setMinThreshold('');
    setMaxThreshold('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-[#E5E2DC] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1917]">
            {lang === 'ar'
              ? 'قاعدة بيانات تركيب الأغذية (النيئة والمطبوخة)'
              : lang === 'fr'
              ? 'Table de Composition Alimentaire (Cru & Cuit)'
              : 'General Food Composition Database'}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-[#57534E]">
            {lang === 'ar'
              ? 'قيم مرجعية لكل 100 غ مع فصل صريح بين الحالة النيئة والمطبوخة، وإمكانية البحث بالاسم أو العنصر الغذائي أو العلامة التجارية أو القيمة.'
              : lang === 'fr'
              ? 'Valeurs pour 100 g séparant strictement les aliments crus et cuits. Recherche par nom, nutriment, catégorie, marque et plage de valeurs.'
              : 'Reference values per 100 g strictly separating raw from cooked foods. Filter by category, preparation state, brand, nutrient, or numeric range.'}
          </p>
        </div>

        {/* Raw vs Cooked State Segmented Control */}
        <div
          className="inline-flex self-start rounded-md border border-[#E5E2DC] bg-white p-0.5"
          role="group"
          aria-label="Raw or cooked filter"
        >
          {(['all', 'raw', 'cooked'] as const).map((st) => {
            const active = stateFilter === st;
            const label =
              st === 'all'
                ? lang === 'ar'
                  ? 'الكل'
                  : lang === 'fr'
                  ? 'Tous'
                  : 'All States'
                : st === 'raw'
                ? t.rawState
                : t.cookedState;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStateFilter(st)}
                aria-pressed={active}
                className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#1B5E3F] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Facet Search & Numeric Value Filters */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-[#E5E2DC] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="food-search-input" className="block text-xs font-semibold text-[#57534E]">
            {lang === 'ar' ? 'بحث بالاسم أو العلامة' : lang === 'fr' ? 'Nom ou Marque' : 'Name or Brand'}
          </label>
          <input
            id="food-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="mt-1.5 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1B5E3F] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="food-category-select" className="block text-xs font-semibold text-[#57534E]">
            {lang === 'ar' ? 'التصنيف' : lang === 'fr' ? 'Catégorie' : 'Category'}
          </label>
          <select
            id="food-category-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as FoodCategory | 'all')}
            className="mt-1.5 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1B5E3F] focus:bg-white focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c[lang]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="food-nutrient-select" className="block text-xs font-semibold text-[#57534E]">
            {lang === 'ar' ? 'الترتيب حسب المغذي' : lang === 'fr' ? 'Trier par Nutriment' : 'Nutrient Focus'}
          </label>
          <select
            id="food-nutrient-select"
            value={selectedNutrient}
            onChange={(e) => setSelectedNutrient(e.target.value as NutrientKey)}
            className="mt-1.5 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1B5E3F] focus:bg-white focus:outline-none"
          >
            {NUTRIENT_OPTIONS.map((n) => (
              <option key={n.key} value={n.key}>
                {n[lang]} ({n.unit})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="food-min-input" className="block text-xs font-semibold text-[#57534E]">
            {lang === 'ar' ? `الحد الأدنى (${activeNutrientMeta.unit})` : `Min (${activeNutrientMeta.unit}/100g)`}
          </label>
          <input
            id="food-min-input"
            type="number"
            min="0"
            step="any"
            value={minThreshold}
            onChange={(e) => setMinThreshold(e.target.value)}
            placeholder="0"
            className="mt-1.5 w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 font-mono text-sm tabular-nums text-[#1C1917] focus:border-[#1B5E3F] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="food-max-input" className="block text-xs font-semibold text-[#57534E]">
            {lang === 'ar' ? `الحد الأقصى (${activeNutrientMeta.unit})` : `Max (${activeNutrientMeta.unit}/100g)`}
          </label>
          <div className="mt-1.5 flex items-center gap-1.5">
            <input
              id="food-max-input"
              type="number"
              min="0"
              step="any"
              value={maxThreshold}
              onChange={(e) => setMaxThreshold(e.target.value)}
              placeholder="∞"
              className="w-full rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 font-mono text-sm tabular-nums text-[#1C1917] focus:border-[#1B5E3F] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
              aria-label="Toggle sort direction"
              className="rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-2.5 py-2 font-mono text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
            >
              {sortDir === 'desc' ? '↓' : '↑'}
            </button>
          </div>
        </div>
      </section>

      {/* Food Composition Table */}
      {filteredFoods.length === 0 ? (
        <div className="rounded-xl border border-[#E5E2DC] bg-white p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">{t.noResultsTitle}</h2>
          <p className="mt-1 text-sm text-[#57534E]">{t.noResultsBody}</p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-4 rounded-md bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-white"
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E5E2DC] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E2DC] bg-[#F4F2EC] text-xs font-semibold text-[#57534E]">
              <tr>
                <th className="px-4 py-3">{lang === 'ar' ? 'الغذاء والحالة' : lang === 'fr' ? 'Aliment & État' : 'Food & Preparation State'}</th>
                <th className="px-3 py-3 text-right font-mono">kcal</th>
                <th className="px-3 py-3 text-right font-mono">{lang === 'ar' ? 'بروتين' : 'Prot (g)'}</th>
                <th className="px-3 py-3 text-right font-mono">{lang === 'ar' ? 'كربو' : 'Carb (g)'}</th>
                <th className="px-3 py-3 text-right font-mono">{lang === 'ar' ? 'ألياف' : 'Fiber (g)'}</th>
                <th className="px-3 py-3 text-right font-mono">Na (mg)</th>
                <th className="px-3 py-3 text-right font-mono">K (mg)</th>
                <th className="px-3 py-3 text-right font-mono">P (mg)</th>
                <th className="px-4 py-3 text-right">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {filteredFoods.map((item) => {
                const compared = compareIds.includes(`food:${item.id}`);
                const catObj = CATEGORIES.find((c) => c.id === item.category);
                return (
                  <tr key={item.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedDetail(item)}
                        className="text-left font-semibold text-[#1C1917] hover:text-[#1B5E3F] hover:underline"
                      >
                        {pickText(item.name, lang)}
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#78716C]">
                        <span className={item.state === 'raw' ? 'font-semibold text-[#1B5E3F]' : 'font-semibold text-[#9A3412]'}>
                          {item.state === 'raw' ? t.rawState : t.cookedState}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{catObj ? catObj[lang] : item.category}</span>
                        {item.brand && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.brand}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#1C1917]">{item.per100g.energyKcal}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.per100g.proteinG.toFixed(1)}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.per100g.carbsG.toFixed(1)}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.per100g.fiberG.toFixed(1)}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.per100g.sodiumMg}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.per100g.potassiumMg}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.per100g.phosphorusMg}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleCompareFood(`food:${item.id}`)}
                          aria-label={`${compared ? t.removeFromCompare : t.addToCompare} ${pickText(item.name, lang)}`}
                          className={`rounded border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                            compared
                              ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'border-[#D6D2C9] bg-white text-[#44403C] hover:bg-[#F4F2EC]'
                          }`}
                        >
                          {compared ? t.addedToCompare : t.addToCompare}
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddFoodToRecipe(item)}
                          aria-label={`${t.useInRecipe}: ${pickText(item.name, lang)}`}
                          className="rounded border border-[#1B5E3F] bg-[#1B5E3F] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#154A31] whitespace-nowrap shrink-0"
                        >
                          {t.useInRecipe}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFoodInPortion(item.id)}
                          aria-label={`${t.openInPortionCalc}: ${pickText(item.name, lang)}`}
                          className="rounded border border-[#D6D2C9] bg-[#F9F8F5] px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
                        >
                          {t.openInPortionCalc}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Selected Food Moisture & Raw/Cooked Comparison Detail Card */}
      {selectedDetail && (
        <section className="rounded-xl border border-[#D6D2C9] bg-[#F4F2EC] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#1B5E3F]">
                {selectedDetail.state === 'raw' ? t.rawState : t.cookedState} · {selectedDetail.sourceRef}
              </p>
              <h2 className="mt-1 font-display text-xl font-semibold text-[#1C1917]">
                {pickText(selectedDetail.name, lang)}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="rounded border border-[#D6D2C9] bg-white px-3 py-1 text-xs font-semibold text-[#57534E]"
            >
              {lang === 'ar' ? 'إغلاق' : lang === 'fr' ? 'Fermer' : 'Close'}
            </button>
          </div>
          <p className="mt-2 text-sm text-[#44403C]">{pickText(selectedDetail.moistureYieldNote, lang)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[#1C1917]">
            <span>{pickText(selectedDetail.servingLabel, lang)}</span>
            <span>Sat Fat: {selectedDetail.per100g.saturatedFatG} g/100g</span>
            <span>Sugar: {selectedDetail.per100g.sugarG} g/100g</span>
            <span>Ca: {selectedDetail.per100g.calciumMg} mg/100g</span>
            <span>Fe: {selectedDetail.per100g.ironMg} mg/100g</span>
            <span>Vit C: {selectedDetail.per100g.vitaminCMg} mg/100g</span>
          </div>
        </section>
      )}
    </div>
  );
}
