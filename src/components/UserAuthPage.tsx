import { useEffect, useState } from 'react';
import { KeyRound, LogOut, UserCheck, UserPlus } from 'lucide-react';
import type { AuthStatusInfo, AuthUser, Language } from '../types/nutrition';
import {
  ApiError,
  loginWithEmail,
  registerStandardUser,
} from '../utils/api';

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

type AuthPanelMode = 'login' | 'signup';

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

  const [mode, setMode] = useState<AuthPanelMode>(initialMode);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
  }, [initialMode]);

  const switchMode = (next: AuthPanelMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    onModeChange(next);
  };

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
                'Your member account provides full read-only access to the Algerian food encyclopedia, food composition tables, daily meal diary, and clinical calculators.',
                'Votre compte membre donne accès à l’encyclopédie algérienne, aux tables alimentaires, au journal de repas et aux calculateurs cliniques.',
                'يمنحك حساب العضو وصولاً كاملاً إلى موسوعة الأطباق الجزائرية، وجداول التركيب الغذائي، ومفكرة الوجبات، والحاسبات السريرية.'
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await loginWithEmail(email, password);
        onAuthenticated(res.token, res.user);
      } else {
        if (password !== confirmPassword) {
          setErrorMsg(
            tr(
              'Passwords do not match.',
              'Les mots de passe ne correspondent pas.',
              'كلمتا المرور غير متطابقتين.'
            )
          );
          setSubmitting(false);
          return;
        }
        await registerStandardUser(email, displayName, password);
        setPassword('');
        setConfirmPassword('');
        setInfoMsg(
          tr(
            'Registration complete. You can now sign in with your email and password.',
            'Inscription enregistrée. Vous pouvez maintenant vous connecter avec votre e-mail et mot de passe.',
            'تم إنشاء الحساب بنجاح. يمكنك الآن تسجيل الدخول باستخدام بريدك الإلكتروني وكلمة المرور.'
          )
        );
        setMode('login');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          tr(
            'Unable to reach account service right now.',
            'Impossible de joindre le service compte pour le moment.',
            'تعذر الاتصال بخدمة الحسابات حالياً.'
          )
        );
      }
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
          {tr('Member Access', 'Espace Membre', 'حساب المستخدم')}
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
          {mode === 'login'
            ? tr('Sign In to MIZANUTRA', 'Connexion à MIZANUTRA', 'تسجيل الدخول إلى MIZANUTRA')
            : tr('Create a Member Account', 'Créer un Compte Membre', 'إنشاء حساب عضو جديد')}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[var(--mz-muted)]">
          {tr(
            'Access the Algerian Food Encyclopedia, raw vs. cooked composition tables, meal diary, and clinical calculators.',
            'Accédez à l’Encyclopédie alimentaire algérienne, aux tables cru/cuit, au journal de repas et aux calculateurs cliniques.',
            'تصفح موسوعة الأطباق الجزائرية، وجداول التركيب الغذائي، ومفكرة الوجبات، والحاسبات السريرية.'
          )}
        </p>
      </div>

      <div
        role="tablist"
        aria-label={tr('Account action', 'Action de compte', 'خيار الحساب')}
        className="inline-flex flex-wrap rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-1 text-xs font-semibold"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          onClick={() => switchMode('login')}
          className={`cursor-pointer rounded-lg px-4 py-1.5 ${
            mode === 'login'
              ? 'bg-[var(--mz-btn-primary)] text-white'
              : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
          }`}
        >
          {tr('Sign In', 'Connexion', 'تسجيل الدخول')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => switchMode('signup')}
          className={`cursor-pointer rounded-lg px-4 py-1.5 ${
            mode === 'signup'
              ? 'bg-[var(--mz-btn-primary)] text-white'
              : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
          }`}
        >
          {tr('Sign Up', 'Créer un compte', 'إنشاء حساب')}
        </button>
      </div>

      {infoMsg && (
        <div
          role="status"
          className="rounded-xl border border-[var(--mz-good-border)] bg-[var(--mz-good-bg)] p-3 text-xs font-medium text-[var(--mz-primary)]"
        >
          {infoMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div>
            <label htmlFor="member-name" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Display Name*', 'Nom complet*', 'الاسم الكامل*')}
            </label>
            <input
              id="member-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={tr('e.g. Amina Benali', 'ex. Amina Benali', 'مثال: أمينة بن علي')}
              className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
            />
          </div>
        )}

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

        <div>
          <label htmlFor="member-password" className="block text-xs font-semibold text-[var(--mz-muted)]">
            {tr('Password*', 'Mot de passe*', 'كلمة المرور*')}
          </label>
          <input
            id="member-password"
            type="password"
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode !== 'login'
                ? tr('Minimum 10 characters (letters + numbers)', 'Minimum 10 caractères (lettres + chiffres)', '10 أحرف على الأقل (حروف وأرقام)')
                : ''
            }
            className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
          />
        </div>

        {mode === 'signup' && (
          <div>
            <label htmlFor="member-password-confirm" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Confirm Password*', 'Confirmer le mot de passe*', 'تأكيد كلمة المرور*')}
            </label>
            <input
              id="member-password-confirm"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onContinueExploring}
            className="cursor-pointer text-xs font-semibold text-[var(--mz-muted)] underline-offset-4 hover:text-[var(--mz-primary)] hover:underline"
          >
            {tr('Continue without signing in', 'Continuer sans compte', 'المتابعة دون تسجيل دخول')}
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:opacity-50"
          >
            {mode === 'signup' ? (
              <>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>{tr('Create Account', 'Créer le Compte', 'إنشاء حساب')}</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>{tr('Sign In', 'Se Connecter', 'تسجيل الدخول')}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
