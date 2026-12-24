import type { SupabaseClient } from '@supabase/supabase-js';
import type { DailyDiaryRecord } from '../types/nutrition.ts';

export const LOCAL_DIARY_PREFIX = 'mizanutra_local_diary_v1:';
export const LEGACY_DIARY_PREFIX = 'mizanutra_guest_diary_v1:';
export const IMPORT_PROMPT_PREFIX = 'mizanutra_diary_import_prompted_v1:';

export type DiarySyncStatus = 'local' | 'saved' | 'saving' | 'offline';

export interface RemoteDiaryRow {
  entry_date: string;
  payload: DailyDiaryRecord;
  updated_at: string;
}

export interface DiaryConflict {
  date: string;
  local: DailyDiaryRecord;
  remote: DailyDiaryRecord;
}

export function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function loadLocalDiaryRecord(date: string): DailyDiaryRecord | null {
  try {
    const raw =
      window.localStorage.getItem(`${LOCAL_DIARY_PREFIX}${date}`) ??
      window.localStorage.getItem(`${LEGACY_DIARY_PREFIX}${date}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyDiaryRecord;
    return parsed && Array.isArray(parsed.entries) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLocalDiaryRecord(date: string, record: DailyDiaryRecord): boolean {
  try {
    window.localStorage.setItem(`${LOCAL_DIARY_PREFIX}${date}`, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function removeLocalDiaryRecord(date: string): void {
  try {
    window.localStorage.removeItem(`${LOCAL_DIARY_PREFIX}${date}`);
    window.localStorage.removeItem(`${LEGACY_DIARY_PREFIX}${date}`);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function listAllLocalDiaryRecords(): Record<string, DailyDiaryRecord> {
  const result: Record<string, DailyDiaryRecord> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      let date = '';
      if (key.startsWith(LOCAL_DIARY_PREFIX)) {
        date = key.slice(LOCAL_DIARY_PREFIX.length);
      } else if (key.startsWith(LEGACY_DIARY_PREFIX)) {
        date = key.slice(LEGACY_DIARY_PREFIX.length);
        if (result[date]) continue;
      } else {
        continue;
      }
      if (!isValidIsoDate(date)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as DailyDiaryRecord;
      if (parsed && Array.isArray(parsed.entries)) {
        result[date] = parsed;
      }
    }
  } catch {
    return result;
  }
  return result;
}

export function clearAllLocalDiaryRecords(): number {
  let count = 0;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith(LOCAL_DIARY_PREFIX) || k.startsWith(LEGACY_DIARY_PREFIX))) {
        keys.push(k);
      }
    }
    for (const k of keys) {
      window.localStorage.removeItem(k);
      count += 1;
    }
  } catch {
    return count;
  }
  return count;
}

export function hasPromptedDiaryImport(userId: string): boolean {
  try {
    return window.localStorage.getItem(`${IMPORT_PROMPT_PREFIX}${userId}`) === '1';
  } catch {
    return true;
  }
}

export function markDiaryImportPrompted(userId: string): void {
  try {
    window.localStorage.setItem(`${IMPORT_PROMPT_PREFIX}${userId}`, '1');
  } catch {
    // Ignore storage failures
  }
}

function canonicalizeValue(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalizeValue);
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    if (record[key] !== undefined) {
      sorted[key] = canonicalizeValue(record[key]);
    }
  }
  return sorted;
}

function normalizeEntryForCompare(entry: DailyDiaryRecord['entries'][number]): string {
  const raw = entry as Record<string, unknown>;
  const label = raw.label;
  const normalizedLabel =
    label && typeof label === 'object'
      ? {
          ar: typeof (label as Record<string, unknown>).ar === 'string' ? (label as Record<string, unknown>).ar : '',
          en: typeof (label as Record<string, unknown>).en === 'string' ? (label as Record<string, unknown>).en : '',
          fr: typeof (label as Record<string, unknown>).fr === 'string' ? (label as Record<string, unknown>).fr : '',
        }
      : typeof label === 'string'
      ? label
      : '';

  const normalizedQuantity =
    raw.quantity !== undefined && raw.quantity !== null && Number.isFinite(Number(raw.quantity))
      ? Number(raw.quantity)
      : null;

  const normalizedUnitLabel =
    typeof raw.unitLabel === 'string' && raw.unitLabel.length > 0 ? raw.unitLabel : null;

  // Intentionally excludes sync/record metadata such as id, updatedAt, updated_at, createdAt.
  return JSON.stringify([
    String(entry.mealSlot ?? ''),
    String(entry.itemKind ?? ''),
    String(entry.itemId ?? ''),
    normalizedLabel,
    Number.isFinite(Number(entry.grams)) ? Number(entry.grams) : 0,
    normalizedQuantity,
    normalizedUnitLabel,
  ]);
}

function normalizeTargetsForCompare(targets: DailyDiaryRecord['targets']): string {
  if (!targets) return 'null';
  const raw = targets as Record<string, unknown>;
  return JSON.stringify([
    raw.calories !== undefined && raw.calories !== null ? Number(raw.calories) : null,
    raw.proteinG !== undefined && raw.proteinG !== null ? Number(raw.proteinG) : null,
    raw.carbsG !== undefined && raw.carbsG !== null ? Number(raw.carbsG) : null,
    raw.fatG !== undefined && raw.fatG !== null ? Number(raw.fatG) : null,
    raw.sodiumMg !== undefined && raw.sodiumMg !== null ? Number(raw.sodiumMg) : null,
  ]);
}

function normalizeHydrationForCompare(record: DailyDiaryRecord): string {
  const raw = record as Record<string, unknown>;
  const hydration = raw.hydration !== undefined ? raw.hydration : raw.hydrationMl;
  return JSON.stringify(canonicalizeValue(hydration ?? null));
}

/**
 * Pure comparison helper: checks whether two diary records carry identical content
 * (sorted entries, targets, and optional hydration), ignoring sync metadata, record IDs,
 * and JSON key ordering (such as Postgres jsonb key reordering).
 */
export function areDiaryPayloadsEqual(a: DailyDiaryRecord, b: DailyDiaryRecord): boolean {
  const entriesA = (a.entries ?? []).map(normalizeEntryForCompare).sort();
  const entriesB = (b.entries ?? []).map(normalizeEntryForCompare).sort();

  if (entriesA.length !== entriesB.length) return false;
  for (let i = 0; i < entriesA.length; i += 1) {
    if (entriesA[i] !== entriesB[i]) return false;
  }

  return (
    normalizeTargetsForCompare(a.targets) === normalizeTargetsForCompare(b.targets) &&
    normalizeHydrationForCompare(a) === normalizeHydrationForCompare(b)
  );
}

/**
 * Classifies local diary dates against fetched server rows without silently overwriting anything.
 */
export function planDiaryImport(
  localMap: Record<string, DailyDiaryRecord>,
  remoteMap: Record<string, DailyDiaryRecord>
): { toUpload: DailyDiaryRecord[]; conflicts: DiaryConflict[] } {
  const toUpload: DailyDiaryRecord[] = [];
  const conflicts: DiaryConflict[] = [];

  for (const [date, local] of Object.entries(localMap)) {
    if (local.entries.length === 0) continue;
    const remote = remoteMap[date];
    if (!remote) {
      toUpload.push({ ...local, date });
    } else if (!areDiaryPayloadsEqual(local, remote)) {
      conflicts.push({ date, local: { ...local, date }, remote: { ...remote, date } });
    }
  }

  conflicts.sort((a, b) => a.date.localeCompare(b.date));
  toUpload.sort((a, b) => a.date.localeCompare(b.date));
  return { toUpload, conflicts };
}

/**
 * Fetches all diary rows for the signed-in user (RLS enforces auth.uid() = user_id).
 */
export async function fetchAllRemoteDiaryRows(
  client: SupabaseClient
): Promise<Record<string, DailyDiaryRecord>> {
  const { data, error } = await client
    .from('diary_entries')
    .select('entry_date, payload, updated_at')
    .order('entry_date', { ascending: true });

  if (error) {
    throw error;
  }

  const map: Record<string, DailyDiaryRecord> = {};
  for (const row of (data ?? []) as RemoteDiaryRow[]) {
    if (row && isValidIsoDate(row.entry_date) && row.payload && Array.isArray(row.payload.entries)) {
      map[row.entry_date] = {
        ...row.payload,
        date: row.entry_date,
        updatedAt: row.payload.updatedAt ?? row.updated_at,
      };
    }
  }
  return map;
}

export async function fetchRemoteDiaryRowForDate(
  client: SupabaseClient,
  date: string
): Promise<DailyDiaryRecord | null> {
  const { data, error } = await client
    .from('diary_entries')
    .select('entry_date, payload, updated_at')
    .eq('entry_date', date)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) return null;
  const row = data as RemoteDiaryRow;
  if (!row.payload || !Array.isArray(row.payload.entries)) return null;
  return {
    ...row.payload,
    date: row.entry_date,
    updatedAt: row.payload.updatedAt ?? row.updated_at,
  };
}

/**
 * Upserts one day's diary payload into public.diary_entries on (user_id, entry_date).
 * NEVER sends user_id from the client — Postgres fills it from auth.uid().
 */
export async function upsertRemoteDiaryRow(
  client: SupabaseClient,
  date: string,
  payload: DailyDiaryRecord
): Promise<void> {
  const cleanPayload: DailyDiaryRecord = {
    date,
    entries: payload.entries,
    ...(payload.targets ? { targets: payload.targets } : {}),
    updatedAt: payload.updatedAt,
  };

  const { error } = await client
    .from('diary_entries')
    .upsert(
      {
        entry_date: date,
        payload: cleanPayload,
        updated_at: payload.updatedAt,
      },
      { onConflict: 'user_id,entry_date' }
    );

  if (error) {
    throw error;
  }
}

/**
 * Deletes all diary rows belonging to the currently signed-in user (enforced by RLS).
 */
export async function deleteAllRemoteDiaryRows(client: SupabaseClient): Promise<void> {
  const { error } = await client
    .from('diary_entries')
    .delete()
    .gte('entry_date', '0001-01-01');

  if (error) {
    throw error;
  }
}

export function buildDiaryExportJson(
  recordsByDate: Record<string, DailyDiaryRecord>,
  exportedAt = new Date().toISOString()
): string {
  const sortedDates = Object.keys(recordsByDate).sort();
  const days = sortedDates.map((date) => recordsByDate[date]);
  return JSON.stringify(
    {
      application: 'MIZANUTRA',
      exportVersion: 1,
      exportedAt,
      dayCount: days.length,
      diaryEntries: days,
    },
    null,
    2
  );
}
