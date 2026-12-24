import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { ACCOUNT_REDIRECT_URL } from '../config/supabase';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { ActiveTab, DailyDiaryRecord, Language } from '../types/nutrition';
import {
  buildDiaryExportJson,
  clearAllLocalDiaryRecords,
  deleteAllRemoteDiaryRows,
  fetchAllRemoteDiaryRows,
  listAllLocalDiaryRecords,
} from '../utils/diarySync';
import {
  classifyAuthError,
  classifySignupError,
  getAuthErrorMessage,
  isValidEmail,
  type AuthErrorCode,
} from '../utils/supabaseAuth';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AccountViewProps {
  lang: Language;
  onNavigate: (tab: ActiveTab, sub?: { legalTab?: 'privacy' | 'terms' }) => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function AccountView({ lang, onNavigate, onNotify }: AccountViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const { user, loading, isPasswordRecovery, clearPasswordRecovery } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);
  const [signupErrorSeq, setSignupErrorSeq] = useState(0);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const signupErrorRef = useRef<HTMLDivElement>(null);

  const errorMsg = errorCode ? getAuthErrorMessage(errorCode, lang) : null;
  const isSignupView = !isPasswordRecovery && !user && mode === 'signup';

  useEffect(() => {
    if (signupErrorSeq > 0 && isSignupView && errorCode) {
      signupErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [signupErrorSeq, isSignupView, errorCode]);

  const showSignupError = (code: AuthErrorCode) => {
    setErrorCode(code);
    setSignupErrorSeq((prev) => prev + 1);
  };

  const resetFeedback = () => {
    setErrorCode(null);
    setInfoMsg(null);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    resetFeedback();
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    resetFeedback();

    if (!isValidEmail(email)) {
      setErrorCode('invalid_email');
      return;
    }
    if (password.length < 1) {
      setErrorCode('invalid_credentials');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorCode(classifyAuthError(error));
        return;
      }
      setPassword('');
      onNotify(
        'success',
        tr('Logged in successfully.', 'Connexion réussie.', 'تم تسجيل الدخول بنجاح.')
      );
    } catch (err) {
      setErrorCode(classifyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    resetFeedback();

    if (!isValidEmail(email)) {
      showSignupError('invalid_email');
      return;
    }
    if (password.length < 8) {
      showSignupError('weak_password');
      return;
    }
    if (password !== confirmPassword) {
      showSignupError('password_mismatch');
      return;
    }
    if (!consentChecked) {
      showSignupError('consent_required');
      return;
    }
    if (!supabase) {
      showSignupError('network');
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: ACCOUNT_REDIRECT_URL,
        },
      });
      if (error) {
        showSignupError(classifySignupError(error));
        return;
      }
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        showSignupError('user_already_exists');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      if (data.session) {
        onNotify(
          'success',
          tr('Account created and signed in.', 'Compte créé et connecté.', 'تم إنشاء الحساب وتسجيل الدخول.')
        );
      } else {
        setInfoMsg(
          tr(
            'Account created. Check your inbox and click the confirmation link to activate your account.',
            'Compte créé. Vérifiez votre boîte mail et cliquez sur le lien de confirmation pour activer votre compte.',
            'تم إنشاء الحساب. تفقّد بريدك الإلكتروني واضغط على رابط التأكيد لتفعيل حسابك.'
          )
        );
      }
    } catch (err) {
      showSignupError(classifySignupError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    resetFeedback();

    if (!isValidEmail(email)) {
      setErrorCode('invalid_email');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: ACCOUNT_REDIRECT_URL,
      });
      if (error) {
        setErrorCode(classifyAuthError(error));
        return;
      }
      setInfoMsg(
        tr(
          'If an account exists for this email, a password reset link has been sent.',
          'Si un compte existe pour cette adresse, un lien de réinitialisation a été envoyé.',
          'إذا كان هناك حساب مرتبط بهذا البريد، فقد تم إرسال رابط لإعادة تعيين كلمة المرور.'
        )
      );
    } catch (err) {
      setErrorCode(classifyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSetNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    resetFeedback();

    if (newPassword.length < 8) {
      setErrorCode('weak_password');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorCode('password_mismatch');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setErrorCode(classifyAuthError(error));
        return;
      }
      setNewPassword('');
      setConfirmNewPassword('');
      clearPasswordRecovery();
      setInfoMsg(
        tr(
          'Your password has been updated.',
          'Votre mot de passe a été mis à jour.',
          'تم تحديث كلمة المرور الخاصة بك بنجاح.'
        )
      );
      onNotify(
        'success',
        tr('Password updated.', 'Mot de passe mis à jour.', 'تم تحديث كلمة المرور.')
      );
    } catch (err) {
      setErrorCode(classifyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (!supabase || busy) return;
    resetFeedback();
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setErrorCode(classifyAuthError(error));
        return;
      }
      setConfirmDeleteOpen(false);
      onNotify(
        'info',
        tr('You have logged out.', 'Vous êtes déconnecté.', 'تم تسجيل الخروج.')
      );
    } catch (err) {
      setErrorCode(classifyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportDiary = async () => {
    if (busy) return;
    resetFeedback();
    setBusy(true);
    try {
      const localMap = listAllLocalDiaryRecords();
      let combined: Record<string, DailyDiaryRecord> = { ...localMap };
      let usedRemote = false;

      if (supabase && user) {
        try {
          const remoteMap = await fetchAllRemoteDiaryRows(supabase);
          combined = { ...localMap, ...remoteMap };
          usedRemote = true;
        } catch {
          // Fall back to local export if offline
          setInfoMsg(
            tr(
              'Offline: exported locally saved diary entries only.',
              'Hors ligne : seules les entrées enregistrées localement ont été exportées.',
              'غير متصل: تم تصدير سجلات المفكرة المحفوظة محلياً فقط.'
            )
          );
        }
      }

      const json = buildDiaryExportJson(combined);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mizanutra-diary-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (usedRemote) {
        setInfoMsg(
          tr(
            'Your diary has been exported as JSON.',
            'Votre journal a été exporté au format JSON.',
            'تم تصدير مفكرتك بصيغة JSON.'
          )
        );
      }
    } catch {
      setErrorCode('unknown');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAllDiary = async () => {
    if (!supabase || !user || busy) return;
    resetFeedback();
    setBusy(true);
    try {
      await deleteAllRemoteDiaryRows(supabase);
      clearAllLocalDiaryRecords();
      setConfirmDeleteOpen(false);
      setInfoMsg(
        tr(
          'All of your synced and local diary data has been permanently deleted.',
          'Toutes vos données de journal synchronisées et locales ont été supprimées définitivement.',
          'تم حذف جميع بيانات مفكرتك المتزامنة والمحلية بشكل نهائي.'
        )
      );
      onNotify(
        'success',
        tr(
          'All diary data deleted.',
          'Toutes les données du journal ont été supprimées.',
          'تم حذف جميع بيانات المفكرة.'
        )
      );
    } catch (err) {
      setErrorCode(classifyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <div className="mz-card p-8 text-center text-sm text-[var(--mz-muted)]">
          {tr('Loading account status…', 'Chargement du compte…', 'جارٍ تحميل حالة الحساب…')}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="mz-card relative overflow-hidden p-6 sm:p-8">
        <div className="mz-zellige-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--accent-primary)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {tr(
                'Optional Account · Diary Cloud Sync',
                'Compte Optionnel · Synchronisation du Journal',
                'حساب اختياري · مزامنة مفكرة الوجبات'
              )}
            </span>
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--mz-ink-strong)] sm:text-3xl">
            {isPasswordRecovery
              ? tr('Set a New Password', 'Définir un Nouveau Mot de Passe', 'تعيين كلمة مرور جديدة')
              : user
              ? tr('Your Account', 'Votre Compte', 'حسابك')
              : mode === 'signup'
              ? tr('Create an Account', 'Créer un Compte', 'إنشاء حساب جديد')
              : mode === 'forgot'
              ? tr('Reset Your Password', 'Réinitialiser le Mot de Passe', 'استعادة كلمة المرور')
              : tr('Log In', 'Connexion', 'تسجيل الدخول')}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
            {tr(
              'Accounts are completely optional. All calculators, guides, and food tables work without logging in.',
              'La création de compte est entièrement optionnelle. Tous les outils fonctionnent sans connexion.',
              'إنشاء الحساب اختياري تماماً. جميع الحاسبات والأدلة وجداول الأطعمة تعمل دون الحاجة لتسجيل الدخول.'
            )}
          </p>
        </div>
      </section>

      {errorMsg && !isSignupView && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-4 text-sm text-[var(--mz-high-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)] p-4 text-sm text-[var(--mz-primary)]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{infoMsg}</span>
        </div>
      )}

      {isPasswordRecovery ? (
        <form onSubmit={handleSetNewPassword} noValidate className="mz-card space-y-4 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--mz-ink-strong)]">
            <KeyRound className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
            <span>
              {tr(
                'Enter a new password (at least 8 characters).',
                'Saisissez un nouveau mot de passe (au moins 8 caractères).',
                'أدخل كلمة مرور جديدة (8 أحرف على الأقل).'
              )}
            </span>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="recovery-password" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
              {tr('New password', 'Nouveau mot de passe', 'كلمة المرور الجديدة')}
            </label>
            <input
              id="recovery-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="recovery-password-confirm" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
              {tr('Confirm new password', 'Confirmer le nouveau mot de passe', 'تأكيد كلمة المرور الجديدة')}
            </label>
            <input
              id="recovery-password-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>
              {busy
                ? tr('Updating…', 'Mise à jour…', 'جارٍ التحديث…')
                : tr('Save new password', 'Enregistrer le mot de passe', 'حفظ كلمة المرور الجديدة')}
            </span>
          </button>
        </form>
      ) : user ? (
        <div className="space-y-5">
          <section className="mz-card space-y-4 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--mz-muted)]">
                    {tr('Signed in as', 'Connecté en tant que', 'مسجل الدخول باسم')}
                  </p>
                  <p dir="ltr" className="truncate text-sm font-bold text-[var(--mz-ink-strong)] text-start">
                    {user.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleLogout}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tr('Log out', 'Se déconnecter', 'تسجيل الخروج')}</span>
              </button>
            </div>

            <div className="border-t border-[var(--mz-border)] pt-4">
              <button
                type="button"
                onClick={() => onNavigate('diary')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
              >
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                <span>{tr('Open Daily Meal Diary', 'Ouvrir le Journal Alimentaire', 'فتح مفكرة الوجبات اليومية')}</span>
              </button>
            </div>
          </section>

          <section className="mz-card space-y-4 p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
              {tr('Privacy & Data Control', 'Confidentialité & Contrôle des Données', 'الخصوصية والتحكم في البيانات')}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Only your email address and your meal diary entries are stored on Supabase servers for syncing across devices. No trackers or analytics are used.',
                'Seuls votre adresse e-mail et votre journal alimentaire sont stockés sur Supabase pour la synchronisation. Aucun traceur n’est utilisé.',
                'يُخزَّن بريدك الإلكتروني وسجلات مفكرة الوجبات فقط على خوادم Supabase لمزامنتها بين أجهزتك. لا تُستخدم أي أدوات تتبع أو تحليلات.'
              )}{' '}
              <button
                type="button"
                onClick={() => onNavigate('privacy', { legalTab: 'privacy' })}
                className="cursor-pointer font-semibold text-[var(--mz-primary)] underline underline-offset-2"
              >
                {tr('Read Privacy Policy', 'Lire la politique de confidentialité', 'اقرأ سياسة الخصوصية')}
              </button>
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportDiary}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{tr('Export my diary (JSON)', 'Exporter mon journal (JSON)', 'تصدير مفكرتي (JSON)')}</span>
              </button>

              {!confirmDeleteOpen && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--mz-high-text)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>{tr('Delete all my diary data', 'Supprimer toutes mes données de journal', 'حذف جميع بيانات مفكرتي')}</span>
                </button>
              )}
            </div>

            {confirmDeleteOpen && (
              <div className="space-y-3 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-4">
                <p className="text-xs font-semibold leading-relaxed text-[var(--mz-high-text)]">
                  {tr(
                    'This will permanently delete all of your synced diary entries on Supabase and all local diary entries on this device. This action cannot be undone.',
                    'Cette action supprimera définitivement toutes vos entrées synchronisées sur Supabase et locales sur cet appareil. Elle est irréversible.',
                    'سيؤدي هذا إلى حذف جميع سجلات مفكرتك المتزامنة على Supabase والمحلية على هذا الجهاز بشكل نهائي ولا يمكن التراجع عنه.'
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteAllDiary}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--mz-high-text)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {busy
                        ? tr('Deleting…', 'Suppression…', 'جارٍ الحذف…')
                        : tr('Confirm permanent deletion', 'Confirmer la suppression définitive', 'تأكيد الحذف النهائي')}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteOpen(false)}
                    className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-subtle)]"
                  >
                    {tr('Cancel', 'Annuler', 'إلغاء')}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="mz-card space-y-5 p-6 sm:p-8">
          <div
            role="tablist"
            aria-label={tr('Account actions', 'Actions du compte', 'خيارات الحساب')}
            className="inline-flex w-full rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5"
          >
            {(
              [
                { id: 'login', label: tr('Log in', 'Connexion', 'تسجيل الدخول') },
                { id: 'signup', label: tr('Sign up', 'Inscription', 'إنشاء حساب') },
                { id: 'forgot', label: tr('Forgot password', 'Mot de passe oublié', 'نسيت كلمة المرور') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => switchMode(tab.id)}
                className={`flex-1 cursor-pointer rounded-md px-2.5 py-2 text-xs font-semibold whitespace-nowrap ${
                  mode === tab.id
                    ? 'bg-[var(--mz-btn-primary)] text-white'
                    : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {mode === 'login' && (
            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="auth-login-email" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Email address', 'Adresse e-mail', 'البريد الإلكتروني')}
                </label>
                <input
                  id="auth-login-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-login-password" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Password', 'Mot de passe', 'كلمة المرور')}
                </label>
                <input
                  id="auth-login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>{busy ? tr('Logging in…', 'Connexion…', 'جارٍ الدخول…') : tr('Log in', 'Se connecter', 'تسجيل الدخول')}</span>
              </button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignup} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="auth-signup-email" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Email address', 'Adresse e-mail', 'البريد الإلكتروني')}
                </label>
                <input
                  id="auth-signup-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  required
                  aria-invalid={
                    errorCode === 'invalid_email' || errorCode === 'user_already_exists'
                      ? true
                      : undefined
                  }
                  aria-describedby={
                    errorCode === 'invalid_email' || errorCode === 'user_already_exists'
                      ? 'auth-signup-error'
                      : undefined
                  }
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-signup-password" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Password (min. 8 characters)', 'Mot de passe (8 caractères min.)', 'كلمة المرور (8 أحرف على الأقل)')}
                </label>
                <input
                  id="auth-signup-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  aria-invalid={
                    errorCode === 'weak_password' || errorCode === 'password_mismatch'
                      ? true
                      : undefined
                  }
                  aria-describedby={
                    errorCode === 'weak_password' || errorCode === 'password_mismatch'
                      ? 'auth-signup-error'
                      : undefined
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-signup-confirm" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Confirm password', 'Confirmer le mot de passe', 'تأكيد كلمة المرور')}
                </label>
                <input
                  id="auth-signup-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  aria-invalid={errorCode === 'password_mismatch' ? true : undefined}
                  aria-describedby={
                    errorCode === 'password_mismatch' ? 'auth-signup-error' : undefined
                  }
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--mz-ink)]">
                <input
                  id="auth-signup-consent"
                  type="checkbox"
                  checked={consentChecked}
                  aria-invalid={errorCode === 'consent_required' ? true : undefined}
                  aria-describedby={
                    errorCode === 'consent_required' ? 'auth-signup-error' : undefined
                  }
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--mz-border)] accent-[var(--mz-primary)]"
                />
                <div className="min-w-0">
                  <label htmlFor="auth-signup-consent" className="cursor-pointer">
                    {tr(
                      'I agree that my diary data is stored on Supabase servers to sync my devices.',
                      'J’accepte que les données de mon journal soient stockées sur les serveurs Supabase pour synchroniser mes appareils.',
                      'أوافق على تخزين بيانات مفكرتي على خوادم Supabase لمزامنة أجهزتي.'
                    )}
                  </label>{' '}
                  <span className="inline-flex flex-wrap items-center gap-x-1.5 whitespace-nowrap">
                    <a
                      href="#/privacy"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('privacy', { legalTab: 'privacy' });
                      }}
                      className="font-semibold text-[var(--mz-primary)] underline underline-offset-2 hover:opacity-80"
                    >
                      {tr('Privacy Policy', 'Politique de confidentialité', 'سياسة الخصوصية')}
                    </a>
                    <span className="text-[var(--mz-muted)]" aria-hidden="true">·</span>
                    <a
                      href="#/terms"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('privacy', { legalTab: 'terms' });
                      }}
                      className="font-semibold text-[var(--mz-primary)] underline underline-offset-2 hover:opacity-80"
                    >
                      {tr('Terms', 'Conditions d’utilisation', 'الشروط والأحكام')}
                    </a>
                  </span>
                </div>
              </div>

              {errorMsg && (
                <div
                  ref={signupErrorRef}
                  id="auth-signup-error"
                  role="alert"
                  aria-live="assertive"
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3.5 text-sm font-medium text-[var(--mz-high-text)] scroll-my-6"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>
                  {busy
                    ? tr('Creating account…', 'Création du compte…', 'جارٍ إنشاء الحساب…')
                    : tr('Create account', 'Créer mon compte', 'إنشاء حساب')}
                </span>
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword} noValidate className="space-y-4">
              <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                {tr(
                  'Enter the email address for your account and we will send you a link to set a new password.',
                  'Saisissez l’adresse e-mail de votre compte pour recevoir un lien de réinitialisation.',
                  'أدخل البريد الإلكتروني لحسابك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.'
                )}
              </p>

              <div className="space-y-1.5">
                <label htmlFor="auth-forgot-email" className="block text-xs font-semibold text-[var(--mz-ink-strong)]">
                  {tr('Email address', 'Adresse e-mail', 'البريد الإلكتروني')}
                </label>
                <input
                  id="auth-forgot-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)] focus:border-[var(--mz-primary)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>
                  {busy
                    ? tr('Sending link…', 'Envoi du lien…', 'جارٍ إرسال الرابط…')
                    : tr('Send reset link', 'Envoyer le lien', 'إرسال رابط الاستعادة')}
                </span>
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
