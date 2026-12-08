import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import {
  bookCopies,
  borrowRecords,
  fineRecords,
  reviews,
  stockOpnameSessions,
  users,
} from '#/db/index'
import type { AppDatabase } from '#/db/index'
import {
  AdminActionError,
  addBookCopyByAdmin,
  buildCsvExport,
  closeOpnameSessionByAdmin,
  createBookingByAdmin,
  createCollectionByAdmin,
  createMemberByAdmin,
  curateRequestByAdmin,
  getAdminDashboard,
  getAdminReports,
  getStockOpnameOverview,
  listAdminBooks,
  listAdminMembers,
  moderateReviewByAdmin,
  processBorrowByAdmin,
  processReturnByAdmin,
  recordAdminDeskCheckin,
  scanOpnameCopyByAdmin,
  setMemberStatusByAdmin,
  startOpnameSessionByAdmin,
  updateBookingStatusByAdmin,
  updateCopyStatusByAdmin,
  verifyFinePaidByAdmin,
} from '#/server/admin'
import { createTestDb } from './db-helper'

describe('Admin & Librarian Desk Business Rules (FR-15..FR-38, BR-1..BR-6)', () => {
  let db: AppDatabase
  let sqlite: Database.Database
  const nowMs = Date.UTC(2026, 11, 8, 5, 0, 0) // 2026-12-08 12:00 WIB

  beforeEach(() => {
    const setup = createTestDb()
    db = setup.db
    sqlite = setup.sqlite
  })

  afterEach(() => {
    sqlite.close()
  })

  it('computes admin dashboard KPIs and 7-day visit series', async () => {
    const dash = await getAdminDashboard(db, 7, nowMs)
    expect(dash.today).toBe('2026-12-08')
    expect(dash.kpis.totalCollections).toBeGreaterThanOrEqual(8)
    expect(dash.kpis.totalMembers).toBeGreaterThanOrEqual(3)
    expect(dash.dailyChart).toHaveLength(7)
    expect(dash.kpis.activeRoomsCount).toBe(2)
  })

  it('registers member, toggles suspension, and blocks suspended member from borrowing (BR-5)', async () => {
    const created = await createMemberByAdmin(db, 'usr-admin-001', {
      nikNpm: 'MEM-9001',
      fullName: 'Raka Pratama',
      email: 'raka@freedom.or.id',
      phoneNumber: '081234509988',
      institution: 'ITB Bandung',
      password: 'Password123!',
    })
    expect(created.id).toBeTruthy()

    const members = await listAdminMembers(db, nowMs)
    expect(members.some((m) => m.nikNpm === 'MEM-9001')).toBe(true)

    await setMemberStatusByAdmin(
      db,
      'usr-admin-001',
      [created.id],
      'SUSPENDED',
    )

    await expect(
      processBorrowByAdmin(db, 'usr-admin-001', 'MEM-9001', 'FI-330-001-A', nowMs),
    ).rejects.toThrowError(AdminActionError)
  })

  it('creates new collection + additional copy and updates copy condition', async () => {
    const col = await createCollectionByAdmin(db, 'usr-admin-001', {
      title: 'Kebijakan Moneter Modern',
      author: 'Boediono',
      publisher: 'BPFE',
      publishYear: 2023,
      isbn: '978-602-111-222-3',
      ddcCode: '332.4',
      collectionType: 'BOOK',
      synopsis: 'Analisis bank sentral dan stabilitas harga Indonesia.',
      isReferenceOnly: false,
      initialBarcode: 'FI-332-900-A',
      rackLocation: 'Rak D1',
    })
    await addBookCopyByAdmin(db, 'usr-admin-001', {
      collectionId: col.id,
      barcode: 'FI-332-900-B',
      rackLocation: 'Rak D1',
    })

    const books = await listAdminBooks(db)
    const found = books.find((b) => b.id === col.id)
    expect(found?.copies).toHaveLength(2)

    const secondCopyId = found?.copies.at(1)?.id
    expect(secondCopyId).toBeTruthy()
    if (secondCopyId) {
      await updateCopyStatusByAdmin(
        db,
        'usr-admin-001',
        secondCopyId,
        'MAINTENANCE',
      )
      const rows = await db
        .select()
        .from(bookCopies)
        .where(eq(bookCopies.id, secondCopyId))
      expect(rows.at(0)?.status).toBe('MAINTENANCE')
    }
  })

  it('enforces BR-1 quota, reference-only rule, BR-3 overdue fine Rp 1.000/day, and BR-4 fine clearance', async () => {
    // Reference-only journal cannot be borrowed
    await expect(
      processBorrowByAdmin(
        db,
        'usr-admin-001',
        'MEMBER-1001',
        'FI-305-004-A',
        nowMs,
      ),
    ).rejects.toThrowError(/referensi/i)

    // Maintenance copy cannot be borrowed
    await expect(
      processBorrowByAdmin(
        db,
        'usr-admin-001',
        'MEMBER-1001',
        'FI-330-006-A',
        nowMs,
      ),
    ).rejects.toThrowError(/tersedia/i)

    // Valid borrow for MEMBER-1001
    const borrowRes = await processBorrowByAdmin(
      db,
      'usr-admin-001',
      'MEMBER-1001',
      'FI-330-001-A',
      nowMs,
    )
    expect(borrowRes.dueDate).toBe('2026-12-15')

    // Return 4 days late (2026-12-19) -> Rp 4.000 fine (BR-3)
    const lateMs = Date.UTC(2026, 11, 19, 5, 0, 0)
    const ret = await processReturnByAdmin(
      db,
      'usr-admin-001',
      'FI-330-001-A',
      false,
      lateMs,
    )
    expect(ret.daysOverdue).toBe(4)
    expect(ret.fineAmount).toBe(4000)
    expect(ret.fineId).toBeTruthy()

    // Unpaid fine blocks next borrow (BR-4)
    await expect(
      processBorrowByAdmin(
        db,
        'usr-admin-001',
        'MEMBER-1001',
        'FI-330-001-A',
        lateMs,
      ),
    ).rejects.toThrowError(/denda/i)

    // Verify fine paid -> unblocks member
    if (ret.fineId) {
      await verifyFinePaidByAdmin(db, 'usr-admin-001', ret.fineId, lateMs)
    }
    const fineRows = await db
      .select()
      .from(fineRecords)
      .where(eq(fineRecords.borrowRecordId, borrowRes.borrowId))
    expect(fineRows.at(0)?.paymentStatus).toBe('PAID')

    const secondBorrow = await processBorrowByAdmin(
      db,
      'usr-admin-001',
      'MEMBER-1001',
      'FI-330-001-A',
      lateMs,
    )
    expect(secondBorrow.borrowId).toBeTruthy()

    // Check max_loan_quota (MEMBER-1001 has quota 3, currently 1 active; set quota to 1 to verify BR-1)
    await db
      .update(users)
      .set({ maxLoanQuota: 1 })
      .where(eq(users.id, 'usr-mem-1001'))
    await expect(
      processBorrowByAdmin(
        db,
        'usr-admin-001',
        'MEMBER-1001',
        'FI-330-001-B',
        lateMs,
      ),
    ).rejects.toThrowError(/BR-1/i)
  })

  it('curates book requests (FR-24) and moderates reviews (FR-28)', async () => {
    await curateRequestByAdmin(
      db,
      'usr-admin-001',
      'req-001',
      'COMPLETED',
      'Sudah masuk katalog utama.',
    )

    await moderateReviewByAdmin(db, 'usr-admin-001', 'rev-001', 'MODERATED')
    const revRows = await db
      .select()
      .from(reviews)
      .where(eq(reviews.id, 'rev-001'))
    expect(revRows.at(0)?.status).toBe('MODERATED')
  })

  it('records visitor desk check-in and manages room bookings with BR-6 limits', async () => {
    const memVisit = await recordAdminDeskCheckin(
      db,
      {
        codeOrName: 'MEMBER-1002',
        institution: '',
        purpose: 'Riset Jurnal',
      },
      nowMs,
    )
    expect(memVisit.matchedMember).toBe('Sari Kusuma')

    const guestVisit = await recordAdminDeskCheckin(
      db,
      {
        codeOrName: 'Dr. Hendra Gunawan',
        institution: 'BRIN',
        purpose: 'Studi Referensi',
      },
      nowMs,
    )
    expect(guestVisit.matchedMember).toBeNull()

    // > 8 participants rejected (BR-6)
    await expect(
      createBookingByAdmin(db, 'usr-admin-001', {
        memberIdentifier: 'MEM-0019',
        roomId: 'room-b',
        bookingDate: '2026-12-20',
        startTime: '10:00',
        endTime: '12:00',
        participantsCount: 9,
        purpose: 'Seminar Besar',
      }),
    ).rejects.toThrowError(/BR-6/i)

    const bk = await createBookingByAdmin(db, 'usr-admin-001', {
      memberIdentifier: 'MEM-0019',
      roomId: 'room-b',
      bookingDate: '2026-12-20',
      startTime: '10:00',
      endTime: '12:00',
      participantsCount: 6,
      purpose: 'Kelompok Studi Konstitusi',
    })
    await updateBookingStatusByAdmin(
      db,
      'usr-admin-001',
      bk.id,
      'COMPLETED',
    )
  })

  it('runs stock opname session lifecycle (FR-31..FR-32) and builds operational reports + CSV', async () => {
    const sess = await startOpnameSessionByAdmin(
      db,
      'usr-admin-001',
      'Audit Akhir Tahun 2026',
      'Audit menyeluruh rak A-C',
      nowMs,
    )
    await scanOpnameCopyByAdmin(
      db,
      'usr-admin-001',
      sess.id,
      'FI-330-001-A',
      'MATCHED',
      nowMs,
    )
    await scanOpnameCopyByAdmin(
      db,
      'usr-admin-001',
      sess.id,
      'FI-320-003-B',
      'MISSING',
      nowMs,
    )

    const overview = await getStockOpnameOverview(db)
    expect(overview.matchedCount).toBe(1)
    expect(overview.missingCount).toBe(1)

    const closed = await closeOpnameSessionByAdmin(
      db,
      'usr-admin-001',
      sess.id,
      nowMs,
    )
    expect(closed.closed).toBe(true)
    expect(closed.markedMissingCount).toBeGreaterThanOrEqual(1)

    const sessRows = await db
      .select()
      .from(stockOpnameSessions)
      .where(eq(stockOpnameSessions.id, sess.id))
    expect(sessRows.at(0)?.status).toBe('CLOSED')

    const reports = await getAdminReports(db)
    expect(reports.summary.totalBorrows).toBeGreaterThanOrEqual(2)
    expect(reports.popularDdc.length).toBeGreaterThan(0)

    const csv = await buildCsvExport(db, 'sirkulasi')
    expect(csv.filename).toContain('laporan-sirkulasi')
    expect(csv.csv).toContain('ID Transaksi')
    expect(csv.csv).toContain('FI-320-002-A')

    const borrows = await db.select().from(borrowRecords)
    expect(borrows.length).toBeGreaterThanOrEqual(2)
  })
})
