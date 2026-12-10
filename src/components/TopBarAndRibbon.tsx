import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { ActiveTab, Language } from '../types/nutrition';
import { UI_TEXT } from '../i18n/translations';

interface TopBarAndRibbonProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenRecipeBuilder: () => void;
  compareCount: number;
  onOpenCompare: () => void;
}

export function TopBarAndRibbon({
  lang,
  onChangeLang,
  activeTab,
  onSelectTab,
  onOpenRecipeBuilder,
  compareCount,
  onOpenCompare,
}: TopBarAndRibbonProps) {
  const t = UI_TEXT[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'dishes', label: t.navDishes },
    { id: 'database', label: t.navDatabase },
    { id: 'calculators', label: t.navCalculators },
    { id: 'builder_compare', label: t.navBuilderCompare },
    { id: 'library_cms', label: t.navLibraryCms },
  ];

  const handleNavClick = (id: ActiveTab) => {
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="no-print border-b border-[#E5E2DC] bg-white">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('dishes');
          }}
          className="font-display text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B5E3F]"
        >
          {t.brandName}
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#57534E]"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B5E3F] ${
                  isActive
                    ? 'text-[#1B5E3F] font-semibold'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#1B5E3F]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA (plus mobile menu toggle on < lg) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenRecipeBuilder}
            className="hidden sm:inline-flex items-center justify-center rounded-md bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#154A31] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          >
            {t.primaryCtaBuilder}
          </button>
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#E5E2DC] text-[#1C1917] lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#E5E2DC] bg-[#F9F8F5] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-[#1B5E3F] text-white'
                      : 'text-[#1C1917] hover:bg-[#EFECE6]'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onOpenRecipeBuilder();
                setMobileMenuOpen(false);
              }}
              className="mt-2 w-full rounded-md bg-[#1B5E3F] px-4 py-2.5 text-sm font-semibold text-white"
            >
              {t.primaryCtaBuilder}
            </button>
          </div>
        </nav>
      )}

      {/* Operational Utility Ribbon (Trilingual Switcher + Compare Shortcut) */}
      <div className="border-t border-[#E5E2DC] bg-[#F4F2EC]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs text-[#57534E] sm:px-6">
          <p className="font-medium text-[#57534E]">{t.utilityRibbonScope}</p>

          <div className="flex items-center gap-4">
            {compareCount > 0 && (
              <button
                type="button"
                onClick={onOpenCompare}
                className="font-semibold text-[#1D4ED8] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                {t.utilityCompareCount} ({compareCount})
              </button>
            )}

            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-md border border-[#D8D3C8] bg-white p-0.5"
            >
              {(['en', 'fr', 'ar'] as Language[]).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeLang(code)}
                    aria-pressed={active}
                    className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#1C1917] text-white'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {code === 'en' ? t.langEnglish : code === 'fr' ? t.langFrench : t.langArabic}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
