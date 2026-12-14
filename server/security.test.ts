import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiAppAsync } from './app.ts';
import { AuthService, hashPassword } from './auth.ts';
import { ServerDataStore } from './store.ts';

async function startTestServer(options: {
  dbPath?: string;
  trustProxy?: number | boolean | string;
} = {}) {
  const ownTmp = !options.dbPath;
  const tmpDir = ownTmp ? fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-sec-test-')) : path.dirname(options.dbPath!);
  const dbPath = options.dbPath ?? path.join(tmpDir, 'db.sqlite');
  const { app, store, auth } = await createApiAppAsync({
    dbPath,
    sessionSecret: 'test-session-secret-0123456789abcdef',
    trustProxy: options.trustProxy,
  });

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    dbPath,
    tmpDir,
    store,
    auth,
    close: async (removeDir = ownTmp) => {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      await store.close();
      if (removeDir) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    },
  };
}

async function reqJson(
  baseUrl: string,
  route: string,
  init: RequestInit = {},
  token?: string | null
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${route}`, { ...init, headers });
  const text = await res.text();
  let body: unknown = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = text;
  }
  return { status: res.status, headers: res.headers, body, text };
}

test('Production startup fails fast when SESSION_SECRET is missing', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-prod-sec-'));
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.SESSION_SECRET;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.SESSION_SECRET;
    const store = new ServerDataStore(path.join(tmpDir, 'db.sqlite'));
    assert.throws(
      () => new AuthService(store),
      /SESSION_SECRET/i,
      'Must refuse to start in production without SESSION_SECRET'
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret !== undefined) process.env.SESSION_SECRET = prevSecret;
    else delete process.env.SESSION_SECRET;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Unauthenticated requests to all /api/admin/* endpoints return 401 and perform zero mutations', async () => {
  const srv = await startTestServer();
  try {
    const endpoints: { method: string; path: string; body?: unknown }[] = [
      { method: 'GET', path: '/api/admin/state' },
      { method: 'GET', path: '/api/admin/export-csv' },
      { method: 'POST', path: '/api/admin/dishes', body: { name: { en: 'Hack Dish' }, dataSource: 'x' } },
      { method: 'POST', path: '/api/admin/foods', body: { name: { en: 'Hack Food' }, sourceRef: 'x' } },
      { method: 'POST', path: '/api/admin/import-csv', body: { csvText: 'name_en\nHack' } },
      { method: 'PATCH', path: '/api/admin/records/dish/couscous-algerois', body: { per100g: { energyKcal: 999 } } },
      { method: 'PATCH', path: '/api/admin/approvals', body: { key: 'dish:x', status: 'approved' } },
      { method: 'DELETE', path: '/api/admin/records/food/nonexistent' },
      { method: 'POST', path: '/api/admin/backup' },
    ];

    for (const ep of endpoints) {
      const res = await reqJson(srv.baseUrl, ep.path, {
        method: ep.method,
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      assert.equal(res.status, 401, `Expected 401 on unauthenticated ${ep.method} ${ep.path}`);

      const forged = await reqJson(
        srv.baseUrl,
        ep.path,
        {
          method: ep.method,
          body: ep.body ? JSON.stringify(ep.body) : undefined,
        },
        'forged.invalid.token'
      );
      assert.equal(forged.status, 401, `Expected 401 on forged token ${ep.method} ${ep.path}`);
    }

    const db = srv.store.read();
    assert.equal(db.adminDishes.length, 0);
    assert.equal(db.adminFoods.length, 0);
    assert.equal(Object.keys(db.recordOverrides).length, 0);
  } finally {
    await srv.close();
  }
});

test('Registration uses generic response (zero enumeration), enforces user role, enables immediate login, and disables email verification/reset', async () => {
  const srv = await startTestServer();
  try {
    // 1. Register with client-supplied role: 'admin'
    const reg1 = await reqJson(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'student@mizanutra.test',
        displayName: 'Nutrition Student',
        password: 'StudentPassword!2026',
        role: 'admin',
      }),
    });
    assert.equal(reg1.status, 202);
    assert.equal((reg1.body as { token?: string }).token, undefined, 'Register must not leak token');

    // 2. Duplicate registration returns IDENTICAL 202 payload (zero email enumeration)
    const reg2 = await reqJson(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'student@mizanutra.test',
        displayName: 'Probing Attacker',
        password: 'DifferentPassword!2026',
      }),
    });
    assert.equal(reg2.status, 202);
    assert.deepEqual(reg2.body, reg1.body, 'Duplicate registration must not reveal account existence');

    // 3. Sign in succeeds immediately with least-privilege user role & blocks all /api/admin/* endpoints with 403
    const loginRes = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'student@mizanutra.test',
        password: 'StudentPassword!2026',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = loginRes.body as { token: string; user: { role: string; emailVerified?: boolean } };
    assert.equal(loginData.user.role, 'user', 'Server must ignore client-supplied role and force user');
    assert.equal(loginData.user.emailVerified, true);

    const userToken = loginData.token;
    const forbidden = await reqJson(srv.baseUrl, '/api/admin/state', {}, userToken);
    assert.equal(forbidden.status, 403);

    // 4. Disabled verification / SMTP password-reset routes return 410 FEATURE_DISABLED
    for (const disabledRoute of [
      '/api/auth/verify-email',
      '/api/auth/resend-verification',
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
    ]) {
      const res = await reqJson(srv.baseUrl, disabledRoute, {
        method: 'POST',
        body: JSON.stringify({ email: 'student@mizanutra.test', token: 'unused' }),
      });
      assert.equal(res.status, 410, `Expected 410 on disabled route ${disabledRoute}`);
      assert.equal((res.body as { code?: string }).code, 'FEATURE_DISABLED');
    }
  } finally {
    await srv.close();
  }
});

test('Spoofed X-Forwarded-For cannot bypass rate limit and per-account limiter blocks brute force', async () => {
  const srv = await startTestServer({ trustProxy: 1 });
  try {
    // Behind 1 proxy, the rightmost hop is trusted while leftmost client-spoofed IPs are ignored
    for (let i = 0; i < 20; i++) {
      const res = await reqJson(srv.baseUrl, '/api/auth/login', {
        method: 'POST',
        headers: { 'X-Forwarded-For': `10.0.0.${i}, 198.51.100.77` },
        body: JSON.stringify({ email: `probe${i}@mizanutra.test`, password: 'WrongPassword123' }),
      });
      assert.equal(res.status, 401);
    }

    const blockedIp = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '203.0.113.250, 198.51.100.77' },
      body: JSON.stringify({ email: 'probe99@mizanutra.test', password: 'WrongPassword123' }),
    });
    assert.equal(blockedIp.status, 429, 'Spoofed leftmost X-Forwarded-For must not bypass IP rate limit');

    // Per-account limiter triggers after 10 attempts even when proxy IP rotates
    for (let i = 0; i < 10; i++) {
      const res = await reqJson(srv.baseUrl, '/api/auth/login', {
        method: 'POST',
        headers: { 'X-Forwarded-For': `192.0.2.${10 + i}` },
        body: JSON.stringify({ email: 'victim@mizanutra.test', password: 'WrongPassword123' }),
      });
      assert.equal(res.status, 401);
    }
    const blockedAccount = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '192.0.2.250' },
      body: JSON.stringify({ email: 'victim@mizanutra.test', password: 'WrongPassword123' }),
    });
    assert.equal(blockedAccount.status, 429, 'Per-account limiter must trigger across rotating IPs');
  } finally {
    await srv.close();
  }
});

test('Token revocation survives server restarts on persistent DB', async () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'PersistSecret#2026';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-revoked-restart-'));
  const dbPath = path.join(tmpDir, 'db.sqlite');

  try {
    const srv1 = await startTestServer({ dbPath });
    const login = await reqJson(srv1.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'PersistSecret#2026' }),
    });
    assert.equal(login.status, 200);
    const token = (login.body as { token: string }).token;

    const logout = await reqJson(srv1.baseUrl, '/api/auth/logout', { method: 'POST' }, token);
    assert.equal(logout.status, 200);
    await srv1.close(false);

    // Boot fresh server instance pointing at same dbPath
    const srv2 = await startTestServer({ dbPath });
    const afterRestart = await reqJson(srv2.baseUrl, '/api/admin/state', {}, token);
    assert.equal(afterRestart.status, 401, 'Revoked token must remain revoked after server restart');
    await srv2.close(false);
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Strict Zod validation rejects invalid admin payloads with 400 and caps CSV size/rows', async () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'ZodGuardPass#2026';
  const srv = await startTestServer();
  try {
    const login = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'ZodGuardPass#2026' }),
    });
    const token = (login.body as { token: string }).token;

    // Invalid category
    const badCategory = await reqJson(
      srv.baseUrl,
      '/api/admin/dishes',
      {
        method: 'POST',
        body: JSON.stringify({
          name: { en: 'Bad Cat Dish' },
          dataSource: 'Test',
          category: 'not_a_real_category',
        }),
      },
      token
    );
    assert.equal(badCategory.status, 400);

    // Invalid originNote shape
    const badOriginNote = await reqJson(
      srv.baseUrl,
      '/api/admin/dishes',
      {
        method: 'POST',
        body: JSON.stringify({
          name: { en: 'Bad Note Dish' },
          dataSource: 'Test',
          originNote: { unexpectedField: 123 },
        }),
      },
      token
    );
    assert.equal(badOriginNote.status, 400);

    // Invalid regionalVariations shape
    const badVariations = await reqJson(
      srv.baseUrl,
      '/api/admin/dishes',
      {
        method: 'POST',
        body: JSON.stringify({
          name: { en: 'Bad Var Dish' },
          dataSource: 'Test',
          regionalVariations: [{ arbitraryKey: true }],
        }),
      },
      token
    );
    assert.equal(badVariations.status, 400);

    // Invalid PATCH payload
    const badPatch = await reqJson(
      srv.baseUrl,
      '/api/admin/records/dish/couscous-algerois',
      {
        method: 'PATCH',
        body: JSON.stringify({ per100g: { energyKcal: -50, rogueNutrient: 1 } }),
      },
      token
    );
    assert.equal(badPatch.status, 400);

    // Oversized CSV row count (>500 rows)
    const manyRows = ['name_en', ...Array.from({ length: 505 }, (_, i) => `Food Row ${i}`)].join('\n');
    const badCsv = await reqJson(
      srv.baseUrl,
      '/api/admin/import-csv',
      {
        method: 'POST',
        body: JSON.stringify({ csvText: manyRows }),
      },
      token
    );
    assert.equal(badCsv.status, 400);
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    await srv.close();
  }
});

test('ADMIN_PASSCODE login enforces credentials, disables TOTP routes (410), logs audit, emits ETag, and hides updatedBy', async () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'CuratorStrongPasscode#2026';
  const srv = await startTestServer();
  try {
    // Wrong passcode is rejected with 401
    const badLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'wrong-passcode' }),
    });
    assert.equal(badLogin.status, 401);

    // Valid ADMIN_PASSCODE succeeds
    const okLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'CuratorStrongPasscode#2026' }),
    });
    assert.equal(okLogin.status, 200);
    const loginData = okLogin.body as { token: string; user: { role: string } };
    assert.equal(loginData.user.role, 'admin');
    const token = loginData.token;

    // TOTP routes are disabled (410 FEATURE_DISABLED)
    for (const totpRoute of ['/api/admin/totp/setup', '/api/admin/totp/enable', '/api/admin/totp/disable']) {
      const totpRes = await reqJson(srv.baseUrl, totpRoute, { method: 'POST' }, token);
      assert.equal(totpRes.status, 410, `Expected 410 on disabled route ${totpRoute}`);
      assert.equal((totpRes.body as { code?: string }).code, 'FEATURE_DISABLED');
    }

    // Admin mutation attributes audit log and strips updatedBy from public catalog
    const patch = await reqJson(
      srv.baseUrl,
      '/api/admin/records/dish/couscous-algerois',
      {
        method: 'PATCH',
        body: JSON.stringify({ sourceRef: 'Verified Recipe Model v2' }),
      },
      token
    );
    assert.equal(patch.status, 200);
    assert.equal(
      (patch.body as { auditLog: { actorEmail: string }[] }).auditLog[0].actorEmail,
      'admin@mizanutra.local'
    );

    const pub1 = await reqJson(srv.baseUrl, '/api/encyclopedia/public');
    assert.equal(pub1.status, 200);
    const etag = pub1.headers.get('etag');
    assert.ok(etag, 'Public encyclopedia must emit ETag header');
    assert.ok(
      !pub1.text.includes('admin@mizanutra.local'),
      'Public encyclopedia must NEVER expose admin email / updatedBy'
    );

    const pub304 = await reqJson(srv.baseUrl, '/api/encyclopedia/public', {
      headers: { 'If-None-Match': etag },
    });
    assert.equal(pub304.status, 304, 'Matching If-None-Match must return 304 Not Modified');
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    await srv.close();
  }
});

test('Daily Meal Diary /api/diary enforces authentication, schema validation, and user-scoped persistence', async () => {
  const srv = await startTestServer();
  try {
    const unauth = await reqJson(srv.baseUrl, '/api/diary?date=2026-04-01');
    assert.equal(unauth.status, 401);

    const hash = await hashPassword('MemberPass2026!Secure');
    await srv.store.mutate((draft) => {
      draft.users.push({
        id: 'usr-diary-1',
        email: 'amina@mizanutra.dz',
        displayName: 'Amina',
        role: 'user',
        passwordHash: hash,
        createdAt: new Date().toISOString(),
        emailVerified: true,
      });
    });

    const login = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'amina@mizanutra.dz', password: 'MemberPass2026!Secure' }),
    });
    assert.equal(login.status, 200);
    const token = (login.body as { token: string }).token;

    const putBad = await reqJson(
      srv.baseUrl,
      '/api/diary',
      {
        method: 'PUT',
        body: JSON.stringify({ date: 'invalid-date', entries: [] }),
      },
      token
    );
    assert.equal(putBad.status, 400);

    const putOk = await reqJson(
      srv.baseUrl,
      '/api/diary',
      {
        method: 'PUT',
        body: JSON.stringify({
          date: '2026-04-01',
          entries: [
            {
              id: 'entry-1',
              mealSlot: 'iftar',
              itemKind: 'dish',
              itemId: 'chorba-frik',
              label: { en: 'Chorba Frik', fr: 'Chorba Frik', ar: 'شربة فريك' },
              grams: 250,
              unitLabel: '1 bowl (250 g)',
            },
          ],
          targets: { calories: 2100, proteinG: 80, carbsG: 250, fatG: 70, sodiumMg: 2000 },
        }),
      },
      token
    );
    assert.equal(putOk.status, 200);

    const getOk = await reqJson(srv.baseUrl, '/api/diary?date=2026-04-01', {}, token);
    assert.equal(getOk.status, 200);
    assert.ok(getOk.headers.get('x-request-id'), 'API responses must emit X-Request-Id header');
    assert.equal(getOk.headers.get('cache-control'), 'no-store');
    const diary = (getOk.body as { diary: { entries: { itemId: string }[] } | null }).diary;
    assert.ok(diary);
    assert.equal(diary.entries.length, 1);
    assert.equal(diary.entries[0].itemId, 'chorba-frik');
  } finally {
    await srv.close();
  }
});

