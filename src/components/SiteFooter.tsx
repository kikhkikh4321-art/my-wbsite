import { ArrowLeftRight, BookOpen, Calculator, ClipboardCheck, Database, Flag, HeartPulse, Info, Mail, Utensils } from 'lucide-react';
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
      databaseSubMode?: 'table' | 'admin';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
      authMode?: 'login' | 'signup';
      legalTab?: 'privacy' | 'terms';
    }
  ) => void;
  experienceLabel?: string;
  onChangeExperience?: () => void;
  conditionGuidesEnabled?: boolean;
}

export function SiteFooter({
  lang,
  onChangeLang,
  onNavigate,
  experienceLabel,
  onChangeExperience,
  conditionGuidesEnabled = true,
}: SiteFooterProps) {
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  return (
    <footer className="no-print border-t border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-ink)]">
      <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="space-y-4 lg:col-span-4">
            <div className="flex items-center gap-2.5">
              <MizanLogoMark className="h-8 w-8 shrink-0" />
              <div>
                <p className="font-display text-base font-bold tracking-tight text-[var(--mz-ink-strong)]">
                  {t.brandName}
                </p>
                <p className="text-xs font-medium text-[var(--mz-primary)]">{t.brandTagline}</p>
              </div>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'An educational and clinical nutrition platform combining documented Algerian culinary composition, raw-to-cooked food data, 12 reference equations, and traceable scientific sources.',
                'Plateforme éducative et clinique dédiée à la composition nutritionnelle des plats algériens, aux tables cru/cuit, à 12 calculateurs et aux sources scientifiques traçables.',
                'منصة تعليمية وسريرية تجمع بين موسوعة تركيب الأطباق الجزائرية، الفرز العلمي بين النيء والمطبوخ، 12 حاسبة تغذوية، ومراجع علمية موثقة.'
              )}
            </p>
            <p className="text-[11px] leading-relaxed text-[var(--mz-subtle)]">
              {t.nonExhaustiveNotice}
            </p>
            <p className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-[11px] font-medium leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Read-only edition: public sign-up is disabled and nothing you enter is saved on the server.',
                'Édition en lecture seule : l’inscription est désactivée et rien n’est enregistré sur le serveur.',
                'نسخة للقراءة فقط: التسجيل العام معطّل ولا يتم حفظ أي بيانات تدخلها على الخادم.'
              )}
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
                      'المكتبة العلمية الموثقة'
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
                  onClick={() => onNavigate('admin')}
                  className="inline-flex cursor-pointer items-center gap-2 hover:text-[var(--mz-primary)] hover:underline"
                >
                  <span>{t.openEncyclopediaAdmin}</span>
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
                  'Submit recipe variants, lab composition data, or editorial feedback.',
                  'Proposer une variante régionale ou une correction scientifique.',
                  'اقترح تنويعاً جهوياً أو تصحيحاً علمياً موثقاً.'
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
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
                  <Flag className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  <span>{tr('Report Error', 'Signaler Erreur', 'إبلاغ عن خطأ')}</span>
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
      <div className="border-t border-[var(--mz-border)] bg-[var(--mz-surface-subtle)]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-2 px-4 py-3.5 text-xs text-[var(--mz-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-[var(--mz-ink-strong)]">
            MIZANUTRA · {t.brandTagline} (v1.0.1)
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
