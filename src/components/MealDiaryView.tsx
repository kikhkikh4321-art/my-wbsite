import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { pickText, UI_TEXT } from '../i18n/translations';
import { supabase } from '../lib/supabase';
import type {
  AlgerianDish,
  DailyDiaryEntry,
  DailyDiaryRecord,
  DailyDiaryTargets,
  FoodItem,
  Language,
  MealSlot,
  NullableNutrientProfile,
  NutrientKey,
} from '../types/nutrition';
import {
  formatNutrientValue,
  getMineralTrust,
  getMineralTrustTag,
  matchesMultilingualSearch,
  scaleNullableNutrient,
  WHO_SODIUM_DAILY_LIMIT_MG,
} from '../utils/formatters';
import {
  areDiaryPayloadsEqual,
  type DiaryConflict,
  type DiarySyncStatus,
  fetchAllRemoteDiaryRows,
  fetchRemoteDiaryRowForDate,
  hasPromptedDiaryImport,
  listAllLocalDiaryRecords,
  loadLocalDiaryRecord,
  markDiaryImportPrompted,
  planDiaryImport,
  saveLocalDiaryRecord,
  upsertRemoteDiaryRow,
} from '../utils/diarySync';
import {
  ciqualRecordToFoodItem,
  loadCiqualCategoryChunk,
  loadCiqualSearchIndex,
} from '../utils/ciqualHelpers';
import {
  getCustomGramsErrorMessage,
  getDefaultCustomGrams,
  getMeasuresForDish,
  getMeasuresForFood,
  MAX_CUSTOM_GRAMS,
  MeasureOption,
  validateCustomGramsInput,
} from '../utils/householdMeasures';
import { MedicalDisclaimerBanner } from './MedicalDisclaimerBanner';
import { EnergyRing, HydrationTrackerCard, MacroProgressBar } from './ui/DesignPrimitives';

interface MealDiaryViewProps {
  lang: Language;
  dishes: AlgerianDish[];
  foods: FoodItem[];
  queuedEntries?: Omit<DailyDiaryEntry, 'id'>[];
  onClearQueuedEntries?: () => void;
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

const DEBOUNCE_SYNC_MS = 700;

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
  queuedEntries,
  onClearQueuedEntries,
  onNotify,
}: MealDiaryViewProps) {
  const tr = (en: string, fr: string, ar: string) => (lang === 'ar' ? ar : lang === 'fr' ? fr : en);
  const { configured: authConfigured, user: authUser } = useAuth();
  const isCloudActive = Boolean(authConfigured && authUser && supabase);

  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<DailyDiaryEntry[]>([]);
  const [targets, setTargets] = useState<DailyDiaryTargets>(DEFAULT_TARGETS);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved_local' | 'error'>('idle');
  const [syncStatus, setSyncStatus] = useState<DiarySyncStatus>('local');
  const [showTargetsEdit, setShowTargetsEdit] = useState(false);

  // First-login import & conflict resolution state
  const [importPromptVisible, setImportPromptVisible] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingConflicts, setPendingConflicts] = useState<DiaryConflict[]>([]);
  const [dateConflict, setDateConflict] = useState<DiaryConflict | null>(null);
  const [dateReloadTick, setDateReloadTick] = useState(0);

  const debounceTimerRef = useRef<number | null>(null);
  const pendingUpsertsRef = useRef<Map<string, DailyDiaryRecord>>(new Map());

  // Add-entry form state
  const [itemFilter, setItemFilter] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>('lunch');
  const [selectedRef, setSelectedRef] = useState<string>('dish:couscous-algerois');
  const [selectedMeasureId, setSelectedMeasureId] = useState<string>('standard_serving');
  const [multiplierStr, setMultiplierStr] = useState<string>('1');
  const [customGramsStr, setCustomGramsStr] = useState<string>('100');

  const [ciqualFoodMap, setCiqualFoodMap] = useState<Record<string, FoodItem>>({});

  useEffect(() => {
    const missingIds = entries
      .filter(
        (e) =>
          e.itemKind === 'food' &&
          e.itemId.startsWith('ciqual-') &&
          !ciqualFoodMap[e.itemId]
      )
      .map((e) => e.itemId);
    if (missingIds.length === 0) return;

    let active = true;
    const missingSet = new Set(missingIds);
    loadCiqualSearchIndex()
      .then((index) => {
        if (!active) return;
        const neededChunks = new Map<string, { t: 'core' | 'extended'; cat: typeof index[number]['cat'] }>();
        for (const item of index) {
          if (missingSet.has(item.id)) {
            neededChunks.set(`${item.t}:${item.cat}`, { t: item.t, cat: item.cat });
          }
        }
        if (neededChunks.size === 0) return;
        return Promise.all(
          Array.from(neededChunks.values()).map(({ t, cat }) =>
            loadCiqualCategoryChunk(t, cat)
          )
        );
      })
      .then((chunks) => {
        if (!active || !chunks) return;
        setCiqualFoodMap((prev) => {
          const next = { ...prev };
          for (const list of chunks) {
            for (const rec of list) {
              if (missingSet.has(rec.id)) {
                next[rec.id] = ciqualRecordToFoodItem(rec);
              }
            }
          }
          return next;
        });
      })
      .catch(() => {
        // Keep entry visible even if chunk loading fails offline
      });

    return () => {
      active = false;
    };
  }, [entries, ciqualFoodMap]);

  const dishMap = useMemo(() => Object.fromEntries(dishes.map((d) => [d.id, d])), [dishes]);
  const foodMap = useMemo(
    () => ({ ...ciqualFoodMap, ...Object.fromEntries(foods.map((f) => [f.id, f])) }),
    [foods, ciqualFoodMap]
  );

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

  const effectiveSelectedRef = useMemo(() => {
    if (catalogOptions.length === 0) return '';
    return catalogOptions.some((opt) => opt.ref === selectedRef)
      ? selectedRef
      : catalogOptions[0].ref;
  }, [catalogOptions, selectedRef]);

  useEffect(() => {
    if (effectiveSelectedRef !== selectedRef) {
      setSelectedRef(effectiveSelectedRef);
      setSelectedMeasureId(
        effectiveSelectedRef.startsWith('food:') ? 'default_serving' : 'standard_serving'
      );
      setMultiplierStr('1');
      if (effectiveSelectedRef.startsWith('dish:')) {
        const d = dishMap[effectiveSelectedRef.slice(5)];
        setCustomGramsStr(String(d ? getDefaultCustomGrams(getMeasuresForDish(d)) : 100));
      } else if (effectiveSelectedRef.startsWith('food:')) {
        const f = foodMap[effectiveSelectedRef.slice(5)];
        setCustomGramsStr(String(f ? getDefaultCustomGrams(getMeasuresForFood(f)) : 100));
      } else {
        setCustomGramsStr('100');
      }
    }
  }, [effectiveSelectedRef, selectedRef, dishMap, foodMap]);

  const activeCatalogSelection = useMemo(() => {
    if (!effectiveSelectedRef) return null;
    if (effectiveSelectedRef.startsWith('dish:')) {
      const d = dishMap[effectiveSelectedRef.slice(5)];
      if (d) {
        return {
          kind: 'dish' as const,
          id: d.id,
          name: d.name,
          measures: getMeasuresForDish(d),
        };
      }
    } else if (effectiveSelectedRef.startsWith('food:')) {
      const f = foodMap[effectiveSelectedRef.slice(5)];
      if (f) {
        return {
          kind: 'food' as const,
          id: f.id,
          name: f.name,
          measures: getMeasuresForFood(f),
        };
      }
    }
    return null;
  }, [effectiveSelectedRef, dishMap, foodMap]);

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

  const customGramsValidation = useMemo(
    () => (selectedMeasureId === 'custom_grams' ? validateCustomGramsInput(customGramsStr) : null),
    [selectedMeasureId, customGramsStr]
  );

  const customGramsError =
    customGramsValidation && !customGramsValidation.valid
      ? getCustomGramsErrorMessage(customGramsValidation.error, lang)
      : null;

  const resolvedGrams: number | null = useMemo(() => {
    if (selectedMeasureId === 'custom_grams') {
      return customGramsValidation?.valid ? customGramsValidation.grams : null;
    }
    const found = availableMeasures.find((m) => m.id === selectedMeasureId) ?? availableMeasures[0];
    const mult = Number(multiplierStr);
    const factor = Number.isFinite(mult) && mult > 0 ? mult : 1;
    return Math.max(1, Math.round((found?.gramsPerUnit ?? 100) * factor));
  }, [selectedMeasureId, customGramsValidation, availableMeasures, multiplierStr]);

  const flushPendingUpserts = useCallback(async () => {
    if (!supabase || !isCloudActive) return;
    const entriesToSync = Array.from(pendingUpsertsRef.current.entries());
    if (entriesToSync.length === 0) return;

    setSyncStatus('saving');
    let failed = false;
    for (const [d, rec] of entriesToSync) {
      try {
        await upsertRemoteDiaryRow(supabase, d, rec);
        const current = pendingUpsertsRef.current.get(d);
        if (current && current.updatedAt === rec.updatedAt) {
          pendingUpsertsRef.current.delete(d);
        }
      } catch {
        failed = true;
      }
    }
    setSyncStatus(failed ? 'offline' : 'saved');
  }, [isCloudActive]);

  const scheduleCloudUpsert = useCallback(
    (targetDate: string, record: DailyDiaryRecord) => {
      if (!isCloudActive || !supabase) return;
      pendingUpsertsRef.current.set(targetDate, record);
      setSyncStatus('saving');
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void flushPendingUpserts();
      }, DEBOUNCE_SYNC_MS);
    },
    [flushPendingUpserts, isCloudActive]
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const persistDiary = useCallback(
    (nextEntries: DailyDiaryEntry[], nextTargets: DailyDiaryTargets) => {
      const record: DailyDiaryRecord = {
        date,
        entries: nextEntries,
        targets: nextTargets,
        updatedAt: new Date().toISOString(),
      };
      const ok = saveLocalDiaryRecord(date, record);
      setSaveStatus(ok ? 'saved_local' : 'error');
      if (!ok) {
        onNotify?.(
          'error',
          tr(
            'Unable to save to browser storage (storage may be full or disabled).',
            'Impossible d’enregistrer dans le stockage local du navigateur.',
            'تعذر الحفظ في التخزين المحلي للمتصفح (قد يكون ممتلئاً أو معطلاً).'
          )
        );
      }
      if (isCloudActive) {
        scheduleCloudUpsert(date, record);
      }
    },
    [date, isCloudActive, lang, onNotify, scheduleCloudUpsert]
  );

  // Check on first login whether local diary entries exist to offer import
  useEffect(() => {
    if (!isCloudActive || !authUser) {
      setImportPromptVisible(false);
      setPendingConflicts([]);
      setDateConflict(null);
      setImportError(null);
      setSyncStatus('local');
      return;
    }
    if (hasPromptedDiaryImport(authUser.id)) {
      setImportPromptVisible(false);
      return;
    }
    const localMap = listAllLocalDiaryRecords();
    const hasLocalEntries = Object.values(localMap).some((r) => r.entries.length > 0);
    if (hasLocalEntries) {
      setImportPromptVisible(true);
    } else {
      markDiaryImportPrompted(authUser.id);
      setImportPromptVisible(false);
    }
  }, [authUser, isCloudActive]);

  // Load diary for the selected date (local-first; sync with Supabase when logged in)
  useEffect(() => {
    let cancelled = false;
    setDateConflict(null);

    let localEntries: DailyDiaryEntry[] = [];
    let localTargets: DailyDiaryTargets = DEFAULT_TARGETS;
    const local = loadLocalDiaryRecord(date);
    if (local) {
      localEntries = local.entries;
      localTargets = local.targets ?? DEFAULT_TARGETS;
      setSaveStatus('saved_local');
    } else {
      setSaveStatus('idle');
    }

    const hasQueued = Boolean(queuedEntries && queuedEntries.length > 0);
    if (hasQueued && queuedEntries) {
      const additions: DailyDiaryEntry[] = queuedEntries.map((item, idx) => ({
        ...item,
        id: `diary-${Date.now()}-${idx}`,
      }));
      localEntries = [...localEntries, ...additions];
      onClearQueuedEntries?.();
      setEntries(localEntries);
      setTargets(localTargets);
      persistDiary(localEntries, localTargets);
      return () => {
        cancelled = true;
      };
    }

    setEntries(localEntries);
    setTargets(localTargets);

    if (!isCloudActive || !supabase || importPromptVisible || pendingConflicts.length > 0) {
      if (!isCloudActive) setSyncStatus('local');
      return () => {
        cancelled = true;
      };
    }

    setSyncStatus('saving');
    fetchRemoteDiaryRowForDate(supabase, date)
      .then((remote) => {
        if (cancelled) return;
        if (!remote) {
          setSyncStatus('saved');
          return;
        }
        if (local && local.entries.length > 0 && !areDiaryPayloadsEqual(local, remote)) {
          setDateConflict({ date, local, remote });
          setSyncStatus('saved');
          return;
        }
        setEntries(remote.entries);
        setTargets(remote.targets ?? DEFAULT_TARGETS);
        saveLocalDiaryRecord(date, remote);
        setSaveStatus('saved_local');
        setSyncStatus('saved');
      })
      .catch(() => {
        if (cancelled) return;
        setSyncStatus('offline');
      });

    return () => {
      cancelled = true;
    };
  }, [date, dateReloadTick, isCloudActive, importPromptVisible, pendingConflicts.length]);

  const handleImportDecision = async (shouldImport: boolean) => {
    if (!authUser || !supabase) return;
    setImportError(null);
    if (!shouldImport) {
      markDiaryImportPrompted(authUser.id);
      setImportPromptVisible(false);
      setDateReloadTick((n) => n + 1);
      return;
    }

    setImportBusy(true);
    setSyncStatus('saving');
    try {
      const localMap = listAllLocalDiaryRecords();
      const remoteMap = await fetchAllRemoteDiaryRows(supabase);
      const { toUpload, conflicts } = planDiaryImport(localMap, remoteMap);

      for (const rec of toUpload) {
        await upsertRemoteDiaryRow(supabase, rec.date, rec);
      }

      if (conflicts.length > 0) {
        setImportPromptVisible(false);
        setPendingConflicts(conflicts);
        setSyncStatus('saved');
      } else {
        markDiaryImportPrompted(authUser.id);
        setImportPromptVisible(false);
        setSyncStatus('saved');
        setDateReloadTick((n) => n + 1);
        onNotify?.(
          'success',
          tr(
            'Local diary imported to your account.',
            'Journal local importé dans votre compte.',
            'تم استيراد المفكرة المحلية إلى حسابك.'
          )
        );
      }
    } catch {
      setSyncStatus('offline');
      setImportError(
        tr(
          'Unable to reach Supabase right now. Your local diary is untouched — please try again.',
          'Impossible de joindre Supabase. Votre journal local est intact — veuillez réessayer.',
          'تعذر الاتصال بـ Supabase حالياً. مفكرتك المحلية محفوظة بالكامل — يرجى المحاولة مجدداً.'
        )
      );
    } finally {
      setImportBusy(false);
    }
  };

  const handleResolveImportConflict = async (conflict: DiaryConflict, choice: 'local' | 'server') => {
    if (!authUser || !supabase) return;
    setImportBusy(true);
    setImportError(null);
    try {
      if (choice === 'local') {
        setSyncStatus('saving');
        await upsertRemoteDiaryRow(supabase, conflict.date, conflict.local);
        saveLocalDiaryRecord(conflict.date, conflict.local);
        if (conflict.date === date) {
          setEntries(conflict.local.entries);
          setTargets(conflict.local.targets ?? DEFAULT_TARGETS);
        }
      } else {
        saveLocalDiaryRecord(conflict.date, conflict.remote);
        if (conflict.date === date) {
          setEntries(conflict.remote.entries);
          setTargets(conflict.remote.targets ?? DEFAULT_TARGETS);
        }
      }
      const remaining = pendingConflicts.filter((c) => c.date !== conflict.date);
      setPendingConflicts(remaining);
      setSyncStatus('saved');
      if (remaining.length === 0) {
        markDiaryImportPrompted(authUser.id);
        setDateReloadTick((n) => n + 1);
      }
    } catch {
      setSyncStatus('offline');
      setImportError(
        tr(
          'Unable to apply this choice right now. Please retry when online.',
          'Impossible d’appliquer ce choix maintenant. Réessayez une fois connecté.',
          'تعذر تنفيذ هذا الاختيار حالياً. يرجى المحاولة عند توفر الاتصال.'
        )
      );
    } finally {
      setImportBusy(false);
    }
  };

  const handleResolveDateConflict = async (choice: 'local' | 'server') => {
    if (!dateConflict || !supabase) return;
    setImportBusy(true);
    try {
      if (choice === 'local') {
        setSyncStatus('saving');
        await upsertRemoteDiaryRow(supabase, dateConflict.date, dateConflict.local);
        saveLocalDiaryRecord(dateConflict.date, dateConflict.local);
        setEntries(dateConflict.local.entries);
        setTargets(dateConflict.local.targets ?? DEFAULT_TARGETS);
      } else {
        saveLocalDiaryRecord(dateConflict.date, dateConflict.remote);
        setEntries(dateConflict.remote.entries);
        setTargets(dateConflict.remote.targets ?? DEFAULT_TARGETS);
      }
      setDateConflict(null);
      setSyncStatus('saved');
    } catch {
      setSyncStatus('offline');
    } finally {
      setImportBusy(false);
    }
  };

  const handleRetrySync = () => {
    if (!isCloudActive) return;
    if (pendingUpsertsRef.current.size > 0) {
      void flushPendingUpserts();
    } else {
      setDateReloadTick((n) => n + 1);
    }
  };

  const handleAddEntry = () => {
    if (!activeCatalogSelection) return;
    if (resolvedGrams === null) {
      if (customGramsError) {
        onNotify?.('error', customGramsError);
      }
      return;
    }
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
    persistDiary(next, targets);
    onNotify?.('success', `${pickText(activeCatalogSelection.name, lang)} (${resolvedGrams} g)`);
  };

  const handleRemoveEntry = (entryId: string) => {
    const next = entries.filter((e) => e.id !== entryId);
    setEntries(next);
    persistDiary(next, targets);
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

  const macroBars = [
    {
      key: 'proteinG' as NutrientKey,
      label: tr('Protein', 'Protéines', 'البروتين'),
      unit: 'g',
      dec: 1,
      target: targets.proteinG,
      colorVar: 'var(--macro-protein)',
    },
    {
      key: 'carbsG' as NutrientKey,
      label: tr('Carbohydrates', 'Glucides', 'الكربوهيدرات'),
      unit: 'g',
      dec: 1,
      target: targets.carbsG,
      colorVar: 'var(--macro-carbs)',
    },
    {
      key: 'totalFatG' as NutrientKey,
      label: tr('Total Fat', 'Lipides', 'الدهون الكلية'),
      unit: 'g',
      dec: 1,
      target: targets.fatG,
      colorVar: 'var(--macro-fat)',
    },
    {
      key: 'sodiumMg' as NutrientKey,
      label: tr('Sodium (WHO limit)', 'Sodium (limite OMS)', 'الصوديوم (حد WHO)'),
      unit: 'mg',
      dec: 0,
      target: targets.sodiumMg,
      colorVar: 'var(--status-warning)',
      warnWhenOver: true,
    },
  ];
  const consumedCalories = dailySummary.totals.energyKcal;
  const remainingCalories =
    consumedCalories === null ? null : Math.round(targets.calories - consumedCalories);
  const caloriesPartial = dailySummary.incompleteKeys.includes('energyKcal');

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
          <label className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span className="sr-only">{tr('Diary date', 'Date', 'التاريخ')}</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent font-mono text-xs text-[var(--text-primary)] focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowTargetsEdit((v) => !v)}
            className="inline-flex min-h-[40px] cursor-pointer items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary-border)]"
          >
            {tr('Adjust Targets', 'Objectifs', 'ضبط الأهداف')}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-dark)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr('Print Day', 'Imprimer', 'طباعة اليوم')}</span>
          </button>
        </div>
      </div>

      {/* Storage / Sync Status Banner */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-xs text-[var(--mz-muted)]">
          {isCloudActive ? (
            <Cloud className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
          ) : (
            <HardDrive className="h-4 w-4 shrink-0 text-[var(--mz-primary)]" aria-hidden="true" />
          )}
          <span>
            {isCloudActive
              ? tr(
                  'Account sync enabled: entries are backed up locally and synced to your Supabase account.',
                  'Synchronisation activée : vos entrées sont sauvegardées localement et synchronisées avec votre compte Supabase.',
                  'المزامنة مفعّلة: تُحفظ وجباتك محلياً وتُزامَن مع حسابك على Supabase.'
                )
              : tr(
                  'Stored on this device only: your meal diary entries and targets are saved locally in your browser storage and never leave this device.',
                  'Stocké uniquement sur cet appareil : vos repas et objectifs sont enregistrés localement dans votre navigateur et ne quittent jamais cet appareil.',
                  'يُحفظ على هذا الجهاز فقط: تبقى وجباتك وأهدافك مخزّنة محلياً في متصفحك ولا تُرسل إلى أي مكان.'
                )}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isCloudActive ? (
            syncStatus === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--mz-primary)]">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                {tr('Saving…', 'Enregistrement…', 'جارٍ الحفظ…')}
              </span>
            ) : syncStatus === 'offline' ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--mz-high-text)]">
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                  {tr('Offline', 'Hors ligne', 'غير متصل')}
                </span>
                <button
                  type="button"
                  onClick={handleRetrySync}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--mz-ink-strong)] hover:border-[var(--mz-primary)]"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  {tr('Retry', 'Réessayer', 'إعادة المحاولة')}
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--mz-good-text)]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Saved', 'Enregistré', 'تم الحفظ')}
              </span>
            )
          ) : (
            saveStatus === 'saved_local' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--mz-good-text)]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Saved locally', 'Enregistré localement', 'محفوظ محلياً')}
              </span>
            )
          )}
        </div>
      </div>

      {/* First-Login Import Prompt */}
      {isCloudActive && importPromptVisible && (
        <div
          role="region"
          aria-label={tr('Import local diary', 'Importer le journal local', 'استيراد المفكرة المحلية')}
          className="no-print mz-card space-y-3 border-[var(--mz-primary-border)] bg-[var(--mz-primary-soft)] p-5"
        >
          <p className="text-sm font-bold text-[var(--mz-ink-strong)]">
            {tr(
              'Import my local diary to my account?',
              'Importer mon journal local dans mon compte ?',
              'هل تريد استيراد مفكرتي المحلية إلى حسابي؟'
            )}
          </p>
          <p className="text-xs leading-relaxed text-[var(--mz-muted)]">
            {tr(
              'We found meal diary entries stored on this device. Nothing will be overwritten silently — if a date already exists on the server, you will be asked which copy to keep.',
              'Des entrées existent sur cet appareil. Rien ne sera écrasé silencieusement : en cas de conflit sur une date, vous choisirez la version à conserver.',
              'عثرنا على سجلات مفكرة مخزنة على هذا الجهاز. لن يُستبدل أي سجل دون علمك — إذا وُجد تاريخ متعارض على الخادم سنطلب منك اختيار النسخة التي تريد الاحتفاظ بها.'
            )}
          </p>
          {importError && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--mz-high-text)]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{importError}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={importBusy}
              onClick={() => void handleImportDecision(true)}
              className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {importBusy
                ? tr('Checking…', 'Vérification…', 'جارٍ التحقق…')
                : tr('Yes', 'Oui', 'نعم')}
            </button>
            <button
              type="button"
              disabled={importBusy}
              onClick={() => void handleImportDecision(false)}
              className="cursor-pointer rounded-lg border border-[var(--mz-border)] bg-[var(--mz-surface)] px-4 py-2 text-xs font-semibold text-[var(--mz-ink-strong)] hover:bg-[var(--mz-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {tr('No', 'Non', 'لا')}
            </button>
          </div>
        </div>
      )}

      {/* Import Conflict Resolver */}
      {isCloudActive && pendingConflicts.length > 0 && (
        <div
          role="region"
          aria-label={tr('Resolve diary conflicts', 'Résoudre les conflits', 'حل تعارضات المفكرة')}
          className="no-print mz-card space-y-3 border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-5"
        >
          <p className="text-sm font-bold text-[var(--mz-ink-strong)]">
            {tr(
              'Some dates have different entries on this device and on the server. Choose which copy to keep:',
              'Certaines dates diffèrent entre cet appareil et le serveur. Choisissez la version à conserver :',
              'بعض التواريخ تحتوي على سجلات مختلفة بين هذا الجهاز والخادم. اختر النسخة التي تريد الاحتفاظ بها:'
            )}
          </p>
          {importError && (
            <p className="text-xs font-medium text-[var(--mz-high-text)]">{importError}</p>
          )}
          <div className="space-y-2.5">
            {pendingConflicts.map((conflict) => (
              <div
                key={conflict.date}
                className="flex flex-col gap-2 rounded-xl border border-[var(--mz-border)] bg-[var(--mz-surface)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="text-xs text-[var(--mz-ink-strong)]">
                  <strong className="font-mono" dir="ltr">
                    {conflict.date}
                  </strong>{' '}
                  <span className="text-[var(--mz-muted)]">
                    —{' '}
                    {tr(
                      `Device: ${conflict.local.entries.length} item(s) · Server: ${conflict.remote.entries.length} item(s)`,
                      `Appareil : ${conflict.local.entries.length} élément(s) · Serveur : ${conflict.remote.entries.length} élément(s)`,
                      `الجهاز: ${conflict.local.entries.length} عنصر · الخادم: ${conflict.remote.entries.length} عنصر`
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={importBusy}
                    onClick={() => void handleResolveImportConflict(conflict, 'local')}
                    className="cursor-pointer rounded-lg border border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-primary)] disabled:opacity-60"
                  >
                    {tr('Keep local', 'Garder local', 'الاحتفاظ بالمحلي')}
                  </button>
                  <button
                    type="button"
                    disabled={importBusy}
                    onClick={() => void handleResolveImportConflict(conflict, 'server')}
                    className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {tr('Keep server', 'Garder serveur', 'الاحتفاظ بالخادم')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Single-Date Conflict Prompt */}
      {isCloudActive && dateConflict && (
        <div
          role="region"
          aria-label={tr('Date conflict', 'Conflit pour cette date', 'تعارض في هذا التاريخ')}
          className="no-print mz-card space-y-3 border-[var(--mz-mod-border)] bg-[var(--mz-mod-bg)] p-4"
        >
          <p className="text-xs font-semibold text-[var(--mz-ink-strong)]">
            {tr(
              `Different diary data exists for ${dateConflict.date} on this device (${dateConflict.local.entries.length} items) and on the server (${dateConflict.remote.entries.length} items). Which copy should be kept?`,
              `Des données différentes existent pour le ${dateConflict.date} sur cet appareil (${dateConflict.local.entries.length} éléments) et sur le serveur (${dateConflict.remote.entries.length} éléments). Laquelle conserver ?`,
              `توجد بيانات مختلفة ليوم ${dateConflict.date} على هذا الجهاز (${dateConflict.local.entries.length} عنصر) وعلى الخادم (${dateConflict.remote.entries.length} عنصر). أي نسخة تريد الاحتفاظ بها؟`
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={importBusy}
              onClick={() => void handleResolveDateConflict('local')}
              className="cursor-pointer rounded-lg border border-[var(--mz-primary)] bg-[var(--mz-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--mz-primary)] disabled:opacity-60"
            >
              {tr('Keep local', 'Garder local', 'الاحتفاظ بالمحلي')}
            </button>
            <button
              type="button"
              disabled={importBusy}
              onClick={() => void handleResolveDateConflict('server')}
              className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {tr('Keep server', 'Garder serveur', 'الاحتفاظ بالخادم')}
            </button>
          </div>
        </div>
      )}

      {/* Editable Daily Targets Panel */}
      {showTargetsEdit && (
        <div className="no-print mz-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--mz-ink-strong)]">
                {tr('Daily Nutrition Targets', 'Objectifs Nutritionnels Quotidiens', 'الأهداف الغذائية اليومية')}{' '}
                <span dir="ltr" className="inline-block font-mono text-sm font-semibold text-[var(--mz-primary)]">
                  ({date})
                </span>
              </h2>
              <p
                data-testid="targets-edit-date-note"
                className="mt-0.5 text-xs text-[var(--mz-muted)]"
              >
                {tr(
                  'Target for this day only — other days keep their own target (default 2,000 kcal).',
                  'Objectif pour ce jour uniquement — les autres jours conservent leur propre objectif (2 000 kcal par défaut).',
                  'الهدف لهذا اليوم فقط — الأيام الأخرى تحتفظ بهدفها الخاص (الافتراضي 2000 سعرة).'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setTargets(DEFAULT_TARGETS);
                persistDiary(entries, DEFAULT_TARGETS);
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
                persistDiary(entries, targets);
                setShowTargetsEdit(false);
              }}
              className="cursor-pointer rounded-lg bg-[var(--mz-btn-primary)] px-4 py-1.5 text-xs font-semibold text-white"
            >
              {tr('Save Targets', 'Enregistrer les objectifs', 'حفظ الأهداف')}
            </button>
          </div>
        </div>
      )}

      {/* Hero Summary Strip: Energy Ring + Macro Bars + Unified Hydration Tracker */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="mz-card flex flex-col gap-6 p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-7">
          {/* Energy Ring & Remaining Readout */}
          <div className="flex shrink-0 flex-col items-center gap-2.5 sm:items-center">
            <EnergyRing
              consumed={consumedCalories}
              target={targets.calories}
              lang={lang}
              size={140}
              strokeWidth={10}
            />
            <div className="text-center">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                {remainingCalories === null
                  ? tr('Energy', 'Énergie', 'السعرات')
                  : remainingCalories >= 0
                  ? tr('Remaining', 'Restant', 'المتبقي')
                  : tr('Over target', 'Au-dessus', 'تجاوز الهدف')}
              </p>
              <p
                className={`font-mono text-sm font-semibold tabular-nums ${
                  remainingCalories !== null && remainingCalories < 0
                    ? 'text-[var(--status-danger)]'
                    : 'text-[var(--text-primary)]'
                }`}
                dir="ltr"
              >
                {remainingCalories === null
                  ? '—'
                  : `${Math.abs(remainingCalories).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} ${lang === 'ar' ? 'سعرة' : 'kcal'}`}
              </p>
              {caloriesPartial && entries.length > 0 && (
                <p className="mt-0.5 text-[11px] text-[var(--status-warning)]">
                  {tr('Partial sum', 'Somme partielle', 'مجموع جزئي')}
                </p>
              )}
              <p
                data-testid="diary-target-scope-note"
                className="mt-2 max-w-[200px] text-[11px] leading-snug text-[var(--mz-subtle)]"
              >
                {lang === 'ar' ? (
                  <>
                    الهدف ليوم{' '}<bdi dir="ltr" className="mx-1 inline-block font-mono">{date}</bdi>{' '}فقط — الأيام الأخرى تحتفظ بهدفها الخاص (الافتراضي <bdi dir="ltr" className="mx-0.5 inline-block">2000</bdi> سعرة).
                  </>
                ) : lang === 'fr' ? (
                  <>
                    Objectif pour le <span dir="ltr" className="inline-block font-mono">{date}</span> uniquement — les autres jours gardent leur propre objectif (2 000 kcal par défaut).
                  </>
                ) : (
                  <>
                    Target for <span dir="ltr" className="inline-block font-mono">{date}</span> only — other days keep their own target (default 2,000 kcal).
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Macro & Sodium Progress Bars */}
          <div className="min-w-0 flex-1 space-y-3.5 border-t border-[var(--border-hairline)] pt-5 sm:border-s sm:border-t-0 sm:ps-6 sm:pt-0">
            {macroBars.map((bar) => {
              const val = dailySummary.totals[bar.key];
              const pct =
                val !== null && bar.target > 0 ? Math.round((val / bar.target) * 100) : null;
              const isOver = Boolean(bar.warnWhenOver && val !== null && val > bar.target);
              const isPartial = dailySummary.incompleteKeys.includes(bar.key);
              const note = isOver
                ? tr(
                    'Exceeds daily sodium limit',
                    'Dépasse la limite journalière',
                    'يتجاوز الحد اليومي للصوديوم'
                  )
                : isPartial && entries.length > 0
                ? tr(
                    'Partial sum (some items Unavailable)',
                    'Somme partielle (valeurs manquantes)',
                    'مجموع جزئي (بعض القيم غير متوفرة)'
                  )
                : undefined;

              return (
                <MacroProgressBar
                  key={bar.key}
                  label={bar.label}
                  valueText={formatNutrientValue(val, bar.dec, lang)}
                  target={bar.target}
                  unit={bar.unit}
                  pct={pct}
                  colorVar={bar.colorVar}
                  isOver={isOver}
                  note={note}
                />
              );
            })}
          </div>
        </div>

        {/* Unified Hydration Tracker */}
        <div className="lg:col-span-5">
          <HydrationTrackerCard lang={lang} dateKey={date} onNotify={onNotify} />
        </div>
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
                value={effectiveSelectedRef}
                onChange={(e) => {
                  const nextRef = e.target.value;
                  setSelectedRef(nextRef);
                  setSelectedMeasureId(
                    nextRef.startsWith('food:') ? 'default_serving' : 'standard_serving'
                  );
                  setMultiplierStr('1');
                  if (nextRef.startsWith('dish:')) {
                    const d = dishMap[nextRef.slice(5)];
                    setCustomGramsStr(String(d ? getDefaultCustomGrams(getMeasuresForDish(d)) : 100));
                  } else if (nextRef.startsWith('food:')) {
                    const f = foodMap[nextRef.slice(5)];
                    setCustomGramsStr(String(f ? getDefaultCustomGrams(getMeasuresForFood(f)) : 100));
                  } else {
                    setCustomGramsStr('100');
                  }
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
                onChange={(e) => {
                  const nextMeasure = e.target.value;
                  setSelectedMeasureId(nextMeasure);
                  if (nextMeasure === 'custom_grams') {
                    setCustomGramsStr(
                      String(getDefaultCustomGrams(activeCatalogSelection?.measures ?? []))
                    );
                  }
                }}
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
                  max={MAX_CUSTOM_GRAMS}
                  aria-invalid={Boolean(customGramsError)}
                  aria-describedby={customGramsError ? 'diary-grams-error' : undefined}
                  value={customGramsStr}
                  onChange={(e) => setCustomGramsStr(e.target.value)}
                  className={`mt-1 w-full rounded-xl border bg-[var(--mz-surface-subtle)] px-3 py-2 font-mono text-xs tabular-nums ${
                    customGramsError
                      ? 'border-[var(--mz-high-border)] focus:border-[var(--mz-high-text)]'
                      : 'border-[var(--mz-border)]'
                  }`}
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

          {customGramsError && (
            <div
              id="diary-grams-error"
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--mz-high-border)] bg-[var(--mz-high-bg)] p-3 text-xs font-medium text-[var(--mz-high-text)]"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{customGramsError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="font-mono text-xs text-[var(--mz-muted)]">
              {tr('Calculated weight:', 'Poids calculé :', 'الوزن المحسوب:')}{' '}
              <strong>{resolvedGrams === null ? '—' : `${resolvedGrams} g`}</strong>
            </span>
            <button
              type="button"
              onClick={handleAddEntry}
              disabled={!activeCatalogSelection || resolvedGrams === null}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--mz-btn-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--mz-btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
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
              {lang === 'ar' ? (
                <span className="inline-flex items-center gap-1.5">
                  <span>وجبات يوم</span>
                  <bdi dir="ltr" className="font-mono">{date}</bdi>
                </span>
              ) : lang === 'fr' ? (
                `Repas du ${date}`
              ) : (
                `Entries for ${date}`
              )}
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

          {entries.length === 0 ? (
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
                    <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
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
                            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)]">
                                {pickText(entry.label, lang)}
                              </p>
                              <p className="text-xs text-[var(--text-muted)]">
                                {entry.unitLabel ? `${entry.unitLabel} · ` : ''}
                                <span className="font-mono tabular-nums" dir="ltr">
                                  {entry.grams} g
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <div
                                className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-[var(--text-secondary)]"
                                dir="ltr"
                              >
                                <span className="font-semibold text-[var(--accent-primary)]">
                                  {formatNutrientValue(kcal, 0, lang, 'kcal')}
                                </span>
                                <span>P {formatNutrientValue(pro, 1, lang, 'g')}</span>
                                <span>C {formatNutrientValue(carb, 1, lang, 'g')}</span>
                                <span>Na {formatNutrientValue(na, 0, lang, 'mg')}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveEntry(entry.id)}
                                aria-label={tr(`Remove ${entry.label.en}`, `Supprimer ${entry.label.fr}`, `حذف ${entry.label.ar}`)}
                                className="no-print inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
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
              <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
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
