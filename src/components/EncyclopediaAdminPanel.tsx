import { useMemo, useState } from 'react';
import { pickText } from '../i18n/translations';
import {
  AlgerianDish,
  ApprovalStatus,
  DishCategory,
  EncyclopediaStats,
  FoodCategory,
  FoodItem,
  FoodState,
  Language,
  NullableNutrientProfile,
  NutritionDataOrigin,
} from '../types/nutrition';
import {
  detectDuplicateFood,
  exportEncyclopediaCsv,
  getBlankEncyclopediaCsvTemplate,
  parseEncyclopediaCsv,
} from '../utils/encyclopediaEngine';
import { getDataOriginLabel, getDataOriginToneClass } from '../utils/formatters';

interface EncyclopediaAdminPanelProps {
  lang: Language;
  stats: EncyclopediaStats;
  allDishes: AlgerianDish[];
  allFoods: FoodItem[];
  onAddCustomDish: (dish: AlgerianDish) => void;
  onAddCustomFood: (food: FoodItem) => void;
  onBatchImportFoods: (foods: FoodItem[]) => void;
  onSetApprovalStatus: (key: string, status: ApprovalStatus) => void;
  onDeleteCustomRecord: (kind: 'dish' | 'food', id: string) => void;
}

const DISH_CATEGORIES: { id: DishCategory; en: string; fr: string; ar: string }[] = [
  { id: 'regional_dish', en: 'Regional / Main Dish', fr: 'Plat Régional / Principal', ar: 'طبق جهوي / رئيسي' },
  { id: 'couscous', en: 'Couscous Variety', fr: 'Variété de Couscous', ar: 'أنواع الكسكس' },
  { id: 'tajine_stew', en: 'Tajine / Stew', fr: 'Tajine / Ragoût', ar: 'طاجين / مرق' },
  { id: 'soup', en: 'Traditional Soup', fr: 'Soupe Traditionnelle', ar: 'شربة / حساء' },
  { id: 'bread_dough', en: 'Bread & Dough', fr: 'Pain & Pâte', ar: 'خبز وعجائن' },
  { id: 'legume_dish', en: 'Legume Dish', fr: 'Plat de Légumineuses', ar: 'أطباق البقوليات' },
  { id: 'dessert', en: 'Traditional Dessert', fr: 'Pâtisserie / Dessert', ar: 'حلويات تقليدية' },
];

const FOOD_CATEGORIES: { id: FoodCategory; en: string; fr: string; ar: string }[] = [
  { id: 'cereals', en: 'Cereals', fr: 'Céréales', ar: 'حبوب' },
  { id: 'legumes', en: 'Legumes', fr: 'Légumes Secs', ar: 'بقوليات' },
  { id: 'vegetables', en: 'Vegetables', fr: 'Légumes', ar: 'خضروات' },
  { id: 'fruits', en: 'Fruits & Dates', fr: 'Fruits & Dattes', ar: 'فواكه وتمور' },
  { id: 'dairy', en: 'Dairy', fr: 'Produits Laitiers', ar: 'ألبان' },
  { id: 'beverages', en: 'Traditional Drinks', fr: 'Boissons Traditionnelles', ar: 'مشروبات تقليدية' },
  { id: 'meat', en: 'Meat', fr: 'Viandes', ar: 'لحوم' },
  { id: 'fish', en: 'Fish', fr: 'Poissons', ar: 'أسماك' },
  { id: 'nuts', en: 'Nuts', fr: 'Fruits à Coque', ar: 'مكسرات' },
  { id: 'seeds', en: 'Seeds', fr: 'Graines', ar: 'بذور' },
  { id: 'spices', en: 'Spices', fr: 'Épices', ar: 'توابل' },
  { id: 'preserved', en: 'Preserved Foods', fr: 'Aliments Conservés', ar: 'أغذية محفوظة' },
  { id: 'oils', en: 'Oils & Fats', fr: 'Huiles & Graisses', ar: 'زيوت ودهون' },
  { id: 'packaged', en: 'Packaged Foods', fr: 'Produits Emballés', ar: 'منتجات معلبة' },
];

export function EncyclopediaAdminPanel({
  lang,
  stats,
  allDishes,
  allFoods,
  onAddCustomDish,
  onAddCustomFood,
  onBatchImportFoods,
  onSetApprovalStatus,
  onDeleteCustomRecord,
}: EncyclopediaAdminPanelProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);

  // Submission Form State
  const [kind, setKind] = useState<'dish' | 'food'>('dish');
  const [nameEn, setNameEn] = useState('');
  const [nameFr, setNameFr] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [aliasesRaw, setAliasesRaw] = useState('');
  const [dishCat, setDishCat] = useState<DishCategory>('regional_dish');
  const [foodCat, setFoodCat] = useState<FoodCategory>('cereals');
  const [foodState, setFoodState] = useState<FoodState>('cooked');
  const [servingGStr, setServingGStr] = useState('250');
  const [unattributedOrigin, setUnattributedOrigin] = useState(false);
  const [regionEn, setRegionEn] = useState('Algiers / Multi-regional');
  const [variationRegion, setVariationRegion] = useState('');
  const [variationName, setVariationName] = useState('');
  const [variationDiff, setVariationDiff] = useState('');
  const [dataOrigin, setDataOrigin] = useState<NutritionDataOrigin>('estimated');
  const [sourceRef, setSourceRef] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [approveImmediately, setApproveImmediately] = useState(false);

  // Nullable nutrient fields (blank string => null = Unavailable)
  const [nEnergy, setNEnergy] = useState('');
  const [nProtein, setNProtein] = useState('');
  const [nCarbs, setNCarbs] = useState('');
  const [nFiber, setNFiber] = useState('');
  const [nSugar, setNSugar] = useState('');
  const [nFat, setNFat] = useState('');
  const [nSatFat, setNSatFat] = useState('');
  const [nSodium, setNSodium] = useState('');
  const [nPotassium, setNPotassium] = useState('');
  const [nPhosphorus, setNPhosphorus] = useState('');
  const [nCalcium, setNCalcium] = useState('');
  const [nIron, setNIron] = useState('');
  const [nVitC, setNVitC] = useState('');

  const [formMsg, setFormMsg] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);

  // CSV Import State
  const [csvInput, setCsvInput] = useState('');
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);

  // Queue filter
  const [queueFilter, setQueueFilter] = useState<'pending' | 'research' | 'custom'>('pending');

  const duplicateCheck = useMemo(() => {
    if (!nameEn.trim() && !nameFr.trim() && !nameAr.trim() && !aliasesRaw.trim()) {
      return { status: 'unique' as const, matches: [] };
    }
    const aliases = aliasesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return detectDuplicateFood(
      {
        nameEn: nameEn.trim(),
        nameFr: nameFr.trim(),
        nameAr: nameAr.trim(),
        alternativeNames: aliases,
        state: kind === 'food' ? foodState : 'cooked',
      },
      allDishes,
      allFoods
    );
  }, [nameEn, nameFr, nameAr, aliasesRaw, kind, foodState, allDishes, allFoods]);

  const toNullNum = (s: string): number | null => {
    const t = s.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const resetForm = () => {
    setNameEn('');
    setNameFr('');
    setNameAr('');
    setAliasesRaw('');
    setVariationRegion('');
    setVariationName('');
    setVariationDiff('');
    setSourceRef('');
    setDescriptionEn('');
    setNEnergy('');
    setNProtein('');
    setNCarbs('');
    setNFiber('');
    setNSugar('');
    setNFat('');
    setNSatFat('');
    setNSodium('');
    setNPotassium('');
    setNPhosphorus('');
    setNCalcium('');
    setNIron('');
    setNVitC('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !sourceRef.trim()) {
      setFormMsg({
        tone: 'error',
        text: tr(
          'English name and source verification reference are required.',
          'Le nom et la référence de source vérifiée sont requis.',
          'الاسم ومرجع التحقق من المصدر مطلوبان.'
        ),
      });
      return;
    }

    if (duplicateCheck.status === 'exact_duplicate') {
      setFormMsg({
        tone: 'error',
        text: tr(
          `Blocked: exact duplicate of "${duplicateCheck.matches[0]?.nameEn}". Use regional variations on the existing entry instead.`,
          `Bloqué : doublon exact de « ${duplicateCheck.matches[0]?.nameEn} ».`,
          `تم المنع: تطابق تام مع "${duplicateCheck.matches[0]?.nameEn}".`
        ),
      });
      return;
    }

    const per100g: NullableNutrientProfile = {
      energyKcal: toNullNum(nEnergy),
      proteinG: toNullNum(nProtein),
      carbsG: toNullNum(nCarbs),
      fiberG: toNullNum(nFiber),
      sugarG: toNullNum(nSugar),
      totalFatG: toNullNum(nFat),
      saturatedFatG: toNullNum(nSatFat),
      sodiumMg: toNullNum(nSodium),
      potassiumMg: toNullNum(nPotassium),
      phosphorusMg: toNullNum(nPhosphorus),
      calciumMg: toNullNum(nCalcium),
      ironMg: toNullNum(nIron),
      vitaminCMg: toNullNum(nVitC),
    };

    const hasMissing = Object.values(per100g).some((v) => v === null);
    const resolvedOrigin: NutritionDataOrigin =
      dataOrigin === 'research_needed' || (hasMissing && dataOrigin === 'laboratory_measured')
        ? 'research_needed'
        : dataOrigin;
    const aliases = aliasesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const servingG = Math.max(1, Number(servingGStr) || 100);
    const frTitle = nameFr.trim() || nameEn.trim();
    const arTitle = nameAr.trim() || nameEn.trim();
    const resolvedRegion = unattributedOrigin
      ? {
          en: 'Origin not attributed (multi-regional)',
          fr: 'Origine non attribuée (multirégional)',
          ar: 'الأصل الجهوي غير منسوب (متعدد المناطق)',
        }
      : {
          en: regionEn.trim() || 'Algeria (regional)',
          fr: regionEn.trim() || 'Algérie',
          ar: regionEn.trim() || 'الجزائر',
        };
    const approval: ApprovalStatus = approveImmediately ? 'approved' : 'pending_review';
    const slug = nameEn
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (kind === 'dish') {
      const id = `admin-dish-${slug}-${Date.now().toString(36)}`;
      const descText =
        descriptionEn.trim() ||
        'Traditional Algerian preparation documented via Encyclopedia Administration. Unavailable micronutrients are kept unstated.';
      const dish: AlgerianDish = {
        id,
        name: { en: nameEn.trim(), fr: frTitle, ar: arTitle },
        alternativeNames: aliases.length > 0 ? aliases : undefined,
        region: resolvedRegion,
        originNote: unattributedOrigin
          ? {
              en: 'No specific regional origin claimed without historical/ethnographic evidence.',
              fr: 'Aucune origine régionale attribuée sans source documentée.',
              ar: 'لا يُنسب إلى منطقة محددة دون دليل موثق.',
            }
          : undefined,
        regionalVariations:
          variationRegion.trim() && variationName.trim()
            ? [
                {
                  region: { en: variationRegion.trim(), fr: variationRegion.trim(), ar: variationRegion.trim() },
                  variationName: { en: variationName.trim(), fr: variationName.trim(), ar: variationName.trim() },
                  differences: {
                    en: variationDiff.trim() || 'Regional ingredient adjustment.',
                    fr: variationDiff.trim() || 'Variante régionale.',
                    ar: variationDiff.trim() || 'تنويع جهوي في المكونات.',
                  },
                },
              ]
            : undefined,
        category: dishCat,
        preparationState: foodState,
        servingSizeG: servingG,
        servingLabel: { en: `1 serving (${servingG} g)`, fr: `1 portion (${servingG} g)`, ar: `حصة (${servingG} غ)` },
        description: { en: descText, fr: descText, ar: descText },
        keyIngredients: { en: sourceRef.trim(), fr: sourceRef.trim(), ar: sourceRef.trim() },
        cookingMethod: {
          en: foodState === 'cooked' ? 'Traditional home cooking' : 'Raw / unheated assembly',
          fr: foodState === 'cooked' ? 'Cuisson traditionnelle' : 'Sans cuisson',
          ar: foodState === 'cooked' ? 'طهي تقليدي' : 'تحضير بدون طهي',
        },
        per100g,
        glycemicContext: {
          en: 'Interpret glycemic impact based on portion size, preparation fat, and accompanying foods.',
          fr: 'Interpréter selon la portion, les graisses ajoutées et les accompagnements.',
          ar: 'يُقيّم الأثر السكري حسب حجم الحصة وطريقة التحضير والمرافقات.',
        },
        conditionNotes: [
          {
            condition: 'diabetes',
            focusLevel: 'moderate_attention',
            note: {
              en: 'Consider total carbohydrate load per serving alongside fiber and protein.',
              fr: 'Évaluer les glucides par portion selon le repas global.',
              ar: 'مراقبة كمية الكربوهيدرات في الحصة ضمن النمط اليومي.',
            },
            preparationTip: {
              en: 'Pair with non-starchy vegetables and measure grain/sugar servings.',
              fr: 'Associer à des légumes et mesurer la portion.',
              ar: 'يُقدّم مع الخضار وبحصة مضبوطة.',
            },
          },
          {
            condition: 'hypertension',
            focusLevel: 'moderate_attention',
            note: {
              en: 'Household salting and preserved ingredients dictate final sodium load.',
              fr: 'Le sodium dépend du salage domestique.',
              ar: 'يعتمد الصوديوم على كمية الملح المضافة.',
            },
            preparationTip: {
              en: 'Season with herbs and spices instead of excess salt.',
              fr: 'Privilégier herbes et épices.',
              ar: 'استخدام الأعشاب والتوابل بدل الإفراط في الملح.',
            },
          },
          {
            condition: 'cardiovascular',
            focusLevel: 'awareness',
            note: {
              en: 'Lipid profile depends on choice between olive oil and butter/smen or frying.',
              fr: 'Dépend du choix entre huile d’olive, smen ou friture.',
              ar: 'يعتمد على نوع الدهون المستخدمة.',
            },
            preparationTip: {
              en: 'Favor olive oil and baking/steaming over deep-frying.',
              fr: 'Favoriser huile d’olive et vapeur/four.',
              ar: 'تفضيل زيت الزيتون والتفوير أو الفرن.',
            },
          },
          {
            condition: 'obesity',
            focusLevel: 'moderate_attention',
            note: {
              en: 'Serving size and finishing fats determine energy density.',
              fr: 'La portion et les graisses d’ajout fixent la densité calorique.',
              ar: 'حجم الحصة والدهون المضافة تحدد السعرات.',
            },
            preparationTip: {
              en: 'Plate individual measured servings.',
              fr: 'Servir en portion individuelle mesurée.',
              ar: 'تقديم حصص فردية مقاسة.',
            },
          },
          {
            condition: 'ckd',
            focusLevel: 'moderate_attention',
            note: {
              en: 'Consult individual renal targets; blank minerals are marked Unavailable.',
              fr: 'Adapter selon bilan rénal ; les minéraux absents restent non disponibles.',
              ar: 'يُضبط حسب التحاليل الكلوية؛ القيم الناقصة تبقى غير متوفرة.',
            },
            preparationTip: {
              en: 'Confirm potassium/phosphorus limits with a renal dietitian.',
              fr: 'Valider avec votre néphrologue/diététicien.',
              ar: 'استشارة مختص التغذية الكلوية.',
            },
          },
        ],
        dataSource: sourceRef.trim(),
        dataOrigin: resolvedOrigin,
        approvalStatus: approval,
        requiresResearch: hasMissing || resolvedOrigin === 'research_needed',
        isBaseline: false,
      };
      onAddCustomDish(dish);
    } else {
      const id = `admin-food-${slug}-${Date.now().toString(36)}`;
      const food: FoodItem = {
        id,
        name: { en: nameEn.trim(), fr: frTitle, ar: arTitle },
        alternativeNames: aliases.length > 0 ? aliases : undefined,
        region: resolvedRegion,
        originNote: unattributedOrigin
          ? {
              en: 'Origin not attributed without documented source.',
              fr: 'Origine non attribuée.',
              ar: 'الأصل غير منسوب دون مصدر موثق.',
            }
          : undefined,
        category: foodCat,
        state: foodState,
        stateDetail: {
          en: foodState === 'raw' ? 'Raw / uncooked' : 'Cooked / prepared',
          fr: foodState === 'raw' ? 'Cru' : 'Cuit',
          ar: foodState === 'raw' ? 'نيء' : 'مطبوخ',
        },
        defaultServingG: servingG,
        servingLabel: { en: `${servingG} g serving`, fr: `Portion ${servingG} g`, ar: `حصة ${servingG} غ` },
        sourceRef: sourceRef.trim(),
        dataOrigin: resolvedOrigin,
        approvalStatus: approval,
        requiresResearch: hasMissing || resolvedOrigin === 'research_needed',
        isBaseline: false,
        per100g,
        moistureYieldNote: {
          en:
            descriptionEn.trim() ||
            'Submitted via Encyclopedia Administration. Unavailable values are explicitly displayed as Unavailable.',
          fr:
            descriptionEn.trim() ||
            'Ajouté via l’administration. Les valeurs absentes restent non disponibles.',
          ar:
            descriptionEn.trim() ||
            'أضيف عبر لوحة الإدارة؛ القيم غير المتوفرة تبقى غير متوفرة.',
        },
      };
      onAddCustomFood(food);
    }

    resetForm();
    setFormMsg({
      tone: 'ok',
      text: approveImmediately
        ? tr(
            'Record added and approved across Encyclopedia, Recipe Creator, Comparison, and Portion Calculator.',
            'Enregistrement ajouté et approuvé dans toute la plateforme.',
            'تمت إضافة السجل واعتماده في الموسوعة ومنشئ الوصفات والمقارنة والحاسبات.'
          )
        : tr(
            'Record submitted to Administrator Approval Queue below.',
            'Enregistrement envoyé dans la file d’approbation administrateur ci-dessous.',
            'تم إرسال السجل إلى قائمة مراجعة واعتماد المشرف أدناه.'
          ),
    });
  };

  const downloadFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = () => {
    if (!csvInput.trim()) return;
    const result = parseEncyclopediaCsv(csvInput, allDishes, allFoods);
    if (result.foodsToAdd.length > 0) {
      onBatchImportFoods(result.foodsToAdd);
    }
    const parts: string[] = [];
    parts.push(
      tr(
        `Imported ${result.foodsToAdd.length} record(s) into Pending Approval Queue.`,
        `${result.foodsToAdd.length} enregistrement(s) importé(s) en attente d’approbation.`,
        `تم استيراد ${result.foodsToAdd.length} سجل إلى قائمة المراجعة.`
      )
    );
    if (result.skippedDuplicates.length > 0) {
      parts.push(
        tr(
          `Skipped ${result.skippedDuplicates.length} duplicate(s): ${result.skippedDuplicates.map((d) => d.name).join(', ')}.`,
          `${result.skippedDuplicates.length} doublon(s) ignoré(s).`,
          `تم تجاهل ${result.skippedDuplicates.length} تكرارات.`
        )
      );
    }
    if (result.errors.length > 0) {
      parts.push(`Warnings: ${result.errors.join(' ')}`);
    }
    setCsvFeedback(parts.join(' '));
    setCsvInput('');
  };

  const queueItems = useMemo(() => {
    const combined = [
      ...allDishes.map((d) => ({
        key: `dish:${d.id}`,
        kind: 'dish' as const,
        id: d.id,
        name: pickText(d.name, lang),
        sub: `${pickText(d.region, lang)} · ${d.dataSource}`,
        origin: d.dataOrigin ?? 'ingredient_calculated',
        status: d.approvalStatus ?? 'approved',
        requiresResearch: Boolean(d.requiresResearch),
        isBaseline: Boolean(d.isBaseline),
        isCustom: d.id.startsWith('admin-dish-'),
      })),
      ...allFoods.map((f) => ({
        key: `food:${f.id}`,
        kind: 'food' as const,
        id: f.id,
        name: pickText(f.name, lang),
        sub: `${f.state} · ${f.sourceRef}`,
        origin: f.dataOrigin ?? 'laboratory_measured',
        status: f.approvalStatus ?? 'approved',
        requiresResearch: Boolean(f.requiresResearch),
        isBaseline: Boolean(f.isBaseline),
        isCustom: f.id.startsWith('admin-food-') || f.id.startsWith('csv-'),
      })),
    ];

    if (queueFilter === 'pending') {
      return combined.filter((i) => i.status === 'pending_review');
    }
    if (queueFilter === 'research') {
      return combined.filter((i) => i.requiresResearch || i.origin === 'research_needed');
    }
    return combined.filter((i) => !i.isBaseline);
  }, [allDishes, allFoods, lang, queueFilter]);

  return (
    <div className="space-y-8">
      {/* Live Encyclopedia Inventory Summary */}
      <section className="mz-card p-6 space-y-4">
        <div className="flex flex-col gap-2 border-b border-[var(--mz-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--mz-ink-strong)]">
              {tr('Encyclopedia Inventory & Curation Status', 'Inventaire & Statut de Curation', 'إحصائيات الموسوعة ونظام التوثيق')}
            </h2>
            <p className="mt-1 text-xs text-[var(--mz-muted)]">
              {tr(
                'Ongoing scientific food catalog — non-exhaustive and never claims to include every local recipe or variant.',
                'Catalogue scientifique évolutif et non exhaustif — ne prétend pas recenser toutes les variantes locales.',
                'موسوعة علمية متجددة وغير شاملة لكل الأطباق والوصفات المحلية في الجزائر.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadFile(exportEncyclopediaCsv(allDishes, allFoods), 'mizan-algerian-encyclopedia.csv')}
              className="rounded-md bg-[var(--mz-btn-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
            >
              {tr('Export Full Encyclopedia CSV', 'Exporter CSV Complet', 'تصدير الموسوعة CSV')}
            </button>
            <button
              type="button"
              onClick={() => downloadFile(getBlankEncyclopediaCsvTemplate(), 'mizan-encyclopedia-template.csv')}
              className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-hover)]"
            >
              {tr('CSV Template', 'Modèle CSV', 'نموذج CSV')}
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5">
            <dt className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Baseline Preserved', 'Socle Préservé', 'السجلات الأصلية المحفوظة')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
              {stats.existingPreservedCount}
            </dd>
            <dd className="text-[11px] text-[var(--mz-subtle)]">
              {stats.existingDishesPreserved} dishes + {stats.existingFoodsPreserved} foods
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5">
            <dt className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('New Records Added', 'Nouveaux Ajouts', 'السجلات المضافة')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-primary)]">
              {stats.newRecordsAdded}
            </dd>
            <dd className="text-[11px] text-[var(--mz-subtle)]">Total: {stats.totalCatalogCount}</dd>
          </div>
          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5">
            <dt className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Verified Lab Data', 'Données Labo Vérifiées', 'بيانات مخبرية موثقة')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-primary)]">
              {stats.verifiedLabCount}
            </dd>
            <dd className="text-[11px] text-[var(--mz-subtle)]">USDA FDC / CIQUAL</dd>
          </div>
          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5">
            <dt className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Calculated / Estimated', 'Calculés / Estimés', 'محسوبة / تقديرية')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-info-text)]">
              {stats.calculatedOrEstimatedCount}
            </dd>
            <dd className="text-[11px] text-[var(--mz-subtle)]">Composite & yield models</dd>
          </div>
          <div className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5">
            <dt className="text-[11px] font-semibold text-[var(--mz-muted)]">
              {tr('Research Needed', 'Recherche Requise', 'تحتاج بحثاً علمياً')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--mz-mod-text)]">
              {stats.researchNeededCount}
            </dd>
            <dd className="text-[11px] text-[var(--mz-subtle)]">Pending queue: {stats.pendingReviewCount}</dd>
          </div>
        </dl>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Continuous Submission Form with Live Duplicate Detection */}
        <section className="mz-card p-6 space-y-5 lg:col-span-7">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--mz-ink-strong)]">
              {tr('Add New Algerian Food or Dish Record', 'Ajouter un Aliment ou Plat Algérien', 'إضافة سجل غذائي أو طبق جزائري جديد')}
            </h3>
            <p className="mt-1 text-xs text-[var(--mz-muted)]">
              {tr(
                'Leave any unverified nutrient field blank — blanks stay strictly Unavailable (never zero).',
                'Laissez vide tout nutriment non vérifié — les champs vides restent « Non disponible » (jamais 0).',
                'اترك أي عنصر غير موثق فارغاً ليظهر كـ«غير متوفر» وليس صفراً.'
              )}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="admin-kind" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Entry Type', 'Type', 'النوع')}
                </label>
                <select
                  id="admin-kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as 'dish' | 'food')}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                >
                  <option value="dish">{tr('Traditional Dish / Bread / Sweet', 'Plat / Pain / Dessert', 'طبق / خبز / حلوى')}</option>
                  <option value="food">{tr('Food Composition Item', 'Aliment / Ingrédient', 'مادة غذائية / مكوّن')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="admin-category" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Category', 'Catégorie', 'التصنيف')}
                </label>
                {kind === 'dish' ? (
                  <select
                    id="admin-category"
                    value={dishCat}
                    onChange={(e) => setDishCat(e.target.value as DishCategory)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  >
                    {DISH_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c[lang]}</option>
                    ))}
                  </select>
                ) : (
                  <select
                    id="admin-category"
                    value={foodCat}
                    onChange={(e) => setFoodCat(e.target.value as FoodCategory)}
                    className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                  >
                    {FOOD_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c[lang]}</option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label htmlFor="admin-state" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Preparation State', 'État', 'الحالة')}
                </label>
                <select
                  id="admin-state"
                  value={foodState}
                  onChange={(e) => setFoodState(e.target.value as FoodState)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                >
                  <option value="cooked">{tr('Cooked / Prepared', 'Cuit / Préparé', 'مطبوخ / محضر')}</option>
                  <option value="raw">{tr('Raw / Uncooked', 'Cru / Brut', 'نيء / غير مطبوخ')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="admin-name-en" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Name (English)*', 'Nom (Anglais)*', 'الاسم بالإنجليزية*')}
                </label>
                <input
                  id="admin-name-en"
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="e.g. Chorba Vermicelli"
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="admin-name-fr" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Name (French)', 'Nom (Français)', 'الاسم بالفرنسية')}
                </label>
                <input
                  id="admin-name-fr"
                  type="text"
                  value={nameFr}
                  onChange={(e) => setNameFr(e.target.value)}
                  placeholder="ex. Chorba Vermicelle"
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="admin-name-ar" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Name (Arabic)', 'Nom (Arabe)', 'الاسم بالعربية')}
                </label>
                <input
                  id="admin-name-ar"
                  type="text"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  placeholder="مثال: شربة فرميسال"
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Live Duplicate Detector Banner */}
            {duplicateCheck.status !== 'unique' && (
              <div
                role="alert"
                className={`rounded-lg border p-3 text-xs ${
                  duplicateCheck.status === 'exact_duplicate'
                    ? 'border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] text-[var(--mz-high-text)]'
                    : 'border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] text-[var(--mz-mod-text)]'
                }`}
              >
                <p className="font-semibold">
                  {duplicateCheck.status === 'exact_duplicate'
                    ? tr(
                        'Exact Duplicate Detected — Submission blocked:',
                        'Doublon exact détecté — soumission bloquée :',
                        'تم اكتشاف تكرار تام — الإرسال محظور:'
                      )
                    : tr(
                        'Possible Spelling / Transliteration Alias Match:',
                        'Variante orthographique ou synonyme proche détecté :',
                        'احتمال تطابق في التسمية أو الهجاء:'
                      )}
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {duplicateCheck.matches.slice(0, 3).map((m) => (
                    <li key={`${m.kind}:${m.id}`}>
                      [{m.kind}] {lang === 'ar' ? m.nameAr : lang === 'fr' ? m.nameFr : m.nameEn}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="admin-aliases" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Alternative Spellings / Aliases (comma-separated)', 'Noms alternatifs / Orthographes', 'الأسماء والهجاءات البديلة')}
                </label>
                <input
                  id="admin-aliases"
                  type="text"
                  value={aliasesRaw}
                  onChange={(e) => setAliasesRaw(e.target.value)}
                  placeholder="e.g. Matlou3, Matlouh, Khobz tajine"
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="admin-serving" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Realistic Serving (g)', 'Portion réaliste (g)', 'الحصة الواقعية (غ)')}
                </label>
                <input
                  id="admin-serving"
                  type="number"
                  min="1"
                  value={servingGStr}
                  onChange={(e) => setServingGStr(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="admin-region" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Documented Region', 'Région documentée', 'المنطقة الموثقة')}
                </label>
                <input
                  id="admin-region"
                  type="text"
                  disabled={unattributedOrigin}
                  value={unattributedOrigin ? 'Origin not attributed' : regionEn}
                  onChange={(e) => setRegionEn(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm disabled:opacity-60"
                />
                <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-[var(--mz-muted)]">
                  <input
                    type="checkbox"
                    checked={unattributedOrigin}
                    onChange={(e) => setUnattributedOrigin(e.target.checked)}
                  />
                  {tr(
                    'Do not assign regional origin without evidence',
                    'Ne pas attribuer d’origine sans source fiable',
                    'عدم نسبة الأصل الجهوي لعدم توفر الدليل'
                  )}
                </label>
              </div>

              <div>
                <label htmlFor="admin-origin" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Data Provenance*', 'Origine des données*', 'مصدر البيانات*')}
                </label>
                <select
                  id="admin-origin"
                  value={dataOrigin}
                  onChange={(e) => setDataOrigin(e.target.value as NutritionDataOrigin)}
                  className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
                >
                  <option value="laboratory_measured">{getDataOriginLabel('laboratory_measured', lang)}</option>
                  <option value="ingredient_calculated">{getDataOriginLabel('ingredient_calculated', lang)}</option>
                  <option value="estimated">{getDataOriginLabel('estimated', lang)}</option>
                  <option value="research_needed">{getDataOriginLabel('research_needed', lang)}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="admin-source" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Source Verification / Bibliographic Citation*', 'Référence de source vérifiée*', 'مرجع التحقق والمصدر*')}
              </label>
              <input
                id="admin-source"
                type="text"
                value={sourceRef}
                onChange={(e) => setSourceRef(e.target.value)}
                placeholder="e.g. USDA FDC #..., CIQUAL #..., or Ingredient calculation from weighed recipe"
                className="mt-1 w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
              />
            </div>

            {/* Nullable per-100g Nutrient Grid */}
            <fieldset className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-4 space-y-3">
              <legend className="px-1 text-xs font-semibold text-[var(--mz-ink-strong)]">
                {tr(
                  'Per 100 g Composition (leave blank if Unavailable — never enter 0 for missing data)',
                  'Composition pour 100 g (laisser vide si Non disponible)',
                  'التركيب لكل 100 غ (اتركه فارغاً إذا كان غير متوفر)'
                )}
              </legend>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
                {[
                  ['Energy (kcal)', nEnergy, setNEnergy],
                  ['Protein (g)', nProtein, setNProtein],
                  ['Carbs (g)', nCarbs, setNCarbs],
                  ['Fiber (g)', nFiber, setNFiber],
                  ['Sugars (g)', nSugar, setNSugar],
                  ['Total Fat (g)', nFat, setNFat],
                  ['Sat Fat (g)', nSatFat, setNSatFat],
                  ['Sodium (mg)', nSodium, setNSodium],
                  ['Potassium (mg)', nPotassium, setNPotassium],
                  ['Phosphorus (mg)', nPhosphorus, setNPhosphorus],
                  ['Calcium (mg)', nCalcium, setNCalcium],
                  ['Iron (mg)', nIron, setNIron],
                  ['Vitamin C (mg)', nVitC, setNVitC],
                ].map(([label, val, setter]) => (
                  <div key={label as string}>
                    <label className="block text-[11px] font-medium text-[var(--mz-muted)]">{label as string}</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={val as string}
                      onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                      placeholder="Unavailable"
                      className="mt-0.5 w-full rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2 py-1 font-mono text-xs tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </fieldset>

            {kind === 'dish' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={variationRegion}
                  onChange={(e) => setVariationRegion(e.target.value)}
                  placeholder={tr('Optional Variation Region', 'Région variante (opt.)', 'منطقة التنويع (اختياري)')}
                  className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={variationName}
                  onChange={(e) => setVariationName(e.target.value)}
                  placeholder={tr('Variation Name', 'Nom variante', 'اسم التنويع')}
                  className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={variationDiff}
                  onChange={(e) => setVariationDiff(e.target.value)}
                  placeholder={tr('Ingredient difference', 'Différence d’ingrédients', 'الاختلاف في المكونات')}
                  className="rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-1.5 text-xs"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--mz-ink-strong)]">
                <input
                  type="checkbox"
                  checked={approveImmediately}
                  onChange={(e) => setApproveImmediately(e.target.checked)}
                />
                {tr(
                  'Approve & publish immediately (uncheck to send to Approval Queue)',
                  'Approuver et publier immédiatement',
                  'اعتماد ونشر مباشر (أو إرسال للمراجعة)'
                )}
              </label>

              <button
                type="submit"
                disabled={duplicateCheck.status === 'exact_duplicate'}
                className="rounded-md bg-[var(--mz-btn-primary)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:opacity-50"
              >
                {tr('Save Record', 'Enregistrer', 'حفظ السجل')}
              </button>
            </div>

            {formMsg && (
              <div
                role="status"
                className={`rounded-md border p-3 text-xs font-medium ${
                  formMsg.tone === 'error'
                    ? 'border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] text-[var(--mz-high-text)]'
                    : 'border-[var(--mz-good-border)] bg-[var(--mz-good-bg)] text-[var(--mz-primary)]'
                }`}
              >
                {formMsg.text}
              </div>
            )}
          </form>
        </section>

        {/* Right: CSV Batch Import + Approval & Research Queue */}
        <div className="space-y-6 lg:col-span-5">
          {/* CSV Import */}
          <section className="mz-card p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
              {tr('CSV Batch Import', 'Import CSV en Lot', 'استيراد جماعي بصيغة CSV')}
            </h3>
            <p className="text-xs text-[var(--mz-muted)]">
              {tr(
                'Paste CSV rows or upload a file matching the template. Exact duplicates are skipped; "UNAVAILABLE" or blank cells import cleanly as null.',
                'Collez ou importez un CSV conforme au modèle. Les doublons exacts sont ignorés ; « UNAVAILABLE » reste nul.',
                'الصق أو ارفع ملف CSV؛ يتم تجاهل التكرارات التامة وحفظ القيم الفارغة كغير متوفرة.'
              )}
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              aria-label="Upload CSV file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setCsvInput(String(reader.result ?? ''));
                reader.readAsText(file);
              }}
              className="block w-full text-xs text-[var(--mz-muted)]"
            />
            <textarea
              rows={5}
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              placeholder={tr('Paste CSV content here...', 'Collez le CSV ici...', 'الصق محتوى CSV هنا...')}
              className="w-full rounded-md border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-2.5 font-mono text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setCsvInput(getBlankEncyclopediaCsvTemplate())}
                className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-muted)] hover:bg-[var(--mz-surface-hover)]"
              >
                {tr('Load Sample Row', 'Charger Exemple', 'تحميل مثال')}
              </button>
              <button
                type="button"
                onClick={handleImportCsv}
                className="rounded-md bg-[var(--mz-btn-dark)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--mz-btn-dark-hover)]"
              >
                {tr('Run Duplicate Check & Import', 'Vérifier Doublons & Importer', 'فحص التكرار والاستيراد')}
              </button>
            </div>
            {csvFeedback && (
              <p role="status" className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-2.5 text-xs text-[var(--mz-ink-strong)]">
                {csvFeedback}
              </p>
            )}
          </section>

          {/* Administrator Approval & Research Queue */}
          <section className="mz-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-[var(--mz-ink-strong)]">
                {tr('Administrator Approval & Research Queue', 'File d’Approbation & Recherche', 'قائمة الاعتماد والبحث العلمي')}
              </h3>
              <div className="inline-flex rounded border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-0.5 text-xs font-semibold">
                {(
                  [
                    ['pending', tr(`Pending (${stats.pendingReviewCount})`, `En attente (${stats.pendingReviewCount})`, `معلق (${stats.pendingReviewCount})`)],
                    ['research', tr(`Research (${stats.researchNeededCount})`, `Recherche (${stats.researchNeededCount})`, `بحث (${stats.researchNeededCount})`)],
                    ['custom', tr('All New', 'Tous Nouveaux', 'كل المضاف')],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setQueueFilter(id)}
                    className={`rounded px-2.5 py-1 ${queueFilter === id ? 'bg-[var(--mz-btn-primary)] text-white' : 'text-[var(--mz-muted)]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {queueItems.length === 0 ? (
              <p className="text-xs text-[var(--mz-subtle)]">
                {tr(
                  'No records currently in this queue view.',
                  'Aucun enregistrement dans cette vue.',
                  'لا توجد سجلات في هذه القائمة حالياً.'
                )}
              </p>
            ) : (
              <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                {queueItems.slice(0, 40).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3 text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--mz-ink-strong)]">{item.name}</p>
                        <p className="mt-0.5 text-[var(--mz-muted)]">{item.sub}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className={getDataOriginToneClass(item.origin)}>
                            {getDataOriginLabel(item.origin, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--mz-muted)]">
                            {item.status === 'approved'
                              ? tr('Approved', 'Approuvé', 'معتمد')
                              : item.status === 'pending_review'
                              ? tr('Pending Review', 'En attente', 'قيد المراجعة')
                              : tr('Rejected', 'Rejeté', 'مرفوض')}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {item.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => onSetApprovalStatus(item.key, 'approved')}
                          className="rounded bg-[var(--mz-btn-primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
                        >
                          {tr('Approve', 'Approuver', 'اعتماد')}
                        </button>
                      )}
                      {item.status === 'approved' && !item.isBaseline && (
                        <button
                          type="button"
                          onClick={() => onSetApprovalStatus(item.key, 'pending_review')}
                          className="rounded border border-[var(--mz-border)] bg-[var(--mz-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mz-muted)]"
                        >
                          {tr('Move to Review', 'Mettre en révision', 'إرجاع للمراجعة')}
                        </button>
                      )}
                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomRecord(item.kind, item.id)}
                          className="rounded border border-[var(--mz-high-border)] bg-[var(--mz-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mz-high-text)]"
                        >
                          {tr('Delete Custom', 'Supprimer', 'حذف')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
