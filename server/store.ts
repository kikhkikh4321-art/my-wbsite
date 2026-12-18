import path from 'node:path';
import { PostgresDataStore, type PostgresStoreOptions } from './stores/postgresStore.ts';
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
  PostgresDataStore,
  SqliteDataStore,
};
export type {
  BackupArtifact,
  DataStore,
  PostgresStoreOptions,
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
  databaseUrl?: string;
  postgresOptions?: PostgresStoreOptions;
}

export function createDataStoreFromEnv(options: CreateDataStoreOptions = {}): DataStore {
  const explicitSqlite = options.sqlitePath ?? options.dbPath;
  const explicitPostgres = options.databaseUrl?.trim();
  const envPostgres = (process.env.DATABASE_URL ?? '').trim();

  if (explicitPostgres) {
    return new PostgresDataStore(explicitPostgres, options.postgresOptions);
  }
  if (!explicitSqlite && envPostgres) {
    return new PostgresDataStore(envPostgres, options.postgresOptions);
  }

  const defaultDir = path.resolve(process.cwd(), '.data');
  const sqlitePath =
    explicitSqlite ??
    process.env.SQLITE_PATH ??
    path.join(defaultDir, 'mizanutra.sqlite');
  const legacyJsonPath = path.join(defaultDir, 'mizanutra-db.json');
  return new SqliteDataStore(sqlitePath, legacyJsonPath);
}
