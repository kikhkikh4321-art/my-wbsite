import { useState } from 'react';
import { KeyRound, Lock, LogOut, ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react';
import type { AuthStatusInfo, AuthUser, Language } from '../types/nutrition';
import { ApiError, loginAdminCredentials, loginAdminPasscode } from '../utils/api';
import { formatApiError } from '../utils/errorMessages';

interface AdminAuthGateProps {
  lang: Language;
  authStatus: AuthStatusInfo;
  authLoading: boolean;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onSignOut: () => void;
  onBackToCatalog: () => void;
}

export function AdminAuthGate({
  lang,
  authStatus,
  authLoading,
  onAuthenticated,
  onSignOut,
  onBackToCatalog,
}: AdminAuthGateProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  const [mode, setMode] = useState<'passcode' | 'account'>('passcode');
  const [passcode, setPasscode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const [totpInput, setTotpInput] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentUser = authStatus.user;

  if (authLoading) {
    return (
      <section className="mz-card mx-auto max-w-xl p-8 text-center">
        <p className="text-sm text-[var(--mz-muted)]">
          {tr(
            'Verifying administrator authorization...',
            'Vérification de l’autorisation administrateur...',
            'جارٍ التحقق من صلاحيات المشرف...'
          )}
        </p>
      </section>
    );
  }

  if (currentUser && currentUser.role !== 'admin') {
    return (
      <section
        data-testid="admin-forbidden-panel"
        className="mz-animate-in mz-card mx-auto max-w-2xl space-y-5 border-[var(--mz-high-border)] p-6 sm:p-8"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--mz-high-bg)] text-[var(--mz-high-text)]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--mz-high-text)]">
              {tr('Access Restricted', 'Accès Restreint', 'الوصول مقيّد')}
            </p>
            <h1 className="font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
              {tr(
                'Administrator Privileges Required',
                'Droits Administrateur Requis',
                'يتطلب صلاحيات المشرف المخوّل'
              )}
            </h1>
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 text-xs leading-relaxed text-[var(--mz-muted)]">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-[var(--mz-ink-strong)]">
            <UserCheck className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
            <span>{currentUser.displayName}</span>
            <span className="font-mono text-[11px] font-normal text-[var(--mz-subtle)]">
              ({currentUser.email})
            </span>
            <span className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2 py-0.5 text-[11px]">
              {tr('Member Account · Read-Only', 'Compte Membre · Lecture Seule', 'حساب عضو · قراءة فقط')}
            </span>
          </p>
          <p>
            {tr(
              'Your member account provides read-only access to the published encyclopedia. Editing food records, approving submissions, or importing files requires an authorized administrator sign-in.',
              'Votre compte membre offre un accès en lecture seule à l’encyclopédie publiée. La modification des fiches, l’approbation et l’importation de fichiers sont réservées aux administrateurs.',
              'يمنحك حساب العضو صلاحية القراءة فقط للموسوعة المنشورة. تعديل السجلات أو اعتمادها أو استيراد الملفات مقتصر على المشرفين المخوّلين.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
          >
            {tr('Return to Encyclopedia', 'Retour à l’Encyclopédie', 'العودة إلى الموسوعة')}
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setPasscode('');
              onSignOut();
            }}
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
      if (mode === 'passcode') {
        const res = await loginAdminPasscode(passcode.trim());
        setPasscode('');
        onAuthenticated(res.token, res.user);
      } else {
        const res = await loginAdminCredentials({
          email,
          password,
          ...(needsTotp && totpInput.trim()
            ? useRecovery
              ? { recoveryCode: totpInput.trim() }
              : { totpCode: totpInput.trim() }
            : {}),
        });
        setPassword('');
        setTotpInput('');
        setNeedsTotp(false);
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOTP_REQUIRED') {
        setNeedsTotp(true);
      }
      setErrorMsg(
        formatApiError(err, lang, {
          en: 'Unable to verify administrator credentials right now.',
          fr: 'Impossible de vérifier les identifiants administrateur pour le moment.',
          ar: 'تعذر التحقق من بيانات المشرف في الوقت الحالي.',
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      data-testid="admin-auth-gate"
      className="mz-animate-in mz-card mx-auto max-w-xl space-y-6 p-6 sm:p-8"
    >
      <div className="flex items-start gap-3 border-b border-[var(--mz-border)] pb-5">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--mz-primary-soft)] text-[var(--mz-primary)]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
            {tr(
              'Protected Administration Page',
              'Page d’Administration Protégée',
              'صفحة الإدارة المحمية'
            )}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
            {tr(
              'Encyclopedia Administrator Sign In',
              'Connexion Administrateur',
              'تسجيل دخول مشرف الموسوعة'
            )}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[var(--mz-muted)]">
            {tr(
              'Only authorized administrators can add, edit, approve, or import encyclopedia entries. Visitors and standard members have read-only access.',
              'Seuls les administrateurs autorisés peuvent ajouter, modifier, approuver ou importer des fiches. Les visiteurs disposent d’un accès en lecture seule.',
              'يُسمح للمشرفين المخوّلين فقط بإضافة السجلات أو تعديلها أو اعتمادها أو استيراد الملفات. للزوار والأعضاء صلاحية القراءة فقط.'
            )}
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label={tr('Administrator sign-in method', 'Méthode de connexion', 'طريقة دخول المشرف')}
        className="inline-flex rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5 text-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'passcode'}
          onClick={() => {
            setMode('passcode');
            setErrorMsg(null);
          }}
          className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold ${
            mode === 'passcode'
              ? 'bg-[var(--mz-btn-primary)] text-white'
              : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
          }`}
        >
          {tr('Server Passcode', 'Code Serveur', 'رمز الخادم')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'account'}
          onClick={() => {
            setMode('account');
            setErrorMsg(null);
          }}
          className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold ${
            mode === 'account'
              ? 'bg-[var(--mz-btn-primary)] text-white'
              : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
          }`}
        >
          {tr('Named Admin Account (+2FA)', 'Compte Admin (+2FA)', 'حساب مشرف (+تحقق ثنائي)')}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'passcode' ? (
          <div>
            <label htmlFor="admin-passcode-input" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Administrator Passcode*', 'Code Administrateur*', 'رمز مرور المشرف*')}
            </label>
            <input
              id="admin-passcode-input"
              type="password"
              required
              autoComplete="current-password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={tr('Enter administrator passcode', 'Saisir le code administrateur', 'أدخل رمز مرور المشرف')}
              className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
            />
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="admin-email-input" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Administrator Email*', 'E-mail Administrateur*', 'بريد المشرف*')}
              </label>
              <input
                id="admin-email-input"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="curator@mizanutra.dz"
                className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
              />
            </div>
            <div>
              <label htmlFor="admin-password-input" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Password*', 'Mot de passe*', 'كلمة المرور*')}
              </label>
              <input
                id="admin-password-input"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--mz-ink-strong)]"
              />
            </div>

            {needsTotp && (
              <div className="space-y-2 rounded-xl border border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)]/30 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-totp-input"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mz-ink-strong)]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                    <span>
                      {useRecovery
                        ? tr('Single-Use Recovery Code*', 'Code de Récupération*', 'رمز الاسترداد*')
                        : tr('6-Digit Authenticator Code*', 'Code TOTP à 6 chiffres*', 'رمز التحقق (6 أرقام)*')}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setUseRecovery((prev) => !prev);
                      setTotpInput('');
                    }}
                    className="cursor-pointer text-[11px] font-semibold text-[var(--mz-primary)] underline"
                  >
                    {useRecovery
                      ? tr('Use 6-digit code', 'Utiliser code TOTP', 'استخدام رمز التطبيق')
                      : tr('Use recovery code', 'Utiliser code de secours', 'استخدام رمز استرداد')}
                  </button>
                </div>
                <input
                  id="admin-totp-input"
                  type="text"
                  required
                  value={totpInput}
                  onChange={(e) => setTotpInput(e.target.value)}
                  placeholder={useRecovery ? 'ABCD-1234' : '123456'}
                  className="w-full rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-2 font-mono text-sm text-[var(--mz-ink-strong)]"
                />
              </div>
            )}
          </>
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
            onClick={onBackToCatalog}
            className="cursor-pointer text-xs font-semibold text-[var(--mz-muted)] underline-offset-4 hover:text-[var(--mz-primary)] hover:underline"
          >
            {tr('Return to Encyclopedia', 'Retour à l’Encyclopédie', 'العودة إلى الموسوعة')}
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--mz-btn-primary)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{tr('Admin Sign In', 'Connexion Admin', 'دخول المشرف')}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
