import { useEffect, useState } from 'react';
import { AlgerianDishesView } from './components/AlgerianDishesView';
import { CalculatorId, CalculatorsView } from './components/CalculatorsView';
import { FoodDatabaseView } from './components/FoodDatabaseView';
import { LibraryAndCmsView } from './components/LibraryAndCmsView';
import { RecipeBuilderAndCompareView } from './components/RecipeBuilderAndCompareView';
import { TopBarAndRibbon } from './components/TopBarAndRibbon';
import { UI_TEXT } from './i18n/translations';
import { ActiveTab, FoodItem, Language } from './types/nutrition';
import { loadLanguage, saveLanguage } from './utils/storage';

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dishes');
  const [builderCompareMode, setBuilderCompareMode] = useState<'builder' | 'compare'>('builder');
  const [compareIds, setCompareIds] = useState<string[]>([
    'dish:couscous-algerois',
    'dish:couscous-kabyle',
  ]);
  const [incomingRecipeFood, setIncomingRecipeFood] = useState<FoodItem | null>(null);
  const [initialCalcId, setInitialCalcId] = useState<CalculatorId | undefined>(undefined);
  const [initialPortionKey, setInitialPortionKey] = useState<string | undefined>(undefined);

  useEffect(() => {
    saveLanguage(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const toggleCompareKey = (key: string) => {
    setCompareIds((prev) => {
      if (prev.includes(key)) {
        return prev.filter((k) => k !== key);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), key];
      }
      return [...prev, key];
    });
  };

  const t = UI_TEXT[lang];

  return (
    <div id="top" className="min-h-screen bg-[#F9F8F5] text-[#1C1917] flex flex-col">
      <TopBarAndRibbon
        lang={lang}
        onChangeLang={setLang}
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        onOpenRecipeBuilder={() => {
          setBuilderCompareMode('builder');
          setActiveTab('builder_compare');
        }}
        compareCount={compareIds.length}
        onOpenCompare={() => {
          setBuilderCompareMode('compare');
          setActiveTab('builder_compare');
        }}
      />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:py-10">
        {activeTab === 'dishes' && (
          <AlgerianDishesView
            lang={lang}
            compareIds={compareIds}
            onToggleCompareDish={toggleCompareKey}
            onNavigateToCalculators={() => {
              setInitialCalcId('bmi');
              setActiveTab('calculators');
            }}
            onOpenDishInPortion={(dishId) => {
              setInitialPortionKey(`dish:${dishId}`);
              setInitialCalcId('portion');
              setActiveTab('calculators');
            }}
          />
        )}

        {activeTab === 'database' && (
          <FoodDatabaseView
            lang={lang}
            compareIds={compareIds}
            onToggleCompareFood={toggleCompareKey}
            onAddFoodToRecipe={(food) => {
              setIncomingRecipeFood(food);
              setBuilderCompareMode('builder');
              setActiveTab('builder_compare');
            }}
            onOpenFoodInPortion={(foodId) => {
              setInitialPortionKey(`food:${foodId}`);
              setInitialCalcId('portion');
              setActiveTab('calculators');
            }}
          />
        )}

        {activeTab === 'calculators' && (
          <CalculatorsView
            lang={lang}
            initialCalculator={initialCalcId}
            initialPortionTargetId={initialPortionKey}
            onOpenFullRecipeBuilder={() => {
              setBuilderCompareMode('builder');
              setActiveTab('builder_compare');
            }}
          />
        )}

        {activeTab === 'builder_compare' && (
          <RecipeBuilderAndCompareView
            lang={lang}
            initialMode={builderCompareMode}
            compareIds={compareIds}
            onSetCompareIds={setCompareIds}
            incomingRecipeFood={incomingRecipeFood}
            onClearIncomingFood={() => setIncomingRecipeFood(null)}
          />
        )}

        {activeTab === 'library_cms' && <LibraryAndCmsView lang={lang} />}
      </main>

      <footer className="no-print border-t border-[#E5E2DC] bg-white py-6">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 text-xs text-[#78716C] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-[#1C1917]">{t.brandName}</p>
          <p>{t.clinicalNoticeTitle}</p>
        </div>
      </footer>
    </div>
  );
}
