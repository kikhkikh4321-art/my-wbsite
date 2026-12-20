import fs from 'node:fs';
import path from 'node:path';
import {
  CIQUAL_NUTRIENT_COLUMNS,
  CIQUAL_SOURCE_DOI,
  CIQUAL_SOURCE_NAME,
  CIQUAL_SOURCE_VERSION_DATE,
  type CiqualFoodRecord,
  type CiqualManifest,
  type CiqualSearchEntry,
} from '../src/types/ciqual.ts';
import {
  getCiqualDisplayName,
  parseCiqualQualifiers,
  parseRfc4180Csv,
} from '../src/utils/ciqualHelpers.ts';
import { buildUnifiedFoods } from '../src/utils/encyclopediaEngine.ts';

const ROOT = process.cwd();
const CIQUAL_DIR = path.join(ROOT, 'src', 'data', 'ciqual');

function fail(msg: string, errors: string[]) {
  errors.push(msg);
}

function main() {
  const errors: string[] = [];
  const warnings: string[] = [];

  const coreParsed = parseRfc4180Csv(fs.readFileSync(path.join(CIQUAL_DIR, 'ciqual_core_foods.csv'), 'utf8'));
  const extParsed = parseRfc4180Csv(fs.readFileSync(path.join(CIQUAL_DIR, 'ciqual_extended_foods.csv'), 'utf8'));
  const csvRows = new Map<string, Record<string, string>>();
  for (const r of [...coreParsed.rows, ...extParsed.rows]) {
    const code = (r.alim_code ?? '').trim();
    if (csvRows.has(code)) {
      fail(`Duplicate alim_code in raw CSVs: ${code}`, errors);
    }
    csvRows.set(code, r);
  }

  const manifest = JSON.parse(
    fs.readFileSync(path.join(CIQUAL_DIR, 'manifest.json'), 'utf8')
  ) as CiqualManifest;
  const searchIndex = JSON.parse(
    fs.readFileSync(path.join(CIQUAL_DIR, 'search_index.json'), 'utf8')
  ) as CiqualSearchEntry[];

  const importedRecords: CiqualFoodRecord[] = [];
  const seenImportedCodes = new Set<string>();

  for (const tier of ['core', 'extended'] as const) {
    const dir = path.join(CIQUAL_DIR, 'chunks', tier);
    if (!fs.existsSync(dir)) {
      fail(`Missing chunk directory: ${dir}`, errors);
      continue;
    }
    for (const file of fs.readdirSync(dir).sort()) {
      if (!file.endsWith('.json')) continue;
      const list = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as CiqualFoodRecord[];
      for (const rec of list) {
        importedRecords.push(rec);
        if (seenImportedCodes.has(rec.alim_code)) {
          fail(`Duplicate imported alim_code: ${rec.alim_code}`, errors);
        }
        seenImportedCodes.add(rec.alim_code);
      }
    }
  }

  // 1. No silent drops
  const skippedCodes = new Set(manifest.skipped_rows.map((s) => s.alim_code));
  if (importedRecords.length + manifest.skipped_rows.length !== csvRows.size) {
    fail(
      `Row count mismatch: imported (${importedRecords.length}) + skipped (${manifest.skipped_rows.length}) !== CSV total (${csvRows.size})`,
      errors
    );
  }
  if (searchIndex.length !== importedRecords.length) {
    fail(
      `Search index mismatch: ${searchIndex.length} !== imported (${importedRecords.length})`,
      errors
    );
  }
  for (const code of csvRows.keys()) {
    if (!seenImportedCodes.has(code) && !skippedCodes.has(code)) {
      fail(`Silently dropped CSV row: alim_code=${code}`, errors);
    }
  }

  // 2. Exact value fidelity, empty -> null (never 0), qualifiers intact, source metadata
  for (const rec of importedRecords) {
    const raw = csvRows.get(rec.alim_code);
    if (!raw) {
      fail(`Imported alim_code=${rec.alim_code} not found in raw CSV`, errors);
      continue;
    }
    if (rec.id !== `ciqual-${rec.alim_code}`) {
      fail(`Invalid ID for ${rec.alim_code}: ${rec.id}`, errors);
    }
    if (rec.source !== CIQUAL_SOURCE_NAME) {
      fail(`Missing/invalid source for ${rec.alim_code}: ${rec.source}`, errors);
    }
    if (rec.source_doi !== CIQUAL_SOURCE_DOI) {
      fail(`Missing/invalid source_doi for ${rec.alim_code}: ${rec.source_doi}`, errors);
    }
    if (rec.source_version_date !== CIQUAL_SOURCE_VERSION_DATE) {
      fail(`Missing/invalid source_version_date for ${rec.alim_code}: ${rec.source_version_date}`, errors);
    }
    if (rec.review !== null) {
      fail(`Imported record ${rec.alim_code} must have review: null`, errors);
    }

    for (const col of CIQUAL_NUTRIENT_COLUMNS) {
      const rawCell = (raw[col] ?? '').trim();
      const got = rec.nutrients[col];
      if (rawCell === '') {
        if (got !== null) {
          fail(
            `Empty CSV cell became non-null (${JSON.stringify(got)}) for alim_code=${rec.alim_code} col=${col}`,
            errors
          );
        }
      } else {
        const expected = Number(rawCell);
        if (got !== expected) {
          fail(
            `Value mismatch for alim_code=${rec.alim_code} col=${col}: expected ${expected}, got ${got}`,
            errors
          );
        }
      }
    }

    const expectedQuals = parseCiqualQualifiers(raw.qualifiers ?? '');
    for (const [k, v] of Object.entries(expectedQuals)) {
      if (rec.qualifiers[k] !== v) {
        fail(
          `Qualifier mismatch for alim_code=${rec.alim_code} key=${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(rec.qualifiers[k])}`,
          errors
        );
      }
    }
  }

  // 3. Display name uniqueness check across imported Ciqual foods (and cross-check existing MIZANUTRA foods)
  const existingFoods = buildUnifiedFoods();
  for (const lang of ['en', 'fr', 'ar'] as const) {
    const byName = new Map<string, string[]>();
    for (const rec of importedRecords) {
      const { text } = getCiqualDisplayName(rec, lang);
      const norm = text.trim().toLowerCase();
      if (!norm) continue;
      const list = byName.get(norm) ?? [];
      list.push(rec.id);
      byName.set(norm, list);
    }
    for (const [name, ids] of byName.entries()) {
      if (ids.length > 1) {
        fail(`Duplicate Ciqual displayed name (${lang}): "${name}" -> ${ids.join(', ')}`, errors);
      }
    }

    // Check against existing MIZANUTRA food names (warn if collision exists with legacy entries)
    const existingNames = new Map<string, string>();
    for (const f of existingFoods) {
      const n = (f.name[lang] ?? '').trim().toLowerCase();
      if (n) existingNames.set(n, f.id);
    }
    for (const rec of importedRecords) {
      const { text } = getCiqualDisplayName(rec, lang);
      const norm = text.trim().toLowerCase();
      const matchExisting = existingNames.get(norm);
      if (matchExisting) {
        warnings.push(
          `Cross-catalog displayed name match (${lang}): "${text}" in ${rec.id} and existing ${matchExisting}`
        );
      }
    }
  }

  console.log(`Validated ${importedRecords.length} imported Ciqual records against ${csvRows.size} CSV rows.`);
  console.log(`Skipped rows: ${manifest.skipped_rows.length}`);
  if (warnings.length > 0) {
    console.warn(`Warnings (${warnings.length}):`);
    for (const w of warnings) console.warn(`  - ${w}`);
  }
  if (errors.length > 0) {
    console.error(`Validation FAILED with ${errors.length} error(s):`);
    for (const e of errors.slice(0, 30)) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log('Validation PASSED with 0 errors.');
}

main();
