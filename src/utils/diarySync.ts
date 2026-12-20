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

/**
 * Pure comparison helper: checks whether two diary records carry identical entries and targets.
 */
export function areDiaryPayloadsEqual(a: DailyDiaryRecord, b: DailyDiaryRecord): boolean {
  return (
    JSON.stringify(a.entries) === JSON.stringify(b.entries) &&
    JSON.stringify(a.targets ?? null) === JSON.stringify(b.targets ?? null)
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
