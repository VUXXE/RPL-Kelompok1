import { eq } from 'drizzle-orm'
import { assert, describe, expect, test } from 'vitest'
import {
  auditLogs,
  bookCopies,
  borrowRecords,
  fineRecords,
  roomBookings,
  users,
  visitorLogs,
} from '#/db/index'
import type { AppDatabase } from '#/db/index'
import { escapeCsvCell } from '#/lib/csv'
import {
  assertLibrarianSessionUser,
  buildCsvExport,
  closeOpnameSessionByAdmin,
  createBookingByAdmin,
  getAdminDashboard,
  processBorrowByAdmin,
  processReturnByAdmin,
  recordAdminDeskCheckin,
  scanOpnameCopyByAdmin,
  startOpnameSessionByAdmin,
  updateBookingStatusByAdmin,
  verifyFinePaidByAdmin,
} from '#/server/admin'
import { createMemberRoomBooking, extendMemberLoan } from '#/server/member'
import { createTestDb } from './db-helper'
import { units } from './whitebox-units'

const it = test.extend<{ db: AppDatabase }>({
  db: async ({ onTestFinished }, use) => {
    const { db, sqlite } = createTestDb()
    onTestFinished(() => {
      sqlite.close()
    })
    await use(db)
  },
})

const admin = 'usr-admin-001'
const member = 'usr-mem-1001'
const borrower = 'usr-mem-0019'
const barcode = 'FI-330-001-A'
const now = Date.parse('2026-12-08T12:00:00+07:00')
const late = Date.parse('2026-12-19T12:00:00+07:00')

function borrow(db: AppDatabase, code = barcode, when = now) {
  return processBorrowByAdmin(db, admin, member, code, when)
}

async function returnLate(db: AppDatabase) {
  const loan = await borrow(db)
  expect(loan.dueDate).toBe('2026-12-15')
  const receipt = await processReturnByAdmin(
    db,
    admin,
    loan.borrowId,
    false,
    late,
  )
  expect(receipt).toMatchObject({
    daysOverdue: 4,
    fineAmount: 4000,
    fineStatus: 'UNPAID',
  })
  assert(receipt.fineId, 'ID denda tidak ditemukan')
  return receipt.fineId
}

async function copyStatus(db: AppDatabase, code: string) {
  const [copy] = await db
    .select()
    .from(bookCopies)
    .where(eq(bookCopies.barcode, code))
  return copy.status
}

describe(`WB1 ${units.WB1.title}`, () => {
  it('TC-WB1-01 J1 Tanpa sesi → 401', () => {
    expect(() => assertLibrarianSessionUser(null)).toThrow(
      expect.objectContaining({ name: 'AdminActionError', status: 401 }),
    )
  })

  it('TC-WB1-02 J2 Akun anggota → 403', async ({ db }) => {
    const [user] = await db.select().from(users).where(eq(users.id, member))
    expect(() => assertLibrarianSessionUser(user)).toThrow(
      expect.objectContaining({ name: 'AdminActionError', status: 403 }),
    )
  })

  it('TC-WB1-03 J3 Pustakawan → akses diberikan', async ({ db }) => {
    const [user] = await db.select().from(users).where(eq(users.id, admin))
    expect(assertLibrarianSessionUser(user)).toMatchObject({
      id: admin,
      role: 'LIBRARIAN',
    })
  })
})

describe(`WB2 ${units.WB2.title}`, () => {
  it('TC-WB2-01 J3 Akun ditangguhkan → 403', async ({ db }) => {
    await db
      .update(users)
      .set({ status: 'SUSPENDED' })
      .where(eq(users.id, member))
    await expect(borrow(db)).rejects.toMatchObject({
      status: 403,
      message: /SUSPENDED/,
    })
    expect(await copyStatus(db, barcode)).toBe('AVAILABLE')
  })

  it('TC-WB2-02 J5 Koleksi referensi → 400', async ({ db }) => {
    await expect(borrow(db, 'FI-305-004-A')).rejects.toMatchObject({
      status: 400,
      message: /BR-5/,
    })
  })

  it('TC-WB2-03 J6 Buku dalam perawatan → 400', async ({ db }) => {
    await expect(borrow(db, 'FI-330-006-A')).rejects.toMatchObject({
      status: 400,
      message: /MAINTENANCE/,
    })
  })

  it('TC-WB2-04 J8 Terlambat atau denda belum lunas → 400', async ({ db }) => {
    const blocked = { status: 400, message: /BR-4/ }
    await borrow(db)
    await expect(borrow(db, 'FI-330-001-B', late)).rejects.toMatchObject(
      blocked,
    )
    await processReturnByAdmin(db, admin, barcode, false, late)
    await expect(borrow(db, barcode, late)).rejects.toMatchObject(blocked)
  })

  it('TC-WB2-05 J7 Kuota 1/1 → buku kedua ditolak', async ({ db }) => {
    await db.update(users).set({ maxLoanQuota: 1 }).where(eq(users.id, member))
    await borrow(db)
    await expect(borrow(db, 'FI-330-001-B')).rejects.toMatchObject({
      status: 400,
      message: /BR-1/,
    })
  })

  it('TC-WB2-06 J9 Buku tersedia → dipinjam 7 hari', async ({ db }) => {
    const { borrowId, dueDate } = await borrow(db)
    expect(dueDate).toBe('2026-12-15')
    expect(await copyStatus(db, barcode)).toBe('BORROWED')
    const [record] = await db
      .select()
      .from(borrowRecords)
      .where(eq(borrowRecords.id, borrowId))
    expect(record).toMatchObject({
      memberId: member,
      status: 'ACTIVE',
      dueDate,
    })
    const [entry] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.entityId, borrowId))
    expect(entry).toMatchObject({ action: 'BORROW_BOOK', actorId: admin })
  })
})

describe(`WB3 ${units.WB3.title}`, () => {
  it('TC-WB3-01 J5 Terlambat 4 hari → Rp4.000 belum lunas', async ({ db }) => {
    const fineId = await returnLate(db)
    const [fine] = await db
      .select()
      .from(fineRecords)
      .where(eq(fineRecords.id, fineId))
    expect(fine).toMatchObject({
      daysOverdue: 4,
      fineAmount: 4000,
      paymentStatus: 'UNPAID',
      paidAt: null,
    })
    expect(await copyStatus(db, barcode)).toBe('AVAILABLE')
  })

  it('TC-WB3-02 J6 Denda lunas → boleh pinjam lagi', async ({ db }) => {
    const fineId = await returnLate(db)
    await verifyFinePaidByAdmin(db, admin, fineId, late)
    const [fine] = await db
      .select()
      .from(fineRecords)
      .where(eq(fineRecords.id, fineId))
    expect(fine).toMatchObject({
      paymentStatus: 'PAID',
      verifiedBy: admin,
      paidAt: new Date(late),
    })
    await expect(
      verifyFinePaidByAdmin(db, admin, fineId, late),
    ).rejects.toMatchObject({ status: 400, message: /LUNAS/ })
    await expect(borrow(db, barcode, late)).resolves.toMatchObject({
      dueDate: '2026-12-26',
    })
  })
})

describe(`WB4 ${units.WB4.title}`, () => {
  it('TC-WB4-01 J5 Jatuh tempo 10 Des → 17 Des', async ({ db }) => {
    const result = await extendMemberLoan(db, borrower, 'brw-001', now)
    expect(result.newDueDate).toBe('2026-12-17')
    const [loan] = await db
      .select()
      .from(borrowRecords)
      .where(eq(borrowRecords.id, 'brw-001'))
    expect(loan).toMatchObject({
      dueDate: result.newDueDate,
      extensionCount: 1,
    })
  })

  it('TC-WB4-02 J3/J4 Sudah diperpanjang atau ada denda → 400', async ({
    db,
  }) => {
    await extendMemberLoan(db, borrower, 'brw-001', now)
    await expect(
      extendMemberLoan(db, borrower, 'brw-001', now),
    ).rejects.toMatchObject({ status: 400, message: /BR-2/ })
    await db
      .update(borrowRecords)
      .set({ extensionCount: 0 })
      .where(eq(borrowRecords.id, 'brw-002'))
    await db.insert(fineRecords).values({
      id: 'fin-wb4',
      borrowRecordId: 'brw-hist-01',
      daysOverdue: 2,
      fineAmount: 2000,
      paymentStatus: 'UNPAID',
    })
    await expect(
      extendMemberLoan(db, borrower, 'brw-002', now),
    ).rejects.toMatchObject({ status: 400, message: /BR-4/ })
  })
})

describe(`WB5 ${units.WB5.title}`, () => {
  const slot = {
    memberIdentifier: 'MEM-0019',
    roomId: 'room-b',
    bookingDate: '2026-12-20',
    startTime: '10:00',
    endTime: '12:00',
    participantsCount: 6,
    purpose: 'Diskusi kelompok',
  }

  it('TC-WB5-01 J3 9 peserta, kapasitas 8 → 400', async ({ db }) => {
    await expect(
      createBookingByAdmin(db, admin, { ...slot, participantsCount: 9 }, now),
    ).rejects.toMatchObject({ status: 400, message: /BR-6/ })
  })

  it('TC-WB5-02 J2 19.00–20.00 di luar jam buka → 400', async ({ db }) => {
    await expect(
      createBookingByAdmin(
        db,
        admin,
        { ...slot, startTime: '19:00', endTime: '20:00' },
        now,
      ),
    ).rejects.toMatchObject({ status: 400, message: /08:00 - 18:00/ })
  })

  it('TC-WB5-03 J6 11.00–13.00 bentrok dengan 10.00–12.00 → 409', async ({
    db,
  }) => {
    await createBookingByAdmin(db, admin, slot, now)
    const overlap = { ...slot, startTime: '11:00', endTime: '13:00' }
    const conflict = { status: 409, message: /Bentrok jadwal/ }
    await expect(
      createBookingByAdmin(db, admin, overlap, now),
    ).rejects.toMatchObject(conflict)
    await expect(
      createMemberRoomBooking(db, member, overlap, undefined, now),
    ).rejects.toMatchObject(conflict)
    const adjacent = { ...slot, startTime: '12:00', endTime: '14:00' }
    await expect(
      createMemberRoomBooking(db, member, adjacent, undefined, now),
    ).resolves.toMatchObject({ id: expect.stringMatching(/^bkg-/) })
  })

  it('TC-WB5-04 J7 Selesai → tidak bisa diaktifkan lagi', async ({ db }) => {
    const { id } = await createBookingByAdmin(db, admin, slot, now)
    const booking = async () =>
      (await db.select().from(roomBookings).where(eq(roomBookings.id, id)))[0]
    expect(await booking()).toMatchObject({
      status: 'SCHEDULED',
      participantsCount: 6,
    })
    await updateBookingStatusByAdmin(db, admin, id, 'COMPLETED', now)
    await expect(
      updateBookingStatusByAdmin(db, admin, id, 'SCHEDULED', now),
    ).rejects.toMatchObject({ status: 400, message: /COMPLETED/ })
    expect((await booking()).status).toBe('COMPLETED')
  })
})

describe(`WB6 ${units.WB6.title}`, () => {
  const open = (db: AppDatabase) =>
    startOpnameSessionByAdmin(db, admin, 'Audit rak', undefined, now)

  it('TC-WB6-01 J3 Buku dipinjam → pemindaian ditolak', async ({ db }) => {
    const { id } = await open(db)
    await expect(
      scanOpnameCopyByAdmin(db, admin, id, 'FI-320-002-A', 'MATCHED', now),
    ).rejects.toMatchObject({ status: 400, message: /dipinjam/ })
  })

  it('TC-WB6-02 J4/J5 Hilang → ditemukan → tersedia lagi', async ({ db }) => {
    const { id } = await open(db)
    const code = 'FI-320-003-B'
    await scanOpnameCopyByAdmin(db, admin, id, code, 'MISSING', now)
    expect(await copyStatus(db, code)).toBe('LOST')
    await scanOpnameCopyByAdmin(db, admin, id, code, 'MATCHED', now)
    expect(await copyStatus(db, code)).toBe('AVAILABLE')
  })

  it('TC-WB6-03 J6 Tutup dua kali → 409, buku perawatan aman', async ({
    db,
  }) => {
    const { id } = await open(db)
    const result = await closeOpnameSessionByAdmin(db, admin, id, now)
    expect(result.closed).toBe(true)
    expect(await copyStatus(db, 'FI-330-006-A')).toBe('MAINTENANCE')
    await expect(
      closeOpnameSessionByAdmin(db, admin, id, now),
    ).rejects.toMatchObject({ status: 409, message: /sudah ditutup/ })
  })
})

describe(`WB7 ${units.WB7.title}`, () => {
  it('TC-WB7-01 J1/J2 Formula diberi apostrof, angka tetap utuh', () => {
    expect(escapeCsvCell('=HYPERLINK("https://evil.example","x")')).toBe(
      `"'=HYPERLINK(""https://evil.example"",""x"")"`,
    )
    expect(escapeCsvCell('  -1')).toBe(`"'  -1"`)
    expect(escapeCsvCell(-1)).toBe('"-1"')
    expect(escapeCsvCell('Buku "A"')).toBe('"Buku ""A"""')
  })

  it('TC-WB7-02 J1 Ekspor kunjungan → 3 formula dinetralkan', async ({
    db,
  }) => {
    await recordAdminDeskCheckin(
      db,
      { codeOrName: '=CMD()', institution: '@evil', purpose: '+SUM(1,2)' },
      now,
    )
    const { csv } = await buildCsvExport(db, 'kunjungan')
    expect(csv).toContain(`"'=CMD()"`)
    expect(csv).toContain(`"'@evil"`)
    expect(csv).toContain(`"'+SUM(1,2)"`)
  })

  it('TC-WB7-03 J3 23.59 dan 00.00 WIB → 1 kunjungan hari ini', async ({
    db,
  }) => {
    await db.delete(visitorLogs)
    const guest = {
      codeOrName: 'Tamu',
      institution: 'Umum',
      purpose: 'Membaca',
    }
    await recordAdminDeskCheckin(
      db,
      guest,
      Date.parse('2026-12-07T23:59:00+07:00'),
    )
    await recordAdminDeskCheckin(
      db,
      guest,
      Date.parse('2026-12-08T00:00:00+07:00'),
    )
    const dashboard = await getAdminDashboard(db, 1, now)
    expect(dashboard.kpis.visitsInRange).toBe(1)
    expect(dashboard.dailyChart.slice(-2).map((day) => day.count)).toEqual([
      1, 1,
    ])
  })
})
