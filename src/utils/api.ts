import type {
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  AuthStatusInfo,
  AuthUser,
  DailyDiaryRecord,
  EncyclopediaRecordOverride,
  FoodItem,
  NullableNutrientProfile,
  NutritionDataOrigin,
} from '../types/nutrition';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
    throw new ApiError(
      res.status,
      typeof obj.error === 'string' ? obj.error : 'Unable to complete the request.',
      typeof obj.code === 'string' ? obj.code : undefined
    );
  }
  return data as T;
}

function authHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export interface PublicEncyclopediaPayload {
  publishedDishes: AlgerianDish[];
  publishedFoods: FoodItem[];
  approvalOverrides: Record<string, ApprovalStatus>;
  recordOverrides: Record<string, EncyclopediaRecordOverride>;
}

export interface AdminStatePayload {
  adminDishes: AlgerianDish[];
  adminFoods: FoodItem[];
  approvalOverrides: Record<string, ApprovalStatus>;
  recordOverrides: Record<string, EncyclopediaRecordOverride>;
  auditLog: AdminAuditEntry[];
}

export interface AuthSessionPayload {
  token: string;
  user: AuthUser;
}

export interface GenericAuthNoticePayload {
  ok: boolean;
  message: string;
}

export async function fetchPublicEncyclopedia(): Promise<PublicEncyclopediaPayload> {
  const res = await fetch('/api/encyclopedia/public', { cache: 'default' });
  return parseJsonResponse<PublicEncyclopediaPayload>(res);
}

export async function fetchAuthStatus(token: string | null): Promise<AuthStatusInfo> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch('/api/auth/status', { headers, cache: 'no-store' });
  return parseJsonResponse<AuthStatusInfo>(res);
}

export async function loginWithEmail(email: string, password: string): Promise<AuthSessionPayload> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJsonResponse<AuthSessionPayload>(res);
}

export async function registerStandardUser(
  email: string,
  displayName: string,
  password: string
): Promise<GenericAuthNoticePayload> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, displayName, password }),
  });
  return parseJsonResponse<GenericAuthNoticePayload>(res);
}

export async function loginAdminPasscode(passcode: string): Promise<AuthSessionPayload> {
  const res = await fetch('/api/auth/admin-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  return parseJsonResponse<AuthSessionPayload>(res);
}

export async function logoutSession(token: string | null): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  });
}

export async function fetchDailyDiary(
  token: string,
  date: string
): Promise<{ diary: DailyDiaryRecord | null }> {
  const res = await fetch(`/api/diary?date=${encodeURIComponent(date)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return parseJsonResponse(res);
}

export async function saveDailyDiary(
  token: string,
  payload: Omit<DailyDiaryRecord, 'updatedAt'>
): Promise<{ diary: DailyDiaryRecord }> {
  const res = await fetch('/api/diary', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function fetchAdminState(token: string): Promise<AdminStatePayload> {
  const res = await fetch('/api/admin/state', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return parseJsonResponse<AdminStatePayload>(res);
}

export async function createAdminDish(
  token: string,
  dish: AlgerianDish
): Promise<{ dish: AlgerianDish; adminDishes: AlgerianDish[]; auditLog: AdminAuditEntry[] }> {
  const res = await fetch('/api/admin/dishes', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(dish),
  });
  return parseJsonResponse(res);
}

export async function createAdminFood(
  token: string,
  food: FoodItem
): Promise<{ food: FoodItem; adminFoods: FoodItem[]; auditLog: AdminAuditEntry[] }> {
  const res = await fetch('/api/admin/foods', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(food),
  });
  return parseJsonResponse(res);
}

export async function importAdminCsv(
  token: string,
  csvText: string
): Promise<{
  importedCount: number;
  skippedDuplicates: { name: string; reason: string }[];
  errors: string[];
  adminFoods: FoodItem[];
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch('/api/admin/import-csv', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ csvText }),
  });
  return parseJsonResponse(res);
}

export async function updateRecordNutrition(
  token: string,
  kind: 'dish' | 'food',
  id: string,
  payload: {
    per100g?: Partial<NullableNutrientProfile>;
    servingSizeG?: number;
    sourceRef?: string;
    dataOrigin?: NutritionDataOrigin;
    reviewedAt?: string;
    reviewedBy?: string;
  }
): Promise<{
  recordOverrides: Record<string, EncyclopediaRecordOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(`/api/admin/records/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function updateApprovalStatus(
  token: string,
  key: string,
  status: ApprovalStatus
): Promise<{
  approvalOverrides: Record<string, ApprovalStatus>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch('/api/admin/approvals', {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ key, status }),
  });
  return parseJsonResponse(res);
}

export async function deleteAdminCustomRecord(
  token: string,
  kind: 'dish' | 'food',
  id: string
): Promise<AdminStatePayload> {
  const res = await fetch(`/api/admin/records/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse<AdminStatePayload>(res);
}

export async function downloadAdminCsvExport(token: string): Promise<string> {
  const res = await fetch('/api/admin/export-csv', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new ApiError(res.status, msg || 'Export could not be completed.');
  }
  return res.text();
}

export async function triggerServerBackup(
  token: string
): Promise<{ backup: { filename: string; createdAt: string; bytes: number }; auditLog: AdminAuditEntry[] }> {
  const res = await fetch('/api/admin/backup', {
    method: 'POST',
    headers: authHeaders(token),
  });
  return parseJsonResponse(res);
}
