import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createApiAppAsync } from './app.ts';
import { AuthService, hashPassword } from './auth.ts';
import { createMailerFromEnv, type Mailer } from './mailer.ts';
import { ServerDataStore } from './store.ts';
import { createSentryReporter, scrubSensitiveData } from './telemetry.ts';
import { computeTotpCode } from './totp.ts';

import {
  assertProductionStartupConfig,
  evaluateProductionConfig,
  resolveBuildSiteUrl,
  resolveConditionGuidesEnabled,
} from './releaseConfig.ts';

async function startTestServer(options: {
  dbPath?: string;
  trustProxy?: number | boolean | string;
  mailer?: Mailer;
  allowPublicSignup?: boolean;
  enableEmailFlows?: boolean;
  totpEncryptionKey?: string;
  enableConditionGuides?: boolean;
  siteUrl?: string;
  allowSqliteInProduction?: boolean;
  sessionSecret?: string;
} = {}) {
  const ownTmp = !options.dbPath;
  const tmpDir = ownTmp ? fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-sec-test-')) : path.dirname(options.dbPath!);
  const dbPath = options.dbPath ?? path.join(tmpDir, 'db.sqlite');
  const { app, store, auth } = await createApiAppAsync({
    dbPath,
    sessionSecret: options.sessionSecret ?? 'test-session-secret-0123456789abcdef',
    trustProxy: options.trustProxy,
    mailer: options.mailer,
    allowPublicSignup: options.allowPublicSignup,
    enableEmailFlows: options.enableEmailFlows,
    totpEncryptionKey: options.totpEncryptionKey,
    enableConditionGuides: options.enableConditionGuides,
    siteUrl: options.siteUrl,
    allowSqliteInProduction: options.allowSqliteInProduction,
  });

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    app,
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

test('Public registration is disabled (410) and existing standard member role is blocked from /api/admin/* (403)', async () => {
  const srv = await startTestServer();
  try {
    // 1. Public registration returns 410 FEATURE_DISABLED and creates no user
    const reg1 = await reqJson(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'student@mizanutra.test',
        displayName: 'Nutrition Student',
        password: 'StudentPassword!2026',
        role: 'admin',
      }),
    });
    assert.equal(reg1.status, 410);
    assert.equal((reg1.body as { code?: string }).code, 'FEATURE_DISABLED');
    assert.equal(srv.store.findUserByEmail('student@mizanutra.test'), undefined);

    // 2. Existing standard user in SQLite signs in with role 'user' and gets 403 on /api/admin/*
    const memberHash = await hashPassword('StudentPassword!2026');
    await srv.store.mutate((draft) => {
      draft.users.push({
        id: 'usr-existing-1',
        email: 'student@mizanutra.test',
        displayName: 'Nutrition Student',
        role: 'user',
        passwordHash: memberHash,
        createdAt: new Date().toISOString(),
        emailVerified: true,
      });
    });

    const loginRes = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'student@mizanutra.test',
        password: 'StudentPassword!2026',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = loginRes.body as { token: string; user: { role: string } };
    assert.equal(loginData.user.role, 'user');

    const forbidden = await reqJson(srv.baseUrl, '/api/admin/state', {}, loginData.token);
    assert.equal(forbidden.status, 403);

    // 3. Disabled verification / SMTP password-reset routes return 410 FEATURE_DISABLED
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

test('ADMIN_PASSCODE login enforces credentials, rejects TOTP for env-admin (400), logs audit, emits ETag, and hides updatedBy', async () => {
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

    // TOTP routes require a named admin DB account (reject env-admin with 400 TOTP_REQUIRES_NAMED_ADMIN)
    for (const totpRoute of ['/api/admin/totp/setup', '/api/admin/totp/enable', '/api/admin/totp/disable']) {
      const totpRes = await reqJson(
        srv.baseUrl,
        totpRoute,
        { method: 'POST', body: JSON.stringify({ code: '123456', password: 'x' }) },
        token
      );
      assert.equal(totpRes.status, 400, `Expected 400 for env-admin on ${totpRoute}`);
      assert.equal((totpRes.body as { code?: string }).code, 'TOTP_REQUIRES_NAMED_ADMIN');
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

test('Phase 0 integrity: /api/encyclopedia/public strips provisionalPer100g & unlinked admin cannot sign off expert review (403)', async () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'Phase0Integrity#2026';
  const srv = await startTestServer();
  try {
    const login = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'Phase0Integrity#2026' }),
    });
    assert.equal(login.status, 200);
    const token = (login.body as { token: string }).token;

    // 1. Admin without linked reviewerId cannot assign an expert review
    const unlinkedReviewAttempt = await reqJson(
      srv.baseUrl,
      '/api/admin/records/dish/couscous-algerois',
      {
        method: 'PATCH',
        body: JSON.stringify({
          review: {
            reviewerId: 'rev-fake',
            reviewedAt: '2026-03-15',
            scope: 'nutrient-values',
          },
        }),
      },
      token
    );
    assert.equal(unlinkedReviewAttempt.status, 403);
    assert.equal((unlinkedReviewAttempt.body as { code?: string }).code, 'REVIEWER_ROLE_REQUIRED');

    // 2. Creating an approved research_needed food keeps provisionalPer100g private and masks public per100g
    const createdResearch = await reqJson(
      srv.baseUrl,
      '/api/admin/foods',
      {
        method: 'POST',
        body: JSON.stringify({
          name: { en: 'Desert Caper Experimental', fr: 'Câpre du Désert', ar: 'كبار صحراوي' },
          sourceRef: 'Preliminary draft pending lab assay',
          dataOrigin: 'research_needed',
          approvalStatus: 'approved',
          per100g: { energyKcal: 210, sodiumMg: 999 },
        }),
      },
      token
    );
    assert.equal(createdResearch.status, 201);

    const pub = await reqJson(srv.baseUrl, '/api/encyclopedia/public');
    assert.equal(pub.status, 200);
    assert.ok(!pub.text.includes('provisionalPer100g'), 'Public payload must never expose provisionalPer100g');
    const pubFoods = (pub.body as { publishedFoods: Array<{ id: string; per100g: { energyKcal: number | null; sodiumMg: number | null } }> }).publishedFoods;
    const desertCaper = pubFoods.find((f) => f.id.includes('desert-caper'));
    assert.ok(desertCaper);
    assert.equal(desertCaper.per100g.energyKcal, null);
    assert.equal(desertCaper.per100g.sodiumMg, null);
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    await srv.close();
  }
});

test('Phase 2: Named admin encrypted TOTP 2FA + single-use recovery codes + disable lifecycle', async () => {
  const srv = await startTestServer({ totpEncryptionKey: 'totp-aes-gcm-secret-key-2026' });
  try {
    const pw = 'CuratorAdmin#2026';
    const pwHash = await hashPassword(pw);
    await srv.store.mutate((draft) => {
      draft.users.push({
        id: 'adm-totp-1',
        email: 'curator@mizanutra.dz',
        displayName: 'Clinical Curator',
        role: 'admin',
        passwordHash: pwHash,
        createdAt: new Date().toISOString(),
        emailVerified: true,
      });
    });

    const login1 = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email: 'curator@mizanutra.dz', password: pw }),
    });
    assert.equal(login1.status, 200);
    const token1 = (login1.body as { token: string }).token;

    // 1. Setup stores AES-256-GCM envelope in DB (never plain Base32)
    const setupRes = await reqJson(srv.baseUrl, '/api/admin/totp/setup', { method: 'POST' }, token1);
    assert.equal(setupRes.status, 200);
    const { secret, otpauthUri } = setupRes.body as { secret: string; otpauthUri: string };
    assert.ok(secret.length >= 16);
    assert.ok(otpauthUri.startsWith('otpauth://totp/MIZANUTRA:'));
    const storedBeforeEnable = srv.store.findUserById('adm-totp-1');
    const encSecret = storedBeforeEnable?.totpSecret;
    assert.ok(encSecret && encSecret.startsWith('v1:'));
    assert.equal(encSecret.includes(secret), false);

    // 2. Enable rejects bad code and accepts live TOTP code, returning 8 single-use recovery codes
    const badEnable = await reqJson(
      srv.baseUrl,
      '/api/admin/totp/enable',
      { method: 'POST', body: JSON.stringify({ code: '000000' }) },
      token1
    );
    assert.equal(badEnable.status, 400);

    const liveCode = computeTotpCode(secret);
    const okEnable = await reqJson(
      srv.baseUrl,
      '/api/admin/totp/enable',
      { method: 'POST', body: JSON.stringify({ code: liveCode }) },
      token1
    );
    assert.equal(okEnable.status, 200);
    const { recoveryCodes } = okEnable.body as { enabled: boolean; recoveryCodes: string[] };
    assert.equal(recoveryCodes.length, 8);

    // 3. Subsequent login without code returns 401 TOTP_REQUIRED
    const missing2fa = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email: 'curator@mizanutra.dz', password: pw }),
    });
    assert.equal(missing2fa.status, 401);
    assert.equal((missing2fa.body as { code?: string }).code, 'TOTP_REQUIRED');

    // 4. Login with valid TOTP succeeds
    const okWithTotp = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'curator@mizanutra.dz',
        password: pw,
        totpCode: computeTotpCode(secret),
      }),
    });
    assert.equal(okWithTotp.status, 200);
    assert.equal((okWithTotp.body as { user: { totpEnabled?: boolean } }).user.totpEnabled, true);

    // 5. Recovery code works ONCE and cannot be replayed
    const singleRecovery = recoveryCodes[0];
    const okRecovery = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'curator@mizanutra.dz',
        password: pw,
        recoveryCode: singleRecovery,
      }),
    });
    assert.equal(okRecovery.status, 200);

    const replayRecovery = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'curator@mizanutra.dz',
        password: pw,
        recoveryCode: singleRecovery,
      }),
    });
    assert.equal(replayRecovery.status, 401);
    assert.equal((replayRecovery.body as { code?: string }).code, 'INVALID_TOTP_CODE');

    // 6. Disable TOTP clears secret and allows standard password login again
    const disableRes = await reqJson(
      srv.baseUrl,
      '/api/admin/totp/disable',
      {
        method: 'POST',
        body: JSON.stringify({ password: pw, code: computeTotpCode(secret) }),
      },
      token1
    );
    assert.equal(disableRes.status, 200);
    assert.equal(srv.store.findUserById('adm-totp-1')?.totpEnabled, false);
  } finally {
    await srv.close();
  }
});

test('Phase 2: Optional SMTP email verification, password reset, and Law 18-07 export/self-deletion', async () => {
  const sentEmails: { to: string; subject: string; text: string }[] = [];
  const mockMailer: Mailer = {
    isConfigured: true,
    async sendMail(msg) {
      sentEmails.push({ to: msg.to, subject: msg.subject, text: msg.text });
    },
  };
  const srv = await startTestServer({
    mailer: mockMailer,
    allowPublicSignup: true,
    enableEmailFlows: true,
  });

  try {
    // 1. Register stores hashed verification token and sends verification mail
    const reg = await reqJson(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'amina.diet@mizanutra.dz',
        displayName: 'Dr. Amina',
        password: 'InitialPassword#2026',
      }),
    });
    assert.equal(reg.status, 201);
    assert.equal(sentEmails.length, 1);

    const verifyTokenMatch = sentEmails[0].text.match(/Verification token:\s*([A-Za-z0-9_-]+)/);
    assert.ok(verifyTokenMatch?.[1], 'Verification email must contain token');
    const verifyToken = verifyTokenMatch[1];

    // 2. Unverified login blocked with 403 EMAIL_NOT_VERIFIED
    const unverifiedLogin = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'amina.diet@mizanutra.dz', password: 'InitialPassword#2026' }),
    });
    assert.equal(unverifiedLogin.status, 403);
    assert.equal((unverifiedLogin.body as { code?: string }).code, 'EMAIL_NOT_VERIFIED');

    // 3. Verify email unlocks login
    const verifyRes = await reqJson(srv.baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: verifyToken }),
    });
    assert.equal(verifyRes.status, 200);

    // 4. Forgot password -> reset password -> login with new password
    const forgotRes = await reqJson(srv.baseUrl, '/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'amina.diet@mizanutra.dz' }),
    });
    assert.equal(forgotRes.status, 200);
    assert.equal(sentEmails.length, 2);
    const resetTokenMatch = sentEmails[1].text.match(/Reset token:\s*([A-Za-z0-9_-]+)/);
    assert.ok(resetTokenMatch?.[1]);

    const resetRes = await reqJson(srv.baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: resetTokenMatch[1], newPassword: 'UpdatedPassword#2026' }),
    });
    assert.equal(resetRes.status, 200);

    const okLogin = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'amina.diet@mizanutra.dz', password: 'UpdatedPassword#2026' }),
    });
    assert.equal(okLogin.status, 200);
    const token = (okLogin.body as { token: string }).token;

    // 5. Save a diary entry, export JSON + CSV (no passwordHash), then permanently self-delete account
    await reqJson(
      srv.baseUrl,
      '/api/diary',
      {
        method: 'PUT',
        body: JSON.stringify({
          date: '2026-04-02',
          entries: [
            {
              id: 'e1',
              mealSlot: 'lunch',
              itemKind: 'dish',
              itemId: 'chorba-frik',
              label: { en: 'Chorba Frik', fr: 'Chorba Frik', ar: 'شربة فريك' },
              grams: 250,
            },
          ],
        }),
      },
      token
    );

    const exportJsonRes = await reqJson(srv.baseUrl, '/api/auth/export?format=json', {}, token);
    assert.equal(exportJsonRes.status, 200);
    assert.ok(!exportJsonRes.text.includes('passwordHash'));
    const exported = JSON.parse(exportJsonRes.text) as {
      account: { email: string };
      diaries: { date: string }[];
    };
    assert.equal(exported.account.email, 'amina.diet@mizanutra.dz');
    assert.equal(exported.diaries.length, 1);

    const exportCsvRes = await reqJson(srv.baseUrl, '/api/auth/export?format=csv', {}, token);
    assert.equal(exportCsvRes.status, 200);
    assert.ok(exportCsvRes.text.includes('chorba-frik'));

    const wrongDelete = await reqJson(
      srv.baseUrl,
      '/api/auth/account',
      { method: 'DELETE', body: JSON.stringify({ password: 'WrongPassword123' }) },
      token
    );
    assert.equal(wrongDelete.status, 401);

    const okDelete = await reqJson(
      srv.baseUrl,
      '/api/auth/account',
      { method: 'DELETE', body: JSON.stringify({ password: 'UpdatedPassword#2026' }) },
      token
    );
    assert.equal(okDelete.status, 200);
    assert.equal(srv.store.findUserByEmail('amina.diet@mizanutra.dz'), undefined);

    const postDeleteStatus = await reqJson(srv.baseUrl, '/api/auth/export', {}, token);
    assert.equal(postDeleteStatus.status, 401, 'Token must be revoked after account self-deletion');
  } finally {
    await srv.close();
  }
});
import { SERVER_ERROR_CODES } from '../src/utils/errorMessages.ts';

test('Phase 3: All non-2xx API error responses return standardized codes present in errorMessages catalog', async () => {
  const srv = await startTestServer();
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'Phase3Test#2026';
  try {
    const allowedCodes = new Set<string>(SERVER_ERROR_CODES);

    // Unknown /api/* route
    const notFound = await reqJson(srv.baseUrl, '/api/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.equal((notFound.body as { code?: string }).code, 'API_NOT_FOUND');

    // Malformed JSON
    const badJsonRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":',
    });
    const badJson = (await badJsonRes.json()) as { code?: string };
    assert.equal(badJsonRes.status, 400);
    assert.equal(badJson.code, 'INVALID_JSON_BODY');

    // Admin login & admin mutations
    const admLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'Phase3Test#2026' }),
    });
    assert.equal(admLogin.status, 200);
    const token = (admLogin.body as { token: string }).token;

    const checks = [
      await reqJson(srv.baseUrl, '/api/diary', { method: 'PUT', body: JSON.stringify({}) }, token),
      await reqJson(srv.baseUrl, '/api/admin/records/invalid/xyz', { method: 'PATCH', body: JSON.stringify({}) }, token),
      await reqJson(srv.baseUrl, '/api/admin/records/dish/does-not-exist', { method: 'PATCH', body: JSON.stringify({}) }, token),
      await reqJson(srv.baseUrl, '/api/admin/approvals', { method: 'PATCH', body: JSON.stringify({ key: 'dish:couscous-algerois', status: 'rejected' }) }, token),
      await reqJson(srv.baseUrl, '/api/admin/records/dish/couscous-algerois', { method: 'DELETE' }, token),
      await reqJson(
        srv.baseUrl,
        '/api/admin/foods',
        {
          method: 'POST',
          body: JSON.stringify({
            name: { en: 'Deglet Nour Dates, Pitted (Raw)' },
            state: 'raw',
            sourceRef: 'Dup test',
          }),
        },
        token
      ),
    ];

    for (const c of checks) {
      assert.ok(c.status >= 400, `Expected error status, got ${c.status}`);
      const code = (c.body as { code?: string }).code;
      assert.ok(code && allowedCodes.has(code), `Missing or unregistered code "${code}" on status ${c.status}`);
    }
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    await srv.close();
  }
});
import { prerenderDistHtml } from '../scripts/prerender-seo.ts';
import { attachProductionStaticRoutes } from './staticHandler.ts';

test('Phase 5: Static SEO prerendering emits route HTML and production server returns true HTTP 404 on unknown routes', async () => {
  const srv = await startTestServer();
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-dist-test-'));
  try {
    const templateHtml = `<!doctype html>
<html lang="en">
  <head>
    <title>MIZANUTRA — Placeholder</title>
    <meta name="description" content="Placeholder description" />
    <meta property="og:title" content="Placeholder" />
    <meta property="og:description" content="Placeholder" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="/og-card.jpg" />
    <meta name="twitter:image" content="/og-card.jpg" />
  </head>
  <body><div id="root"></div></body>
</html>`;
    fs.writeFileSync(path.join(tmpDist, 'index.html'), templateHtml, 'utf8');

    const count = prerenderDistHtml(tmpDist, 'https://preview.mizanutra.dz');
    assert.ok(count >= 40);

    attachProductionStaticRoutes(srv.app, tmpDist, srv.store);

    // 1. Known home route -> 200 with canonical + WebApplication JSON-LD
    const homeRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('<link rel="canonical" href="https://preview.mizanutra.dz/" />'));
    assert.ok(homeHtml.includes('"@type":"WebApplication"'));

    // 2. Approved dish route -> 200 with dish title & Recipe JSON-LD
    const dishRes = await fetch(`${srv.baseUrl}/dishes/couscous-algerois`);
    assert.equal(dishRes.status, 200);
    const dishHtml = await dishRes.text();
    assert.ok(dishHtml.includes('Couscous Algérois'));
    assert.ok(dishHtml.includes('"@type":"Recipe"'));

    // 3. Approved food route -> 200 with food metadata
    const foodRes = await fetch(`${srv.baseUrl}/foods/dates-deglet-nour-raw`);
    assert.equal(foodRes.status, 200);
    const foodHtml = await foodRes.text();
    assert.ok(foodHtml.includes('Deglet Nour Dates'));

    // 4. Unknown route -> true HTTP 404 with noindex 404.html
    const unknownRes = await fetch(`${srv.baseUrl}/this-page-does-not-exist`);
    assert.equal(unknownRes.status, 404);
    const unknownHtml = await unknownRes.text();
    assert.ok(unknownHtml.includes('Page Not Found (404)'));
    assert.ok(unknownHtml.includes('noindex, nofollow'));

    // 5. Unknown dish id -> true HTTP 404
    const unknownDishRes = await fetch(`${srv.baseUrl}/dishes/does-not-exist-999`);
    assert.equal(unknownDishRes.status, 404);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
    await srv.close();
  }
});

test('Phase 6: Public feedback reporting validates inputs, enforces admin moderation auth, and updates feedback status', async () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'Phase6Feedback#2026';
  const srv = await startTestServer();
  try {
    // 1. Invalid feedback payload (too short message / bad URL) -> 400 VALIDATION_FAILED
    const badFeedback = await reqJson(srv.baseUrl, '/api/feedback', {
      method: 'POST',
      body: JSON.stringify({
        recordKey: 'food:green-olives-brined',
        category: 'source_correction',
        message: 'short',
        suggestedSourceUrl: 'not-a-valid-url',
      }),
    });
    assert.equal(badFeedback.status, 400);
    assert.equal((badFeedback.body as { code?: string }).code, 'VALIDATION_ERROR');

    // 2. Valid public submission -> 201
    const okFeedback = await reqJson(srv.baseUrl, '/api/feedback', {
      method: 'POST',
      body: JSON.stringify({
        recordKey: 'food:green-olives-brined',
        category: 'source_correction',
        message: 'USDA FDC 169094 is ripe olives; recommend checking green pickled olives dataset.',
        suggestedSourceUrl: 'https://fdc.nal.usda.gov/',
        contactEmail: 'nutrition@univ-alger.dz',
      }),
    });
    assert.equal(okFeedback.status, 201);
    const createdId = (okFeedback.body as { report: { id: string; status: string } }).report.id;
    assert.ok(createdId.startsWith('fb-'));
    assert.equal((okFeedback.body as { report: { status: string } }).report.status, 'open');

    // 3. Unauthenticated or non-admin user cannot read/moderate feedback queue
    const unauthQueue = await reqJson(srv.baseUrl, '/api/admin/feedback');
    assert.equal(unauthQueue.status, 401);

    const hash = await hashPassword('MemberPass#2026');
    await srv.store.mutate((draft) => {
      draft.users.push({
        id: 'usr-fb-nonadmin',
        email: 'member@mizanutra.dz',
        displayName: 'Member',
        role: 'user',
        passwordHash: hash,
        createdAt: new Date().toISOString(),
        emailVerified: true,
      });
    });
    const memberLogin = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'member@mizanutra.dz', password: 'MemberPass#2026' }),
    });
    const memberToken = (memberLogin.body as { token: string }).token;
    const forbiddenQueue = await reqJson(srv.baseUrl, '/api/admin/feedback', {}, memberToken);
    assert.equal(forbiddenQueue.status, 403);

    // 4. Admin lists queue, gets 404 FEEDBACK_NOT_FOUND on missing id, and updates existing report
    const adminLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'Phase6Feedback#2026' }),
    });
    const adminToken = (adminLogin.body as { token: string }).token;

    const listRes = await reqJson(srv.baseUrl, '/api/admin/feedback', {}, adminToken);
    assert.equal(listRes.status, 200);
    const reports = (listRes.body as { feedbackReports: Array<{ id: string; status: string }> }).feedbackReports;
    assert.equal(reports.length, 1);
    assert.equal(reports[0].id, createdId);

    const missingPatch = await reqJson(
      srv.baseUrl,
      '/api/admin/feedback/fb-nonexistent',
      { method: 'PATCH', body: JSON.stringify({ status: 'resolved' }) },
      adminToken
    );
    assert.equal(missingPatch.status, 404);
    assert.equal((missingPatch.body as { code?: string }).code, 'FEEDBACK_NOT_FOUND');

    const okPatch = await reqJson(
      srv.baseUrl,
      `/api/admin/feedback/${createdId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          adminNotes: 'Flagged specificationConfirmed=false on green-olives-brined.',
        }),
      },
      adminToken
    );
    assert.equal(okPatch.status, 200);
    const updatedReport = (okPatch.body as { report: { status: string; adminNotes?: string } }).report;
    assert.equal(updatedReport.status, 'resolved');
    assert.ok(updatedReport.adminNotes?.includes('specificationConfirmed=false'));
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    await srv.close();
  }
});

test('Phase 8: Recursive PII scrubber, Sentry transport redaction, X-Request-Id, and GET /api/admin/metrics', async () => {
  // 1. Recursive scrubber redacts keys, nested headers, inline emails/tokens, and handles circular objects
  const circular: Record<string, unknown> = {
    safeField: 'dish:couscous-algerois',
    email: 'clinician@hospital.dz',
    contactEmail: 'reporter@univ.dz',
    passcode: 'SuperSecret#123',
    totpSecret: 'JBSWY3DPEHPK3PXP',
    totpRecoveryHashes: ['hash-1', 'hash-2'],
    headers: {
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.secret',
      cookie: 'session=abc',
      'x-request-id': 'req-123',
    },
    nested: [
      {
        message: 'Failed for user alice@example.com with Bearer topsecret.jwt.token',
        recordKey: 'food:green-olives-brined',
      },
    ],
  };
  circular.self = circular;

  const scrubbed = scrubSensitiveData(circular) as Record<string, unknown>;
  assert.equal(scrubbed.safeField, 'dish:couscous-algerois');
  assert.equal(scrubbed.email, '[REDACTED]');
  assert.equal(scrubbed.contactEmail, '[REDACTED]');
  assert.equal(scrubbed.passcode, '[REDACTED]');
  assert.equal(scrubbed.totpSecret, '[REDACTED]');
  assert.equal(scrubbed.totpRecoveryHashes, '[REDACTED]');
  assert.equal(scrubbed.self, '[CIRCULAR]');
  const scrubbedHeaders = scrubbed.headers as Record<string, unknown>;
  assert.equal(scrubbedHeaders.authorization, '[REDACTED]');
  assert.equal(scrubbedHeaders.cookie, '[REDACTED]');
  assert.equal(scrubbedHeaders['x-request-id'], 'req-123');
  const serializedScrubbed = JSON.stringify(scrubbed);
  assert.ok(!serializedScrubbed.includes('clinician@hospital.dz'));
  assert.ok(!serializedScrubbed.includes('alice@example.com'));
  assert.ok(!serializedScrubbed.includes('topsecret.jwt.token'));
  assert.ok(!serializedScrubbed.includes('JBSWY3DPEHPK3PXP'));

  // 2. Optional Sentry reporter strips PII before invoking transport
  let capturedUrl = '';
  let capturedBody = '';
  let capturedSentryAuth = '';
  const reporter = createSentryReporter({
    dsn: 'https://publicKey123@o450000.ingest.sentry.io/999',
    environment: 'staging',
    release: 'sha-test-1',
    transport: async (url, init) => {
      capturedUrl = url;
      capturedBody = String(init.body ?? '');
      capturedSentryAuth = String((init.headers as Record<string, string>)['X-Sentry-Auth'] ?? '');
      return new Response('{}', { status: 200 });
    },
  });
  assert.equal(reporter.isConfigured, true);
  const sent = await reporter.captureException(
    new Error('Crash for patient@clinic.dz using Bearer my.secret.token'),
    {
      requestId: 'req-p8-1',
      method: 'POST',
      path: '/api/feedback',
      extra: { contactEmail: 'hidden@clinic.dz', safeId: 'dish:rechta-algeroise' },
    }
  );
  assert.equal(sent, true);
  assert.equal(capturedUrl, 'https://o450000.ingest.sentry.io/api/999/store/');
  assert.ok(capturedSentryAuth.includes('sentry_key=publicKey123'));
  assert.ok(!capturedBody.includes('patient@clinic.dz'));
  assert.ok(!capturedBody.includes('hidden@clinic.dz'));
  assert.ok(!capturedBody.includes('my.secret.token'));
  assert.ok(capturedBody.includes('dish:rechta-algeroise'));

  // 3. Server GET /api/admin/metrics enforcement, X-Request-Id header, and zero-PII counters
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'Phase8Metrics#2026';
  const srv = await startTestServer();
  try {
    const unauthMetrics = await reqJson(srv.baseUrl, '/api/admin/metrics');
    assert.equal(unauthMetrics.status, 401);
    assert.ok(unauthMetrics.headers.get('x-request-id'));

    const hash = await hashPassword('MemberMetrics#2026');
    await srv.store.mutate((draft) => {
      draft.users.push({
        id: 'usr-p8-member',
        email: 'member-p8@mizanutra.dz',
        displayName: 'Member P8',
        role: 'user',
        passwordHash: hash,
        createdAt: new Date().toISOString(),
        emailVerified: true,
      });
    });
    const memberLogin = await reqJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'member-p8@mizanutra.dz', password: 'MemberMetrics#2026' }),
    });
    const memberToken = (memberLogin.body as { token: string }).token;
    const forbiddenMetrics = await reqJson(srv.baseUrl, '/api/admin/metrics', {}, memberToken);
    assert.equal(forbiddenMetrics.status, 403);

    await reqJson(srv.baseUrl, '/api/feedback', {
      method: 'POST',
      body: JSON.stringify({
        recordKey: 'dish:couscous-algerois',
        category: 'other',
        message: 'Confirming telemetry counter increments without storing PII in metrics.',
        contactEmail: 'reporter-p8@mizanutra.dz',
      }),
    });

    const adminLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'Phase8Metrics#2026' }),
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = (adminLogin.body as { token: string }).token;

    const metricsRes = await reqJson(srv.baseUrl, '/api/admin/metrics', {}, adminToken);
    assert.equal(metricsRes.status, 200);
    assert.equal(metricsRes.headers.get('cache-control'), 'no-store');
    assert.ok(metricsRes.headers.get('x-request-id'));

    const payload = metricsRes.body as {
      ok: boolean;
      storage: { driver: string; ok: boolean };
      sentryConfigured: boolean;
      metrics: {
        httpRequestsTotal: number;
        httpRequestsByStatusClass: { '2xx': number; '4xx': number };
        authFailuresTotal: number;
        feedbackSubmissionsTotal: number;
      };
    };
    assert.equal(payload.ok, true);
    assert.equal(payload.storage.driver, 'sqlite');
    assert.equal(typeof payload.sentryConfigured, 'boolean');
    assert.ok(payload.metrics.httpRequestsTotal >= 4);
    assert.ok(payload.metrics.httpRequestsByStatusClass['2xx'] >= 2);
    assert.ok(payload.metrics.httpRequestsByStatusClass['4xx'] >= 2);
    assert.ok(payload.metrics.authFailuresTotal >= 2);
    assert.equal(payload.metrics.feedbackSubmissionsTotal, 1);

    const metricsJson = JSON.stringify(payload);
    assert.ok(!metricsJson.includes('member-p8@mizanutra.dz'));
    assert.ok(!metricsJson.includes('reporter-p8@mizanutra.dz'));
    assert.ok(!metricsJson.includes('Phase8Metrics#2026'));
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    await srv.close();
  }
});

test('Phase 1: POST /api/admin/dishes ignores legacy conditionNotes and SQLite migration strips them idempotently', async () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'Phase1Migration#2026';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-p1-mig-'));
  const dbPath = path.join(tmpDir, 'legacy.sqlite');

  // Seed legacy SQLite rows containing conditionNotes before starting server
  const seedConn = new DatabaseSync(dbPath);
  seedConn.exec(`
    CREATE TABLE IF NOT EXISTS admin_dishes (seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, data_json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS record_overrides (record_key TEXT PRIMARY KEY, data_json TEXT NOT NULL);
  `);
  seedConn
    .prepare('INSERT INTO admin_dishes (seq, id, data_json) VALUES (?, ?, ?)')
    .run(
      0,
      'legacy-dish-1',
      JSON.stringify({
        id: 'legacy-dish-1',
        name: { en: 'Legacy Test Dish', fr: 'Plat Test', ar: 'طبق تجريبي' },
        region: { en: 'Algiers', fr: 'Alger', ar: 'الجزائر' },
        category: 'regional_dish',
        preparationState: 'cooked',
        servingSizeG: 200,
        servingLabel: { en: '200 g', fr: '200 g', ar: '200 غ' },
        description: { en: 'Test', fr: 'Test', ar: 'تجربة' },
        keyIngredients: { en: 'Test', fr: 'Test', ar: 'تجربة' },
        cookingMethod: { en: 'Simmered', fr: 'Mijoté', ar: 'مطبوخ' },
        per100g: {
          energyKcal: 120, proteinG: 5, carbsG: 15, fiberG: 2, sugarG: 2, totalFatG: 4, saturatedFatG: 1,
          sodiumMg: 200, potassiumMg: 200, phosphorusMg: 80, calciumMg: 30, ironMg: 1, vitaminCMg: 5,
        },
        glycemicContext: { en: 'Moderate.', fr: 'Modéré.', ar: 'متوسط.' },
        conditionNotes: [{ condition: 'diabetes', focusLevel: 'high_attention', note: { en: 'old' }, preparationTip: { en: 'old' } }],
        dataSource: 'Legacy audit fixture',
        dataOrigin: 'estimated',
      })
    );
  seedConn
    .prepare('INSERT INTO record_overrides (record_key, data_json) VALUES (?, ?)')
    .run(
      'dish:couscous-algerois',
      JSON.stringify({
        servingSizeG: 350,
        conditionNotes: [{ condition: 'hypertension', focusLevel: 'high_attention' }],
      })
    );
  seedConn.close();

  const srv = await startTestServer({ dbPath });
  try {
    // 1. Loaded DB has stripped conditionNotes from legacy dish and override
    const loadedDish = srv.store.read().adminDishes.find((d) => d.id === 'legacy-dish-1') as
      | Record<string, unknown>
      | undefined;
    assert.ok(loadedDish);
    assert.equal('conditionNotes' in loadedDish, false);

    const loadedOverride = srv.store.read().recordOverrides['dish:couscous-algerois'] as
      | Record<string, unknown>
      | undefined;
    assert.ok(loadedOverride);
    assert.equal('conditionNotes' in loadedOverride, false);

    // 2. Verify SQLite persisted rows on disk also no longer contain conditionNotes (idempotent)
    const verifyConn = new DatabaseSync(dbPath);
    const dishJsonRow = verifyConn
      .prepare('SELECT data_json FROM admin_dishes WHERE id = ?')
      .get('legacy-dish-1') as { data_json: string };
    assert.equal(dishJsonRow.data_json.includes('conditionNotes'), false);
    verifyConn.close();

    // 3. Re-opening store is idempotent and succeeds cleanly
    const secondOpen = new ServerDataStore(dbPath);
    await secondOpen.init();
    assert.equal('conditionNotes' in (secondOpen.read().adminDishes[0] as unknown as Record<string, unknown>), false);
    await secondOpen.close();

    // 4. POST /api/admin/dishes with legacy conditionNotes field succeeds (201) and ignores conditionNotes
    const adminLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'Phase1Migration#2026' }),
    });
    const adminToken = (adminLogin.body as { token: string }).token;

    const createRes = await reqJson(
      srv.baseUrl,
      '/api/admin/dishes',
      {
        method: 'POST',
        body: JSON.stringify({
          name: { en: 'Zfiti Modern Dish Test', fr: 'Plat Test Moderne', ar: 'طبق حديث' },
          dataSource: 'Test source',
          dataOrigin: 'estimated',
          per100g: {
            energyKcal: 110, proteinG: 4, carbsG: 14, fiberG: 2, sugarG: 1, totalFatG: 3, saturatedFatG: 0.8,
            sodiumMg: 150, potassiumMg: 180, phosphorusMg: 70, calciumMg: 25, ironMg: 0.9, vitaminCMg: 4,
          },
          conditionNotes: [
            {
              condition: 'diabetes',
              focusLevel: 'high_attention',
              note: { en: 'Legacy note' },
              preparationTip: { en: 'Legacy tip' },
            },
          ],
        }),
      },
      adminToken
    );
    assert.equal(createRes.status, 201);
    const createdDish = (createRes.body as { dish: Record<string, unknown> }).dish;
    assert.equal('conditionNotes' in createdDish, false);
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

import { EXPERT_REVIEWERS } from '../src/data/reviewers.ts';

test('Condition Guides API: auth guards, public ETag cache, governance 403 relaxation block, reviewer sign-off, feedback & restart persistence', async () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'ConditionGov#2026';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-cond-gov-'));
  const dbPath = path.join(tmpDir, 'db.sqlite');

  let srv: Awaited<ReturnType<typeof startTestServer>> | null = null;
  let srv2: Awaited<ReturnType<typeof startTestServer>> | null = null;

  try {
    srv = await startTestServer({ dbPath });

    // 1. All /api/admin/conditions* endpoints reject unauthenticated callers with 401
    for (const ep of [
      { method: 'GET', path: '/api/admin/conditions' },
      { method: 'GET', path: '/api/admin/conditions/csv' },
      { method: 'POST', path: '/api/admin/conditions/import-csv', body: { csvText: 'x' } },
      { method: 'PATCH', path: '/api/admin/conditions/type-2-diabetes', body: { archived: false } },
      { method: 'POST', path: '/api/admin/conditions/type-2-diabetes/items', body: {} },
      { method: 'PATCH', path: '/api/admin/conditions/type-2-diabetes/items/t2d-frik', body: {} },
      { method: 'DELETE', path: '/api/admin/conditions/type-2-diabetes/items/t2d-frik' },
      { method: 'POST', path: '/api/admin/conditions/type-2-diabetes/review', body: {} },
    ]) {
      const r = await reqJson(srv.baseUrl, ep.path, {
        method: ep.method,
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      assert.equal(r.status, 401, `Expected 401 on ${ep.method} ${ep.path}`);
    }

    // 2. Public GET /api/conditions/public returns 15 guides, ETag, 304 on If-None-Match, and never exposes updatedBy
    const pub1 = await reqJson(srv.baseUrl, '/api/conditions/public');
    assert.equal(pub1.status, 200);
    const pubBody1 = pub1.body as { guides: { id: string }[] };
    assert.equal(pubBody1.guides.length, 15);
    const etag1 = pub1.headers.get('etag');
    assert.ok(etag1);
    assert.equal(pub1.text.includes('updatedBy'), false);

    const pub304 = await reqJson(srv.baseUrl, '/api/conditions/public', {
      headers: { 'If-None-Match': etag1 },
    });
    assert.equal(pub304.status, 304);

    // 3. Public feedback accepts condition:<id>
    const fbCond = await reqJson(srv.baseUrl, '/api/feedback', {
      method: 'POST',
      body: JSON.stringify({
        recordKey: 'condition:hemodialysis',
        category: 'source_correction',
        message: 'Check potassium portion tolerance wording against KDOQI 2020 for hemodialysis.',
      }),
    });
    assert.equal(fbCond.status, 201);

    // 4. Env admin (no reviewerId) cannot relax level (avoid -> allowed) or sign off guide (403)
    const envAdminLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'ConditionGov#2026' }),
    });
    assert.equal(envAdminLogin.status, 200);
    const envToken = (envAdminLogin.body as { token: string }).token;

    const blockedMoveNoReviewer = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/items/hd-dates-dried-fruit-dates',
      {
        method: 'PATCH',
        body: JSON.stringify({ level: 'allowed', justification: 'Attempt without reviewerId' }),
      },
      envToken
    );
    assert.equal(blockedMoveNoReviewer.status, 403);
    assert.equal((blockedMoveNoReviewer.body as { code?: string }).code, 'GOVERNANCE_REVIEWER_REQUIRED');

    const blockedReview = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/review',
      { method: 'POST', body: JSON.stringify({ action: 'sign_off' }) },
      envToken
    );
    assert.equal(blockedReview.status, 403);
    assert.equal((blockedReview.body as { code?: string }).code, 'REVIEWER_ROLE_REQUIRED');

    const unauthSourceVerify = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/sources/0',
      { method: 'PATCH', body: JSON.stringify({ verified: true }) }
    );
    assert.equal(unauthSourceVerify.status, 401);

    const blockedSourceVerify = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/sources/0',
      { method: 'PATCH', body: JSON.stringify({ verified: true }) },
      envToken
    );
    assert.equal(blockedSourceVerify.status, 403);
    assert.equal((blockedSourceVerify.body as { code?: string }).code, 'REVIEWER_ROLE_REQUIRED');

    // 5. Register temporary allow-listed reviewer + linked named admin account to test authorized relaxation & sign-off
    EXPERT_REVIEWERS.push({
      id: 'rev-test-dz',
      name: 'Dr. Test Nephrologist',
      credentials: 'MD Nephrology',
      licenseOrAffiliation: 'CHU Alger Test',
      addedAt: '2026-04-01',
    });

    const revPwHash = await hashPassword('ReviewerAdmin#2026');
    await srv.store.mutate((draft) => {
      draft.users.push({
        id: 'adm-rev-1',
        email: 'nephro@mizanutra.dz',
        displayName: 'Dr. Test Nephrologist',
        role: 'admin',
        reviewerId: 'rev-test-dz',
        passwordHash: revPwHash,
        createdAt: new Date().toISOString(),
        emailVerified: true,
      });
    });

    const revLogin = await reqJson(srv.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email: 'nephro@mizanutra.dz', password: 'ReviewerAdmin#2026' }),
    });
    assert.equal(revLogin.status, 200);
    const revToken = (revLogin.body as { token: string }).token;

    // Out-of-bounds source index returns 404
    const badSrcIdx = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/sources/99',
      { method: 'PATCH', body: JSON.stringify({ verified: true }) },
      revToken
    );
    assert.equal(badSrcIdx.status, 404);

    // Linked reviewer verifies source #0 -> 200 + audit log
    const okSourceVerify = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/sources/0',
      { method: 'PATCH', body: JSON.stringify({ verified: true }) },
      revToken
    );
    assert.equal(okSourceVerify.status, 200);
    const verifiedGuide = (okSourceVerify.body as { guide: { sources: Array<{ verified: boolean }> }; auditLog: Array<{ action: string }> });
    assert.equal(verifiedGuide.guide.sources[0].verified, true);
    assert.equal(verifiedGuide.auditLog[0].action, 'VERIFY_CONDITION_SOURCE');

    // Still 403 if justification is empty even for a linked reviewer!
    const blockedNoJust = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/items/hd-dates-dried-fruit-dates',
      { method: 'PATCH', body: JSON.stringify({ level: 'moderate', justification: '   ' }) },
      revToken
    );
    assert.equal(blockedNoJust.status, 403);
    assert.equal((blockedNoJust.body as { code?: string }).code, 'GOVERNANCE_REVIEWER_REQUIRED');

    // Authorized relaxation WITH reviewerId AND written justification -> 200 + audit log + cache invalidation
    const okMove = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/items/hd-dates-dried-fruit-dates',
      {
        method: 'PATCH',
        body: JSON.stringify({
          level: 'moderate',
          justification: 'Single half-date only if pre-dialysis serum potassium < 4.5 mmol/L.',
        }),
      },
      revToken
    );
    assert.equal(okMove.status, 200);
    const auditEntry = (okMove.body as { auditLog: Array<{ action: string; target: string }> }).auditLog[0];
    assert.equal(auditEntry.action, 'MOVE_CONDITION_ITEM(avoid->moderate)');
    assert.ok(auditEntry.target.includes('pre-dialysis serum potassium'));

    // Reviewer sign-off -> 200
    const okReview = await reqJson(
      srv.baseUrl,
      '/api/admin/conditions/hemodialysis/review',
      {
        method: 'POST',
        body: JSON.stringify({ action: 'sign_off', notes: 'Audited against KDOQI 2020' }),
      },
      revToken
    );
    assert.equal(okReview.status, 200);

    // Public cache ETag invalidated & updated data exposed without updatedBy
    const pub2 = await reqJson(srv.baseUrl, '/api/conditions/public');
    assert.equal(pub2.status, 200);
    assert.notEqual(pub2.headers.get('etag'), etag1);
    assert.equal(pub2.text.includes('updatedBy'), false);
    assert.equal(pub2.text.includes('nephro@mizanutra.dz'), false);

    await srv.close(false);
    srv = null;

    // 6. Restart fresh server against same SQLite dbPath -> relaxation override, source verification & clinical review persist!
    srv2 = await startTestServer({ dbPath });
    const pubAfterRestart = await reqJson(srv2.baseUrl, '/api/conditions/public');
    assert.equal(pubAfterRestart.status, 200);
    const reloadedGuides = (pubAfterRestart.body as {
      guides: Array<{
        id: string;
        evidenceStatus: string;
        review: { reviewerId: string } | null;
        sources: Array<{ verified: boolean }>;
        moderate?: Array<{ id: string }>;
      }>;
    }).guides;
    const hd = reloadedGuides.find((g) => g.id === 'hemodialysis');
    assert.ok(hd);
    assert.equal(hd.evidenceStatus, 'clinically_reviewed');
    assert.equal(hd.review?.reviewerId, 'rev-test-dz');
    assert.equal(hd.sources[0].verified, true);
    assert.ok(hd.moderate?.some((item) => item.id === 'hd-dates-dried-fruit-dates'));

    // Also verify legacy 1->many split override keys stored directly in SQLite are QUARANTINED (never auto-applied) on open
    await srv2.store.mutate((draft) => {
      delete draft.diseaseGuideOverrides['gout-hyperuricemia'];
      draft.diseaseGuideOverrides['gout-hyperuricemia'] = {
        updatedAt: new Date().toISOString(),
        updatedBy: 'migration-test',
        itemOverrides: {
          'default:gout-dates': { archived: true },
        },
      };
    });
    await srv2.close(false);
    srv2 = null;

    const srv3 = await startTestServer({ dbPath });
    try {
      const migratedStoreOv = srv3.store.read().diseaseGuideOverrides['gout-hyperuricemia'];
      assert.equal('default:gout-dates' in (migratedStoreOv?.itemOverrides ?? {}), false);
      assert.equal('default:gout-dates-dates' in (migratedStoreOv?.itemOverrides ?? {}), false);
      assert.equal('default:gout-dates-figs' in (migratedStoreOv?.itemOverrides ?? {}), false);
      assert.equal(migratedStoreOv?.legacyNeedsReReview?.length, 1);
      assert.equal(migratedStoreOv?.legacyNeedsReReview?.[0]?.legacyKey, 'default:gout-dates');
      assert.equal(migratedStoreOv?.legacyNeedsReReview?.[0]?.reason, 'split_1_to_many');
      assert.deepEqual(migratedStoreOv?.legacyNeedsReReview?.[0]?.candidateItemIds, [
        'gout-dates-dates',
        'gout-dates-figs',
      ]);
      assert.ok(
        srv3.store
          .read()
          .auditLog.some(
            (a) =>
              a.action === 'LEGACY_OVERRIDE_QUARANTINED' &&
              a.target.includes('gout-hyperuricemia:default:gout-dates')
          )
      );

      // Public payload omits quarantined metadata and does NOT archive split children
      const pub3 = await reqJson(srv3.baseUrl, '/api/conditions/public');
      assert.equal(pub3.status, 200);
      assert.equal(pub3.text.includes('legacyNeedsReReview'), false);
      const goutPub = (pub3.body as {
        guides: Array<{ id: string; moderate?: Array<{ id: string }> }>;
      }).guides.find((g) => g.id === 'gout-hyperuricemia');
      assert.ok(goutPub?.moderate?.some((i) => i.id === 'gout-dates-dates'));
      assert.ok(goutPub?.moderate?.some((i) => i.id === 'gout-dates-figs'));

      // Direct admin PATCH against split legacy key returns 409 instead of guessing a child
      const adminToken3 = (
        await reqJson(srv3.baseUrl, '/api/auth/admin-login', {
          method: 'POST',
          body: JSON.stringify({ passcode: 'ConditionGov#2026' }),
        })
      ).body as { token: string };
      const splitPatchRes = await reqJson(
        srv3.baseUrl,
        '/api/admin/conditions/gout-hyperuricemia/items/gout-dates',
        { method: 'PATCH', body: JSON.stringify({ archived: true }) },
        adminToken3.token
      );
      assert.equal(splitPatchRes.status, 409);
      assert.equal((splitPatchRes.body as { code: string }).code, 'LEGACY_ITEM_SPLIT');

      // Admin can explicitly resolve / dismiss quarantined entry
      const resolveRes = await reqJson(
        srv3.baseUrl,
        '/api/admin/conditions/gout-hyperuricemia/legacy-overrides/default%3Agout-dates',
        { method: 'DELETE' },
        adminToken3.token
      );
      assert.equal(resolveRes.status, 200);
      assert.equal(
        srv3.store.read().diseaseGuideOverrides['gout-hyperuricemia']?.legacyNeedsReReview,
        undefined
      );
    } finally {
      await srv3.close(false);
    }
  } finally {
    const idx = EXPERT_REVIEWERS.findIndex((r) => r.id === 'rev-test-dz');
    if (idx >= 0) EXPERT_REVIEWERS.splice(idx, 1);
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    if (srv) await srv.close(false);
    if (srv2) await srv2.close(false);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Static SEO handler serves 200 on /conditions and /conditions/:id and true HTTP 404 on unknown condition id', async () => {
  const srv = await startTestServer();
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-cond-dist-'));
  try {
    const templateHtml = `<!doctype html>
<html lang="en">
  <head>
    <title>MIZANUTRA — Placeholder</title>
    <meta name="description" content="Placeholder description" />
    <meta property="og:title" content="Placeholder" />
    <meta property="og:description" content="Placeholder" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="/og-card.jpg" />
    <meta name="twitter:image" content="/og-card.jpg" />
  </head>
  <body><div id="root"></div></body>
</html>`;
    fs.writeFileSync(path.join(tmpDist, 'index.html'), templateHtml, 'utf8');
    prerenderDistHtml(tmpDist, 'https://preview.mizanutra.dz');
    attachProductionStaticRoutes(srv.app, tmpDist, srv.store);

    const dirRes = await fetch(`${srv.baseUrl}/conditions`);
    assert.equal(dirRes.status, 200);

    const hdRes = await fetch(`${srv.baseUrl}/conditions/hemodialysis`);
    assert.equal(hdRes.status, 200);
    const hdHtml = await hdRes.text();
    assert.ok(hdHtml.includes('Hemodialysis'));

    const missingCond = await fetch(`${srv.baseUrl}/conditions/nonexistent-disease-xyz`);
    assert.equal(missingCond.status, 404);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
    await srv.close();
  }
});

test('prerenderDistHtml enforces SITE_URL under strict/CI builds and falls back otherwise', () => {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-siteurl-'));
  const prevEnv = process.env.NODE_ENV;
  const prevCi = process.env.CI;
  const prevStrict = process.env.STRICT_SITE_URL;
  const prevSiteUrl = process.env.SITE_URL;
  const prevViteSiteUrl = process.env.VITE_SITE_URL;
  const prevAppUrl = process.env.APP_URL;
  try {
    fs.writeFileSync(
      path.join(tmpDist, 'index.html'),
      '<!doctype html><html><head><title>x</title></head><body></body></html>',
      'utf8'
    );
    delete process.env.SITE_URL;
    delete process.env.VITE_SITE_URL;
    delete process.env.APP_URL;
    delete process.env.CI;

    process.env.NODE_ENV = 'production';
    process.env.STRICT_SITE_URL = '1';
    assert.throws(() => prerenderDistHtml(tmpDist), /SITE_URL/);

    delete process.env.STRICT_SITE_URL;
    process.env.NODE_ENV = 'development';
    const count = prerenderDistHtml(tmpDist);
    assert.ok(count > 0);
    const outHtml = fs.readFileSync(path.join(tmpDist, 'index.html'), 'utf8');
    assert.ok(outHtml.includes('http://localhost:3000/'));
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevCi === undefined) delete process.env.CI;
    else process.env.CI = prevCi;
    if (prevStrict === undefined) delete process.env.STRICT_SITE_URL;
    else process.env.STRICT_SITE_URL = prevStrict;
    if (prevSiteUrl === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = prevSiteUrl;
    if (prevViteSiteUrl === undefined) delete process.env.VITE_SITE_URL;
    else process.env.VITE_SITE_URL = prevViteSiteUrl;
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('resolveBuildSiteUrl rejects missing or http SITE_URL in production/CI and accepts https://', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevCi = process.env.CI;
  const prevStrict = process.env.STRICT_SITE_URL;
  const prevSiteUrl = process.env.SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.CI;
    delete process.env.STRICT_SITE_URL;
    delete process.env.SITE_URL;

    assert.throws(() => resolveBuildSiteUrl(), /SITE_URL/);
    assert.throws(() => resolveBuildSiteUrl('http://example.org'), /https:\/\//);
    assert.equal(resolveBuildSiteUrl('https://example.org/'), 'https://example.org');

    process.env.NODE_ENV = 'development';
    assert.equal(resolveBuildSiteUrl(), 'http://localhost:3000');
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevCi === undefined) delete process.env.CI;
    else process.env.CI = prevCi;
    if (prevStrict === undefined) delete process.env.STRICT_SITE_URL;
    else process.env.STRICT_SITE_URL = prevStrict;
    if (prevSiteUrl === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = prevSiteUrl;
  }
});

test('assertProductionStartupConfig enforces fail-fast checks and /api/health reports safe boolean checks', async () => {
  const validProd = {
    isProduction: true,
    sessionSecret: 'prod-session-secret-0123456789abcdef012345',
    siteUrl: 'https://example.org',
    databaseUrl: 'postgres://user:pass@localhost:5432/mizanutra',
    trustProxyEnvRaw: '1',
    smtpConfigured: true,
    smtpFrom: 'noreply@example.org',
    publicSignupEnabled: true,
    totpEncryptionKey: 'prod-totp-key-abcdef0123456789abcdef012345',
    totpFeatureEnabled: true,
    adminPasscode: 'super-strong-passcode-2026',
  };

  assert.doesNotThrow(() => assertProductionStartupConfig(validProd));
  assert.throws(
    () => assertProductionStartupConfig({ ...validProd, sessionSecret: 'short' }),
    /SESSION_SECRET/
  );
  assert.throws(
    () => assertProductionStartupConfig({ ...validProd, siteUrl: 'http://example.org' }),
    /SITE_URL/
  );
  assert.throws(
    () => assertProductionStartupConfig({ ...validProd, databaseUrl: '', allowSqliteInProduction: false }),
    /DATABASE_URL/
  );
  assert.throws(
    () => assertProductionStartupConfig({ ...validProd, totpEncryptionKey: '', totpFeatureEnabled: true }),
    /TOTP_ENCRYPTION_KEY/
  );
  assert.throws(
    () => assertProductionStartupConfig({ ...validProd, smtpConfigured: false, publicSignupEnabled: true }),
    /SMTP/
  );
  assert.throws(
    () => assertProductionStartupConfig({ ...validProd, trustProxy: undefined, trustProxyEnvRaw: '' }),
    /TRUST_PROXY/
  );
  assert.throws(
    () => assertProductionStartupConfig({ ...validProd, adminPasscode: 'too-short' }),
    /ADMIN_PASSCODE/
  );

  // Verify createApiAppAsync refuses production boot when stored user has TOTP enabled without TOTP_ENCRYPTION_KEY
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-prod-gate-'));
  const dbPath = path.join(tmpDir, 'db.sqlite');
  const seedStore = new ServerDataStore(dbPath);
  await seedStore.init();
  await seedStore.mutate((draft) => {
    draft.users.push({
      id: 'u-totp-1',
      email: 'totp-admin@mizanutra.dz',
      displayName: 'TOTP Admin',
      passwordHash: 'hash',
      role: 'admin',
      reviewerId: null,
      createdAt: new Date().toISOString(),
      emailVerified: true,
      totpEnabled: true,
      totpSecret: 'encrypted-secret',
    });
  });
  await seedStore.close();

  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.SESSION_SECRET;
  const prevSiteUrl = process.env.SITE_URL;
  const prevAllowSqlite = process.env.ALLOW_SQLITE_IN_PRODUCTION;
  const prevTrustProxy = process.env.TRUST_PROXY;
  const prevTotpKey = process.env.TOTP_ENCRYPTION_KEY;
  try {
    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = 'prod-session-secret-0123456789abcdef012345';
    process.env.SITE_URL = 'https://example.org';
    process.env.ALLOW_SQLITE_IN_PRODUCTION = 'true';
    process.env.TRUST_PROXY = 'false';
    delete process.env.TOTP_ENCRYPTION_KEY;

    await assert.rejects(
      () => createApiAppAsync({ dbPath }),
      /TOTP_ENCRYPTION_KEY/
    );
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
    if (prevSiteUrl === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = prevSiteUrl;
    if (prevAllowSqlite === undefined) delete process.env.ALLOW_SQLITE_IN_PRODUCTION;
    else process.env.ALLOW_SQLITE_IN_PRODUCTION = prevAllowSqlite;
    if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrustProxy;
    if (prevTotpKey === undefined) delete process.env.TOTP_ENCRYPTION_KEY;
    else process.env.TOTP_ENCRYPTION_KEY = prevTotpKey;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Verify /api/health returns safe structured checks without leaking secret values
  const secretToken = 'unique-secret-value-must-never-appear-in-health-json-999';
  const srv = await startTestServer({ sessionSecret: secretToken, siteUrl: 'https://example.org' });
  try {
    const healthRes = await reqJson(srv.baseUrl, '/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.text.includes(secretToken), false);
    const body = healthRes.body as {
      ok: boolean;
      checks: {
        sessionSecret: { ok: boolean; status: string };
        siteUrl: { ok: boolean; protocol: string };
        conditionGuides: { enabled: boolean };
      };
    };
    assert.equal(body.ok, true);
    assert.equal(body.checks.sessionSecret.status, 'configured');
    assert.equal(body.checks.siteUrl.protocol, 'https');
    assert.equal(typeof body.checks.conditionGuides.enabled, 'boolean');
  } finally {
    await srv.close();
  }
});

test('ENABLE_CONDITION_GUIDES feature flag gates public /conditions routes and API while preserving admin routes', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevFlag = process.env.ENABLE_CONDITION_GUIDES;
  const prevViteFlag = process.env.VITE_ENABLE_CONDITION_GUIDES;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.ENABLE_CONDITION_GUIDES;
    delete process.env.VITE_ENABLE_CONDITION_GUIDES;
    assert.equal(resolveConditionGuidesEnabled(), true);

    process.env.ENABLE_CONDITION_GUIDES = 'false';
    assert.equal(resolveConditionGuidesEnabled(), false);

    process.env.ENABLE_CONDITION_GUIDES = 'true';
    assert.equal(resolveConditionGuidesEnabled(), true);
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevFlag === undefined) delete process.env.ENABLE_CONDITION_GUIDES;
    else process.env.ENABLE_CONDITION_GUIDES = prevFlag;
    if (prevViteFlag === undefined) delete process.env.VITE_ENABLE_CONDITION_GUIDES;
    else process.env.VITE_ENABLE_CONDITION_GUIDES = prevViteFlag;
  }

  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'test-admin-passcode-123456';
  const srvDisabled = await startTestServer({ enableConditionGuides: false });
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'mizanutra-flag-dist-'));
  try {
    fs.writeFileSync(
      path.join(tmpDist, 'index.html'),
      '<!doctype html><html><head><title>MIZANUTRA</title></head><body><div id="root"></div></body></html>',
      'utf8'
    );
    prerenderDistHtml(tmpDist, 'https://example.org', false);
    assert.equal(fs.existsSync(path.join(tmpDist, 'conditions', 'index.html')), false);
    attachProductionStaticRoutes(srvDisabled.app, tmpDist, srvDisabled.store, {
      enableConditionGuides: false,
    });

    const statusRes = await reqJson(srvDisabled.baseUrl, '/api/auth/status');
    assert.equal(statusRes.status, 200);
    assert.equal(
      (statusRes.body as { features: { conditionGuidesEnabled: boolean } }).features.conditionGuidesEnabled,
      false
    );

    const pubCond = await reqJson(srvDisabled.baseUrl, '/api/conditions/public');
    assert.equal(pubCond.status, 404);
    assert.equal((pubCond.body as { code: string }).code, 'FEATURE_DISABLED');

    const pageRes = await fetch(`${srvDisabled.baseUrl}/conditions`);
    assert.equal(pageRes.status, 404);
    const detailPageRes = await fetch(`${srvDisabled.baseUrl}/conditions/hemodialysis`);
    assert.equal(detailPageRes.status, 404);

    // Admin login & /api/admin/conditions still work when public flag is false
    const loginRes = await reqJson(srvDisabled.baseUrl, '/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'test-admin-passcode-123456' }),
    });
    assert.equal(loginRes.status, 200);
    const adminToken = (loginRes.body as { token: string }).token;
    const adminCond = await reqJson(srvDisabled.baseUrl, '/api/admin/conditions', {}, adminToken);
    assert.equal(adminCond.status, 200);
    assert.ok(Array.isArray((adminCond.body as { guides: unknown[] }).guides));
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
    fs.rmSync(tmpDist, { recursive: true, force: true });
    await srvDisabled.close();
  }

  // Also check evaluateProductionConfig warning when SQLite used in production with ALLOW_SQLITE_IN_PRODUCTION=true
  const sqliteReport = evaluateProductionConfig({
    isProduction: true,
    sessionSecret: 'prod-session-secret-0123456789abcdef012345',
    siteUrl: 'https://example.org',
    databaseUrl: '',
    allowSqliteInProduction: true,
    trustProxyEnvRaw: 'false',
  });
  assert.equal(sqliteReport.ok, true);
  assert.ok(sqliteReport.warnings.some((w) => /SQLite/i.test(w)));
});

test('createMailerFromEnv and production readiness require explicit SMTP_FROM when SMTP is configured', () => {
  const prevUrl = process.env.SMTP_URL;
  const prevHost = process.env.SMTP_HOST;
  const prevFrom = process.env.SMTP_FROM;
  try {
    delete process.env.SMTP_URL;
    process.env.SMTP_HOST = 'smtp.example.org';
    delete process.env.SMTP_FROM;
    assert.throws(() => createMailerFromEnv(), /SMTP_FROM/);

    const missingFromReport = evaluateProductionConfig({
      isProduction: true,
      sessionSecret: 'prod-session-secret-0123456789abcdef012345',
      siteUrl: 'https://example.org',
      databaseUrl: 'postgres://user:pass@localhost:5432/mizanutra',
      trustProxyEnvRaw: '1',
      smtpConfigured: true,
      smtpFrom: '',
      publicSignupEnabled: true,
    });
    assert.equal(missingFromReport.ok, false);
    assert.ok(missingFromReport.errors.some((e) => /SMTP_FROM/i.test(e)));
  } finally {
    if (prevUrl === undefined) delete process.env.SMTP_URL;
    else process.env.SMTP_URL = prevUrl;
    if (prevHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prevHost;
    if (prevFrom === undefined) delete process.env.SMTP_FROM;
    else process.env.SMTP_FROM = prevFrom;
  }
});





