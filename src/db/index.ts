import { drizzle as drizzleD1 } from 'drizzle-orm/d1'
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'

import * as schema from './schema.ts'

export type AppDatabase = BaseSQLiteDatabase<'async' | 'sync', unknown, typeof schema>

export async function getDb(): Promise<AppDatabase> {
  const { env } = await import('cloudflare:workers')
  const bindings = env as { DB?: D1Database }
  if (!bindings.DB) {
    throw new Error(
      'Binding D1 "DB" tidak ditemukan. Pastikan wrangler.jsonc memiliki d1_databases dengan binding "DB".',
    )
  }

  return drizzleD1(bindings.DB, { schema })
}

export * from './schema.ts'
