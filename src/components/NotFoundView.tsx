import { Calculator, Database, Info, Search, Utensils } from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import { ActiveTab, Language } from '../types/nutrition';

interface NotFoundViewProps {
  lang: Language;
  onNavigate: (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
    }
  ) => void;
  onOpenSearch: () => void;
}

export function NotFoundView({ lang, onNavigate, onOpenSearch }: NotFoundViewProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  return (
    <section className="mz-animate-in mx-auto max-w-2xl mz-card p-8 text-center sm:p-12 space-y-6">
      <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)]">
        <svg viewBox="0 0 96 96" fill="none" className="h-20 w-20" aria-hidden="true">
          <circle cx="48" cy="48" r="38" stroke="var(--mz-border-strong)" strokeWidth="1.5" strokeDasharray="4 4" />
          <path d="M48 20V74" stroke="var(--mz-primary)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M26 36H70" stroke="var(--mz-primary)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M36 74H60" stroke="var(--mz-primary)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M29 36L22 52C22 55.87 25.13 59 29 59C32.87 59 36 55.87 36 52L29 36Z" stroke="var(--mz-accent)" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M67 42L60 56C60 59.31 63.13 62 67 62C70.87 62 74 59.31 74 56L67 42Z" stroke="var(--mz-terracotta)" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="48" cy="20" r="3.5" fill="var(--mz-accent)" />
        </svg>
      </div>

      <div className="space-y-2">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--mz-primary)]">
          404 · {tr('Page Not Found', 'Page Introuvable', 'الصفحة غير موجودة')}
        </p>
        <h1 className="font-display text-[length:var(--mz-text-h1)] font-bold text-[var(--mz-ink-strong)]">
          {tr(
            'This MIZANUTRA route does not exist',
            'Cette adresse MIZANUTRA est introuvable',
            'هذا المسار غير متوفر في منصة MIZANUTRA'
          )}
        </h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--mz-muted)]">
          {tr(
            'The requested resource may have moved or the URL was mistyped. Use the links below or open Global Search to find any Algerian dish, nutrient table, or nutrition calculator.',
            'La page demandée n’existe pas ou a été déplacée. Utilisez les raccourcis ci-dessous ou la recherche globale.',
            'قد يكون الرابط غير صحيح أو تم نقله. استخدم الروابط التالية أو البحث الشامل للوصول إلى الأطباق والحاسبات.'
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('dishes')}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
        >
          <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.navDishes}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('database', { databaseSubMode: 'table' })}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
        >
          <Database className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>{t.navDatabase}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('calculators')}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
        >
          <Calculator className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>{t.navCalculators}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('about')}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
        >
          <Info className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>{t.navAbout}</span>
        </button>
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-4 py-2 text-xs font-semibold text-[var(--mz-primary)] hover:bg-[var(--mz-surface-hover)]"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.globalSearchLabel}</span>
        </button>
      </div>
    </section>
  );
}
