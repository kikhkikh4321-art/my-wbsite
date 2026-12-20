import fs from 'node:fs';
import path from 'node:path';
import {
  CIQUAL_NUTRIENT_COLUMNS,
  CIQUAL_SOURCE_DOI,
  CIQUAL_SOURCE_NAME,
  CIQUAL_SOURCE_VERSION_DATE,
  type CiqualAlreadyCitedCase,
  type CiqualAppCategory,
  type CiqualFoodRecord,
  type CiqualManifest,
  type CiqualNutrients,
  type CiqualSearchEntry,
  type CiqualSkippedRow,
  type CiqualTier,
} from '../src/types/ciqual.ts';
import { parseCiqualQualifiers, parseRfc4180Csv } from '../src/utils/ciqualHelpers.ts';

const ROOT = process.cwd();
const CIQUAL_DIR = path.join(ROOT, 'src', 'data', 'ciqual');
const CHUNKS_DIR = path.join(CIQUAL_DIR, 'chunks');

function scanExistingCiqualCitations(): Map<string, string[]> {
  const citationMap = new Map<string, string[]>();
  const dataFiles = [
    'src/data/foodComposition.ts',
    'src/data/algerianEncyclopediaFoods.ts',
    'src/data/algerianDishes.ts',
    'src/data/algerianEncyclopediaDishes.ts',
  ];

  const regex = /CIQUAL(?:\s+ANSES)?\s*#(\d+)/gi;
  for (const rel of dataFiles) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, 'utf8');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const code = match[1];
      const existing = citationMap.get(code) ?? [];
      if (!existing.includes(rel)) {
        existing.push(rel);
      }
      citationMap.set(code, existing);
    }
  }
  return citationMap;
}

function parseExactNullableNumber(raw: string, col: string, code: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid numeric value for alim_code=${code} col=${col}: ${JSON.stringify(raw)}`);
  }
  return num;
}

function buildRecord(row: Record<string, string>, expectedTier: CiqualTier): CiqualFoodRecord {
  const alimCode = (row.alim_code ?? '').trim();
  if (!alimCode) {
    throw new Error(`Row missing alim_code in tier=${expectedTier}`);
  }
  const tier = ((row.tier ?? '').trim() || expectedTier) as CiqualTier;
  if (tier !== expectedTier) {
    throw new Error(`Tier mismatch for alim_code=${alimCode}: expected ${expectedTier}, got ${tier}`);
  }
  const appCategory = (row.app_category ?? '').trim() as CiqualAppCategory;
  if (!appCategory) {
    throw new Error(`Row missing app_category for alim_code=${alimCode}`);
  }

  const nutrients = {} as CiqualNutrients;
  for (const col of CIQUAL_NUTRIENT_COLUMNS) {
    nutrients[col] = parseExactNullableNumber(row[col] ?? '', col, alimCode);
  }

  const arStatusRaw = (row.name_ar_status ?? '').trim();
  if (arStatusRaw !== '' && arStatusRaw !== 'machine_composed_needs_review') {
    throw new Error(`Unexpected name_ar_status for alim_code=${alimCode}: ${arStatusRaw}`);
  }

  const qualifiers = parseCiqualQualifiers(row.qualifiers ?? '');
  const searchTerms = (row.search_terms ?? '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    id: `ciqual-${alimCode}`,
    alim_code: alimCode,
    name_en: (row.name_en ?? '').trim(),
    name_fr: (row.name_fr ?? '').trim(),
    name_ar: (row.name_ar ?? '').trim(),
    name_ar_status: arStatusRaw,
    search_terms: searchTerms,
    name_sci: (row.name_sci ?? '').trim(),
    tier,
    app_category: appCategory,
    state_from_name: (row.state_from_name ?? '').trim(),
    is_average_of_products: (row.is_average_of_products ?? '').trim().toLowerCase() === 'yes',
    is_prepacked_product: (row.is_prepacked_product ?? '').trim().toLowerCase() === 'yes',
    already_cited_in_site: (row.already_cited_in_site ?? '').trim().toLowerCase() === 'yes',
    ciqual_group: (row.ciqual_group ?? '').trim(),
    ciqual_subgroup: (row.ciqual_subgroup ?? '').trim(),
    ciqual_subsubgroup: (row.ciqual_subsubgroup ?? '').trim(),
    nutrients,
    qualifiers,
    source: (row.source ?? '').trim() || CIQUAL_SOURCE_NAME,
    source_doi: (row.source_doi ?? '').trim() || CIQUAL_SOURCE_DOI,
    source_version_date: (row.source_version_date ?? '').trim() || CIQUAL_SOURCE_VERSION_DATE,
    origin: 'reference_table',
    review: null,
  };
}

function main() {
  const coreCsv = fs.readFileSync(path.join(CIQUAL_DIR, 'ciqual_core_foods.csv'), 'utf8');
  const extCsv = fs.readFileSync(path.join(CIQUAL_DIR, 'ciqual_extended_foods.csv'), 'utf8');

  const coreParsed = parseRfc4180Csv(coreCsv);
  const extParsed = parseRfc4180Csv(extCsv);

  const existingCitations = scanExistingCiqualCitations();
  const seenCodes = new Set<string>();
  const chunks = new Map<string, CiqualFoodRecord[]>();
  const searchIndex: CiqualSearchEntry[] = [];
  const skippedRows: CiqualSkippedRow[] = [];
  const alreadyCitedCases: CiqualAlreadyCitedCase[] = [];

  const counts = {
    core: 0,
    extended: 0,
    by_category: {} as Record<string, number>,
  };

  const processFile = (rows: Record<string, string>[], tier: CiqualTier) => {
    for (const rawRow of rows) {
      const record = buildRecord(rawRow, tier);

      if (seenCodes.has(record.alim_code)) {
        skippedRows.push({
          alim_code: record.alim_code,
          tier: record.tier,
          app_category: record.app_category,
          name_en: record.name_en,
          reason: 'duplicate_alim_code',
        });
        continue;
      }
      seenCodes.add(record.alim_code);

      if (record.already_cited_in_site) {
        const files = existingCitations.get(record.alim_code) ?? [];
        const skipped = files.length > 0;
        alreadyCitedCases.push({
          alim_code: record.alim_code,
          tier: record.tier,
          app_category: record.app_category,
          name_en: record.name_en,
          name_fr: record.name_fr,
          skipped,
          existing_files: files,
          note: skipped
            ? `Skipped to avoid duplicate entry; alim_code #${record.alim_code} is already cited in ${files.join(', ')}. Review whether existing entry matches Ciqual 2025 food name.`
            : `Flagged already_cited_in_site=yes in CSV, no matching #${record.alim_code} citation found in src/data/. Imported.`,
        });
        if (skipped) {
          skippedRows.push({
            alim_code: record.alim_code,
            tier: record.tier,
            app_category: record.app_category,
            name_en: record.name_en,
            reason: 'already_cited_in_site',
            existing_citation: files.join(', '),
          });
          continue;
        }
      }

      const chunkKey = `${record.tier}:${record.app_category}`;
      const list = chunks.get(chunkKey) ?? [];
      list.push(record);
      chunks.set(chunkKey, list);

      searchIndex.push({
        id: record.id,
        c: record.alim_code,
        t: record.tier,
        cat: record.app_category,
        en: record.name_en,
        fr: record.name_fr,
        ar: record.name_ar,
        ars: record.name_ar_status,
        st: record.search_terms.join('|'),
        sn: record.state_from_name,
        avg: record.is_average_of_products ? 1 : 0,
        pk: record.is_prepacked_product ? 1 : 0,
      });

      counts[record.tier] += 1;
      counts.by_category[chunkKey] = (counts.by_category[chunkKey] ?? 0) + 1;
    }
  };

  processFile(coreParsed.rows, 'core');
  processFile(extParsed.rows, 'extended');

  // Sort search index deterministically by English name
  searchIndex.sort((a, b) => a.en.localeCompare(b.en, 'en'));

  // Clean and write chunk JSON files
  fs.rmSync(CHUNKS_DIR, { recursive: true, force: true });
  for (const [chunkKey, list] of chunks.entries()) {
    const [tier, category] = chunkKey.split(':');
    list.sort((a, b) => a.name_en.localeCompare(b.name_en, 'en'));
    const dir = path.join(CHUNKS_DIR, tier);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${category}.json`), JSON.stringify(list));
  }

  fs.writeFileSync(path.join(CIQUAL_DIR, 'search_index.json'), JSON.stringify(searchIndex));

  const sortedByCategory: Record<string, number> = {};
  for (const k of Object.keys(counts.by_category).sort()) {
    sortedByCategory[k] = counts.by_category[k];
  }

  const manifest: CiqualManifest = {
    source: CIQUAL_SOURCE_NAME,
    source_doi: CIQUAL_SOURCE_DOI,
    source_version_date: CIQUAL_SOURCE_VERSION_DATE,
    total_csv_rows: {
      core: coreParsed.rows.length,
      extended: extParsed.rows.length,
      total: coreParsed.rows.length + extParsed.rows.length,
    },
    imported_counts: {
      core: counts.core,
      extended: counts.extended,
      total: counts.core + counts.extended,
      by_category: sortedByCategory,
    },
    skipped_rows: skippedRows,
    already_cited_cases: alreadyCitedCases,
  };

  fs.writeFileSync(path.join(CIQUAL_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

  console.log(
    `Ciqual 2025 build complete: ${manifest.imported_counts.core} core + ${manifest.imported_counts.extended} extended = ${manifest.imported_counts.total} imported (${skippedRows.length} skipped).`
  );
  console.log('Chunks written:', chunks.size);
}

main();
