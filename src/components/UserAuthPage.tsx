import { useState } from 'react';
import { Info, KeyRound, LogOut, UserCheck } from 'lucide-react';
import type { AuthStatusInfo, AuthUser, Language } from '../types/nutrition';
import { ApiError, loginWithEmail } from '../utils/api';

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

export function UserAuthPage({
  lang,
  authStatus,
  authLoading,
  onAuthenticated,
  onSignOut,
  onContinueExploring,
}: UserAuthPageProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
                'Your account provides read-only access to the Algerian food encyclopedia, food composition tables, daily meal diary, and clinical calculators.',
                'Votre compte donne accès à l’encyclopédie algérienne, aux tables alimentaires, au journal de repas et aux calculateurs cliniques.',
                'يمنحك الحساب وصولاً إلى موسوعة الأطباق الجزائرية، وجداول التركيب الغذائي، ومفكرة الوجبات، والحاسبات السريرية.'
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
    setSubmitting(true);
    try {
      const res = await loginWithEmail(email, password);
      onAuthenticated(res.token, res.user);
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
          {tr('Read-Only Edition', 'Édition Lecture Seule', 'نسخة للقراءة فقط')}
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
          {tr('Sign In to MIZANUTRA', 'Connexion à MIZANUTRA', 'تسجيل الدخول إلى MIZANUTRA')}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[var(--mz-muted)]">
          {tr(
            'Explore the Algerian Food Encyclopedia, raw vs. cooked composition tables, meal diary, and clinical calculators without creating an account.',
            'Consultez l’Encyclopédie alimentaire algérienne, les tables cru/cuit, le journal de repas et les calculateurs cliniques sans créer de compte.',
            'تصفح موسوعة الأطباق الجزائرية، وجداول التركيب الغذائي، ومفكرة الوجبات، والحاسبات السريرية دون الحاجة لإنشاء حساب.'
          )}
        </p>
      </div>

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

      <form onSubmit={handleSubmit} className="space-y-4">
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
          />
        </div>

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
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{tr('Sign In', 'Se Connecter', 'تسجيل الدخول')}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
