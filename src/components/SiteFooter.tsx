import { ArrowLeftRight, BookOpen, Calculator, ClipboardCheck, Database, HeartPulse, Info, Mail, Utensils } from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import { ActiveTab, Language } from '../types/nutrition';
import { ONBOARDING_COPY } from '../utils/onboarding';
import { MizanLogoMark } from './MizanLogoMark';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';

interface SiteFooterProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onNavigate: (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
      legalTab?: 'privacy' | 'terms';
    }
  ) => void;
  experienceLabel?: string;
  onChangeExperience?: () => void;
  conditionGuidesEnabled?: boolean;
  onNavigateToContact?: () => void;
}

export function SiteFooter({
  lang,
  onChangeLang,
  onNavigate,
  experienceLabel,
  onChangeExperience,
  conditionGuidesEnabled = true,
  onNavigateToContact,
}: SiteFooterProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  return (
    <footer className="no-print border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
      <div className="mx-auto max-w-[1260px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="space-y-4 lg:col-span-4">
            <div className="flex items-center gap-2.5">
              <MizanLogoMark className="h-8 w-8 shrink-0" />
              <div>
                <p className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
                  {t.brandName}
                </p>
                <p className="text-xs font-medium text-[var(--accent-primary)]">{t.brandTagline}</p>
              </div>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
              {tr(
                'A nutrition education platform combining documented Algerian culinary composition, raw-to-cooked food data, 12 reference equations, and documented references.',
                'Plateforme d’éducation nutritionnelle dédiée à la composition des plats algériens, aux tables cru/cuit, à 12 calculateurs et aux références documentées.',
                'منصة للتثقيف الغذائي تجمع بين تركيب الأطباق الجزائرية المسجّلة، والفصل بين النيء والمطبوخ، و12 حاسبة تغذوية، ومراجع علمية.'
              )}
            </p>
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              {t.nonExhaustiveNotice}
            </p>
            <p className="border-t border-[var(--border-hairline)] pt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
              {t.dataSourceNote}
            </p>
          </div>

          {/* Navigation Links */}
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-xs font-semibold tracking-wide text-[var(--mz-subtle)]">
              {tr('Platform Navigation', 'Navigation', 'أقسام المنصة')}
            </h2>
            <ul className="space-y-2.5 text-xs font-medium text-[var(--mz-ink)]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('dishes')}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <Utensils className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>{t.navDishes}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('database', { databaseSubMode: 'table' })}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <Database className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>{t.navDatabase}</span>
                </button>
              </li>
              {conditionGuidesEnabled && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('conditions')}
                    className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                  >
                    <HeartPulse className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                    <span>{tr('Condition Dietary Guides', 'Guides par Pathologie', 'أدلة الأمراض الغذائية')}</span>
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('calculators')}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <Calculator className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>{t.navCalculators}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('builder_compare', { builderMode: 'builder' })}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{t.primaryCtaBuilder}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('builder_compare', { builderMode: 'compare' })}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{tr('Comparison Lab', 'Comparateur', 'مختبر المقارنة')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('diary')}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{tr('Daily Meal Diary', 'Journal Alimentaire', 'مفكرة الوجبات')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('ramadan')}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{tr('Ramadan Clinical Guide', 'Guide Ramadan', 'تغذية رمضان')}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Scientific Resources & About */}
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-xs font-semibold tracking-wide text-[var(--mz-subtle)]">
              {tr('Scientific Resources & About', 'Ressources & À propos', 'المصادر العلمية والتعريف')}
            </h2>
            <ul className="space-y-2.5 text-xs font-medium text-[var(--mz-ink)]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('library_cms', { librarySubMode: 'library' })}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>
                    {tr(
                      'Scientific Library (WHO, FAO, KDIGO, EFSA)',
                      'Bibliothèque Scientifique',
                      'المكتبة العلمية'
                    )}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('library_cms', { librarySubMode: 'cms' })}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{tr('Articles & Student Lessons', 'Articles & Cours', 'المقالات والدروس')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('quality')}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>{tr('Data Quality & Reviewers', 'Qualité & Réviseurs', 'جودة البيانات والمراجعون')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <Info className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>{tr('About MIZANUTRA', 'À propos de MIZANUTRA', 'حول MIZANUTRA')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy', { legalTab: 'privacy' })}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{tr('Privacy Policy (Law 18-07)', 'Confidentialité (Loi 18-07)', 'سياسة الخصوصية (قانون 18-07)')}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy', { legalTab: 'terms' })}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{tr('Terms & Clinical Scope', 'Conditions & Cadre Clinique', 'شروط الاستخدام والضوابط')}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Contact, Language & Experience */}
          <div className="space-y-4 lg:col-span-2">
            <div className="space-y-2">
              <h2 className="text-xs font-semibold tracking-wide text-[var(--mz-subtle)]">
                {tr('Contact & Corrections', 'Contact & Contributions', 'التواصل والتصحيح')}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'Content is updated by the site owner. Share suggestions via the Contact page.',
                  'Le contenu est mis à jour par le propriétaire du site. Suggestions via la page Contact.',
                  'يتم تحديث المحتوى من طرف مالك الموقع. يمكنك مشاركة الملاحظات عبر صفحة التواصل.'
                )}
              </p>
              <a
                href="mailto:addikadi007@gmail.com"
                className="inline-flex max-w-full flex-col items-start gap-0.5 text-xs font-semibold text-[var(--mz-primary)] underline-offset-2 hover:underline"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{tr('Contact:', 'Contact :', 'للتواصل:')}</span>
                </span>
                <span dir="ltr" className="text-[11px] whitespace-nowrap">
                  addikadi007@gmail.com
                </span>
              </a>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="footer-contact-link"
                  onClick={() => (onNavigateToContact ? onNavigateToContact() : onNavigate('about'))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-primary)] hover:border-[var(--mz-primary)] hover:bg-[var(--mz-primary-soft)]"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tr('Contact Page', 'Formulaire de Contact', 'صفحة التواصل')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('quality')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)]"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>{tr('Data Quality', 'Qualité des Données', 'جودة البيانات')}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--mz-subtle)]">
                {tr('Language', 'Langue', 'اللغة')}
              </p>
              <div
                role="group"
                aria-label="Footer language selector"
                className="inline-flex items-center rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
              >
                {(['en', 'fr', 'ar'] as Language[]).map((code) => {
                  const active = lang === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onChangeLang(code)}
                      aria-pressed={active}
                      className={`shrink-0 cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                        active
                          ? 'bg-[var(--mz-surface)] text-[var(--mz-primary)] shadow-xs'
                          : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {onChangeExperience && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--mz-subtle)]">
                  {pickText(ONBOARDING_COPY.switcherPrefix, lang)}
                </p>
                {experienceLabel && (
                  <p className="text-xs font-medium text-[var(--mz-ink-strong)]">
                    {experienceLabel}
                  </p>
                )}
                <button
                  type="button"
                  data-testid="footer-change-experience"
                  onClick={onChangeExperience}
                  title={pickText(ONBOARDING_COPY.switcherTooltip, lang)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--mz-primary)] underline-offset-4 hover:text-[var(--mz-primary-hover)] hover:underline"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{pickText(ONBOARDING_COPY.switcherAction, lang)}</span>
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="mt-8">
          <MedicalDisclaimerBanner lang={lang} compact />
        </div>
      </div>

      {/* Discreet Institutional Colophon */}
      <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
        <div className="mx-auto flex max-w-[1260px] flex-col gap-2 px-4 py-3.5 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="font-medium text-[var(--text-primary)]">
            MIZANUTRA · {t.brandTagline}
          </p>
          <p>
            {lang === 'ar'
              ? 'بمبادرة من عدي عبدالقادر معتصم'
              : 'Initiated by Addi Abdelkader Mouatassim'}
          </p>
        </div>
      </div>
    </footer>
  );
}
