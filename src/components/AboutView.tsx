import { useEffect, useRef, useState } from 'react';
import { BookOpen, Database, FlaskConical, Globe, GraduationCap, Mail, Scale, Send, ShieldCheck, Users } from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import { CIQUAL_CREDIT_TEXT, CIQUAL_SOURCE_DOI } from '../types/ciqual';
import { DISEASE_GUIDE_IDS } from '../types/diseaseGuides';
import { ActiveTab, EncyclopediaStats, Language } from '../types/nutrition';
import {
  CONTACT_MESSAGE_MAX_LENGTH,
  ContactTopic,
  ContactValidationErrorCode,
  getContactValidationMessage,
  submitContactToWeb3Forms,
  validateContactInput,
} from '../utils/contactForm';
import { CALCULATOR_COUNT } from './CalculatorsView';

interface AboutViewProps {
  lang: Language;
  stats: EncyclopediaStats;
  dishCount?: number;
  curatedFoodCount?: number;
  ciqualFoodCount?: number;
  onNavigate: (
    tab: ActiveTab,
    sub?: {
      databaseSubMode?: 'table';
      builderMode?: 'builder' | 'compare';
      librarySubMode?: 'library' | 'cms';
    }
  ) => void;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
  conditionGuidesEnabled?: boolean;
}

export function AboutView({
  lang,
  stats,
  dishCount,
  curatedFoodCount,
  ciqualFoodCount = 0,
  onNavigate,
  onNotify,
  conditionGuidesEnabled = true,
}: AboutViewProps) {
  const displayDishCount =
    typeof dishCount === 'number' ? dishCount : stats.existingDishesPreserved;
  const displayCuratedFoodCount =
    typeof curatedFoodCount === 'number'
      ? curatedFoodCount
      : Math.max(0, stats.totalCatalogCount - displayDishCount);
  const displayFoodCount = displayCuratedFoodCount + ciqualFoodCount;
  const t = UI_TEXT[lang];
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [topic, setTopic] = useState<ContactTopic>('recipe_variant');
  const [referenceLink, setReferenceLink] = useState('');
  const [message, setMessage] = useState('');
  const [botcheck, setBotcheck] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<ContactValidationErrorCode | null>(null);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);

  const displayedFormError = formErrorCode
    ? getContactValidationMessage(formErrorCode, lang)
    : formError;

  useEffect(() => {
    if (displayedFormError && errorBannerRef.current) {
      errorBannerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [displayedFormError]);

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validation = validateContactInput({
      name: senderName,
      email: senderEmail,
      message,
    });
    if (!validation.valid && validation.errorCode) {
      const err = getContactValidationMessage(validation.errorCode, lang);
      setSubmitted(false);
      setFormErrorCode(validation.errorCode);
      setFormError(null);
      onNotify?.('error', err);
      return;
    }

    setFormErrorCode(null);
    setFormError(null);
    setSubmitted(false);
    setIsSubmitting(true);

    try {
      const result = await submitContactToWeb3Forms({
        name: senderName,
        email: senderEmail,
        topic,
        reference: referenceLink,
        message,
        botcheck,
      });

      if (result.success) {
        setSubmitted(true);
        onNotify?.(
          'success',
          tr(
            'Your message has been sent to the site owner. Thank you for contributing to MIZANUTRA.',
            'Votre message a été envoyé au propriétaire du site. Merci pour votre contribution à MIZANUTRA.',
            'تم إرسال رسالتك إلى مالك الموقع بنجاح. شكراً لمساهمتك في MIZANUTRA.'
          )
        );
        setSenderName('');
        setSenderEmail('');
        setReferenceLink('');
        setMessage('');
        setBotcheck(false);
      } else {
        const err = tr(
          'Unable to send your message right now. Please try again — your text has been preserved.',
          'Impossible d’envoyer votre message pour le moment. Veuillez réessayer — votre texte a été conservé.',
          'تعذر إرسال رسالتك حالياً. يرجى المحاولة مجدداً — تم الاحتفاظ بنصك دون تغيير.'
        );
        setFormError(err);
        onNotify?.('error', err);
      }
    } catch {
      const err = tr(
        'Unable to send your message right now. Please check your connection and try again — your text has been preserved.',
        'Impossible d’envoyer votre message pour le moment. Vérifiez votre connexion et réessayez — votre texte a été conservé.',
        'تعذر إرسال رسالتك حالياً. يرجى التحقق من الاتصال والمحاولة مجدداً — تم الاحتفاظ بنصك دون تغيير.'
      );
      setFormError(err);
      onNotify?.('error', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mz-animate-in space-y-12">
      {/* Editorial Header */}
      <section className="mz-card p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
            <Scale className="h-4 w-4" aria-hidden="true" />
            <span>{t.brandName} · {t.brandTagline}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--mz-ink-strong)] sm:text-4xl">
            {tr(
              'Scientific Clarity for Algerian Culinary Heritage & Clinical Nutrition',
              'Clarté Scientifique pour le Patrimoine Culinaire Algérien et la Nutrition Clinique',
              'دقة علمية للتراث الغذائي الجزائري والتغذية السريرية'
            )}
          </h1>
          <p className="text-base leading-relaxed text-[var(--mz-muted)]">
            {tr(
              `MIZANUTRA is an educational and scientific nutrition platform uniting documented Algerian dishes, raw and cooked food composition tables, ${CALCULATOR_COUNT} evidence-based calculators, and traceable international clinical references in Arabic, French, and English.`,
              `MIZANUTRA est une plateforme éducative et scientifique réunissant la composition des plats algériens documentés, des tables cru/cuit, ${CALCULATOR_COUNT} calculateurs validés et des références cliniques internationales en arabe, français et anglais.`,
              `MIZANUTRA منصة علمية وتعليمية تجمع بين موسوعة الأطباق الجزائرية المسجّلة، وجداول الأغذية النيئة والمطبوخة، و${CALCULATOR_COUNT} حاسبة تغذوية، ومراجع علمية دولية مذكورة المصدر باللغات العربية والفرنسية والإنجليزية.`
            )}
          </p>

          <dl
            data-testid="about-stat-cards"
            className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[var(--mz-border)] pt-6 sm:grid-cols-5"
          >
            <div>
              <dd className="font-mono text-2xl font-bold leading-none tabular-nums text-[var(--mz-primary)]">
                {displayDishCount}
              </dd>
              <dt className="mt-1.5 text-xs text-[var(--mz-subtle)]">{tr('Dishes', 'Plats', 'طبقاً')}</dt>
            </div>
            <div>
              <dd className="font-mono text-2xl font-bold leading-none tabular-nums text-[var(--mz-ink-strong)]">
                {displayFoodCount.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}
              </dd>
              <dt className="mt-1.5 text-xs text-[var(--mz-subtle)]">
                {tr('Foods', 'Aliments', 'غذاءً')}
                {displayFoodCount > displayCuratedFoodCount && (
                  <span className="mt-0.5 block text-[10px] font-normal text-[var(--mz-subtle)]">
                    {tr(
                      `${displayCuratedFoodCount} curated + Ciqual`,
                      `${displayCuratedFoodCount} sélectionnés + Ciqual`,
                      `${displayCuratedFoodCount} منتقاة + Ciqual`
                    )}
                  </span>
                )}
              </dt>
            </div>
            <div>
              <dd className="font-mono text-2xl font-bold leading-none tabular-nums text-[var(--mz-ink-strong)]">
                {CALCULATOR_COUNT}
              </dd>
              <dt className="mt-1.5 text-xs text-[var(--mz-subtle)]">
                {tr('Nutrition Calculators', 'Calculateurs nutritionnels', 'حاسبات التغذية')}
              </dt>
            </div>
            <div>
              <dd className="font-mono text-2xl font-bold leading-none tabular-nums text-[var(--mz-ink-strong)]">
                {DISEASE_GUIDE_IDS.length}
              </dd>
              <dt className="mt-1.5 text-xs text-[var(--mz-subtle)]">
                {tr('Condition Guides', 'Guides par Pathologie', 'أدلة الأمراض')}
              </dt>
            </div>
            <div>
              <dd className="font-mono text-xl font-bold leading-none whitespace-nowrap text-[var(--mz-ink-strong)] sm:text-2xl">
                AR · FR · EN
              </dd>
              <dt className="mt-1.5 text-xs text-[var(--mz-subtle)]">{tr('Languages', 'Langues', 'اللغات')}</dt>
            </div>
          </dl>
        </div>
      </section>

      {/* Three Audiences */}
      <section className="space-y-5">
        <div className="border-b border-[var(--mz-border)] pb-3">
          <h2 className="font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
            {tr('Who MIZANUTRA Serves', 'À qui s’adresse MIZANUTRA', 'الفئات المستفيدة من المنصة')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <article className="mz-card p-6 space-y-3">
            <Users className="h-5 w-5 text-[var(--mz-primary)]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
              {tr('General Public & Families', 'Grand Public & Familles', 'الجمهور العام والعائلات')}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Understand energy, sodium, fiber, sugar, and lipid balance across familiar Algerian meals—without restrictive rules or sweeping "good vs. bad food" labels.',
                'Comprendre l’apport en énergie, sodium, fibres, sucres et lipides des plats algériens du quotidien, sans étiquettes binaires ni interdits absolus.',
                'فهم القيمة الغذائية للأطباق الجزائرية اليومية من طاقة وصوديوم وألياف وسكريات ودهون بأسلوب مبسط بعيد عن الأحكام المطلقة.'
              )}
            </p>
          </article>

          <article className="mz-card p-6 space-y-3">
            <GraduationCap className="h-5 w-5 text-[var(--mz-primary)]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
              {tr('Nutrition Students', 'Étudiants en Nutrition', 'طلبة التغذية وعلوم الأغذية')}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Explore raw-to-cooked yield effects, Atwater energy breakdowns, clinical equations with documented limitations, and a structured educational CMS.',
                'Explorer l’effet de la cuisson (cru vs cuit), les calculs d’Atwater, les équations cliniques avec leurs limites et des cours structurés.',
                'التعمق في الفروق بين الأغذية النيئة والمطبوخة، ومعادلات التغذية السريرية وقيودها المنهجية مع دروس مخصصة للطلبة.'
              )}
            </p>
          </article>

          <article className="mz-card p-6 space-y-3">
            <ShieldCheck className="h-5 w-5 text-[var(--mz-primary)]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
              {tr('Healthcare Professionals', 'Professionnels de Santé', 'المختصون في الرعاية الصحية')}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Support culturally relevant counseling for diabetes, hypertension, cardiovascular care, obesity, and CKD with transparent provenance and printable recipe reports.',
                'Accompagner les patients (diabète, HTA, cardio, obésité, MRC) avec des données culturellement adaptées, sourcées et imprimables.',
                'دعم التثقيف الغذائي لمرضى السكري وارتفاع الضغط والقلب والسمنة والكلى ببيانات شفافة وتقارير قابلة للطباعة.'
              )}
            </p>
          </article>
        </div>
      </section>

      {/* Scientific Methodology & Reliability Policy */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="mz-card p-6 space-y-4 lg:col-span-7">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <span>{tr('Scientific Methodology & Data Policy', 'Méthodologie & Politique des Données', 'المنهجية العلمية وسياسة البيانات')}</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
            {tr('Transparency Over Approximation', 'Transparence et Rigueur Analytique', 'الشفافية والدقة المنهجية')}
          </h2>

          <ul className="space-y-3 text-sm leading-relaxed text-[var(--mz-muted)]">
            <li>
              <strong className="text-[var(--mz-ink-strong)]">{tr('1. Explicit Data Provenance:', '1. Traçabilité explicite :', '1. توثيق مصدر البيانات:')}</strong>{' '}
              {tr(
                'Every record is tagged as Reference Table (USDA FDC / ANSES CIQUAL), Lab Measured (Algerian sample assay — counts live on the Data Quality page), Ingredient Calculated (weighed recipes), Estimated Value, or Research in Progress (provisional numbers hidden as Unavailable). Records remain marked "Not yet expert-reviewed" until signed off by a listed human reviewer, and added-salt sodium varies widely across households and restaurants.',
                'Chaque fiche distingue Table de Référence (USDA FDC / ANSES CIQUAL), Mesure en Labo (échantillon algérien — compteur en direct sur la page Qualité), Calcul sur recette pesée, Valeur Estimée et Recherche en Cours (valeurs affichées Non disponible). Les fiches restent « Pas encore révisé par un expert » sans validation nominative, et le sodium dépend fortement du sel ajouté.',
                'يميز كل سجل بوضوح بين الجدول المرجعي (USDA FDC / ANSES CIQUAL)، والقياس المخبري لعينة جزائرية (تظهر أرقامه الحية في صفحة جودة البيانات)، والحساب من المكونات الموزونة، والقيم التقديرية، والبحث قيد الإجراء (تُخفى أرقامه كـ«غير متوفر»). تبقى السجلات «لم تُراجع من قِبل خبير بعد» حتى اعتمادها من مراجع موثق، كما يختلف الصوديوم حسب الملح المضاف.'
              )}
            </li>
            <li>
              <strong className="text-[var(--mz-ink-strong)]">{tr('2. Unavailable Never Means Zero:', '2. Non disponible ≠ Zéro :', '2. غير متوفر لا يعني صفراً:')}</strong>{' '}
              {tr(
                'Missing micronutrients (such as potassium or phosphorus on unassayed artisanal cheeses) remain strictly marked "Unavailable" and are never coerced to 0.',
                'Les nutriments non dosés restent strictement affichés « Non disponible » et ne sont jamais forcés à zéro.',
                'القيم غير المتوفرة في المصادر المرجعية تبقى ظاهرة كـ«غير متوفر» ولا تُستبدل أبداً بالصفر.'
              )}
            </li>
            <li>
              <strong className="text-[var(--mz-ink-strong)]">{tr('3. Raw vs. Cooked Separation:', '3. Séparation Cru / Cuit :', '3. الفصل بين النيء والمطبوخ:')}</strong>{' '}
              {tr(
                'Hydration and cooking yield alter energy density significantly (e.g., dry durum semolina vs. steamed couscous). Both states are tracked separately.',
                'L’hydratation modifie fortement la densité énergétique (semoule crue vs couscous cuit) ; les deux états restent distincts.',
                'تغيّر الرطوبة والطهي الكثافة الطاقوية (مثل السميد الجاف مقابل الكسكس المطهو)، لذا يُفصل كل منهما بدقة.'
              )}
            </li>
            <li>
              <strong className="text-[var(--mz-ink-strong)]">{tr('4. Regional & Non-Exhaustive Honesty:', '4. Variations régionales & non-exhaustivité :', '4. الأمانة الجهوية والانفتاح المستمر:')}</strong>{' '}
              {tr(
                'Algerian cuisine varies widely across wilayas and households. MIZANUTRA documents regional variants carefully and avoids assigning origins without verifiable evidence.',
                'La cuisine algérienne varie selon les régions et les familles. La plateforme documente les variantes sans attribuer d’origine sans preuve.',
                'تتنوع الوصفات الجزائرية حسب المناطق والعائلات، لذا نوثق التنويعات الجهوية دون إسناد أصل جهوي بلا سند موثق.'
              )}
            </li>
          </ul>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Multilingual & Initiator Card */}
          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-accent-soft)] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>{tr('Multilingual Identity', 'Identité Trilingue', 'الهوية متعددة اللغات')}</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Full interface, food names, transliteration aliases, and clinical guidance operate seamlessly in English, French, and Right-to-Left Arabic.',
                'Interface complète, noms culinaires, synonymes de translittération et notes cliniques disponibles en anglais, français et arabe (RTL).',
                'واجهة كاملة وتسميات للأطباق وملاحظات تغذوية باللغات العربية (من اليمين لليسار) والفرنسية والإنجليزية.'
              )}
            </p>
            <div className="border-t border-[var(--mz-border)] pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-subtle)]">
                {tr('Platform Initiation', 'Initiative du Projet', 'مبادرة المنصة')}
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
                {tr(
                  'Initiated by Addi Abdelkader Mouatassim',
                  'Initié par Addi Abdelkader Mouatassim',
                  'بمبادرة من عدي عبدالقادر معتصم'
                )}
              </p>
            </div>
          </div>

          {/* Direct Links */}
          <div className="mz-card p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--mz-ink-strong)]">
              {tr('Explore Scientific Modules', 'Accès Rapide aux Modules', 'استكشف وحدات المنصة')}
            </h3>
            <div className="flex flex-col gap-2">
              {conditionGuidesEnabled && (
                <button
                  type="button"
                  onClick={() => onNavigate('conditions')}
                  className="inline-flex items-center justify-between rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                    {tr('Condition Dietary Guides', 'Guides par Pathologie', 'أدلة الأمراض الغذائية')}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('library_cms', { librarySubMode: 'library' })}
                className="inline-flex items-center justify-between rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  {t.navLibraryCms}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('database', { databaseSubMode: 'table' })}
                className="inline-flex items-center justify-between rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
              >
                <span className="inline-flex items-center gap-2">
                  <Database className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                  {t.navDatabase}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Ciqual 2025 License & Credit */}
      <section data-testid="about-ciqual-credit" className="mz-card p-6 space-y-2 border-[var(--mz-primary-border)]">
        <h2 className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
          {tr(
            'Reference Food Composition Data — Ciqual 2025',
            'Données de Référence — Ciqual 2025',
            'البيانات المرجعية لتركيب الأغذية — Ciqual 2025'
          )}
        </h2>
        <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
          {(() => {
            const [before, after] = CIQUAL_CREDIT_TEXT[lang].split(CIQUAL_SOURCE_DOI);
            return (
              <>
                {before}
                <a
                  href={CIQUAL_SOURCE_DOI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--mz-primary)] hover:underline"
                >
                  {CIQUAL_SOURCE_DOI}
                </a>
                {after}
              </>
            );
          })()}
        </p>
      </section>

      {/* Contact & Scientific Correction Form */}
      <section id="contact-form" className="mz-card scroll-mt-24 p-6 sm:p-8">
        <div className="max-w-2xl space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>{tr('Contact & Scientific Contributions', 'Contact & Contributions', 'التواصل والمساهمات العلمية')}</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
              {tr('Submit Feedback or Regional Data', 'Soumettre une Remarque ou Variante Régionale', 'إرسال ملاحظة أو بيانات موثقة')}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
              {t.dataSourceNote}{' '}
              {tr(
                'Messages submitted through this form are sent to the site owner. Share documented regional variations or scientific references.',
                'Les messages envoyés via ce formulaire sont transmis au propriétaire du site. Partagez vos variantes régionales ou références scientifiques.',
                'تُرسل الرسائل المقدمة عبر هذا النموذج إلى مالك الموقع. شارك التنويعات الجهوية الموثقة أو المراجع العلمية.'
              )}
            </p>
            <p className="pt-1 text-sm">
              <a
                href="mailto:addikadi007@gmail.com"
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--mz-primary)] underline underline-offset-2 hover:opacity-80"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {tr('Contact:', 'Contact :', 'للتواصل:')}{' '}
                  <span dir="ltr">addikadi007@gmail.com</span>
                </span>
              </a>
            </p>
          </div>

          <form onSubmit={handleSubmitContact} noValidate className="space-y-4">
            <input
              type="checkbox"
              name="botcheck"
              checked={botcheck}
              onChange={(e) => setBotcheck(e.target.checked)}
              className="hidden"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Your Name*', 'Votre Nom*', 'الاسم الكامل*')}
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)]"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr(
                    'Your email (so we can reply)*',
                    'Votre e-mail (pour vous répondre)*',
                    'بريدك الإلكتروني (حتى نتمكن من الرد)*'
                  )}
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  dir="ltr"
                  value={senderEmail}
                  onChange={(e) => {
                    setSenderEmail(e.target.value);
                    if (formErrorCode === 'invalid_email') {
                      setFormErrorCode(null);
                    }
                  }}
                  aria-invalid={formErrorCode === 'invalid_email'}
                  placeholder={tr('name@example.com', 'nom@exemple.com', 'name@example.com')}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-topic" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Submission Topic', 'Objet', 'موضوع المراسلة')}
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value as typeof topic)}
                className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)]"
              >
                <option value="recipe_variant">{tr('Regional Dish Variation', 'Variante Régionale de Plat', 'تنويع جهوي لطبق')}</option>
                <option value="lab_correction">{tr('Laboratory / Composition Data', 'Données de Composition / Labo', 'بيانات تركيب مخبرية')}</option>
                <option value="general_feedback">{tr('Platform / Translation Feedback', 'Retour Plateforme / Traduction', 'ملاحظات عامة أو لغوية')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="contact-ref" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Reference / Dish Name (Optional)', 'Référence / Nom du Plat (Optionnel)', 'المرجع أو اسم الطبق (اختياري)')}
              </label>
              <input
                id="contact-ref"
                type="text"
                value={referenceLink}
                onChange={(e) => setReferenceLink(e.target.value)}
                placeholder={tr('e.g. CIQUAL table, USDA ID, or Wilaya recipe note', 'ex. table CIQUAL, référence USDA...', 'مثال: مرجع علمي أو اسم طبق')}
                className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm text-[var(--mz-ink-strong)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="contact-msg" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Details*', 'Détails*', 'التفاصيل*')}
                </label>
                <span className="font-mono text-[11px] tabular-nums text-[var(--mz-subtle)]">
                  {message.length} / {CONTACT_MESSAGE_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="contact-msg"
                rows={4}
                maxLength={CONTACT_MESSAGE_MAX_LENGTH}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm leading-relaxed text-[var(--mz-ink-strong)]"
              />
            </div>

            {displayedFormError && (
              <div
                ref={errorBannerRef}
                role="alert"
                data-testid="contact-form-error"
                className="rounded-md border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
              >
                {displayedFormError}
              </div>
            )}

            {submitted && (
              <div role="status" className="rounded-md border border-[var(--mz-primary-border)] bg-[var(--mz-surface-subtle)] p-3 text-xs font-medium text-[var(--mz-primary)]">
                {tr(
                  'Your message has been sent to the site owner. Thank you for helping keep MIZANUTRA accurate and culturally grounded.',
                  'Votre message a été envoyé au propriétaire du site. Merci pour votre aide à la précision de MIZANUTRA.',
                  'تم إرسال رسالتك إلى مالك الموقع بنجاح. شكراً لمساهمتك في دقة منصة MIZANUTRA.'
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[var(--mz-btn-primary)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isSubmitting
                  ? tr('Sending...', 'Envoi en cours...', 'جارٍ الإرسال...')
                  : tr('Send Contribution Note', 'Envoyer la Note', 'إرسال الملاحظة')}
              </span>
            </button>
          </form>

          <p className="text-xs text-[var(--mz-subtle)]" data-testid="contact-privacy-note">
            {tr(
              'We only use your email to reply to your message.',
              'Nous utilisons uniquement votre e-mail pour répondre à votre message.',
              'نستخدم بريدك الإلكتروني فقط للرد على رسالتك.'
            )}
          </p>
        </div>
      </section>
    </div>
  );
}
