import { ShieldAlert } from 'lucide-react';
import { Language } from '../types/nutrition';

interface MedicalDisclaimerBannerProps {
  lang: Language;
  compact?: boolean;
  className?: string;
}

export function MedicalDisclaimerBanner({
  lang,
  compact = false,
  className = '',
}: MedicalDisclaimerBannerProps) {
  const title =
    lang === 'ar'
      ? 'تنبيه تعليمي وطبي'
      : lang === 'fr'
      ? 'Avertissement Éducatif & Médical'
      : 'Educational & Medical Disclaimer';

  const body =
    lang === 'ar'
      ? 'جميع النتائج التغذوية والحاسبات في MIZANUTRA مخصّصة للأغراض التعليمية والإرشادية فقط، ولا تُعد بديلاً عن التشخيص الطبي أو الوصفة العلاجية الفردية. استشر طبيبك أو أخصائي التغذية في الحالات المزمنة أو الحمل أو الرضاعة أو للأطفال.'
      : lang === 'fr'
      ? 'Les valeurs et calculateurs de MIZANUTRA sont fournis à titre éducatif uniquement et ne constituent pas un avis médical, un diagnostic ni une prescription personnalisée. Consultez un médecin ou diététicien en cas de pathologie, grossesse, allaitement ou suivi pédiatrique.'
      : 'MIZANUTRA nutrition figures and calculators are for educational reference only and do not constitute individualized medical advice, diagnosis, or clinical prescription. Consult a physician or registered dietitian for chronic conditions, pregnancy, lactation, or pediatric care.';

  return (
    <aside
      role="note"
      aria-label={title}
      className={`rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      } leading-relaxed text-[var(--mz-mod-text)] ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <span className="font-semibold">{title}: </span>
          <span>{body}</span>
        </div>
      </div>
    </aside>
  );
}
