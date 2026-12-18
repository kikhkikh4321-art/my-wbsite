import { useEffect, useState } from 'react';
import { CheckCircle2, Info, KeyRound, LogOut, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import type { AuthStatusInfo, AuthUser, Language } from '../types/nutrition';
import {
  confirmPasswordReset,
  loginWithEmail,
  registerStandardUser,
  requestPasswordReset,
  resendVerificationEmail,
  verifyEmailToken,
} from '../utils/api';
import { formatApiError } from '../utils/errorMessages';

interface UserAuthPageProps {
  lang: Language;
  initialMode?: 'login' | 'signup';
  authStatus: AuthStatusInfo;
  authLoading: boolean;
  onModeChange: (mode: 'login' | 'signup') => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onSignOut: () => void;
  onContinueExploring: () => void;
}

type AuthPanelMode = 'login' | 'signup' | 'forgot' | 'reset' | 'verify';

export function UserAuthPage({
  lang,
  initialMode = 'login',
  authStatus,
  authLoading,
  onModeChange,
  onAuthenticated,
  onSignOut,
  onContinueExploring,
}: UserAuthPageProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const publicSignupEnabled = Boolean(authStatus.features?.publicSignupEnabled);
  const emailFlowsEnabled = Boolean(authStatus.features?.emailFlowsEnabled);

  const [panelMode, setPanelMode] = useState<AuthPanelMode>(
    initialMode === 'signup' && publicSignupEnabled ? 'signup' : 'login'
  );
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !emailFlowsEnabled) return;
    const params = new URLSearchParams(window.location.search);
    const verifyTok = params.get('verifyToken');
    const resetTok = params.get('resetToken');
    if (verifyTok) {
      setPanelMode('verify');
      setTokenInput(verifyTok);
    } else if (resetTok) {
      setPanelMode('reset');
      setTokenInput(resetTok);
    }
  }, [emailFlowsEnabled]);

  if (authLoading) {
    return (
      <section className="mz-card mx-auto max-w-xl p-8 text-center">
        <p className="text-sm text-[var(--mz-muted)]">
          {tr('Checking account session...', 'Vérification de la session...', 'جارٍ التحقق من الجلسة...')}
        </p>
      </section>
    );
  }

  if (authStatus.user) {
    const u = authStatus.user;
    return (
      <section
        data-testid="user-account-card"
        className="mz-animate-in mz-card mx-auto max-w-xl space-y-5 p-6 sm:p-8"
      >
        <div className="flex items-start gap-3 border-b border-[var(--mz-border)] pb-4">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
              {tr('Signed In', 'Connecté', 'مسجل الدخول')}
            </p>
            <h1 className="font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
              {u.displayName}
            </h1>
            <p className="mt-0.5 font-mono text-xs text-[var(--mz-subtle)]">
              {u.email}
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
          {u.role === 'admin'
            ? tr(
                'You are currently signed in with an administrator session.',
                'Vous êtes connecté en tant qu’administrateur.',
                'أنت مسجل الدخول حالياً بصلاحيات المشرف.'
              )
            : tr(
                'Your account is active for the Algerian food encyclopedia, food composition tables, daily meal diary sync, and clinical calculators.',
                'Votre compte est actif pour l’encyclopédie algérienne, les tables alimentaires, le journal de repas synchronisé et les calculateurs cliniques.',
                'حسابك نشط لتصفح موسوعة الأطباق الجزائرية، وجداول التركيب الغذائي، ومزامنة مفكرة الوجبات، والحاسبات السريرية.'
              )}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onContinueExploring}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
          >
            {tr('Explore Encyclopedia', 'Explorer l’Encyclopédie', 'استكشاف الموسوعة')}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr('Sign Out', 'Se Déconnecter', 'تسجيل الخروج')}</span>
          </button>
        </div>
      </section>
    );
  }

  const switchMode = (next: AuthPanelMode) => {
    setPanelMode(next);
    setErrorMsg(null);
    setNoticeMsg(null);
    if (next === 'login' || next === 'signup') {
      onModeChange(next);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setSubmitting(true);
    try {
      if (panelMode === 'login') {
        const res = await loginWithEmail(email, password);
        onAuthenticated(res.token, res.user);
      } else if (panelMode === 'signup') {
        const res = await registerStandardUser(email, displayName, password);
        setNoticeMsg(res.message);
        setPassword('');
      } else if (panelMode === 'forgot') {
        const res = await requestPasswordReset(email);
        setNoticeMsg(res.message);
      } else if (panelMode === 'reset') {
        const res = await confirmPasswordReset(tokenInput, password);
        setNoticeMsg(res.message);
        setPassword('');
        setTokenInput('');
      } else if (panelMode === 'verify') {
        const res = await verifyEmailToken(tokenInput);
        setNoticeMsg(res.message);
        setTokenInput('');
      }
    } catch (err) {
      setErrorMsg(
        formatApiError(err, lang, {
          en: 'Unable to reach account service right now.',
          fr: 'Impossible de joindre le service compte pour le moment.',
          ar: 'تعذر الاتصال بخدمة الحسابات حالياً.',
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      data-testid="user-auth-page"
      className="mz-animate-in mz-card mx-auto max-w-xl space-y-6 p-6 sm:p-8"
    >
      <div className="border-b border-[var(--mz-border)] pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
          {publicSignupEnabled
            ? tr('Member Accounts', 'Comptes Membres', 'حسابات الأعضاء')
            : tr('Read-Only Edition', 'Édition Lecture Seule', 'نسخة للقراءة فقط')}
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
          {panelMode === 'signup'
            ? tr('Create MIZANUTRA Account', 'Créer un Compte MIZANUTRA', 'إنشاء حساب MIZANUTRA')
            : panelMode === 'forgot'
              ? tr('Reset Your Password', 'Réinitialiser le Mot de Passe', 'استعادة كلمة المرور')
              : panelMode === 'reset'
                ? tr('Set a New Password', 'Nouveau Mot de Passe', 'تعيين كلمة مرور جديدة')
                : panelMode === 'verify'
                  ? tr('Verify Email Address', 'Vérifier l’Adresse E-mail', 'تأكيد البريد الإلكتروني')
                  : tr('Sign In to MIZANUTRA', 'Connexion à MIZANUTRA', 'تسجيل الدخول إلى MIZANUTRA')}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[var(--mz-muted)]">
          {tr(
            'Explore the Algerian Food Encyclopedia, raw vs. cooked composition tables, meal diary, and clinical calculators without creating an account.',
            'Consultez l’Encyclopédie alimentaire algérienne, les tables cru/cuit, le journal de repas et les calculateurs cliniques sans créer de compte.',
            'تصفح موسوعة الأطباق الجزائرية، وجداول التركيب الغذائي، ومفكرة الوجبات، والحاسبات السريرية دون الحاجة لإنشاء حساب.'
          )}
        </p>
      </div>

      {!publicSignupEnabled && (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5 text-xs leading-relaxed text-[var(--mz-muted)]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
          <span>
            {tr(
              'Public sign-up is currently disabled in this read-only version, and nothing you enter is saved on the server.',
              'L’inscription publique est désactivée dans cette version en lecture seule, et aucune donnée saisie n’est enregistrée sur le serveur.',
              'التسجيل العام معطّل حالياً في هذه النسخة المخصصة للقراءة فقط، ولا يتم حفظ أي بيانات تدخلها على الخادم.'
            )}
          </span>
        </div>
      )}

      {(publicSignupEnabled || emailFlowsEnabled) && (
        <div className="flex flex-wrap gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-1 text-xs">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold ${
              panelMode === 'login' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)]'
            }`}
          >
            {tr('Sign In', 'Connexion', 'دخول')}
          </button>
          {publicSignupEnabled && (
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold ${
                panelMode === 'signup' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)]'
              }`}
            >
              {tr('Create Account', 'Créer un compte', 'إنشاء حساب')}
            </button>
          )}
          {emailFlowsEnabled && (
            <>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold ${
                  panelMode === 'forgot' || panelMode === 'reset'
                    ? 'bg-[var(--mz-btn-primary)] text-white'
                    : 'text-[var(--mz-muted)]'
                }`}
              >
                {tr('Forgot Password', 'Mot de passe oublié', 'نسيت كلمة المرور')}
              </button>
              <button
                type="button"
                onClick={() => switchMode('verify')}
                className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold ${
                  panelMode === 'verify' ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)]'
                }`}
              >
                {tr('Verify Email', 'Vérifier e-mail', 'تأكيد البريد')}
              </button>
            </>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {panelMode === 'signup' && (
          <div>
            <label htmlFor="member-name" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Display Name*', 'Nom affiché*', 'الاسم المعروض*')}
            </label>
            <input
              id="member-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={tr('Dr. Amira Benali', 'Dr. Amira Benali', 'د. أميرة بن علي')}
              className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
            />
          </div>
        )}

        {(panelMode === 'login' || panelMode === 'signup' || panelMode === 'forgot') && (
          <div>
            <label htmlFor="member-email" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Email Address*', 'Adresse E-mail*', 'البريد الإلكتروني*')}
            </label>
            <input
              id="member-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.dz"
              className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
            />
          </div>
        )}

        {(panelMode === 'verify' || panelMode === 'reset') && (
          <div>
            <label htmlFor="member-token" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {panelMode === 'verify'
                ? tr('Verification Token*', 'Jeton de vérification*', 'رمز التحقق*')
                : tr('Password Reset Token*', 'Jeton de réinitialisation*', 'رمز استعادة كلمة المرور*')}
            </label>
            <input
              id="member-token"
              type="text"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 font-mono text-sm text-[var(--mz-ink-strong)]"
            />
          </div>
        )}

        {(panelMode === 'login' || panelMode === 'signup' || panelMode === 'reset') && (
          <div>
            <label htmlFor="member-password" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {panelMode === 'reset'
                ? tr('New Password (min 10 chars, letter+number)*', 'Nouveau mot de passe*', 'كلمة المرور الجديدة*')
                : tr('Password*', 'Mot de passe*', 'كلمة المرور*')}
            </label>
            <input
              id="member-password"
              type="password"
              required
              autoComplete={panelMode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
            />
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
          >
            {errorMsg}
          </div>
        )}

        {noticeMsg && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)]/50 p-3 text-xs font-medium text-[var(--mz-ink-strong)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
            <span>{noticeMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onContinueExploring}
              className="cursor-pointer text-xs font-semibold text-[var(--mz-muted)] underline-offset-4 hover:text-[var(--mz-primary)] hover:underline"
            >
              {tr('Continue without signing in', 'Continuer sans compte', 'المتابعة دون تسجيل دخول')}
            </button>
            {panelMode === 'verify' && email.trim() && (
              <button
                type="button"
                onClick={async () => {
                  setErrorMsg(null);
                  try {
                    const res = await resendVerificationEmail(email);
                    setNoticeMsg(res.message);
                  } catch (err) {
                    setErrorMsg(err instanceof Error ? err.message : 'Request failed');
                  }
                }}
                className="cursor-pointer text-xs font-semibold text-[var(--mz-primary)] underline-offset-4 hover:underline"
              >
                {tr('Resend email', 'Renvoyer l’e-mail', 'إعادة إرسال الرابط')}
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:opacity-50"
          >
            {panelMode === 'forgot' ? (
              <Mail className="h-4 w-4" aria-hidden="true" />
            ) : panelMode === 'verify' ? (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {panelMode === 'signup'
                ? tr('Register', 'Créer le compte', 'تسجيل')
                : panelMode === 'forgot'
                  ? tr('Send Reset Link', 'Envoyer le lien', 'إرسال رابط الاستعادة')
                  : panelMode === 'reset'
                    ? tr('Update Password', 'Mettre à jour', 'تحديث كلمة المرور')
                    : panelMode === 'verify'
                      ? tr('Verify Email', 'Vérifier', 'تأكيد البريد')
                      : tr('Sign In', 'Se Connecter', 'تسجيل الدخول')}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}
