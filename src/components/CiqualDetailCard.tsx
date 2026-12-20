import { ExternalLink, Info, X } from 'lucide-react';
import {
  CIQUAL_CATEGORY_LABELS,
  CIQUAL_SOURCE_DOI,
  CIQUAL_SOURCE_NAME,
  CIQUAL_SOURCE_VERSION_DATE,
  type CiqualFoodRecord,
  type CiqualNutrientKey,
} from '../types/ciqual';
import type { Language } from '../types/nutrition';
import {
  formatCiqualNutrientValue,
  formatCiqualStateLabel,
  getCiqualDisplayName,
} from '../utils/ciqualHelpers';

interface CiqualDetailCardProps {
  record: CiqualFoodRecord;
  lang: Language;
  onClose: () => void;
}

interface NutrientRowDef {
  key: CiqualNutrientKey;
  unit: string;
  en: string;
  fr: string;
  ar: string;
  note?: { en: string; fr: string; ar: string };
}

const ENERGY_PROXIMATE_ROWS: readonly NutrientRowDef[] = [
  {
    key: 'energy_kcal',
    unit: 'kcal',
    en: 'Energy (EU 1169/2011)',
    fr: 'Énergie (UE 1169/2011)',
    ar: 'الطاقة (EU 1169/2011)',
  },
  {
    key: 'energy_kj',
    unit: 'kJ',
    en: 'Energy (EU 1169/2011)',
    fr: 'Énergie (UE 1169/2011)',
    ar: 'الطاقة (EU 1169/2011)',
  },
  { key: 'water_g', unit: 'g', en: 'Water', fr: 'Eau', ar: 'الماء' },
  {
    key: 'protein_g',
    unit: 'g',
    en: 'Protein (Jones factor)',
    fr: 'Protéines (facteur de Jones)',
    ar: 'البروتين (معامل جونز)',
    note: {
      en: 'Distinct from N × 6.25 crude protein',
      fr: 'Distinct des protéines brutes N × 6,25',
      ar: 'مختلف عن البروتين الخام N × 6.25',
    },
  },
  {
    key: 'protein_crude_g',
    unit: 'g',
    en: 'Protein, crude (N × 6.25)',
    fr: 'Protéines brutes (N × 6,25)',
    ar: 'البروتين الخام (N × 6.25)',
    note: {
      en: 'Total nitrogen multiplied by 6.25',
      fr: 'Azote total multiplié par 6,25',
      ar: 'النيتروجين الكلي مضروباً في 6.25',
    },
  },
  {
    key: 'carbs_g',
    unit: 'g',
    en: 'Carbohydrates (available)',
    fr: 'Glucides (disponibles)',
    ar: 'الكربوهيدرات (المتاحة)',
    note: {
      en: 'Dietary fibre is NOT included in carbs_g',
      fr: 'Les fibres ne sont PAS incluses dans les glucides',
      ar: 'الألياف الغذائية غير مشمولة في الكربوهيدرات',
    },
  },
  { key: 'sugars_g', unit: 'g', en: 'Sugars', fr: 'Sucres', ar: 'السكريات' },
  { key: 'starch_g', unit: 'g', en: 'Starch', fr: 'Amidon', ar: 'النشا' },
  { key: 'fibre_g', unit: 'g', en: 'Dietary fibre', fr: 'Fibres alimentaires', ar: 'الألياف الغذائية' },
  { key: 'fat_g', unit: 'g', en: 'Total fat', fr: 'Lipides', ar: 'الدهون الكلية' },
];

const FATTY_ACID_ROWS: readonly NutrientRowDef[] = [
  { key: 'sat_fat_g', unit: 'g', en: 'Saturated fat', fr: 'Acides gras saturés', ar: 'الدهون المشبعة' },
  { key: 'mono_fat_g', unit: 'g', en: 'Monounsaturated fat', fr: 'Acides gras mono-insaturés', ar: 'الدهون الأحادية غير المشبعة' },
  { key: 'poly_fat_g', unit: 'g', en: 'Polyunsaturated fat', fr: 'Acides gras poly-insaturés', ar: 'الدهون المتعددة غير المشبعة' },
  { key: 'cholesterol_mg', unit: 'mg', en: 'Cholesterol', fr: 'Cholestérol', ar: 'الكوليسترول' },
];

const MINERAL_ROWS: readonly NutrientRowDef[] = [
  { key: 'salt_g', unit: 'g', en: 'Salt (NaCl equiv.)', fr: 'Sel (éq. NaCl)', ar: 'الملح' },
  { key: 'sodium_mg', unit: 'mg', en: 'Sodium (Na)', fr: 'Sodium (Na)', ar: 'الصوديوم (Na)' },
  { key: 'potassium_mg', unit: 'mg', en: 'Potassium (K)', fr: 'Potassium (K)', ar: 'البوتاسيوم (K)' },
  { key: 'phosphorus_mg', unit: 'mg', en: 'Phosphorus (P)', fr: 'Phosphore (P)', ar: 'الفوسفور (P)' },
  { key: 'calcium_mg', unit: 'mg', en: 'Calcium (Ca)', fr: 'Calcium (Ca)', ar: 'الكالسيوم (Ca)' },
  { key: 'magnesium_mg', unit: 'mg', en: 'Magnesium (Mg)', fr: 'Magnésium (Mg)', ar: 'المغنيسيوم (Mg)' },
  { key: 'iron_mg', unit: 'mg', en: 'Iron (Fe)', fr: 'Fer (Fe)', ar: 'الحديد (Fe)' },
  { key: 'zinc_mg', unit: 'mg', en: 'Zinc (Zn)', fr: 'Zinc (Zn)', ar: 'الزنك (Zn)' },
  { key: 'iodine_ug', unit: 'µg', en: 'Iodine (I)', fr: 'Iode (I)', ar: 'اليود (I)' },
  { key: 'selenium_ug', unit: 'µg', en: 'Selenium (Se)', fr: 'Sélénium (Se)', ar: 'السيلينيوم (Se)' },
];

const VITAMIN_ROWS: readonly NutrientRowDef[] = [
  { key: 'vitamin_a_re_ug', unit: 'µg RE', en: 'Vitamin A (RE)', fr: 'Vitamine A (ER)', ar: 'فيتامين A (مكافئ الريتينول)' },
  { key: 'vitamin_c_mg', unit: 'mg', en: 'Vitamin C', fr: 'Vitamine C', ar: 'فيتامين C' },
  { key: 'vitamin_d_ug', unit: 'µg', en: 'Vitamin D', fr: 'Vitamine D', ar: 'فيتامين D' },
  { key: 'vitamin_e_mg', unit: 'mg', en: 'Vitamin E', fr: 'Vitamine E', ar: 'فيتامين E' },
  { key: 'vitamin_k1_ug', unit: 'µg', en: 'Vitamin K1', fr: 'Vitamine K1', ar: 'فيتامين K1' },
  { key: 'vitamin_b1_mg', unit: 'mg', en: 'Vitamin B1 (Thiamin)', fr: 'Vitamine B1 (Thiamine)', ar: 'فيتامين B1 (الثيامين)' },
  { key: 'vitamin_b2_mg', unit: 'mg', en: 'Vitamin B2 (Riboflavin)', fr: 'Vitamine B2 (Riboflavine)', ar: 'فيتامين B2 (الريبوفلافين)' },
  { key: 'vitamin_b3_mg', unit: 'mg', en: 'Vitamin B3 (Niacin)', fr: 'Vitamine B3 (Niacine)', ar: 'فيتامين B3 (النياسين)' },
  { key: 'vitamin_b6_mg', unit: 'mg', en: 'Vitamin B6', fr: 'Vitamine B6', ar: 'فيتامين B6' },
  { key: 'folate_dfe_ug', unit: 'µg DFE', en: 'Folate (DFE)', fr: 'Folates totaux (EFA)', ar: 'الفولات (DFE)' },
  { key: 'vitamin_b12_ug', unit: 'µg', en: 'Vitamin B12', fr: 'Vitamine B12', ar: 'فيتامين B12' },
];

export function CiqualDetailCard({ record, lang, onClose }: CiqualDetailCardProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const display = getCiqualDisplayName(record, lang);
  const categoryLabel = CIQUAL_CATEGORY_LABELS[record.app_category]?.[lang] ?? record.app_category;
  const hierarchy = [record.ciqual_group, record.ciqual_subgroup, record.ciqual_subsubgroup]
    .filter(Boolean)
    .join(' › ');
  const showAutoArBadge =
    display.resolvedLang === 'ar' && record.name_ar_status === 'machine_composed_needs_review';

  const renderGroup = (title: string, rows: readonly NutrientRowDef[]) => (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
        {title}
      </h3>
      <div className="overflow-hidden rounded-xl border border-[var(--mz-border)]">
        <table className="w-full text-start text-xs">
          <tbody className="divide-y divide-[var(--mz-border)]">
            {rows.map((row) => {
              const formatted = formatCiqualNutrientValue(record, row.key, lang, row.unit);
              return (
                <tr key={row.key} className="bg-[var(--mz-surface)] even:bg-[var(--mz-surface-subtle)]">
                  <td className="px-3 py-2 text-[var(--mz-ink)]">
                    <span className="font-medium">{row[lang]}</span>
                    {row.note && (
                      <span className="block text-[11px] text-[var(--mz-subtle)]">
                        {row.note[lang]}
                      </span>
                    )}
                  </td>
                  <td
                    className={`px-3 py-2 text-end font-mono tabular-nums whitespace-nowrap ${
                      formatted.isUnavailable
                        ? 'font-sans text-[var(--mz-subtle)]'
                        : formatted.isQualifier
                        ? 'font-semibold text-[var(--mz-mod-text)]'
                        : 'font-semibold text-[var(--mz-ink-strong)]'
                    }`}
                  >
                    {formatted.isUnavailable ? (
                      formatted.text
                    ) : (
                      <span dir="ltr" className="inline-block">
                        {formatted.text}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <section
      data-testid="ciqual-detail-card"
      className="mz-animate-in mz-card space-y-5 border-[var(--mz-primary-border)] p-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[var(--mz-border)] pb-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mz-subtle)]">
            <span className="font-mono font-semibold text-[var(--mz-ink-strong)]">
              #{record.alim_code}
            </span>
            <span aria-hidden="true">·</span>
            <span>{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{formatCiqualStateLabel(record.state_from_name, lang)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[var(--mz-info-text)]">
              {tr('Reference Table', 'Table de Référence', 'جدول مرجعي')}
            </span>
            <span className="rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--mz-mod-text)]">
              {tr(
                'Not yet reviewed by an expert',
                'Pas encore révisé par un expert',
                'لم يُراجع بعد من قِبل خبير'
              )}
            </span>
            {record.is_average_of_products && (
              <span className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--mz-muted)]">
                {tr(
                  'Average of several products',
                  'Moyenne de plusieurs produits',
                  'متوسط عدة منتجات'
                )}
              </span>
            )}
            {record.is_prepacked_product && (
              <span className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--mz-muted)]">
                {tr('Prepacked product', 'Produit préemballé', 'منتج معبأ مسبقاً')}
              </span>
            )}
          </div>

          <h2
            dir={display.resolvedLang === 'ar' ? 'rtl' : 'ltr'}
            className="flex flex-wrap items-center gap-2 font-display text-xl font-bold text-[var(--mz-ink-strong)]"
          >
            <span>{display.text}</span>
            {showAutoArBadge && (
              <span className="rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-2 py-0.5 font-sans text-[11px] font-semibold text-[var(--mz-mod-text)]">
                {tr('Automatic translation', 'Traduction automatique', 'ترجمة آلية')}
              </span>
            )}
          </h2>

          <div className="flex flex-col gap-0.5 text-xs text-[var(--mz-muted)]">
            <p dir="ltr" className="text-start">
              <span className="font-semibold text-[var(--mz-subtle)]">EN:</span> {record.name_en}
            </p>
            <p dir="ltr" className="text-start">
              <span className="font-semibold text-[var(--mz-subtle)]">FR:</span> {record.name_fr}
            </p>
            {record.name_ar && (
              <p className="flex flex-wrap items-center gap-1.5 text-start">
                <span className="font-semibold text-[var(--mz-subtle)]">AR:</span>
                <span dir="rtl">{record.name_ar}</span>
                {record.name_ar_status === 'machine_composed_needs_review' && (
                  <span className="rounded border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--mz-mod-text)]">
                    {tr('Automatic translation', 'Traduction automatique', 'ترجمة آلية')}
                  </span>
                )}
              </p>
            )}
            {record.name_sci && (
              <p dir="ltr" className="text-start italic text-[var(--mz-subtle)]">
                {record.name_sci}
              </p>
            )}
          </div>

          {hierarchy && (
            <p className="text-[11px] text-[var(--mz-subtle)]" dir="ltr">
              {hierarchy}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tr('Close', 'Fermer', 'إغلاق')}</span>
        </button>
      </div>

      {/* Exact methodology note */}
      <div className="flex items-start gap-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--mz-muted)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
        <p>
          {tr(
            'All values are per 100 g edible portion, reproduced verbatim from Ciqual 2025. Energy follows EU 1169/2011. Protein (Jones factor) and crude protein (N × 6.25) are distinct and never mixed. Dietary fibre is NOT included in carbohydrates. Empty cells display "Unavailable" (never 0).',
            'Toutes les valeurs sont exprimées pour 100 g de portion comestible, reproduites sans modification depuis Ciqual 2025. L’énergie suit le règlement UE 1169/2011. Protéines (facteur de Jones) et protéines brutes (N × 6,25) sont distinctes. Les fibres ne sont PAS incluses dans les glucides. Les cellules vides affichent « Non disponible » (jamais 0).',
            'جميع القيم لكل 100 غ جزء صالح للأكل، منقولة حرفياً من Ciqual 2025. الطاقة وفق لائحة EU 1169/2011. البروتين (معامل جونز) والبروتين الخام (N × 6.25) مختلفان ولا يُخلطان. الألياف غير مشمولة في الكربوهيدرات. الخلايا الفارغة تظهر «غير متوفر» وليس 0 أبداً.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {renderGroup(
          tr('Energy & Proximates (per 100 g)', 'Énergie & Macronutriments (pour 100 g)', 'الطاقة والعناصر الكبرى (لكل 100 غ)'),
          ENERGY_PROXIMATE_ROWS
        )}
        <div className="space-y-5">
          {renderGroup(
            tr('Fatty Acids & Cholesterol (per 100 g)', 'Acides gras & Cholestérol (pour 100 g)', 'الأحماض الدهنية والكوليسترول (لكل 100 غ)'),
            FATTY_ACID_ROWS
          )}
          {renderGroup(
            tr('Salt & Minerals (per 100 g)', 'Sel & Minéraux (pour 100 g)', 'الملح والمعادن (لكل 100 غ)'),
            MINERAL_ROWS
          )}
        </div>
      </div>

      {renderGroup(
        tr('Vitamins (per 100 g)', 'Vitamines (pour 100 g)', 'الفيتامينات (لكل 100 غ)'),
        VITAMIN_ROWS
      )}

      {/* Source & License Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--mz-border)] pt-3 text-xs text-[var(--mz-subtle)]">
        <p>
          <span className="font-semibold text-[var(--mz-ink)]">{record.source || CIQUAL_SOURCE_NAME}</span>{' '}
          · ID <span className="font-mono">{record.id}</span> ·{' '}
          {tr('Version', 'Version', 'الإصدار')} {record.source_version_date || CIQUAL_SOURCE_VERSION_DATE}
        </p>
        <a
          href={record.source_doi || CIQUAL_SOURCE_DOI}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[var(--mz-primary)] hover:underline"
        >
          <span>DOI</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
