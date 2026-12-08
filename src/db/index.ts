import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { drizzle as drizzleD1 } from 'drizzle-orm/d1'

import * as schema from './schema.ts'

export type AppDatabase = DrizzleD1Database<typeof schema>

export async function runBatch(
  db: AppDatabase,
  ops: Parameters<AppDatabase['batch']>[0],
): Promise<void> {
  if (typeof (db as { batch?: unknown }).batch === 'function') {
    await db.batch(ops)
    return
  }

  for (const op of ops) {
    await op
  }
}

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
