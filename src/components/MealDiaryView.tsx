import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Cloud,
  Lock,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { pickText, UI_TEXT } from '../i18n/translations';
import type {
  ActiveTab,
  AlgerianDish,
  AuthUser,
  DailyDiaryEntry,
  DailyDiaryRecord,
  DailyDiaryTargets,
  FoodItem,
  Language,
  MealSlot,
  NullableNutrientProfile,
  NutrientKey,
} from '../types/nutrition';
import { fetchDailyDiary, saveDailyDiary } from '../utils/api';
import { formatApiError } from '../utils/errorMessages';
import {
  formatNutrientValue,
  getMineralTrust,
  getMineralTrustTag,
  matchesMultilingualSearch,
  scaleNullableNutrient,
  WHO_SODIUM_DAILY_LIMIT_MG,
} from '../utils/formatters';
import { getMeasuresForDish, getMeasuresForFood, MeasureOption } from '../utils/householdMeasures';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';

interface MealDiaryViewProps {
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  authToken: string | null;
  authUser: AuthUser | null;
  queuedEntries?: Omit<DailyDiaryEntry, 'id'>[];
  onClearQueuedEntries?: () => void;
  onNavigate: (tab: ActiveTab, sub?: { authMode?: 'login' | 'signup' }) => void;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const DEFAULT_TARGETS: DailyDiaryTargets = {
  calories: 2000,
  proteinG: 75,
  carbsG: 240,
  fatG: 65,
  sodiumMg: WHO_SODIUM_DAILY_LIMIT_MG,
};

const MEAL_SLOTS: { id: MealSlot; label: Record<Language, string> }[] = [
  { id: 'breakfast', label: { en: 'Breakfast', fr: 'Petit-déjeuner', ar: 'فطور الصباح' } },
  { id: 'lunch', label: { en: 'Lunch', fr: 'Déjeuner', ar: 'الغداء' } },
  { id: 'dinner', label: { en: 'Dinner', fr: 'Dîner', ar: 'العشاء' } },
  { id: 'snack', label: { en: 'Snack', fr: 'Collation', ar: 'وجبة خفيفة' } },
  { id: 'iftar', label: { en: 'Ramadan Iftar', fr: 'Iftar (Ramadan)', ar: 'إفطار رمضان' } },
  { id: 'suhoor', label: { en: 'Ramadan Suhoor', fr: 'Sahour (Ramadan)', ar: 'سحور رمضان' } },
];

const GUEST_STORAGE_PREFIX = 'mizanutra_guest_diary_v1:';

function loadGuestDiary(date: string): DailyDiaryRecord | null {
  try {
    const raw = window.localStorage.getItem(`${GUEST_STORAGE_PREFIX}${date}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyDiaryRecord;
    return parsed && Array.isArray(parsed.entries) ? parsed : null;
  } catch {
    return null;
  }
}

function saveGuestDiary(date: string, record: DailyDiaryRecord): void {
  try {
    window.localStorage.setItem(`${GUEST_STORAGE_PREFIX}${date}`, JSON.stringify(record));
  } catch {
    // ignore storage quota errors
  }
}

const TRACKED_KEYS: NutrientKey[] = [
  'energyKcal',
  'proteinG',
  'carbsG',
  'fiberG',
  'sugarG',
  'totalFatG',
  'sodiumMg',
  'potassiumMg',
  'phosphorusMg',
];

export function MealDiaryView({
  lang,
  dishes,
  foods,
  authToken,
  authUser,
  queuedEntries,
  onClearQueuedEntries,
  onNavigate,
  onNotify,
}: MealDiaryViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<DailyDiaryEntry[]>([]);
  const [targets, setTargets] = useState<DailyDiaryTargets>(DEFAULT_TARGETS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'saved_cloud' | 'saved_local' | 'error'>('idle');
  const [showTargetsEdit, setShowTargetsEdit] = useState(false);

  // Add-entry form state
  const [itemFilter, setItemFilter] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>('lunch');
  const [selectedRef, setSelectedRef] = useState<string>('dish:couscous-algerois');
  const [selectedMeasureId, setSelectedMeasureId] = useState<string>('standard_serving');
  const [multiplierStr, setMultiplierStr] = useState<string>('1');
  const [customGramsStr, setCustomGramsStr] = useState<string>('350');

  const dishMap = useMemo(() => Object.fromEntries(dishes.map((d) => [d.id, d])), [dishes]);
  const foodMap = useMemo(() => Object.fromEntries(foods.map((f) => [f.id, f])), [foods]);

  const catalogOptions = useMemo(() => {
    const dOpts = dishes
      .filter((d) =>
        matchesMultilingualSearch(itemFilter, [
          d.name.en,
          d.name.fr,
          d.name.ar,
          ...(d.alternativeNames ?? []),
        ])
      )
      .map((d) => ({
        ref: `dish:${d.id}`,
        kind: 'dish' as const,
        dish: d,
        food: null as FoodItem | null,
        label: pickText(d.name, lang),
        badge:
          d.dataOrigin === 'research_needed'
            ? UI_TEXT[lang].researchInProgress
            : tr('Dish', 'Plat', 'طبق'),
      }));
    const fOpts = foods
      .filter((f) =>
        matchesMultilingualSearch(itemFilter, [
          f.name.en,
          f.name.fr,
          f.name.ar,
          f.brand,
          ...(f.alternativeNames ?? []),
        ])
      )
      .map((f) => ({
        ref: `food:${f.id}`,
        kind: 'food' as const,
        dish: null as AlgerianDish | null,
        food: f,
        label: pickText(f.name, lang),
        badge:
          f.dataOrigin === 'research_needed'
            ? UI_TEXT[lang].researchInProgress
            : f.state === 'raw'
            ? tr('Raw', 'Cru', 'نيء')
            : tr('Cooked', 'Cuit', 'مطبوخ'),
      }));
    return [...dOpts, ...fOpts].slice(0, 80);
  }, [dishes, foods, itemFilter, lang]);

  const activeCatalogSelection = useMemo(() => {
    if (selectedRef.startsWith('dish:')) {
      const d = dishMap[selectedRef.slice(5)];
      if (d) {
        return {
          kind: 'dish' as const,
          id: d.id,
          name: d.name,
          measures: getMeasuresForDish(d),
        };
      }
    } else if (selectedRef.startsWith('food:')) {
      const f = foodMap[selectedRef.slice(5)];
      if (f) {
        return {
          kind: 'food' as const,
          id: f.id,
          name: f.name,
          measures: getMeasuresForFood(f),
        };
      }
    }
    const fallbackDish = dishes[0];
    if (fallbackDish) {
      return {
        kind: 'dish' as const,
        id: fallbackDish.id,
        name: fallbackDish.name,
        measures: getMeasuresForDish(fallbackDish),
      };
    }
    return null;
  }, [selectedRef, dishMap, foodMap, dishes]);

  const availableMeasures: MeasureOption[] = useMemo(() => {
    if (!activeCatalogSelection) return [];
    return [
      ...activeCatalogSelection.measures,
      {
        id: 'custom_grams',
        gramsPerUnit: 100,
        label: { en: 'Custom weight (g)', fr: 'Poids personnalisé (g)', ar: 'وزن مخصص (غ)' },
      },
    ];
  }, [activeCatalogSelection]);

  const resolvedGrams = useMemo(() => {
    if (selectedMeasureId === 'custom_grams') {
      const g = Number(customGramsStr);
      return Number.isFinite(g) && g >= 1 ? Math.round(g) : 100;
    }
    const found = availableMeasures.find((m) => m.id === selectedMeasureId) ?? availableMeasures[0];
    const mult = Number(multiplierStr);
    const factor = Number.isFinite(mult) && mult > 0 ? mult : 1;
    return Math.max(1, Math.round((found?.gramsPerUnit ?? 100) * factor));
  }, [selectedMeasureId, customGramsStr, availableMeasures, multiplierStr]);

  const persistDiary = useCallback(
    async (nextEntries: DailyDiaryEntry[], nextTargets: DailyDiaryTargets) => {
      const record: DailyDiaryRecord = {
        date,
        entries: nextEntries,
        targets: nextTargets,
        updatedAt: new Date().toISOString(),
      };
      if (authToken && authUser) {
        setSaving(true);
        try {
          const saved = await saveDailyDiary(authToken, {
            date,
            entries: nextEntries,
            targets: nextTargets,
          });
          setEntries(saved.diary.entries);
          if (saved.diary.targets) setTargets(saved.diary.targets);
          setSyncState('saved_cloud');
        } catch (err) {
          setSyncState('error');
          onNotify?.(
            'error',
            formatApiError(err, lang, {
              en: 'Unable to save diary.',
              fr: 'Impossible d’enregistrer le journal.',
              ar: 'تعذر حفظ المفكرة الغذائية.',
            })
          );
        } finally {
          setSaving(false);
        }
      } else {
        saveGuestDiary(date, record);
        setSyncState('saved_local');
      }
    },
    [authToken, authUser, date, onNotify]
  );

  // Load diary for selected date
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        let loadedEntries: DailyDiaryEntry[] = [];
        let loadedTargets: DailyDiaryTargets = DEFAULT_TARGETS;
        if (authToken && authUser) {
          const res = await fetchDailyDiary(authToken, date);
          if (!active) return;
          if (res.diary) {
            loadedEntries = res.diary.entries;
            loadedTargets = res.diary.targets ?? DEFAULT_TARGETS;
          }
          setSyncState('saved_cloud');
        } else {
          const local = loadGuestDiary(date);
          if (local) {
            loadedEntries = local.entries;
            loadedTargets = local.targets ?? DEFAULT_TARGETS;
            setSyncState('saved_local');
          } else {
            setSyncState('idle');
          }
        }

        if (queuedEntries && queuedEntries.length > 0) {
          const additions: DailyDiaryEntry[] = queuedEntries.map((item, idx) => ({
            ...item,
            id: `diary-${Date.now()}-${idx}`,
          }));
          loadedEntries = [...loadedEntries, ...additions];
          onClearQueuedEntries?.();
          setEntries(loadedEntries);
          setTargets(loadedTargets);
          await persistDiary(loadedEntries, loadedTargets);
        } else {
          setEntries(loadedEntries);
          setTargets(loadedTargets);
        }
      } catch (err) {
        if (active) {
          setSyncState('error');
          onNotify?.(
            'error',
            formatApiError(err, lang, {
              en: 'Unable to load diary.',
              fr: 'Impossible de charger le journal.',
              ar: 'تعذر تحميل المفكرة الغذائية.',
            })
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [date, authToken, authUser]);

  const handleAddEntry = async () => {
    if (!activeCatalogSelection) return;
    const chosenMeasure = availableMeasures.find((m) => m.id === selectedMeasureId);
    const mult = Number(multiplierStr) || 1;
    const unitDesc =
      selectedMeasureId === 'custom_grams'
        ? `${resolvedGrams} g`
        : `${mult} × ${chosenMeasure ? chosenMeasure.label[lang] : `${resolvedGrams} g`}`;

    const entry: DailyDiaryEntry = {
      id: `diary-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      mealSlot: selectedSlot,
      itemKind: activeCatalogSelection.kind,
      itemId: activeCatalogSelection.id,
      label: activeCatalogSelection.name,
      grams: resolvedGrams,
      unitLabel: unitDesc,
    };

    const next = [...entries, entry];
    setEntries(next);
    await persistDiary(next, targets);
    onNotify?.('success', `${pickText(activeCatalogSelection.name, lang)} (${resolvedGrams} g)`);
  };

  const handleRemoveEntry = async (entryId: string) => {
    const next = entries.filter((e) => e.id !== entryId);
    setEntries(next);
    await persistDiary(next, targets);
  };

  const dailySummary = useMemo(() => {
    const totals = {} as NullableNutrientProfile;
    const incompleteKeys: NutrientKey[] = [];
    const estimatedMineralKeys: ('potassiumMg' | 'phosphorusMg')[] = [];
    const excludedResearchNames: string[] = [];
    let includedCount = 0;

    for (const entry of entries) {
      const record = entry.itemKind === 'dish' ? dishMap[entry.itemId] : foodMap[entry.itemId];
      if (record?.dataOrigin === 'research_needed') {
        excludedResearchNames.push(pickText(entry.label, lang));
      } else {
        includedCount += 1;
        if (record) {
          const trust = getMineralTrust(record);
          if (
            (trust.potassiumMg === 'estimated' || trust.potassiumMg === 'calculated') &&
            !estimatedMineralKeys.includes('potassiumMg')
          ) {
            estimatedMineralKeys.push('potassiumMg');
          }
          if (
            (trust.phosphorusMg === 'estimated' || trust.phosphorusMg === 'calculated') &&
            !estimatedMineralKeys.includes('phosphorusMg')
          ) {
            estimatedMineralKeys.push('phosphorusMg');
          }
        }
      }
    }

    for (const k of TRACKED_KEYS) {
      let anyNull = false;
      let hasAnyNumber = false;
      let sum = 0;

      for (const entry of entries) {
        const record = entry.itemKind === 'dish' ? dishMap[entry.itemId] : foodMap[entry.itemId];
        if (record?.dataOrigin === 'research_needed') {
          continue;
        }
        const source = record?.per100g;
        if (!source) {
          anyNull = true;
          continue;
        }
        const scaled = scaleNullableNutrient(source[k], entry.grams, 'perServing', 2);
        if (scaled === null) {
          anyNull = true;
        } else {
          sum += scaled;
          hasAnyNumber = true;
        }
      }

      if (anyNull) incompleteKeys.push(k);
      totals[k] =
        entries.length === 0
          ? 0
          : includedCount === 0 || !hasAnyNumber
          ? null
          : Number(sum.toFixed(1));
    }

    return { totals, incompleteKeys, estimatedMineralKeys, excludedResearchNames };
  }, [entries, dishMap, foodMap, lang]);

  const progressCards = [
    {
      key: 'energyKcal' as NutrientKey,
      label: tr('Calories', 'Calories', 'السعرات الحرارية'),
      unit: 'kcal',
      dec: 0,
      target: targets.calories,
    },
    {
      key: 'proteinG' as NutrientKey,
      label: tr('Protein', 'Protéines', 'البروتين'),
      unit: 'g',
      dec: 1,
      target: targets.proteinG,
    },
    {
      key: 'carbsG' as NutrientKey,
      label: tr('Carbohydrates', 'Glucides', 'الكربوهيدرات'),
      unit: 'g',
      dec: 1,
      target: targets.carbsG,
    },
    {
      key: 'totalFatG' as NutrientKey,
      label: tr('Total Fat', 'Lipides', 'الدهون الكلية'),
      unit: 'g',
      dec: 1,
      target: targets.fatG,
    },
    {
      key: 'sodiumMg' as NutrientKey,
      label: tr('Sodium (WHO limit)', 'Sodium (limite OMS)', 'الصوديوم (حد WHO)'),
      unit: 'mg',
      dec: 0,
      target: targets.sodiumMg,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="no-print flex flex-col gap-4 border-b border-[var(--mz-border)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--mz-ink-strong)] sm:text-4xl">
            {tr(
              'Daily Meal Diary & Target Tracker',
              'Journal Alimentaire Quotidien & Objectifs',
              'مفكرة الوجبات اليومية وتتبع الأهداف التغذوية'
            )}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-[var(--mz-muted)]">
            {tr(
              'Log Algerian dishes and raw/cooked ingredients using documented household measures (bowl, ladle, spoon, kesra slice) or exact grams, and track daily intake against clinical targets.',
              'Enregistrez vos plats algériens et aliments crus/cuits avec les mesures ménagères locales ou au gramme près, et suivez vos objectifs quotidiens.',
              'سجّل الأطباق الجزائرية والمكونات بالمقاييس المنزلية المحلية (زلافة، مغرفة، ملعقة، قطعة كسرة) أو بالغرام وتابع أهدافك اليومية.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3 py-2 text-xs font-semibold">
            <Calendar className="h-3.5 w-3.5 text-[var(--mz-primary)]" aria-hidden="true" />
            <span className="sr-only">{tr('Diary date', 'Date', 'التاريخ')}</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent font-mono text-xs focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowTargetsEdit((v) => !v)}
            className="cursor-pointer rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
          >
            {tr('Adjust Targets', 'Objectifs', 'ضبط الأهداف')}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-dark)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr('Print Day', 'Imprimer', 'طباعة اليوم')}</span>
          </button>
        </div>
      </div>

      {/* Persistence Banner */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        {authUser ? (
          <div className="flex items-center gap-2.5 text-xs text-[var(--mz-good-text)]">
            <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {saving
                ? tr('Saving to account...', 'Enregistrement...', 'جاري الحفظ...')
                : tr(
                    `Synced to member account (${authUser.displayName}) — persistent across devices.`,
                    `Synchronisé avec votre compte (${authUser.displayName}).`,
                    `متزامن مع حسابك (${authUser.displayName}) ومحفوظ على الخادم.`
                  )}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 text-xs text-[var(--mz-muted)]">
            <Lock className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
            <span>
              {tr(
                'Browser-only storage: nothing you enter here is saved on the server in this read-only edition.',
                'Stockage local uniquement : rien de ce que vous saisissez n’est enregistré sur le serveur dans cette version en lecture seule.',
                'حفظ محلي في المتصفح فقط: لا يتم حفظ أي بيانات تدخلها هنا على الخادم في هذه النسخة المخصصة للقراءة فقط.'
              )}
            </span>
          </div>
        )}
        <div className="flex items-center gap-2 shrink-0">
          {syncState === 'saved_cloud' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--mz-good-text)]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {tr('Saved', 'Enregistré', 'محفوظ')}
            </span>
          )}
        </div>
      </div>

      {/* Editable Daily Targets Panel */}
      {showTargetsEdit && (
        <div className="no-print mz-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[var(--mz-ink-strong)]">
              {tr('Daily Nutrition Targets', 'Objectifs Nutritionnels Quotidiens', 'الأهداف الغذائية اليومية')}
            </h2>
            <button
              type="button"
              onClick={() => {
                setTargets(DEFAULT_TARGETS);
                void persistDiary(entries, DEFAULT_TARGETS);
              }}
              className="cursor-pointer text-xs font-semibold text-[var(--mz-primary)] hover:underline"
            >
              {tr('Reset Defaults', 'Réinitialiser', 'إعادة الضبط')}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {(
              [
                ['calories', tr('Calories (kcal)', 'Calories (kcal)', 'السعرات'), 500, 8000],
                ['proteinG', tr('Protein (g)', 'Protéines (g)', 'البروتين (غ)'), 10, 500],
                ['carbsG', tr('Carbs (g)', 'Glucides (g)', 'الكربوهيدرات (غ)'), 10, 1000],
                ['fatG', tr('Fat (g)', 'Lipides (g)', 'الدهون (غ)'), 10, 400],
                ['sodiumMg', tr('Sodium (mg)', 'Sodium (mg)', 'الصوديوم (مغ)'), 200, 6000],
              ] as const
            ).map(([field, label, min, max]) => (
              <div key={field}>
                <label className="block text-[11px] font-semibold text-[var(--mz-muted)]">{label}</label>
                <input
                  type="number"
                  min={min}
                  max={max}
                  value={targets[field]}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (Number.isFinite(num)) {
                      setTargets((prev) => ({ ...prev, [field]: num }));
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                void persistDiary(entries, targets);
                setShowTargetsEdit(false);
              }}
              className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-4 py-1.5 text-xs font-semibold text-white"
            >
              {tr('Save Targets', 'Enregistrer les objectifs', 'حفظ الأهداف')}
            </button>
          </div>
        </div>
      )}

      {/* Progress Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {progressCards.map((card) => {
          const val = dailySummary.totals[card.key];
          const pct = val !== null && card.target > 0 ? Math.min(100, Math.round((val / card.target) * 100)) : 0;
          const isOver = val !== null && val > card.target;
          const isPartial = dailySummary.incompleteKeys.includes(card.key);
          return (
            <div key={card.key} className="mz-card p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--mz-muted)]">{card.label}</span>
                {val !== null && (
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      card.key === 'sodiumMg' && isOver ? 'text-[var(--mz-high-text)]' : 'text-[var(--mz-primary)]'
                    }`}
                  >
                    {pct}%
                  </span>
                )}
              </div>
              <div className="font-mono text-xl font-bold tabular-nums text-[var(--mz-ink-strong)]">
                {formatNutrientValue(val, card.dec, lang, card.unit)}{' '}
                <span className="text-xs font-normal text-[var(--mz-subtle)]">
                  / {card.target} {card.unit}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--mz-surface-subtle)]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${pct}%`,
                    backgroundColor:
                      card.key === 'sodiumMg' && isOver ? 'var(--mz-high-text)' : 'var(--mz-primary)',
                  }}
                />
              </div>
              {isPartial && entries.length > 0 && (
                <p className="text-[11px] text-[var(--mz-mod-text)]">
                  {tr('Partial sum (some items Unavailable)', 'Somme partielle (valeurs manquantes)', 'مجموع جزئي (بعض القيم غير متوفرة)')}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {/* Main Split: Add Entry Form + Logged Meals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Add Entry */}
        <section className="no-print mz-card p-5 space-y-4 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
            {tr('Log Dish or Food', 'Ajouter un Plat ou Aliment', 'إضافة طبق أو غذاء للمفكرة')}
          </h2>

          <div>
            <label htmlFor="diary-search" className="block text-xs font-semibold text-[var(--mz-muted)]">
              {tr('Filter Catalog (EN/FR/AR or Darija)', 'Filtrer le catalogue', 'تصفية الموسوعة (بالعربية أو الفرنسية أو الإنجليزية)')}
            </label>
            <input
              id="diary-search"
              type="search"
              value={itemFilter}
              onChange={(e) => setItemFilter(e.target.value)}
              placeholder={tr('e.g. Chorba, Kesra, دقلة نور, Rešta...', 'Ex. Chorba, Kesra, Dattes...', 'مثال: شربة، كسرة، تمر...')}
              className="mt-1.5 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="diary-slot" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Meal Slot', 'Moment du repas', 'الوجبة')}
              </label>
              <select
                id="diary-slot"
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value as MealSlot)}
                className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs font-medium"
              >
                {MEAL_SLOTS.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.label[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="diary-item" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Dish or Food', 'Plat ou Aliment', 'الطبق أو الغذاء')}
              </label>
              <select
                id="diary-item"
                value={selectedRef}
                onChange={(e) => {
                  setSelectedRef(e.target.value);
                  setSelectedMeasureId('standard_serving');
                  setMultiplierStr('1');
                }}
                className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs font-medium"
              >
                {catalogOptions.map((opt) => (
                  <option key={opt.ref} value={opt.ref}>
                    [{opt.badge}] {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="diary-measure" className="block text-xs font-semibold text-[var(--mz-muted)]">
                {tr('Household Measure / Portion', 'Mesure Ménagère / Portion', 'المقياس المنزلي / الحصة')}
              </label>
              <select
                id="diary-measure"
                value={selectedMeasureId}
                onChange={(e) => setSelectedMeasureId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 text-xs font-medium"
              >
                {availableMeasures.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label[lang]}
                  </option>
                ))}
              </select>
            </div>

            {selectedMeasureId === 'custom_grams' ? (
              <div>
                <label htmlFor="diary-grams" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Grams (g)', 'Grammes (g)', 'الوزن (غ)')}
                </label>
                <input
                  id="diary-grams"
                  type="number"
                  min={1}
                  max={3000}
                  value={customGramsStr}
                  onChange={(e) => setCustomGramsStr(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-xs tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="diary-mult" className="block text-xs font-semibold text-[var(--mz-muted)]">
                  {tr('Qty', 'Quantité', 'العدد')}
                </label>
                <input
                  id="diary-mult"
                  type="number"
                  step="0.5"
                  min="0.25"
                  max="20"
                  value={multiplierStr}
                  onChange={(e) => setMultiplierStr(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-xs tabular-nums"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="font-mono text-xs text-[var(--mz-muted)]">
              {tr('Calculated weight:', 'Poids calculé :', 'الوزن المحسوب:')} <strong>{resolvedGrams} g</strong>
            </span>
            <button
              type="button"
              onClick={() => void handleAddEntry()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tr('Add to Diary', 'Ajouter', 'إضافة للمفكرة')}</span>
            </button>
          </div>
        </section>

        {/* Right: Entries List Grouped by Meal Slot */}
        <section className="mz-card p-5 space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--mz-border)] pb-3">
            <h2 className="font-display text-lg font-bold text-[var(--mz-ink-strong)]">
              {tr(`Entries for ${date}`, `Repas du ${date}`, `وجبات يوم ${date}`)}
            </h2>
            <span className="font-mono text-xs text-[var(--mz-subtle)]">
              {entries.length} {tr('items', 'éléments', 'عناصر')}
            </span>
          </div>

          {dailySummary.excludedResearchNames.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
            >
              <p>{UI_TEXT[lang].researchExcludedWarning}</p>
              <p className="mt-0.5 font-normal">{dailySummary.excludedResearchNames.join(' · ')}</p>
            </div>
          )}

          {loading ? (
            <p className="py-6 text-center text-xs text-[var(--mz-muted)]">
              {tr('Loading diary...', 'Chargement...', 'جاري تحميل المفكرة...')}
            </p>
          ) : entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--mz-border)] p-8 text-center text-sm text-[var(--mz-muted)]">
              {tr(
                'No meals logged for this date yet. Add a dish or food on the left, or log a Ramadan Iftar/Suhoor preset.',
                'Aucun repas enregistré pour cette date. Ajoutez un plat ou un aliment ci-contre.',
                'لم يتم تسجيل أي وجبة لهذا اليوم بعد. أضف طبقاً أو غذاءً من النموذج.'
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {MEAL_SLOTS.map((slot) => {
                const slotEntries = entries.filter((e) => e.mealSlot === slot.id);
                if (slotEntries.length === 0) return null;
                return (
                  <div key={slot.id} className="space-y-2">
                    <h3 className="text-xs font-bold tracking-wide text-[var(--mz-primary)]">
                      {slot.label[lang]}
                    </h3>
                    <div className="space-y-2">
                      {slotEntries.map((entry) => {
                        const rec =
                          entry.itemKind === 'dish' ? dishMap[entry.itemId] : foodMap[entry.itemId];
                        const isResearch = rec?.dataOrigin === 'research_needed';
                        const profile = isResearch ? undefined : rec?.per100g;
                        const kcal = profile
                          ? scaleNullableNutrient(profile.energyKcal, entry.grams, 'perServing', 0)
                          : null;
                        const pro = profile
                          ? scaleNullableNutrient(profile.proteinG, entry.grams, 'perServing', 1)
                          : null;
                        const carb = profile
                          ? scaleNullableNutrient(profile.carbsG, entry.grams, 'perServing', 1)
                          : null;
                        const na = profile
                          ? scaleNullableNutrient(profile.sodiumMg, entry.grams, 'perServing', 0)
                          : null;
                        return (
                          <div
                            key={entry.id}
                            className="flex flex-col gap-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[var(--mz-ink-strong)]">
                                {pickText(entry.label, lang)}
                              </p>
                              <p className="text-xs text-[var(--mz-muted)]">
                                {entry.unitLabel ? `${entry.unitLabel} · ` : ''}
                                {entry.grams} g
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <div className="flex flex-wrap gap-2.5 font-mono text-xs tabular-nums">
                                <span className="font-bold text-[var(--mz-primary)]">
                                  {formatNutrientValue(kcal, 0, lang, 'kcal')}
                                </span>
                                <span>P {formatNutrientValue(pro, 1, lang, 'g')}</span>
                                <span>C {formatNutrientValue(carb, 1, lang, 'g')}</span>
                                <span>Na {formatNutrientValue(na, 0, lang, 'mg')}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleRemoveEntry(entry.id)}
                                aria-label={tr(`Remove ${entry.label.en}`, `Supprimer ${entry.label.fr}`, `حذف ${entry.label.ar}`)}
                                className="no-print cursor-pointer rounded-lg p-1.5 text-[var(--mz-high-text)] hover:bg-[var(--mz-high-bg)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Extra Mineral Totals */}
              <div className="space-y-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] p-3.5">
                <div className="grid grid-cols-3 gap-3 font-mono text-xs tabular-nums">
                  <div>
                    <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">
                      {tr('Dietary Fiber', 'Fibres', 'الألياف')}
                    </span>
                    <strong>{formatNutrientValue(dailySummary.totals.fiberG, 1, lang, 'g')}</strong>
                  </div>
                  <div>
                    <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">
                      {tr('Potassium (K)', 'Potassium (K)', 'البوتاسيوم (K)')}
                    </span>
                    <strong>{formatNutrientValue(dailySummary.totals.potassiumMg, 0, lang, 'mg')}</strong>
                    {dailySummary.estimatedMineralKeys.includes('potassiumMg') && (
                      <span className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2">
                        {getMineralTrustTag('estimated', lang)}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block font-sans text-[11px] text-[var(--mz-subtle)]">
                      {tr('Phosphorus (P)', 'Phosphore (P)', 'الفوسفور (P)')}
                    </span>
                    <strong>{formatNutrientValue(dailySummary.totals.phosphorusMg, 0, lang, 'mg')}</strong>
                    {dailySummary.estimatedMineralKeys.includes('phosphorusMg') && (
                      <span className="ms-1 font-sans text-[10px] font-semibold text-[var(--mz-mod-text)] underline decoration-dotted underline-offset-2">
                        {getMineralTrustTag('estimated', lang)}
                      </span>
                    )}
                  </div>
                </div>
                {dailySummary.estimatedMineralKeys.length > 0 && (
                  <p role="status" className="text-[11px] text-[var(--mz-mod-text)]">
                    {tr(
                      'Note: Potassium/phosphorus totals include estimated or calculated values from logged entries — verify carefully if following a renal plan.',
                      'Note : les totaux de potassium/phosphore incluent des valeurs estimées ou calculées — vérifiez avec un professionnel en cas de suivi rénal.',
                      'تنبيه: يشمل مجموع البوتاسيوم/الفوسفور قيماً تقديرية أو محسوبة — يرجى التحقق عند اتباع حمية كلوية.'
                    )}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <MedicalDisclaimerBanner lang={lang} compact />
    </div>
  );
}
