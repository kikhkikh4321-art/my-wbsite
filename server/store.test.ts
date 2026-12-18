import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiAppAsync } from './app.ts';
import {
  migrateJsonToDataStore,
  migrateSqliteToDataStore,
} from './scripts/migrate-db.ts';
import {
  createDataStoreFromEnv,
  createEmptyDatabase,
  MAX_AUDIT_LOG_ENTRIES,
  PostgresDataStore,
  SqliteDataStore,
} from './store.ts';
import {
  resolvePostgresSsl,
  type PgClientLike,
  type PgPoolLike,
  type PgQueryResult,
} from './stores/postgresStore.ts';

import {
  DISEASE_GUIDE_MAP,
  migrateDiseaseGuideOverride,
  resolveDiseaseGuides,
} from '../src/data/diseaseGuides.ts';

interface MockPgState {
  migrations: Set<number>;
  users: Record<string, unknown>[];
  revokedTokens: { jti: string; exp: number }[];
  adminDishes: { seq: number; id: string; data_json: unknown }[];
  adminFoods: { seq: number; id: string; data_json: unknown }[];
  approvalOverrides: { record_key: string; status: string }[];
  recordOverrides: { record_key: string; data_json: unknown }[];
  diseaseGuideOverrides: { guide_id: string; data_json: unknown }[];
  diseaseGuideApprovals: { guide_id: string; status: string }[];
  diaries: { diary_key: string; data_json: unknown; updated_at: string }[];
  auditLog: { seq: number; id: string; at: string; actor_email: string; action: string; target: string }[];
  auditArchive: { seq: number; id: string; at: string; actor_email: string; action: string; target: string }[];
  feedbackReports: Record<string, unknown>[];
}

function createMockPgPool(options: { failOnInsertAudit?: boolean } = {}): {
  pool: PgPoolLike;
  state: MockPgState;
  getEnded: () => boolean;
} {
  let state: MockPgState = {
    migrations: new Set(),
    users: [],
    revokedTokens: [],
    adminDishes: [],
    adminFoods: [],
    approvalOverrides: [],
    recordOverrides: [],
    diseaseGuideOverrides: [],
    diseaseGuideApprovals: [],
    diaries: [],
    auditLog: [],
    auditArchive: [],
    feedbackReports: [],
  };
  let txSnapshot: MockPgState | null = null;
  let ended = false;

  const execQuery = async <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<PgQueryResult<T>> => {
    const trimmed = sql.trim();
    if (trimmed === 'SELECT 1 AS ok') {
      return { rows: [{ ok: 1 } as T] };
    }
    if (trimmed === 'BEGIN') {
      txSnapshot = structuredClone(state);
      return { rows: [] };
    }
    if (trimmed === 'COMMIT') {
      txSnapshot = null;
      return { rows: [] };
    }
    if (trimmed === 'ROLLBACK') {
      if (txSnapshot) {
        state = txSnapshot;
        txSnapshot = null;
      }
      return { rows: [] };
    }
    if (trimmed.includes('CREATE TABLE IF NOT EXISTS schema_migrations')) {
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO schema_migrations')) {
      state.migrations.add(Number(params[0]));
      return { rows: [] };
    }
    if (trimmed.startsWith('SELECT id, email, display_name')) {
      return { rows: structuredClone(state.users) as T[] };
    }
    if (trimmed.startsWith('SELECT jti, exp FROM revoked_tokens')) {
      const minExp = Number(params[0] ?? 0);
      return {
        rows: state.revokedTokens.filter((r) => r.exp >= minExp) as T[],
      };
    }
    if (trimmed.startsWith('SELECT data_json FROM admin_dishes')) {
      return { rows: state.adminDishes.map((r) => ({ data_json: r.data_json })) as T[] };
    }
    if (trimmed.startsWith('SELECT data_json FROM admin_foods')) {
      return { rows: state.adminFoods.map((r) => ({ data_json: r.data_json })) as T[] };
    }
    if (trimmed.startsWith('SELECT record_key, status FROM approval_overrides')) {
      return { rows: structuredClone(state.approvalOverrides) as T[] };
    }
    if (trimmed.startsWith('SELECT record_key, data_json FROM record_overrides')) {
      return { rows: structuredClone(state.recordOverrides) as T[] };
    }
    if (trimmed.startsWith('SELECT guide_id, data_json FROM disease_guide_overrides')) {
      return { rows: structuredClone(state.diseaseGuideOverrides) as T[] };
    }
    if (trimmed.startsWith('SELECT guide_id, status FROM disease_guide_approvals')) {
      return { rows: structuredClone(state.diseaseGuideApprovals) as T[] };
    }
    if (trimmed.startsWith('SELECT diary_key, data_json FROM diaries')) {
      return { rows: structuredClone(state.diaries) as T[] };
    }
    if (trimmed.startsWith('SELECT id, at, actor_email, action, target FROM audit_log')) {
      return { rows: structuredClone(state.auditLog) as T[] };
    }
    if (trimmed.startsWith('SELECT id, record_key, category, message')) {
      return { rows: structuredClone(state.feedbackReports) as T[] };
    }

    if (trimmed === 'DELETE FROM users') {
      state.users = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM revoked_tokens') {
      state.revokedTokens = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM admin_dishes') {
      state.adminDishes = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM admin_foods') {
      state.adminFoods = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM approval_overrides') {
      state.approvalOverrides = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM record_overrides') {
      state.recordOverrides = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM disease_guide_overrides') {
      state.diseaseGuideOverrides = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM disease_guide_approvals') {
      state.diseaseGuideApprovals = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM diaries') {
      state.diaries = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM audit_log') {
      state.auditLog = [];
      return { rows: [] };
    }
    if (trimmed === 'DELETE FROM feedback_reports') {
      state.feedbackReports = [];
      return { rows: [] };
    }

    if (trimmed.startsWith('INSERT INTO users')) {
      state.users.push({
        seq: params[0],
        id: params[1],
        email: params[2],
        display_name: params[3],
        role: params[4],
        reviewer_id: params[5],
        password_hash: params[6],
        created_at: params[7],
        email_verified: params[8],
        verification_token_hash: params[9],
        verification_expires_at: params[10],
        password_reset_token_hash: params[11],
        password_reset_expires_at: params[12],
        totp_secret: params[13],
        totp_enabled: params[14],
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO revoked_tokens')) {
      state.revokedTokens.push({ jti: String(params[0]), exp: Number(params[1]) });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO admin_dishes')) {
      state.adminDishes.push({
        seq: Number(params[0]),
        id: String(params[1]),
        data_json: JSON.parse(String(params[2])),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO admin_foods')) {
      state.adminFoods.push({
        seq: Number(params[0]),
        id: String(params[1]),
        data_json: JSON.parse(String(params[2])),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO approval_overrides')) {
      state.approvalOverrides.push({
        record_key: String(params[0]),
        status: String(params[1]),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO record_overrides')) {
      state.recordOverrides.push({
        record_key: String(params[0]),
        data_json: JSON.parse(String(params[1])),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO diaries')) {
      state.diaries.push({
        diary_key: String(params[0]),
        data_json: JSON.parse(String(params[1])),
        updated_at: String(params[2]),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO audit_log')) {
      if (options.failOnInsertAudit) {
        throw new Error('Simulated Postgres audit insert failure');
      }
      state.auditLog.push({
        seq: Number(params[0]),
        id: String(params[1]),
        at: String(params[2]),
        actor_email: String(params[3]),
        action: String(params[4]),
        target: String(params[5]),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO audit_archive')) {
      state.auditArchive.push({
        seq: state.auditArchive.length + 1,
        id: String(params[0]),
        at: String(params[1]),
        actor_email: String(params[2]),
        action: String(params[3]),
        target: String(params[4]),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO feedback_reports')) {
      state.feedbackReports.push({
        seq: params[0],
        id: params[1],
        record_key: params[2],
        category: params[3],
        message: params[4],
        suggested_source_url: params[5],
        contact_email: params[6],
        status: params[7],
        admin_notes: params[8],
        created_at: params[9],
        updated_at: params[10],
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO disease_guide_overrides')) {
      state.diseaseGuideOverrides.push({
        guide_id: String(params[0]),
        data_json: JSON.parse(String(params[1])),
      });
      return { rows: [] };
    }
    if (trimmed.startsWith('INSERT INTO disease_guide_approvals')) {
      state.diseaseGuideApprovals.push({
        guide_id: String(params[0]),
        status: String(params[1]),
      });
      return { rows: [] };
    }
    return { rows: [] };
  };

  const pool: PgPoolLike = {
    async connect(): Promise<PgClientLike> {
      return {
        query: execQuery,
        release() {},
      };
    },
    query: execQuery,
    async end() {
      ended = true;
    },
  };

  return { pool, state, getEnded: () => ended };
}

test('SqliteDataStore persists records, rotates overflow audit log, and passes healthCheck', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-sqlite-'));
  const sqlitePath = path.join(tmpDir, 'mizanutra.sqlite');
  try {
    const store1 = new SqliteDataStore(sqlitePath);
    await store1.init();
    const health1 = await store1.healthCheck();
    assert.equal(health1.ok, true);
    assert.equal(health1.driver, 'sqlite');

    await store1.mutate((draft) => {
      draft.users.push({
        id: 'usr-sqlite-1',
        email: 'clinic@mizanutra.dz',
        displayName: 'Clinic Dietitian',
        role: 'user',
        passwordHash: 'salt:hash',
        createdAt: '2026-01-01T00:00:00.000Z',
        emailVerified: true,
      });
      draft.diaries['usr-sqlite-1:2026-04-01'] = {
        date: '2026-04-01',
        entries: [
          {
            id: 'entry-1',
            mealSlot: 'lunch',
            itemKind: 'dish',
            itemId: 'couscous-algerois',
            label: { en: 'Algiers Couscous', fr: 'Couscous algérois', ar: 'كسكس عاصمي' },
            grams: 350,
          },
        ],
        updatedAt: '2026-04-01T12:00:00.000Z',
      };
      for (let i = 0; i < MAX_AUDIT_LOG_ENTRIES + 15; i++) {
        draft.auditLog.push({
          id: `aud-${i}`,
          at: new Date(2026, 0, 1, 0, 0, i).toISOString(),
          actorEmail: 'admin@mizanutra.dz',
          action: 'TEST_ACTION',
          target: `target:${i}`,
        });
      }
      draft.feedbackReports.push({
        id: 'fb-sqlite-1',
        recordKey: 'food:green-olives-brined',
        category: 'source_correction',
        message: 'Confirmed CIQUAL green olives in brine entry.',
        suggestedSourceUrl: 'https://ciqual.anses.fr/#/aliments/13103',
        contactEmail: 'dietitian@univ.dz',
        status: 'open',
        createdAt: '2026-04-02T10:00:00.000Z',
        updatedAt: '2026-04-02T10:00:00.000Z',
      });
    });
    await store1.close();

    const store2 = new SqliteDataStore(sqlitePath);
    await store2.init();
    assert.equal(store2.findUserByEmail('clinic@mizanutra.dz')?.id, 'usr-sqlite-1');
    assert.equal(store2.read().diaries['usr-sqlite-1:2026-04-01']?.entries.length, 1);
    assert.equal(store2.read().auditLog.length, MAX_AUDIT_LOG_ENTRIES);
    assert.equal(store2.read().feedbackReports.length, 1);
    assert.equal(store2.read().feedbackReports[0].recordKey, 'food:green-olives-brined');
    await store2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('migrateJsonToDataStore transfers JSON database into SQLite idempotently and powers API + /api/health', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-migrate-'));
  const jsonPath = path.join(tmpDir, 'legacy.json');
  const sqlitePath = path.join(tmpDir, 'migrated.sqlite');
  try {
    const legacyDb = createEmptyDatabase();
    legacyDb.users.push({
      id: 'usr-legacy-1',
      email: 'legacy@mizanutra.dz',
      displayName: 'Legacy Member',
      role: 'user',
      passwordHash: 'salt:hash',
      createdAt: '2026-01-01T00:00:00.000Z',
      emailVerified: true,
    });
    legacyDb.approvalOverrides['dish:couscous-algerois'] = 'approved';
    fs.writeFileSync(jsonPath, JSON.stringify(legacyDb, null, 2), 'utf8');

    const target1 = new SqliteDataStore(sqlitePath);
    const firstRun = await migrateJsonToDataStore(jsonPath, target1);
    assert.equal(firstRun.usersAdded, 1);
    assert.equal(firstRun.approvalsMerged, 1);
    const secondRun = await migrateJsonToDataStore(jsonPath, target1);
    assert.equal(secondRun.usersAdded, 0, 'Idempotent migration must not duplicate users');
    await target1.close();

    const ctx = await createApiAppAsync({
      dbPath: sqlitePath,
      sessionSecret: 'sqlite-api-test-secret-0123456789',
    });
    const srv = await new Promise<import('node:http').Server>((resolve) => {
      const s = ctx.app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = srv.address() as AddressInfo;
      const healthRes = await fetch(`http://127.0.0.1:${addr.port}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = (await healthRes.json()) as { ok: boolean; storage: string };
      assert.equal(healthJson.ok, true);
      assert.equal(healthJson.storage, 'sqlite');
    } finally {
      await new Promise<void>((resolve, reject) => srv.close((e) => (e ? reject(e) : resolve())));
      await ctx.store.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PostgresDataStore initializes schema, persists mutations, rolls back failures, exports backups, and receives SQLite migrations', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-pg-'));
  const sqlitePath = path.join(tmpDir, 'source.sqlite');
  const backupDir = path.join(tmpDir, 'backups');
  try {
    const mock = createMockPgPool();
    const pgStore = new PostgresDataStore('postgres://user:pass@localhost:5432/mizanutra', {
      pool: mock.pool,
      backupDir,
    });
    await pgStore.init();
    assert.equal(mock.state.migrations.has(1), true);

    const health = await pgStore.healthCheck();
    assert.equal(health.ok, true);
    assert.equal(health.driver, 'postgres');

    // Seed SQLite DB and migrate into PostgresDataStore
    const sqlite = new SqliteDataStore(sqlitePath);
    await sqlite.mutate((draft) => {
      draft.users.push({
        id: 'adm-pg-1',
        email: 'pg-admin@mizanutra.dz',
        displayName: 'PG Admin',
        role: 'admin',
        reviewerId: 'rev-1',
        passwordHash: 'salt:hash',
        createdAt: '2026-04-01T00:00:00.000Z',
        emailVerified: true,
      });
      draft.approvalOverrides['dish:chorba-frik'] = 'approved';
      for (let i = 0; i < MAX_AUDIT_LOG_ENTRIES + 5; i++) {
        draft.auditLog.push({
          id: `pg-aud-${i}`,
          at: new Date(2026, 3, 1, 0, 0, i).toISOString(),
          actorEmail: 'pg-admin@mizanutra.dz',
          action: 'PG_MIGRATE_TEST',
          target: `target:${i}`,
        });
      }
      draft.feedbackReports.push({
        id: 'fb-pg-1',
        recordKey: 'dish:rechta-algeroise',
        category: 'nutrient_error',
        message: 'Measured serving weight variation report.',
        status: 'reviewed',
        adminNotes: 'Queued for nutritionist check',
        createdAt: '2026-04-02T11:00:00.000Z',
        updatedAt: '2026-04-02T11:05:00.000Z',
      });
    });
    await sqlite.close();

    const migration = await migrateSqliteToDataStore(sqlitePath, pgStore);
    assert.equal(migration.driver, 'postgres');
    assert.equal(migration.usersAdded, 1);
    assert.equal(migration.approvalsMerged, 1);
    assert.equal(pgStore.findUserByEmail('pg-admin@mizanutra.dz')?.reviewerId, 'rev-1');

    // Verify idempotent re-run does not duplicate
    const repeat = await migrateSqliteToDataStore(sqlitePath, pgStore);
    assert.equal(repeat.usersAdded, 0);

    // Backup artifact works for Postgres store
    const backup = pgStore.createExplicitBackup('pg-admin@mizanutra.dz');
    assert.equal(fs.existsSync(path.join(backupDir, backup.filename)), true);
    assert.ok(backup.bytes > 20);

    // Reload into fresh PostgresDataStore using same pool
    const pgStoreReloaded = new PostgresDataStore('postgres://user:pass@localhost:5432/mizanutra', {
      pool: mock.pool,
      backupDir,
    });
    await pgStoreReloaded.init();
    assert.equal(pgStoreReloaded.findUserById('adm-pg-1')?.email, 'pg-admin@mizanutra.dz');
    assert.equal(pgStoreReloaded.read().approvalOverrides['dish:chorba-frik'], 'approved');
    assert.equal(pgStoreReloaded.read().feedbackReports.length, 1);
    assert.equal(pgStoreReloaded.read().feedbackReports[0].id, 'fb-pg-1');

    await pgStoreReloaded.close();
    assert.equal(mock.getEnded(), true);

    // Rollback check on write error
    const failingMock = createMockPgPool({ failOnInsertAudit: true });
    const failingStore = new PostgresDataStore('postgres://user:pass@localhost:5432/mizanutra', {
      pool: failingMock.pool,
    });
    await failingStore.init();
    await assert.rejects(
      () =>
        failingStore.mutate((draft) => {
          draft.users.push({
            id: 'rollback-user',
            email: 'rollback@mizanutra.dz',
            displayName: 'Should Rollback',
            role: 'user',
            passwordHash: 'salt:hash',
            createdAt: '2026-04-01T00:00:00.000Z',
          });
          draft.auditLog.push({
            id: 'fail-aud-1',
            at: '2026-04-01T00:00:00.000Z',
            actorEmail: 'rollback@mizanutra.dz',
            action: 'FAIL',
            target: 'x',
          });
        }),
      /Simulated Postgres audit insert failure/
    );
    assert.equal(failingStore.read().users.length, 0);
    await failingStore.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('createDataStoreFromEnv selects Postgres when DATABASE_URL is given and parses SSL modes safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-env-'));
  try {
    const sqlitePath = path.join(tmpDir, 'test.sqlite');
    const sqliteStore = createDataStoreFromEnv({ sqlitePath });
    assert.equal(sqliteStore.driver, 'sqlite');

    const mock = createMockPgPool();
    const pgStore = createDataStoreFromEnv({
      databaseUrl: 'postgres://user:pass@localhost:5432/mizanutra',
      postgresOptions: { pool: mock.pool },
    });
    assert.equal(pgStore.driver, 'postgres');

    assert.equal(resolvePostgresSsl('postgres://host/db?sslmode=disable'), false);
    assert.deepEqual(resolvePostgresSsl('postgres://host/db?sslmode=no-verify'), {
      rejectUnauthorized: false,
    });
    assert.deepEqual(resolvePostgresSsl('postgres://host/db?sslmode=require'), {
      rejectUnauthorized: true,
    });
    assert.deepEqual(resolvePostgresSsl('postgres://host/db', 'require'), {
      rejectUnauthorized: true,
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Safe split-ID override migration auto-migrates 1->1 renames and quarantines 1->many splits and unknown IDs across both SQLite and Postgres stores', async () => {
  // 1. Deterministic 1->1 rename vs 1->many split & unknown ID unit check
  const renameRes = migrateDiseaseGuideOverride(
    {
      updatedAt: '2026-01-01T00:00:00.000Z',
      itemOverrides: {
        'default:legacy-rename-key': { archived: true },
        'default:gout-dates': { level: 'allowed' },
        'default:totally-unknown-item': { archived: true },
      },
    },
    DISEASE_GUIDE_MAP['gout-hyperuricemia'],
    {
      renames1To1: { 'legacy-rename-key': 'gout-coffee-coffee' },
    }
  );
  assert.equal(renameRes.migrated, true);
  assert.equal(renameRes.override.itemOverrides?.['default:gout-coffee-coffee']?.archived, true);
  assert.equal('default:legacy-rename-key' in (renameRes.override.itemOverrides ?? {}), false);
  assert.equal('default:gout-dates' in (renameRes.override.itemOverrides ?? {}), false);
  assert.equal('default:totally-unknown-item' in (renameRes.override.itemOverrides ?? {}), false);
  assert.equal(renameRes.quarantined.length, 2);
  assert.ok(renameRes.quarantined.some((q) => q.reason === 'split_1_to_many' && q.legacyKey === 'default:gout-dates'));
  assert.ok(renameRes.quarantined.some((q) => q.reason === 'unknown_item_id' && q.legacyKey === 'default:totally-unknown-item'));

  // 2. Verify SQLite store quarantine & audit logging on open + never applying publicly
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-split-mig-'));
  const sqlitePath = path.join(tmpDir, 'split.sqlite');
  try {
    const sq1 = new SqliteDataStore(sqlitePath);
    await sq1.mutate((draft) => {
      draft.diseaseGuideOverrides['hemodialysis'] = {
        updatedAt: '2026-01-01T00:00:00.000Z',
        itemOverrides: {
          'default:hd-dates-dried-fruit': { level: 'allowed' },
          'default:unknown-hd-entry': { archived: true },
        },
      };
    });
    await sq1.close();

    const sq2 = new SqliteDataStore(sqlitePath);
    const sqOv = sq2.read().diseaseGuideOverrides['hemodialysis'];
    assert.equal('default:hd-dates-dried-fruit' in (sqOv?.itemOverrides ?? {}), false);
    assert.equal('default:unknown-hd-entry' in (sqOv?.itemOverrides ?? {}), false);
    assert.equal(sqOv?.legacyNeedsReReview?.length, 2);
    assert.ok(sq2.read().auditLog.some((a) => a.action === 'LEGACY_OVERRIDE_QUARANTINED'));

    const resolvedSqliteGuides = resolveDiseaseGuides(sq2.read().diseaseGuideOverrides, {}, false);
    const hdSqlite = resolvedSqliteGuides.find((g) => g.id === 'hemodialysis');
    assert.ok(hdSqlite?.avoid?.some((i) => i.id === 'hd-dates-dried-fruit-dates'));
    assert.equal(hdSqlite?.allowed?.some((i) => i.id === 'hd-dates-dried-fruit-dates'), false);
    await sq2.close();

    // 3. Verify PostgresDataStore quarantine & audit logging on init + never applying publicly
    const mock = createMockPgPool();
    mock.state.diseaseGuideOverrides.push({
      guide_id: 'hemodialysis',
      data_json: {
        updatedAt: '2026-01-01T00:00:00.000Z',
        itemOverrides: {
          'default:hd-dates-dried-fruit': { level: 'allowed' },
          'default:unknown-hd-pg': { archived: true },
        },
      },
    });
    const pgStore = new PostgresDataStore('postgres://user:pass@localhost:5432/mizanutra', {
      pool: mock.pool,
      backupDir: path.join(tmpDir, 'pg-backups'),
    });
    await pgStore.init();

    const pgOv = pgStore.read().diseaseGuideOverrides['hemodialysis'];
    assert.equal('default:hd-dates-dried-fruit' in (pgOv?.itemOverrides ?? {}), false);
    assert.equal('default:unknown-hd-pg' in (pgOv?.itemOverrides ?? {}), false);
    assert.equal(pgOv?.legacyNeedsReReview?.length, 2);
    assert.ok(pgStore.read().auditLog.some((a) => a.action === 'LEGACY_OVERRIDE_QUARANTINED'));

    const resolvedPgGuides = resolveDiseaseGuides(pgStore.read().diseaseGuideOverrides, {}, false);
    const hdPg = resolvedPgGuides.find((g) => g.id === 'hemodialysis');
    assert.ok(hdPg?.avoid?.some((i) => i.id === 'hd-dates-dried-fruit-dates'));
    assert.equal(hdPg?.allowed?.some((i) => i.id === 'hd-dates-dried-fruit-dates'), false);
    await pgStore.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

