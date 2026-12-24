import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileText,
  Lock,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, Language } from '../types/nutrition';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';

interface PrivacyTermsViewProps {
  lang: Language;
  initialTab?: 'privacy' | 'terms';
  onTabChange?: (next: 'privacy' | 'terms') => void;
  onNavigate: (tab: ActiveTab) => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function PrivacyTermsView({
  lang,
  initialTab = 'privacy',
  onTabChange,
  onNavigate,
  onNotify,
}: PrivacyTermsViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const [activeSubTab, setActiveSubTab] = useState<'privacy' | 'terms'>(initialTab);
  const [clearedLocal, setClearedLocal] = useState(false);

  useEffect(() => {
    setActiveSubTab(initialTab);
  }, [initialTab]);

  const switchTab = (next: 'privacy' | 'terms') => {
    setActiveSubTab(next);
    onTabChange?.(next);
  };

  const handleClearGuestData = () => {
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (
          k &&
          (k.startsWith('mizanutra_local_diary_v1:') ||
            k.startsWith('mizanutra_guest_diary_v1:') ||
            k === 'mizan_saved_recipes')
        ) {
          keysToDelete.push(k);
        }
      }
      keysToDelete.forEach((k) => window.localStorage.removeItem(k));
      setClearedLocal(true);
      onNotify(
        'success',
        tr(
          `Cleared ${keysToDelete.length} locally saved browser record(s).`,
          `${keysToDelete.length} donnée(s) locale(s) effacée(s).`,
          `تم مسح ${keysToDelete.length} سجلات محلية من المتصفح.`
        )
      );
    } catch {
      onNotify(
        'error',
        tr(
          'Unable to modify browser storage in this context.',
          'Impossible de modifier le stockage local.',
          'تعذر تعديل التخزين المحلي في هذا المتصفح.'
        )
      );
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="mz-card relative overflow-hidden p-6 sm:p-8">
        <div className="mz-zellige-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--accent-primary)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'ar' ? (
                  <>
                    حوكمة المعطيات · المطابقة للقانون الجزائري رقم{'\u00A0'}<bdi dir="ltr">18-07</bdi>
                  </>
                ) : lang === 'fr' ? (
                  'Gouvernance des Données · Conformité Loi Algérienne 18-07'
                ) : (
                  'Data Governance · Algerian Law No. 18-07 Compliance'
                )}
              </span>
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--mz-ink-strong)] sm:text-4xl">
              {activeSubTab === 'privacy'
                ? tr(
                    'Privacy Policy & Health Data Protection',
                    'Politique de Confidentialité & Données de Santé',
                    'سياسة الخصوصية وحماية المعطيات الصحية'
                  )
                : tr(
                    'Terms of Use & Scientific Governance',
                    'Conditions d’Utilisation & Gouvernance Scientifique',
                    'شروط الاستخدام والحوكمة العلمية'
                  )}
            </h1>
            <p
              data-testid="legal-last-updated"
              className="text-xs font-medium text-[var(--mz-subtle)]"
            >
              {tr(
                'Last updated: 23 December 2026',
                'Dernière mise à jour : 23 décembre 2026',
                'آخر تحديث: 23 ديسمبر 2026'
              )}
            </p>
            <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
              {activeSubTab === 'privacy'
                ? tr(
                    'Transparent disclosure of how MIZANUTRA processes anthropometric calculator inputs, local browser preferences, meal diaries, and documented references.',
                    'Présentation transparente du traitement des calculs anthropométriques, préférences locales, journaux alimentaires et références documentées.',
                    'توضيح شفاف لكيفية معالجة مدخلات الحاسبات وتفضيلات المتصفح ومفكرة الوجبات والمراجع العلمية المذكورة المصدر.'
                  )
                : tr(
                    'By accessing and using MIZANUTRA, you agree to use its nutrition tables, calculators, recipes, and guides strictly for educational reference, respecting the scope and source rules below.',
                    'En accédant à MIZANUTRA et en l’utilisant, vous acceptez de consulter ses tables nutritionnelles, calculateurs, recettes et guides à titre strictement éducatif, dans le respect des règles ci-dessous.',
                    'بدخولك إلى منصة MIZANUTRA واستخدامها، فإنك توافق على الاستفادة من جداولها الغذائية وحاسباتها ووصفاتها وأدلتها لأغراض التثقيف فقط، وفق الضوابط والمصادر الموضحة أدناه.'
                  )}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={tr('Legal documents', 'Documents légaux', 'الوثائق القانونية')}
            className="inline-flex shrink-0 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'privacy'}
              onClick={() => switchTab('privacy')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold ${
                activeSubTab === 'privacy'
                  ? 'bg-[var(--mz-btn-primary)] text-white'
                  : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
              }`}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tr('Privacy Policy', 'Confidentialité', 'سياسة الخصوصية')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'terms'}
              onClick={() => switchTab('terms')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold ${
                activeSubTab === 'terms'
                  ? 'bg-[var(--mz-btn-primary)] text-white'
                  : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
              }`}
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tr('Terms & Clinical Scope', 'Conditions d’Utilisation', 'شروط الاستخدام')}</span>
            </button>
          </div>
        </div>
      </section>

      {activeSubTab === 'privacy' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="mz-card space-y-5 p-6 lg:col-span-8">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              <FileText className="h-5 w-5 text-[var(--mz-primary)]" aria-hidden="true" />
              <span>
                {lang === 'ar' ? (
                  <>
                    1. المطابقة للقانون الجزائري رقم{'\u00A0'}<bdi dir="ltr">18-07</bdi>{'\u00A0'}المؤرخ في 10 جوان 2018
                  </>
                ) : lang === 'fr' ? (
                  '1. Conformité à la Loi Algérienne n° 18-07 du 10 juin 2018'
                ) : (
                  '1. Algerian Law No. 18-07 (Protection of Natural Persons)'
                )}
              </span>
            </h2>
            <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
              {lang === 'ar' ? (
                <>
                  انسجاماً مع أحكام القانون الجزائري رقم{'\u00A0'}<bdi dir="ltr">18-07</bdi>{'\u00A0'}المتعلق بحماية الأشخاص الطبيعيين في مجال معالجة المعطيات ذات الطابع الشخصي، تلتزم منصة ميزانوترا بمبادئ الموافقة الصريحة وتحديد الغرض وتقليص المعطيات وتأمينها.
                </>
              ) : lang === 'fr' ? (
                'Conformément à la loi algérienne n° 18-07 relative à la protection des personnes physiques dans le traitement des données à caractère personnel (ANPDP), MIZANUTRA applique les principes de consentement explicite, finalité déterminée, minimisation des données et confidentialité.'
              ) : (
                'In alignment with Algerian Law No. 18-07 on the protection of natural persons in the processing of personal data (ANPDP framework), any personal or nutrition-related data processed by MIZANUTRA adheres strictly to informed consent, purpose limitation, strict data minimization, and security safeguards.'
              )}
            </p>

            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'A. Nutrition Calculators (100% Client-Side Processing)',
                    'A. Calculateurs Nutritionnels (Traitement 100 % Local)',
                    'أ. حاسبات التغذية (معالجة محلية 100% داخل المتصفح)'
                  )}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--mz-muted)]">
                  {tr(
                    'Body weight, height, age, biological sex, activity level, pregnancy/lactation indicators, and mineral target calculations are computed strictly inside your browser memory and are NEVER transmitted to or stored on MIZANUTRA servers.',
                    'Les mesures saisies (poids, taille, âge, sexe, activité, besoins rénaux ou métaboliques) sont calculées uniquement dans votre navigateur et ne sont JAMAIS envoyées ni enregistrées sur nos serveurs.',
                    'تُحسب قيم الوزن والطول والعمر والنشاط البدني واحتياجات السعرات والمعادن داخل ذاكرة المتصفح فقط ولا تُرسل أو تُخزّن إطلاقاً على الخادم.'
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'B. Browser-Only Local Storage (Zero Backend)',
                    'B. Stockage Local Navigateur (Sans Serveur)',
                    'ب. التخزين المحلي داخل المتصفح فقط (بدون خادم)'
                  )}
                </h3>
                <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[var(--mz-muted)]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                    <span>
                      {tr(
                        'Language, dark/light theme, onboarding profile choice, recipe builder drafts, and meal diary entries stay strictly in your browser localStorage on this device.',
                        'La langue, le thème, le profil d’accueil, les recettes sauvegardées et le journal alimentaire restent exclusivement dans le stockage local de votre navigateur.',
                        'تبقى تفضيلات اللغة والمظهر وتجربة البداية ومسودات الوصفات ومفكرة الوجبات في التخزين المحلي لمتصفحك على هذا الجهاز فقط.'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                    <span>
                      {tr(
                        'Without an account, there are no backend writes, no advertising trackers, no analytics cookies, and no third-party data sales.',
                        'Sans compte, aucune donnée n’est envoyée à un serveur, aucun traceur publicitaire ni cookie d’analyse n’est utilisé, et aucune donnée n’est revendue.',
                        'دون حساب، لا تُرسل أي بيانات إلى خادم خارجي ولا توجد أدوات تتبع إعلاني أو ملفات تحليل أو بيع للبيانات.'
                      )}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'B2. Optional Account & Meal Diary Cloud Sync (Supabase)',
                    'B2. Compte Optionnel & Synchronisation du Journal (Supabase)',
                    'ب2. الحساب الاختياري ومزامنة مفكرة الوجبات (Supabase)'
                  )}
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--mz-muted)]">
                  <li>
                    <strong className="text-[var(--mz-ink-strong)]">
                      {tr('What is stored: ', 'Données stockées : ', 'ما يُخزَّن: ')}
                    </strong>
                    {tr(
                      'Only your email address and your daily meal diary entries and targets. Nothing else about you is collected or stored.',
                      'Uniquement votre adresse e-mail ainsi que vos entrées et objectifs de journal alimentaire. Aucune autre donnée personnelle n’est collectée.',
                      'عنوان بريدك الإلكتروني وسجلات مفكرة الوجبات اليومية وأهدافك فقط. لا يُجمع أو يُخزَّن أي شيء آخر عنك.'
                    )}
                  </li>
                  <li>
                    <strong className="text-[var(--mz-ink-strong)]">
                      {tr('Where & why: ', 'Où et pourquoi : ', 'أين ولماذا: ')}
                    </strong>
                    {tr(
                      'Stored on Supabase servers solely to authenticate your optional account and sync your meal diary across your devices. No analytics or advertising trackers are used.',
                      'Stockées sur les serveurs Supabase uniquement pour authentifier votre compte optionnel et synchroniser votre journal entre vos appareils. Aucun traceur ni outil d’analyse n’est utilisé.',
                      'تُخزَّن على خوادم Supabase فقط لتأكيد هويتك في حسابك الاختياري ومزامنة مفكرة وجباتك بين أجهزتك، دون أي تحليلات أو أدوات تتبع.'
                    )}
                  </li>
                  <li>
                    <strong className="text-[var(--mz-ink-strong)]">
                      {tr('Sensitive health-related data: ', 'Données sensibles de santé : ', 'بيانات صحية حساسة: ')}
                    </strong>
                    {tr(
                      'Meal logs and nutrition targets can reflect personal health habits and should be treated as sensitive data. Cloud sync is optional and requires your explicit consent before creating an account.',
                      'Vos repas et objectifs nutritionnels peuvent refléter des informations liées à votre santé et sont considérés comme des données sensibles. La synchronisation est optionnelle et nécessite votre consentement explicite lors de l’inscription.',
                      'قد تعكس سجلات الوجبات والأهداف الغذائية معلومات مرتبطة بصحتك، لذا تُعامل كبيانات حساسة. المزامنة اختيارية وتستلزم موافقتك الصريحة قبل إنشاء الحساب.'
                    )}
                  </li>
                  <li>
                    <strong className="text-[var(--mz-ink-strong)]">
                      {tr('How to delete your data: ', 'Comment supprimer vos données : ', 'كيفية حذف بياناتك: ')}
                    </strong>
                    {tr(
                      'Sign in and open the Account page to export your diary as JSON or click "Delete all my diary data" to permanently remove synced rows from Supabase and local copies from this device.',
                      'Connectez-vous et ouvrez la page Compte pour exporter votre journal en JSON ou cliquer sur « Supprimer toutes mes données de journal » afin d’effacer définitivement les données synchronisées sur Supabase et locales.',
                      'سجّل الدخول وافتح صفحة الحساب لتصدير مفكرتك بصيغة JSON أو النقر على «حذف جميع بيانات مفكرتي» لمسح السجلات المتزامنة من Supabase والنسخ المحلية نهائياً.'
                    )}
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'C. Contact Form Submissions (Web3Forms)',
                    'C. Messages du Formulaire de Contact (Web3Forms)',
                    'ج. رسائل نموذج التواصل (Web3Forms)'
                  )}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--mz-muted)]">
                  {tr(
                    'Messages voluntarily submitted through the Contact & Scientific Contributions form (name, topic, optional reference, and message details) are processed by a third-party form service (Web3Forms) solely to deliver your message to the site owner.',
                    'Les messages envoyés volontairement via le formulaire de contact (nom, objet, référence optionnelle et détails) sont traités par un service tiers de formulaire (Web3Forms) uniquement pour être transmis au propriétaire du site.',
                    'تُعالج الرسائل المقدمة طوعاً عبر نموذج التواصل والمساهمات العلمية (الاسم، الموضوع، المرجع الاختياري، والتفاصيل) بواسطة خدمة نماذج خارجية (Web3Forms) فقط لإيصال رسالتك إلى مالك الموقع.'
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'D. Rights of Access, Rectification & Erasure',
                    'D. Droits d’Accès, de Rectification et de Suppression',
                    'د. حقوق الاطلاع والتصحيح والمسح'
                  )}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--mz-muted)]">
                  {tr(
                    'You retain complete control to inspect, modify, print, or delete your logged meals at any time, and to clear local browser entries in one click from this page or request full erasure of submitted contact notes via the Contact page.',
                    'Vous disposez à tout moment du droit de consulter, modifier, imprimer ou supprimer vos entrées alimentaires, d’effacer le stockage local ci-contre, ou de demander la suppression des messages envoyés via la page Contact.',
                    'يمكنك في أي وقت الاطلاع على وجباتك المسجلة أو تعديلها أو طباعتها أو حذفها، ومسح المعطيات المحلية بنقرة واحدة من هذه الصفحة أو طلب حذف الرسائل المرسلة عبر صفحة التواصل.'
                  )}
                </p>
              </div>
            </div>
          </section>

          <aside className="space-y-5 lg:col-span-4">
            <div className="mz-card space-y-4 p-6">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--mz-ink-strong)]">
                <Database className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
                <span>{tr('Your Active Session Status', 'État Actuel de Vos Données', 'حالة المعطيات الحالية')}</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'By default, MIZANUTRA runs in local-only mode: meal diary entries, preferences, and saved recipes stay strictly on this device until you clear them. Syncing to Supabase is strictly optional.',
                  'Par défaut, MIZANUTRA fonctionne en mode local : journal alimentaire, préférences et recettes restent sur cet appareil jusqu’à suppression. La synchronisation Supabase est strictement optionnelle.',
                  'يعمل ميزانوترا افتراضياً بالوضع المحلي: تبقى المفكرة والتفضيلات والوصفات على هذا الجهاز فقط حتى تمسحها. المزامنة عبر Supabase اختيارية تماماً.'
                )}
              </p>

              <button
                type="button"
                onClick={handleClearGuestData}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--mz-high-text)] hover:opacity-90"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {clearedLocal
                    ? tr('Local Diary & Drafts Cleared', 'Données Locales Effacées', 'تم مسح المعطيات المحلية')
                    : tr('Clear Local Diary & Drafts', 'Effacer Journal & Brouillons Locaux', 'مسح المفكرة والوصفات المحلية')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
              >
                {tr('About & Data Source', 'À propos & Sources', 'حول المنصة ومصدر البيانات')}
              </button>
            </div>
          </aside>
        </div>
      ) : (
        <section className="mz-card space-y-5 p-6">
          <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
            {tr(
              'Educational & Clinical Governance Terms',
              'Conditions d’Utilisation & Gouvernance Scientifique',
              'شروط الاستخدام والضوابط السريرية'
            )}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 space-y-2">
              <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                {tr('1. Non-Diagnostic Educational Scope', '1. Portée Éducative Non Diagnostique', '1. نطاق تعليمي غير تشخيصي')}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'MIZANUTRA provides evidence-based nutritional reference estimates, culinary compositions, and standardized clinical equations strictly for education and dietetic decision support. It does not diagnose disease, prescribe medication, or replace care from a licensed physician or registered dietitian.',
                  'MIZANUTRA fournit des estimations compositionnelles et des équations nutritionnelles de référence à but purement éducatif. La plateforme ne remplace ni un diagnostic médical ni le suivi par un diététicien diplômé.',
                  'تقدم منصة ميزانوترا مرجعاً علمياً وحاسبات تغذوية معيارية لأغراض التثقيف والتدريب ومساعدة المختصين، ولا تُعد تشخيصاً طبياً ولا تغني عن استشارة الطبيب أو أخصائي التغذية.'
                )}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 space-y-2">
              <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                {tr('2. Unavailable Nutrient Integrity Policy', '2. Intégrité des Valeurs « Non disponibles »', '2. سياسة القيم غير المتوفرة')}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'Unmeasured or unverified nutrients are strictly preserved as null ("Unavailable") and never fabricated or coerced to 0. Laboratory-measured sources, recipe calculations, and culinary estimates are visibly distinguished with provenance badges.',
                  'Tout nutriment non mesuré reste strictement nul (« Non disponible ») et n’est jamais affiché comme 0. Chaque fiche distingue clairement mesures de laboratoire, calculs par ingrédients et estimations.',
                  'أي عنصر غذائي غير مقاس يبقى مسجلاً كـ «غير متوفر» ولا يُستبدل أبداً بالصفر، مع تمييز واضح بين القياس المخبري والحساب بالمكونات والتقدير العلمي.'
                )}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 space-y-2">
              <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                {tr('3. Regional Recipe Variability', '3. Variabilité Culinaire Régionale', '3. التنوع الجهوي للوصفات')}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'Traditional Algerian home preparations vary significantly across wilayas and households (added salt, smen, olive oil, meat cuts, broth dilution). Use the Recipe Builder or Household Measure selector when higher precision is clinically required.',
                  'Les recettes algériennes varient sensiblement selon les wilayas et les foyers (sel, smen, huile d’olive, coupes de viande). Utilisez le Créateur de Recettes pour des bilans cliniques personnalisés.',
                  'تختلف المقادير المنزلية للأطباق الجزائرية من ولاية لأخرى (كمية الملح والسمن وزيت الزيتون ونوع اللحم). استعمل منشئ الوصفات عند الحاجة إلى دقة سريرية أعلى.'
                )}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 space-y-2">
              <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                {tr('4. Data Source & Editorial Updates', '4. Source des Données & Mises à Jour', '4. مصدر البيانات والتحديثات')}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'Catalog content is maintained and updated directly by the site owner. Updates undergo structural validation, duplicate detection, and Atwater energy checks before publication.',
                  'Le contenu du catalogue est maintenu et mis à jour directement par le propriétaire du site, après validation structurelle et contrôles de cohérence.',
                  'تتم صيانة وتحديث محتوى الموسوعة مباشرة من طرف مالك الموقع بعد الفحص البنيوي ومنع التكرار والتحقق من توازن الطاقة.'
                )}
              </p>
            </div>
          </div>
        </section>
      )}

      <MedicalDisclaimerBanner lang={lang} />
    </div>
  );
}
