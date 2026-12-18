import fs from 'node:fs';
import path from 'node:path';
import { ALGERIAN_ENCYCLOPEDIA_FOODS } from '../src/data/algerianEncyclopediaFoods.ts';
import { FOOD_COMPOSITION_DB } from '../src/data/foodComposition.ts';

interface CsvRow {
  food_id: string;
  reference_source: string;
  reference_id: string;
  reference_description: string;
  spec_match: boolean;
  energy_kcal: number;
  protein_g: number;
  carbs_g: number;
  total_fat_g: number;
  sodium_mg: number;
  potassium_mg: number;
  notes: string;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function loadSampleCsv(csvPath: string): CsvRow[] {
  const raw = fs.readFileSync(csvPath, 'utf8');
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error(`Reference sample CSV at ${csvPath} is empty.`);
  }
  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (row: string[], name: string) => row[headers.indexOf(name)] ?? '';

  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    return {
      food_id: col(cells, 'food_id'),
      reference_source: col(cells, 'reference_source'),
      reference_id: col(cells, 'reference_id'),
      reference_description: col(cells, 'reference_description'),
      spec_match: col(cells, 'spec_match').toLowerCase() === 'true',
      energy_kcal: Number(col(cells, 'energy_kcal')),
      protein_g: Number(col(cells, 'protein_g')),
      carbs_g: Number(col(cells, 'carbs_g')),
      total_fat_g: Number(col(cells, 'total_fat_g')),
      sodium_mg: Number(col(cells, 'sodium_mg')),
      potassium_mg: Number(col(cells, 'potassium_mg')),
      notes: col(cells, 'notes'),
    };
  });
}

const csvPath = path.resolve(process.cwd(), 'docs/crosscheck-reference-sample.csv');
const sampleRows = loadSampleCsv(csvPath);
const allFoods = [...FOOD_COMPOSITION_DB, ...ALGERIAN_ENCYCLOPEDIA_FOODS];
const foodMap = new Map(allFoods.map((f) => [f.id, f]));

let failures = 0;
let flaggedMismatches = 0;
let verifiedMatches = 0;

console.log(`MIZANUTRA Reference Crosscheck (${sampleRows.length} sample rows from ${path.basename(csvPath)}):`);

for (const row of sampleRows) {
  const food = foodMap.get(row.food_id);
  if (!food) {
    console.error(`[ERROR] Missing catalog record for food_id="${row.food_id}"`);
    failures += 1;
    continue;
  }

  const catalogIds = [food.source?.fdcId, food.source?.id].filter(Boolean);
  if (!catalogIds.includes(row.reference_id)) {
    console.error(
      `[ERROR] [${row.food_id}] Reference ID mismatch: catalog has [${catalogIds.join(', ')}], sample expects ${row.reference_id}`
    );
    failures += 1;
    continue;
  }

  if (!row.spec_match) {
    if (food.specificationConfirmed !== false) {
      console.error(
        `[ERROR] [${row.food_id}] Known specification mismatch (${row.reference_id}: "${row.reference_description}") is NOT flagged with specificationConfirmed=false!`
      );
      failures += 1;
    } else {
      console.warn(
        `[FLAGGED SPEC MISMATCH] [${row.food_id}] ${row.reference_source} #${row.reference_id} ("${row.reference_description}") — flagged in UI via specificationConfirmed=false.`
      );
      flaggedMismatches += 1;
    }
    continue;
  }

  const deltas = [
    { key: 'energyKcal', cat: food.per100g.energyKcal, ref: row.energy_kcal, tol: 1 },
    { key: 'proteinG', cat: food.per100g.proteinG, ref: row.protein_g, tol: 0.2 },
    { key: 'carbsG', cat: food.per100g.carbsG, ref: row.carbs_g, tol: 0.2 },
    { key: 'totalFatG', cat: food.per100g.totalFatG, ref: row.total_fat_g, tol: 0.2 },
    { key: 'sodiumMg', cat: food.per100g.sodiumMg, ref: row.sodium_mg, tol: 2 },
    { key: 'potassiumMg', cat: food.per100g.potassiumMg, ref: row.potassium_mg, tol: 2 },
  ];

  const bad = deltas.filter((d) => d.cat === null || Math.abs(d.cat - d.ref) > d.tol);
  if (bad.length > 0) {
    console.error(
      `[ERROR] [${row.food_id}] Nutrient mismatch vs ${row.reference_source} #${row.reference_id}: ${bad
        .map((b) => `${b.key} catalog=${b.cat} vs ref=${b.ref}`)
        .join('; ')}`
    );
    failures += 1;
  } else {
    verifiedMatches += 1;
  }
}

console.log(
  `Crosscheck Summary: ${verifiedMatches} verified matches | ${flaggedMismatches} properly flagged spec mismatches | ${failures} failures.`
);

if (failures > 0) {
  process.exit(1);
}
