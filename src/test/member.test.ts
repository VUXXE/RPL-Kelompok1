import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { borrowRecords, fineRecords, reviews, users } from '#/db/index'
import type {AppDatabase} from '#/db/index';
import {
  MemberActionError,
  cancelMemberRoomBooking,
  changeMemberPassword,
  createMemberBookRequest,
  createMemberRoomBooking,
  extendMemberLoan,
  getJakartaDateString,
  getMemberDashboard,
  getMemberRoomSchedule,
  submitMemberReview,
  updateMemberProfile,
} from '#/server/member'
import { verifyPassword } from '#/server/auth'
import { createTestDb } from './db-helper'

describe('Member Portal Business Rules (FR-12..FR-26, FR-36..FR-37, BR-2, BR-4, BR-6)', () => {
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

  it('loads member dashboard with active loans, history, requests, and DDC recommendations', async () => {
    const nowMs = Date.UTC(2026, 11, 8, 5, 0, 0) // 2026-12-08 12:00 WIB
    const dash = await getMemberDashboard(db, 'usr-mem-0019', nowMs)
    expect(dash.activeLoans).toHaveLength(2)
    expect(dash.historyLoans).toHaveLength(2)
    expect(dash.unpaidFineTotal).toBe(0)
    expect(dash.recommendations.length).toBeGreaterThanOrEqual(3)

    const extendable = dash.activeLoans.find((l) => l.id === 'brw-001')
    expect(extendable?.canExtend).toBe(true)
    const alreadyExtended = dash.activeLoans.find((l) => l.id === 'brw-002')
    expect(alreadyExtended?.canExtend).toBe(false)
  })

  it('extends loan +7 days once (BR-2) and blocks second extension or unpaid fine (BR-4)', async () => {
    const nowMs = Date.UTC(2026, 11, 8, 5, 0, 0)
    const ext = await extendMemberLoan(db, 'usr-mem-0019', 'brw-001', nowMs)
    expect(ext.newDueDate).toBe('2026-12-17')

    // Second extension rejected (BR-2)
    await expect(
      extendMemberLoan(db, 'usr-mem-0019', 'brw-001', nowMs),
    ).rejects.toThrowError(MemberActionError)

    // Unpaid fine blocks extension on another loan (BR-4)
    await db
      .update(borrowRecords)
      .set({ extensionCount: 0 })
      .where(eq(borrowRecords.id, 'brw-002'))
    await db.insert(fineRecords).values({
      id: 'fin-test-1',
      borrowRecordId: 'brw-hist-01',
      verifiedBy: null,
      daysOverdue: 2,
      fineAmount: 2000,
      paymentStatus: 'UNPAID',
      paidAt: null,
    })

    await expect(
      extendMemberLoan(db, 'usr-mem-0019', 'brw-002', nowMs),
    ).rejects.toThrowError(/denda belum lunas/i)
  })

  it('creates book request and allows review only on borrowed collections (FR-22, FR-26)', async () => {
    const req = await createMemberBookRequest(db, 'usr-mem-0019', {
      title: 'Capitalism and Freedom',
      author: 'Milton Friedman',
      publisher: 'University of Chicago Press',
      publishYear: 2002,
      academicReason: 'Dibutuhkan untuk mata kuliah ekonomi politik.',
    })
    expect(req.id).toMatch(/^req-/)

    // Never borrowed col-008 -> rejected
    await expect(
      submitMemberReview(db, 'usr-mem-0019', {
        collectionId: 'col-008',
        rating: 5,
        reviewText: 'Belum pernah dipinjam.',
      }),
    ).rejects.toThrowError(MemberActionError)

    // Borrowed col-007 in history -> allowed
    const rev = await submitMemberReview(db, 'usr-mem-0019', {
      collectionId: 'col-007',
      rating: 5,
      reviewText: 'Karya klasik yang sangat relevan untuk kajian institusi.',
    })
    expect(rev.id).toMatch(/^rev-/)
  })

  it('enforces discussion room max 8 participants and anti-overlap rules (BR-6)', async () => {
    const nowMs = Date.now()
    const today = getJakartaDateString(nowMs)

    // Overlapping with seeded bkg-001 (room-a 10:00 - 12:00) -> rejected 409
    await expect(
      createMemberRoomBooking(
        db,
        'usr-mem-1001',
        {
          roomId: 'room-a',
          bookingDate: today,
          startTime: '11:00',
          endTime: '13:00',
          participantsCount: 4,
          purpose: 'Rapat kelompok',
        },
        undefined,
        nowMs,
      ),
    ).rejects.toThrowError(/Bentrok jadwal/)

    // Exceeds max 8 -> rejected by Zod
    await expect(
      createMemberRoomBooking(
        db,
        'usr-mem-1001',
        {
          roomId: 'room-a',
          bookingDate: today,
          startTime: '12:00',
          endTime: '14:00',
          participantsCount: 9,
          purpose: 'Terlalu banyak peserta',
        },
        undefined,
        nowMs,
      ),
    ).rejects.toThrow()

    // Non-overlapping slot 12:00 - 14:00 -> succeeds
    const created = await createMemberRoomBooking(
      db,
      'usr-mem-1001',
      {
        roomId: 'room-a',
        bookingDate: today,
        startTime: '12:00',
        endTime: '14:00',
        participantsCount: 6,
        purpose: 'Diskusi kebijakan publik',
      },
      undefined,
      nowMs,
    )
    expect(created.id).toMatch(/^bkg-/)

    const sched = await getMemberRoomSchedule(db, 'usr-mem-1001', today, nowMs)
    expect(sched.dayBookings.some((b) => b.id === created.id)).toBe(true)

    await cancelMemberRoomBooking(db, 'usr-mem-1001', created.id, nowMs)
    const afterCancel = await getMemberRoomSchedule(
      db,
      'usr-mem-1001',
      today,
      nowMs,
    )
    expect(afterCancel.dayBookings.some((b) => b.id === created.id)).toBe(false)
  })

  it('updates member profile and changes password securely (FR-12)', async () => {
    const updated = await updateMemberProfile(db, 'usr-mem-0019', {
      fullName: 'Ernst Wijaya M.Si.',
      phoneNumber: '081299998888',
      institution: 'Universitas Indonesia',
    })
    expect(updated.fullName).toBe('Ernst Wijaya M.Si.')

    await expect(
      changeMemberPassword(db, 'usr-mem-0019', {
        currentPassword: 'wrong',
        newPassword: 'NewPassword123',
      }),
    ).rejects.toThrowError(/tidak sesuai/)

    await changeMemberPassword(db, 'usr-mem-0019', {
      currentPassword: 'freedom123',
      newPassword: 'NewPassword123',
    })
    const userRow = await db
      .select()
      .from(users)
      .where(eq(users.id, 'usr-mem-0019'))
      .limit(1)
    expect(verifyPassword('NewPassword123', userRow[0].passwordHash)).toBe(true)
  })

  it('sorts activeLoans by earliest dueDate, avoids fine double-counting, guards booking edits, and preserves MODERATED reviews', async () => {
    const nowMs = Date.UTC(2026, 11, 20, 5, 0, 0) // 2026-12-20 -> both active loans overdue

    // Insert an UNPAID fine row on brw-001 (5 days * 1000 = 5000) so S4 is exercised
    await db.insert(fineRecords).values({
      id: 'fin-s4',
      borrowRecordId: 'brw-001',
      verifiedBy: null,
      daysOverdue: 10,
      fineAmount: 10000,
      paymentStatus: 'UNPAID',
      paidAt: null,
    })

    const dash = await getMemberDashboard(db, 'usr-mem-0019', nowMs)
    // S2: brw-001 (due 2026-12-10, daysRemaining -10) sorts before brw-002 (due 2026-12-15, daysRemaining -5)
    expect(dash.activeLoans[0]?.id).toBe('brw-001')
    // S4: 10000 (from brw-001 fine_records, NOT doubled) + 5000 (estimated for brw-002 with no fine row) = 15000
    expect(dash.unpaidFineTotal).toBe(15000)

    // S3: editing missing/other-user or cancelled booking fails
    await expect(
      createMemberRoomBooking(
        db,
        'usr-mem-0019',
        {
          roomId: 'room-a',
          bookingDate: '2026-12-21',
          startTime: '08:00',
          endTime: '10:00',
          participantsCount: 2,
          purpose: 'Tes edit ilegal',
        },
        'bkg-002', // belongs to usr-mem-1001
        nowMs,
      ),
    ).rejects.toThrowError(/tidak ditemukan/i)

    // S7: editing a MODERATED review is rejected
    await db
      .update(reviews)
      .set({ status: 'MODERATED' })
      .where(eq(reviews.id, 'rev-001'))
    await expect(
      submitMemberReview(db, 'usr-mem-0019', {
        collectionId: 'col-001',
        rating: 5,
        reviewText: 'Mencoba un-moderate ulasan.',
      }),
    ).rejects.toThrowError(/dimoderasi/i)
  })
})
