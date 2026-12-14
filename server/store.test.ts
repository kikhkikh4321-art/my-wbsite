import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiAppAsync } from './app.ts';
import { migrateJsonToDataStore } from './scripts/migrate-db.ts';
import {
  createEmptyDatabase,
  MAX_AUDIT_LOG_ENTRIES,
  SqliteDataStore,
} from './store.ts';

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
    });
    await store1.close();

    const store2 = new SqliteDataStore(sqlitePath);
    await store2.init();
    assert.equal(store2.findUserByEmail('clinic@mizanutra.dz')?.id, 'usr-sqlite-1');
    assert.equal(store2.read().diaries['usr-sqlite-1:2026-04-01']?.entries.length, 1);
    assert.equal(store2.read().auditLog.length, MAX_AUDIT_LOG_ENTRIES);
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
