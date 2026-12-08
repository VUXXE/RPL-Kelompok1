import { createServerFn } from '@tanstack/react-start'
import type { z } from 'zod'
import type {
  BookingStatus,
  CopyStatus,
  RequestStatus,
  ReviewStatus,
  UserStatus,
} from '#/db/index'
import { getDb } from '#/db/index'
import {
  AdminActionError,
  addBookCopyByAdmin,
  addCopySchema,
  buildCsvExport,
  closeOpnameSessionByAdmin,
  createAdminMemberSchema,
  createBookingByAdmin,
  createCollectionByAdmin,
  createCollectionSchema,
  createMemberByAdmin,
  curateRequestByAdmin,
  getAdminDashboard,
  getAdminReports,
  getStockOpnameOverview,
  listAdminBooks,
  listAdminCuration,
  listAdminMembers,
  listAdminRoomData,
  listAdminVisitors,
  listCirculationTransactions,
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
} from './admin'
import { getCurrentSessionUser } from './session-cookies'

async function requireLibrarianSession() {
  const user = await getCurrentSessionUser()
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

export const getAdminDashboardFn = createServerFn({ method: 'GET' })
  .validator((input?: { rangeDays?: 1 | 7 | 30 }) => input ?? {})
  .handler(async ({ data }) => {
    await requireLibrarianSession()
    const db = await getDb()
    return getAdminDashboard(db, data.rangeDays ?? 7)
  })

export const listAdminMembersFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    await requireLibrarianSession()
    const db = await getDb()
    return listAdminMembers(db)
  },
)

export const createAdminMemberFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof createAdminMemberSchema>) => input)
  .handler(async ({ data }) => {
    const parsed = createAdminMemberSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data anggota tidak valid.',
      }
    }
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await createMemberByAdmin(db, actor.id, parsed.data)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const setMemberStatusFn = createServerFn({ method: 'POST' })
  .validator((input: { memberIds: string[]; status: UserStatus }) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await setMemberStatusByAdmin(
        db,
        actor.id,
        data.memberIds,
        data.status,
      )
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const listAdminBooksFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    await requireLibrarianSession()
    const db = await getDb()
    return listAdminBooks(db)
  },
)

export const createCollectionFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof createCollectionSchema>) => input)
  .handler(async ({ data }) => {
    const parsed = createCollectionSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data koleksi tidak valid.',
      }
    }
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await createCollectionByAdmin(db, actor.id, parsed.data)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const addBookCopyFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof addCopySchema>) => input)
  .handler(async ({ data }) => {
    const parsed = addCopySchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data eksemplar tidak valid.',
      }
    }
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await addBookCopyByAdmin(db, actor.id, parsed.data)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const updateCopyStatusFn = createServerFn({ method: 'POST' })
  .validator((input: { copyId: string; status: CopyStatus }) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      await updateCopyStatusByAdmin(db, actor.id, data.copyId, data.status)
      return { ok: true as const }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const listCirculationFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    await requireLibrarianSession()
    const db = await getDb()
    return listCirculationTransactions(db)
  },
)

export const processBorrowFn = createServerFn({ method: 'POST' })
  .validator(
    (input: { memberIdentifier: string; barcode: string }) => input,
  )
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await processBorrowByAdmin(
        db,
        actor.id,
        data.memberIdentifier,
        data.barcode,
      )
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const processReturnFn = createServerFn({ method: 'POST' })
  .validator(
    (input: { barcodeOrBorrowId: string; payImmediately?: boolean }) => input,
  )
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await processReturnByAdmin(
        db,
        actor.id,
        data.barcodeOrBorrowId,
        data.payImmediately ?? false,
      )
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const verifyFinePaidFn = createServerFn({ method: 'POST' })
  .validator((input: { fineId: string }) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      await verifyFinePaidByAdmin(db, actor.id, data.fineId)
      return { ok: true as const }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const listAdminCurationFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    await requireLibrarianSession()
    const db = await getDb()
    return listAdminCuration(db)
  },
)

export const curateRequestFn = createServerFn({ method: 'POST' })
  .validator(
    (input: { requestId: string; status: RequestStatus; adminNote: string }) =>
      input,
  )
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      await curateRequestByAdmin(
        db,
        actor.id,
        data.requestId,
        data.status,
        data.adminNote,
      )
      return { ok: true as const }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const moderateReviewFn = createServerFn({ method: 'POST' })
  .validator((input: { reviewId: string; status: ReviewStatus }) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      await moderateReviewByAdmin(db, actor.id, data.reviewId, data.status)
      return { ok: true as const }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const listAdminVisitorsFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    await requireLibrarianSession()
    const db = await getDb()
    return listAdminVisitors(db)
  },
)

export const recordAdminDeskCheckinFn = createServerFn({ method: 'POST' })
  .validator(
    (input: { codeOrName: string; institution: string; purpose: string }) =>
      input,
  )
  .handler(async ({ data }) => {
    try {
      await requireLibrarianSession()
      const db = await getDb()
      const res = await recordAdminDeskCheckin(db, data)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const listAdminRoomDataFn = createServerFn({ method: 'GET' })
  .validator((input?: { date?: string }) => input ?? {})
  .handler(async ({ data }) => {
    await requireLibrarianSession()
    const db = await getDb()
    return listAdminRoomData(db, data.date)
  })

export const updateBookingStatusFn = createServerFn({ method: 'POST' })
  .validator((input: { bookingId: string; status: BookingStatus }) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      await updateBookingStatusByAdmin(
        db,
        actor.id,
        data.bookingId,
        data.status,
      )
      return { ok: true as const }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const createAdminBookingFn = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      memberIdentifier: string
      roomId: string
      bookingDate: string
      startTime: string
      endTime: string
      participantsCount: number
      purpose: string
    }) => input,
  )
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await createBookingByAdmin(db, actor.id, data)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const getStockOpnameOverviewFn = createServerFn({
  method: 'GET',
}).handler(async () => {
  await requireLibrarianSession()
  const db = await getDb()
  return getStockOpnameOverview(db)
})

export const startOpnameSessionFn = createServerFn({ method: 'POST' })
  .validator((input: { sessionName: string; notes?: string }) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await startOpnameSessionByAdmin(
        db,
        actor.id,
        data.sessionName,
        data.notes,
      )
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const scanOpnameCopyFn = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      sessionId: string
      barcode: string
      verificationStatus?: 'MATCHED' | 'MISSING'
    }) => input,
  )
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await scanOpnameCopyByAdmin(
        db,
        actor.id,
        data.sessionId,
        data.barcode,
        data.verificationStatus ?? 'MATCHED',
      )
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const closeOpnameSessionFn = createServerFn({ method: 'POST' })
  .validator((input: { sessionId: string }) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const db = await getDb()
      const res = await closeOpnameSessionByAdmin(db, actor.id, data.sessionId)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof AdminActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const getAdminReportsFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    await requireLibrarianSession()
    const db = await getDb()
    return getAdminReports(db)
  },
)

export const exportReportCsvFn = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      dataset: 'sirkulasi' | 'kunjungan' | 'denda' | 'stock-opname'
    }) => input,
  )
  .handler(async ({ data }) => {
    await requireLibrarianSession()
    const db = await getDb()
    return buildCsvExport(db, data.dataset)
  })
