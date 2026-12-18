import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileText,
  Lock,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, AuthUser, Language } from '../types/nutrition';
import { deleteMyAccount, exportMyAccountData } from '../utils/api';
import { formatApiError } from '../utils/errorMessages';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';

interface PrivacyTermsViewProps {
  lang: Language;
  initialTab?: 'privacy' | 'terms';
  onTabChange?: (next: 'privacy' | 'terms') => void;
  onNavigate: (tab: ActiveTab) => void;
  authUser: AuthUser | null;
  authToken?: string | null;
  onAccountDeleted?: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function PrivacyTermsView({
  lang,
  initialTab = 'privacy',
  onTabChange,
  onNavigate,
  authUser,
  authToken,
  onAccountDeleted,
  onNotify,
}: PrivacyTermsViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const [activeSubTab, setActiveSubTab] = useState<'privacy' | 'terms'>(initialTab);
  const [clearedLocal, setClearedLocal] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'json' | 'csv' | null>(null);
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    setActiveSubTab(initialTab);
  }, [initialTab]);

  const switchTab = (next: 'privacy' | 'terms') => {
    setActiveSubTab(next);
    onTabChange?.(next);
  };

  const handleExportPersonalData = async (format: 'json' | 'csv') => {
    if (!authToken) return;
    setExportingFormat(format);
    try {
      const content = await exportMyAccountData(authToken, format);
      const mime = format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;';
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mizanutra-personal-data.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify(
        'success',
        tr(
          `Personal data exported (${format.toUpperCase()}).`,
          `Données personnelles exportées (${format.toUpperCase()}).`,
          `تم تصدير معطياتك الشخصية (${format.toUpperCase()}).`
        )
      );
    } catch (err) {
      onNotify(
        'error',
        formatApiError(err, lang, {
          en: 'Export failed.',
          fr: 'Échec de l’export.',
          ar: 'تعذر التصدير.',
        })
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDeleteOwnAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !deletePassword) return;
    setDeletingAccount(true);
    try {
      await deleteMyAccount(authToken, deletePassword);
      setDeletePassword('');
      setShowDeleteForm(false);
      onNotify(
        'info',
        tr(
          'Your account and server diary records have been permanently deleted.',
          'Votre compte et votre journal serveur ont été définitivement supprimés.',
          'تم حذف حسابك وسجلات مفكرتك من الخادم نهائياً.'
        )
      );
      onAccountDeleted?.();
    } catch (err) {
      onNotify(
        'error',
        formatApiError(err, lang, {
          en: 'Unable to delete account.',
          fr: 'Suppression impossible.',
          ar: 'تعذر حذف الحساب.',
        })
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleClearGuestData = () => {
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith('mizanutra_guest_diary_v1:') || k === 'mizan_saved_recipes')) {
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
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--mz-primary)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {tr(
                  'Data Governance · Algerian Law No. 18-07 Compliance',
                  'Gouvernance des Données · Conformité Loi Algérienne 18-07',
                  'حوكمة المعطيات · المطابقة للقانون الجزائري رقم 18-07'
                )}
              </span>
            </span>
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
            <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Transparent disclosure of how MIZANUTRA processes anthropometric calculator inputs, local browser preferences, meal diaries, and verified scientific sources.',
                'Présentation transparente du traitement des calculs anthropométriques, préférences locales, journaux alimentaires et références scientifiques.',
                'توضيح شفاف لكيفية معالجة مدخلات الحاسبات السريرية وتفضيلات المتصفح ومفكرة الوجبات والمصادر العلمية الموثقة.'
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
                {tr(
                  '1. Algerian Law No. 18-07 (Protection of Natural Persons)',
                  '1. Conformité à la Loi Algérienne n° 18-07 du 10 juin 2018',
                  '1. المطابقة للقانون الجزائري رقم 18-07 المؤرخ في 10 جوان 2018'
                )}
              </span>
            </h2>
            <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'In alignment with Algerian Law No. 18-07 on the protection of natural persons in the processing of personal data (ANPDP framework), any personal or nutrition-related data processed by MIZANUTRA adheres strictly to informed consent, purpose limitation, strict data minimization, and security safeguards.',
                'Conformément à la loi algérienne n° 18-07 relative à la protection des personnes physiques dans le traitement des données à caractère personnel (ANPDP), MIZANUTRA applique les principes de consentement explicite, finalité déterminée, minimisation des données et confidentialité.',
                'انسجاماً مع أحكام القانون الجزائري رقم 18-07 المتعلق بحماية الأشخاص الطبيعيين في مجال معالجة المعطيات ذات الطابع الشخصي، تلتزم منصة ميزانوترا بمبادئ الموافقة الصريحة وتحديد الغرض وتقليص المعطيات وتأمينها.'
              )}
            </p>

            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'A. Clinical Calculators (100% Client-Side Processing)',
                    'A. Calculateurs Cliniques (Traitement 100 % Local)',
                    'أ. الحاسبات السريرية (معالجة محلية 100% داخل المتصفح)'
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
                    'B. Guest Local Storage vs Signed-In Account Sync',
                    'B. Stockage Navigateur (Invité) vs Compte Membre Synchronisé',
                    'ب. التخزين المحلي للزائر مقابل مزامنة حساب العضو'
                  )}
                </h3>
                <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[var(--mz-muted)]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                    <span>
                      {tr(
                        'Without signing in: language, dark/light theme, onboarding profile choice, recipe builder drafts, and guest meal diary previews stay strictly in your browser localStorage.',
                        'Sans compte : langue, thème, profil d’accueil, recettes sauvegardées et aperçu du journal alimentaire restent exclusivement dans le stockage local de votre navigateur.',
                        'دون تسجيل الدخول: تبقى تفضيلات اللغة والمظهر وتجربة البداية ومسودات المفكرة في التخزين المحلي لمتصفحك فقط.'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
                    <span>
                      {tr(
                        'Read-only public release: public sign-up is disabled and nothing you enter or log as a visitor is saved on MIZANUTRA servers. Zero advertising trackers, analytics cookies, or third-party data sales exist.',
                        'Version publique en lecture seule : l’inscription publique est désactivée et aucune donnée saisie par les visiteurs n’est enregistrée sur les serveurs MIZANUTRA. Aucun traceur publicitaire ni vente de données.',
                        'نسخة عامة للقراءة فقط: التسجيل العام معطّل ولا يتم حفظ أي بيانات يدخلها الزوار على خوادم ميزانوترا، دون أي تتبع إعلاني أو مشاركة مع أطراف ثالثة.'
                      )}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <h3 className="text-sm font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'C. Rights of Access, Rectification & Erasure',
                    'C. Droits d’Accès, de Rectification et de Suppression',
                    'ج. حقوق الاطلاع والتصحيح والمسح'
                  )}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--mz-muted)]">
                  {tr(
                    'You retain complete control to inspect, modify, print, or delete your logged meals at any time, and to clear local browser entries in one click from this page or request full account erasure via the Contact page.',
                    'Vous disposez à tout moment du droit de consulter, modifier, imprimer ou supprimer vos entrées alimentaires, d’effacer le stockage local ci-contre, ou de demander la suppression complète de votre compte via la page Contact.',
                    'يمكنك في أي وقت الاطلاع على وجباتك المسجلة أو تعديلها أو طباعتها أو حذفها، ومسح المعطيات المحلية بنقرة واحدة من هذه الصفحة أو طلب حذف الحساب بالكامل عبر صفحة التواصل.'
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
                {authUser
                  ? tr(
                      `Signed in as ${authUser.email} (${authUser.role}). Server diary saves use authenticated Bearer tokens kept strictly in memory.`,
                      `Connecté en tant que ${authUser.email}. Les jetons de session restent exclusivement en mémoire vive.`,
                      `تم تسجيل الدخول بـ ${authUser.email}. تبقى رموز الجلسة في الذاكرة المؤقتة فقط.`
                    )
                  : tr(
                      'Browsing as Guest. Meal diary entries and saved recipes are stored only inside this browser until cleared.',
                      'Navigation en mode Invité. Le journal alimentaire et les recettes restent uniquement dans ce navigateur.',
                      'التصفح كزائر. تُحفظ مفكرة الوجبات والوصفات محلياً في هذا المتصفح فقط.'
                    )}
              </p>
              {authUser && authToken && (
                <div className="space-y-2.5 border-t border-[var(--mz-border)] pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
                    {tr('Law 18-07 Self-Service Rights', 'Droits Loi 18-07', 'حقوق القانون 18-07')}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={exportingFormat !== null}
                      onClick={() => void handleExportPersonalData('json')}
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                      <span>{tr('Export JSON', 'Exporter JSON', 'تصدير JSON')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingFormat !== null}
                      onClick={() => void handleExportPersonalData('csv')}
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                      <span>{tr('Export CSV', 'Exporter CSV', 'تصدير CSV')}</span>
                    </button>
                  </div>

                  {authUser.id !== 'env-admin' && (
                    <div className="pt-1">
                      {!showDeleteForm ? (
                        <button
                          type="button"
                          onClick={() => setShowDeleteForm(true)}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-high-text)] hover:bg-[var(--mz-high-bg)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{tr('Delete My Account Permanently', 'Supprimer Mon Compte', 'حذف حسابي نهائياً')}</span>
                        </button>
                      ) : (
                        <form
                          onSubmit={handleDeleteOwnAccount}
                          className="space-y-2 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3"
                        >
                          <label
                            htmlFor="privacy-delete-pw"
                            className="block text-[11px] font-semibold text-[var(--mz-high-text)]"
                          >
                            {tr(
                              'Confirm password to permanently delete account & diary:',
                              'Confirmez votre mot de passe pour supprimer le compte :',
                              'أدخل كلمة المرور لتأكيد الحذف النهائي للحساب:'
                            )}
                          </label>
                          <input
                            id="privacy-delete-pw"
                            type="password"
                            required
                            value={deletePassword}
                            onChange={(e) => setDeletePassword(e.target.value)}
                            className="w-full rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1.5 text-xs text-[var(--mz-ink-strong)]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setShowDeleteForm(false);
                                setDeletePassword('');
                              }}
                              className="cursor-pointer px-2 py-1 text-[11px] font-semibold text-[var(--mz-muted)]"
                            >
                              {tr('Cancel', 'Annuler', 'إلغاء')}
                            </button>
                            <button
                              type="submit"
                              disabled={deletingAccount}
                              className="cursor-pointer rounded-lg bg-[var(--mz-high-text)] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
                            >
                              {deletingAccount
                                ? tr('Deleting...', 'Suppression...', 'جارٍ الحذف...')
                                : tr('Confirm Delete', 'Confirmer', 'تأكيد الحذف')}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}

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
                {tr('Contact / Data Deletion Request', 'Contacter / Demander la Suppression', 'التواصل أو طلب حذف الحساب')}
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
                {tr('4. Acceptable & Editorial Contributions', '4. Contributions Scientifiques & Éditoriales', '4. المساهمات العلمية والتحكيم')}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'Encyclopedia updates submitted by administrators undergo validation, duplicate detection, Atwater consistency checks, and audit logging before appearing in the approved public catalog.',
                  'Toute mise à jour administrateur passe par une validation structurelle, une détection des doublons, un contrôle d’Atwater et un journal d’audit avant publication.',
                  'تخضع كل إضافة أو تعديل في الموسوعة للفحص العلمي التلقائي ومنع التكرار والتحقق من توازن الطاقة وسجل التدقيق قبل النشر العام.'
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
