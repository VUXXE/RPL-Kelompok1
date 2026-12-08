import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { AppDatabase } from '#/db/index'
import * as schema from '#/db/schema'

export function createTestDb(): { db: AppDatabase; sqlite: Database.Database } {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')

  const migrationsDir = path.resolve(process.cwd(), 'drizzle')
  const sqlFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  for (const file of sqlFiles) {
    const raw = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
    const statements = raw
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean)
    for (const stmt of statements) {
      sqlite.exec(stmt)
    }
  }

  const db = drizzle(sqlite, { schema }) as unknown as AppDatabase
  return { db, sqlite }
}
