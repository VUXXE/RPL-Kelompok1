import { createServerFn } from '@tanstack/react-start'
import type { z } from 'zod'
import type { CollectionType } from '#/db/index'
import { getDb } from '#/db/index'
import {
  getCollectionDetail,
  getLandingSummary,
  listCatalog,
  recordVisitorGuestbook,
  visitorGuestbookSchema,
} from './catalog'

export const getLandingSummaryFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const db = await getDb()
    return getLandingSummary(db)
  },
)

export interface ListCatalogInput {
  query?: string
  type?: 'ALL' | CollectionType
  onlyAvailable?: boolean
}

export const listCatalogFn = createServerFn({ method: 'GET' })
  .validator((input?: ListCatalogInput) => input ?? {})
  .handler(async ({ data }) => {
    const db = await getDb()
    return listCatalog(db, data)
  })

export const getCollectionDetailFn = createServerFn({ method: 'GET' })
  .validator((input: { collectionId: string }) => input)
  .handler(async ({ data }) => {
    const db = await getDb()
    return getCollectionDetail(db, data.collectionId)
  })

export const submitGuestbookFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof visitorGuestbookSchema>) => input)
  .handler(async ({ data }) => {
    const parsed = visitorGuestbookSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data buku tamu tidak valid.',
      }
    }
    const db = await getDb()
    const result = await recordVisitorGuestbook(db, parsed.data)
    return { ok: true as const, ...result }
  })
