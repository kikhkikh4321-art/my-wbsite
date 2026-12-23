import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CiqualSearchEntry } from '../types/ciqual.ts';
import {
  formatCiqualNutrientValue,
  formatCiqualStateLabel,
  getCiqualDisplayName,
  matchesCiqualSearch,
  matchesCiqualStateFilter,
  parseCiqualQualifiers,
  parseRfc4180Csv,
} from './ciqualHelpers.ts';
import { matchesMultilingualSearch } from './formatters.ts';

test('RFC-4180 CSV parser handles quoted commas, escaped quotes, and embedded newlines', () => {
  const sample = [
    'code,name,qualifiers,val',
    '19016,"Milk, ""whole""","starch_g:<\n0.048",1.5',
    '16128,"Oil, olive","water_g:<\n0.03;salt_g:< 0.013",',
  ].join('\n');

  const parsed = parseRfc4180Csv(sample);
  assert.deepEqual(parsed.headers, ['code', 'name', 'qualifiers', 'val']);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].name, 'Milk, "whole"');
  assert.equal(parsed.rows[0].qualifiers, 'starch_g:<\n0.048');
  assert.equal(parsed.rows[1].val, '');

  const q0 = parseCiqualQualifiers(parsed.rows[0].qualifiers);
  assert.equal(q0.starch_g, '< 0.048');
  const q1 = parseCiqualQualifiers(parsed.rows[1].qualifiers);
  assert.equal(q1.water_g, '< 0.03');
  assert.equal(q1.salt_g, '< 0.013');
});

test('getCiqualDisplayName follows strict fallback order (lang -> fr -> en)', () => {
  const item = { name_en: 'Apple, raw', name_fr: 'Pomme, crue', name_ar: '' };
  assert.deepEqual(getCiqualDisplayName(item, 'en'), {
    text: 'Apple, raw',
    resolvedLang: 'en',
    isFallback: false,
  });
  assert.deepEqual(getCiqualDisplayName(item, 'fr'), {
    text: 'Pomme, crue',
    resolvedLang: 'fr',
    isFallback: false,
  });
  assert.deepEqual(getCiqualDisplayName(item, 'ar'), {
    text: 'Pomme, crue',
    resolvedLang: 'fr',
    isFallback: true,
  });
});

test('formatCiqualNutrientValue renders qualifiers as text and null as Unavailable (never 0)', () => {
  const rec = {
    nutrients: {
      energy_kcal: 0,
      energy_kj: null,
      water_g: null,
      protein_g: null,
      protein_crude_g: null,
      carbs_g: null,
      fat_g: null,
      sugars_g: null,
      starch_g: null,
      fibre_g: null,
      sat_fat_g: null,
      mono_fat_g: null,
      poly_fat_g: null,
      cholesterol_mg: null,
      salt_g: null,
      sodium_mg: null,
      potassium_mg: null,
      phosphorus_mg: null,
      calcium_mg: null,
      magnesium_mg: null,
      iron_mg: null,
      zinc_mg: null,
      iodine_ug: null,
      selenium_ug: null,
      vitamin_a_re_ug: null,
      vitamin_c_mg: null,
      vitamin_d_ug: null,
      vitamin_e_mg: null,
      vitamin_k1_ug: null,
      vitamin_b1_mg: null,
      vitamin_b2_mg: null,
      vitamin_b3_mg: null,
      vitamin_b6_mg: null,
      folate_dfe_ug: null,
      vitamin_b12_ug: null,
    },
    qualifiers: {
      fat_g: 'traces',
      starch_g: '< 0.048',
    },
  };

  assert.deepEqual(formatCiqualNutrientValue(rec, 'energy_kcal', 'en', 'kcal'), {
    text: '0 kcal',
    isQualifier: false,
    isUnavailable: false,
  });
  assert.deepEqual(formatCiqualNutrientValue(rec, 'energy_kj', 'en', 'kJ'), {
    text: 'Unavailable',
    isQualifier: false,
    isUnavailable: true,
  });
  assert.deepEqual(formatCiqualNutrientValue(rec, 'energy_kj', 'fr', 'kJ'), {
    text: 'Non disponible',
    isQualifier: false,
    isUnavailable: true,
  });
  assert.deepEqual(formatCiqualNutrientValue(rec, 'energy_kj', 'ar', 'kJ'), {
    text: 'غير متوفر',
    isQualifier: false,
    isUnavailable: true,
  });
  assert.deepEqual(formatCiqualNutrientValue(rec, 'fat_g', 'en', 'g'), {
    text: 'traces',
    isQualifier: true,
    isUnavailable: false,
  });
  assert.deepEqual(formatCiqualNutrientValue(rec, 'starch_g', 'en', 'g'), {
    text: '< 0.048 g',
    isQualifier: true,
    isUnavailable: false,
  });
  assert.equal(formatCiqualStateLabel('raw|dried', 'en'), 'Raw / Dried');
});

test('Strict fuzzy matching rejects unrelated foods for "banana" and passes required Ciqual searches', () => {
  assert.equal(matchesMultilingualSearch('banana', ['Ananas, pulpe, cru']), false);
  assert.equal(matchesMultilingualSearch('banana', ['Canard, viande, crue']), false);
  assert.equal(matchesMultilingualSearch('banana', ['Panade, sans sel']), false);
  assert.equal(matchesMultilingualSearch('banana', ['Banana, flesh without skin, raw']), true);

  const indexPath = path.join(process.cwd(), 'src', 'data', 'ciqual', 'search_index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as CiqualSearchEntry[];

  const requiredQueries = ['تمر', 'dattes', 'chickpea', 'pois chiche', 'banane', 'تفاح'];
  for (const q of requiredQueries) {
    const matches = index.filter((e) => matchesCiqualSearch(q, e));
    assert.ok(matches.length > 0, `Expected matches for "${q}" in Ciqual search index`);
  }

  const bananaMatches = index.filter((e) => matchesCiqualSearch('banana', e));
  assert.ok(bananaMatches.length > 0);
  for (const m of bananaMatches) {
    assert.match(
      `${m.en} ${m.fr} ${m.ar} ${m.st}`.toLowerCase(),
      /banan|plantain|موز/,
      `Unexpected unrelated match for "banana": ${m.en} / ${m.fr}`
    );
  }

  for (const q of ['chickpea', 'pois chiche']) {
    const matches = index.filter((e) => matchesCiqualSearch(q, e));
    assert.ok(
      !matches.some((m) => m.c === '7004'),
      `Query "${q}" must not match toasted bread #7004 (حمص vs محمص)`
    );
    assert.ok(
      matches.some((m) => m.c === '20507'),
      `Query "${q}" should match Chick pea, boiled/cooked in water (#20507)`
    );
  }
});

test('matchesCiqualStateFilter filters core entries by explicit raw/cooked tokens only', () => {
  assert.equal(matchesCiqualStateFilter('', 'all'), true);
  assert.equal(matchesCiqualStateFilter('', 'raw'), false);
  assert.equal(matchesCiqualStateFilter('', 'cooked'), false);
  assert.equal(matchesCiqualStateFilter('dried', 'raw'), false);
  assert.equal(matchesCiqualStateFilter('canned', 'cooked'), false);
  assert.equal(matchesCiqualStateFilter('raw', 'raw'), true);
  assert.equal(matchesCiqualStateFilter('raw|frozen', 'raw'), true);
  assert.equal(matchesCiqualStateFilter('raw|frozen', 'cooked'), false);
  assert.equal(matchesCiqualStateFilter('cooked|boiled', 'cooked'), true);
  assert.equal(matchesCiqualStateFilter('grilled|fried', 'cooked'), true);
  assert.equal(matchesCiqualStateFilter('steamed', 'raw'), false);

  const indexPath = path.join(process.cwd(), 'src', 'data', 'ciqual', 'search_index.json');
  const core = (JSON.parse(fs.readFileSync(indexPath, 'utf8')) as CiqualSearchEntry[]).filter((e) => e.t === 'core');
  const rawCount = core.filter((e) => matchesCiqualStateFilter(e.sn, 'raw')).length;
  const cookedCount = core.filter((e) => matchesCiqualStateFilter(e.sn, 'cooked')).length;
  assert.equal(core.length, 1861);
  assert.ok(rawCount > 0 && rawCount < core.length);
  assert.ok(cookedCount > 0 && cookedCount < core.length);
});
