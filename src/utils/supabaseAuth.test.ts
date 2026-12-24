import assert from 'node:assert/strict';
import test from 'node:test';
import { isSupabaseConfigValid } from '../config/supabase.ts';
import type { DailyDiaryRecord } from '../types/nutrition.ts';
import {
  areDiaryPayloadsEqual,
  buildDiaryExportJson,
  isValidIsoDate,
  planDiaryImport,
} from './diarySync.ts';
import {
  classifyAuthError,
  classifySignupError,
  getAuthErrorMessage,
  hasAuthCodeInUrl,
  isValidEmail,
  stripAuthCodeFromUrl,
} from './supabaseAuth.ts';
import { buildPathForRoute, getDocumentTitle, parseRouteFromPathname } from './routing.ts';

test('isSupabaseConfigValid rejects placeholders and invalid URLs', () => {
  assert.equal(isSupabaseConfigValid('PASTE_SUPABASE_URL', 'PASTE_SUPABASE_PUBLIC_KEY'), false);
  assert.equal(isSupabaseConfigValid('https://example.supabase.co', 'PASTE_SUPABASE_PUBLIC_KEY'), false);
  assert.equal(isSupabaseConfigValid('PASTE_SUPABASE_URL', 'public-key-value'), false);
  assert.equal(isSupabaseConfigValid('http://example.supabase.co', 'public-key-value'), false);
  assert.equal(isSupabaseConfigValid('https://proj.supabase.co', 'anon-key-123456'), true);
});

test('stripAuthCodeFromUrl removes PKCE code/error params while keeping #/route and other query params', () => {
  assert.equal(
    stripAuthCodeFromUrl('https://mizanutra.cv/?code=abc-123#/account'),
    'https://mizanutra.cv/#/account'
  );
  assert.equal(
    stripAuthCodeFromUrl('https://mizanutra.cv/?lang=fr&code=xyz&error=access_denied#/diary'),
    'https://mizanutra.cv/?lang=fr#/diary'
  );
  assert.equal(
    stripAuthCodeFromUrl('https://mizanutra.cv/#/dishes/couscous-algerois'),
    'https://mizanutra.cv/#/dishes/couscous-algerois'
  );
  assert.equal(hasAuthCodeInUrl('https://mizanutra.cv/?code=abc-123#/account'), true);
  assert.equal(hasAuthCodeInUrl('https://mizanutra.cv/#/account?code=not-query'), false);
});

test('isValidEmail validates basic email format', () => {
  assert.equal(isValidEmail('user@domain.test'), true);
  assert.equal(isValidEmail('  doctor+dz@clinic.dz  '), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('missing@domain'), false);
  assert.equal(isValidEmail(''), false);
});

test('classifyAuthError and getAuthErrorMessage return translated non-raw messages', () => {
  assert.equal(classifyAuthError({ message: 'Invalid login credentials' }), 'invalid_credentials');
  assert.equal(classifyAuthError({ code: 'email_not_confirmed' }), 'email_not_confirmed');
  assert.equal(classifyAuthError({ code: 'user_already_exists' }), 'user_already_exists');
  assert.equal(classifyAuthError({ status: 429 }), 'rate_limited');
  assert.equal(classifyAuthError({ code: 'weak_password' }), 'weak_password');
  assert.equal(classifyAuthError({ name: 'TypeError', message: 'Failed to fetch' }), 'network');
  assert.equal(classifyAuthError({ weird: 'raw object' }), 'unknown');

  const arMsg = getAuthErrorMessage('invalid_credentials', 'ar');
  const frMsg = getAuthErrorMessage('invalid_credentials', 'fr');
  const enMsg = getAuthErrorMessage('invalid_credentials', 'en');
  assert.ok(arMsg.length > 5 && !arMsg.includes('invalid_credentials'));
  assert.ok(frMsg.length > 5 && !frMsg.includes('invalid_credentials'));
  assert.ok(enMsg.length > 5 && !enMsg.includes('invalid_credentials'));
});

test('classifySignupError maps real Supabase sign-up failures to specific EN/FR/AR reasons without generic fallback', () => {
  assert.equal(
    classifySignupError({ code: 'email_address_invalid', message: 'Email address is invalid' }),
    'invalid_email'
  );
  assert.equal(
    classifySignupError({ message: 'Unable to validate email address: invalid format' }),
    'invalid_email'
  );
  assert.equal(
    classifySignupError({ code: 'email_exists', message: 'A user with this email address has already been registered' }),
    'user_already_exists'
  );
  assert.equal(
    classifySignupError({ message: 'Password is known to be weak and easy to guess' }),
    'weak_password'
  );
  assert.equal(classifySignupError({ message: 'Load failed' }), 'network');
  assert.equal(classifySignupError({ status: 503 }), 'network');
  assert.equal(classifySignupError({ code: 'signup_disabled' }), 'signup_disabled');
  assert.equal(classifySignupError({ weird: 'unmapped' }), 'network');

  for (const code of [
    'invalid_email',
    'weak_password',
    'user_already_exists',
    'network',
    'signup_disabled',
  ] as const) {
    assert.ok(!getAuthErrorMessage(code, 'en').toLowerCase().includes('something went wrong'));
    assert.ok(!getAuthErrorMessage(code, 'fr').toLowerCase().includes('une erreur est survenue'));
    assert.ok(!getAuthErrorMessage(code, 'ar').includes('حدث خطأ غير متوقع'));
  }
});

test('planDiaryImport separates non-conflicting uploads from differing server rows', () => {
  const sampleA: DailyDiaryRecord = {
    date: '2026-12-01',
    entries: [
      {
        id: '1',
        mealSlot: 'lunch',
        itemKind: 'dish',
        itemId: 'couscous-algerois',
        label: { en: 'Couscous', fr: 'Couscous', ar: 'كسكس' },
        grams: 350,
      },
    ],
    updatedAt: '2026-12-01T12:00:00.000Z',
  };
  const sampleBLocal: DailyDiaryRecord = {
    date: '2026-12-02',
    entries: [
      {
        id: '2',
        mealSlot: 'dinner',
        itemKind: 'dish',
        itemId: 'chorba-frik',
        label: { en: 'Chorba Frik', fr: 'Chorba Frik', ar: 'شربة فريك' },
        grams: 300,
      },
    ],
    updatedAt: '2026-12-02T19:00:00.000Z',
  };
  const sampleBRemote: DailyDiaryRecord = {
    ...sampleBLocal,
    entries: [{ ...sampleBLocal.entries[0], grams: 450 }],
  };
  const sampleCSame: DailyDiaryRecord = {
    date: '2026-12-03',
    entries: sampleA.entries,
    updatedAt: '2026-12-03T10:00:00.000Z',
  };

  assert.equal(areDiaryPayloadsEqual(sampleBLocal, sampleBRemote), false);
  assert.equal(areDiaryPayloadsEqual(sampleCSame, { ...sampleCSame, updatedAt: '2026-12-04T00:00:00Z' }), true);
  assert.equal(isValidIsoDate('2026-12-01'), true);
  assert.equal(isValidIsoDate('2026/12/01'), false);

  const plan = planDiaryImport(
    {
      '2026-12-01': sampleA,
      '2026-12-02': sampleBLocal,
      '2026-12-03': sampleCSame,
      '2026-12-04': { date: '2026-12-04', entries: [], updatedAt: '2026-12-04T00:00:00Z' },
    },
    {
      '2026-12-02': sampleBRemote,
      '2026-12-03': { ...sampleCSame, updatedAt: '2026-12-03T20:00:00Z' },
    }
  );

  assert.deepEqual(plan.toUpload.map((r) => r.date), ['2026-12-01']);
  assert.deepEqual(plan.conflicts.map((c) => c.date), ['2026-12-02']);

  const exported = JSON.parse(buildDiaryExportJson({ '2026-12-01': sampleA }, '2026-12-20T00:00:00Z'));
  assert.equal(exported.application, 'MIZANUTRA');
  assert.equal(exported.dayCount, 1);
  assert.equal(exported.diaryEntries[0].date, '2026-12-01');
});

test('areDiaryPayloadsEqual ignores jsonb key order, record IDs, timestamps, and entry order', () => {
  const localRecord = {
    date: '2026-12-24',
    entries: [
      {
        id: 'diary-local-1',
        mealSlot: 'lunch',
        itemKind: 'dish',
        itemId: 'chorba-frik',
        label: { en: 'Chorba Frik', fr: 'Chorba Frik', ar: 'شربة فريك' },
        grams: 350,
        unitLabel: undefined,
      },
    ],
    targets: { calories: 2000, proteinG: 80, carbsG: 250, fatG: 65, sodiumMg: 2000 },
    updatedAt: '2026-12-24T10:00:00.000Z',
  } as DailyDiaryRecord;

  // Simulates Postgres jsonb reordering keys alphabetically, server ID, and different updatedAt
  const remoteJsonbRecord = {
    date: '2026-12-24',
    updatedAt: '2026-12-24T10:00:05.123Z',
    updated_at: '2026-12-24T10:00:05.123Z',
    targets: { carbsG: 250, fatG: 65, proteinG: 80, sodiumMg: 2000, calories: 2000 },
    entries: [
      {
        grams: 350,
        id: 'server-uuid-999',
        itemId: 'chorba-frik',
        itemKind: 'dish',
        label: { ar: 'شربة فريك', fr: 'Chorba Frik', en: 'Chorba Frik' },
        mealSlot: 'lunch',
      },
    ],
  } as unknown as DailyDiaryRecord;

  assert.equal(areDiaryPayloadsEqual(localRecord, remoteJsonbRecord), true);

  // Entry order alone is not a conflict
  const secondEntry = {
    id: 'b',
    mealSlot: 'dinner' as const,
    itemKind: 'food' as const,
    itemId: 'dates-deglet-nour',
    label: { en: 'Dates', fr: 'Dattes', ar: 'تمر' },
    grams: 40,
  };
  assert.equal(
    areDiaryPayloadsEqual(
      { ...localRecord, entries: [...localRecord.entries, secondEntry] },
      { ...remoteJsonbRecord, entries: [{ ...secondEntry, id: 'server-b' }, ...remoteJsonbRecord.entries] }
    ),
    true
  );

  // Both empty records match
  assert.equal(
    areDiaryPayloadsEqual(
      { date: '2026-12-24', entries: [], targets: localRecord.targets, updatedAt: '2026-12-24T10:00:00Z' },
      { date: '2026-12-24', entries: [], targets: remoteJsonbRecord.targets, updatedAt: '2026-12-24T11:00:00Z' }
    ),
    true
  );

  // Genuine differences still trigger conflicts
  assert.equal(
    areDiaryPayloadsEqual(localRecord, {
      ...remoteJsonbRecord,
      entries: [{ ...remoteJsonbRecord.entries[0], grams: 400 }],
    }),
    false
  );
  assert.equal(
    areDiaryPayloadsEqual(localRecord, {
      ...remoteJsonbRecord,
      targets: { ...remoteJsonbRecord.targets!, calories: 1800 },
    }),
    false
  );
  assert.equal(
    areDiaryPayloadsEqual(
      { ...localRecord, hydration: 1000 } as unknown as DailyDiaryRecord,
      { ...remoteJsonbRecord, hydration: 1500 } as unknown as DailyDiaryRecord
    ),
    false
  );
});

test('routing parses and builds /account route cleanly', () => {
  assert.deepEqual(parseRouteFromPathname('/account'), { tab: 'account' });
  assert.equal(buildPathForRoute({ tab: 'account' }), '/account');
  assert.ok(getDocumentTitle({ tab: 'account' }, 'en').includes('MIZANUTRA'));
  assert.ok(getDocumentTitle({ tab: 'account' }, 'fr').includes('MIZANUTRA'));
  assert.ok(getDocumentTitle({ tab: 'account' }, 'ar').includes('MIZANUTRA'));
});
