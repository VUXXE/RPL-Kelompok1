import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import {
  bookCopies,
  bookRequests,
  borrowRecords,
  fineRecords,
  reviews,
  roomBookings,
  users,
  visitorLogs,
} from '#/db/index'
import type { AppDatabase } from '#/db/index'
import { escapeCsvCell } from '#/lib/csv'
import {
  AdminActionError,
  addBookCopyByAdmin,
  assertLibrarianSessionUser,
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

  it('enforces LIBRARIAN RBAC guard (FR-5)', () => {
    expect(() => assertLibrarianSessionUser(null)).toThrowError(AdminActionError)
    expect(() =>
      assertLibrarianSessionUser({
        id: 'usr-mem-0019',
        nikNpm: 'MEM-0019',
        fullName: 'Ernst Wijaya',
        email: 'ernst@freedom.or.id',
        phoneNumber: '0812',
        institution: 'UI',
        role: 'MEMBER',
        status: 'ACTIVE',
        employeeCode: null,
        maxLoanQuota: 3,
        avatarUrl: null,
      }),
    ).toThrowError(/Akses ditolak/i)

    const okUser = assertLibrarianSessionUser({
      id: 'usr-admin-001',
      nikNpm: 'LIB-001',
      fullName: 'Pustakawan',
      email: 'admin@freedom.or.id',
      phoneNumber: '0811',
      institution: 'Freedom',
      role: 'LIBRARIAN',
      status: 'ACTIVE',
      employeeCode: 'LIB-001',
      maxLoanQuota: 3,
      avatarUrl: null,
    })
    expect(okUser.role).toBe('LIBRARIAN')
  })

  it('computes admin dashboard KPIs, 7-day visit series, and strict Jakarta day boundaries for rangeDays=1', async () => {
    // Seed a visit from yesterday afternoon (2026-12-07 15:00 WIB -> within 24h of 2026-12-08 12:00 WIB)
    const yesterdayAfternoonMs = Date.UTC(2026, 11, 7, 8, 0, 0)
    await db.insert(visitorLogs).values({
      id: 'vis-yesterday',
      userId: null,
      guestName: 'Kemarin Siang',
      guestInstitution: 'Umum',
      purpose: 'Membaca',
      isRegisteredMember: false,
      visitTimestamp: new Date(yesterdayAfternoonMs),
    })

    const todayOnly = await getAdminDashboard(db, 1, nowMs)
    const sevenDays = await getAdminDashboard(db, 7, nowMs)
    const todayBar = sevenDays.dailyChart.at(-1)
    expect(todayOnly.kpis.visitsInRange).toBe(todayBar?.count)
    expect(sevenDays.kpis.visitsInRange).toBeGreaterThanOrEqual(
      todayOnly.kpis.visitsInRange + 1,
    )

    expect(sevenDays.today).toBe('2026-12-08')
    expect(sevenDays.kpis.totalCollections).toBeGreaterThanOrEqual(8)
    expect(sevenDays.kpis.totalMembers).toBeGreaterThanOrEqual(3)
    expect(sevenDays.dailyChart).toHaveLength(7)
    expect(sevenDays.kpis.activeRoomsCount).toBe(2)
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
      await expect(
        updateCopyStatusByAdmin(db, 'usr-admin-001', 'cpy-002-1', 'AVAILABLE'),
      ).rejects.toThrowError(/dipinjam/i)
    }

    await expect(
      addBookCopyByAdmin(db, 'usr-admin-001', {
        collectionId: 'col-does-not-exist',
        barcode: 'FI-999-999-A',
        rackLocation: 'Rak Z',
      }),
    ).rejects.toThrowError(/tidak ditemukan/i)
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
    await expect(
      curateRequestByAdmin(db, 'usr-admin-001', 'req-001', 'REJECTED', '   '),
    ).rejects.toThrowError(/Catatan penolakan/i)

    await curateRequestByAdmin(
      db,
      'usr-admin-001',
      'req-001',
      'COMPLETED',
      'Sudah masuk katalog utama.',
    )

    const reqRows = await db
      .select()
      .from(bookRequests)
      .where(eq(bookRequests.id, 'req-001'))
    expect(reqRows.at(0)?.status).toBe('COMPLETED')
    expect(reqRows.at(0)?.adminNote).toBe('Sudah masuk katalog utama.')
    expect(reqRows.at(0)?.reviewedBy).toBe('usr-admin-001')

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

    // > 8 participants and out-of-hours rejected (BR-6)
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

    await expect(
      createBookingByAdmin(db, 'usr-admin-001', {
        memberIdentifier: 'MEM-0019',
        roomId: 'room-b',
        bookingDate: '2026-12-20',
        startTime: '19:00',
        endTime: '20:00',
        participantsCount: 4,
        purpose: 'Lembur Malam',
      }),
    ).rejects.toThrowError(/08:00 - 18:00/i)

    const bk = await createBookingByAdmin(db, 'usr-admin-001', {
      memberIdentifier: 'MEM-0019',
      roomId: 'room-b',
      bookingDate: '2026-12-20',
      startTime: '10:00',
      endTime: '12:00',
      participantsCount: 6,
      purpose: 'Kelompok Studi Konstitusi',
    })

    // Overlapping booking on same room & slot rejected with 409 (BR-6)
    await expect(
      createBookingByAdmin(db, 'usr-admin-001', {
        memberIdentifier: 'MEMBER-1001',
        roomId: 'room-b',
        bookingDate: '2026-12-20',
        startTime: '11:00',
        endTime: '13:00',
        participantsCount: 3,
        purpose: 'Diskusi Paralel',
      }),
    ).rejects.toThrowError(/Bentrok jadwal/i)

    await updateBookingStatusByAdmin(
      db,
      'usr-admin-001',
      bk.id,
      'COMPLETED',
    )
    const bkRows = await db
      .select()
      .from(roomBookings)
      .where(eq(roomBookings.id, bk.id))
    expect(bkRows.at(0)?.status).toBe('COMPLETED')

    await expect(
      updateBookingStatusByAdmin(db, 'usr-admin-001', bk.id, 'SCHEDULED'),
    ).rejects.toThrowError(/COMPLETED/i)
  })

  it('runs stock opname lifecycle (FR-31..FR-32), restores LOST->AVAILABLE, handles same-day ordering, and sanitizes CSV formulas', async () => {
    const sess = await startOpnameSessionByAdmin(
      db,
      'usr-admin-001',
      'Audit Akhir Tahun 2026',
      'Audit menyeluruh rak A-C',
      nowMs,
    )

    // Duplicate OPEN session rejected
    await expect(
      startOpnameSessionByAdmin(db, 'usr-admin-001', 'Sesi Ganda', undefined, nowMs),
    ).rejects.toThrowError(/OPEN/i)

    // Borrowed copy rejected during scan
    await expect(
      scanOpnameCopyByAdmin(
        db,
        'usr-admin-001',
        sess.id,
        'FI-320-002-A',
        'MATCHED',
        nowMs,
      ),
    ).rejects.toThrowError(/dipinjam/i)

    await scanOpnameCopyByAdmin(
      db,
      'usr-admin-001',
      sess.id,
      'FI-330-001-A',
      'MATCHED',
      nowMs,
    )
    // Mark MISSING then re-scan MATCHED to verify copy restores to AVAILABLE
    await scanOpnameCopyByAdmin(
      db,
      'usr-admin-001',
      sess.id,
      'FI-320-003-B',
      'MISSING',
      nowMs,
    )
    const lostRows = await db
      .select()
      .from(bookCopies)
      .where(eq(bookCopies.barcode, 'FI-320-003-B'))
    expect(lostRows.at(0)?.status).toBe('LOST')

    await scanOpnameCopyByAdmin(
      db,
      'usr-admin-001',
      sess.id,
      'FI-320-003-B',
      'MATCHED',
      nowMs,
    )
    const restoredRows = await db
      .select()
      .from(bookCopies)
      .where(eq(bookCopies.barcode, 'FI-320-003-B'))
    expect(restoredRows.at(0)?.status).toBe('AVAILABLE')

    const closed = await closeOpnameSessionByAdmin(
      db,
      'usr-admin-001',
      sess.id,
      nowMs,
    )
    expect(closed.closed).toBe(true)
    expect(closed.markedMissingCount).toBeGreaterThanOrEqual(1)

    // Double close rejected with 409
    await expect(
      closeOpnameSessionByAdmin(db, 'usr-admin-001', sess.id, nowMs),
    ).rejects.toThrowError(/sudah ditutup/i)

    // Start and close a second session on the SAME calendar day -> newest session must win
    const sess2 = await startOpnameSessionByAdmin(
      db,
      'usr-admin-001',
      'Audit Sore 2026',
      undefined,
      nowMs,
    )
    await closeOpnameSessionByAdmin(db, 'usr-admin-001', sess2.id, nowMs)
    const overview2 = await getStockOpnameOverview(db, nowMs)
    expect(overview2.activeSession?.id).toBe(sess2.id)

    // MAINTENANCE copy (cpy-006-1 / FI-330-006-A) was NOT turned into LOST
    const maintRows = await db
      .select()
      .from(bookCopies)
      .where(eq(bookCopies.id, 'cpy-006-1'))
    expect(maintRows.at(0)?.status).toBe('MAINTENANCE')

    const reports = await getAdminReports(db)
    expect(reports.summary.totalBorrows).toBeGreaterThanOrEqual(2)
    expect(reports.popularDdc.length).toBeGreaterThan(0)

    // Formula-injection safety check
    expect(escapeCsvCell('=HYPERLINK("https://evil.example","x")')).toBe(
      `"'=HYPERLINK(""https://evil.example"",""x"")"`,
    )
    await recordAdminDeskCheckin(
      db,
      {
        codeOrName: '=CMD()',
        institution: '@evil',
        purpose: '+SUM(1,2)',
      },
      nowMs,
    )
    const visitCsv = await buildCsvExport(db, 'kunjungan')
    expect(visitCsv.csv).toContain(`"'=CMD()"`)
    expect(visitCsv.csv).toContain(`"'@evil"`)
    expect(visitCsv.csv).toContain(`"'+SUM(1,2)"`)

    const csv = await buildCsvExport(db, 'sirkulasi')
    expect(csv.filename).toContain('laporan-sirkulasi')
    expect(csv.csv).toContain('ID Transaksi')
    expect(csv.csv).toContain('FI-320-002-A')

    const borrows = await db.select().from(borrowRecords)
    expect(borrows.length).toBeGreaterThanOrEqual(2)
  })
})
