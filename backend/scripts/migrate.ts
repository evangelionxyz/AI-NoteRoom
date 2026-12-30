import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { config as loadEnv } from 'dotenv';
import { Pool } from 'pg';

loadEnv({ path: resolve(process.cwd(), '../.env') });

async function main() {
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Set DATABASE_URL_UNPOOLED (recommended) or DATABASE_URL in the root .env file.');
  }

  const migrationPath = resolve(process.cwd(), 'src/database/migrations/001_create_ai_notes.sql');
  const migrationSql = await readFile(migrationPath, 'utf8');
  const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });

  try {
    await pool.query(migrationSql);
    console.info('Migration applied: ai_notes schema and notes table are ready.');
  } finally {
    await pool.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Database migration failed.');
  process.exitCode = 1;
});
