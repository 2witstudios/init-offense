import { fileURLToPath } from 'node:url';
import { readMigrationConfig } from '@acme/config';
import { runMigrations } from '../src/migrator';

// Production migrates only as the owner in MIGRATION_DATABASE_URL, never
// the runtime DATABASE_URL; errors name fields, never values.
// The session is lock-bounded: see src/session-bounds.ts.
const { databaseUrl } = readMigrationConfig(process.env);
await runMigrations({
  databaseUrl,
  migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url)),
});
