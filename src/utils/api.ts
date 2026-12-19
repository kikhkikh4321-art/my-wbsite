import type {
  DiseaseFoodGroup,
  DiseaseGuide,
  DiseaseGuideApprovalState,
  DiseaseGuideItem,
  DiseaseGuideLevel,
  DiseaseGuideOverride,
} from '../types/diseaseGuides';
import type {
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  AssumedRecipe,
  AuthStatusInfo,
  AuthUser,
  DailyDiaryRecord,
  EncyclopediaRecordOverride,
  FeedbackCategory,
  FeedbackReport,
  FeedbackStatus,
  FoodItem,
  LocalizedText,
  NullableNutrientProfile,
  NutrientRangeMap,
  NutritionDataOrigin,
  ReviewRecord,
  SaltAssumption,
  SourceMetadata,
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
  const looksLikeHtml = /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(text);
  let data: unknown = {};
  let parsedAsJson = false;
  if (text && !looksLikeHtml) {
    try {
      data = JSON.parse(text);
      parsedAsJson = true;
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    const obj =
      parsedAsJson && data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
    const serverMsg = typeof obj.error === 'string' ? obj.error.trim() : '';
    const serverCode = typeof obj.code === 'string' ? obj.code : undefined;
    throw new ApiError(res.status, serverMsg, serverCode);
  }
  if (looksLikeHtml || (text && !parsedAsJson)) {
    throw new ApiError(res.status, '', 'API_NOT_FOUND');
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

export async function loginAdminCredentials(payload: {
  email: string;
  password: string;
  totpCode?: string;
  recoveryCode?: string;
}): Promise<AuthSessionPayload> {
  const res = await fetch('/api/auth/admin-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<AuthSessionPayload>(res);
}

export async function verifyEmailToken(token: string): Promise<GenericAuthNoticePayload> {
  const res = await fetch('/api/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  return parseJsonResponse<GenericAuthNoticePayload>(res);
}

export async function resendVerificationEmail(email: string): Promise<GenericAuthNoticePayload> {
  const res = await fetch('/api/auth/resend-verification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return parseJsonResponse<GenericAuthNoticePayload>(res);
}

export async function requestPasswordReset(email: string): Promise<GenericAuthNoticePayload> {
  const res = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return parseJsonResponse<GenericAuthNoticePayload>(res);
}

export async function confirmPasswordReset(
  token: string,
  newPassword: string
): Promise<GenericAuthNoticePayload> {
  const res = await fetch('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, newPassword }),
  });
  return parseJsonResponse<GenericAuthNoticePayload>(res);
}

export async function setupAdminTotp(
  token: string
): Promise<{ secret: string; otpauthUri: string }> {
  const res = await fetch('/api/admin/totp/setup', {
    method: 'POST',
    headers: authHeaders(token),
  });
  return parseJsonResponse(res);
}

export async function enableAdminTotp(
  token: string,
  code: string
): Promise<{ enabled: boolean; recoveryCodes: string[] }> {
  const res = await fetch('/api/admin/totp/enable', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ code }),
  });
  return parseJsonResponse(res);
}

export async function disableAdminTotp(
  token: string,
  payload: { password: string; code?: string; recoveryCode?: string }
): Promise<{ enabled: boolean }> {
  const res = await fetch('/api/admin/totp/disable', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function exportMyAccountData(
  token: string,
  format: 'json' | 'csv' = 'json'
): Promise<string> {
  const res = await fetch(`/api/auth/export?format=${format}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    let msg = 'Export could not be completed.';
    let code: string | undefined;
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      if (typeof obj.error === 'string') msg = obj.error;
      if (typeof obj.code === 'string') code = obj.code;
    } catch {
      if (text) msg = text;
    }
    throw new ApiError(res.status, msg, code);
  }
  return res.text();
}

export async function deleteMyAccount(
  token: string,
  password: string
): Promise<{ ok: boolean; deleted: boolean }> {
  const res = await fetch('/api/auth/account', {
    method: 'DELETE',
    headers: authHeaders(token),
    body: JSON.stringify({ password }),
  });
  return parseJsonResponse(res);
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
    provisionalPer100g?: Partial<NullableNutrientProfile>;
    nutrientRanges?: NutrientRangeMap;
    servingSizeG?: number;
    sourceRef?: string;
    sourceUrl?: string;
    source?: SourceMetadata;
    assumedRecipe?: AssumedRecipe;
    saltAssumption?: SaltAssumption;
    specification?: LocalizedText;
    specificationConfirmed?: boolean;
    dataOrigin?: NutritionDataOrigin;
    review?: ReviewRecord | null;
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
    const text = await res.text();
    let msg = 'Export could not be completed.';
    let code: string | undefined;
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      if (typeof obj.error === 'string') msg = obj.error;
      if (typeof obj.code === 'string') code = obj.code;
    } catch {
      if (text) msg = text;
    }
    throw new ApiError(res.status, msg, code);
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

export async function submitPublicFeedback(payload: {
  recordKey?: string | null;
  category: FeedbackCategory;
  message: string;
  suggestedSourceUrl?: string | null;
  contactEmail?: string | null;
}): Promise<{ report: { id: string; status: FeedbackStatus; createdAt: string } }> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function fetchAdminFeedback(
  token: string
): Promise<{ feedbackReports: FeedbackReport[] }> {
  const res = await fetch('/api/admin/feedback', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return parseJsonResponse(res);
}

export async function updateAdminFeedback(
  token: string,
  id: string,
  payload: { status: FeedbackStatus; adminNotes?: string | null }
): Promise<{
  report: FeedbackReport;
  feedbackReports: FeedbackReport[];
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(`/api/admin/feedback/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export interface PublicConditionsPayload {
  guides: DiseaseGuide[];
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  diseaseGuideApprovals: Record<string, DiseaseGuideApprovalState>;
}

export interface AdminConditionsPayload extends PublicConditionsPayload {
  auditLog: AdminAuditEntry[];
}

export async function fetchPublicConditions(): Promise<PublicConditionsPayload> {
  const res = await fetch('/api/conditions/public', { cache: 'default' });
  return parseJsonResponse<PublicConditionsPayload>(res);
}

export async function fetchAdminConditions(token: string): Promise<AdminConditionsPayload> {
  const res = await fetch('/api/admin/conditions', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return parseJsonResponse<AdminConditionsPayload>(res);
}

export async function patchAdminConditionGuide(
  token: string,
  guideId: string,
  payload: {
    summary?: LocalizedText;
    generalTips?: LocalizedText[];
    ramadanNote?: LocalizedText | null;
    whenToSeeADoctor?: LocalizedText;
    archived?: boolean;
    approvalStatus?: DiseaseGuideApprovalState;
  }
): Promise<{
  guide: DiseaseGuide;
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  diseaseGuideApprovals: Record<string, DiseaseGuideApprovalState>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(`/api/admin/conditions/${encodeURIComponent(guideId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function addAdminConditionItem(
  token: string,
  guideId: string,
  payload: {
    id?: string;
    variantId?: string;
    level: DiseaseGuideLevel;
    foodGroup: DiseaseFoodGroup;
    label: LocalizedText;
    foodId?: string | null;
    dishId?: string | null;
    reason: LocalizedText;
    portionNote?: LocalizedText | null;
    confidence?: 'standard' | 'individualize';
  }
): Promise<{
  item: DiseaseGuideItem;
  guide: DiseaseGuide;
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(`/api/admin/conditions/${encodeURIComponent(guideId)}/items`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function patchAdminConditionItem(
  token: string,
  guideId: string,
  itemId: string,
  payload: {
    variantId?: string;
    level?: DiseaseGuideLevel;
    foodGroup?: DiseaseFoodGroup;
    label?: LocalizedText;
    foodId?: string | null;
    dishId?: string | null;
    reason?: LocalizedText;
    portionNote?: LocalizedText | null;
    confidence?: 'standard' | 'individualize';
    archived?: boolean;
    justification?: string;
  }
): Promise<{
  item: DiseaseGuideItem;
  guide: DiseaseGuide;
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(
    `/api/admin/conditions/${encodeURIComponent(guideId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    }
  );
  return parseJsonResponse(res);
}

export async function deleteAdminConditionItem(
  token: string,
  guideId: string,
  itemId: string,
  variantId?: string
): Promise<{
  guide: DiseaseGuide;
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const qs = variantId ? `?variantId=${encodeURIComponent(variantId)}` : '';
  const res = await fetch(
    `/api/admin/conditions/${encodeURIComponent(guideId)}/items/${encodeURIComponent(itemId)}${qs}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return parseJsonResponse(res);
}

export async function reviewAdminConditionGuide(
  token: string,
  guideId: string,
  payload: { action: 'sign_off' | 'clear'; notes?: string }
): Promise<{
  guide: DiseaseGuide;
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(`/api/admin/conditions/${encodeURIComponent(guideId)}/review`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function verifyAdminConditionSource(
  token: string,
  guideId: string,
  sourceIndex: number,
  verified: boolean
): Promise<{
  guide: DiseaseGuide;
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(
    `/api/admin/conditions/${encodeURIComponent(guideId)}/sources/${sourceIndex}`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ verified }),
    }
  );
  return parseJsonResponse(res);
}

export async function resolveAdminLegacyConditionOverride(
  token: string,
  guideId: string,
  legacyKey: string
): Promise<{
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch(
    `/api/admin/conditions/${encodeURIComponent(guideId)}/legacy-overrides/${encodeURIComponent(
      legacyKey
    )}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return parseJsonResponse(res);
}

export async function downloadAdminConditionsCsv(token: string): Promise<string> {
  const res = await fetch('/api/admin/conditions/csv', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new ApiError(res.status, 'Conditions CSV export failed.');
  }
  return res.text();
}

export async function importAdminConditionsCsv(
  token: string,
  csvText: string,
  justification?: string
): Promise<{
  importedCount: number;
  updatedCount: number;
  skippedRelaxations: number;
  errors: string[];
  guides: DiseaseGuide[];
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  auditLog: AdminAuditEntry[];
}> {
  const res = await fetch('/api/admin/conditions/import-csv', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ csvText, ...(justification ? { justification } : {}) }),
  });
  return parseJsonResponse(res);
}

