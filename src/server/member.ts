import { and, desc, eq, inArray, ne, or } from 'drizzle-orm'
import { z } from 'zod'
import type {
  AppDatabase,
  BookingStatus,
  BorrowStatus,
  FineStatus,
  RequestStatus,
} from '#/db/index'
import {
  auditLogs,
  bookCopies,
  bookRequests,
  borrowRecords,
  collections,
  discussionRooms,
  fineRecords,
  reviews,
  roomBookings,
  runBatch,
  users,
} from '#/db/index'
import { hashPassword, verifyPassword  } from './auth'
import type {PublicUser} from './auth';
import {
  addDaysToIsoDate,
  diffDaysIso,
  getJakartaDateString,
} from '#/lib/date'

export { addDaysToIsoDate, diffDaysIso, getJakartaDateString }

export const DAILY_FINE_IDR = 1000 // BR-3: Rp 1.000/hari/eksemplar
export const DEFAULT_LOAN_DAYS = 7 // BR-2: 7 hari kalender
export const EXTENSION_DAYS = 7 // BR-2: +7 hari, maks 1x
export const MAX_ROOM_PARTICIPANTS = 8 // BR-6: maks 8 peserta

export class MemberActionError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.name = 'MemberActionError'
    this.status = status
  }
}

export interface MemberLoanItem {
  id: string
  collectionId: string
  title: string
  author: string
  ddcCode: string
  rackLocation: string
  barcode: string
  borrowDate: string
  dueDate: string
  returnDate: string | null
  extensionCount: number
  status: BorrowStatus
  daysRemaining: number
  canExtend: boolean
  fineAmount: number
  fineStatus: FineStatus | null
  myReviewRating: number | null
}

export interface MemberBookRequestItem {
  id: string
  title: string
  author: string
  publisher: string
  publishYear: number
  isbnEstimate: string | null
  academicReason: string
  status: RequestStatus
  adminNote: string | null
  createdAt: number
}

export interface MemberRecommendationItem {
  id: string
  title: string
  author: string
  collectionType: string
  ddcCode: string
  primaryRack: string
  availabilityLabel: string
  availabilityTone: 'success' | 'warning' | 'info' | 'danger'
}

export interface MemberDashboardData {
  today: string
  activeLoans: MemberLoanItem[]
  historyLoans: MemberLoanItem[]
  unpaidFineTotal: number
  hasBlockingOverdueOrFine: boolean
  requests: MemberBookRequestItem[]
  recommendations: MemberRecommendationItem[]
}

export async function getMemberDashboard(
  db: AppDatabase,
  userId: string,
  nowMs = Date.now(),
): Promise<MemberDashboardData> {
  const today = getJakartaDateString(nowMs)

  const [borrowRows, requestRows, memberReviewRows, allCollections, allCopies] =
    await Promise.all([
      db
        .select({
          borrow: borrowRecords,
          copy: bookCopies,
          collection: collections,
          fine: fineRecords,
        })
        .from(borrowRecords)
        .innerJoin(bookCopies, eq(borrowRecords.bookCopyId, bookCopies.id))
        .innerJoin(collections, eq(bookCopies.collectionId, collections.id))
        .leftJoin(fineRecords, eq(fineRecords.borrowRecordId, borrowRecords.id))
        .where(eq(borrowRecords.memberId, userId))
        .orderBy(desc(borrowRecords.borrowDate), desc(borrowRecords.createdAt)),
      db
        .select()
        .from(bookRequests)
        .where(eq(bookRequests.memberId, userId))
        .orderBy(desc(bookRequests.createdAt)),
      db
        .select()
        .from(reviews)
        .where(eq(reviews.memberId, userId)),
      db.select().from(collections).orderBy(collections.title),
      db.select().from(bookCopies),
    ])

  const reviewByCollection = new Map<string, number>()
  for (const r of memberReviewRows) {
    reviewByCollection.set(r.collectionId, r.rating)
  }

  let unpaidFineTotal = 0
  let hasOverdueLoan = false

  const mappedLoans: MemberLoanItem[] = borrowRows.map((row) => {
    const isReturned = row.borrow.status === 'RETURNED'
    const daysRemaining = diffDaysIso(today, row.borrow.dueDate)
    const estimatedOverdueFine =
      !isReturned && daysRemaining < 0
        ? Math.abs(daysRemaining) * DAILY_FINE_IDR
        : 0

    const fineAmount = row.fine?.fineAmount ?? estimatedOverdueFine
    const fineStatus = row.fine?.paymentStatus ?? null

    if (row.fine) {
      if (row.fine.paymentStatus === 'UNPAID') {
        unpaidFineTotal += row.fine.fineAmount
      }
    } else if (!isReturned && daysRemaining < 0) {
      unpaidFineTotal += estimatedOverdueFine
    }

    if (!isReturned && daysRemaining < 0) {
      hasOverdueLoan = true
    }

    const effectiveStatus: BorrowStatus =
      !isReturned && daysRemaining < 0 ? 'OVERDUE' : row.borrow.status

    return {
      id: row.borrow.id,
      collectionId: row.collection.id,
      title: row.collection.title,
      author: row.collection.author,
      ddcCode: row.collection.ddcCode,
      rackLocation: row.copy.rackLocation,
      barcode: row.copy.barcode,
      borrowDate: row.borrow.borrowDate,
      dueDate: row.borrow.dueDate,
      returnDate: row.borrow.returnDate,
      extensionCount: row.borrow.extensionCount,
      status: effectiveStatus,
      daysRemaining,
      canExtend: false, // computed below once blocking flags are known
      fineAmount,
      fineStatus,
      myReviewRating: reviewByCollection.get(row.collection.id) ?? null,
    }
  })

  const hasBlockingOverdueOrFine = unpaidFineTotal > 0 || hasOverdueLoan

  const activeLoans = mappedLoans
    .filter((l) => l.status !== 'RETURNED')
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .map((l) => ({
      ...l,
      canExtend:
        l.status === 'ACTIVE' &&
        l.extensionCount === 0 &&
        l.daysRemaining >= 0 &&
        !hasBlockingOverdueOrFine,
    }))

  const historyLoans = mappedLoans.filter((l) => l.status === 'RETURNED')

  // Build DDC recommendations excluding currently borrowed titles
  const borrowedColIds = new Set(activeLoans.map((l) => l.collectionId))
  const ddcPrefixes = new Set(
    mappedLoans.map((l) => l.ddcCode.slice(0, 3)).filter(Boolean),
  )

  const copyMap = new Map<string, Array<typeof bookCopies.$inferSelect>>()
  for (const copy of allCopies) {
    const list = copyMap.get(copy.collectionId) ?? []
    list.push(copy)
    copyMap.set(copy.collectionId, list)
  }

  const recommendations: MemberRecommendationItem[] = allCollections
    .filter((c) => !borrowedColIds.has(c.id))
    .sort((a, b) => {
      const aMatch = ddcPrefixes.has(a.ddcCode.slice(0, 3)) ? 0 : 1
      const bMatch = ddcPrefixes.has(b.ddcCode.slice(0, 3)) ? 0 : 1
      return aMatch - bMatch
    })
    .slice(0, 4)
    .map((c) => {
      const copies = copyMap.get(c.id) ?? []
      const avail = copies.filter((cp) => cp.status === 'AVAILABLE').length
      const maint = copies.filter((cp) => cp.status === 'MAINTENANCE').length
      let availabilityLabel = 'Dipinjam'
      let availabilityTone: 'success' | 'warning' | 'info' | 'danger' =
        'warning'
      if (c.isReferenceOnly && avail > 0) {
        availabilityLabel = 'Baca di Tempat'
        availabilityTone = 'info'
      } else if (avail > 0) {
        availabilityLabel = 'Tersedia di Rak'
        availabilityTone = 'success'
      } else if (maint > 0) {
        availabilityLabel = 'Perbaikan'
        availabilityTone = 'danger'
      }

      return {
        id: c.id,
        title: c.title,
        author: c.author,
        collectionType:
          c.collectionType === 'BOOK'
            ? 'Buku'
            : c.collectionType === 'JOURNAL'
              ? 'Jurnal'
              : 'Majalah',
        ddcCode: c.ddcCode,
        primaryRack: copies[0]?.rackLocation ?? 'Rak Utama',
        availabilityLabel,
        availabilityTone,
      }
    })

  return {
    today,
    activeLoans,
    historyLoans,
    unpaidFineTotal,
    hasBlockingOverdueOrFine,
    requests: requestRows.map((r) => ({
      id: r.id,
      title: r.title,
      author: r.author,
      publisher: r.publisher,
      publishYear: r.publishYear,
      isbnEstimate: r.isbnEstimate,
      academicReason: r.academicReason,
      status: r.status,
      adminNote: r.adminNote,
      createdAt: r.createdAt.getTime(),
    })),
    recommendations,
  }
}

export async function extendMemberLoan(
  db: AppDatabase,
  userId: string,
  borrowId: string,
  nowMs = Date.now(),
): Promise<{ newDueDate: string }> {
  const today = getJakartaDateString(nowMs)

  const rows = await db
    .select()
    .from(borrowRecords)
    .where(
      and(eq(borrowRecords.id, borrowId), eq(borrowRecords.memberId, userId)),
    )
    .limit(1)

  const record = rows.at(0)
  if (!record) {
    throw new MemberActionError('Transaksi peminjaman tidak ditemukan.', 404)
  }
  if (record.status === 'RETURNED') {
    throw new MemberActionError('Buku sudah dikembalikan.', 400)
  }
  if (record.extensionCount >= 1) {
    throw new MemberActionError(
      'Batas perpanjangan mandiri maksimal 1 kali sudah terpakai (BR-2).',
      400,
    )
  }
  if (diffDaysIso(today, record.dueDate) < 0 || record.status === 'OVERDUE') {
    throw new MemberActionError(
      'Peminjaman sudah melewati jatuh tempo. Selesaikan pengembalian di meja layanan.',
      400,
    )
  }

  // BR-4: Ensure member has no UNPAID fines or other overdue loans
  const allMemberBorrows = await db
    .select({
      borrow: borrowRecords,
      fine: fineRecords,
    })
    .from(borrowRecords)
    .leftJoin(fineRecords, eq(fineRecords.borrowRecordId, borrowRecords.id))
    .where(eq(borrowRecords.memberId, userId))

  for (const item of allMemberBorrows) {
    if (item.fine?.paymentStatus === 'UNPAID') {
      throw new MemberActionError(
        'Anda memiliki denda belum lunas. Lunasi di meja layanan sebelum memperpanjang (BR-4).',
        400,
      )
    }
    if (
      item.borrow.status !== 'RETURNED' &&
      diffDaysIso(today, item.borrow.dueDate) < 0
    ) {
      throw new MemberActionError(
        'Anda memiliki buku terlambat. Kembalikan terlebih dahulu di meja layanan (BR-4).',
        400,
      )
    }
  }

  const newDueDate = addDaysToIsoDate(record.dueDate, EXTENSION_DAYS)

  await runBatch(db, [
    db
      .update(borrowRecords)
      .set({
        dueDate: newDueDate,
        extensionCount: record.extensionCount + 1,
      })
      .where(eq(borrowRecords.id, record.id)),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: userId,
      action: 'EXTEND_BORROW',
      entityType: 'BORROW_RECORD',
      entityId: record.id,
      oldValue: JSON.stringify({
        dueDate: record.dueDate,
        extensionCount: record.extensionCount,
      }),
      newValue: JSON.stringify({
        dueDate: newDueDate,
        extensionCount: record.extensionCount + 1,
      }),
      createdAt: new Date(nowMs),
    }),
  ])

  return { newDueDate }
}

export const createBookRequestSchema = z.object({
  title: z.string().trim().min(2, 'Judul buku wajib diisi').max(255),
  author: z.string().trim().min(2, 'Nama pengarang wajib diisi').max(255),
  publisher: z.string().trim().min(2, 'Nama penerbit wajib diisi').max(255),
  publishYear: z
    .number()
    .int()
    .min(1800, 'Tahun terbit minimal 1800')
    .max(2035, 'Tahun terbit tidak valid'),
  isbnEstimate: z.string().trim().max(20).optional(),
  academicReason: z
    .string()
    .trim()
    .min(10, 'Jelaskan alasan akademis minimal 10 karakter')
    .max(1000),
})

export async function createMemberBookRequest(
  db: AppDatabase,
  userId: string,
  input: z.infer<typeof createBookRequestSchema>,
  nowMs = Date.now(),
) {
  const parsed = createBookRequestSchema.parse(input)
  const id = `req-${crypto.randomUUID()}`

  await runBatch(db, [
    db.insert(bookRequests).values({
      id,
      memberId: userId,
      reviewedBy: null,
      title: parsed.title,
      author: parsed.author,
      publisher: parsed.publisher,
      publishYear: parsed.publishYear,
      isbnEstimate: parsed.isbnEstimate || null,
      academicReason: parsed.academicReason,
      status: 'SUBMITTED',
      adminNote: null,
      createdAt: new Date(nowMs),
    }),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: userId,
      action: 'CREATE_BOOK_REQUEST',
      entityType: 'BOOK_REQUEST',
      entityId: id,
      oldValue: null,
      newValue: JSON.stringify({ title: parsed.title, author: parsed.author }),
      createdAt: new Date(nowMs),
    }),
  ])

  return { id }
}

export const submitReviewSchema = z.object({
  collectionId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  reviewText: z
    .string()
    .trim()
    .min(5, 'Ulasan minimal 5 karakter')
    .max(1000),
})

export async function submitMemberReview(
  db: AppDatabase,
  userId: string,
  input: z.infer<typeof submitReviewSchema>,
  nowMs = Date.now(),
) {
  const parsed = submitReviewSchema.parse(input)

  // FR-26: Verify member has borrowed this collection
  const borrowed = await db
    .select({ id: borrowRecords.id })
    .from(borrowRecords)
    .innerJoin(bookCopies, eq(borrowRecords.bookCopyId, bookCopies.id))
    .where(
      and(
        eq(borrowRecords.memberId, userId),
        eq(bookCopies.collectionId, parsed.collectionId),
      ),
    )
    .limit(1)

  if (!borrowed.at(0)) {
    throw new MemberActionError(
      'Anda hanya dapat mengulas koleksi yang pernah atau sedang dipinjam (FR-26).',
      403,
    )
  }

  const existing = await db
    .select()
    .from(reviews)
    .where(
      and(
        eq(reviews.memberId, userId),
        eq(reviews.collectionId, parsed.collectionId),
      ),
    )
    .limit(1)

  const prev = existing.at(0)
  if (prev) {
    if (prev.status === 'MODERATED') {
      throw new MemberActionError(
        'Ulasan ini telah dimoderasi oleh Pustakawan dan tidak dapat diubah.',
        403,
      )
    }
    await db
      .update(reviews)
      .set({
        rating: parsed.rating,
        reviewText: parsed.reviewText,
        status: prev.status,
      })
      .where(eq(reviews.id, prev.id))
    return { id: prev.id }
  }

  const id = `rev-${crypto.randomUUID()}`
  await db.insert(reviews).values({
    id,
    collectionId: parsed.collectionId,
    memberId: userId,
    rating: parsed.rating,
    reviewText: parsed.reviewText,
    status: 'PUBLISHED',
    createdAt: new Date(nowMs),
  })
  return { id }
}

export interface RoomInfo {
  id: string
  roomCode: string
  roomName: string
  maxCapacity: number
}

export interface RoomBookingItem {
  id: string
  roomId: string
  roomName: string
  roomCode: string
  userId: string
  userName: string
  userNikNpm: string
  bookingDate: string
  startTime: string
  endTime: string
  participantsCount: number
  purpose: string
  status: BookingStatus
  isOwn: boolean
}

export interface RoomScheduleResponse {
  date: string
  today: string
  rooms: RoomInfo[]
  dayBookings: RoomBookingItem[]
  myBookings: RoomBookingItem[]
}

export async function getMemberRoomSchedule(
  db: AppDatabase,
  userId: string,
  dateInput?: string,
  nowMs = Date.now(),
): Promise<RoomScheduleResponse> {
  const today = getJakartaDateString(nowMs)
  const date = dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput) ? dateInput : today

  const [rooms, dayRows, myRows] = await Promise.all([
    db
      .select()
      .from(discussionRooms)
      .where(eq(discussionRooms.isActive, true))
      .orderBy(discussionRooms.roomCode),
    db
      .select({
        booking: roomBookings,
        room: discussionRooms,
        user: users,
      })
      .from(roomBookings)
      .innerJoin(discussionRooms, eq(roomBookings.roomId, discussionRooms.id))
      .innerJoin(users, eq(roomBookings.userId, users.id))
      .where(
        and(
          eq(roomBookings.bookingDate, date),
          ne(roomBookings.status, 'CANCELLED'),
        ),
      )
      .orderBy(roomBookings.startTime),
    db
      .select({
        booking: roomBookings,
        room: discussionRooms,
        user: users,
      })
      .from(roomBookings)
      .innerJoin(discussionRooms, eq(roomBookings.roomId, discussionRooms.id))
      .innerJoin(users, eq(roomBookings.userId, users.id))
      .where(eq(roomBookings.userId, userId))
      .orderBy(desc(roomBookings.bookingDate), roomBookings.startTime),
  ])

  const mapRow = (row: (typeof dayRows)[number]): RoomBookingItem => ({
    id: row.booking.id,
    roomId: row.room.id,
    roomName: row.room.roomName,
    roomCode: row.room.roomCode,
    userId: row.user.id,
    userName: row.user.fullName,
    userNikNpm: row.user.nikNpm,
    bookingDate: row.booking.bookingDate,
    startTime: row.booking.startTime,
    endTime: row.booking.endTime,
    participantsCount: row.booking.participantsCount,
    purpose: row.booking.purpose,
    status: row.booking.status,
    isOwn: row.user.id === userId,
  })

  return {
    date,
    today,
    rooms: rooms.map((r) => ({
      id: r.id,
      roomCode: r.roomCode,
      roomName: r.roomName,
      maxCapacity: r.maxCapacity,
    })),
    dayBookings: dayRows.map(mapRow),
    myBookings: myRows.map(mapRow),
  }
}

export const createRoomBookingSchema = z.object({
  roomId: z.string().min(1, 'Pilih ruang diskusi'),
  bookingDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid (YYYY-MM-DD)'),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Format jam mulai tidak valid (HH:MM)'),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Format jam selesai tidak valid (HH:MM)'),
  participantsCount: z
    .number()
    .int()
    .min(1, 'Minimal 1 peserta')
    .max(
      MAX_ROOM_PARTICIPANTS,
      'Kapasitas maksimal ruang diskusi adalah 8 peserta (BR-6)',
    ),
  purpose: z
    .string()
    .trim()
    .min(3, 'Keperluan diskusi wajib diisi')
    .max(200),
})

export function hasTimeOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && aEnd > bStart
}

export async function createMemberRoomBooking(
  db: AppDatabase,
  userId: string,
  input: z.infer<typeof createRoomBookingSchema>,
  excludeBookingId?: string,
  nowMs = Date.now(),
) {
  const parsed = createRoomBookingSchema.parse(input)

  if (parsed.startTime >= parsed.endTime) {
    throw new MemberActionError(
      'Jam selesai harus lebih akhir daripada jam mulai.',
      400,
    )
  }
  if (parsed.startTime < '08:00' || parsed.endTime > '18:00') {
    throw new MemberActionError(
      'Jam operasional ruang diskusi adalah 08:00 hingga 18:00 WIB.',
      400,
    )
  }
  if (parsed.bookingDate < getJakartaDateString(nowMs)) {
    throw new MemberActionError(
      'Tidak dapat membuat reservasi pada tanggal yang telah berlalu.',
      400,
    )
  }

  const roomRows = await db
    .select()
    .from(discussionRooms)
    .where(
      and(
        eq(discussionRooms.id, parsed.roomId),
        eq(discussionRooms.isActive, true),
      ),
    )
    .limit(1)

  const room = roomRows.at(0)
  if (!room) {
    throw new MemberActionError('Ruang diskusi tidak ditemukan atau nonaktif.', 404)
  }
  if (parsed.participantsCount > room.maxCapacity) {
    throw new MemberActionError(
      `Jumlah peserta melebihi kapasitas ruang (${room.maxCapacity} orang) (BR-6).`,
      400,
    )
  }

  // BR-6: Anti-overlap validation against SCHEDULED/ACTIVE bookings
  const existing = await db
    .select()
    .from(roomBookings)
    .where(
      and(
        eq(roomBookings.roomId, parsed.roomId),
        eq(roomBookings.bookingDate, parsed.bookingDate),
        inArray(roomBookings.status, ['SCHEDULED', 'ACTIVE']),
      ),
    )

  const conflict = existing.find(
    (b) =>
      b.id !== excludeBookingId &&
      hasTimeOverlap(parsed.startTime, parsed.endTime, b.startTime, b.endTime),
  )

  if (conflict) {
    throw new MemberActionError(
      `Bentrok jadwal pada ${room.roomName} pukul ${conflict.startTime} - ${conflict.endTime} WIB (BR-6).`,
      409,
    )
  }

  if (excludeBookingId) {
    const targetRows = await db
      .select()
      .from(roomBookings)
      .where(
        and(
          eq(roomBookings.id, excludeBookingId),
          eq(roomBookings.userId, userId),
        ),
      )
      .limit(1)

    const existingTarget = targetRows.at(0)
    if (!existingTarget) {
      throw new MemberActionError('Reservasi tidak ditemukan.', 404)
    }
    if (
      existingTarget.status === 'CANCELLED' ||
      existingTarget.status === 'COMPLETED'
    ) {
      throw new MemberActionError(
        'Reservasi yang sudah selesai atau dibatalkan tidak dapat diubah.',
        400,
      )
    }

    await runBatch(db, [
      db
        .update(roomBookings)
        .set({
          roomId: parsed.roomId,
          bookingDate: parsed.bookingDate,
          startTime: parsed.startTime,
          endTime: parsed.endTime,
          participantsCount: parsed.participantsCount,
          purpose: parsed.purpose,
        })
        .where(
          and(
            eq(roomBookings.id, excludeBookingId),
            eq(roomBookings.userId, userId),
          ),
        ),
      db.insert(auditLogs).values({
        id: `aud-${crypto.randomUUID()}`,
        actorId: userId,
        action: 'UPDATE_ROOM_BOOKING',
        entityType: 'ROOM_BOOKING',
        entityId: excludeBookingId,
        oldValue: JSON.stringify({
          roomId: existingTarget.roomId,
          bookingDate: existingTarget.bookingDate,
          startTime: existingTarget.startTime,
          endTime: existingTarget.endTime,
          participantsCount: existingTarget.participantsCount,
          purpose: existingTarget.purpose,
        }),
        newValue: JSON.stringify(parsed),
        createdAt: new Date(nowMs),
      }),
    ])
    return { id: excludeBookingId }
  }

  const id = `bkg-${crypto.randomUUID()}`
  await runBatch(db, [
    db.insert(roomBookings).values({
      id,
      roomId: parsed.roomId,
      userId,
      bookingDate: parsed.bookingDate,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      participantsCount: parsed.participantsCount,
      purpose: parsed.purpose,
      status: 'SCHEDULED',
    }),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: userId,
      action: 'CREATE_ROOM_BOOKING',
      entityType: 'ROOM_BOOKING',
      entityId: id,
      oldValue: null,
      newValue: JSON.stringify(parsed),
      createdAt: new Date(nowMs),
    }),
  ])

  return { id }
}

export async function cancelMemberRoomBooking(
  db: AppDatabase,
  userId: string,
  bookingId: string,
  nowMs = Date.now(),
) {
  const rows = await db
    .select()
    .from(roomBookings)
    .where(
      and(eq(roomBookings.id, bookingId), eq(roomBookings.userId, userId)),
    )
    .limit(1)

  const booking = rows.at(0)
  if (!booking) {
    throw new MemberActionError('Reservasi tidak ditemukan.', 404)
  }
  if (booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
    throw new MemberActionError('Reservasi sudah tidak dapat dibatalkan.', 400)
  }

  await runBatch(db, [
    db
      .update(roomBookings)
      .set({ status: 'CANCELLED' })
      .where(eq(roomBookings.id, bookingId)),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: userId,
      action: 'CANCEL_ROOM_BOOKING',
      entityType: 'ROOM_BOOKING',
      entityId: bookingId,
      oldValue: JSON.stringify({ status: booking.status }),
      newValue: JSON.stringify({ status: 'CANCELLED' }),
      createdAt: new Date(nowMs),
    }),
  ])
  return { ok: true }
}

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(150),
  phoneNumber: z.string().trim().min(8, 'Nomor telepon minimal 8 digit').max(30),
  institution: z.string().trim().min(2, 'Instansi wajib diisi').max(150),
})

export async function updateMemberProfile(
  db: AppDatabase,
  userId: string,
  input: z.infer<typeof updateProfileSchema>,
): Promise<PublicUser> {
  const parsed = updateProfileSchema.parse(input)
  await db
    .update(users)
    .set({
      fullName: parsed.fullName,
      phoneNumber: parsed.phoneNumber,
      institution: parsed.institution,
    })
    .where(eq(users.id, userId))

  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  const u = rows.at(0)
  if (!u) throw new MemberActionError('Pengguna tidak ditemukan.', 404)

  return {
    id: u.id,
    nikNpm: u.nikNpm,
    fullName: u.fullName,
    email: u.email,
    phoneNumber: u.phoneNumber,
    institution: u.institution,
    role: u.role,
    status: u.status,
    employeeCode: u.employeeCode,
    maxLoanQuota: u.maxLoanQuota,
    avatarUrl: u.avatarUrl,
  }
}

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Kata sandi saat ini wajib diisi'),
  newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(100),
})

export async function changeMemberPassword(
  db: AppDatabase,
  userId: string,
  input: z.infer<typeof changePasswordSchema>,
) {
  const parsed = changePasswordSchema.parse(input)
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  const user = rows.at(0)
  if (!user) throw new MemberActionError('Pengguna tidak ditemukan.', 404)

  if (!verifyPassword(parsed.currentPassword, user.passwordHash)) {
    throw new MemberActionError('Kata sandi saat ini tidak sesuai.', 400)
  }

  await db
    .update(users)
    .set({ passwordHash: hashPassword(parsed.newPassword) })
    .where(or(eq(users.id, userId)))

  return { ok: true }
}
