import { useRef, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types/nutrition';

export function PWAInstallButton({
  lang,
  compact = false,
}: {
  lang: Language;
  compact?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  useDialogAccessibility(showIOSGuide, dialogRef, () => setShowIOSGuide(false));

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label={tr('Install MIZANUTRA app', 'Installer l’application MIZANUTRA', 'تثبيت تطبيق ميزانوترا')}
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)] px-2.5 text-xs font-semibold text-[var(--mz-primary)] hover:bg-[var(--mz-btn-primary)] hover:text-white whitespace-nowrap sm:h-9"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'inline' : 'hidden xl:inline'}>
          {tr('Install App', 'Installer', 'تثبيت')}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label={tr('Install on iPhone or iPad', 'Installer sur iOS', 'التثبيت على iOS')}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)] whitespace-nowrap sm:h-9"
        >
          <Smartphone className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
          <span className={compact ? 'inline' : 'hidden xl:inline'}>
            {tr('Install App', 'Installer', 'تثبيت')}
          </span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--mz-backdrop)] p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              ref={dialogRef}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="mz-card w-full max-w-sm space-y-3 p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h2
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-[var(--mz-ink-strong)]"
                >
                  {tr('Install MIZANUTRA on iOS', 'Installer sur iPhone / iPad', 'تثبيت ميزانوترا على آيفون')}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={tr('Close dialog', 'Fermer', 'إغلاق')}
                  className="cursor-pointer rounded-lg p-1 text-[var(--mz-muted)] hover:bg-[var(--mz-surface-subtle)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="list-decimal space-y-1.5 ps-5 text-xs leading-relaxed text-[var(--mz-muted)]">
                <li>
                  {tr(
                    'Tap the Share button in Safari.',
                    'Appuyez sur le bouton Partager dans Safari.',
                    'اضغط على زر المشاركة (Share) في متصفح Safari.'
                  )}
                </li>
                <li>
                  {tr(
                    'Scroll down and choose "Add to Home Screen".',
                    'Sélectionnez « Sur l’écran d’accueil ».',
                    'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).'
                  )}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full cursor-pointer rounded-xl bg-[var(--mz-btn-primary)] py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
              >
                {tr('Done', 'Compris', 'تم')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  const msg =
    lang === 'ar'
      ? 'وضع عدم الاتصال — يتم استخدام البيانات المحفوظة مؤقتاً.'
      : lang === 'fr'
      ? 'Mode hors ligne — Données en cache utilisées.'
      : 'Offline mode — Cached nutrition catalog active.';

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-mod-text)] shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{msg}</span>
    </div>
  );
}
