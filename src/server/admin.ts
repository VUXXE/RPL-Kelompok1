import { and, desc, eq, inArray, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import type {
  AppDatabase,
  BookingStatus,
  CopyStatus,
  RequestStatus,
  ReviewStatus,
  UserStatus,
} from '#/db/index'
import {
  BOOKING_STATUSES,
  COPY_STATUSES,
  ITEM_STATUSES,
  REQUEST_STATUSES,
  REVIEW_STATUSES,
  USER_STATUSES,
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
  stockOpnameItems,
  stockOpnameSessions,
  users,
  visitorLogs,
} from '#/db/index'
import { escapeCsvCell } from '#/lib/csv'
import { addDaysToIsoDate, diffDaysIso, getJakartaDateString } from '#/lib/date'
import type { PublicUser } from './auth'
import { hashPassword } from './auth'
import {
  DAILY_FINE_IDR,
  DEFAULT_LOAN_DAYS,
  MAX_ROOM_PARTICIPANTS,
  createRoomBookingSchema,
  hasTimeOverlap,
} from './member'

export class AdminActionError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.name = 'AdminActionError'
    this.status = status
  }
}

export function assertLibrarianSessionUser(
  user: PublicUser | null | undefined,
): PublicUser {
  if (!user) {
    throw new AdminActionError(
      'Sesi berakhir. Silakan masuk sebagai Pustakawan.',
      401,
    )
  }
  if (user.role !== 'LIBRARIAN') {
    throw new AdminActionError(
      'Akses ditolak. Menu ini khusus Pustakawan / Administrator (FR-5).',
      403,
    )
  }
  return user
}

export const dashboardRangeSchema = z.object({
  rangeDays: z.union([z.literal(1), z.literal(7), z.literal(30)]).default(7),
})

export const setMemberStatusSchema = z.object({
  memberIds: z
    .array(z.string().trim().min(1, 'ID anggota tidak valid'))
    .min(1, 'Pilih minimal 1 anggota.')
    .max(200),
  status: z.enum(USER_STATUSES),
})

export const updateCopyStatusSchema = z.object({
  copyId: z.string().trim().min(1, 'ID eksemplar wajib diisi'),
  status: z.enum(COPY_STATUSES),
})

export const processBorrowSchema = z.object({
  memberIdentifier: z
    .string()
    .trim()
    .min(2, 'Masukkan ID/NIK Anggota yang valid.'),
  barcode: z.string().trim().min(2, 'Masukkan Barcode Eksemplar Buku.'),
})

export const processReturnSchema = z.object({
  barcodeOrBorrowId: z
    .string()
    .trim()
    .min(2, 'Masukkan barcode buku atau ID transaksi.'),
  payImmediately: z.boolean().default(false),
})

export const verifyFinePaidSchema = z.object({
  fineId: z.string().trim().min(2, 'ID denda tidak valid.'),
})

export const curateRequestSchema = z
  .object({
    requestId: z.string().trim().min(2, 'ID usulan tidak valid.'),
    status: z.enum(REQUEST_STATUSES),
    adminNote: z.string().trim().max(1000).default(''),
  })
  .refine(
    (data) => data.status !== 'REJECTED' || data.adminNote.trim().length > 0,
    {
      message: 'Catatan penolakan wajib diisi saat menolak usulan buku.',
      path: ['adminNote'],
    },
  )

export const moderateReviewSchema = z.object({
  reviewId: z.string().trim().min(2, 'ID ulasan tidak valid.'),
  status: z.enum(REVIEW_STATUSES),
})

export const deskCheckinSchema = z.object({
  codeOrName: z
    .string()
    .trim()
    .min(2, 'Masukkan kode anggota atau nama pengunjung.')
    .max(150),
  institution: z.string().trim().max(150).default(''),
  purpose: z
    .string()
    .trim()
    .min(2, 'Keperluan kunjungan wajib diisi.')
    .max(255),
})

export const updateBookingStatusSchema = z.object({
  bookingId: z.string().trim().min(2, 'ID reservasi tidak valid.'),
  status: z.enum(BOOKING_STATUSES),
})

export const createAdminBookingSchema = createRoomBookingSchema.extend({
  memberIdentifier: z
    .string()
    .trim()
    .min(2, 'NIK/NPM/Email anggota pemesan wajib diisi.'),
})

export const startOpnameSessionSchema = z.object({
  sessionName: z.string().trim().min(3, 'Nama sesi audit minimal 3 karakter').max(150),
  notes: z.string().trim().max(500).optional(),
})

export const scanOpnameCopySchema = z.object({
  sessionId: z.string().trim().min(2, 'ID sesi audit tidak valid.'),
  barcode: z.string().trim().min(2, 'Barcode eksemplar wajib diisi.'),
  verificationStatus: z.enum(ITEM_STATUSES).default('MATCHED'),
})

export const closeOpnameSessionSchema = z.object({
  sessionId: z.string().trim().min(2, 'ID sesi audit tidak valid.'),
})

export const exportCsvDatasetSchema = z.object({
  dataset: z.enum(['sirkulasi', 'kunjungan', 'denda', 'stock-opname']),
})

export async function getAdminDashboard(
  db: AppDatabase,
  rangeDays: 1 | 7 | 30 = 7,
  nowMs = Date.now(),
) {
  const today = getJakartaDateString(nowMs)
  const rangeStartDate = addDaysToIsoDate(today, -(rangeDays - 1))

  const [
    allCollections,
    allCopies,
    allUsers,
    allBorrows,
    allFines,
    allVisitors,
    rooms,
    todayBookings,
  ] = await Promise.all([
    db.select().from(collections),
    db.select().from(bookCopies),
    db.select().from(users),
    db.select().from(borrowRecords),
    db.select().from(fineRecords),
    db.select().from(visitorLogs).orderBy(desc(visitorLogs.visitTimestamp)),
    db.select().from(discussionRooms).where(eq(discussionRooms.isActive, true)),
    db
      .select({
        booking: roomBookings,
        room: discussionRooms,
        user: users,
      })
      .from(roomBookings)
      .innerJoin(discussionRooms, eq(roomBookings.roomId, discussionRooms.id))
      .innerJoin(users, eq(roomBookings.userId, users.id))
      .where(eq(roomBookings.bookingDate, today))
      .orderBy(roomBookings.startTime),
  ])

  const members = allUsers.filter((u) => u.role === 'MEMBER')
  const activeMembers = members.filter((u) => u.status === 'ACTIVE').length
  const availableCopies = allCopies.filter((c) => c.status === 'AVAILABLE').length
  const maintenanceCopies = allCopies.filter(
    (c) => c.status === 'MAINTENANCE' || c.status === 'LOST',
  ).length

  const activeLoans = allBorrows.filter((b) => b.status !== 'RETURNED')
  const overdueLoans = activeLoans.filter(
    (b) => diffDaysIso(today, b.dueDate) < 0,
  )
  const unpaidFines = allFines.filter((f) => f.paymentStatus === 'UNPAID')
  const unpaidFinesTotal = unpaidFines.reduce((acc, f) => acc + f.fineAmount, 0)

  const visitsInRange = allVisitors.filter((v) => {
    const d = getJakartaDateString(v.visitTimestamp.getTime())
    return d >= rangeStartDate && d <= today
  }).length

  // Build 7-day visit bar series
  const dailyChart: Array<{ date: string; label: string; count: number }> = []
  for (let offset = 6; offset >= 0; offset--) {
    const dateIso = addDaysToIsoDate(today, -offset)
    const count = allVisitors.filter(
      (v) => getJakartaDateString(v.visitTimestamp.getTime()) === dateIso,
    ).length
    const [, mm, dd] = dateIso.split('-')
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ]
    const label = `${dd} ${months[Number(mm) - 1] ?? mm}`
    dailyChart.push({ date: dateIso, label, count })
  }

  const userById = new Map(allUsers.map((u) => [u.id, u]))

  return {
    today,
    rangeDays,
    kpis: {
      totalCollections: allCollections.length,
      availableCollections: availableCopies,
      totalMembers: members.length,
      activeMembers,
      visitsInRange,
      activeRoomsCount: rooms.length,
      maintenanceCopies,
      unpaidFinesCount: unpaidFines.length,
      unpaidFinesTotal,
      activeLoansCount: activeLoans.length,
      overdueLoansCount: overdueLoans.length,
    },
    dailyChart,
    recentVisitors: allVisitors.slice(0, 6).map((v) => {
      const matchedUser = v.userId ? userById.get(v.userId) : undefined
      return {
        id: v.id,
        memberCode: matchedUser?.nikNpm ?? 'TAMU',
        guestName: v.guestName,
        institution: v.guestInstitution,
        purpose: v.purpose,
        isRegisteredMember: v.isRegisteredMember,
        visitTimestamp: v.visitTimestamp.getTime(),
      }
    }),
    todayBookings: todayBookings
      .filter((r) => r.booking.status !== 'CANCELLED')
      .map((r) => ({
        id: r.booking.id,
        roomName: r.room.roomName,
        userName: r.user.fullName,
        userNikNpm: r.user.nikNpm,
        startTime: r.booking.startTime,
        endTime: r.booking.endTime,
        participantsCount: r.booking.participantsCount,
        status: r.booking.status,
      })),
  }
}

export async function listAdminMembers(db: AppDatabase, nowMs = Date.now()) {
  const today = getJakartaDateString(nowMs)
  const [allUsers, allBorrows, allFines] = await Promise.all([
    db
      .select()
      .from(users)
      .where(eq(users.role, 'MEMBER'))
      .orderBy(desc(users.createdAt)),
    db.select().from(borrowRecords),
    db.select().from(fineRecords),
  ])

  const fineByBorrow = new Map(allFines.map((f) => [f.borrowRecordId, f]))

  return allUsers.map((m) => {
    const memberBorrows = allBorrows.filter((b) => b.memberId === m.id)
    const activeCount = memberBorrows.filter(
      (b) => b.status !== 'RETURNED',
    ).length
    const unpaidFine = memberBorrows.reduce((sum, b) => {
      const f = fineByBorrow.get(b.id)
      if (f && f.paymentStatus === 'UNPAID') return sum + f.fineAmount
      if (!f && b.status !== 'RETURNED' && diffDaysIso(today, b.dueDate) < 0) {
        return sum + Math.abs(diffDaysIso(today, b.dueDate)) * DAILY_FINE_IDR
      }
      return sum
    }, 0)

    return {
      id: m.id,
      nikNpm: m.nikNpm,
      fullName: m.fullName,
      email: m.email,
      phoneNumber: m.phoneNumber,
      institution: m.institution,
      status: m.status,
      maxLoanQuota: m.maxLoanQuota,
      activeLoansCount: activeCount,
      unpaidFineTotal: unpaidFine,
      createdAt: m.createdAt.getTime(),
    }
  })
}

export const createAdminMemberSchema = z.object({
  nikNpm: z.string().trim().min(4, 'NIK / NPM minimal 4 karakter').max(50),
  fullName: z.string().trim().min(2, 'Nama lengkap wajib diisi').max(150),
  email: z.string().trim().toLowerCase().email('Email tidak valid').max(150),
  phoneNumber: z.string().trim().min(8, 'Nomor kontak minimal 8 digit').max(30),
  institution: z.string().trim().min(2, 'Instansi wajib diisi').max(150),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(100),
})

export async function createMemberByAdmin(
  db: AppDatabase,
  actorId: string,
  input: z.infer<typeof createAdminMemberSchema>,
  nowMs = Date.now(),
) {
  const parsed = createAdminMemberSchema.parse(input)
  const dup = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.email, parsed.email), eq(users.nikNpm, parsed.nikNpm)))
    .limit(1)

  if (dup.at(0)) {
    throw new AdminActionError(
      'Email atau NIK / NPM sudah terdaftar pada sistem.',
      409,
    )
  }

  const id = `usr-${crypto.randomUUID()}`
  await runBatch(db, [
    db.insert(users).values({
      id,
      nikNpm: parsed.nikNpm,
      fullName: parsed.fullName,
      email: parsed.email,
      passwordHash: hashPassword(parsed.password),
      phoneNumber: parsed.phoneNumber,
      institution: parsed.institution,
      role: 'MEMBER',
      status: 'ACTIVE',
      employeeCode: null,
      maxLoanQuota: 3,
      avatarUrl: null,
      createdAt: new Date(nowMs),
    }),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId,
      action: 'ADMIN_CREATE_MEMBER',
      entityType: 'USER',
      entityId: id,
      oldValue: null,
      newValue: JSON.stringify({
        nikNpm: parsed.nikNpm,
        email: parsed.email,
      }),
      createdAt: new Date(nowMs),
    }),
  ])

  return { id }
}

export async function setMemberStatusByAdmin(
  db: AppDatabase,
  actorId: string,
  memberIds: string[],
  status: UserStatus,
  nowMs = Date.now(),
) {
  const parsed = setMemberStatusSchema.parse({ memberIds, status })
  const existing = await db
    .select()
    .from(users)
    .where(and(inArray(users.id, parsed.memberIds), eq(users.role, 'MEMBER')))

  if (existing.length === 0) {
    throw new AdminActionError('Anggota tidak ditemukan.', 404)
  }

  await runBatch(db, [
    db
      .update(users)
      .set({ status: parsed.status })
      .where(
        and(inArray(users.id, parsed.memberIds), eq(users.role, 'MEMBER')),
      ),
    ...existing.map((m) =>
      db.insert(auditLogs).values({
        id: `aud-${crypto.randomUUID()}`,
        actorId,
        action: 'UPDATE_MEMBER_STATUS',
        entityType: 'USER',
        entityId: m.id,
        oldValue: JSON.stringify({ status: m.status }),
        newValue: JSON.stringify({ status: parsed.status }),
        createdAt: new Date(nowMs),
      }),
    ),
  ])

  return { updatedCount: existing.length }
}

export async function listAdminBooks(db: AppDatabase) {
  const [allCols, allCopies] = await Promise.all([
    db.select().from(collections).orderBy(collections.title),
    db.select().from(bookCopies).orderBy(bookCopies.barcode),
  ])

  const copyMap = new Map<string, Array<typeof bookCopies.$inferSelect>>()
  for (const c of allCopies) {
    const list = copyMap.get(c.collectionId) ?? []
    list.push(c)
    copyMap.set(c.collectionId, list)
  }

  return allCols.map((col) => {
    const copies = copyMap.get(col.id) ?? []
    return {
      ...col,
      copies,
      availableCount: copies.filter((c) => c.status === 'AVAILABLE').length,
      borrowedCount: copies.filter((c) => c.status === 'BORROWED').length,
      maintenanceCount: copies.filter(
        (c) => c.status === 'MAINTENANCE' || c.status === 'LOST',
      ).length,
    }
  })
}

export const createCollectionSchema = z.object({
  title: z.string().trim().min(2, 'Judul koleksi wajib diisi').max(255),
  author: z.string().trim().min(2, 'Pengarang wajib diisi').max(255),
  publisher: z.string().trim().min(2, 'Penerbit wajib diisi').max(255),
  publishYear: z.number().int().min(1800).max(2035),
  isbn: z.string().trim().min(5, 'ISBN/ISSN wajib diisi').max(20),
  ddcCode: z.string().trim().min(2, 'Nomor panggil DDC wajib diisi').max(30),
  collectionType: z.enum(['BOOK', 'JOURNAL', 'MAGAZINE']),
  synopsis: z.string().trim().min(5, 'Sinopsis minimal 5 karakter').max(2000),
  isReferenceOnly: z.boolean(),
  initialBarcode: z.string().trim().min(3, 'Barcode eksemplar awal wajib diisi').max(80),
  rackLocation: z.string().trim().min(2, 'Lokasi rak wajib diisi').max(80),
})

export async function createCollectionByAdmin(
  db: AppDatabase,
  actorId: string,
  input: z.infer<typeof createCollectionSchema>,
  nowMs = Date.now(),
) {
  const parsed = createCollectionSchema.parse(input)

  const [dupIsbn, dupBarcode] = await Promise.all([
    db
      .select({ id: collections.id })
      .from(collections)
      .where(eq(collections.isbn, parsed.isbn))
      .limit(1),
    db
      .select({ id: bookCopies.id })
      .from(bookCopies)
      .where(eq(bookCopies.barcode, parsed.initialBarcode))
      .limit(1),
  ])

  if (dupIsbn.at(0)) {
    throw new AdminActionError('ISBN / ISSN sudah terdaftar di katalog.', 409)
  }
  if (dupBarcode.at(0)) {
    throw new AdminActionError('Barcode eksemplar sudah digunakan.', 409)
  }

  const colId = `col-${crypto.randomUUID()}`
  const copyId = `cpy-${crypto.randomUUID()}`

  await runBatch(db, [
    db.insert(collections).values({
      id: colId,
      title: parsed.title,
      author: parsed.author,
      publisher: parsed.publisher,
      publishYear: parsed.publishYear,
      isbn: parsed.isbn,
      ddcCode: parsed.ddcCode,
      collectionType: parsed.collectionType,
      synopsis: parsed.synopsis,
      coverImageUrl: '',
      isReferenceOnly: parsed.isReferenceOnly,
      createdAt: new Date(nowMs),
    }),
    db.insert(bookCopies).values({
      id: copyId,
      collectionId: colId,
      barcode: parsed.initialBarcode,
      rackLocation: parsed.rackLocation,
      status: 'AVAILABLE',
      createdAt: new Date(nowMs),
    }),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId,
      action: 'CREATE_COLLECTION',
      entityType: 'COLLECTION',
      entityId: colId,
      oldValue: null,
      newValue: JSON.stringify({
        title: parsed.title,
        isbn: parsed.isbn,
        barcode: parsed.initialBarcode,
      }),
      createdAt: new Date(nowMs),
    }),
  ])

  return { id: colId, copyId }
}

export const addCopySchema = z.object({
  collectionId: z.string().min(1),
  barcode: z.string().trim().min(3, 'Barcode wajib diisi').max(80),
  rackLocation: z.string().trim().min(2, 'Lokasi rak wajib diisi').max(80),
})

export async function addBookCopyByAdmin(
  db: AppDatabase,
  actorId: string,
  input: z.infer<typeof addCopySchema>,
  nowMs = Date.now(),
) {
  const parsed = addCopySchema.parse(input)
  const [colRows, dup] = await Promise.all([
    db
      .select({ id: collections.id })
      .from(collections)
      .where(eq(collections.id, parsed.collectionId))
      .limit(1),
    db
      .select({ id: bookCopies.id })
      .from(bookCopies)
      .where(eq(bookCopies.barcode, parsed.barcode))
      .limit(1),
  ])
  if (!colRows.at(0)) {
    throw new AdminActionError('Koleksi tidak ditemukan.', 404)
  }
  if (dup.at(0)) {
    throw new AdminActionError('Barcode eksemplar sudah terdaftar.', 409)
  }

  const copyId = `cpy-${crypto.randomUUID()}`
  await runBatch(db, [
    db.insert(bookCopies).values({
      id: copyId,
      collectionId: parsed.collectionId,
      barcode: parsed.barcode,
      rackLocation: parsed.rackLocation,
      status: 'AVAILABLE',
      createdAt: new Date(nowMs),
    }),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId,
      action: 'ADD_BOOK_COPY',
      entityType: 'BOOK_COPY',
      entityId: copyId,
      oldValue: null,
      newValue: JSON.stringify(parsed),
      createdAt: new Date(nowMs),
    }),
  ])
  return { id: copyId }
}

export async function updateCopyStatusByAdmin(
  db: AppDatabase,
  actorId: string,
  copyId: string,
  status: CopyStatus,
  nowMs = Date.now(),
) {
  const parsed = updateCopyStatusSchema.parse({ copyId, status })
  const rows = await db
    .select()
    .from(bookCopies)
    .where(eq(bookCopies.id, parsed.copyId))
    .limit(1)
  const copy = rows.at(0)
  if (!copy) {
    throw new AdminActionError('Eksemplar tidak ditemukan.', 404)
  }
  if (copy.status === 'BORROWED' && parsed.status !== 'BORROWED') {
    throw new AdminActionError(
      'Eksemplar sedang dipinjam. Proses pengembalian di menu Pinjaman terlebih dahulu.',
      400,
    )
  }
  if (parsed.status === 'BORROWED') {
    throw new AdminActionError(
      'Status BORROWED hanya dapat ditetapkan melalui transaksi peminjaman.',
      400,
    )
  }

  await runBatch(db, [
    db
      .update(bookCopies)
      .set({ status: parsed.status })
      .where(eq(bookCopies.id, parsed.copyId)),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId,
      action: 'UPDATE_COPY_STATUS',
      entityType: 'BOOK_COPY',
      entityId: parsed.copyId,
      oldValue: JSON.stringify({ status: copy.status }),
      newValue: JSON.stringify({ status: parsed.status }),
      createdAt: new Date(nowMs),
    }),
  ])
  return { ok: true }
}

export async function listCirculationTransactions(
  db: AppDatabase,
  nowMs = Date.now(),
) {
  const today = getJakartaDateString(nowMs)
  const rows = await db
    .select({
      borrow: borrowRecords,
      member: users,
      copy: bookCopies,
      collection: collections,
      fine: fineRecords,
    })
    .from(borrowRecords)
    .innerJoin(users, eq(borrowRecords.memberId, users.id))
    .innerJoin(bookCopies, eq(borrowRecords.bookCopyId, bookCopies.id))
    .innerJoin(collections, eq(bookCopies.collectionId, collections.id))
    .leftJoin(fineRecords, eq(fineRecords.borrowRecordId, borrowRecords.id))
    .orderBy(desc(borrowRecords.createdAt))

  return rows.map((r) => {
    const isReturned = r.borrow.status === 'RETURNED'
    const daysRemaining = diffDaysIso(today, r.borrow.dueDate)
    const daysOverdue =
      r.fine?.daysOverdue ??
      (!isReturned && daysRemaining < 0 ? Math.abs(daysRemaining) : 0)
    const fineAmount = r.fine?.fineAmount ?? daysOverdue * DAILY_FINE_IDR
    const fineStatus = r.fine?.paymentStatus ?? null
    const effectiveStatus =
      !isReturned && daysRemaining < 0 ? ('OVERDUE' as const) : r.borrow.status

    return {
      id: r.borrow.id,
      memberId: r.member.id,
      memberName: r.member.fullName,
      memberNikNpm: r.member.nikNpm,
      copyId: r.copy.id,
      barcode: r.copy.barcode,
      collectionTitle: r.collection.title,
      borrowDate: r.borrow.borrowDate,
      dueDate: r.borrow.dueDate,
      returnDate: r.borrow.returnDate,
      extensionCount: r.borrow.extensionCount,
      status: effectiveStatus,
      daysRemaining,
      daysOverdue,
      fineAmount,
      fineId: r.fine?.id ?? null,
      fineStatus,
    }
  })
}

export async function processBorrowByAdmin(
  db: AppDatabase,
  librarianId: string,
  memberIdentifier: string,
  barcode: string,
  nowMs = Date.now(),
) {
  const today = getJakartaDateString(nowMs)
  const cleanMember = memberIdentifier.trim()
  const cleanBarcode = barcode.trim()

  if (!cleanMember || !cleanBarcode) {
    throw new AdminActionError(
      'Masukkan ID/NIK Anggota dan Barcode Eksemplar Buku.',
      400,
    )
  }

  const memberRows = await db
    .select()
    .from(users)
    .where(
      or(
        eq(users.nikNpm, cleanMember),
        eq(users.email, cleanMember.toLowerCase()),
        eq(users.id, cleanMember),
      ),
    )
    .limit(1)

  const member = memberRows.at(0)
  if (!member || member.role !== 'MEMBER') {
    throw new AdminActionError(
      `Anggota "${cleanMember}" tidak ditemukan.`,
      404,
    )
  }
  if (member.status !== 'ACTIVE') {
    throw new AdminActionError(
      'Akun anggota sedang ditangguhkan (SUSPENDED).',
      403,
    )
  }

  const copyRows = await db
    .select({
      copy: bookCopies,
      collection: collections,
    })
    .from(bookCopies)
    .innerJoin(collections, eq(bookCopies.collectionId, collections.id))
    .where(eq(bookCopies.barcode, cleanBarcode))
    .limit(1)

  const copyEntry = copyRows.at(0)
  if (!copyEntry) {
    throw new AdminActionError(
      `Barcode eksemplar "${cleanBarcode}" tidak ditemukan.`,
      404,
    )
  }
  if (copyEntry.collection.isReferenceOnly) {
    throw new AdminActionError(
      `"${copyEntry.collection.title}" merupakan koleksi Referensi Khusus / Baca di Tempat dan tidak boleh dipinjam keluar (BR-5).`,
      400,
    )
  }
  if (copyEntry.copy.status !== 'AVAILABLE') {
    throw new AdminActionError(
      `Eksemplar ${cleanBarcode} tidak tersedia (status: ${copyEntry.copy.status}).`,
      400,
    )
  }

  // BR-1 & BR-4: Check quota and unpaid fines / overdue loans
  const memberLoans = await db
    .select({
      borrow: borrowRecords,
      fine: fineRecords,
    })
    .from(borrowRecords)
    .leftJoin(fineRecords, eq(fineRecords.borrowRecordId, borrowRecords.id))
    .where(eq(borrowRecords.memberId, member.id))

  const activeLoans = memberLoans.filter((l) => l.borrow.status !== 'RETURNED')
  if (activeLoans.length >= member.maxLoanQuota) {
    throw new AdminActionError(
      `${member.fullName} sudah mencapai batas maksimal ${member.maxLoanQuota} buku pinjaman aktif (BR-1).`,
      400,
    )
  }

  const hasUnpaidFine = memberLoans.some(
    (l) => l.fine?.paymentStatus === 'UNPAID',
  )
  const hasOverdueLoan = activeLoans.some(
    (l) => diffDaysIso(today, l.borrow.dueDate) < 0,
  )
  if (hasUnpaidFine || hasOverdueLoan) {
    throw new AdminActionError(
      `${member.fullName} memiliki denda tertunggak atau pinjaman terlambat. Selesaikan kewajiban sebelum meminjam kembali (BR-4).`,
      400,
    )
  }

  const borrowId = `brw-${crypto.randomUUID()}`
  const dueDate = addDaysToIsoDate(today, DEFAULT_LOAN_DAYS)

  const claimed = await db
    .update(bookCopies)
    .set({ status: 'BORROWED' })
    .where(
      and(
        eq(bookCopies.id, copyEntry.copy.id),
        eq(bookCopies.status, 'AVAILABLE'),
      ),
    )
    .returning({ id: bookCopies.id })

  if (!claimed.at(0)) {
    throw new AdminActionError(
      `Eksemplar ${cleanBarcode} baru saja dipinjam di sesi lain.`,
      409,
    )
  }

  try {
    await runBatch(db, [
      db.insert(borrowRecords).values({
        id: borrowId,
        memberId: member.id,
        librarianId,
        bookCopyId: copyEntry.copy.id,
        borrowDate: today,
        dueDate,
        returnDate: null,
        extensionCount: 0,
        status: 'ACTIVE',
        createdAt: new Date(nowMs),
      }),
      db.insert(auditLogs).values({
        id: `aud-${crypto.randomUUID()}`,
        actorId: librarianId,
        action: 'BORROW_BOOK',
        entityType: 'BORROW_RECORD',
        entityId: borrowId,
        oldValue: null,
        newValue: JSON.stringify({
          memberId: member.id,
          barcode: cleanBarcode,
          dueDate,
        }),
        createdAt: new Date(nowMs),
      }),
    ])
  } catch (err) {
    await db
      .update(bookCopies)
      .set({ status: 'AVAILABLE' })
      .where(
        and(
          eq(bookCopies.id, copyEntry.copy.id),
          eq(bookCopies.status, 'BORROWED'),
        ),
      )
    throw err
  }

  return { borrowId, dueDate, title: copyEntry.collection.title }
}

export async function processReturnByAdmin(
  db: AppDatabase,
  librarianId: string,
  barcodeOrBorrowId: string,
  payImmediately = false,
  nowMs = Date.now(),
) {
  const today = getJakartaDateString(nowMs)
  const key = barcodeOrBorrowId.trim()
  if (!key) {
    throw new AdminActionError('Masukkan barcode buku atau ID transaksi.', 400)
  }

  const rows = await db
    .select({
      borrow: borrowRecords,
      copy: bookCopies,
      collection: collections,
    })
    .from(borrowRecords)
    .innerJoin(bookCopies, eq(borrowRecords.bookCopyId, bookCopies.id))
    .innerJoin(collections, eq(bookCopies.collectionId, collections.id))
    .where(
      and(
        inArray(borrowRecords.status, ['ACTIVE', 'OVERDUE']),
        or(eq(borrowRecords.id, key), eq(bookCopies.barcode, key)),
      ),
    )
    .limit(1)

  const match = rows.at(0)
  if (!match) {
    throw new AdminActionError(
      `Transaksi pinjaman aktif untuk "${key}" tidak ditemukan.`,
      404,
    )
  }

  const daysOverdue = Math.max(0, diffDaysIso(match.borrow.dueDate, today))
  const fineAmount = daysOverdue * DAILY_FINE_IDR

  const transitioned = await db
    .update(borrowRecords)
    .set({
      status: 'RETURNED',
      returnDate: today,
    })
    .where(
      and(
        eq(borrowRecords.id, match.borrow.id),
        inArray(borrowRecords.status, ['ACTIVE', 'OVERDUE']),
      ),
    )
    .returning({ id: borrowRecords.id })

  if (!transitioned.at(0)) {
    throw new AdminActionError(
      'Transaksi pengembalian sudah diproses di sesi lain.',
      409,
    )
  }

  const fineId = fineAmount > 0 ? `fin-${crypto.randomUUID()}` : null
  const ops = [
    db
      .update(bookCopies)
      .set({ status: 'AVAILABLE' })
      .where(eq(bookCopies.id, match.copy.id)),
  ] as Parameters<AppDatabase['batch']>[0][number][]

  if (fineId) {
    ops.push(
      db
        .insert(fineRecords)
        .values({
          id: fineId,
          borrowRecordId: match.borrow.id,
          verifiedBy: payImmediately ? librarianId : null,
          daysOverdue,
          fineAmount,
          paymentStatus: payImmediately ? 'PAID' : 'UNPAID',
          paidAt: payImmediately ? new Date(nowMs) : null,
        })
        .onConflictDoNothing(),
    )
  }

  ops.push(
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'RETURN_BOOK',
      entityType: 'BORROW_RECORD',
      entityId: match.borrow.id,
      oldValue: JSON.stringify({ status: match.borrow.status }),
      newValue: JSON.stringify({
        status: 'RETURNED',
        returnDate: today,
        daysOverdue,
        fineAmount,
        paidImmediately: payImmediately,
      }),
      createdAt: new Date(nowMs),
    }),
  )

  const [firstOp, ...restOps] = ops
  await runBatch(db, [firstOp, ...restOps])

  return {
    borrowId: match.borrow.id,
    fineId,
    title: match.collection.title,
    daysOverdue,
    fineAmount,
    fineStatus: fineAmount > 0 ? (payImmediately ? 'PAID' : 'UNPAID') : null,
  }
}

export async function verifyFinePaidByAdmin(
  db: AppDatabase,
  librarianId: string,
  fineId: string,
  nowMs = Date.now(),
) {
  const parsed = verifyFinePaidSchema.parse({ fineId })
  const rows = await db
    .select()
    .from(fineRecords)
    .where(eq(fineRecords.id, parsed.fineId))
    .limit(1)
  const fine = rows.at(0)
  if (!fine) {
    throw new AdminActionError('Catatan denda tidak ditemukan.', 404)
  }
  if (fine.paymentStatus === 'PAID') {
    throw new AdminActionError('Denda ini sudah berstatus LUNAS.', 400)
  }

  const paid = await db
    .update(fineRecords)
    .set({
      paymentStatus: 'PAID',
      verifiedBy: librarianId,
      paidAt: new Date(nowMs),
    })
    .where(
      and(
        eq(fineRecords.id, parsed.fineId),
        eq(fineRecords.paymentStatus, 'UNPAID'),
      ),
    )
    .returning({ id: fineRecords.id })

  if (!paid.at(0)) {
    throw new AdminActionError('Denda ini sudah dilunasi di sesi lain.', 409)
  }

  await db.insert(auditLogs).values({
    id: `aud-${crypto.randomUUID()}`,
    actorId: librarianId,
    action: 'VERIFY_FINE_PAID',
    entityType: 'FINE_RECORD',
    entityId: parsed.fineId,
    oldValue: JSON.stringify({ paymentStatus: 'UNPAID' }),
    newValue: JSON.stringify({
      paymentStatus: 'PAID',
      fineAmount: fine.fineAmount,
    }),
    createdAt: new Date(nowMs),
  })

  return { ok: true }
}

export async function listAdminCuration(db: AppDatabase) {
  const [reqRows, revRows] = await Promise.all([
    db
      .select({
        request: bookRequests,
        member: users,
      })
      .from(bookRequests)
      .innerJoin(users, eq(bookRequests.memberId, users.id))
      .orderBy(desc(bookRequests.createdAt)),
    db
      .select({
        review: reviews,
        member: users,
        collection: collections,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.memberId, users.id))
      .innerJoin(collections, eq(reviews.collectionId, collections.id))
      .orderBy(desc(reviews.createdAt)),
  ])

  return {
    requests: reqRows.map((r) => ({
      id: r.request.id,
      memberName: r.member.fullName,
      memberNikNpm: r.member.nikNpm,
      title: r.request.title,
      author: r.request.author,
      publisher: r.request.publisher,
      publishYear: r.request.publishYear,
      isbnEstimate: r.request.isbnEstimate,
      academicReason: r.request.academicReason,
      status: r.request.status,
      adminNote: r.request.adminNote,
      createdAt: r.request.createdAt.getTime(),
    })),
    reviews: revRows.map((r) => ({
      id: r.review.id,
      memberName: r.member.fullName,
      memberNikNpm: r.member.nikNpm,
      collectionTitle: r.collection.title,
      rating: r.review.rating,
      reviewText: r.review.reviewText,
      status: r.review.status,
      createdAt: r.review.createdAt.getTime(),
    })),
  }
}

export async function curateRequestByAdmin(
  db: AppDatabase,
  librarianId: string,
  requestId: string,
  status: RequestStatus,
  adminNote: string,
  nowMs = Date.now(),
) {
  const parsed = curateRequestSchema.safeParse({ requestId, status, adminNote })
  if (!parsed.success) {
    throw new AdminActionError(
      parsed.error.issues[0]?.message ?? 'Data kurasi tidak valid.',
      400,
    )
  }

  const rows = await db
    .select()
    .from(bookRequests)
    .where(eq(bookRequests.id, parsed.data.requestId))
    .limit(1)
  const existing = rows.at(0)
  if (!existing) {
    throw new AdminActionError('Usulan buku tidak ditemukan.', 404)
  }

  await runBatch(db, [
    db
      .update(bookRequests)
      .set({
        status: parsed.data.status,
        adminNote: parsed.data.adminNote || null,
        reviewedBy: librarianId,
      })
      .where(eq(bookRequests.id, parsed.data.requestId)),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'CURATE_BOOK_REQUEST',
      entityType: 'BOOK_REQUEST',
      entityId: parsed.data.requestId,
      oldValue: JSON.stringify({ status: existing.status }),
      newValue: JSON.stringify({
        status: parsed.data.status,
        adminNote: parsed.data.adminNote,
      }),
      createdAt: new Date(nowMs),
    }),
  ])

  return { ok: true }
}

export async function moderateReviewByAdmin(
  db: AppDatabase,
  librarianId: string,
  reviewId: string,
  status: ReviewStatus,
  nowMs = Date.now(),
) {
  const parsed = moderateReviewSchema.safeParse({ reviewId, status })
  if (!parsed.success) {
    throw new AdminActionError(
      parsed.error.issues[0]?.message ?? 'Data moderasi tidak valid.',
      400,
    )
  }

  const rows = await db
    .select()
    .from(reviews)
    .where(eq(reviews.id, parsed.data.reviewId))
    .limit(1)
  const existing = rows.at(0)
  if (!existing) {
    throw new AdminActionError('Ulasan tidak ditemukan.', 404)
  }

  await runBatch(db, [
    db
      .update(reviews)
      .set({ status: parsed.data.status })
      .where(eq(reviews.id, parsed.data.reviewId)),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'MODERATE_REVIEW',
      entityType: 'REVIEW',
      entityId: parsed.data.reviewId,
      oldValue: JSON.stringify({ status: existing.status }),
      newValue: JSON.stringify({ status: parsed.data.status }),
      createdAt: new Date(nowMs),
    }),
  ])

  return { ok: true }
}

export async function listAdminVisitors(db: AppDatabase) {
  const rows = await db
    .select({
      visitor: visitorLogs,
      user: users,
    })
    .from(visitorLogs)
    .leftJoin(users, eq(visitorLogs.userId, users.id))
    .orderBy(desc(visitorLogs.visitTimestamp))

  return rows.map((r) => ({
    id: r.visitor.id,
    memberCode: r.user?.nikNpm ?? 'TAMU',
    guestName: r.visitor.guestName,
    guestInstitution: r.visitor.guestInstitution,
    purpose: r.visitor.purpose,
    isRegisteredMember: r.visitor.isRegisteredMember,
    visitTimestamp: r.visitor.visitTimestamp.getTime(),
  }))
}

export async function recordAdminDeskCheckin(
  db: AppDatabase,
  input: {
    codeOrName: string
    institution: string
    purpose: string
  },
  nowMs = Date.now(),
) {
  const parsed = deskCheckinSchema.safeParse(input)
  if (!parsed.success) {
    throw new AdminActionError(
      parsed.error.issues[0]?.message ?? 'Data presensi tidak valid.',
      400,
    )
  }
  const raw = parsed.data.codeOrName

  const matched = await db
    .select()
    .from(users)
    .where(or(eq(users.nikNpm, raw), eq(users.email, raw.toLowerCase())))
    .limit(1)

  const member = matched.at(0)
  const id = `vis-${crypto.randomUUID()}`

  await db.insert(visitorLogs).values({
    id,
    userId: member?.id ?? null,
    guestName: member ? member.fullName : raw,
    guestInstitution: member
      ? member.institution
      : parsed.data.institution || 'Umum',
    purpose: parsed.data.purpose,
    isRegisteredMember: Boolean(member),
    visitTimestamp: new Date(nowMs),
  })

  return { id, matchedMember: member?.fullName ?? null }
}

export async function listAdminRoomData(
  db: AppDatabase,
  dateInput?: string,
  nowMs = Date.now(),
) {
  const today = getJakartaDateString(nowMs)
  const date =
    dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput) ? dateInput : today

  const [rooms, allBookings] = await Promise.all([
    db.select().from(discussionRooms).orderBy(discussionRooms.roomCode),
    db
      .select({
        booking: roomBookings,
        room: discussionRooms,
        user: users,
      })
      .from(roomBookings)
      .innerJoin(discussionRooms, eq(roomBookings.roomId, discussionRooms.id))
      .innerJoin(users, eq(roomBookings.userId, users.id))
      .orderBy(desc(roomBookings.bookingDate), roomBookings.startTime),
  ])

  const mapped = allBookings.map((r) => ({
    id: r.booking.id,
    roomId: r.room.id,
    roomName: r.room.roomName,
    userName: r.user.fullName,
    userNikNpm: r.user.nikNpm,
    bookingDate: r.booking.bookingDate,
    startTime: r.booking.startTime,
    endTime: r.booking.endTime,
    participantsCount: r.booking.participantsCount,
    purpose: r.booking.purpose,
    status: r.booking.status,
  }))

  return {
    today,
    date,
    rooms,
    dayBookings: mapped.filter(
      (b) => b.bookingDate === date && b.status !== 'CANCELLED',
    ),
    allBookings: mapped,
  }
}

export async function updateBookingStatusByAdmin(
  db: AppDatabase,
  librarianId: string,
  bookingId: string,
  status: BookingStatus,
  nowMs = Date.now(),
) {
  const parsed = updateBookingStatusSchema.safeParse({ bookingId, status })
  if (!parsed.success) {
    throw new AdminActionError(
      parsed.error.issues[0]?.message ?? 'Data status booking tidak valid.',
      400,
    )
  }

  const rows = await db
    .select()
    .from(roomBookings)
    .where(eq(roomBookings.id, parsed.data.bookingId))
    .limit(1)
  const existing = rows.at(0)
  if (!existing) {
    throw new AdminActionError('Reservasi ruang tidak ditemukan.', 404)
  }

  if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') {
    throw new AdminActionError(
      `Reservasi yang sudah berstatus ${existing.status} tidak dapat diubah kembali.`,
      400,
    )
  }

  await runBatch(db, [
    db
      .update(roomBookings)
      .set({ status: parsed.data.status })
      .where(eq(roomBookings.id, parsed.data.bookingId)),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'ADMIN_UPDATE_BOOKING_STATUS',
      entityType: 'ROOM_BOOKING',
      entityId: parsed.data.bookingId,
      oldValue: JSON.stringify({ status: existing.status }),
      newValue: JSON.stringify({ status: parsed.data.status }),
      createdAt: new Date(nowMs),
    }),
  ])
  return { ok: true }
}

export async function createBookingByAdmin(
  db: AppDatabase,
  librarianId: string,
  input: {
    memberIdentifier: string
    roomId: string
    bookingDate: string
    startTime: string
    endTime: string
    participantsCount: number
    purpose: string
  },
  nowMs = Date.now(),
) {
  const parsed = createAdminBookingSchema.safeParse(input)
  if (!parsed.success) {
    throw new AdminActionError(
      parsed.error.issues[0]?.message ?? 'Data booking ruang tidak valid.',
      400,
    )
  }

  const data = parsed.data
  if (data.startTime >= data.endTime) {
    throw new AdminActionError('Jam selesai harus setelah jam mulai.', 400)
  }
  if (data.startTime < '08:00' || data.endTime > '18:00') {
    throw new AdminActionError(
      'Jam operasional ruang diskusi hanya 08:00 - 18:00 WIB.',
      400,
    )
  }
  if (
    !Number.isInteger(data.participantsCount) ||
    data.participantsCount < 1 ||
    data.participantsCount > MAX_ROOM_PARTICIPANTS
  ) {
    throw new AdminActionError(
      `Jumlah peserta harus antara 1 sampai ${MAX_ROOM_PARTICIPANTS} orang (BR-6).`,
      400,
    )
  }

  const [memberRows, roomRows] = await Promise.all([
    db
      .select()
      .from(users)
      .where(
        or(
          eq(users.nikNpm, data.memberIdentifier),
          eq(users.email, data.memberIdentifier.toLowerCase()),
        ),
      )
      .limit(1),
    db
      .select()
      .from(discussionRooms)
      .where(
        and(
          eq(discussionRooms.id, data.roomId),
          eq(discussionRooms.isActive, true),
        ),
      )
      .limit(1),
  ])

  const member = memberRows.at(0)
  if (!member) {
    throw new AdminActionError('Anggota pemesan tidak ditemukan.', 404)
  }
  if (member.status !== 'ACTIVE') {
    throw new AdminActionError(
      'Akun anggota sedang ditangguhkan (SUSPENDED).',
      403,
    )
  }

  const room = roomRows.at(0)
  if (!room) {
    throw new AdminActionError(
      'Ruang diskusi tidak ditemukan atau sedang nonaktif.',
      404,
    )
  }
  if (data.participantsCount > room.maxCapacity) {
    throw new AdminActionError(
      `Kapasitas ${room.roomName} maksimal ${room.maxCapacity} orang (BR-6).`,
      400,
    )
  }

  const existing = await db
    .select()
    .from(roomBookings)
    .where(
      and(
        eq(roomBookings.roomId, data.roomId),
        eq(roomBookings.bookingDate, data.bookingDate),
        inArray(roomBookings.status, ['SCHEDULED', 'ACTIVE']),
      ),
    )

  const conflict = existing.find((b) =>
    hasTimeOverlap(data.startTime, data.endTime, b.startTime, b.endTime),
  )
  if (conflict) {
    throw new AdminActionError(
      `Bentrok jadwal dengan slot ${conflict.startTime} - ${conflict.endTime} WIB (BR-6).`,
      409,
    )
  }

  const id = `bkg-${crypto.randomUUID()}`
  await runBatch(db, [
    db.insert(roomBookings).values({
      id,
      roomId: data.roomId,
      userId: member.id,
      bookingDate: data.bookingDate,
      startTime: data.startTime,
      endTime: data.endTime,
      participantsCount: data.participantsCount,
      purpose: data.purpose,
      status: 'SCHEDULED',
    }),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'ADMIN_CREATE_ROOM_BOOKING',
      entityType: 'ROOM_BOOKING',
      entityId: id,
      oldValue: null,
      newValue: JSON.stringify({ ...data, userId: member.id }),
      createdAt: new Date(nowMs),
    }),
  ])

  return { id }
}

export async function getStockOpnameOverview(
  db: AppDatabase,
  nowMs = Date.now(),
) {
  const today = getJakartaDateString(nowMs)
  const [sessionsList, items, allCopies, allCols] = await Promise.all([
    db
      .select()
      .from(stockOpnameSessions)
      .orderBy(desc(stockOpnameSessions.startDate), desc(sql`rowid`)),
    db.select().from(stockOpnameItems),
    db.select().from(bookCopies).orderBy(bookCopies.barcode),
    db.select().from(collections),
  ])

  const colMap = new Map(allCols.map((c) => [c.id, c]))
  const activeSession =
    sessionsList.find((s) => s.status === 'OPEN') ?? sessionsList.at(0) ?? null

  const sessionItems = activeSession
    ? items.filter((i) => i.sessionId === activeSession.id)
    : []
  const itemByCopy = new Map(sessionItems.map((i) => [i.bookCopyId, i]))

  const copyChecklist = allCopies.map((copy) => {
    const col = colMap.get(copy.collectionId)
    const auditItem = itemByCopy.get(copy.id)
    return {
      copyId: copy.id,
      barcode: copy.barcode,
      title: col?.title ?? 'Koleksi',
      rackLocation: copy.rackLocation,
      copyStatus: copy.status,
      verificationStatus: auditItem?.verificationStatus ?? null,
      scannedAt: auditItem?.scannedAt.getTime() ?? null,
    }
  })

  const auditableCopies = copyChecklist.filter(
    (c) => c.copyStatus === 'AVAILABLE' || c.verificationStatus !== null,
  ).length

  return {
    today,
    sessions: sessionsList,
    activeSession,
    copyChecklist,
    matchedCount: copyChecklist.filter(
      (c) => c.verificationStatus === 'MATCHED',
    ).length,
    missingCount: copyChecklist.filter(
      (c) => c.verificationStatus === 'MISSING',
    ).length,
    auditableCopies,
    totalCopies: copyChecklist.length,
  }
}

export async function startOpnameSessionByAdmin(
  db: AppDatabase,
  librarianId: string,
  sessionName: string,
  notes?: string,
  nowMs = Date.now(),
) {
  const parsed = startOpnameSessionSchema.safeParse({ sessionName, notes })
  if (!parsed.success) {
    throw new AdminActionError(
      parsed.error.issues[0]?.message ?? 'Data sesi audit tidak valid.',
      400,
    )
  }

  const openRows = await db
    .select()
    .from(stockOpnameSessions)
    .where(eq(stockOpnameSessions.status, 'OPEN'))
    .limit(1)
  if (openRows.at(0)) {
    throw new AdminActionError(
      'Masih ada sesi Stock Opname yang berstatus OPEN. Tutup sesi tersebut terlebih dahulu.',
      400,
    )
  }

  const id = `opn-${crypto.randomUUID()}`
  const today = getJakartaDateString(nowMs)
  await runBatch(db, [
    db.insert(stockOpnameSessions).values({
      id,
      conductedBy: librarianId,
      sessionName: parsed.data.sessionName || `Audit Rak ${today}`,
      startDate: today,
      endDate: null,
      status: 'OPEN',
      notes: parsed.data.notes || null,
    }),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'OPEN_OPNAME_SESSION',
      entityType: 'STOCK_OPNAME_SESSION',
      entityId: id,
      oldValue: null,
      newValue: JSON.stringify({
        sessionName: parsed.data.sessionName,
        startDate: today,
      }),
      createdAt: new Date(nowMs),
    }),
  ])
  return { id }
}

export async function scanOpnameCopyByAdmin(
  db: AppDatabase,
  librarianId: string,
  sessionId: string,
  barcode: string,
  verificationStatus: 'MATCHED' | 'MISSING' = 'MATCHED',
  nowMs = Date.now(),
) {
  const parsed = scanOpnameCopySchema.safeParse({
    sessionId,
    barcode,
    verificationStatus,
  })
  if (!parsed.success) {
    throw new AdminActionError(
      parsed.error.issues[0]?.message ?? 'Data pemindaian audit tidak valid.',
      400,
    )
  }

  const sessionRows = await db
    .select()
    .from(stockOpnameSessions)
    .where(eq(stockOpnameSessions.id, parsed.data.sessionId))
    .limit(1)
  const session = sessionRows.at(0)
  if (!session || session.status !== 'OPEN') {
    throw new AdminActionError('Sesi Stock Opname tidak aktif (OPEN).', 400)
  }

  const copyRows = await db
    .select()
    .from(bookCopies)
    .where(eq(bookCopies.barcode, parsed.data.barcode))
    .limit(1)
  const copy = copyRows.at(0)
  if (!copy) {
    throw new AdminActionError(
      `Barcode "${parsed.data.barcode}" tidak ditemukan di daftar eksemplar.`,
      404,
    )
  }
  if (copy.status === 'BORROWED') {
    throw new AdminActionError(
      `Eksemplar ${copy.barcode} sedang dipinjam pemustaka dan tidak dapat diaudit di rak.`,
      400,
    )
  }

  const nextCopyStatus: CopyStatus | null =
    parsed.data.verificationStatus === 'MISSING' && copy.status === 'AVAILABLE'
      ? 'LOST'
      : parsed.data.verificationStatus === 'MATCHED' && copy.status === 'LOST'
        ? 'AVAILABLE'
        : null

  const ops = [
    db
      .insert(stockOpnameItems)
      .values({
        id: `opi-${crypto.randomUUID()}`,
        sessionId: parsed.data.sessionId,
        bookCopyId: copy.id,
        scannedBy: librarianId,
        scannedAt: new Date(nowMs),
        verificationStatus: parsed.data.verificationStatus,
        notes: null,
      })
      .onConflictDoUpdate({
        target: [stockOpnameItems.sessionId, stockOpnameItems.bookCopyId],
        set: {
          verificationStatus: parsed.data.verificationStatus,
          scannedBy: librarianId,
          scannedAt: new Date(nowMs),
        },
      }),
    ...(nextCopyStatus
      ? [
          db
            .update(bookCopies)
            .set({ status: nextCopyStatus })
            .where(eq(bookCopies.id, copy.id)),
        ]
      : []),
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'SCAN_OPNAME_COPY',
      entityType: 'BOOK_COPY',
      entityId: copy.id,
      oldValue: JSON.stringify({ status: copy.status }),
      newValue: JSON.stringify({
        sessionId: parsed.data.sessionId,
        barcode: copy.barcode,
        verificationStatus: parsed.data.verificationStatus,
        copyStatus: nextCopyStatus ?? copy.status,
      }),
      createdAt: new Date(nowMs),
    }),
  ] as Parameters<AppDatabase['batch']>[0][number][]

  const [firstOp, ...restOps] = ops
  await runBatch(db, [firstOp, ...restOps])

  return {
    copyId: copy.id,
    barcode: copy.barcode,
    verificationStatus: parsed.data.verificationStatus,
  }
}

export async function closeOpnameSessionByAdmin(
  db: AppDatabase,
  librarianId: string,
  sessionId: string,
  nowMs = Date.now(),
) {
  const parsed = closeOpnameSessionSchema.safeParse({ sessionId })
  if (!parsed.success) {
    throw new AdminActionError('ID sesi audit tidak valid.', 400)
  }

  const today = getJakartaDateString(nowMs)
  const closedRows = await db
    .update(stockOpnameSessions)
    .set({ status: 'CLOSED', endDate: today })
    .where(
      and(
        eq(stockOpnameSessions.id, parsed.data.sessionId),
        eq(stockOpnameSessions.status, 'OPEN'),
      ),
    )
    .returning({ id: stockOpnameSessions.id })

  if (!closedRows.at(0)) {
    throw new AdminActionError(
      'Sesi Stock Opname tidak ditemukan atau sudah ditutup.',
      409,
    )
  }

  const [allCopies, scannedItems] = await Promise.all([
    db.select().from(bookCopies),
    db
      .select()
      .from(stockOpnameItems)
      .where(eq(stockOpnameItems.sessionId, parsed.data.sessionId)),
  ])

  const scannedCopyIds = new Set(scannedItems.map((i) => i.bookCopyId))
  const unscannedAvailable = allCopies.filter(
    (c) => !scannedCopyIds.has(c.id) && c.status === 'AVAILABLE',
  )

  const ops = [] as Parameters<AppDatabase['batch']>[0][number][]
  const chunkSize = 10
  for (let idx = 0; idx < unscannedAvailable.length; idx += chunkSize) {
    const chunk = unscannedAvailable.slice(idx, idx + chunkSize)
    ops.push(
      db
        .insert(stockOpnameItems)
        .values(
          chunk.map((c) => ({
            id: `opi-${crypto.randomUUID()}`,
            sessionId: parsed.data.sessionId,
            bookCopyId: c.id,
            scannedBy: librarianId,
            scannedAt: new Date(nowMs),
            verificationStatus: 'MISSING' as const,
            notes: 'Tidak terpindai saat penutupan sesi (FR-32)',
          })),
        )
        .onConflictDoNothing(),
    )
    ops.push(
      db
        .update(bookCopies)
        .set({ status: 'LOST' })
        .where(
          and(
            inArray(
              bookCopies.id,
              chunk.map((c) => c.id),
            ),
            eq(bookCopies.status, 'AVAILABLE'),
          ),
        ),
    )
  }

  ops.push(
    db.insert(auditLogs).values({
      id: `aud-${crypto.randomUUID()}`,
      actorId: librarianId,
      action: 'CLOSE_OPNAME_SESSION',
      entityType: 'STOCK_OPNAME_SESSION',
      entityId: parsed.data.sessionId,
      oldValue: JSON.stringify({ status: 'OPEN' }),
      newValue: JSON.stringify({
        status: 'CLOSED',
        endDate: today,
        markedMissingCount: unscannedAvailable.length,
      }),
      createdAt: new Date(nowMs),
    }),
  )

  const [firstOp, ...restOps] = ops
  await runBatch(db, [firstOp, ...restOps])

  return {
    closed: true,
    markedMissingCount: unscannedAvailable.length,
  }
}

export async function getAdminReports(db: AppDatabase) {
  const [
    allBorrows,
    allCopies,
    allCollections,
    allVisitors,
    allFines,
    allRequests,
  ] = await Promise.all([
    db.select().from(borrowRecords),
    db.select().from(bookCopies),
    db.select().from(collections),
    db.select().from(visitorLogs),
    db.select().from(fineRecords),
    db.select().from(bookRequests),
  ])

  const copyById = new Map(allCopies.map((c) => [c.id, c]))
  const colById = new Map(allCollections.map((c) => [c.id, c]))

  // Visitor breakdown by institution/role category
  const totalVisitors = allVisitors.length
  const memberVisits = allVisitors.filter((v) => v.isRegisteredMember).length
  const guestVisits = totalVisitors - memberVisits

  const institutionCounts = new Map<string, number>()
  for (const v of allVisitors) {
    const key = v.guestInstitution || 'Umum'
    institutionCounts.set(key, (institutionCounts.get(key) ?? 0) + 1)
  }

  // Popular DDC categories
  const ddcCounts = new Map<string, number>()
  const titleCounts = new Map<string, number>()
  for (const b of allBorrows) {
    const copy = copyById.get(b.bookCopyId)
    const col = copy ? colById.get(copy.collectionId) : undefined
    if (col) {
      const prefix = col.ddcCode.slice(0, 3)
      ddcCounts.set(prefix, (ddcCounts.get(prefix) ?? 0) + 1)
      titleCounts.set(col.title, (titleCounts.get(col.title) ?? 0) + 1)
    }
  }

  const ddcLabels: Record<string, string> = {
    '330': '330: Ilmu Ekonomi & Kebijakan',
    '320': '320: Ilmu Politik & Konstitusi',
    '321': '321: Sistem Demokrasi',
    '305': '305: Jurnal Sosial & Riset',
    '336': '336: Keuangan Publik & Fiskal',
  }

  const totalFinesCollected = allFines
    .filter((f) => f.paymentStatus === 'PAID')
    .reduce((acc, f) => acc + f.fineAmount, 0)
  const totalFinesOutstanding = allFines
    .filter((f) => f.paymentStatus === 'UNPAID')
    .reduce((acc, f) => acc + f.fineAmount, 0)

  return {
    summary: {
      totalVisitors,
      memberVisits,
      guestVisits,
      totalBorrows: allBorrows.length,
      returnedBorrows: allBorrows.filter((b) => b.status === 'RETURNED').length,
      totalFinesCollected,
      totalFinesOutstanding,
      approvedRequests: allRequests.filter(
        (r) => r.status === 'APPROVED' || r.status === 'COMPLETED',
      ).length,
    },
    institutions: Array.from(institutionCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    popularDdc: Array.from(ddcCounts.entries())
      .map(([code, count]) => ({
        code,
        label: ddcLabels[code] ?? `DDC ${code}`,
        count,
      }))
      .sort((a, b) => b.count - a.count),
    popularTitles: Array.from(titleCounts.entries())
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  }
}

export async function buildCsvExport(
  db: AppDatabase,
  dataset: 'sirkulasi' | 'kunjungan' | 'denda' | 'stock-opname',
): Promise<{ filename: string; csv: string }> {
  const parsed = exportCsvDatasetSchema.safeParse({ dataset })
  if (!parsed.success) {
    throw new AdminActionError('Jenis dataset ekspor CSV tidak valid.', 400)
  }
  const target = parsed.data.dataset

  if (target === 'sirkulasi') {
    const rows = await listCirculationTransactions(db)
    const header = [
      'ID Transaksi',
      'Anggota',
      'NIK/NPM',
      'Judul Koleksi',
      'Barcode',
      'Tanggal Pinjam',
      'Jatuh Tempo',
      'Tanggal Kembali',
      'Denda (IDR)',
      'Status',
    ]
    const lines = rows.map((r) =>
      [
        r.id,
        r.memberName,
        r.memberNikNpm,
        r.collectionTitle,
        r.barcode,
        r.borrowDate,
        r.dueDate,
        r.returnDate ?? '-',
        r.fineAmount,
        r.status,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
    return {
      filename: 'laporan-sirkulasi-freedom.csv',
      csv: [header.map(escapeCsvCell).join(','), ...lines].join('\n'),
    }
  }

  if (target === 'kunjungan') {
    const rows = await listAdminVisitors(db)
    const header = [
      'ID Log',
      'Kode Anggota',
      'Nama Pengunjung',
      'Instansi',
      'Keperluan',
      'Terdaftar',
      'Waktu Kunjungan',
    ]
    const lines = rows.map((r) =>
      [
        r.id,
        r.memberCode,
        r.guestName,
        r.guestInstitution,
        r.purpose,
        r.isRegisteredMember ? 'Ya' : 'Umum',
        new Date(r.visitTimestamp).toISOString(),
      ]
        .map(escapeCsvCell)
        .join(','),
    )
    return {
      filename: 'laporan-kunjungan-freedom.csv',
      csv: [header.map(escapeCsvCell).join(','), ...lines].join('\n'),
    }
  }

  if (target === 'denda') {
    const rows = (await listCirculationTransactions(db)).filter(
      (r) => r.fineAmount > 0,
    )
    const header = [
      'ID Transaksi',
      'Anggota',
      'NIK/NPM',
      'Judul Koleksi',
      'Hari Terlambat',
      'Nominal Denda (IDR)',
      'Status Pembayaran',
    ]
    const lines = rows.map((r) =>
      [
        r.id,
        r.memberName,
        r.memberNikNpm,
        r.collectionTitle,
        r.daysOverdue,
        r.fineAmount,
        r.fineStatus ?? 'BELUM_DIKEMBALIKAN',
      ]
        .map(escapeCsvCell)
        .join(','),
    )
    return {
      filename: 'laporan-denda-freedom.csv',
      csv: [header.map(escapeCsvCell).join(','), ...lines].join('\n'),
    }
  }

  const opname = await getStockOpnameOverview(db)
  const header = [
    'Barcode',
    'Judul Koleksi',
    'Lokasi Rak',
    'Status Eksemplar',
    'Status Audit',
  ]
  const lines = opname.copyChecklist.map((c) =>
    [
      c.barcode,
      c.title,
      c.rackLocation,
      c.copyStatus,
      c.verificationStatus ?? 'BELUM_TERPINDAI',
    ]
      .map(escapeCsvCell)
      .join(','),
  )
  return {
    filename: 'laporan-stock-opname-freedom.csv',
    csv: [header.map(escapeCsvCell).join(','), ...lines].join('\n'),
  }
}
