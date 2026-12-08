import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import type { AppDatabase } from '#/db/index'
import { reviews } from '#/db/index'
import {
  getCollectionDetail,
  getLandingSummary,
  listCatalog,
  recordVisitorGuestbook,
} from '#/server/catalog'
import { createTestDb } from './db-helper'

describe('OPAC Catalog & Visitor Guestbook (FR-7..FR-11, FR-25, FR-30)', () => {
  let db: AppDatabase
  let sqlite: Database.Database

  beforeEach(() => {
    const setup = createTestDb()
    db = setup.db
    sqlite = setup.sqlite
  })

  afterEach(() => {
    sqlite.close()
  })

  it('returns seeded catalog counts and supports search + availability filtering', async () => {
    const all = await listCatalog(db)
    expect(all.counts.all).toBe(8)
    expect(all.counts.BOOK).toBe(6)
    expect(all.counts.JOURNAL).toBe(1)
    expect(all.counts.MAGAZINE).toBe(1)
    expect(all.approvedRequestsCount).toBe(3)
    expect(all.approvedRequests).toHaveLength(3)

    const hayek = await listCatalog(db, { query: 'Hayek' })
    expect(hayek.items.length).toBe(2)

    const onlyAvailJournals = await listCatalog(db, {
      type: 'JOURNAL',
      onlyAvailable: true,
    })
    expect(onlyAvailJournals.items).toHaveLength(1)
    expect(onlyAvailJournals.items[0]?.availabilityLabel).toBe('Baca di Tempat')
  })

  it('returns detail with copies, published-only reviews, related DDC items, and approved requests', async () => {
    await db.insert(reviews).values({
      id: 'rev-moderated-hidden',
      collectionId: 'col-001',
      memberId: 'usr-mem-1001',
      rating: 1,
      reviewText: 'Komentar moderasi tidak boleh tampil ke publik.',
      status: 'MODERATED',
    })

    const detail = await getCollectionDetail(db, 'col-001')
    expect(detail).not.toBeNull()
    expect(detail?.collection.title).toBe('Ekonomi Politik Indonesia')
    expect(detail?.copies).toHaveLength(3)
    expect(detail?.reviews).toHaveLength(1)
    expect(detail?.reviews.some((r) => r.id === 'rev-moderated-hidden')).toBe(
      false,
    )
    expect(detail?.collection.avgRating).toBe(5)
    expect(detail?.related.some((r) => r.ddcCode.startsWith('330'))).toBe(true)
    expect(detail?.approvedRequests).toHaveLength(3)
  })

  it('returns landing summary and records visitor guestbook entries', async () => {
    const summary = await getLandingSummary(db)
    expect(summary.featuredCollections).toHaveLength(4)
    expect(summary.activeRoomsCount).toBe(2)

    const memberVisit = await recordVisitorGuestbook(db, {
      memberCodeOrNik: 'MEM-0019',
      guestName: 'Ernst Wijaya',
      guestInstitution: 'Universitas Indonesia',
      purpose: 'Riset skripsi',
    })
    expect(memberVisit.isRegisteredMember).toBe(true)

    const guestVisit = await recordVisitorGuestbook(db, {
      guestName: 'Tamu Umum',
      guestInstitution: 'LIPI',
      purpose: 'Membaca jurnal',
    })
    expect(guestVisit.isRegisteredMember).toBe(false)
  })
})
