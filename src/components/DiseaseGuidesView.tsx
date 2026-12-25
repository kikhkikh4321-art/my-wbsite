import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Moon,
  Printer,
  Search,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { getGuideItemsForVariant } from '../data/diseaseGuides';
import { pickText } from '../i18n/translations';
import type {
  DiseaseClinicalCategory,
  DiseaseFoodGroup,
  DiseaseGuide,
  DiseaseGuideItem,
  DiseaseGuideLevel,
} from '../types/diseaseGuides';
import type { ActiveTab, AlgerianDish, FoodItem, Language } from '../types/nutrition';
import { matchesMultilingualSearch } from '../utils/formatters';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';

interface DiseaseGuidesViewProps {
  lang: Language;
  guides: DiseaseGuide[];
  foods: FoodItem[];
  dishes: AlgerianDish[];
  selectedGuideId?: string;
  selectedVariantId?: string;
  onSelectGuide: (guideId: string | undefined, variantId?: string) => void;
  onInspectFood: (food: FoodItem) => void;
  onInspectDish: (dish: AlgerianDish) => void;
  onAddFoodToDiary?: (food: FoodItem) => void;
  onAddDishToDiary?: (dish: AlgerianDish) => void;
  onNavigate: (tab: ActiveTab) => void;
}

const CATEGORY_LABELS: Record<DiseaseClinicalCategory | 'all', { en: string; fr: string; ar: string }> = {
  all: { en: 'All Conditions', fr: 'Toutes', ar: 'جميع الحالات' },
  metabolic_cardio: { en: 'Metabolic & Heart', fr: 'Métabolique & Cœur', ar: 'الأيض والقلب' },
  renal: { en: 'Kidney & Dialysis', fr: 'Rein & Dialyse', ar: 'الكلى والتصفية' },
  digestive: { en: 'Digestive', fr: 'Digestif', ar: 'الجهاز الهضمي' },
  bone_blood: { en: 'Bone, Joint & Blood', fr: 'Os, Articulations & Sang', ar: 'العظام والمفاصل والدم' },
  maternal: { en: 'Maternal', fr: 'Maternité', ar: 'صحة الأم' },
};

const FOOD_GROUP_LABELS: Record<DiseaseFoodGroup | 'all', { en: string; fr: string; ar: string }> = {
  all: { en: 'All food groups', fr: 'Toutes catégories d’aliments', ar: 'كل المجموعات الغذائية' },
  grains_breads: { en: 'Grains & Breads', fr: 'Céréales & Pains', ar: 'الحبوب والخبز' },
  legumes: { en: 'Legumes', fr: 'Légumineuses', ar: 'البقوليات' },
  vegetables: { en: 'Vegetables', fr: 'Légumes', ar: 'الخضروات' },
  fruits: { en: 'Fruits', fr: 'Fruits', ar: 'الفواكه' },
  proteins: { en: 'Proteins (Fish, Poultry, Meat, Eggs)', fr: 'Protéines (Poisson, Volaille, Viande, Œufs)', ar: 'البروتينات (سمك، دواجن، لحوم، بيض)' },
  dairy: { en: 'Dairy & Fermented Milk', fr: 'Laitages & Fermentés', ar: 'الألبان ومشتقاتها' },
  fats_oils: { en: 'Fats, Oils & Nuts', fr: 'Matières Grasses & Oléagineux', ar: 'الزيوت والمكسرات' },
  beverages: { en: 'Beverages', fr: 'Boissons', ar: 'المشروبات' },
  spices_condiments: { en: 'Spices, Olives & Condiments', fr: 'Épices, Olives & Condiments', ar: 'التوابل والزيتون والمنكهات' },
  sweets_snacks: { en: 'Sweets & Pastries', fr: 'Pâtisseries & Douceurs', ar: 'الحلويات والمقليات' },
};

export function DiseaseGuidesView({
  lang,
  guides,
  foods,
  dishes,
  selectedGuideId,
  selectedVariantId,
  onSelectGuide,
  onInspectFood,
  onInspectDish,
  onAddFoodToDiary,
  onAddDishToDiary,
  onNavigate,
}: DiseaseGuidesViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  // Directory filters
  const [directorySearch, setDirectorySearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DiseaseClinicalCategory | 'all'>('all');

  // Detail filters & methodology panel
  const [itemSearch, setItemSearch] = useState('');
  const [foodGroupFilter, setFoodGroupFilter] = useState<DiseaseFoodGroup | 'all'>('all');
  const [expandedWhyIds, setExpandedWhyIds] = useState<Record<string, boolean>>({});
  const [expandAllWhy, setExpandAllWhy] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);

  const foodById = useMemo(() => {
    const map = new Map<string, FoodItem>();
    for (const f of foods) map.set(f.id, f);
    return map;
  }, [foods]);

  const dishById = useMemo(() => {
    const map = new Map<string, AlgerianDish>();
    for (const d of dishes) map.set(d.id, d);
    return map;
  }, [dishes]);

  const selectedGuide = useMemo(
    () => (selectedGuideId ? guides.find((g) => g.id === selectedGuideId) : undefined),
    [guides, selectedGuideId]
  );

  const filteredDirectoryGuides = useMemo(() => {
    return guides.filter((guide) => {
      if (selectedCategory !== 'all' && guide.category !== selectedCategory) return false;
      if (!directorySearch.trim()) return true;
      const itemLabels = guide.variants
        ? guide.variants.flatMap((v) =>
            [...v.allowed, ...v.moderate, ...v.avoid].flatMap((i) => [
              i.label.en,
              i.label.fr,
              i.label.ar,
            ])
          )
        : [...(guide.allowed ?? []), ...(guide.moderate ?? []), ...(guide.avoid ?? [])].flatMap(
            (i) => [i.label.en, i.label.fr, i.label.ar]
          );
      return matchesMultilingualSearch(directorySearch, [
        guide.name.en,
        guide.name.fr,
        guide.name.ar,
        guide.shortName.en,
        guide.shortName.fr,
        guide.shortName.ar,
        guide.summary.en,
        guide.summary.fr,
        guide.summary.ar,
        ...(guide.aliases ?? []),
        ...itemLabels,
      ]);
    });
  }, [guides, selectedCategory, directorySearch]);

  const openGuideDetail = (guideId: string) => {
    setItemSearch('');
    setFoodGroupFilter('all');
    setExpandedWhyIds({});
    setExpandAllWhy(false);
    onSelectGuide(guideId);
  };

  const toggleWhy = (itemId: string) => {
    setExpandedWhyIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const methodologyPanel = showMethodology ? (
    <section
      aria-label={tr('How these guides are made', 'Comment ces guides sont élaborés', 'كيف تُعد هذه الأدلة')}
      data-testid="conditions-methodology-panel"
      className="mz-card p-5 sm:p-6 space-y-3 border-[var(--mz-primary-border)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--mz-ink-strong)]">
          <BookOpen className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
          <h2>
            {tr(
              'How These Condition Guides Are Made',
              'Méthodologie des Guides par Pathologie',
              'منهجية إعداد الأدلة الغذائية للأمراض'
            )}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowMethodology(false)}
          className="cursor-pointer text-xs font-semibold text-[var(--mz-primary)] hover:underline whitespace-nowrap shrink-0"
        >
          {tr('Close', 'Fermer', 'إغلاق')}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 text-xs leading-relaxed text-[var(--mz-muted)] md:grid-cols-3">
        <div className="space-y-1">
          <p className="font-semibold text-[var(--mz-ink-strong)]">
            {tr('1. Named Public Guidelines', '1. Recommandations Officielles Nommées', '1. إرشادات سريرية مسماة')}
          </p>
          <p>
            {tr(
              'Food lists synthesize published medical nutrition guidance from WHO, ADA, IDF-DAR, KDIGO, KDOQI, ESC/EAS, ESPEN, ECCO, AGA, ESPGHAN, ACR, EASL, IOF, and FIGO adapted to everyday Algerian cuisine.',
              'Les listes synthétisent les recommandations publiées (OMS, ADA, IDF-DAR, KDIGO, ESC/EAS, ESPEN, ECCO, ESPGHAN, EASL, IOF, FIGO) adaptées au contexte culinaire algérien.',
              'تستخلص القوائم توصيات هيئات علمية معتمدة (منظمة الصحة العالمية، ADA، IDF-DAR، KDIGO، ESPEN، EASL، FIGO...) مع تكييفها للمطبخ الجزائري.'
            )}
          </p>
        </div>
        <div className="space-y-1">
          <p className="font-semibold text-[var(--mz-ink-strong)]">
            {tr('2. Honest Draft Status & Safety', '2. Statut Brouillon & Prudence Clinique', '2. حالة المسودة والضوابط')}
          </p>
          <p>
            {tr(
              'Every guide explicitly states "Draft — pending clinical review" until signed off by a credentialed human clinician from our allow-list. No nutrient figures, prevalence stats, or dosages are ever fabricated.',
              'Chaque guide affiche explicitement « Brouillon — en attente de validation clinique » tant qu’il n’est pas signé par un clinicien agréé. Aucune donnée n’est inventée.',
              'يحمل كل دليل حالة «مسودة قيد المراجعة السريرية» بصدق حتى يراجعه طبيب أو أخصائي مسجل في قائمة المراجعين، دون أي أرقام أو نسب مختلقة.'
            )}
          </p>
        </div>
        <div className="space-y-1">
          <p className="font-semibold text-[var(--mz-ink-strong)]">
            {tr('3. Three-Level Governance & Data Source', '3. Gouvernance & Source des Données', '3. حوكمة المستويات الثلاثة ومصدر البيانات')}
          </p>
          <p>
            {tr(
              'Content is curated and updated directly by the site owner. Guides remain marked as draft pending clinical review until reviewed against documented primary references.',
              'Le contenu est mis à jour directement par le propriétaire du site. Les guides restent marqués comme brouillons en attente de révision clinique.',
              'يُحدَّث المحتوى مباشرة من طرف مالك الموقع، وتبقى الأدلة موسومة كمسودات بانتظار المراجعة السريرية وفق المراجع العلمية المذكورة المصدر.'
            )}
          </p>
        </div>
      </div>
    </section>
  ) : null;

  // ============================================================================
  // DETAIL VIEW (/conditions/:id)
  // ============================================================================
  if (selectedGuide) {
    const { activeVariantId, allowed, moderate, avoid } = getGuideItemsForVariant(
      selectedGuide,
      selectedVariantId
    );
    const activeVariant = selectedGuide.variants?.find((v) => v.id === activeVariantId);

    const filterItems = (items: DiseaseGuideItem[]) =>
      items.filter((item) => {
        if (foodGroupFilter !== 'all' && item.foodGroup !== foodGroupFilter) return false;
        if (!itemSearch.trim()) return true;
        return matchesMultilingualSearch(itemSearch, [
          item.label.en,
          item.label.fr,
          item.label.ar,
          item.reason.en,
          item.reason.fr,
          item.reason.ar,
          item.portionNote?.en,
          item.portionNote?.fr,
          item.portionNote?.ar,
        ]);
      });

    const filteredAllowed = filterItems(allowed);
    const filteredModerate = filterItems(moderate);
    const filteredAvoid = filterItems(avoid);
    const totalFiltered = filteredAllowed.length + filteredModerate.length + filteredAvoid.length;

    const sectionSpecs: Array<{
      level: DiseaseGuideLevel;
      title: string;
      subtitle: string;
      items: DiseaseGuideItem[];
      allCount: number;
      boxClass: string;
      headerClass: string;
      Icon: typeof CheckCircle2;
    }> = [
      {
        level: 'allowed',
        title: tr('Allowed', 'Aliments Autorisés', 'مسموح به'),
        subtitle: tr(
          'Foundational foods well aligned with standard guidelines for this condition.',
          'Aliments de base adaptés aux recommandations nutritionnelles de cette pathologie.',
          'أغذية أساسية تتناسب عادة مع الإرشادات الغذائية لهذه الحالة.'
        ),
        items: filteredAllowed,
        allCount: allowed.length,
        boxClass: 'border-[var(--mz-good-border)]',
        headerClass: 'bg-[var(--mz-good-bg)] text-[var(--mz-good-text)] border-b border-[var(--mz-good-border)]',
        Icon: CheckCircle2,
      },
      {
        level: 'moderate',
        title: tr('Acceptable in moderation', 'Acceptables avec Modération', 'مقبول باعتدال'),
        subtitle: tr(
          'Depends on portion size, preparation frequency, and individual laboratory targets.',
          'Dépend de la portion, de la fréquence et des bilans biologiques individuels.',
          'يعتمد على حجم الحصة وتكرار التناول والنتائج المخبرية لكل مريض.'
        ),
        items: filteredModerate,
        allCount: moderate.length,
        boxClass: 'border-[var(--mz-mod-border)]',
        headerClass: 'bg-[var(--mz-mod-bg)] text-[var(--mz-mod-text)] border-b border-[var(--mz-mod-border)]',
        Icon: AlertTriangle,
      },
      {
        level: 'avoid',
        title: tr('Avoid', 'À Éviter', 'يُتجنب'),
        subtitle: tr(
          'Routine avoidance or strict restriction is advised in clinical dietary guidance.',
          'Aliments généralement déconseillés ou à limiter strictement selon les recommandations.',
          'أغذية يُنصح بتجنبها أو تقييدها بشدة وفق الإرشادات السريرية.'
        ),
        items: filteredAvoid,
        allCount: avoid.length,
        boxClass: 'border-[var(--mz-high-border)]',
        headerClass: 'bg-[var(--mz-high-bg)] text-[var(--mz-high-text)] border-b border-[var(--mz-high-border)]',
        Icon: Ban,
      },
    ];

    const isClinicallyReviewed =
      selectedGuide.evidenceStatus === 'clinically_reviewed' && Boolean(selectedGuide.review);

    return (
      <div data-testid="condition-detail-view" className="mz-animate-in space-y-6">
        {/* Top Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="back-to-conditions"
            onClick={() => onSelectGuide(undefined)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{tr('All Condition Guides', 'Tous les Guides', 'كل أدلة الأمراض')}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMethodology((v) => !v)}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-2 text-xs font-semibold text-[var(--mz-ink)] hover:border-[var(--mz-primary)] whitespace-nowrap"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
              <span>{tr('How these guides are made', 'Méthodologie', 'كيف تُعد هذه الأدلة')}</span>
            </button>

            <button
              type="button"
              data-testid="condition-print-button"
              onClick={() => window.print()}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--mz-btn-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tr('Print / Save PDF', 'Imprimer / PDF', 'طباعة / حفظ PDF')}</span>
            </button>
          </div>
        </div>

        {methodologyPanel}

        {/* Draft / Review Status Banner */}
        <div
          role="status"
          data-testid="condition-review-banner"
          className={`flex items-start gap-3 rounded-xl border p-4 text-xs leading-relaxed ${
            isClinicallyReviewed
              ? 'border-[var(--mz-good-border)] bg-[var(--mz-good-bg)] text-[var(--mz-good-text)]'
              : 'border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] text-[var(--mz-mod-text)]'
          }`}
        >
          {isClinicallyReviewed ? (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div className="space-y-0.5">
            {isClinicallyReviewed && selectedGuide.review ? (
              <>
                <p className="font-bold">
                  {tr('Clinically reviewed', 'Validé cliniquement', 'مراجع سريرياً')} —{' '}
                  {selectedGuide.review.reviewerName} ({selectedGuide.review.reviewedAt})
                </p>
                {selectedGuide.review.notes && <p>{selectedGuide.review.notes}</p>}
              </>
            ) : (
              <>
                <p className="font-bold">
                  {tr(
                    'Draft — pending expert review. Educational only, not medical advice.',
                    'Brouillon — en attente de révision par un expert. À titre éducatif uniquement, ne constitue pas un avis médical.',
                    'مسودة — قيد مراجعة المختصين. للمعلومات التعليمية فقط، وليست نصيحة طبية.'
                  )}
                </p>
                <p>
                  {tr(
                    'Compiled conservatively from named public guidelines. This guide has not yet been individually signed off by an allow-listed Algerian specialist and must not replace personalized medical advice.',
                    'Synthèse prudente issue de recommandations publiques nommées. Ce guide éducatif n’a pas encore été signé par un clinicien agréé et ne remplace pas un avis médical personnalisé.',
                    'محتوى تمهيدي مستمد من إرشادات علمية عامة مسماة، لم يوقّع عليه بعد مختص من سجل المراجعين، ولا يغني عن استشارة الطبيب أو أخصائي التغذية.'
                  )}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Hero Header & Counts */}
        <section className="mz-card p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--mz-subtle)]">
              {CATEGORY_LABELS[selectedGuide.category][lang]}
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--mz-ink-strong)] sm:text-3xl">
              {pickText(selectedGuide.name, lang)}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[var(--mz-muted)]">
              {pickText(selectedGuide.summary, lang)}
            </p>
            <p
              data-testid="condition-author-date"
              className="text-xs leading-relaxed text-[var(--mz-subtle)]"
            >
              {lang === 'ar' ? (
                <>
                  أُعدّ بواسطة فريق <bdi dir="ltr">MIZANUTRA</bdi> · آخر تحديث: <bdi dir="ltr">24</bdi> ديسمبر <bdi dir="ltr">2026</bdi> · لم يُراجع بعد من قبل أخصائي مسمى
                </>
              ) : lang === 'fr' ? (
                "Compilé par l'équipe MIZANUTRA · Dernière mise à jour : 24 décembre 2026 · Pas encore revu par un spécialiste nommé"
              ) : (
                'Compiled by MIZANUTRA team · Last updated 24 December 2026 · Not yet reviewed by a named specialist'
              )}
            </p>
          </div>

          {/* Compact Counts Strip */}
          <div
            data-testid="condition-counts-strip"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--mz-border)] pt-4 text-xs font-semibold tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5 text-[var(--mz-good-text)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {allowed.length} {tr('Allowed', 'Autorisés', 'مسموح')}
              </span>
            </span>
            <span aria-hidden="true" className="text-[var(--mz-subtle)]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--mz-mod-text)]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {moderate.length} {tr('Moderate', 'Modérés', 'باعتدال')}
              </span>
            </span>
            <span aria-hidden="true" className="text-[var(--mz-subtle)]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--mz-high-text)]">
              <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {avoid.length} {tr('Avoid', 'À éviter', 'يُتجنب')}
              </span>
            </span>
          </div>

          {/* Variant Tabs (CKD stages, Crohn's remission vs flare) */}
          {selectedGuide.variants && selectedGuide.variants.length > 0 && (
            <div className="space-y-3 border-t border-[var(--mz-border)] pt-4">
              <div
                role="tablist"
                aria-label={tr('Clinical stage or phase', 'Stade ou phase clinique', 'المرحلة السريرية')}
                className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-1"
              >
                {selectedGuide.variants.map((variant) => {
                  const isActive = variant.id === activeVariantId;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-testid={`variant-tab-${variant.id}`}
                      onClick={() => onSelectGuide(selectedGuide.id, variant.id)}
                      className={`min-h-[38px] cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[var(--mz-btn-primary)] text-white shadow-xs'
                          : 'text-[var(--mz-muted)] hover:text-[var(--mz-ink-strong)]'
                      }`}
                    >
                      {pickText(variant.label, lang)}
                    </button>
                  );
                })}
              </div>
              {activeVariant && (
                <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
                  {pickText(activeVariant.summary, lang)}
                </p>
              )}
            </div>
          )}
        </section>

        {/* ADA Diabetes Plate Method (Type 2 Diabetes only) */}
        {selectedGuide.id === 'type-2-diabetes' && (
          <section
            data-testid="diabetes-plate-method"
            className="mz-card p-6 space-y-4"
          >
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 flex-1 space-y-3">
                <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
                  {tr(
                    'Build your plate (ADA Diabetes Plate Method)',
                    'Composez votre assiette (Méthode de l’assiette diabétique ADA)',
                    'كوّن طبقك (طريقة طبق السكري من \u2066ADA\u2069)'
                  )}
                </h2>
                <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-primary)]"
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'ar' ? (
                        <>
                          استخدم طبقاً بقطر حوالي <bdi dir="ltr" className="font-semibold">23 cm</bdi> (<bdi dir="ltr">9</bdi> بوصات).
                        </>
                      ) : lang === 'fr' ? (
                        'Utilisez une assiette d’environ 23 cm (9 pouces) de diamètre.'
                      ) : (
                        'Use a plate about 23 cm (9 inches) across.'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'ar' ? (
                        <>
                          املأ <bdi dir="ltr" className="font-semibold">1/2</bdi> الطبق بالخضار غير النشوية (مثل الكوسا، الورقيات الخضراء، اللفت، قلب الخرشوف).
                        </>
                      ) : lang === 'fr' ? (
                        'Remplissez 1/2 de légumes non féculents (ex. courgettes, légumes-feuilles, navets, cœurs d’artichaut).'
                      ) : (
                        'Fill 1/2 with non-starchy vegetables (e.g. zucchini, leafy greens, turnips, artichoke hearts).'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'ar' ? (
                        <>
                          املأ <bdi dir="ltr" className="font-semibold">1/4</bdi> الطبق بالبروتين قليل الدهن (مثل السردين المشوي، صدر الدجاج منزوع الجلد، الزبادي الطبيعي أو اللبن).
                        </>
                      ) : lang === 'fr' ? (
                        'Remplissez 1/4 de protéines maigres (ex. sardines grillées, blanc de poulet sans peau, yaourt nature ou Lben).'
                      ) : (
                        'Fill 1/4 with lean protein (e.g. grilled sardines, skinless chicken breast, plain yogurt or Lben).'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'ar' ? (
                        <>
                          املأ <bdi dir="ltr" className="font-semibold">1/4</bdi> الطبق بالكربوهيدرات عالية الجودة (مثل كسرة الشعير، الكسكس الكامل، العدس، الحمص، الفاصوليا، الفاكهة) — هذا الربع هو الجزء الأكثر تأثيراً على سكر الدم، لذا احرص على إبقائه في حدود ربع الطبق.
                        </>
                      ) : lang === 'fr' ? (
                        'Remplissez 1/4 de glucides de qualité (ex. kesra d’orge, couscous complet, lentilles, pois chiches, haricots, fruits) — ce quart est la portion qui influence le plus la glycémie, limitez-la donc à un quart.'
                      ) : (
                        'Fill 1/4 with quality carbohydrate foods (e.g. barley kesra, whole-wheat couscous, lentils, chickpeas, beans, fruit) — this quarter is the portion that most affects blood glucose, so keep it to one quarter.'
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-subtle)]"
                      aria-hidden="true"
                    />
                    <span>
                      {tr(
                        'Drink water or an unsweetened drink (e.g. unsweetened green mint tea).',
                        'Buvez de l’eau ou une boisson non sucrée (ex. thé vert à la menthe sans sucre).',
                        'اشرب الماء أو مشروباً غير محلى (مثل الشاي الأخضر بالنعناع بدون سكر).'
                      )}
                    </span>
                  </li>
                </ul>
              </div>

              {/* Minimal visual plate diagram */}
              <div className="mx-auto shrink-0 md:mx-0">
                <svg
                  viewBox="0 0 180 180"
                  className="h-40 w-40 sm:h-44 sm:w-44"
                  role="img"
                  aria-label={tr(
                    '23 cm plate divided into 1/2 non-starchy vegetables, 1/4 lean protein, and 1/4 quality carbohydrates',
                    'Assiette de 23 cm divisée en 1/2 légumes non féculents, 1/4 protéines maigres et 1/4 glucides de qualité',
                    'طبق بقطر 23 cm مقسّم إلى 1/2 خضار غير نشوية و1/4 بروتين قليل الدهن و1/4 كربوهيدرات عالية الجودة'
                  )}
                >
                  {/* Outer rim */}
                  <circle
                    cx="90"
                    cy="90"
                    r="84"
                    fill="var(--mz-surface-subtle)"
                    stroke="var(--mz-border)"
                    strokeWidth="2"
                  />
                  {/* Left half: 1/2 Non-starchy vegetables */}
                  <path
                    d="M 90 12 A 78 78 0 0 0 90 168 Z"
                    fill="var(--mz-good-bg)"
                    stroke="var(--mz-border)"
                    strokeWidth="1.5"
                  />
                  {/* Top-right quarter: 1/4 Lean protein */}
                  <path
                    d="M 90 90 L 90 12 A 78 78 0 0 1 168 90 Z"
                    fill="var(--mz-info-bg)"
                    stroke="var(--mz-border)"
                    strokeWidth="1.5"
                  />
                  {/* Bottom-right quarter: 1/4 Quality carbs */}
                  <path
                    d="M 90 90 L 168 90 A 78 78 0 0 1 90 168 Z"
                    fill="var(--mz-mod-bg)"
                    stroke="var(--mz-border)"
                    strokeWidth="1.5"
                  />
                  {/* Labels */}
                  <text
                    x="51"
                    y="87"
                    textAnchor="middle"
                    direction="ltr"
                    fill="var(--mz-good-text)"
                    className="font-mono text-[14px] font-bold"
                  >
                    1/2
                  </text>
                  <text
                    x="51"
                    y="104"
                    textAnchor="middle"
                    fill="var(--mz-good-text)"
                    className="font-sans text-[10px] font-semibold"
                  >
                    {tr('Veggies', 'Légumes', 'خضار')}
                  </text>
                  <text
                    x="123"
                    y="57"
                    textAnchor="middle"
                    direction="ltr"
                    fill="var(--mz-info-text)"
                    className="font-mono text-[13px] font-bold"
                  >
                    1/4
                  </text>
                  <text
                    x="123"
                    y="72"
                    textAnchor="middle"
                    fill="var(--mz-info-text)"
                    className="font-sans text-[9.5px] font-semibold"
                  >
                    {tr('Protein', 'Protéines', 'بروتين')}
                  </text>
                  <text
                    x="123"
                    y="118"
                    textAnchor="middle"
                    direction="ltr"
                    fill="var(--mz-mod-text)"
                    className="font-mono text-[13px] font-bold"
                  >
                    1/4
                  </text>
                  <text
                    x="123"
                    y="133"
                    textAnchor="middle"
                    fill="var(--mz-mod-text)"
                    className="font-sans text-[9.5px] font-semibold"
                  >
                    {tr('Carbs', 'Glucides', 'كربوهيدرات')}
                  </text>
                </svg>
                <p className="mt-1.5 text-center font-mono text-[11px] font-medium text-[var(--mz-muted)]">
                  <bdi dir="ltr">23 cm</bdi>
                </p>
              </div>
            </div>

            <p className="border-t border-[var(--mz-border)] pt-3 text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'There is no single carbohydrate target for everyone. Your personal target depends on your medication, activity, and glucose goals — set it with your physician or dietitian. This plate is a visual starting point, not a prescription.',
                'Il n’existe pas d’objectif glucidique unique valable pour tous. Votre objectif personnel dépend de votre traitement, de votre activité physique et de vos objectifs glycémiques — définissez-le avec votre médecin ou diététicien. Cette assiette est un repère visuel de départ, pas une prescription.',
                'لا يوجد هدف واحد للكربوهيدرات يناسب الجميع. يعتمد هدفك الشخصي على دوائك ونشاطك البدني وأهداف سكر الدم لديك — حدّده مع طبيبك أو أخصائي التغذية. هذا الطبق نقطة بداية بصرية وليس وصفة طبية.'
              )}
            </p>

            <div>
              <a
                href="https://diabetes.org/sites/default/files/2025-07/Nutrition_DFH_Diabetes-Plate-Flyer.pdf"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="diabetes-plate-source-link"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--mz-primary)] hover:underline"
              >
                <span>
                  {tr(
                    'ADA Diabetes Plate',
                    'Assiette diabétique ADA',
                    'طبق السكري من \u2066ADA\u2069'
                  )}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </section>
        )}

        {/* WHO Two Daily Numbers (Hypertension only) */}
        {selectedGuide.id === 'hypertension' && (
          <section
            data-testid="hypertension-who-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {tr(
                'Your two daily numbers (WHO)',
                'Vos deux repères quotidiens (OMS / WHO)',
                'رقماك اليوميان (منظمة الصحة العالمية \u2066WHO\u2069)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Sodium', 'Sodium', 'الصوديوم')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '< 2 000 mg' : '< 2,000 mg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (نحو <bdi dir="ltr">5 g</bdi> ملح)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (~5 g de sel)'
                  ) : (
                    'per day (~5 g salt)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Potassium', 'Potassium', 'البوتاسيوم')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '≥ 3 510 mg' : '≥ 3,510 mg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً من الطعام (<bdi dir="ltr">WHO 2012</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour via l’alimentation (WHO 2012)'
                  ) : (
                    'per day from food (WHO 2012)'
                  )}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الصوديوم: أقل من <bdi dir="ltr" className="font-semibold">2,000 mg</bdi> يومياً — أي نحو <bdi dir="ltr" className="font-semibold">5 g</bdi> من الملح إجمالاً (حوالي ملعقة صغيرة ممسوحة) عبر جميع الأطعمة والخبز والطبخ طوال اليوم، وليس في كل وجبة.
                    </>
                  ) : lang === 'fr' ? (
                    'Sodium : moins de 2 000 mg par jour — soit environ 5 g de sel au total (environ 1 cuillère à café rase) sur TOUS les aliments, le pain et la cuisson réunis, et non par repas.'
                  ) : (
                    'Sodium: less than 2,000 mg per day — that is about 5 g of salt total, roughly 1 level teaspoon across ALL food, bread, and cooking, not per meal.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      البوتاسيوم: ما لا يقل عن <bdi dir="ltr" className="font-semibold">3,510 mg</bdi> يومياً من الطعام (<bdi dir="ltr">WHO 2012</bdi>) — مثل العدس، الفاصوليا البيضاء (اللوبيا)، الحمص، البطاطا غير المملحة، الطماطم، الزبادي الطبيعي/اللبن، الجوز غير المملح.
                    </>
                  ) : lang === 'fr' ? (
                    'Potassium : au moins 3 510 mg par jour via l’alimentation (WHO 2012) — ex. lentilles, haricots blancs (Loubia), pois chiches, pommes de terre non salées, tomates, yaourt nature/Lben, noix non salées.'
                  ) : (
                    'Potassium: at least 3,510 mg per day from food (WHO 2012) — e.g. lentils, white beans (Loubia), chickpeas, unsalted potatoes, tomatoes, plain yogurt/Lben, unsalted walnuts.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-subtle)]"
                  aria-hidden="true"
                />
                <span>
                  {tr(
                    'Most sodium hides in bread, bouillon cubes, brined olives and cheeses, processed meats, and restaurant food — not only in the salt you add.',
                    'La majeure partie du sodium se cache dans le pain, les cubes bouillon, les olives et fromages en saumure, la charcuterie et les plats de restaurant — pas seulement dans le sel que vous ajoutez.',
                    'يختبئ معظم الصوديوم في الخبز، مكعبات المرق، الزيتون والأجبان المملحة، اللحوم المصنعة، وأطعمة المطاعم — وليس فقط في الملح الذي تضيفه بنفسك.'
                  )}
                </span>
              </li>
            </ul>

            <div
              role="note"
              data-testid="hypertension-potassium-safety"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--mz-mod-text)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'ar' ? (
                  <>
                    إذا كنت مصاباً بمرض في الكلى أو تتناول مثبطات الإنزيم المحول للأنجيوتنسين (<bdi dir="ltr">ACE</bdi>) أو حاصرات مستقبلات الأنجيوتنسين (<bdi dir="ltr">ARBs</bdi>) أو مكملات البوتاسيوم، فلا ترفع استهلاك البوتاسيوم ولا تستخدم بدائل الملح المعتمدة على البوتاسيوم دون استشارة طبيبك أولاً.
                  </>
                ) : lang === 'fr' ? (
                  'Si vous souffrez d’une maladie rénale ou prenez des inhibiteurs de l’ECA (IEC), des ARA2 (sartans) ou des suppléments de potassium, n’augmentez pas le potassium et n’utilisez pas de sels substituts au potassium sans l’avis préalable de votre médecin.'
                ) : (
                  'If you have kidney disease or take ACE inhibitors, ARBs, or potassium supplements, do not increase potassium or use potassium-based salt substitutes without asking your physician first.'
                )}
              </span>
            </div>
          </section>
        )}

        {/* WHO 2023 Two Fat Limits (Dyslipidemia only) */}
        {selectedGuide.id === 'cardiovascular-dyslipidemia' && (
          <section
            data-testid="dyslipidemia-fat-limits"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  حدّاك اليوميان للدهون (منظمة الصحة العالمية <bdi dir="ltr">WHO 2023</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos deux limites en graisses (OMS / WHO 2023)'
              ) : (
                'Your two fat limits (WHO 2023)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Saturated fat', 'Graisses saturées', 'الدهون المشبعة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '≤ 10 %' : '≤ 10%'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      من الطاقة اليومية (نحو <bdi dir="ltr">22 g</bdi> لنظام <bdi dir="ltr">2,000 kcal</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'de l’énergie quotidienne (~22 g pour 2 000 kcal)'
                  ) : (
                    'of daily energy (~22 g on 2,000 kcal)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Trans fat', 'Acides gras trans', 'الدهون المتحولة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-high-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '≤ 1 %' : '≤ 1%'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      من الطاقة اليومية (نحو <bdi dir="ltr">2 g</bdi> لنظام <bdi dir="ltr">2,000 kcal</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'de l’énergie quotidienne (~2 g pour 2 000 kcal)'
                  ) : (
                    'of daily energy (~2 g on 2,000 kcal)'
                  )}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الدهون المشبعة: لا تتجاوز <bdi dir="ltr" className="font-semibold">10%</bdi> من طاقتك اليومية (<bdi dir="ltr">WHO 2023</bdi>) — أي نحو <bdi dir="ltr" className="font-semibold">22 g</bdi> يومياً في نظام من <bdi dir="ltr" className="font-semibold">2,000 kcal</bdi>. أهم مصادرها هنا: السمن، الزبدة، اللحوم الدسمة، المرقاز، الأجبان كاملة الدسم، والمقليات.
                    </>
                  ) : lang === 'fr' ? (
                    'Graisses saturées : pas plus de 10 % de votre énergie quotidienne (WHO 2023) — environ 22 g par jour pour un apport de 2 000 kcal. Principales sources ici : smen, beurre, viandes grasses, Merguez, fromages entiers, fritures.'
                  ) : (
                    'Saturated fat: no more than 10% of your daily energy (WHO 2023) — about 22 g per day on a 2,000 kcal diet. Main sources here: smen, butter, fatty meats, Merguez, full-fat cheeses, deep-fried foods.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-high-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الدهون المتحولة: لا تتجاوز <bdi dir="ltr" className="font-semibold">1%</bdi> من طاقتك اليومية (<bdi dir="ltr">WHO 2023</bdi>) — أي نحو <bdi dir="ltr" className="font-semibold">2 g</bdi> يومياً في نظام من <bdi dir="ltr" className="font-semibold">2,000 kcal</bdi>. تجنّب الزيوت المهدرجة جزئياً وتحقق من ملصقات الأغذية المعلبة.
                    </>
                  ) : lang === 'fr' ? (
                    'Acides gras trans : pas plus de 1 % de votre énergie quotidienne (WHO 2023) — environ 2 g par jour pour un apport de 2 000 kcal. Évitez les huiles partiellement hydrogénées ; vérifiez les étiquettes des produits emballés.'
                  ) : (
                    'Trans fat: no more than 1% of your daily energy (WHO 2023) — about 2 g per day on a 2,000 kcal diet. Avoid partially hydrogenated oils; check packaged-food labels.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {tr(
                    "Replace, don't just remove: cook with olive oil instead of smen/butter, choose grilled sardines and sea bream, a small handful of unsalted walnuts or almonds, and soluble-fiber barley (Kesra Chaïr, Tchicha) and legumes (lentils, Loubia, chickpeas).",
                    'Remplacer plutôt que seulement supprimer : cuisinez à l’huile d’olive au lieu du smen ou du beurre, choisissez des sardines grillées et de la dorade, une petite poignée de noix ou d’amandes non salées, ainsi que de l’orge riche en fibres solubles (Kesra Chaïr, Tchicha) et des légumineuses (lentilles, Loubia, pois chiches).',
                    'استبدل ولا تكتفِ بالحذف: اطبخ بزيت الزيتون بدل السمن أو الزبدة، واختر السردين المشوي والدوراد (الدنيس)، وحفنة صغيرة من الجوز أو اللوز غير المملح، والشعير الغني بالألياف القابلة للذوبان (كسرة الشعير، تشيشة) والبقوليات (العدس، اللوبيا، الحمص).'
                  )}
                </span>
              </li>
            </ul>

            <p
              data-testid="dyslipidemia-ldl-closing"
              className="border-t border-[var(--mz-border)] pt-3 text-xs leading-relaxed text-[var(--mz-muted)]"
            >
              {lang === 'ar' ? (
                <>
                  لا يوجد هدف واحد لكوليسترول <bdi dir="ltr">LDL</bdi> يناسب الجميع. يعتمد هدفك على مجمل خطرك القلبي الوعائي، والسكري، والتاريخ العائلي — حدّده مع طبيبك. هذه الحدود للدهون نقطة بداية وليست وصفة طبية.
                </>
              ) : lang === 'fr' ? (
                'Il n’existe pas d’objectif unique de cholestérol LDL valable pour tous. Votre objectif dépend de votre risque cardiovasculaire global, du diabète et de vos antécédents familiaux — définissez-le avec votre médecin. Ces limites en graisses sont un point de départ, pas une prescription.'
              ) : (
                'There is no single LDL cholesterol target for everyone. Your target depends on your overall cardiovascular risk, diabetes, and family history — set it with your physician. These fat limits are a starting point, not a prescription.'
              )}
            </p>
          </section>
        )}

        {/* KDIGO 2024 Kidney Numbers (CKD non-dialysis only, shown on both stage tabs) */}
        {selectedGuide.id === 'ckd-non-dialysis' && (
          <section
            data-testid="ckd-kidney-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقامك الكلوية (<bdi dir="ltr">KDIGO 2024</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères rénaux (KDIGO 2024)'
              ) : (
                'Your kidney numbers (KDIGO 2024)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Sodium', 'Sodium', 'الصوديوم')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '< 2 000 mg' : '< 2,000 mg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (أقل من <bdi dir="ltr">5 g</bdi> ملح إجمالاً)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (< 5 g de sel au total)'
                  ) : (
                    'per day (under 5 g salt total)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Protein (CKD stages 3–5)', 'Protéines (stades 3–5)', 'البروتين (المراحل 3–5)')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '~0,8 g/kg' : '~0.8 g/kg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً · تجنّب فوق <bdi dir="ltr">1.3 g/kg</bdi>
                    </>
                  ) : lang === 'fr' ? (
                    'par jour · éviter > 1,3 g/kg/jour'
                  ) : (
                    'per day · avoid > 1.3 g/kg/day'
                  )}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الصوديوم: أقل من <bdi dir="ltr" className="font-semibold">2,000 mg</bdi> يومياً (أقل من <bdi dir="ltr" className="font-semibold">5 g</bdi> ملح إجمالاً، عبر جميع الأطعمة والخبز والطبخ — وليس في كل وجبة). انتبه للخبز، مكعبات المرق، الزيتون والأجبان المملحة، اللحوم المصنعة وأطعمة المطاعم.
                    </>
                  ) : lang === 'fr' ? (
                    'Sodium : moins de 2 000 mg par jour (moins de 5 g de sel au total, sur tous les aliments, le pain et la cuisson — pas par repas). Surveillez le pain, les cubes bouillon, les olives et fromages en saumure, les viandes transformées et les plats de restaurant.'
                  ) : (
                    'Sodium: less than 2,000 mg per day (under 5 g salt total, across all food, bread and cooking — not per meal). Watch bread, bouillon cubes, brined olives and cheeses, processed meats and restaurant food.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      البروتين: نحو <bdi dir="ltr" className="font-semibold">0.8 g</bdi> لكل كغ من وزن الجسم يومياً في المراحل <bdi dir="ltr">3–5</bdi> من مرض الكلى المزمن (مثلاً نحو <bdi dir="ltr" className="font-semibold">56 g</bdi>/يوم لوزن <bdi dir="ltr" className="font-semibold">70 kg</bdi>). تجنّب الأنظمة عالية البروتين فوق <bdi dir="ltr" className="font-semibold">1.3 g/kg</bdi>/يوم. لا تبدأ نظاماً منخفض البروتين بمفردك — فذلك يتطلب متابعة طبيب الكلى أو أخصائي تغذية كلوية، خاصة مع السكري.
                    </>
                  ) : lang === 'fr' ? (
                    'Protéines : environ 0,8 g par kg de poids corporel par jour aux stades 3–5 de la MRC (par exemple environ 56 g/jour pour 70 kg). Évitez les régimes hyperprotéinés au-dessus de 1,3 g/kg/jour. N’entreprenez pas un régime hypoprotéiné seul — cela nécessite un néphrologue ou un diététicien rénal, surtout en cas de diabète.'
                  ) : (
                    'Protein: about 0.8 g per kg body weight per day in CKD stages 3-5 (for example, about 56 g/day at 70 kg). Avoid high-protein diets above 1.3 g/kg/day. Do not start a lower-protein diet on your own — it needs a nephrologist or renal dietitian, especially with diabetes.'
                  )}
                </span>
              </li>
            </ul>

            <div
              role="note"
              data-testid="ckd-minerals-fluid-note"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--mz-mod-text)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  'Potassium, phosphorus and fluid: there is no single safe number for everyone. Your limit depends on your stage, blood results and medication — set it with your nephrologist. Never use potassium-based salt substitutes without asking first.',
                  'Potassium, phosphore et liquides : il n’existe pas de chiffre unique valable pour tous. Votre limite dépend de votre stade, de vos analyses sanguines et de votre traitement — fixez-la avec votre néphrologue. N’utilisez jamais de substituts de sel au potassium sans avis médical préalable.',
                  'البوتاسيوم والفوسفور والسوائل: لا يوجد رقم آمن واحد يناسب الجميع. يعتمد حدّك على مرحلتك ونتائج تحاليل الدم وأدويتك — حدّده مع طبيب الكلى. لا تستخدم أبداً بدائل الملح المعتمدة على البوتاسيوم دون استشارة مسبقة.'
                )}
              </span>
            </div>
          </section>
        )}

        {/* KDOQI 2020 Dialysis Numbers (hemodialysis only) */}
        {selectedGuide.id === 'hemodialysis' && (
          <section
            data-testid="hemodialysis-kdoqi-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقامك في الغسيل الكلوي (<bdi dir="ltr">KDOQI 2020</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères sous dialyse (KDOQI 2020)'
              ) : (
                'Your dialysis numbers (KDOQI 2020)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Protein', 'Protéines', 'البروتين')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '1,0–1,2 g/kg' : '1.0–1.2 g/kg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (<bdi dir="ltr">70–84 g</bdi>/يوم لوزن <bdi dir="ltr">70 kg</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (70–84 g/jour pour 70 kg)'
                  ) : (
                    'per day (70–84 g/day at 70 kg)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Energy', 'Énergie', 'الطاقة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">25–35 kcal/kg</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr(
                    'per day · adjusted by your dialysis team',
                    'par jour · ajustée par votre équipe de dialyse',
                    'يومياً · يضبطها فريق الغسيل الكلوي'
                  )}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      البروتين: <bdi dir="ltr" className="font-semibold">1.0-1.2 g</bdi> لكل كغ من وزن الجسم يومياً (مثلاً <bdi dir="ltr" className="font-semibold">70-84 g</bdi>/يوم لوزن <bdi dir="ltr" className="font-semibold">70 kg</bdi>) — يزيل الغسيل الكلوي البروتين، لذا تحتاج إلى كمية أكبر مما قبل الغسيل، لا أقل. أضف البروتين في كل وجبة: البيض أو السمك أو الدجاج أو اللحم أو الألبان حسب ما يسمح به فريقك.
                    </>
                  ) : lang === 'fr' ? (
                    'Protéines : 1,0–1,2 g par kg de poids corporel par jour (par exemple 70–84 g/jour pour 70 kg) — la dialyse élimine des protéines, vous en avez donc besoin de PLUS qu’avant la dialyse, pas moins. Incluez des protéines à chaque repas : œufs, poisson, poulet, viande ou produits laitiers selon l’autorisation de votre équipe.'
                  ) : (
                    'Protein: 1.0-1.2 g per kg body weight per day (for example 70-84 g/day at 70 kg) — dialysis removes protein, so you need MORE than before dialysis, not less. Include protein at every meal: eggs, fish, chicken, meat or dairy as your team allows.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الطاقة: نحو <bdi dir="ltr" className="font-semibold">25-35 kcal</bdi> لكل كغ يومياً، يضبطها فريق الغسيل الكلوي.
                    </>
                  ) : lang === 'fr' ? (
                    'Énergie : environ 25–35 kcal par kg et par jour, ajustée par votre équipe de dialyse.'
                  ) : (
                    'Energy: about 25-35 kcal per kg per day, adjusted by your dialysis team.'
                  )}
                </span>
              </li>
            </ul>

            <div
              role="note"
              data-testid="hemodialysis-minerals-fluid-note"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--mz-mod-text)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  'Sodium, potassium, phosphorus and fluid: no single safe number for everyone. Your limits depend on your blood results, urine output and dialysis schedule — your dialysis team\'s allowance overrides generic advice. Never use potassium-based salt substitutes without asking first.',
                  'Sodium, potassium, phosphore et liquides : aucun chiffre unique valable pour tous. Vos limites dépendent de vos résultats sanguins, de votre diurèse et de votre rythme de dialyse — la prescription de votre équipe prime sur tout conseil générique. N’utilisez jamais de substituts de sel au potassium sans avis médical préalable.',
                  'الصوديوم والبوتاسيوم والفوسفور والسوائل: لا يوجد رقم آمن واحد يناسب الجميع. تعتمد حدودك على نتائج تحاليل الدم وكمية البول وجدول جلسات الغسيل — وتوجيهات فريق الغسيل الكلوي تتقدم على أي نصيحة عامة. لا تستخدم أبداً بدائل الملح المعتمدة على البوتاسيوم دون استشارة مسبقة.'
                )}
              </span>
            </div>
          </section>
        )}

        {/* WHO Daily Numbers (obesity-overweight only) */}
        {selectedGuide.id === 'obesity-overweight' && (
          <section
            data-testid="obesity-who-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقامك اليومية (<bdi dir="ltr">WHO</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères quotidiens (OMS)'
              ) : (
                'Your daily numbers (WHO)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Fruit & vegetables', 'Fruits et légumes', 'الفواكه والخضروات')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">≥ 400 g</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (<bdi dir="ltr">5</bdi> حصص)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (5 portions)'
                  ) : (
                    'per day (5 portions)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Free sugars', 'Sucres libres', 'السكريات الحرة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '< 10 %' : '< 10%'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      نحو <bdi dir="ltr">50 g</bdi> · والأفضل <bdi dir="ltr">{'< 5%'}</bdi>
                    </>
                  ) : lang === 'fr' ? (
                    '~50 g · idéalement < 5 %'
                  ) : (
                    '~50 g · ideally < 5%'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Move', 'Bouger', 'الحركة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">150–300 min</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      أسبوعياً · + يومين (<bdi dir="ltr">2</bdi>) تقوية
                    </>
                  ) : lang === 'fr' ? (
                    'par semaine · + 2 j renforcement'
                  ) : (
                    'per week · + 2 strength days'
                  )}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الفواكه والخضروات: ما لا يقل عن <bdi dir="ltr" className="font-semibold">400 g</bdi> يومياً (<bdi dir="ltr">5</bdi> حصص)، دون احتساب البطاطا.
                    </>
                  ) : lang === 'fr' ? (
                    'Fruits et légumes : au moins 400 g par jour (5 portions), sans compter les pommes de terre.'
                  ) : (
                    'Fruit and vegetables: at least 400 g per day (5 portions), not counting potatoes.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      السكريات الحرة: أقل من <bdi dir="ltr" className="font-semibold">10%</bdi> من الطاقة اليومية (نحو <bdi dir="ltr" className="font-semibold">50 g</bdi> في نظام <bdi dir="ltr">2,000 kcal</bdi>)، ويفضّل أقل من <bdi dir="ltr" className="font-semibold">5%</bdi>. المشروبات السكرية والحلويات هي أول ما يُنصح بتقليصه.
                    </>
                  ) : lang === 'fr' ? (
                    'Sucres libres : moins de 10 % de l’énergie quotidienne (environ 50 g pour 2 000 kcal), idéalement moins de 5 %. Les boissons sucrées et les sucreries sont les premières à réduire.'
                  ) : (
                    'Free sugars: less than 10% of daily energy (about 50 g on 2,000 kcal), ideally under 5%. Sugary drinks and sweets are the first thing to cut.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الحركة: <bdi dir="ltr" className="font-semibold">150-300</bdi> دقيقة من النشاط المعتدل أسبوعياً (مثل المشي السريع)، بالإضافة إلى تمارين تقوية العضلات في يومين (<bdi dir="ltr">2</bdi>) أسبوعياً.
                    </>
                  ) : lang === 'fr' ? (
                    'Bouger : 150–300 minutes d’activité modérée par semaine (par exemple marche rapide), plus du renforcement musculaire 2 jours par semaine.'
                  ) : (
                    'Move: 150-300 minutes of moderate activity per week (for example brisk walking), plus muscle-strengthening on 2 days.'
                  )}
                </span>
              </li>
            </ul>

            <p className="border-t border-[var(--mz-border)] pt-3 text-xs leading-relaxed text-[var(--mz-muted)]">
              {lang === 'ar' ? (
                <>
                  الهدف الأول: خسارة <bdi dir="ltr" className="font-semibold">5-10%</bdi> من وزنك الابتدائي تُحسّن بالفعل ضغط الدم ومستوى السكر ودهون الكبد. لا يوجد هدف سعرات موحّد للجميع — حدّد هدفك مع الطبيب، ولا تنزل دون <bdi dir="ltr" className="font-semibold">1,200 kcal</bdi>/يوم (للنساء) أو <bdi dir="ltr" className="font-semibold">1,500 kcal</bdi>/يوم (للرجال) دون إشراف طبي.
                </>
              ) : lang === 'fr' ? (
                'Premier objectif : perdre 5–10 % de votre poids de départ améliore déjà la tension artérielle, la glycémie et la stéatose hépatique. Il n’existe pas d’objectif calorique unique pour tous — fixez le vôtre avec un clinicien et ne descendez pas sous 1 200 kcal/jour (femmes) ou 1 500 kcal/jour (hommes) sans suivi médical.'
              ) : (
                'First goal: losing 5-10% of your starting weight already improves blood pressure, glucose and liver fat. There is no single calorie target for everyone — set yours with a clinician, and do not drop below 1,200 kcal/day (women) or 1,500 kcal/day (men) without medical supervision.'
              )}
            </p>
          </section>
        )}

        {/* ADA 2026 Glucose Targets (gestational-diabetes only) */}
        {selectedGuide.id === 'gestational-diabetes' && (
          <section
            data-testid="gdm-ada-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أهداف السكر في الدم (<bdi dir="ltr">ADA 2026</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos objectifs glycémiques (ADA 2026)'
              ) : (
                'Your glucose targets (ADA 2026)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Fasting', 'À jeun', 'صائماً (قبل الفطور)')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{'< 95 mg/dL'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  <bdi dir="ltr">{lang === 'fr' ? '5,3 mmol/L' : '5.3 mmol/L'}</bdi>
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {lang === 'ar' ? (
                    <>
                      بعد الوجبات (<bdi dir="ltr">1h / 2h</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'Après repas (1 h / 2 h)'
                  ) : (
                    'After meals (1h / 2h)'
                  )}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">{'< 140 / < 120'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  <bdi dir="ltr">mg/dL</bdi>
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Carbohydrate', 'Glucides', 'الكربوهيدرات')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">≥ 175 g</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('minimum per day', 'minimum par jour', 'الحد الأدنى يومياً')}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      صائماً (قبل الفطور): أقل من <bdi dir="ltr" className="font-semibold">95 mg/dL</bdi> (<bdi dir="ltr">5.3 mmol/L</bdi>).
                    </>
                  ) : lang === 'fr' ? (
                    'À jeun (avant le petit-déjeuner) : moins de 95 mg/dL (5,3 mmol/L).'
                  ) : (
                    'Fasting (before breakfast): under 95 mg/dL (5.3 mmol/L).'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      بعد الوجبات: أقل من <bdi dir="ltr" className="font-semibold">140 mg/dL</bdi> (<bdi dir="ltr">7.8 mmol/L</bdi>) بعد <bdi dir="ltr">1</bdi> ساعة أو أقل من <bdi dir="ltr" className="font-semibold">120 mg/dL</bdi> (<bdi dir="ltr">6.7 mmol/L</bdi>) بعد <bdi dir="ltr">2</bdi> ساعة — يختار فريق الرعاية التوقيت الذي تتابعينه.
                    </>
                  ) : lang === 'fr' ? (
                    'Après les repas : moins de 140 mg/dL (7,8 mmol/L) à 1 heure OU moins de 120 mg/dL (6,7 mmol/L) à 2 heures — votre équipe soignante choisit le repère à suivre.'
                  ) : (
                    'After meals: under 140 mg/dL (7.8 mmol/L) at 1 hour OR under 120 mg/dL (6.7 mmol/L) at 2 hours — your care team picks which one you track.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الكربوهيدرات: ما لا يقل عن <bdi dir="ltr" className="font-semibold">175 g</bdi> يومياً أثناء الحمل — لا تقطعي الكربوهيدرات لملاحقة الأرقام. وزّعيها على <bdi dir="ltr">3</bdi> وجبات و<bdi dir="ltr">2-3</bdi> وجبات خفيفة، واقرني الكربوهيدرات بالبروتين، وامشي <bdi dir="ltr">10-15</bdi> دقيقة بعد الوجبات الرئيسية.
                    </>
                  ) : lang === 'fr' ? (
                    'Glucides : au moins 175 g par jour pendant la grossesse — ne supprimez pas les glucides pour faire baisser les chiffres. Répartissez-les sur 3 repas et 2–3 collations, associez-les à des protéines et marchez 10–15 minutes après les repas principaux.'
                  ) : (
                    'Carbohydrate: at least 175 g per day in pregnancy — do not cut carbs to chase numbers. Spread them over 3 meals and 2-3 snacks, pair carbs with protein, and walk 10-15 minutes after main meals.'
                  )}
                </span>
              </li>
            </ul>

            <p className="border-t border-[var(--mz-border)] pt-3 text-xs leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'These are starting targets, not a prescription — your obstetrician or endocrinologist may set different ones for you.',
                'Il s’agit d’objectifs de départ, et non d’une prescription — votre obstétricien ou endocrinologue peut vous fixer d’autres seuils.',
                'هذه أهداف مبدئية وليست وصفة طبية — قد يحدد لكِ طبيب النساء والتوليد أو الغدد الصماء أهدافاً مختلفة.'
              )}
            </p>
          </section>
        )}

        {/* ESPEN 2023 Protein Numbers (crohns-disease only, shown on both remission and flare tabs) */}
        {selectedGuide.id === 'crohns-disease' && (
          <section
            data-testid="crohns-espen-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقام البروتين لديك (<bdi dir="ltr">ESPEN 2023</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères protéiques (ESPEN 2023)'
              ) : (
                'Your protein numbers (ESPEN 2023)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('In remission', 'En rémission', 'في فترة الهدوء')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '~1,0 g/kg' : '~1.0 g/kg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (~<bdi dir="ltr">70 g</bdi>/يوم لوزن <bdi dir="ltr">70 kg</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (~70 g/j pour 70 kg)'
                  ) : (
                    'per day (~70 g/day at 70 kg)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('During a flare', 'En poussée', 'أثناء النوبة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '1,2–1,5 g/kg' : '1.2–1.5 g/kg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (~<bdi dir="ltr">84-105 g</bdi>/يوم لوزن <bdi dir="ltr">70 kg</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (~84–105 g/j pour 70 kg)'
                  ) : (
                    'per day (~84–105 g/day at 70 kg)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Energy', 'Énergie', 'الطاقة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">30–35 kcal/kg</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('per day', 'par jour', 'يومياً')}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      في فترة الهدوء: نحو <bdi dir="ltr" className="font-semibold">1.0 g</bdi> بروتين لكل كغ يومياً (نحو <bdi dir="ltr" className="font-semibold">70 g</bdi>/يوم لوزن <bdi dir="ltr" className="font-semibold">70 kg</bdi>).
                    </>
                  ) : lang === 'fr' ? (
                    'En rémission : environ 1,0 g de protéines par kg et par jour (environ 70 g/jour pour 70 kg).'
                  ) : (
                    'In remission: about 1.0 g protein per kg per day (about 70 g/day at 70 kg).'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      أثناء النوبة: <bdi dir="ltr" className="font-semibold">1.2-1.5 g</bdi> لكل كغ يومياً (نحو <bdi dir="ltr" className="font-semibold">84-105 g</bdi>/يوم لوزن <bdi dir="ltr" className="font-semibold">70 kg</bdi>) — لأن الالتهاب يسرّع تكسّر البروتين.
                    </>
                  ) : lang === 'fr' ? (
                    'En poussée : 1,2–1,5 g par kg et par jour (environ 84–105 g/jour pour 70 kg) — l’inflammation dégrade les protéines plus vite.'
                  ) : (
                    'During a flare: 1.2-1.5 g per kg per day (about 84-105 g/day at 70 kg) — inflammation breaks protein down faster.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الطاقة: نحو <bdi dir="ltr" className="font-semibold">30-35 kcal</bdi> لكل كغ يومياً. افحص الحديد وفيتامين <bdi dir="ltr">B12</bdi> وفيتامين <bdi dir="ltr">D</bdi> وحمض الفوليك مرة واحدة في السنة على الأقل، ولا تستمر على حمية صارمة قليلة البقايا بعد هدوء النوبة.
                    </>
                  ) : lang === 'fr' ? (
                    'Énergie : environ 30–35 kcal par kg et par jour. Contrôlez le fer, la vitamine B12, la vitamine D et les folates au moins une fois par an, et ne maintenez pas un régime sans résidus strict une fois la poussée calmée.'
                  ) : (
                    'Energy: about 30-35 kcal per kg per day. Check iron, vitamin B12, vitamin D and folate at least once a year, and do not stay on a strict low-residue diet once the flare settles.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* ESPEN 2023 Protein Numbers (ulcerative-colitis only) */}
        {selectedGuide.id === 'ulcerative-colitis' && (
          <section
            data-testid="uc-espen-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقام البروتين لديك (<bdi dir="ltr">ESPEN 2023</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères protéiques (ESPEN 2023)'
              ) : (
                'Your protein numbers (ESPEN 2023)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('In remission', 'En rémission', 'في فترة الهدوء')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '~1,0 g/kg' : '~1.0 g/kg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (~<bdi dir="ltr">70 g</bdi>/يوم لوزن <bdi dir="ltr">70 kg</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (~70 g/j pour 70 kg)'
                  ) : (
                    'per day (~70 g/day at 70 kg)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('During a flare', 'En poussée', 'أثناء النوبة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '1,2–1,5 g/kg' : '1.2–1.5 g/kg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (~<bdi dir="ltr">84-105 g</bdi>/يوم لوزن <bdi dir="ltr">70 kg</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (~84–105 g/j pour 70 kg)'
                  ) : (
                    'per day (~84–105 g/day at 70 kg)'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Energy', 'Énergie', 'الطاقة')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">30–35 kcal/kg</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('per day', 'par jour', 'يومياً')}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      في فترة الهدوء: نحو <bdi dir="ltr" className="font-semibold">1.0 g</bdi> بروتين لكل كغ يومياً (نحو <bdi dir="ltr" className="font-semibold">70 g</bdi>/يوم لوزن <bdi dir="ltr" className="font-semibold">70 kg</bdi>)، ضمن نظام متوسطي متنوع — لا تحذف مجموعات غذائية كاملة دون سبب.
                    </>
                  ) : lang === 'fr' ? (
                    'En rémission : environ 1,0 g de protéines par kg et par jour (environ 70 g/jour pour 70 kg), avec une alimentation variée de type méditerranéen — ne supprimez pas des familles entières d’aliments sans raison.'
                  ) : (
                    'In remission: about 1.0 g protein per kg per day (about 70 g/day at 70 kg), with a varied Mediterranean-style diet — do not eliminate whole food groups without a reason.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      أثناء النوبة: <bdi dir="ltr" className="font-semibold">1.2-1.5 g</bdi> لكل كغ يومياً (نحو <bdi dir="ltr" className="font-semibold">84-105 g</bdi>/يوم لوزن <bdi dir="ltr" className="font-semibold">70 kg</bdi>)، مع تعويض السوائل والأملاح المفقودة.
                    </>
                  ) : lang === 'fr' ? (
                    'En poussée : 1,2–1,5 g par kg et par jour (environ 84–105 g/jour pour 70 kg), avec liquides et électrolytes pour compenser les pertes.'
                  ) : (
                    'During a flare: 1.2-1.5 g per kg per day (about 84-105 g/day at 70 kg), plus fluids and electrolytes to replace losses.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الطاقة: نحو <bdi dir="ltr" className="font-semibold">30-35 kcal</bdi> لكل كغ يومياً. افحص الحديد/الفيريتين وفيتامين <bdi dir="ltr">D</bdi> و<bdi dir="ltr">B12</bdi> وحمض الفوليك مرة واحدة في السنة على الأقل.
                    </>
                  ) : lang === 'fr' ? (
                    'Énergie : environ 30–35 kcal par kg et par jour. Contrôlez le fer/ferritine, la vitamine D, la B12 et les folates au moins une fois par an.'
                  ) : (
                    'Energy: about 30-35 kcal per kg per day. Check iron/ferritin, vitamin D, B12 and folate at least once a year.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* ACG 2023 Gluten Rule (celiac-disease only) */}
        {selectedGuide.id === 'celiac-disease' && (
          <section
            data-testid="celiac-acg-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  قاعدة الغلوتين لديك (<bdi dir="ltr">ACG 2023</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Votre règle sans gluten (ACG 2023)'
              ) : (
                'Your gluten rule (ACG 2023)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Certified gluten-free', 'Certifié sans gluten', 'المعتمد الخالي من الغلوتين')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{'< 20 ppm'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('gluten limit in certified foods', 'limite de gluten des produits certifiés', 'الحد الأقصى للغلوتين في المنتجات المعتمدة')}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Daily trace threshold', 'Seuil journalier', 'الحد اليومي التقريبي')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{'< 10 mg/day'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('unlikely to cause intestinal damage', 'peu susceptible de léser l’intestin', 'يُستبعد أن يسبب ضرراً معوياً')}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {tr(
                    'Strict, lifelong gluten-free: no wheat, barley, rye, semolina or frik — even small amounts damage the intestine, with or without symptoms.',
                    'Sans gluten strict et à vie : aucun blé, orge, seigle, semoule ni frik — même de faibles quantités abîment l’intestin, avec ou sans symptômes.',
                    'التزام صارم مدى الحياة بخلوّ الطعام من الغلوتين: لا قمح ولا شعير ولا شيلم ولا سميد ولا فريك — فحتى الكميات الضئيلة تؤذي الأمعاء، سواء ظهرت أعراض أم لم تظهر.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      المنتجات المعتمدة الخالية من الغلوتين تحتوي على أقل من <bdi dir="ltr" className="font-semibold">20 ppm</bdi> من الغلوتين؛ وأقل من <bdi dir="ltr" className="font-semibold">10 mg</bdi> من الغلوتين يومياً يُستبعد أن يسبب ضرراً، لذا فإن منع التلوث المتبادل أمر حاسم: خصّص محمصة ولوح تقطيع وملعقة وزيت قلي منفصلين، واقرأ كل ملصق غذائي.
                    </>
                  ) : lang === 'fr' ? (
                    'Les produits certifiés sans gluten contiennent moins de 20 ppm de gluten ; moins de 10 mg de gluten par jour est peu susceptible de provoquer des lésions, d’où l’importance d’éviter la contamination croisée : grille-pain, planche, cuillère et huile de friture dédiés, et lecture systématique des étiquettes.'
                  ) : (
                    'Certified gluten-free products contain under 20 ppm gluten; under 10 mg gluten per day is unlikely to cause damage, so cross-contact matters: separate toaster, board, spoon and frying oil, and read every label.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الشوفان فقط إذا كان معتمداً خالياً من الغلوتين. افحص الحديد/الفيريتين وحمض الفوليك وفيتامين <bdi dir="ltr">B12</bdi> وفيتامين <bdi dir="ltr">D</bdi> والكالسيوم، واستشر أخصائي تغذية بعد التشخيص.
                    </>
                  ) : lang === 'fr' ? (
                    'Avoine uniquement si elle est certifiée sans gluten. Contrôlez le fer/ferritine, les folates, la vitamine B12, la vitamine D et le calcium, et consultez un diététicien après le diagnostic.'
                  ) : (
                    'Oats only if certified gluten-free. Check iron/ferritin, folate, vitamin B12, vitamin D and calcium, and see a dietitian after diagnosis.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* ACR 2020 Urate Target (gout-hyperuricemia only) */}
        {selectedGuide.id === 'gout-hyperuricemia' && (
          <section
            data-testid="gout-acr-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  هدف حمض اليوريك لديك (<bdi dir="ltr">ACR 2020</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Votre objectif d’uricémie (ACR 2020)'
              ) : (
                'Your urate target (ACR 2020)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Standard serum urate', 'Uricémie cible standard', 'الهدف القياسي لحمض اليوريك')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{'< 6 mg/dL'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  <bdi dir="ltr">{'< 360 µmol/L'}</bdi>
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Severe gout target', 'Goutte sévère (cible)', 'في حالات النقرس الشديد')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">{'< 5 mg/dL'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  <bdi dir="ltr">{'< 300 µmol/L'}</bdi>
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      أثناء العلاج الخافض لحمض اليوريك، حافظ على مستوى حمض اليوريك في الدم أقل من <bdi dir="ltr" className="font-semibold">6 mg/dL</bdi> (<bdi dir="ltr">360 µmol/L</bdi>)؛ وفي حالات النقرس الشديد قد يستهدف طبيبك أقل من <bdi dir="ltr" className="font-semibold">5 mg/dL</bdi> (<bdi dir="ltr">300 µmol/L</bdi>) حتى تذوب البلورات.
                    </>
                  ) : lang === 'fr' ? (
                    'Sous traitement hypouricémiant, maintenez l’uricémie sous 6 mg/dL (360 µmol/L) ; en cas de goutte sévère, votre médecin peut viser moins de 5 mg/dL (300 µmol/L) jusqu’à dissolution des cristaux.'
                  ) : (
                    'On urate-lowering treatment, keep serum urate below 6 mg/dL (360 µmol/L); in severe gout your doctor may aim below 5 mg/dL (300 µmol/L) until crystals dissolve.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {tr(
                    'Limit alcohol (especially beer and spirits), organ meats, large portions of red meat and some seafood, and sugary drinks/fructose. Purine-rich vegetables and legumes do not need strict avoidance.',
                    'Limitez l’alcool (surtout bière et spiritueux), les abats, les grosses portions de viande rouge et certains fruits de mer, ainsi que les boissons sucrées/fructose. Les légumes et légumineuses riches en purines ne nécessitent pas d’éviction stricte.',
                    'قلّل الكحول (خاصة البيرة والمشروبات الروحية)، والأحشاء الداخلية، والكميات الكبيرة من اللحوم الحمراء وبعض المأكولات البحرية، والمشروبات السكرية/الفركتوز. أما الخضروات والبقوليات الغنية بالبيورينات فلا تحتاج إلى تجنّب صارم.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {tr(
                    'Lose weight gradually if overweight and stay hydrated; avoid crash diets and dehydration, which can trigger flares. Diet alone lowers urate only modestly — do not stop prescribed urate-lowering medicine.',
                    'Perdez du poids progressivement en cas de surpoids et restez bien hydraté ; évitez les régimes draconiens et la déshydratation qui peuvent déclencher des crises. Le régime seul baisse modestement l’uricémie — n’arrêtez pas votre traitement hypouricémiant prescrit.',
                    'أنقص وزنك تدريجياً عند وجود زيادة وزن وحافظ على الترطيب؛ وتجنّب الحميات القاسية والجفاف لأنهما قد يحفزان النوبات. الغذاء وحده يخفض حمض اليوريك بشكل محدود — لا توقف الدواء الموصوف لخفض حمض اليوريك.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* ACG 2022 Reflux Numbers (gastritis-gerd only) */}
        {selectedGuide.id === 'gastritis-gerd' && (
          <section
            data-testid="gerd-acg-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقامك لضبط الارتجاع (<bdi dir="ltr">ACG 2022</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères contre le reflux (ACG 2022)'
              ) : (
                'Your reflux numbers (ACG 2022)'
              )}
            </h2>

            <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
              <p className="text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Meal-to-bedtime gap', 'Délai repas–coucher', 'الفاصل بين العشاء والنوم')}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                {lang === 'ar' ? (
                  <>
                    <bdi dir="ltr">2–3</bdi> ساعات
                  </>
                ) : lang === 'fr' ? (
                  <bdi dir="ltr">2–3 heures</bdi>
                ) : (
                  <bdi dir="ltr">2–3 hours</bdi>
                )}
              </p>
              <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                {tr(
                  'finish last meal before lying down',
                  'terminer le dernier repas avant de s’allonger',
                  'إنهاء آخر وجبة قبل الاستلقاء للنوم'
                )}
              </p>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      أنهِ وجبتك الأخيرة قبل موعد النوم بـ <bdi dir="ltr" className="font-semibold">2-3</bdi> ساعات، وارفع رأس السرير إذا كانت الأعراض توقظك ليلاً.
                    </>
                  ) : lang === 'fr' ? (
                    'Terminez votre dernier repas 2–3 heures avant le coucher et surélevez la tête du lit si les symptômes vous réveillent la nuit.'
                  ) : (
                    'Finish your last meal 2-3 hours before bedtime, and raise the head of the bed if symptoms wake you at night.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {tr(
                    'Lose weight if overweight — this has the strongest evidence. Avoid tobacco and your personal trigger foods (often large fatty meals, coffee, chocolate, carbonated drinks, spicy or acidic foods).',
                    'Perdez du poids en cas de surpoids — c’est la mesure la mieux étayée. Évitez le tabac et vos aliments déclencheurs personnels (souvent repas copieux et gras, café, chocolat, boissons gazeuses, plats épicés ou acides).',
                    'أنقص وزنك عند وجود زيادة وزن — فهذه الخطوة مدعومة بأقوى الأدلة. وتجنّب التدخين والأطعمة التي تثير الأعراض لديك (وغالباً ما تشمل الوجبات الدسمة الكبيرة، القهوة، الشوكولاتة، المشروبات الغازية، الأطعمة الحارة أو الحامضة).'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      غالباً ما ينتج التهاب المعدة عن عدوى جرثومة <bdi dir="ltr">H. pylori</bdi>: وهو يتطلب فحصاً وعلاجاً موصوفاً لاستئصالها، لا الحمية وحدها. راجع الطبيب فوراً عند صعوبة البلع، أو قيء دموي، أو براز أسود، أو قيء مستمر، أو فقدان وزن غير مقصود.
                    </>
                  ) : lang === 'fr' ? (
                    'La gastrite est souvent liée à une infection à H. pylori : elle nécessite un dépistage et un traitement d’éradication prescrit, pas seulement un régime. Consultez rapidement en cas de difficulté à avaler, vomissements sanglants, selles noires, vomissements persistants ou perte de poids involontaire.'
                  ) : (
                    'Gastritis is often caused by H. pylori infection: it needs testing and prescribed eradication treatment, not diet alone. Seek care promptly for difficulty swallowing, vomiting blood, black stools, persistent vomiting or unintentional weight loss.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* EASL 2024 Weight-Loss Targets (nafld-fatty-liver only) */}
        {selectedGuide.id === 'nafld-fatty-liver' && (
          <section
            data-testid="nafld-easl-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أهداف إنقاص الوزن لديك (<bdi dir="ltr">EASL 2024</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos objectifs de perte de poids (EASL 2024)'
              ) : (
                'Your weight-loss targets (EASL 2024)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Reduce liver fat', 'Réduire la graisse du foie', 'تقليل دهون الكبد')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '≥ 5 %' : '≥ 5%'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      ~<bdi dir="ltr">4.5 kg</bdi> لوزن <bdi dir="ltr">90 kg</bdi>
                    </>
                  ) : lang === 'fr' ? (
                    '~4,5 kg pour 90 kg'
                  ) : (
                    '~4.5 kg at 90 kg'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Improve inflammation', 'Améliorer l’inflammation', 'تحسين الالتهاب')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '7–10 %' : '7–10%'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      ~<bdi dir="ltr">6.5-9 kg</bdi> لوزن <bdi dir="ltr">90 kg</bdi>
                    </>
                  ) : lang === 'fr' ? (
                    '~6,5–9 kg pour 90 kg'
                  ) : (
                    '~6.5–9 kg at 90 kg'
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Improve fibrosis', 'Améliorer la fibrose', 'تحسين التليف')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '≥ 10 %' : '≥ 10%'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      ~<bdi dir="ltr">9 kg</bdi>+ لوزن <bdi dir="ltr">90 kg</bdi>
                    </>
                  ) : lang === 'fr' ? (
                    '~9 kg+ pour 90 kg'
                  ) : (
                    '~9 kg+ at 90 kg'
                  )}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      عند وجود زيادة وزن: أنقص <bdi dir="ltr" className="font-semibold">5%</bdi> على الأقل من وزن الجسم لتقليل دهون الكبد، و<bdi dir="ltr" className="font-semibold">7-10%</bdi> لتحسين الالتهاب، و<bdi dir="ltr" className="font-semibold">10%</bdi> أو أكثر لتحسين التليف — بشكل تدريجي ومستدام (عند وزن <bdi dir="ltr">90 kg</bdi>: نحو <bdi dir="ltr">4.5 kg</bdi>، و<bdi dir="ltr">6.5-9 kg</bdi>، و<bdi dir="ltr">9 kg</bdi> أو أكثر).
                    </>
                  ) : lang === 'fr' ? (
                    'En cas de surpoids : perdez au moins 5 % du poids corporel pour réduire la graisse hépatique, 7–10 % pour améliorer l’inflammation et 10 % ou plus pour améliorer la fibrose — progressivement et durablement (pour 90 kg : environ 4,5 kg, 6,5–9 kg et 9 kg ou plus).'
                  ) : (
                    'If overweight: lose at least 5% of body weight to reduce liver fat, 7-10% to improve inflammation, and 10% or more to improve fibrosis — gradually and sustained (at 90 kg: about 4.5 kg, 6.5-9 kg, and 9 kg or more).'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {tr(
                    'Mediterranean-style diet: vegetables, legumes, whole grains, fish, olive oil and nuts; limit ultra-processed foods and avoid sugar-sweetened drinks.',
                    'Alimentation de style méditerranéen : légumes, légumineuses, céréales complètes, poisson, huile d’olive et noix ; limitez les aliments ultra-transformés et évitez les boissons sucrées.',
                    'نظام غذائي متوسطي: خضروات وبقوليات وحبوب كاملة وأسماك وزيت زيتون ومكسرات؛ قلّل الأطعمة فائقة التصنيع وتجنّب المشروبات المحلاة بالسكر.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      تحرّك ما لا يقل عن <bdi dir="ltr" className="font-semibold">150</bdi> دقيقة أسبوعياً بنشاط معتدل الشدة، بالإضافة إلى تمارين تقوية العضلات ليومين (<bdi dir="ltr">2</bdi>). وتجنّب الكحول، خاصة عند وجود تليف ملحوظ.
                    </>
                  ) : lang === 'fr' ? (
                    'Bougez au moins 150 minutes par semaine à intensité modérée, plus du renforcement musculaire 2 jours. Évitez l’alcool, surtout en cas de fibrose significative.'
                  ) : (
                    'Move at least 150 minutes per week at moderate intensity, plus muscle-strengthening 2 days. Avoid alcohol, especially with significant fibrosis.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* WHO 2024 Blood Numbers (iron-deficiency-anemia only) */}
        {selectedGuide.id === 'iron-deficiency-anemia' && (
          <section
            data-testid="anemia-who-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقام تحاليل الدم لديك (<bdi dir="ltr">WHO 2024</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères sanguins (OMS 2024)'
              ) : (
                'Your blood numbers (WHO 2024)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Haemoglobin cutoffs', 'Seuils d’hémoglobine', 'عتبات الهيموغلوبين')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{'< 13 / < 12 g/dL'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('men / non-pregnant women', 'hommes / femmes (hors grossesse)', 'للرجال / للنساء (خارج الحمل)')}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Pregnancy cutoffs', 'Grossesse', 'أثناء الحمل')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '< 11 / < 10,5 g/dL' : '< 11 / < 10.5 g/dL'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('general / 2nd trimester', 'général / 2e trimestre', 'عموماً / الفصل الثاني')}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Ferritin stores', 'Ferritine', 'مخزون الفيريتين')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{'< 15 / < 30 µg/L'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('empty / early deficiency', 'épuisées / déficit précoce', 'نفاد المخزون / نقص مبكر')}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      يُعرَّف فقر الدم بانخفاض الهيموغلوبين إلى أقل من <bdi dir="ltr" className="font-semibold">13 g/dL</bdi> لدى الرجال، وأقل من <bdi dir="ltr" className="font-semibold">12 g/dL</bdi> لدى النساء غير الحوامل، وأقل من <bdi dir="ltr" className="font-semibold">11 g/dL</bdi> أثناء الحمل (وأقل من <bdi dir="ltr" className="font-semibold">10.5 g/dL</bdi> في الفصل الثاني).
                    </>
                  ) : lang === 'fr' ? (
                    'L’anémie correspond à une hémoglobine inférieure à 13 g/dL chez l’homme, 12 g/dL chez la femme non enceinte et 11 g/dL pendant la grossesse (moins de 10,5 g/dL au deuxième trimestre).'
                  ) : (
                    'Anaemia is haemoglobin below 13 g/dL in men, below 12 g/dL in non-pregnant women, and below 11 g/dL in pregnancy (below 10.5 g/dL in the second trimester).'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      انخفاض الفيريتين دون <bdi dir="ltr" className="font-semibold">15 µg/L</bdi> يعني نفاد مخزون الحديد؛ ويُستخدم غالباً ما دون <bdi dir="ltr" className="font-semibold">30 µg/L</bdi> لاكتشاف النقص مبكراً. قد يرفع الالتهاب مستوى الفيريتين، لذا يفسّره طبيبك مع تحاليل أخرى.
                    </>
                  ) : lang === 'fr' ? (
                    'Une ferritine inférieure à 15 µg/L indique des réserves en fer épuisées ; un seuil sous 30 µg/L est souvent utilisé pour repérer la carence plus tôt. L’inflammation pouvant élever la ferritine, votre médecin l’interprète avec d’autres examens.'
                  ) : (
                    'Ferritin below 15 µg/L means iron stores are empty; below 30 µg/L is commonly used to catch deficiency earlier. Inflammation can raise ferritin, so your clinician interprets it with other tests.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      اقرن الأطعمة الغنية بالحديد (اللحم، السردين، العدس، اللوبيا، الحمص) بفيتامين <bdi dir="ltr">C</bdi> (الليمون، الفلفل، الطماطم، الحمضيات)، وأبعد الشاي والقهوة والكالسيوم بمقدار <bdi dir="ltr" className="font-semibold">1-2</bdi> ساعة عن الوجبات الغنية بالحديد وأقراص الحديد. ابحث دائماً عن السبب وعالجه — مثل غزارة الطمث، أو فقدان الدم الهضمي، أو سوء الامتصاص — وليس مستوى الحديد فقط.
                    </>
                  ) : lang === 'fr' ? (
                    'Associez les aliments riches en fer (viande, sardines, lentilles, Loubia, pois chiches) à la vitamine C (citron, poivrons, tomates, agrumes), et espacez thé, café et calcium de 1 à 2 heures par rapport aux repas riches en fer et aux comprimés de fer. Cherchez et traitez toujours la cause — règles abondantes, saignement digestif ou malabsorption — et pas seulement le taux de fer.'
                  ) : (
                    'Pair iron-rich foods (meat, sardines, lentils, Loubia, chickpeas) with vitamin C (lemon, peppers, tomatoes, citrus), and keep tea, coffee and calcium 1-2 hours away from iron-rich meals and iron tablets. Always find and treat the cause — heavy periods, gut blood loss or poor absorption — not just the iron level.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* ESCEO 2019 Bone Numbers (osteoporosis only) */}
        {selectedGuide.id === 'osteoporosis' && (
          <section
            data-testid="osteoporosis-esceo-numbers"
            className="mz-card p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
              {lang === 'ar' ? (
                <>
                  أرقام صحة العظام لديك (<bdi dir="ltr">ESCEO 2019</bdi>)
                </>
              ) : lang === 'fr' ? (
                'Vos repères osseux (ESCEO 2019)'
              ) : (
                'Your bone numbers (ESCEO 2019)'
              )}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Calcium', 'Calcium', 'الكالسيوم')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-good-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '800–1 200 mg' : '800–1,200 mg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('per day · ideally from food', 'par jour · idéalement par l’alimentation', 'يومياً · يفضّل من الطعام')}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {lang === 'ar' ? (
                    <>
                      فيتامين <bdi dir="ltr">D</bdi>
                    </>
                  ) : lang === 'fr' ? (
                    'Vitamine D'
                  ) : (
                    'Vitamin D'
                  )}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '800 UI' : '800 IU'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {tr('per day if at risk or low', 'par jour si risque accru ou carence', 'يومياً عند الخطر أو النقص')}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Protein', 'Protéines', 'البروتين')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
                  <bdi dir="ltr">{lang === 'fr' ? '≥ 1,0 g/kg' : '≥ 1.0 g/kg'}</bdi>
                </p>
                <p className="mt-0.5 text-xs text-[var(--mz-subtle)]">
                  {lang === 'ar' ? (
                    <>
                      يومياً (~<bdi dir="ltr">70 g</bdi>/يوم لوزن <bdi dir="ltr">70 kg</bdi>)
                    </>
                  ) : lang === 'fr' ? (
                    'par jour (~70 g/j pour 70 kg)'
                  ) : (
                    'per day (~70 g/day at 70 kg)'
                  )}
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-sm leading-relaxed text-[var(--mz-ink)]">
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-good-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      الكالسيوم <bdi dir="ltr" className="font-semibold">800-1,200 mg</bdi> يومياً، ويُفضّل من الطعام: الحليب، اللبن، الياغورت الطبيعي، الجبن، السردين بعظامه، اللوز، السمسم/الطحينة والخضروات الورقية. لا تُكمّل إلا النقص فقط إذا لم يكفِ الطعام.
                    </>
                  ) : lang === 'fr' ? (
                    'Calcium : 800 à 1 200 mg par jour, idéalement par l’alimentation (lait, Lben, yaourt nature, fromage, sardines avec arêtes, amandes, sésame/tahini et légumes-feuilles). Ne complétez par suppléments que le manque si l’alimentation ne suffit pas.'
                  ) : (
                    'Calcium 800-1,200 mg per day, ideally from food: milk, Lben, plain yogurt, cheese, sardines with bones, almonds, sesame/tahini and leafy greens. Supplement only the shortfall if food is not enough.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-info-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      فيتامين <bdi dir="ltr">D</bdi>: <bdi dir="ltr" className="font-semibold">800 IU</bdi> يومياً إذا كان لديك خطر مرتفع للكسور أو نقص في مستواه — اطلب من طبيبك فحص <bdi dir="ltr">25-hydroxyvitamin D</bdi>.
                    </>
                  ) : lang === 'fr' ? (
                    'Vitamine D : 800 UI par jour en cas de risque accru de fracture ou de taux bas — demandez à votre médecin de contrôler la 25-hydroxyvitamine D.'
                  ) : (
                    'Vitamin D 800 IU per day if you are at increased fracture risk or have low levels — ask your clinician to check 25-hydroxyvitamin D.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mz-mod-text)]"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'ar' ? (
                    <>
                      البروتين لا يقل عن <bdi dir="ltr" className="font-semibold">1.0 g</bdi> لكل كغ يومياً (نحو <bdi dir="ltr" className="font-semibold">70 g</bdi>/يوم لوزن <bdi dir="ltr" className="font-semibold">70 kg</bdi>)، بالإضافة إلى تمارين حمل الوزن والمقاومة والتوازن، والوقاية من السقوط، والامتناع عن التدخين وتقليل الكحول. يدعم الكالسيوم وفيتامين <bdi dir="ltr">D</bdi> العلاج، لكنهما لا يحلّان محل أدوية هشاشة العظام الموصوفة أو تقييم <bdi dir="ltr">DXA/FRAX</bdi>.
                    </>
                  ) : lang === 'fr' ? (
                    'Protéines : au moins 1,0 g par kg et par jour (environ 70 g/jour pour 70 kg), plus exercices en charge, résistance et équilibre, prévention des chutes, arrêt du tabac et alcool limité. Calcium et vitamine D accompagnent le traitement ; ils ne remplacent pas les médicaments prescrits ni l’évaluation DXA/FRAX.'
                  ) : (
                    'Protein at least 1.0 g per kg per day (about 70 g/day at 70 kg), plus weight-bearing, resistance and balance exercise, fall prevention, no smoking and limited alcohol. Calcium and vitamin D support treatment; they do not replace prescribed osteoporosis medicine or DXA/FRAX assessment.'
                  )}
                </span>
              </li>
            </ul>
          </section>
        )}

        {/* Filter & Search Bar inside Guide */}
        <section className="no-print mz-card p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mz-subtle)]"
                aria-hidden="true"
              />
              <label htmlFor="condition-item-search" className="sr-only">
                {tr('Search foods in this guide', 'Rechercher un aliment dans ce guide', 'ابحث داخل الدليل')}
              </label>
              <input
                id="condition-item-search"
                type="search"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder={tr(
                  'Search foods or explanations inside this guide...',
                  'Filtrer les aliments ou explications dans ce guide...',
                  'ابحث عن الأغذية أو التفسيرات داخل هذا الدليل...'
                )}
                className="w-full rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] py-2 pe-3 ps-9 text-xs text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="condition-food-group-filter" className="sr-only">
                {tr('Filter by food group', 'Filtrer par groupe alimentaire', 'تصفية حسب المجموعة الغذائية')}
              </label>
              <select
                id="condition-food-group-filter"
                value={foodGroupFilter}
                onChange={(e) => setFoodGroupFilter(e.target.value as DiseaseFoodGroup | 'all')}
                className="min-h-[38px] rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--mz-ink-strong)]"
              >
                {(Object.keys(FOOD_GROUP_LABELS) as Array<DiseaseFoodGroup | 'all'>).map((grp) => (
                  <option key={grp} value={grp}>
                    {FOOD_GROUP_LABELS[grp][lang]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setExpandAllWhy((v) => !v)}
                className="min-h-[38px] cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-primary)] hover:border-[var(--mz-primary)] whitespace-nowrap"
              >
                {expandAllWhy
                  ? tr('Collapse all "Why?"', 'Réduire les explications', 'إخفاء كل التفسيرات')
                  : tr('Expand all "Why?"', 'Tout déplier', 'عرض كل التفسيرات')}
              </button>
            </div>
          </div>
        </section>

        {totalFiltered === 0 && (
          <div className="mz-card p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--mz-ink-strong)]">
              {tr('No matching items in this view', 'Aucun aliment correspondant', 'لا توجد نتائج مطابقة في هذا الفرز')}
            </p>
            <button
              type="button"
              onClick={() => {
                setItemSearch('');
                setFoodGroupFilter('all');
              }}
              className="cursor-pointer text-xs font-semibold text-[var(--mz-primary)] hover:underline"
            >
              {tr('Reset guide filters', 'Réinitialiser les filtres', 'إعادة ضبط الفلاتر')}
            </button>
          </div>
        )}

        {/* Three Categorized Food Lists */}
        <div className="space-y-6">
          {sectionSpecs.map(({ level, title, subtitle, items, allCount, boxClass, headerClass, Icon }) => (
            <section
              key={level}
              data-testid={`condition-section-${level}`}
              className={`overflow-hidden rounded-2xl border bg-[var(--mz-surface)] shadow-xs ${boxClass}`}
            >
              <div className={`px-5 py-4 ${headerClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-lg font-bold">{title}</h2>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums">
                    {items.length}
                    {items.length !== allCount ? ` / ${allCount}` : ''}
                  </span>
                </div>
                <p className="mt-1 text-xs opacity-90">{subtitle}</p>
              </div>

              {items.length === 0 ? (
                <p className="px-5 py-4 text-xs text-[var(--mz-muted)]">
                  {tr(
                    'No entries match the current search or food-group filter.',
                    'Aucun élément ne correspond au filtre actif.',
                    'لا توجد عناصر مطابقة للبحث أو الفلتر الحالي.'
                  )}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--mz-border)]">
                  {items.map((item) => {
                    const isOpen = expandAllWhy || Boolean(expandedWhyIds[item.id]);
                    const linkedFood = item.foodId ? foodById.get(item.foodId) : undefined;
                    const linkedDish = !linkedFood && item.dishId ? dishById.get(item.dishId) : undefined;

                    return (
                      <li key={item.id} className="px-5 py-4 space-y-2.5">
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-semibold text-[var(--mz-ink-strong)]">
                              {pickText(item.label, lang)}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--mz-subtle)]">
                              <span>{FOOD_GROUP_LABELS[item.foodGroup][lang]}</span>
                              {item.confidence === 'individualize' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    data-testid={`item-confidence-${item.id}`}
                                    className="inline-flex items-center gap-1 font-medium text-[var(--mz-mod-text)]"
                                  >
                                    <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      {tr(
                                        'Depends on your allowance / tolerance',
                                        'Selon votre tolérance / bilan',
                                        'تبعاً لحدودك / تحملك المسموح'
                                      )}
                                    </span>
                                  </span>
                                </>
                              )}
                              {linkedFood && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <a
                                    href={`/foods/${encodeURIComponent(linkedFood.id)}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      onInspectFood(linkedFood);
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold text-[var(--mz-primary)] hover:underline"
                                  >
                                    <span>{tr('View food nutrients', 'Fiche nutriment', 'بيانات الغذاء')}</span>
                                    <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  </a>
                                </>
                              )}
                              {linkedDish && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <a
                                    href={`/dishes/${encodeURIComponent(linkedDish.id)}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      onInspectDish(linkedDish);
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold text-[var(--mz-primary)] hover:underline"
                                  >
                                    <span>{tr('View dish profile', 'Fiche du plat', 'ملف الطبق')}</span>
                                    <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  </a>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="no-print flex shrink-0 flex-wrap items-center gap-2 self-start">
                            {(level === 'allowed' || level === 'moderate') &&
                              ((linkedFood && onAddFoodToDiary) || (linkedDish && onAddDishToDiary)) && (
                                <button
                                  type="button"
                                  data-testid={`condition-add-diary-${item.id}`}
                                  aria-label={`${tr('Add to diary', 'Ajouter au journal', 'إضافة للمفكرة')}: ${pickText(item.label, lang)}`}
                                  onClick={() => {
                                    if (linkedFood && onAddFoodToDiary) {
                                      onAddFoodToDiary(linkedFood);
                                    } else if (linkedDish && onAddDishToDiary) {
                                      onAddDishToDiary(linkedDish);
                                    }
                                  }}
                                  className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-primary)]/40 bg-[var(--mz-primary-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--mz-primary)] transition-colors hover:border-[var(--mz-primary)] whitespace-nowrap"
                                >
                                  <BookmarkPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>{tr('Add to diary', 'Ajouter au journal', 'إضافة للمفكرة')}</span>
                                </button>
                              )}

                            <button
                              type="button"
                              data-testid={`why-toggle-${item.id}`}
                              aria-expanded={isOpen}
                              onClick={() => toggleWhy(item.id)}
                              className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] whitespace-nowrap"
                            >
                              <span>{tr('Why?', 'Pourquoi ?', 'لماذا؟')}</span>
                              {isOpen ? (
                                <ChevronUp className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-[var(--mz-muted)]" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div
                          className={`mz-print-expand rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--mz-ink)] ${
                            isOpen ? 'block' : 'hidden'
                          }`}
                        >
                          <p>{pickText(item.reason, lang)}</p>
                          {item.portionNote && (
                            <p className="mt-1.5 font-medium text-[var(--mz-primary)]">
                              {tr('Practical portion note:', 'Repère de portion :', 'توجيه الحصة:')}{' '}
                              <span className="font-normal text-[var(--mz-muted)]">
                                {pickText(item.portionNote, lang)}
                              </span>
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* General Tips & When to See a Doctor */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="mz-card p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
              {tr('General Practical Guidance', 'Conseils Pratiques Généraux', 'توجيهات عملية عامة')}
            </h2>
            <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--mz-muted)]">
              {selectedGuide.generalTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono font-bold tabular-nums text-[var(--mz-primary)]">
                    0{idx + 1}.
                  </span>
                  <span>{pickText(tip, lang)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            data-testid="when-to-see-doctor-card"
            className="rounded-2xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-6 space-y-3 text-[var(--mz-high-text)]"
          >
            <div className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                {tr('When to See a Doctor', 'Quand Consulter un Médecin', 'متى تجب مراجعة الطبيب فوراً')}
              </h2>
            </div>
            <p className="text-xs leading-relaxed">
              {pickText(selectedGuide.whenToSeeADoctor, lang)}
            </p>
          </div>
        </section>

        {/* Moved Ramadan Fasting Guidance */}
        {selectedGuide.ramadanNote && (
          <section
            data-testid="condition-ramadan-note"
            className="mz-card border-[var(--mz-accent-border)] bg-[var(--mz-accent-soft)] p-6 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--mz-accent-text)]">
                <Moon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
                  {tr('Fasting in Ramadan', 'Jeûne & Ramadan', 'الصيام في شهر رمضان')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ramadan')}
                className="no-print cursor-pointer text-xs font-semibold text-[var(--mz-primary)] hover:underline whitespace-nowrap"
              >
                {tr('Open Ramadan Meal Planner →', 'Planificateur Ramadan →', 'مخطط وجبات رمضان ←')}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--mz-ink)]">
              {pickText(selectedGuide.ramadanNote, lang)}
            </p>
          </section>
        )}

        {/* Sources */}
        <section data-testid="condition-sources-section" className="mz-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
              {tr('Named Clinical Guideline Sources', 'Sources & Recommandations Citées', 'المصادر والإرشادات السريرية المرجعية')}
            </h2>
          </div>
          {selectedGuide.sourcesIntroNote && (
            <p
              data-testid="condition-sources-intro-note"
              className="text-xs leading-relaxed text-[var(--mz-muted)]"
            >
              {pickText(selectedGuide.sourcesIntroNote, lang)}
            </p>
          )}
          <ul className="space-y-2 text-xs text-[var(--mz-muted)]">
            {selectedGuide.sources.map((src, idx) => (
              <li
                key={`${src.organization}-${idx}`}
                data-testid={`condition-source-${idx}`}
                className="flex flex-wrap items-baseline gap-1.5"
              >
                <bdi dir="ltr" className="font-semibold text-[var(--mz-ink-strong)]">{src.organization}</bdi>
                <span aria-hidden="true">—</span>
                <bdi dir="ltr">{src.title ? `${src.title} (${src.topic})` : src.topic}</bdi>
                {src.url && (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-[var(--mz-primary)] hover:underline"
                  >
                    <span>{tr('Official Source', 'Source officielle', 'المصدر الرسمي')}</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                <span
                  data-testid={`source-verification-status-${idx}`}
                  className={
                    src.verified
                      ? 'font-medium text-[var(--mz-low-text)]'
                      : 'text-[var(--mz-mod-text)]'
                  }
                >
                  {src.verified
                    ? tr(
                        `· Verified source${src.verifiedAt ? ` (${src.verifiedAt})` : ''}`,
                        `· Source vérifiée${src.verifiedAt ? ` (${src.verifiedAt})` : ''}`,
                        `· مصدر موثق${src.verifiedAt ? ` (${src.verifiedAt})` : ''}`
                      )
                    : tr(
                        '· Source not yet verified',
                        '· Source non encore vérifiée',
                        '· مصدر غير مُتحقق منه بعد'
                      )}
                </span>
              </li>
            ))}
          </ul>
          {selectedGuide.sourcesNote && (
            <p
              data-testid="condition-sources-note"
              className="border-t border-[var(--mz-border)] pt-3 text-xs leading-relaxed text-[var(--mz-muted)]"
            >
              {pickText(selectedGuide.sourcesNote, lang)}
            </p>
          )}
        </section>

        <MedicalDisclaimerBanner lang={lang} />
      </div>
    );
  }

  // ============================================================================
  // DIRECTORY VIEW (/conditions)
  // ============================================================================
  return (
    <div data-testid="conditions-directory-view" className="mz-animate-in space-y-8">
      {/* Header */}
      <header className="mz-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
              {tr(
                'Clinical Nutrition Guidance · Algeria Context',
                'Guides Nutritionnels Cliniques · Contexte Algérien',
                'التوجيه الغذائي العلاجي · السياق الجزائري'
              )}
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--mz-ink-strong)] sm:text-4xl">
              {tr(
                'Dietary Guides by Health Condition',
                'Guides Alimentaires par Pathologie',
                'الأدلة الغذائية لأكثر الأمراض شيوعاً'
              )}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
              {tr(
                'Explore Algerian foods, staples, and traditional dishes organized into three practical tiers — Allowed, Acceptable in moderation, and Avoid — across 15 prevalent conditions, complete with explanations and named clinical guideline sources.',
                'Consultez les aliments et plats algériens classés en trois niveaux — Autorisés, Acceptables avec modération et À éviter — pour 15 pathologies fréquentes avec explications et sources médicales.',
                'استعرض الأغذية والأطباق الجزائرية المصنفة في ثلاث قوائم واضحة — مسموح به، مقبول باعتدال، ويُتجنب — عبر 15 حالة صحية شائعة مع التفسير العلمي والمصادر المرجعية.'
              )}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowMethodology((v) => !v)}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)] whitespace-nowrap"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
              <span>{tr('How these guides are made', 'Comment ces guides sont faits', 'كيف تُعد هذه الأدلة')}</span>
            </button>
          </div>
        </div>

        {/* Search + Category Tabs */}
        <div className="no-print space-y-4 border-t border-[var(--mz-border)] pt-5">
          <div className="relative max-w-xl">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mz-subtle)]"
              aria-hidden="true"
            />
            <label htmlFor="condition-directory-search" className="sr-only">
              {tr('Search health condition or food', 'Rechercher une pathologie ou un aliment', 'ابحث عن حالة صحية أو غذاء')}
            </label>
            <input
              id="condition-directory-search"
              type="search"
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder={tr(
                'Search condition, symptom, or food (e.g., diabetes, dialysis, celiac, dates, frik)...',
                'Rechercher pathologie ou aliment (diabète, dialyse, cœliaque, dattes...)...',
                'ابحث عن مرض أو غذاء (السكري، غسيل الكلى، السيلياك، التمر، الفريك)...'
              )}
              className="w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] py-2.5 pe-4 ps-10 text-sm text-[var(--mz-ink-strong)] placeholder:text-[var(--mz-subtle)]"
            />
          </div>

          <div
            role="group"
            aria-label={tr('Filter by clinical category', 'Filtrer par catégorie clinique', 'تصفية حسب التصنيف الطبي')}
            className="flex flex-wrap gap-2"
          >
            {(Object.keys(CATEGORY_LABELS) as Array<DiseaseClinicalCategory | 'all'>).map((cat) => {
              const active = selectedCategory === cat;
              const count =
                cat === 'all'
                  ? guides.length
                  : guides.filter((g) => g.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[38px] cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[var(--mz-btn-primary)] bg-[var(--mz-btn-primary)] text-white'
                      : 'border-[var(--mz-border)] bg-[var(--mz-surface)] text-[var(--mz-muted)] hover:border-[var(--mz-primary)] hover:text-[var(--mz-ink-strong)]'
                  }`}
                >
                  {CATEGORY_LABELS[cat][lang]} <span className="tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {methodologyPanel}

      {/* Draft Platform Notice */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-4 text-xs leading-relaxed text-[var(--mz-mod-text)]"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          {tr(
            'Educational Draft Status: Guides marked "Draft — pending clinical review" summarize established public nutrition frameworks and await individual sign-off by an allow-listed Algerian physician or dietitian. Always discuss personal restrictions with your clinician.',
            'Statut Brouillon Éducatif : les guides marqués « Brouillon — en attente de validation clinique » résument des recommandations publiques en attendant une validation nominative. Consultez toujours votre médecin pour votre situation personnelle.',
            'حالة المسودة التعليمية: الأدلة الموسومة بـ «مسودة — قيد المراجعة السريرية» تلخص إرشادات غذائية علمية عامة بانتظار التوقيع الفردي من مختص معتمد، ولا تُعد بديلاً عن الخطة العلاجية الشخصية مع طبيبك.'
          )}
        </p>
      </div>

      {/* Cards Grid */}
      {filteredDirectoryGuides.length === 0 ? (
        <div className="mz-card p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[var(--mz-ink-strong)]">
            {tr('No condition guides matched your filter', 'Aucun guide correspondant', 'لم يتم العثور على أدلة مطابقة')}
          </p>
          <button
            type="button"
            onClick={() => {
              setDirectorySearch('');
              setSelectedCategory('all');
            }}
            className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            {tr('Show all guides', 'Afficher tous les guides', 'عرض كل الأدلة')}
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredDirectoryGuides.map((guide) => {
            const { allowed, moderate, avoid } = getGuideItemsForVariant(guide);
            const reviewed = guide.evidenceStatus === 'clinically_reviewed' && Boolean(guide.review);
            return (
              <article
                key={guide.id}
                data-testid={`condition-card-${guide.id}`}
                className="mz-card-interactive flex flex-col justify-between p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--mz-subtle)]">
                    <span>{CATEGORY_LABELS[guide.category][lang]}</span>
                    {guide.variants && guide.variants.length > 0 && (
                      <span className="tabular-nums font-medium text-[var(--mz-primary)]">
                        {guide.variants.length} {tr('stages', 'stades', 'مراحل')}
                      </span>
                    )}
                  </div>

                  <h2 className="font-display text-lg font-bold leading-snug text-[var(--mz-ink-strong)]">
                    <a
                      href={`/conditions/${encodeURIComponent(guide.id)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        openGuideDetail(guide.id);
                      }}
                      className="hover:text-[var(--mz-primary)] focus:outline-none"
                    >
                      {pickText(guide.name, lang)}
                    </a>
                  </h2>

                  <p className="line-clamp-3 text-xs leading-relaxed text-[var(--mz-muted)]">
                    {pickText(guide.summary, lang)}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-[var(--mz-border)] pt-4">
                  {/* Unboxed counts with typographic separators */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold tabular-nums">
                    <span className="text-[var(--mz-good-text)]">
                      {allowed.length} {tr('Allowed', 'Autorisés', 'مسموح')}
                    </span>
                    <span aria-hidden="true" className="text-[var(--mz-subtle)]">
                      ·
                    </span>
                    <span className="text-[var(--mz-mod-text)]">
                      {moderate.length} {tr('Moderate', 'Modérés', 'باعتدال')}
                    </span>
                    <span aria-hidden="true" className="text-[var(--mz-subtle)]">
                      ·
                    </span>
                    <span className="text-[var(--mz-high-text)]">
                      {avoid.length} {tr('Avoid', 'À éviter', 'يُتجنب')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={
                        reviewed
                          ? 'inline-flex items-center gap-1 font-medium text-[var(--mz-good-text)]'
                          : 'inline-flex items-center gap-1 font-medium text-[var(--mz-mod-text)]'
                      }
                    >
                      {reviewed ? (
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {reviewed
                          ? tr('Clinically reviewed', 'Validé', 'مراجع')
                          : tr('Draft — pending review', 'Brouillon — en attente', 'مسودة قيد المراجعة')}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => openGuideDetail(guide.id)}
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[var(--mz-primary)] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>{tr('Open guide', 'Consulter', 'فتح الدليل')}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <MedicalDisclaimerBanner lang={lang} />
    </div>
  );
}
