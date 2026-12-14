import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { createDataStoreFromEnv } from '../store.ts';
import {
  normalizeDatabase,
  type DataStore,
  type ServerDatabase,
  type StoreDriver,
} from '../stores/types.ts';

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eq = process.argv.find((a) => a.startsWith(`${flag}=`));
  return eq ? eq.slice(flag.length + 1) : undefined;
}

export interface MigrationSummary {
  driver: StoreDriver;
  usersAdded: number;
  dishesAdded: number;
  foodsAdded: number;
  approvalsMerged: number;
  recordOverridesMerged: number;
  diariesMerged: number;
  auditEntriesAdded: number;
}

export async function migrateJsonToDataStore(
  sourceJsonPath: string,
  targetStore: DataStore
): Promise<MigrationSummary> {
  if (!fs.existsSync(sourceJsonPath)) {
    throw new Error(`Source JSON database file not found: ${sourceJsonPath}`);
  }
  const raw = fs.readFileSync(sourceJsonPath, 'utf8');
  const source: ServerDatabase = normalizeDatabase(JSON.parse(raw) as Partial<ServerDatabase>);

  await targetStore.init();

  const summary: MigrationSummary = {
    driver: targetStore.driver,
    usersAdded: 0,
    dishesAdded: 0,
    foodsAdded: 0,
    approvalsMerged: 0,
    recordOverridesMerged: 0,
    diariesMerged: 0,
    auditEntriesAdded: 0,
  };

  await targetStore.mutate((draft) => {
    const existingEmails = new Set(draft.users.map((u) => u.email.trim().toLowerCase()));
    const existingUserIds = new Set(draft.users.map((u) => u.id));
    for (const u of source.users) {
      const cleanEmail = u.email.trim().toLowerCase();
      if (!existingEmails.has(cleanEmail) && !existingUserIds.has(u.id)) {
        draft.users.push(u);
        existingEmails.add(cleanEmail);
        existingUserIds.add(u.id);
        summary.usersAdded += 1;
      }
    }

    const revokedSet = new Set(draft.revokedTokens.map((r) => r.jti));
    for (const r of source.revokedTokens) {
      if (!revokedSet.has(r.jti)) {
        draft.revokedTokens.push(r);
        revokedSet.add(r.jti);
      }
    }

    const dishIds = new Set(draft.adminDishes.map((d) => d.id));
    for (const d of source.adminDishes) {
      if (!dishIds.has(d.id)) {
        draft.adminDishes.push(d);
        dishIds.add(d.id);
        summary.dishesAdded += 1;
      }
    }

    const foodIds = new Set(draft.adminFoods.map((f) => f.id));
    for (const f of source.adminFoods) {
      if (!foodIds.has(f.id)) {
        draft.adminFoods.push(f);
        foodIds.add(f.id);
        summary.foodsAdded += 1;
      }
    }

    for (const [k, status] of Object.entries(source.approvalOverrides)) {
      if (!Object.prototype.hasOwnProperty.call(draft.approvalOverrides, k)) {
        draft.approvalOverrides[k] = status;
        summary.approvalsMerged += 1;
      }
    }

    for (const [k, ov] of Object.entries(source.recordOverrides)) {
      if (!Object.prototype.hasOwnProperty.call(draft.recordOverrides, k)) {
        draft.recordOverrides[k] = ov;
        summary.recordOverridesMerged += 1;
      }
    }

    for (const [k, rec] of Object.entries(source.diaries)) {
      const prev = draft.diaries[k];
      if (!prev || rec.updatedAt > prev.updatedAt) {
        draft.diaries[k] = rec;
        summary.diariesMerged += 1;
      }
    }

    const auditIds = new Set(draft.auditLog.map((a) => a.id));
    for (const a of source.auditLog) {
      if (!auditIds.has(a.id)) {
        draft.auditLog.push(a);
        auditIds.add(a.id);
        summary.auditEntriesAdded += 1;
      }
    }
    draft.auditLog.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  });

  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    const sourcePath = path.resolve(
      readArg('--source') ?? '.data/mizanutra-db.json'
    );
    const store = createDataStoreFromEnv({
      sqlitePath: readArg('--sqlite'),
    });
    try {
      const summary = await migrateJsonToDataStore(sourcePath, store);
      console.log('MIZANUTRA SQLite migration complete:', JSON.stringify(summary, null, 2));
    } finally {
      await store.close();
    }
  })().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}
