/**
 * Exact clinical safety / caution strings that intentionally contain strict terms
 * (e.g., "Never adjust prescribed insulin...") so the wording quality linter
 * distinguishes safety directives from absolutist food-benefit overclaims.
 */
export const WORDING_SAFETY_ALLOWLIST = new Set<string>([
  'Never adjust prescribed insulin or oral diabetes medications without consulting your physician.',
  'Ne modifiez jamais vos doses d’insuline ou d’antidiabétiques sans avis médical.',
  'لا تغيّر أبداً جرعات الأنسولين أو أدوية السكري دون استشارة طبيبك.',
  'Nutritional needs change significantly between early CKD (stages 1–3) and advanced CKD (stages 4–5). Always match potassium, phosphorus, and protein choices to your own serum lab values and nephrologist targets.',
  'Les besoins varient nettement entre les stades 1–3 et les stades 4–5 avant dialyse. Adaptez toujours potassium, phosphore et protéines selon vos bilans biologiques et l’avis de votre néphrologue.',
  'تختلف الاحتياجات الغذائية بشكل واضح بين المراحل المبكرة (1–3) والمتقدمة (4–5). اضبط البوتاسيوم والفوسفور والبروتين دائماً حسب تحاليل الدم وتوجيهات طبيب الكلى.',
]);

export function isAllowListedWording(sentenceOrField: string): boolean {
  const normalized = sentenceOrField.trim();
  if (WORDING_SAFETY_ALLOWLIST.has(normalized)) return true;
  for (const allowed of WORDING_SAFETY_ALLOWLIST) {
    if (normalized.includes(allowed)) return true;
  }
  return false;
}
