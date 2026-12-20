import { useMemo } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  Database,
  ExternalLink,
  Info,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { DISEASE_GUIDES, getAllGuideItems } from '../data/diseaseGuides';
import { EXPERT_REVIEWERS } from '../data/reviewers';
import { UI_TEXT } from '../i18n/translations';
import type {
  ActiveTab,
  AlgerianDish,
  FoodItem,
  Language,
  NutrientKey,
  NutritionDataOrigin,
} from '../types/nutrition';
import { computeCatalogCompletenessMatrix } from '../utils/dataValidation';
import { getDataOriginLabel, getDataOriginToneClass } from '../utils/formatters';
import { CIQUAL_CREDIT_TEXT, CIQUAL_SOURCE_DOI } from '../types/ciqual';
import ciqualManifest from '../data/ciqual/manifest.json';

interface DataQualityViewProps {
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  onInspectDish: (dish: AlgerianDish) => void;
  onInspectFood: (food: FoodItem) => void;
  onNavigate: (tab: ActiveTab) => void;
}

const NUTRIENT_LABELS: Record<NutrientKey, { en: string; fr: string; ar: string }> = {
  energyKcal: { en: 'Energy (kcal)', fr: 'Énergie (kcal)', ar: 'الطاقة (سعرة)' },
  proteinG: { en: 'Protein (g)', fr: 'Protéines (g)', ar: 'البروتين (غ)' },
  carbsG: { en: 'Carbohydrates (g)', fr: 'Glucides (g)', ar: 'الكربوهيدرات (غ)' },
  fiberG: { en: 'Dietary Fiber (g)', fr: 'Fibres (g)', ar: 'الألياف (غ)' },
  sugarG: { en: 'Sugars (g)', fr: 'Sucres (g)', ar: 'السكريات (غ)' },
  totalFatG: { en: 'Total Fat (g)', fr: 'Lipides totaux (g)', ar: 'الدهون الكلية (غ)' },
  saturatedFatG: { en: 'Saturated Fat (g)', fr: 'Acides gras saturés (g)', ar: 'الدهون المشبعة (غ)' },
  sodiumMg: { en: 'Sodium (mg)', fr: 'Sodium (mg)', ar: 'الصوديوم (مغ)' },
  potassiumMg: { en: 'Potassium (mg)', fr: 'Potassium (mg)', ar: 'البوتاسيوم (مغ)' },
  phosphorusMg: { en: 'Phosphorus (mg)', fr: 'Phosphore (mg)', ar: 'الفوسفور (مغ)' },
  calciumMg: { en: 'Calcium (mg)', fr: 'Calcium (mg)', ar: 'الكالسيوم (مغ)' },
  ironMg: { en: 'Iron (mg)', fr: 'Fer (mg)', ar: 'الحديد (مغ)' },
  vitaminCMg: { en: 'Vitamin C (mg)', fr: 'Vitamine C (mg)', ar: 'فيتامين C (مغ)' },
};

export function DataQualityView({
  lang,
  dishes,
  foods,
  onInspectDish,
  onInspectFood,
  onNavigate,
}: DataQualityViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const t = UI_TEXT[lang];

  const matrix = useMemo(
    () => computeCatalogCompletenessMatrix(dishes, foods),
    [dishes, foods]
  );

  const conditionAudit = useMemo(() => {
    const totalGuides = DISEASE_GUIDES.length;
    const reviewedGuides = DISEASE_GUIDES.filter(
      (g) => g.evidenceStatus === 'clinically_reviewed' && Boolean(g.review)
    ).length;
    const draftGuides = totalGuides - reviewedGuides;
    let totalSources = 0;
    let verifiedSources = 0;
    let guidesWithoutRamadanNote = 0;
    let unlinkedItems = 0;
    let totalItems = 0;
    for (const g of DISEASE_GUIDES) {
      totalSources += g.sources.length;
      verifiedSources += g.sources.filter((s) => s.verified === true).length;
      if (!g.ramadanNote && !g.ramadanNotApplicable) {
        guidesWithoutRamadanNote += 1;
      }
      for (const { item } of getAllGuideItems(g)) {
        totalItems += 1;
        if (!item.foodId && !item.dishId) unlinkedItems += 1;
      }
    }
    return {
      totalGuides,
      reviewedGuides,
      draftGuides,
      totalSources,
      verifiedSources,
      guidesWithoutRamadanNote,
      totalItems,
      unlinkedItems,
    };
  }, []);

  const originsOrder: NutritionDataOrigin[] = [
    'reference_table',
    'ingredient_calculated',
    'estimated',
    'laboratory_measured',
    'research_needed',
  ];

  return (
    <div data-testid="data-quality-view" className="space-y-8">
      {/* Header */}
      <header className="border-b border-[var(--mz-border)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--mz-primary)]">
              {tr(
                'Scientific Governance & Transparency',
                'Gouvernance Scientifique & Transparence',
                'الحوكمة العلمية والشفافية المنهجية'
              )}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[var(--mz-ink-strong)] sm:text-4xl">
              {tr(
                'Data Quality, Completeness & Expert Reviewers',
                'Qualité des Données, Complétude & Réviseurs Experts',
                'جودة البيانات، نسب الاكتمال، وقائمة المراجعين الخبراء'
              )}
            </h1>
          </div>
          <a
            href="#data-source-section"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--mz-btn-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr('Data Source', 'Source des données', 'مصدر البيانات')}</span>
          </a>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--mz-muted)]">
          {tr(
            'Live audit of every dish and food entry currently published in MIZANUTRA: provenance classification, missing nutrient coverage (explicitly kept Unavailable rather than 0), human reviewer status, and unresolved FDC specification caveats.',
            'Audit en direct de chaque plat et aliment publié sur MIZANUTRA : provenance, couverture des nutriments (les champs absents restent Non disponibles et jamais zéro), statut des réviseurs humains et écarts de correspondance FDC.',
            'تدقيق مباشر لجميع الأطباق والأغذية المنشورة في ميزانوترا: تصنيف المصادر، تغطية العناصر الغذائية (تبقى غير متوفرة بدل الصفر)، حالة المراجعة البشرية، والملاحظات المصدرية غير المؤكدة.'
          )}
        </p>
      </header>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="mz-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--mz-muted)]">
            <span>{tr('Catalog Size', 'Taille du Catalogue', 'حجم الفهرس')}</span>
            <Database className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
            {matrix.totalRecords}
          </p>
          <p className="mt-1 text-xs text-[var(--mz-subtle)]">
            {matrix.totalDishes} {tr('dishes', 'plats', 'أطباق')} · {matrix.totalFoods}{' '}
            {tr('foods', 'aliments', 'أغذية')}
          </p>
        </div>

        <div className="mz-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--mz-muted)]">
            <span>{tr('Structured Sources', 'Sources Structurées', 'مصادر مهيكلة')}</span>
            <ExternalLink className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
            {matrix.sourceMetadata.pct}%
          </p>
          <p className="mt-1 text-xs text-[var(--mz-subtle)]">
            {matrix.sourceMetadata.count}/{matrix.sourceMetadata.total}{' '}
            {tr('records carry ID/URL', 'avec ID ou URL', 'بمعرف أو رابط')}
          </p>
        </div>

        <div className="mz-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--mz-muted)]">
            <span>{tr('Verified Lab Analyses', 'Analyses Labo Algérie', 'تحاليل مخبرية محلية')}</span>
            <ClipboardCheck className="h-4 w-4 text-[var(--mz-primary)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
            {matrix.originCounts.laboratory_measured}
          </p>
          <p className="mt-1 text-xs text-[var(--mz-subtle)]">
            {tr(
              'Reserved exclusively for local lab citations',
              'Réservé aux analyses algériennes publiées',
              'مخصص حصرياً للتحاليل المخبرية الجزائرية'
            )}
          </p>
        </div>

        <div className="mz-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--mz-muted)]">
            <span>{tr('Expert Reviews', 'Réviseurs Experts', 'المراجعون الخبراء')}</span>
            <Users className="h-4 w-4 text-[var(--mz-accent)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
            {matrix.reviewAttestation.count}/{matrix.reviewAttestation.total}
          </p>
          <p className="mt-1 text-xs text-[var(--mz-subtle)]">
            {EXPERT_REVIEWERS.length}{' '}
            {tr('allow-listed reviewers', 'réviseurs agréés', 'مراجعين معتمدين')}
          </p>
        </div>
      </section>

      {/* Provenance Breakdown & Dish Completeness */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="mz-card p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
            {tr('Data Provenance Breakdown', 'Répartition par Provenance', 'توزيع السجلات حسب المصدر')}
          </h2>
          <div className="space-y-3">
            {originsOrder.map((origin) => {
              const stat = matrix.originCoverage[origin];
              return (
                <div key={origin} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={getDataOriginToneClass(origin)}>
                      {getDataOriginLabel(origin, lang)}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                      {stat.count} ({stat.pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--mz-surface-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--mz-primary)] transition-all"
                      style={{ width: `${Math.min(100, stat.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mz-card p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
            {tr('Dish & Salt Documentation Coverage', 'Couverture Recettes & Sodium (Plats)', 'توثيق وصفات الأطباق والصوديوم')}
          </h2>
          <div className="space-y-3 text-xs">
            {[
              {
                label: tr('Dishes with weighed ingredients', 'Plats avec liste d’ingrédients pesés', 'أطباق بمكونات موزونة'),
                stat: matrix.dishRecipeIngredients,
              },
              {
                label: tr('Dishes with explicit added-salt basis', 'Plats avec hypothèse de sel documentée', 'أطباق بفرضية ملح موضحة'),
                stat: matrix.dishSaltAssumption,
              },
              {
                label: tr('Dishes with sodium min–max range', 'Plats avec fourchette de sodium (min–max)', 'أطباق بنطاق الصوديوم الأدنى والأقصى'),
                stat: matrix.dishSodiumRange,
              },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--mz-ink)]">{row.label}</span>
                  <span className="font-mono font-semibold tabular-nums text-[var(--mz-ink-strong)]">
                    {row.stat.count}/{row.stat.total} ({row.stat.pct}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--mz-surface-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--mz-accent)] transition-all"
                    style={{ width: `${Math.min(100, row.stat.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Nutrient Completeness Matrix */}
      <section className="mz-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
            {tr(
              'Nutrient Completeness Matrix (Public Non-Null Coverage)',
              'Matrice de Complétude Nutritionnelle',
              'مصفوفة اكتمال العناصر الغذائية (القيم المنشورة)'
            )}
          </h2>
          <span className="text-xs text-[var(--mz-subtle)]">
            {tr(
              'Missing or pending research values count as Unavailable, never 0.',
              'Les valeurs manquantes ou en recherche sont comptées Non disponibles.',
              'القيم الناقصة أو قيد البحث تبقى غير متوفرة ولا تُحسب كصفر.'
            )}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(matrix.nutrientCoverage) as NutrientKey[]).map((key) => {
            const stat = matrix.nutrientCoverage[key];
            return (
              <div
                key={key}
                className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--mz-ink-strong)]">
                    {NUTRIENT_LABELS[key][lang]}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--mz-primary)]">
                    {stat.count}/{stat.total} ({stat.pct}%)
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--mz-surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--mz-primary)]"
                    style={{ width: `${Math.min(100, stat.pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Verified Expert Reviewers Allow-List */}
      <section className="mz-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--mz-primary)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
            {tr('Verified Expert Reviewer Roster', 'Registre des Réviseurs Experts', 'سجل المراجعين الخبراء المعتمدين')}
          </h2>
        </div>
        {EXPERT_REVIEWERS.length === 0 ? (
          <div className="rounded-xl border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-4 text-xs leading-relaxed text-[var(--mz-mod-text)]">
            <p className="font-semibold">
              {tr(
                'No expert reviewers are registered yet (0 verified reviewers in allow-list).',
                'Aucun réviseur expert n’est encore enregistré dans la liste blanche.',
                'لا يوجد مراجعون خبراء مسجلون بعد في قائمة التحقق المسموحة.'
              )}
            </p>
            <p className="mt-1">
              {tr(
                'MIZANUTRA refuses to display synthetic editorial dates or fabricated clinical sign-offs. All entries display "Not yet expert-reviewed" until a real credentialed clinician or food scientist signs them.',
                'MIZANUTRA n’affiche aucune date de révision fictive. Toutes les fiches indiquent « Non encore révisé par un expert » jusqu’à validation humaine authentifiée.',
                'تلتزم ميزانوترا بعدم اختلاق أي مراجعات سريرية؛ وتبقى جميع السجلات موسومة بعبارة «لم يُراجع بعد من خبير» حتى يوقع عليها مختص مؤهل.'
              )}
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {EXPERT_REVIEWERS.map((rev) => (
              <li
                key={rev.id}
                className="rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3 text-xs"
              >
                <p className="font-semibold text-[var(--mz-ink-strong)]">{rev.name}</p>
                <p className="text-[var(--mz-muted)]">{rev.credentials}</p>
                <p className="text-[var(--mz-subtle)]">
                  {rev.licenseOrAffiliation} · {rev.addedAt}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Condition Dietary Guides Clinical Audit */}
      <section className="mz-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-[var(--mz-primary)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
              {tr(
                'Condition Dietary Guides — Clinical Review & Source Audit',
                'Guides par Pathologie — Statut de Révision Clinique',
                'أدلة الأمراض الغذائية — حالة المراجعة السريرية والمصادر'
              )}
            </h2>
          </div>
          <span className="rounded-md border border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mz-mod-text)]">
            {conditionAudit.reviewedGuides === conditionAudit.totalGuides
              ? tr('Clinically Reviewed', 'Révisés Cliniquement', 'مراجعة سريرية مكتملة')
              : tr(
                  `Draft Pending Clinical Review (${conditionAudit.draftGuides}/${conditionAudit.totalGuides})`,
                  `Brouillons en Attente de Révision (${conditionAudit.draftGuides}/${conditionAudit.totalGuides})`,
                  `مسودات بانتظار المراجعة السريرية (${conditionAudit.draftGuides}/${conditionAudit.totalGuides})`
                )}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3">
            <p className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Condition Guides', 'Guides Pathologiques', 'أدلة الأمراض')}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
              {conditionAudit.reviewedGuides}/{conditionAudit.totalGuides}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--mz-subtle)]">
              {tr('clinically signed off', 'validés cliniquement', 'معتمدة سريرياً')}
            </p>
          </div>

          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3">
            <p className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Verified Guideline Sources', 'Sources Cliniques Vérifiées', 'مصادر إرشادية موثقة')}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
              {conditionAudit.verifiedSources}/{conditionAudit.totalSources}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--mz-subtle)]">
              {tr('awaiting human URL/edition check', 'à confirmer par un clinicien', 'تنتظر التحقق البشري')}
            </p>
          </div>

          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3">
            <p className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Ramadan Fasting Coverage', 'Couverture Jeûne Ramadan', 'تغطية صيام رمضان')}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
              {conditionAudit.totalGuides - conditionAudit.guidesWithoutRamadanNote}/{conditionAudit.totalGuides}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--mz-subtle)]">
              {tr('guides with Ramadan status note', 'guides avec note ou mention explicite', 'أدلة بملاحظة أو توضيح صيام')}
            </p>
          </div>

          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3">
            <p className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Linked Catalog Records', 'Fiches Liées au Catalogue', 'عناصر مرتبطة بالفهرس')}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
              {conditionAudit.totalItems - conditionAudit.unlinkedItems}/{conditionAudit.totalItems}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--mz-subtle)]">
              {tr('mapped to foodId or dishId', 'reliées à un aliment ou plat', 'مرتبطة بسجل غذاء أو طبق')}
            </p>
          </div>
        </div>
      </section>

      {/* Open Caveats & Research Needed Records */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="mz-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-[var(--mz-high-text)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[var(--mz-ink-strong)]">
              {tr(
                `Unconfirmed Source Specifications (${matrix.unconfirmedSpecs.length})`,
                `Spécifications Sources à Confirmer (${matrix.unconfirmedSpecs.length})`,
                `مواصفات مرجعية غير مؤكدة (${matrix.unconfirmedSpecs.length})`
              )}
            </h2>
          </div>
          {matrix.unconfirmedSpecs.length === 0 ? (
            <p className="text-xs text-[var(--mz-muted)]">
              {tr('All mapped food specifications are currently confirmed.', 'Toutes les correspondances sont confirmées.', 'جميع المواصفات المصدرية مؤكدة حالياً.')}
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {matrix.unconfirmedSpecs.map((item) => {
                const foodMatch = foods.find((f) => f.id === item.id);
                return (
                  <li
                    key={item.id}
                    className="rounded-lg border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-[var(--mz-high-text)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{item.nameEn}</span>
                      {foodMatch && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('database');
                            onInspectFood(foodMatch);
                          }}
                          className="cursor-pointer font-semibold underline"
                        >
                          {tr('Inspect', 'Voir', 'معاينة')}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 opacity-90">{item.specificationEn}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="mz-card p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[var(--mz-ink-strong)]">
            {tr(
              `Research in Progress (${matrix.researchPendingRecords.length})`,
              `Fiches en Recherche Scientifique (${matrix.researchPendingRecords.length})`,
              `سجلات قيد البحث العلمي (${matrix.researchPendingRecords.length})`
            )}
          </h2>
          <p className="text-xs text-[var(--mz-muted)]">
            {tr(
              'Public numeric values are masked as Unavailable and excluded from totals until verified data is entered.',
              'Les valeurs numériques publiques sont masquées (Non disponibles) et exclues des totaux jusqu’à vérification.',
              'تُحجب القيم الرقمية وتُستثنى من المجاميع حتى تتوفر تحاليل أو مصادر موثقة.'
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {matrix.researchPendingRecords.map((rec) => (
              <button
                key={`${rec.kind}:${rec.id}`}
                type="button"
                onClick={() => {
                  if (rec.kind === 'dish') {
                    const d = dishes.find((x) => x.id === rec.id);
                    if (d) {
                      onNavigate('dishes');
                      onInspectDish(d);
                    }
                  } else {
                    const f = foods.find((x) => x.id === rec.id);
                    if (f) {
                      onNavigate('database');
                      onInspectFood(f);
                    }
                  }
                }}
                className="cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--mz-ink)] hover:border-[var(--mz-primary)]"
              >
                {rec.nameEn}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Static Data Source Note */}
      <section id="data-source-section" className="mz-card p-6 space-y-3 border-[var(--mz-primary-border)]">
        <div className="flex items-center gap-2 text-[var(--mz-primary)]">
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[var(--mz-ink-strong)]">
            {tr(
              'Data Source & Maintenance',
              'Source des Données & Maintenance',
              'مصدر البيانات والتحديث'
            )}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
          {t.dataSourceNote}{' '}
          {tr(
            'This edition runs completely in your browser as a static reference website with no backend server, no accounts, and no remote form submissions.',
            'Cette édition fonctionne entièrement dans votre navigateur en site statique, sans serveur backend, sans comptes et sans envoi de formulaires distants.',
            'تعمل هذه النسخة بالكامل داخل متصفحك كموقع ثابت بدون خادم خلفي أو حسابات أو إرسال نماذج عن بُعد.'
          )}
        </p>
      </section>

      {/* Ciqual 2025 License & Credit */}
      <section data-testid="quality-ciqual-credit" className="mz-card p-6 space-y-3 border-[var(--mz-primary-border)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
            {tr(
              'Anses Ciqual 2025 — Open Licence Credit',
              'Anses Ciqual 2025 — Mention Licence Ouverte',
              'Anses Ciqual 2025 — إسناد الرخصة المفتوحة'
            )}
          </h2>
          <span className="font-mono text-xs tabular-nums text-[var(--mz-subtle)]">
            {ciqualManifest.imported_counts.core} {tr('core', 'simples', 'أساسي')} ·{' '}
            {ciqualManifest.imported_counts.extended} {tr('extended', 'transformés', 'مصنع')} ·{' '}
            {ciqualManifest.skipped_rows.length} {tr('skipped (already cited)', 'ignorés (déjà cités)', 'تم تخطيها (مذكورة سابقاً)')}
          </span>
        </div>
        <p className="text-sm leading-relaxed text-[var(--mz-muted)]">
          {(() => {
            const [before, after] = CIQUAL_CREDIT_TEXT[lang].split(CIQUAL_SOURCE_DOI);
            return (
              <>
                {before}
                <a
                  href={CIQUAL_SOURCE_DOI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--mz-primary)] hover:underline"
                >
                  {CIQUAL_SOURCE_DOI}
                </a>
                {after}
              </>
            );
          })()}
        </p>
      </section>
    </div>
  );
}
