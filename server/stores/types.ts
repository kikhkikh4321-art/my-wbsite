import type {
  DiseaseGuideApprovalState,
  DiseaseGuideOverride,
} from '../../src/types/diseaseGuides.ts';
import type {
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  AuthRole,
  DailyDiaryRecord,
  EncyclopediaRecordOverride,
  FeedbackReport,
  FoodItem,
} from '../../src/types/nutrition.ts';

export interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  role: AuthRole;
  reviewerId?: string | null;
  passwordHash: string;
  createdAt: string;
  emailVerified?: boolean;
  verificationTokenHash?: string | null;
  verificationExpiresAt?: number | null;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: number | null;
  totpSecret?: string | null;
  totpEnabled?: boolean;
  totpRecoveryHashes?: string[];
}

export interface RevokedTokenRecord {
  jti: string;
  exp: number;
}

export interface ServerDatabase {
  version: 1;
  users: StoredUser[];
  revokedTokens: RevokedTokenRecord[];
  adminDishes: AlgerianDish[];
  adminFoods: FoodItem[];
  approvalOverrides: Record<string, ApprovalStatus>;
  recordOverrides: Record<string, EncyclopediaRecordOverride>;
  diseaseGuideOverrides: Record<string, DiseaseGuideOverride>;
  diseaseGuideApprovals: Record<string, DiseaseGuideApprovalState>;
  diaries: Record<string, DailyDiaryRecord>;
  auditLog: AdminAuditEntry[];
  feedbackReports: FeedbackReport[];
}

export type StoreDriver = 'sqlite' | 'postgres';

export interface StoreHealthResult {
  ok: boolean;
  driver: StoreDriver;
  latencyMs: number;
  details?: string;
}

export interface BackupArtifact {
  filename: string;
  createdAt: string;
  bytes: number;
}

export const MAX_AUDIT_LOG_ENTRIES = 500;

export function createEmptyDatabase(): ServerDatabase {
  return {
    version: 1,
    users: [],
    revokedTokens: [],
    adminDishes: [],
    adminFoods: [],
    approvalOverrides: {},
    recordOverrides: {},
    diseaseGuideOverrides: {},
    diseaseGuideApprovals: {},
    diaries: {},
    auditLog: [],
    feedbackReports: [],
  };
}

function stripLegacyRecordFields<T>(item: T): T {
  if (!item || typeof item !== 'object') return item;
  const copy = { ...(item as Record<string, unknown>) };
  delete copy.reviewedAt;
  delete copy.reviewedBy;
  delete copy.conditionNotes;
  return copy as T;
}

export function normalizeDatabase(raw: Partial<ServerDatabase> | null | undefined): ServerDatabase {
  const now = Date.now();
  const revokedTokens = Array.isArray(raw?.revokedTokens)
    ? raw.revokedTokens.filter(
        (r) => r && typeof r.jti === 'string' && typeof r.exp === 'number' && r.exp >= now
      )
    : [];
  const rawOverrides =
    raw?.recordOverrides && typeof raw.recordOverrides === 'object' ? raw.recordOverrides : {};
  const recordOverrides: Record<string, EncyclopediaRecordOverride> = {};
  for (const [key, val] of Object.entries(rawOverrides)) {
    if (val && typeof val === 'object') {
      recordOverrides[key] = stripLegacyRecordFields(val);
    }
  }
  const diseaseGuideOverrides =
    raw?.diseaseGuideOverrides && typeof raw.diseaseGuideOverrides === 'object'
      ? raw.diseaseGuideOverrides
      : {};
  const diseaseGuideApprovals =
    raw?.diseaseGuideApprovals && typeof raw.diseaseGuideApprovals === 'object'
      ? raw.diseaseGuideApprovals
      : {};
  return {
    version: 1,
    users: Array.isArray(raw?.users) ? raw.users : [],
    revokedTokens,
    adminDishes: Array.isArray(raw?.adminDishes)
      ? raw.adminDishes.map(stripLegacyRecordFields)
      : [],
    adminFoods: Array.isArray(raw?.adminFoods)
      ? raw.adminFoods.map(stripLegacyRecordFields)
      : [],
    approvalOverrides:
      raw?.approvalOverrides && typeof raw.approvalOverrides === 'object'
        ? raw.approvalOverrides
        : {},
    recordOverrides,
    diseaseGuideOverrides,
    diseaseGuideApprovals,
    diaries: raw?.diaries && typeof raw.diaries === 'object' ? raw.diaries : {},
    auditLog: Array.isArray(raw?.auditLog) ? raw.auditLog : [],
    feedbackReports: Array.isArray(raw?.feedbackReports) ? raw.feedbackReports : [],
  };
}

export interface DataStore {
  readonly driver: StoreDriver;
  init(): Promise<void>;
  read(): Readonly<ServerDatabase>;
  findUserById(id: string): StoredUser | undefined;
  findUserByEmail(email: string): StoredUser | undefined;
  snapshot(): ServerDatabase;
  mutate(fn: (draft: ServerDatabase) => void): Promise<Readonly<ServerDatabase>>;
  createExplicitBackup(actorEmail: string): BackupArtifact | Promise<BackupArtifact>;
  healthCheck(): Promise<StoreHealthResult>;
  close(): Promise<void>;
}
