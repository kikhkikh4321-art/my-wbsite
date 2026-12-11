import { Calculator, Compass, Database, Info, Search, Utensils } from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import { ActiveTab, Language } from '../types/nutrition';

interface NotFoundViewProps {
  lang: Language;
  onNavigate: (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table' | 'admin';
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
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] text-[var(--mz-primary)]">
        <Compass className="h-6 w-6" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--mz-primary)]">
          404 · {tr('Page Not Found', 'Page Introuvable', 'الصفحة غير موجودة')}
        </p>
        <h1 className="font-display text-3xl font-semibold text-[var(--mz-ink-strong)]">
          {tr(
            'This MIZANUTRA route does not exist',
            'Cette adresse MIZANUTRA est introuvable',
            'هذا المسار غير متوفر في منصة MIZANUTRA'
          )}
        </h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--mz-muted)]">
          {tr(
            'The requested resource may have moved or the URL was mistyped. Use the links below or open Global Search to find any Algerian dish, nutrient table, or clinical calculator.',
            'La page demandée n’existe pas ou a été déplacée. Utilisez les raccourcis ci-dessous ou la recherche globale.',
            'قد يكون الرابط غير صحيح أو تم نقله. استخدم الروابط التالية أو البحث الشامل للوصول إلى الأطباق والحاسبات.'
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('dishes')}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
        >
          <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.navDishes}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('database', { databaseSubMode: 'table' })}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
        >
          <Database className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>{t.navDatabase}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('calculators')}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
        >
          <Calculator className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>{t.navCalculators}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('about')}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
        >
          <Info className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>{t.navAbout}</span>
        </button>
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] px-4 py-2 text-xs font-semibold text-[var(--mz-primary)] hover:bg-[var(--mz-surface-hover)]"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.globalSearchLabel}</span>
        </button>
      </div>
    </section>
  );
}
