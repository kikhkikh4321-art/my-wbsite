import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AdminAuditEntry,
  AlgerianDish,
  ApprovalStatus,
  DailyDiaryRecord,
  EncyclopediaRecordOverride,
  FoodItem,
} from '../../src/types/nutrition.ts';
import {
  MAX_AUDIT_LOG_ENTRIES,
  normalizeDatabase,
  type BackupArtifact,
  type DataStore,
  type RevokedTokenRecord,
  type ServerDatabase,
  type StoreHealthResult,
  type StoredUser,
} from './types.ts';

export class SqliteDataStore implements DataStore {
  public readonly driver = 'sqlite' as const;
  private readonly sqlitePath: string;
  private readonly dataDir: string;
  private readonly backupsDir: string;
  private readonly conn: DatabaseSync;
  private db: ServerDatabase;
  private usersById = new Map<string, StoredUser>();
  private usersByEmail = new Map<string, StoredUser>();
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(customSqlitePath?: string, autoImportJsonPath?: string) {
    const defaultDir = path.resolve(process.cwd(), '.data');
    this.sqlitePath = customSqlitePath
      ? path.resolve(customSqlitePath)
      : path.join(defaultDir, 'mizanutra.sqlite');
    this.dataDir = path.dirname(this.sqlitePath);
    this.backupsDir = path.join(this.dataDir, 'backups');
    fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    fs.mkdirSync(this.backupsDir, { recursive: true, mode: 0o700 });

    this.conn = new DatabaseSync(this.sqlitePath, { timeout: 5000 });
    this.conn.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL,
        email_verified INTEGER NOT NULL DEFAULT 0,
        verification_token_hash TEXT,
        verification_expires_at INTEGER,
        password_reset_token_hash TEXT,
        password_reset_expires_at INTEGER,
        totp_secret TEXT,
        totp_enabled INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

      CREATE TABLE IF NOT EXISTS revoked_tokens (
        jti TEXT PRIMARY KEY,
        exp INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_dishes (
        seq INTEGER PRIMARY KEY,
        id TEXT UNIQUE NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_foods (
        seq INTEGER PRIMARY KEY,
        id TEXT UNIQUE NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS approval_overrides (
        record_key TEXT PRIMARY KEY,
        status TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS record_overrides (
        record_key TEXT PRIMARY KEY,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS diaries (
        diary_key TEXT PRIMARY KEY,
        data_json TEXT NOT NULL,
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
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL,
        at TEXT NOT NULL,
        actor_email TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL
      );
    `);

    this.db = this.loadFromSqlite();
    if (
      autoImportJsonPath &&
      fs.existsSync(autoImportJsonPath) &&
      this.isDatabaseEmpty(this.db)
    ) {
      try {
        const raw = fs.readFileSync(autoImportJsonPath, 'utf8');
        const imported = normalizeDatabase(JSON.parse(raw) as Partial<ServerDatabase>);
        if (!this.isDatabaseEmpty(imported)) {
          this.persistSnapshot(imported, []);
          this.db = imported;
        }
      } catch {
        // Ignore auto-import failure; empty SQLite DB remains valid
      }
    }
    this.rebuildUserIndexes();
  }

  public async init(): Promise<void> {
    // Synchronous initialization completed in constructor
  }

  private isDatabaseEmpty(state: ServerDatabase): boolean {
    return (
      state.users.length === 0 &&
      state.adminDishes.length === 0 &&
      state.adminFoods.length === 0 &&
      Object.keys(state.approvalOverrides).length === 0 &&
      Object.keys(state.recordOverrides).length === 0 &&
      Object.keys(state.diaries).length === 0 &&
      state.auditLog.length === 0
    );
  }

  private rebuildUserIndexes(): void {
    this.usersById.clear();
    this.usersByEmail.clear();
    for (const user of this.db.users) {
      this.usersById.set(user.id, user);
      this.usersByEmail.set(user.email.trim().toLowerCase(), user);
    }
  }

  private loadFromSqlite(): ServerDatabase {
    const now = Date.now();
    const userRows = this.conn
      .prepare(
        `SELECT id, email, display_name, role, password_hash, created_at, email_verified,
                verification_token_hash, verification_expires_at,
                password_reset_token_hash, password_reset_expires_at,
                totp_secret, totp_enabled
         FROM users ORDER BY rowid ASC`
      )
      .all() as Record<string, unknown>[];

    const users: StoredUser[] = userRows.map((row) => ({
      id: String(row.id),
      email: String(row.email),
      displayName: String(row.display_name),
      role: row.role === 'admin' ? 'admin' : 'user',
      passwordHash: String(row.password_hash),
      createdAt: String(row.created_at),
      emailVerified: Boolean(row.email_verified),
      verificationTokenHash:
        row.verification_token_hash === null ? null : String(row.verification_token_hash),
      verificationExpiresAt:
        typeof row.verification_expires_at === 'number' ? row.verification_expires_at : null,
      passwordResetTokenHash:
        row.password_reset_token_hash === null ? null : String(row.password_reset_token_hash),
      passwordResetExpiresAt:
        typeof row.password_reset_expires_at === 'number' ? row.password_reset_expires_at : null,
      totpSecret: row.totp_secret === null ? null : String(row.totp_secret),
      totpEnabled: Boolean(row.totp_enabled),
    }));

    const revokedRows = this.conn
      .prepare('SELECT jti, exp FROM revoked_tokens WHERE exp >= ?')
      .all(now) as Record<string, unknown>[];
    const revokedTokens: RevokedTokenRecord[] = revokedRows.map((r) => ({
      jti: String(r.jti),
      exp: Number(r.exp),
    }));

    const dishRows = this.conn
      .prepare('SELECT data_json FROM admin_dishes ORDER BY seq ASC')
      .all() as { data_json: string }[];
    const adminDishes = dishRows.map((r) => JSON.parse(r.data_json) as AlgerianDish);

    const foodRows = this.conn
      .prepare('SELECT data_json FROM admin_foods ORDER BY seq ASC')
      .all() as { data_json: string }[];
    const adminFoods = foodRows.map((r) => JSON.parse(r.data_json) as FoodItem);

    const approvalRows = this.conn
      .prepare('SELECT record_key, status FROM approval_overrides')
      .all() as { record_key: string; status: ApprovalStatus }[];
    const approvalOverrides: Record<string, ApprovalStatus> = {};
    for (const r of approvalRows) {
      approvalOverrides[r.record_key] = r.status;
    }

    const overrideRows = this.conn
      .prepare('SELECT record_key, data_json FROM record_overrides')
      .all() as { record_key: string; data_json: string }[];
    const recordOverrides: Record<string, EncyclopediaRecordOverride> = {};
    for (const r of overrideRows) {
      recordOverrides[r.record_key] = JSON.parse(r.data_json) as EncyclopediaRecordOverride;
    }

    const diaryRows = this.conn
      .prepare('SELECT diary_key, data_json FROM diaries')
      .all() as { diary_key: string; data_json: string }[];
    const diaries: Record<string, DailyDiaryRecord> = {};
    for (const r of diaryRows) {
      diaries[r.diary_key] = JSON.parse(r.data_json) as DailyDiaryRecord;
    }

    const auditRows = this.conn
      .prepare('SELECT id, at, actor_email, action, target FROM audit_log ORDER BY seq ASC')
      .all() as Record<string, unknown>[];
    const auditLog: AdminAuditEntry[] = auditRows.map((r) => ({
      id: String(r.id),
      at: String(r.at),
      actorEmail: String(r.actor_email),
      action: String(r.action),
      target: String(r.target),
    }));

    return {
      version: 1,
      users,
      revokedTokens,
      adminDishes,
      adminFoods,
      approvalOverrides,
      recordOverrides,
      diaries,
      auditLog,
    };
  }

  private persistSnapshot(draft: ServerDatabase, overflowAudit: AdminAuditEntry[]): void {
    this.conn.exec('BEGIN IMMEDIATE');
    try {
      this.conn.exec(`
        DELETE FROM users;
        DELETE FROM revoked_tokens;
        DELETE FROM admin_dishes;
        DELETE FROM admin_foods;
        DELETE FROM approval_overrides;
        DELETE FROM record_overrides;
        DELETE FROM diaries;
        DELETE FROM audit_log;
      `);

      const insertUser = this.conn.prepare(`
        INSERT INTO users (
          id, email, display_name, role, password_hash, created_at, email_verified,
          verification_token_hash, verification_expires_at,
          password_reset_token_hash, password_reset_expires_at,
          totp_secret, totp_enabled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const u of draft.users) {
        insertUser.run(
          u.id,
          u.email,
          u.displayName,
          u.role,
          u.passwordHash,
          u.createdAt,
          u.emailVerified ? 1 : 0,
          u.verificationTokenHash ?? null,
          u.verificationExpiresAt ?? null,
          u.passwordResetTokenHash ?? null,
          u.passwordResetExpiresAt ?? null,
          u.totpSecret ?? null,
          u.totpEnabled ? 1 : 0
        );
      }

      const insertRevoked = this.conn.prepare(
        'INSERT INTO revoked_tokens (jti, exp) VALUES (?, ?)'
      );
      for (const r of draft.revokedTokens) {
        insertRevoked.run(r.jti, r.exp);
      }

      const insertDish = this.conn.prepare(
        'INSERT INTO admin_dishes (seq, id, data_json) VALUES (?, ?, ?)'
      );
      draft.adminDishes.forEach((d, idx) => {
        insertDish.run(idx, d.id, JSON.stringify(d));
      });

      const insertFood = this.conn.prepare(
        'INSERT INTO admin_foods (seq, id, data_json) VALUES (?, ?, ?)'
      );
      draft.adminFoods.forEach((f, idx) => {
        insertFood.run(idx, f.id, JSON.stringify(f));
      });

      const insertApproval = this.conn.prepare(
        'INSERT INTO approval_overrides (record_key, status) VALUES (?, ?)'
      );
      for (const [k, status] of Object.entries(draft.approvalOverrides)) {
        insertApproval.run(k, status);
      }

      const insertOverride = this.conn.prepare(
        'INSERT INTO record_overrides (record_key, data_json) VALUES (?, ?)'
      );
      for (const [k, obj] of Object.entries(draft.recordOverrides)) {
        insertOverride.run(k, JSON.stringify(obj));
      }

      const insertDiary = this.conn.prepare(
        'INSERT INTO diaries (diary_key, data_json, updated_at) VALUES (?, ?, ?)'
      );
      for (const [k, rec] of Object.entries(draft.diaries)) {
        insertDiary.run(k, JSON.stringify(rec), rec.updatedAt);
      }

      const insertAudit = this.conn.prepare(
        'INSERT INTO audit_log (seq, id, at, actor_email, action, target) VALUES (?, ?, ?, ?, ?, ?)'
      );
      draft.auditLog.forEach((a, idx) => {
        insertAudit.run(idx, a.id, a.at, a.actorEmail, a.action, a.target);
      });

      if (overflowAudit.length > 0) {
        const insertArchive = this.conn.prepare(
          'INSERT INTO audit_archive (id, at, actor_email, action, target) VALUES (?, ?, ?, ?, ?)'
        );
        for (const a of overflowAudit) {
          insertArchive.run(a.id, a.at, a.actorEmail, a.action, a.target);
        }
      }

      this.conn.exec('COMMIT');
    } catch (err) {
      this.conn.exec('ROLLBACK');
      throw err;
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

  public mutateSync(fn: (draft: ServerDatabase) => void): Readonly<ServerDatabase> {
    const draft = structuredClone(this.db);
    fn(draft);
    const now = Date.now();
    draft.revokedTokens = draft.revokedTokens.filter((r) => r.exp >= now);
    let overflow: AdminAuditEntry[] = [];
    if (draft.auditLog.length > MAX_AUDIT_LOG_ENTRIES) {
      overflow = draft.auditLog.slice(MAX_AUDIT_LOG_ENTRIES);
      draft.auditLog = draft.auditLog.slice(0, MAX_AUDIT_LOG_ENTRIES);
    }
    this.persistSnapshot(draft, overflow);
    this.db = draft;
    this.rebuildUserIndexes();
    return this.db;
  }

  public mutate(fn: (draft: ServerDatabase) => void): Promise<Readonly<ServerDatabase>> {
    const next = this.writeQueue.then(() => this.mutateSync(fn));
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
        version: this.db.version,
        adminDishes: this.db.adminDishes,
        adminFoods: this.db.adminFoods,
        approvalOverrides: this.db.approvalOverrides,
        recordOverrides: this.db.recordOverrides,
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
      const row = this.conn.prepare('SELECT 1 AS ok').get() as { ok?: number } | undefined;
      if (row?.ok !== 1) {
        return {
          ok: false,
          driver: 'sqlite',
          latencyMs: Number((performance.now() - start).toFixed(2)),
          details: 'SQLite health query failed',
        };
      }
      return {
        ok: true,
        driver: 'sqlite',
        latencyMs: Number((performance.now() - start).toFixed(2)),
      };
    } catch (err) {
      return {
        ok: false,
        driver: 'sqlite',
        latencyMs: Number((performance.now() - start).toFixed(2)),
        details: err instanceof Error ? err.message : 'SQLite error',
      };
    }
  }

  public async close(): Promise<void> {
    await this.writeQueue;
    this.conn.close();
  }
}
