import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import type {
  DiseaseGuideApprovalState,
  DiseaseGuideOverride,
} from '../../src/types/diseaseGuides.ts';
import {
  DISEASE_GUIDE_MAP,
  migrateDiseaseGuideOverridesMap,
} from '../../src/data/diseaseGuides.ts';
import type {
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  DailyDiaryRecord,
  EncyclopediaRecordOverride,
  FeedbackReport,
  FoodItem,
} from '../../src/types/nutrition.ts';
import {
  createEmptyDatabase,
  MAX_AUDIT_LOG_ENTRIES,
  type BackupArtifact,
  type DataStore,
  type RevokedTokenRecord,
  type ServerDatabase,
  type StoreHealthResult,
  type StoredUser,
} from './types.ts';

const { Pool } = pg;

export interface PgQueryResult<T = Record<string, unknown>> {
  rows: T[];
}

export interface PgClientLike {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<PgQueryResult<T>>;
  release(): void;
}

export interface PgPoolLike {
  connect(): Promise<PgClientLike>;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<PgQueryResult<T>>;
  end(): Promise<void>;
}

export interface PostgresStoreOptions {
  ssl?: boolean | string | { rejectUnauthorized: boolean };
  backupDir?: string;
  pool?: PgPoolLike;
  maxConnections?: number;
}

export function resolvePostgresSsl(
  connectionString: string,
  explicitSsl?: boolean | string | { rejectUnauthorized: boolean }
): boolean | { rejectUnauthorized: boolean } | undefined {
  if (typeof explicitSsl === 'object') return explicitSsl;
  if (explicitSsl === false) return false;

  const rawFlag =
    typeof explicitSsl === 'string'
      ? explicitSsl
      : explicitSsl === true
        ? 'true'
        : process.env.DATABASE_SSL ?? process.env.PGSSLMODE ?? '';
  const normalized = rawFlag.trim().toLowerCase();

  if (normalized === 'false' || normalized === 'disable') {
    return false;
  }
  if (normalized === 'no-verify') {
    return { rejectUnauthorized: false };
  }
  if (normalized === 'true' || normalized === 'require' || normalized === 'verify-full') {
    const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false';
    return { rejectUnauthorized };
  }
  if (/[?&]sslmode=disable\b/i.test(connectionString)) {
    return false;
  }
  if (/[?&]sslmode=no-verify\b/i.test(connectionString)) {
    return { rejectUnauthorized: false };
  }
  if (/[?&](sslmode=require|ssl=true)\b/i.test(connectionString)) {
    const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false';
    return { rejectUnauthorized };
  }
  return undefined;
}

function parseJsonValue<T>(raw: unknown): T {
  if (typeof raw === 'string') {
    return JSON.parse(raw) as T;
  }
  return raw as T;
}

function stripLegacyFields<T>(rec: T): { clean: T; stripped: boolean } {
  if (!rec || typeof rec !== 'object') return { clean: rec, stripped: false };
  const obj = rec as Record<string, unknown>;
  const stripped = 'reviewedAt' in obj || 'reviewedBy' in obj || 'conditionNotes' in obj;
  if (!stripped) return { clean: rec, stripped: false };
  const copy = { ...obj };
  delete copy.reviewedAt;
  delete copy.reviewedBy;
  delete copy.conditionNotes;
  return { clean: copy as T, stripped: true };
}

const POSTGRES_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS users (
    seq INTEGER NOT NULL,
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_token_hash TEXT,
    verification_expires_at BIGINT,
    password_reset_token_hash TEXT,
    password_reset_expires_at BIGINT,
    totp_secret TEXT,
    totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    totp_recovery_hashes_json JSONB,
    reviewer_id TEXT
  );

  ALTER TABLE users ADD COLUMN IF NOT EXISTS reviewer_id TEXT;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_recovery_hashes_json JSONB;
  CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

  CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    exp BIGINT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_dishes (
    seq INTEGER PRIMARY KEY,
    id TEXT UNIQUE NOT NULL,
    data_json JSONB NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_foods (
    seq INTEGER PRIMARY KEY,
    id TEXT UNIQUE NOT NULL,
    data_json JSONB NOT NULL
  );

  CREATE TABLE IF NOT EXISTS approval_overrides (
    record_key TEXT PRIMARY KEY,
    status TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS record_overrides (
    record_key TEXT PRIMARY KEY,
    data_json JSONB NOT NULL
  );

  CREATE TABLE IF NOT EXISTS diaries (
    diary_key TEXT PRIMARY KEY,
    data_json JSONB NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    seq INTEGER PRIMARY KEY,
    id TEXT UNIQUE NOT NULL,
    at TEXT NOT NULL,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_archive (
    seq BIGSERIAL PRIMARY KEY,
    id TEXT NOT NULL,
    at TEXT NOT NULL,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS feedback_reports (
    seq INTEGER PRIMARY KEY,
    id TEXT UNIQUE NOT NULL,
    record_key TEXT,
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    suggested_source_url TEXT,
    contact_email TEXT,
    status TEXT NOT NULL,
    admin_notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS disease_guide_overrides (
    guide_id TEXT PRIMARY KEY,
    data_json JSONB NOT NULL
  );

  CREATE TABLE IF NOT EXISTS disease_guide_approvals (
    guide_id TEXT PRIMARY KEY,
    status TEXT NOT NULL
  );
`;

export class PostgresDataStore implements DataStore {
  public readonly driver = 'postgres' as const;
  private readonly pool: PgPoolLike;
  private readonly backupsDir: string;
  private db: ServerDatabase = createEmptyDatabase();
  private usersById = new Map<string, StoredUser>();
  private usersByEmail = new Map<string, StoredUser>();
  private writeQueue: Promise<unknown> = Promise.resolve();
  private initPromise: Promise<void> | null = null;
  private initialized = false;

  constructor(connectionString: string, options: PostgresStoreOptions = {}) {
    if (!options.pool && !connectionString.trim()) {
      throw new Error('DATABASE_URL is required to initialize PostgresDataStore.');
    }
    this.backupsDir = path.resolve(
      options.backupDir ?? process.env.BACKUP_DIR ?? path.join(process.cwd(), '.data', 'backups')
    );

    if (options.pool) {
      this.pool = options.pool;
    } else {
      const ssl = resolvePostgresSsl(connectionString, options.ssl);
      this.pool = new Pool({
        connectionString,
        ssl,
        max: options.maxConnections ?? 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
      }) as unknown as PgPoolLike;
    }
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) {
      await this.initPromise;
      return;
    }

    this.initPromise = (async () => {
      const client = await this.pool.connect();
      try {
        await client.query(POSTGRES_SCHEMA_SQL);
        await client.query(
          'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
          [1]
        );
        const loaded = await this.loadFromPostgres(client);
        this.db = loaded.db;
        await client.query(
          'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
          [2]
        );
        await client.query(
          'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
          [3]
        );
        if (loaded.needsLegacyCleanup) {
          await this.persistSnapshot(this.db, []);
        }
        this.rebuildUserIndexes();
        this.initialized = true;
      } finally {
        client.release();
      }
    })();

    try {
      await this.initPromise;
    } catch (err) {
      this.initPromise = null;
      throw err;
    }
  }

  private rebuildUserIndexes(): void {
    this.usersById.clear();
    this.usersByEmail.clear();
    for (const user of this.db.users) {
      this.usersById.set(user.id, user);
      this.usersByEmail.set(user.email.trim().toLowerCase(), user);
    }
  }

  private async loadFromPostgres(
    client: PgClientLike
  ): Promise<{ db: ServerDatabase; needsLegacyCleanup: boolean }> {
    const now = Date.now();

    const userRes = await client.query<Record<string, unknown>>(
      `SELECT id, email, display_name, role, reviewer_id, password_hash, created_at, email_verified,
              verification_token_hash, verification_expires_at,
              password_reset_token_hash, password_reset_expires_at,
              totp_secret, totp_enabled, totp_recovery_hashes_json
       FROM users ORDER BY seq ASC`
    );
    const users: StoredUser[] = userRes.rows.map((row) => {
      let totpRecoveryHashes: string[] = [];
      if (row.totp_recovery_hashes_json) {
        const parsed = parseJsonValue<unknown>(row.totp_recovery_hashes_json);
        if (Array.isArray(parsed)) {
          totpRecoveryHashes = parsed.filter((x): x is string => typeof x === 'string');
        }
      }
      return {
        id: String(row.id),
        email: String(row.email),
        displayName: String(row.display_name),
        role: row.role === 'admin' ? 'admin' : 'user',
        reviewerId:
          row.reviewer_id === null || row.reviewer_id === undefined ? null : String(row.reviewer_id),
        passwordHash: String(row.password_hash),
        createdAt: String(row.created_at),
        emailVerified: Boolean(row.email_verified),
        verificationTokenHash:
          row.verification_token_hash === null || row.verification_token_hash === undefined
            ? null
            : String(row.verification_token_hash),
        verificationExpiresAt:
          row.verification_expires_at !== null && row.verification_expires_at !== undefined
            ? Number(row.verification_expires_at)
            : null,
        passwordResetTokenHash:
          row.password_reset_token_hash === null || row.password_reset_token_hash === undefined
            ? null
            : String(row.password_reset_token_hash),
        passwordResetExpiresAt:
          row.password_reset_expires_at !== null && row.password_reset_expires_at !== undefined
            ? Number(row.password_reset_expires_at)
            : null,
        totpSecret:
          row.totp_secret === null || row.totp_secret === undefined ? null : String(row.totp_secret),
        totpEnabled: Boolean(row.totp_enabled),
        totpRecoveryHashes,
      };
    });

    const revokedRes = await client.query<{ jti: string; exp: string | number }>(
      'SELECT jti, exp FROM revoked_tokens WHERE exp >= $1',
      [now]
    );
    const revokedTokens: RevokedTokenRecord[] = revokedRes.rows.map((r) => ({
      jti: String(r.jti),
      exp: Number(r.exp),
    }));

    let needsLegacyCleanup = false;
    const cleanRow = <T>(val: T): T => {
      const { clean, stripped } = stripLegacyFields(val);
      if (stripped) needsLegacyCleanup = true;
      return clean;
    };

    const dishRes = await client.query<{ data_json: unknown }>(
      'SELECT data_json FROM admin_dishes ORDER BY seq ASC'
    );
    const adminDishes = dishRes.rows.map((r) =>
      cleanRow(parseJsonValue<AlgerianDish>(r.data_json))
    );

    const foodRes = await client.query<{ data_json: unknown }>(
      'SELECT data_json FROM admin_foods ORDER BY seq ASC'
    );
    const adminFoods = foodRes.rows.map((r) =>
      cleanRow(parseJsonValue<FoodItem>(r.data_json))
    );

    const approvalRes = await client.query<{ record_key: string; status: ApprovalStatus }>(
      'SELECT record_key, status FROM approval_overrides'
    );
    const approvalOverrides: Record<string, ApprovalStatus> = {};
    for (const r of approvalRes.rows) {
      approvalOverrides[r.record_key] = r.status;
    }

    const overrideRes = await client.query<{ record_key: string; data_json: unknown }>(
      'SELECT record_key, data_json FROM record_overrides'
    );
    const recordOverrides: Record<string, EncyclopediaRecordOverride> = {};
    for (const r of overrideRes.rows) {
      recordOverrides[r.record_key] = cleanRow(
        parseJsonValue<EncyclopediaRecordOverride>(r.data_json)
      );
    }

    const diaryRes = await client.query<{ diary_key: string; data_json: unknown }>(
      'SELECT diary_key, data_json FROM diaries'
    );
    const diaries: Record<string, DailyDiaryRecord> = {};
    for (const r of diaryRes.rows) {
      diaries[r.diary_key] = parseJsonValue<DailyDiaryRecord>(r.data_json);
    }

    const auditRes = await client.query<Record<string, unknown>>(
      'SELECT id, at, actor_email, action, target FROM audit_log ORDER BY seq ASC'
    );
    const auditLog: AdminAuditEntry[] = auditRes.rows.map((r) => ({
      id: String(r.id),
      at: String(r.at),
      actorEmail: String(r.actor_email),
      action: String(r.action),
      target: String(r.target),
    }));

    const feedbackRes = await client.query<Record<string, unknown>>(
      `SELECT id, record_key, category, message, suggested_source_url, contact_email, status, admin_notes, created_at, updated_at
       FROM feedback_reports ORDER BY seq ASC`
    );
    const feedbackReports: FeedbackReport[] = feedbackRes.rows.map((r) => ({
      id: String(r.id),
      recordKey: r.record_key === null || r.record_key === undefined ? null : String(r.record_key),
      category: String(r.category) as FeedbackReport['category'],
      message: String(r.message),
      suggestedSourceUrl:
        r.suggested_source_url === null || r.suggested_source_url === undefined
          ? null
          : String(r.suggested_source_url),
      contactEmail:
        r.contact_email === null || r.contact_email === undefined ? null : String(r.contact_email),
      status: String(r.status) as FeedbackReport['status'],
      adminNotes:
        r.admin_notes === null || r.admin_notes === undefined ? null : String(r.admin_notes),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));

    const guideOverrideRes = await client.query<{ guide_id: string; data_json: unknown }>(
      'SELECT guide_id, data_json FROM disease_guide_overrides'
    );
    const rawGuideOverrides: Record<string, DiseaseGuideOverride> = {};
    for (const r of guideOverrideRes.rows) {
      rawGuideOverrides[r.guide_id] = parseJsonValue<DiseaseGuideOverride>(r.data_json);
    }
    const migratedGuideOverrides = migrateDiseaseGuideOverridesMap(
      rawGuideOverrides,
      DISEASE_GUIDE_MAP
    );
    if (migratedGuideOverrides.migrated) {
      needsLegacyCleanup = true;
    }
    for (const group of migratedGuideOverrides.quarantinedByGuide) {
      for (const entry of group.entries) {
        auditLog.unshift({
          id: crypto.randomUUID(),
          at: entry.detectedAt,
          actorEmail: 'system-migration',
          action: 'LEGACY_OVERRIDE_QUARANTINED',
          target: `condition:${group.guideId}:${entry.legacyKey} (${entry.reason})`,
        });
      }
    }
    const diseaseGuideOverrides = migratedGuideOverrides.overrides;

    const guideApprovalRes = await client.query<{
      guide_id: string;
      status: DiseaseGuideApprovalState;
    }>('SELECT guide_id, status FROM disease_guide_approvals');
    const diseaseGuideApprovals: Record<string, DiseaseGuideApprovalState> = {};
    for (const r of guideApprovalRes.rows) {
      diseaseGuideApprovals[r.guide_id] = r.status;
    }

    return {
      db: {
        version: 1,
        users,
        revokedTokens,
        adminDishes,
        adminFoods,
        approvalOverrides,
        recordOverrides,
        diseaseGuideOverrides,
        diseaseGuideApprovals,
        diaries,
        auditLog,
        feedbackReports,
      },
      needsLegacyCleanup,
    };
  }

  private async persistSnapshot(
    draft: ServerDatabase,
    overflowAudit: AdminAuditEntry[]
  ): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM users');
      await client.query('DELETE FROM revoked_tokens');
      await client.query('DELETE FROM admin_dishes');
      await client.query('DELETE FROM admin_foods');
      await client.query('DELETE FROM approval_overrides');
      await client.query('DELETE FROM record_overrides');
      await client.query('DELETE FROM disease_guide_overrides');
      await client.query('DELETE FROM disease_guide_approvals');
      await client.query('DELETE FROM diaries');
      await client.query('DELETE FROM audit_log');
      await client.query('DELETE FROM feedback_reports');

      for (let idx = 0; idx < draft.users.length; idx++) {
        const u = draft.users[idx];
        await client.query(
          `INSERT INTO users (
            seq, id, email, display_name, role, reviewer_id, password_hash, created_at, email_verified,
            verification_token_hash, verification_expires_at,
            password_reset_token_hash, password_reset_expires_at,
            totp_secret, totp_enabled, totp_recovery_hashes_json
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::jsonb)`,
          [
            idx,
            u.id,
            u.email,
            u.displayName,
            u.role,
            u.reviewerId ?? null,
            u.passwordHash,
            u.createdAt,
            Boolean(u.emailVerified),
            u.verificationTokenHash ?? null,
            u.verificationExpiresAt ?? null,
            u.passwordResetTokenHash ?? null,
            u.passwordResetExpiresAt ?? null,
            u.totpSecret ?? null,
            Boolean(u.totpEnabled),
            JSON.stringify(u.totpRecoveryHashes ?? []),
          ]
        );
      }

      for (const r of draft.revokedTokens) {
        await client.query('INSERT INTO revoked_tokens (jti, exp) VALUES ($1, $2)', [r.jti, r.exp]);
      }

      for (let idx = 0; idx < draft.adminDishes.length; idx++) {
        const d = draft.adminDishes[idx];
        await client.query(
          'INSERT INTO admin_dishes (seq, id, data_json) VALUES ($1, $2, $3::jsonb)',
          [idx, d.id, JSON.stringify(d)]
        );
      }

      for (let idx = 0; idx < draft.adminFoods.length; idx++) {
        const f = draft.adminFoods[idx];
        await client.query(
          'INSERT INTO admin_foods (seq, id, data_json) VALUES ($1, $2, $3::jsonb)',
          [idx, f.id, JSON.stringify(f)]
        );
      }

      for (const [k, status] of Object.entries(draft.approvalOverrides)) {
        await client.query(
          'INSERT INTO approval_overrides (record_key, status) VALUES ($1, $2)',
          [k, status]
        );
      }

      for (const [k, obj] of Object.entries(draft.recordOverrides)) {
        await client.query(
          'INSERT INTO record_overrides (record_key, data_json) VALUES ($1, $2::jsonb)',
          [k, JSON.stringify(obj)]
        );
      }

      for (const [k, rec] of Object.entries(draft.diaries)) {
        await client.query(
          'INSERT INTO diaries (diary_key, data_json, updated_at) VALUES ($1, $2::jsonb, $3)',
          [k, JSON.stringify(rec), rec.updatedAt]
        );
      }

      for (let idx = 0; idx < draft.auditLog.length; idx++) {
        const a = draft.auditLog[idx];
        await client.query(
          'INSERT INTO audit_log (seq, id, at, actor_email, action, target) VALUES ($1, $2, $3, $4, $5, $6)',
          [idx, a.id, a.at, a.actorEmail, a.action, a.target]
        );
      }

      for (const a of overflowAudit) {
        await client.query(
          'INSERT INTO audit_archive (id, at, actor_email, action, target) VALUES ($1, $2, $3, $4, $5)',
          [a.id, a.at, a.actorEmail, a.action, a.target]
        );
      }

      const cappedReports = draft.feedbackReports.slice(0, MAX_AUDIT_LOG_ENTRIES);
      for (let idx = 0; idx < cappedReports.length; idx++) {
        const fb = cappedReports[idx];
        await client.query(
          `INSERT INTO feedback_reports (
            seq, id, record_key, category, message, suggested_source_url, contact_email, status, admin_notes, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            idx,
            fb.id,
            fb.recordKey ?? null,
            fb.category,
            fb.message,
            fb.suggestedSourceUrl ?? null,
            fb.contactEmail ?? null,
            fb.status,
            fb.adminNotes ?? null,
            fb.createdAt,
            fb.updatedAt,
          ]
        );
      }

      for (const [gId, ov] of Object.entries(draft.diseaseGuideOverrides)) {
        await client.query(
          'INSERT INTO disease_guide_overrides (guide_id, data_json) VALUES ($1, $2::jsonb)',
          [gId, JSON.stringify(ov)]
        );
      }

      for (const [gId, st] of Object.entries(draft.diseaseGuideApprovals)) {
        await client.query(
          'INSERT INTO disease_guide_approvals (guide_id, status) VALUES ($1, $2)',
          [gId, st]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  public read(): Readonly<ServerDatabase> {
    return this.db;
  }

  public findUserById(id: string): StoredUser | undefined {
    return this.usersById.get(id);
  }

  public findUserByEmail(email: string): StoredUser | undefined {
    return this.usersByEmail.get(email.trim().toLowerCase());
  }

  public snapshot(): ServerDatabase {
    return structuredClone(this.db);
  }

  public mutate(fn: (draft: ServerDatabase) => void): Promise<Readonly<ServerDatabase>> {
    const next = this.writeQueue.then(async () => {
      if (!this.initialized) {
        await this.init();
      }
      const draft = structuredClone(this.db);
      fn(draft);
      const now = Date.now();
      draft.revokedTokens = draft.revokedTokens.filter((r) => r.exp >= now);
      let overflow: AdminAuditEntry[] = [];
      if (draft.auditLog.length > MAX_AUDIT_LOG_ENTRIES) {
        overflow = draft.auditLog.slice(MAX_AUDIT_LOG_ENTRIES);
        draft.auditLog = draft.auditLog.slice(0, MAX_AUDIT_LOG_ENTRIES);
      }
      await this.persistSnapshot(draft, overflow);
      this.db = draft;
      this.rebuildUserIndexes();
      return this.db;
    });
    this.writeQueue = next.catch(() => {});
    return next;
  }

  public createExplicitBackup(actorEmail: string): BackupArtifact {
    fs.mkdirSync(this.backupsDir, { recursive: true, mode: 0o700 });
    const createdAt = new Date().toISOString();
    const safeStamp = createdAt.replace(/[:.]/g, '-');
    const filename = `mizanutra-backup-${safeStamp}.json`;
    const resolved = path.resolve(this.backupsDir, filename);
    if (!resolved.startsWith(this.backupsDir + path.sep)) {
      throw new Error('Invalid backup path.');
    }
    const payload = JSON.stringify(
      {
        exportedAt: createdAt,
        createdBy: actorEmail,
        driver: 'postgres',
        version: this.db.version,
        adminDishes: this.db.adminDishes,
        adminFoods: this.db.adminFoods,
        approvalOverrides: this.db.approvalOverrides,
        recordOverrides: this.db.recordOverrides,
        diseaseGuideOverrides: this.db.diseaseGuideOverrides,
        diseaseGuideApprovals: this.db.diseaseGuideApprovals,
      },
      null,
      2
    );
    fs.writeFileSync(resolved, payload, { encoding: 'utf8', mode: 0o600 });
    return { filename, createdAt, bytes: Buffer.byteLength(payload, 'utf8') };
  }

  public async healthCheck(): Promise<StoreHealthResult> {
    const start = performance.now();
    try {
      const res = await this.pool.query<{ ok?: number }>('SELECT 1 AS ok');
      const ok = Number(res.rows[0]?.ok) === 1;
      if (!ok) {
        return {
          ok: false,
          driver: 'postgres',
          latencyMs: Number((performance.now() - start).toFixed(2)),
          details: 'PostgreSQL health query failed',
        };
      }
      return {
        ok: true,
        driver: 'postgres',
        latencyMs: Number((performance.now() - start).toFixed(2)),
      };
    } catch (err) {
      return {
        ok: false,
        driver: 'postgres',
        latencyMs: Number((performance.now() - start).toFixed(2)),
        details: err instanceof Error ? err.message : 'PostgreSQL error',
      };
    }
  }

  public async close(): Promise<void> {
    await this.writeQueue;
    await this.pool.end();
  }
}
