import path from 'node:path';
import { SqliteDataStore } from './stores/sqliteStore.ts';
import {
  createEmptyDatabase,
  MAX_AUDIT_LOG_ENTRIES,
  type BackupArtifact,
  type DataStore,
  type RevokedTokenRecord,
  type ServerDatabase,
  type StoreDriver,
  type StoreHealthResult,
  type StoredUser,
} from './stores/types.ts';

export {
  createEmptyDatabase,
  MAX_AUDIT_LOG_ENTRIES,
  SqliteDataStore,
};
export type {
  BackupArtifact,
  DataStore,
  RevokedTokenRecord,
  ServerDatabase,
  StoreDriver,
  StoreHealthResult,
  StoredUser,
};

export class ServerDataStore extends SqliteDataStore {}

export interface CreateDataStoreOptions {
  dbPath?: string;
  sqlitePath?: string;
}

export function createDataStoreFromEnv(options: CreateDataStoreOptions = {}): DataStore {
  const defaultDir = path.resolve(process.cwd(), '.data');
  const sqlitePath =
    options.sqlitePath ??
    options.dbPath ??
    process.env.SQLITE_PATH ??
    path.join(defaultDir, 'mizanutra.sqlite');
  const legacyJsonPath = path.join(defaultDir, 'mizanutra-db.json');
  return new SqliteDataStore(sqlitePath, legacyJsonPath);
}
