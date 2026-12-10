import { useMemo, useState } from 'react';
import { Utensils, X } from 'lucide-react';
import { ALGERIAN_DISHES } from '../data/algerianDishes';
import { pickText, UI_TEXT } from '../i18n/translations';
import { AlgerianDish, Language, MedicalCondition } from '../types/nutrition';

interface AlgerianDishesViewProps {
  lang: Language;
  compareIds: string[];
  onToggleCompareDish: (dishId: string) => void;
  onNavigateToCalculators: () => void;
  onOpenDishInPortion: (dishId: string) => void;
}

const CONDITIONS: { id: MedicalCondition | 'all'; labelKey: keyof typeof UI_TEXT.en }[] = [
  { id: 'all', labelKey: 'filterAllConditions' },
  { id: 'diabetes', labelKey: 'conditionDiabetes' },
  { id: 'hypertension', labelKey: 'conditionHypertension' },
  { id: 'cardiovascular', labelKey: 'conditionCardiovascular' },
  { id: 'obesity', labelKey: 'conditionObesity' },
  { id: 'ckd', labelKey: 'conditionCkd' },
];

export function AlgerianDishesView({
  lang,
  compareIds,
  onToggleCompareDish,
  onNavigateToCalculators,
  onOpenDishInPortion,
}: AlgerianDishesViewProps) {
  const t = UI_TEXT[lang];
  const [selectedCondition, setSelectedCondition] = useState<MedicalCondition | 'all'>('all');
  const [basis, setBasis] = useState<'per100g' | 'perServing'>('per100g');
  const [activeDish, setActiveDish] = useState<AlgerianDish | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const visibleDishes = useMemo(() => {
    if (selectedCondition === 'all') return ALGERIAN_DISHES;
    // All dishes remain inspectable, sorted to spotlight items with specific higher-attention notes first
    const rank = { high_attention: 0, moderate_attention: 1, awareness: 2 };
    return [...ALGERIAN_DISHES].sort((a, b) => {
      const ca = a.conditionNotes.find((c) => c.condition === selectedCondition);
      const cb = b.conditionNotes.find((c) => c.condition === selectedCondition);
      return (ca ? rank[ca.focusLevel] : 3) - (cb ? rank[cb.focusLevel] : 3);
    });
  }, [selectedCondition]);

  const scaleVal = (val: number, servingG: number, decimals = 1) => {
    const scaled = basis === 'per100g' ? val : (val * servingG) / 100;
    return decimals === 0 ? Math.round(scaled) : Number(scaled.toFixed(decimals));
  };

  const focusLabel = (level: 'awareness' | 'moderate_attention' | 'high_attention') => {
    if (level === 'high_attention') return t.focusHigh;
    if (level === 'moderate_attention') return t.focusModerate;
    return t.focusAwareness;
  };

  const focusToneClass = (level: 'awareness' | 'moderate_attention' | 'high_attention') => {
    if (level === 'high_attention') return 'text-[#9A3412] bg-[#FFF7ED] border-[#FED7AA]';
    if (level === 'moderate_attention') return 'text-[#92400E] bg-[#FEFCE8] border-[#FDE68A]';
    return 'text-[#1B5E3F] bg-[#F0FDF4] border-[#BBF7D0]';
  };

  const conditionLabel = (cond: MedicalCondition) => {
    const map: Record<MedicalCondition, string> = {
      diabetes: t.conditionDiabetes,
      hypertension: t.conditionHypertension,
      cardiovascular: t.conditionCardiovascular,
      obesity: t.conditionObesity,
      ckd: t.conditionCkd,
    };
    return map[cond];
  };

  return (
    <div className="space-y-10">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 items-stretch gap-6 rounded-xl border border-[#E5E2DC] bg-white p-6 lg:grid-cols-12 lg:p-8">
        <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#1B5E3F]">
              {t.heroEyebrow}
            </p>
            <h1 className="font-display text-3xl font-semibold leading-tight text-[#1C1917] sm:text-4xl [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#57534E]">
              {t.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#algerian-dish-catalog"
              className="inline-flex items-center justify-center rounded-md bg-[#1B5E3F] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#154A31] whitespace-nowrap shrink-0"
            >
              {t.heroActionExplore}
            </a>
            <button
              type="button"
              onClick={onNavigateToCalculators}
              className="inline-flex items-center justify-center rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-5 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
            >
              {t.heroActionCalculators}
            </button>
          </div>
        </div>

        <div className="relative min-h-[240px] overflow-hidden rounded-lg border border-[#E5E2DC] bg-[#F2EFE9] lg:col-span-5">
          {!brokenImages['hero'] ? (
            <img
              src="/src/assets/images/hero_algerian_table_1796925005197.jpg"
              alt="Steamed couscous, extra virgin olive oil, soaked chickpeas, zucchini, fresh cilantro, dates, and cracked freekeh wheat on limestone"
              referrerPolicy="no-referrer"
              onError={() => setBrokenImages((p) => ({ ...p, hero: true }))}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 p-6 text-center text-[#57534E]">
              <Utensils className="h-8 w-8 text-[#1B5E3F]" />
              <span className="font-display text-lg font-medium text-[#1C1917]">
                {t.brandName}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Clinical Guardrail Banner (Clean all-around hairline border, never left-accent border) */}
      <section
        aria-label={t.clinicalNoticeTitle}
        className="rounded-lg border border-[#D6D2C9] bg-[#F4F2EC] p-5"
      >
        <h2 className="text-sm font-semibold text-[#1C1917]">{t.clinicalNoticeTitle}</h2>
        <p className="mt-1.5 max-w-4xl text-sm leading-relaxed text-[#44403C]">
          {t.clinicalNoticeBody}
        </p>
      </section>

      {/* Filter Toolbar */}
      <section id="algerian-dish-catalog" className="space-y-6">
        <div className="flex flex-col gap-4 border-b border-[#E5E2DC] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Educational medical condition filter">
            {CONDITIONS.map((cond) => {
              const active = selectedCondition === cond.id;
              return (
                <button
                  key={cond.id}
                  type="button"
                  onClick={() => setSelectedCondition(cond.id)}
                  aria-pressed={active}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1B5E3F] text-white'
                      : 'border border-[#E5E2DC] bg-white text-[#44403C] hover:bg-[#F4F2EC]'
                  }`}
                >
                  {t[cond.labelKey]}
                </button>
              );
            })}
          </div>

          <div
            className="inline-flex self-start rounded-md border border-[#E5E2DC] bg-white p-0.5"
            role="group"
            aria-label="Nutrient display basis"
          >
            <button
              type="button"
              onClick={() => setBasis('per100g')}
              aria-pressed={basis === 'per100g'}
              className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                basis === 'per100g' ? 'bg-[#1C1917] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t.per100g}
            </button>
            <button
              type="button"
              onClick={() => setBasis('perServing')}
              aria-pressed={basis === 'perServing'}
              className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                basis === 'perServing' ? 'bg-[#1C1917] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t.perServing}
            </button>
          </div>
        </div>

        {/* Dish Catalog Grids — Photographed Featured Row + Symmetrical Archival Grid */}
        {(() => {
          const featuredDishes = visibleDishes.filter((d) => Boolean(d.imagePath && !brokenImages[d.id]));
          const archivalDishes = visibleDishes.filter((d) => !d.imagePath || brokenImages[d.id]);

          const renderDishCard = (dish: AlgerianDish, compact = false) => {
            const compared = compareIds.includes(`dish:${dish.id}`);
            const activeCondNote =
              selectedCondition !== 'all'
                ? dish.conditionNotes.find((c) => c.condition === selectedCondition)
                : undefined;

            return (
              <article
                key={dish.id}
                className="flex flex-col justify-between rounded-xl border border-[#E5E2DC] bg-white p-5 transition-colors hover:border-[#C9C3B8]"
              >
                <div className="space-y-4">
                  {dish.imagePath && !brokenImages[dish.id] && (
                    <div className="aspect-[4/3] overflow-hidden rounded-lg border border-[#E5E2DC] bg-[#F4F2EC]">
                      <img
                        src={dish.imagePath}
                        alt={pickText(dish.name, lang)}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenImages((p) => ({ ...p, [dish.id]: true }))}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                      <span>{pickText(dish.region, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.cookedState}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {basis === 'per100g' ? '100 g' : `${dish.servingSizeG} g`}
                      </span>
                    </div>
                    <h3 className={`mt-1.5 font-display font-semibold text-[#1C1917] ${compact ? 'text-lg' : 'text-xl'}`}>
                      {pickText(dish.name, lang)}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                      {pickText(dish.description, lang)}
                    </p>
                  </div>

                  {/* Core Nutrient Readout Grid */}
                  <dl className="grid grid-cols-3 gap-3 border-y border-[#E5E2DC] py-3 sm:grid-cols-5">
                    <div>
                      <dt className="text-[11px] font-medium text-[#78716C]">
                        {lang === 'ar' ? 'الطاقة' : lang === 'fr' ? 'Énergie' : 'Energy'}
                      </dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                        {scaleVal(dish.per100g.energyKcal, dish.servingSizeG, 0)} kcal
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-[#78716C]">
                        {lang === 'ar' ? 'بروتين' : lang === 'fr' ? 'Protéines' : 'Protein'}
                      </dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                        {scaleVal(dish.per100g.proteinG, dish.servingSizeG)} g
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-[#78716C]">
                        {lang === 'ar' ? 'كربوهيدرات' : lang === 'fr' ? 'Glucides' : 'Carbs'}
                      </dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                        {scaleVal(dish.per100g.carbsG, dish.servingSizeG)} g
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-[#78716C]">
                        {lang === 'ar' ? 'ألياف' : lang === 'fr' ? 'Fibres' : 'Fiber'}
                      </dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                        {scaleVal(dish.per100g.fiberG, dish.servingSizeG)} g
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-[#78716C]">
                        {lang === 'ar' ? 'صوديوم' : 'Sodium'}
                      </dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                        {scaleVal(dish.per100g.sodiumMg, dish.servingSizeG, 0)} mg
                      </dd>
                    </div>
                  </dl>

                  {/* Secondary Clinical Minerals Line */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E] font-mono tabular-nums">
                    <span>K: {scaleVal(dish.per100g.potassiumMg, dish.servingSizeG, 0)} mg</span>
                    <span>P: {scaleVal(dish.per100g.phosphorusMg, dish.servingSizeG, 0)} mg</span>
                    <span>
                      {lang === 'ar' ? 'دهون مشبعة' : lang === 'fr' ? 'AG saturés' : 'Sat Fat'}:{' '}
                      {scaleVal(dish.per100g.saturatedFatG, dish.servingSizeG)} g
                    </span>
                    <span>
                      {lang === 'ar' ? 'سكريات' : lang === 'fr' ? 'Sucres' : 'Sugar'}:{' '}
                      {scaleVal(dish.per100g.sugarG, dish.servingSizeG)} g
                    </span>
                  </div>

                  {/* Active Condition Consideration Preview */}
                  {activeCondNote && (
                    <div
                      className={`rounded-lg border p-3.5 text-xs leading-relaxed ${focusToneClass(
                        activeCondNote.focusLevel
                      )}`}
                    >
                      <div className="font-semibold">
                        {conditionLabel(activeCondNote.condition)} · {focusLabel(activeCondNote.focusLevel)}
                      </div>
                      <p className="mt-1">{pickText(activeCondNote.note, lang)}</p>
                      <p className="mt-1 font-medium">
                        {lang === 'ar' ? 'نصيحة التحضير: ' : lang === 'fr' ? 'Préparation : ' : 'Preparation note: '}
                        {pickText(activeCondNote.preparationTip, lang)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveDish(dish)}
                    className="rounded-md bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#332E2B] whitespace-nowrap shrink-0"
                  >
                    {lang === 'ar'
                      ? 'الملف الكامل والملاحظات الطبية'
                      : lang === 'fr'
                      ? 'Profil complet & Notes cliniques'
                      : 'Full Nutrient & Clinical Profile'}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenDishInPortion(dish.id)}
                      className="rounded-md border border-[#D6D2C9] bg-[#F9F8F5] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
                    >
                      {t.openInPortionCalc}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleCompareDish(`dish:${dish.id}`)}
                      aria-pressed={compared}
                      className={`rounded-md border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                        compared
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#D6D2C9] bg-white text-[#44403C] hover:bg-[#F4F2EC]'
                      }`}
                    >
                      {compared ? t.addedToCompare : t.addToCompare}
                    </button>
                  </div>
                </div>
              </article>
            );
          };

          return (
            <div className="space-y-8">
              {featuredDishes.length > 0 && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                  {featuredDishes.map((d) => renderDishCard(d, true))}
                </div>
              )}
              {archivalDishes.length > 0 && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {archivalDishes.map((d) => renderDishCard(d, false))}
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* Full Clinical & Nutrient Modal */}
      {activeDish && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dish-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#E5E2DC] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E2DC] pb-4">
              <div>
                <p className="text-xs text-[#78716C]">
                  {pickText(activeDish.region, lang)} · {pickText(activeDish.servingLabel, lang)}
                </p>
                <h2 id="dish-modal-title" className="mt-1 font-display text-2xl font-semibold text-[#1C1917]">
                  {pickText(activeDish.name, lang)}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dish profile"
                onClick={() => setActiveDish(null)}
                className="rounded-md border border-[#E5E2DC] p-2 text-[#57534E] hover:bg-[#F4F2EC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              <div className="grid grid-cols-1 gap-4 text-sm text-[#44403C] sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#78716C]">
                    {lang === 'ar' ? 'المكونات الرئيسية' : lang === 'fr' ? 'Ingrédients clés' : 'Key Ingredients'}
                  </h3>
                  <p className="mt-1 leading-relaxed">{pickText(activeDish.keyIngredients, lang)}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#78716C]">
                    {lang === 'ar' ? 'طريقة التحضير' : lang === 'fr' ? 'Méthode de cuisson' : 'Cooking Method'}
                  </h3>
                  <p className="mt-1 leading-relaxed">{pickText(activeDish.cookingMethod, lang)}</p>
                </div>
              </div>

              <div className="rounded-lg border border-[#E5E2DC] bg-[#F9F8F5] p-4">
                <h3 className="text-xs font-semibold text-[#1C1917]">
                  {lang === 'ar' ? 'السياق السكري' : lang === 'fr' ? 'Contexte glycémique' : 'Glycemic & Dietary Pattern Context'}
                </h3>
                <p className="mt-1 text-sm text-[#44403C]">{pickText(activeDish.glycemicContext, lang)}</p>
              </div>

              {/* Complete Nutrient Table */}
              <div>
                <h3 className="mb-2 text-sm font-semibold text-[#1C1917]">
                  {lang === 'ar' ? 'التركيب الغذائي الكامل' : lang === 'fr' ? 'Composition nutritionnelle détaillée' : 'Complete Nutritional Profile'}
                </h3>
                <div className="overflow-x-auto rounded-lg border border-[#E5E2DC]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F4F2EC] text-xs font-semibold text-[#57534E]">
                      <tr>
                        <th className="px-3 py-2">{lang === 'ar' ? 'العنصر' : lang === 'fr' ? 'Nutriment' : 'Nutrient'}</th>
                        <th className="px-3 py-2 text-right font-mono">{t.per100g}</th>
                        <th className="px-3 py-2 text-right font-mono">
                          {t.perServing} ({activeDish.servingSizeG} g)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E2DC] font-mono tabular-nums text-xs sm:text-sm">
                      {[
                        ['Energy (kcal)', activeDish.per100g.energyKcal, 0],
                        ['Protein (g)', activeDish.per100g.proteinG, 1],
                        ['Carbohydrates (g)', activeDish.per100g.carbsG, 1],
                        ['Fiber (g)', activeDish.per100g.fiberG, 1],
                        ['Sugars (g)', activeDish.per100g.sugarG, 1],
                        ['Total Fat (g)', activeDish.per100g.totalFatG, 1],
                        ['Saturated Fat (g)', activeDish.per100g.saturatedFatG, 1],
                        ['Sodium (mg)', activeDish.per100g.sodiumMg, 0],
                        ['Potassium (mg)', activeDish.per100g.potassiumMg, 0],
                        ['Phosphorus (mg)', activeDish.per100g.phosphorusMg, 0],
                        ['Calcium (mg)', activeDish.per100g.calciumMg, 0],
                        ['Iron (mg)', activeDish.per100g.ironMg, 2],
                        ['Vitamin C (mg)', activeDish.per100g.vitaminCMg, 1],
                      ].map(([label, val, dec]) => {
                        const num = val as number;
                        const d = dec as number;
                        const srv = (num * activeDish.servingSizeG) / 100;
                        return (
                          <tr key={label as string}>
                            <td className="px-3 py-2 font-sans font-medium text-[#1C1917]">{label}</td>
                            <td className="px-3 py-2 text-right">{d === 0 ? Math.round(num) : num.toFixed(d)}</td>
                            <td className="px-3 py-2 text-right">{d === 0 ? Math.round(srv) : srv.toFixed(d)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* All 5 Medical Condition Considerations */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  {lang === 'ar'
                    ? 'الاعتبارات التعليمية للحالات الصحية الخمس'
                    : lang === 'fr'
                    ? 'Considérations éducatives selon les 5 contextes cliniques'
                    : 'Educational Considerations Across Clinical Contexts'}
                </h3>
                <p className="text-xs text-[#57534E]">{t.clinicalNoticeBody}</p>
                <div className="space-y-2.5">
                  {activeDish.conditionNotes.map((cn) => (
                    <div
                      key={cn.condition}
                      className={`rounded-lg border p-3.5 text-xs leading-relaxed ${focusToneClass(cn.focusLevel)}`}
                    >
                      <div className="font-semibold">
                        {conditionLabel(cn.condition)} · {focusLabel(cn.focusLevel)}
                      </div>
                      <p className="mt-1">{pickText(cn.note, lang)}</p>
                      <p className="mt-1 font-medium">{pickText(cn.preparationTip, lang)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
