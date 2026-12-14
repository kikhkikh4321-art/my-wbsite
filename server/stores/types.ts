import type {
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  AuthRole,
  DailyDiaryRecord,
  EncyclopediaRecordOverride,
  FoodItem,
} from '../../src/types/nutrition.ts';

export interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  role: AuthRole;
  passwordHash: string;
  createdAt: string;
  emailVerified?: boolean;
  verificationTokenHash?: string | null;
  verificationExpiresAt?: number | null;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: number | null;
  totpSecret?: string | null;
  totpEnabled?: boolean;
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
  diaries: Record<string, DailyDiaryRecord>;
  auditLog: AdminAuditEntry[];
}

export type StoreDriver = 'sqlite';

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
    diaries: {},
    auditLog: [],
  };
}

export function normalizeDatabase(raw: Partial<ServerDatabase> | null | undefined): ServerDatabase {
  const now = Date.now();
  const revokedTokens = Array.isArray(raw?.revokedTokens)
    ? raw.revokedTokens.filter(
        (r) => r && typeof r.jti === 'string' && typeof r.exp === 'number' && r.exp >= now
      )
    : [];
  return {
    version: 1,
    users: Array.isArray(raw?.users) ? raw.users : [],
    revokedTokens,
    adminDishes: Array.isArray(raw?.adminDishes) ? raw.adminDishes : [],
    adminFoods: Array.isArray(raw?.adminFoods) ? raw.adminFoods : [],
    approvalOverrides:
      raw?.approvalOverrides && typeof raw.approvalOverrides === 'object'
        ? raw.approvalOverrides
        : {},
    recordOverrides:
      raw?.recordOverrides && typeof raw.recordOverrides === 'object'
        ? raw.recordOverrides
        : {},
    diaries: raw?.diaries && typeof raw.diaries === 'object' ? raw.diaries : {},
    auditLog: Array.isArray(raw?.auditLog) ? raw.auditLog : [],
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
  createExplicitBackup(actorEmail: string): BackupArtifact;
  healthCheck(): Promise<StoreHealthResult>;
  close(): Promise<void>;
}
