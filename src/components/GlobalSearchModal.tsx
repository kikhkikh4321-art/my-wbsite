import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Calculator, Database, HeartPulse, Search, Utensils, X } from 'lucide-react';
import { DISEASE_GUIDES } from '../data/diseaseGuides';
import { SCIENTIFIC_LIBRARY } from '../data/scientificLibrary';
import { pickText, UI_TEXT } from '../i18n/translations';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import type { CalculatorId } from './CalculatorsView';
import { AlgerianDish, FoodItem, Language } from '../types/nutrition';
import { searchCalculators } from '../utils/calculatorSearch';
import { formatNutrientValue, matchesMultilingualSearch } from '../utils/formatters';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  onSelectDish: (dish: AlgerianDish) => void;
  onSelectFood: (food: FoodItem) => void;
  onSelectCondition?: (conditionId: string) => void;
  onOpenCalculator: (calculatorId?: CalculatorId) => void;
  onOpenLibrary: () => void;
  conditionGuidesEnabled?: boolean;
}

export function GlobalSearchModal({
  open,
  onClose,
  lang,
  dishes,
  foods,
  onSelectDish,
  onSelectFood,
  onSelectCondition,
  onOpenCalculator,
  onOpenLibrary,
  conditionGuidesEnabled = true,
}: GlobalSearchModalProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
    }
  }, [open]);

  useDialogAccessibility(open, modalRef, onClose, inputRef);

  const results = useMemo(() => {
    const qRaw = query.trim().toLowerCase();

    if (!qRaw) {
      return {
        calculators: searchCalculators(''),
        dishes: dishes.slice(0, 4),
        foods: foods.slice(0, 4),
        conditions: conditionGuidesEnabled ? DISEASE_GUIDES.slice(0, 3) : [],
        refs: SCIENTIFIC_LIBRARY.slice(0, 2),
      };
    }

    const matchDish = dishes
      .filter((d) =>
        matchesMultilingualSearch(query, [
          d.name.en,
          d.name.fr,
          d.name.ar,
          d.region.en,
          d.region.fr,
          d.region.ar,
          ...(d.alternativeNames ?? []),
        ])
      )
      .slice(0, 6);

    const matchFood = foods
      .filter((f) =>
        matchesMultilingualSearch(query, [
          f.name.en,
          f.name.fr,
          f.name.ar,
          f.brand,
          f.category,
          ...(f.alternativeNames ?? []),
        ])
      )
      .slice(0, 6);

    const matchCalculators = searchCalculators(query);

    const matchConditions = conditionGuidesEnabled
      ? DISEASE_GUIDES.filter((g) =>
          matchesMultilingualSearch(query, [
            g.id.replace(/-/g, ' '),
            g.name.en,
            g.name.fr,
            g.name.ar,
            g.shortName.en,
            g.shortName.fr,
            g.shortName.ar,
            ...(g.aliases ?? []),
          ])
        ).slice(0, 4)
      : [];

    const matchRefs = SCIENTIFIC_LIBRARY.filter((r) =>
      matchesMultilingualSearch(query, [r.title, r.organization, r.authors, pickText(r.clinicalTopic, lang)])
    ).slice(0, 3);

    return {
      calculators: matchCalculators,
      dishes: matchDish,
      foods: matchFood,
      conditions: matchConditions,
      refs: matchRefs,
    };
  }, [query, dishes, foods, lang, conditionGuidesEnabled]);

  if (!open) return null;

  const totalHits =
    results.calculators.length +
    results.dishes.length +
    results.foods.length +
    results.conditions.length +
    results.refs.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.globalSearchLabel}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--mz-backdrop)] p-4 pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="mz-animate-in w-full max-w-2xl overflow-hidden mz-card shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 border-b border-[var(--mz-border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
          <label htmlFor="global-search-input" className="sr-only">
            {t.globalSearchLabel}
          </label>
          <input
            ref={inputRef}
            id="global-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(
              'Search dishes, foods, calculators, condition guides, or references...',
              'Rechercher plats, aliments, calculateurs, guides santé ou références...',
              'ابحث عن الأطباق، الأغذية، الحاسبات، الأدلة الصحية، أو المراجع...'
            )}
            className="w-full bg-transparent text-sm text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close search', 'Fermer la recherche', 'إغلاق البحث')}
            className="rounded p-1.5 text-[var(--mz-muted)] hover:bg-[var(--mz-surface-hover)] hover:text-[var(--mz-ink-strong)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results Body */}
        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {totalHits === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-[var(--mz-ink-strong)]">{t.noResultsTitle}</p>
              <p className="mt-1 text-xs text-[var(--mz-muted)]">{t.noResultsBody}</p>
            </div>
          ) : (
            <>
              {results.calculators.length > 0 && (
                <div className="space-y-1.5" data-testid="search-section-calculators">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Nutrition Calculators', 'Calculateurs Nutritionnels', 'الحاسبات التغذوية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.calculators.map((calc) => (
                      <button
                        key={calc.id}
                        type="button"
                        data-testid={`search-calc-${calc.id}`}
                        onClick={() => {
                          onOpenCalculator(calc.id);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Calculator className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">
                              {pickText(calc.title, lang)}
                            </p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {pickText(calc.subtitle, lang)}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.dishes.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Algerian Dishes & Regional Heritage', 'Plats Algériens', 'الأطباق الجزائرية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.dishes.map((dish) => (
                      <button
                        key={dish.id}
                        type="button"
                        onClick={() => {
                          onSelectDish(dish);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Utensils className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">
                              {pickText(dish.name, lang)}
                              {dish.dataOrigin === 'research_needed' && (
                                <span className="ms-2 rounded bg-[var(--mz-high-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-high-text)]">
                                  {t.researchInProgress}
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {pickText(dish.region, lang)} ·{' '}
                              {formatNutrientValue(dish.per100g.energyKcal, 0, lang, 'kcal/100g')}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.foods.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Food Composition Database (Raw / Cooked)', 'Table de Composition', 'قاعدة تركيب الأغذية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.foods.map((food) => (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() => {
                          onSelectFood(food);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Database className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">
                              {pickText(food.name, lang)}
                              {food.dataOrigin === 'research_needed' && (
                                <span className="ms-2 rounded bg-[var(--mz-high-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-high-text)]">
                                  {t.researchInProgress}
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {food.state === 'raw' ? t.rawState : t.cookedState} ·{' '}
                              {formatNutrientValue(food.per100g.energyKcal, 0, lang, 'kcal/100g')}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.conditions.length > 0 && onSelectCondition && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Condition Dietary Guides', 'Guides par Pathologie', 'أدلة الأمراض الغذائية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.conditions.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          onSelectCondition(g.id);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <HeartPulse className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">
                              {pickText(g.name, lang)}
                            </p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {tr('Allowed / Moderate / Avoid food lists', 'Listes Autorisés / Modérés / À éviter', 'قوائم المسموح والمعتدل والممنوع')}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.refs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-muted)]">
                    {tr('Scientific References', 'Références Scientifiques', 'المراجع العلمية')}
                  </p>
                  <div className="divide-y divide-[var(--mz-border)]/70 rounded-md border border-[var(--mz-border)]">
                    {results.refs.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          onOpenLibrary();
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-[var(--mz-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <BookOpen className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--mz-ink-strong)]">{r.title}</p>
                            <p className="truncate text-xs text-[var(--mz-muted)]">
                              {r.organization} · {r.publicationYear}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--mz-muted)] rtl:rotate-180" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Quick Shortcuts Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2.5 text-xs text-[var(--mz-muted)]">
          <button
            type="button"
            onClick={() => {
              onOpenCalculator();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--mz-primary)] hover:underline"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.heroActionCalculators}</span>
          </button>
          <span className="font-mono text-[11px]">ESC {tr('to close', 'pour fermer', 'للإغلاق')}</span>
        </div>
      </div>
    </div>
  );
}
