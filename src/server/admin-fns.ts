import { createServerFn } from '@tanstack/react-start'
import type { z } from 'zod'
import { getDb } from '#/db/index'
import {
  AdminActionError,
  addBookCopyByAdmin,
  addCopySchema,
  assertLibrarianSessionUser,
  buildCsvExport,
  closeOpnameSessionByAdmin,
  closeOpnameSessionSchema,
  createAdminBookingSchema,
  createAdminMemberSchema,
  createBookingByAdmin,
  createCollectionByAdmin,
  createCollectionSchema,
  createMemberByAdmin,
  curateRequestByAdmin,
  curateRequestSchema,
  dashboardRangeSchema,
  deskCheckinSchema,
  exportCsvDatasetSchema,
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
  moderateReviewSchema,
  processBorrowByAdmin,
  processBorrowSchema,
  processReturnByAdmin,
  processReturnSchema,
  recordAdminDeskCheckin,
  scanOpnameCopyByAdmin,
  scanOpnameCopySchema,
  setMemberStatusByAdmin,
  setMemberStatusSchema,
  startOpnameSessionByAdmin,
  startOpnameSessionSchema,
  updateBookingStatusByAdmin,
  updateBookingStatusSchema,
  updateCopyStatusByAdmin,
  updateCopyStatusSchema,
  verifyFinePaidByAdmin,
  verifyFinePaidSchema,
} from './admin'
import { getCurrentSessionUser } from './session-cookies'

async function requireLibrarianSession() {
  const user = await getCurrentSessionUser()
  return assertLibrarianSessionUser(user)
}

export const getAdminDashboardFn = createServerFn({ method: 'GET' })
  .validator((input?: { rangeDays?: 1 | 7 | 30 }) => input ?? {})
  .handler(async ({ data }) => {
    await requireLibrarianSession()
    const parsed = dashboardRangeSchema.safeParse(data)
    const rangeDays = parsed.success ? parsed.data.rangeDays : 7
    const db = await getDb()
    return getAdminDashboard(db, rangeDays)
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
    try {
      const actor = await requireLibrarianSession()
      const parsed = createAdminMemberSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'Data anggota tidak valid.',
        }
      }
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
  .validator((input: z.infer<typeof setMemberStatusSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = setMemberStatusSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'Data status anggota tidak valid.',
        }
      }
      const db = await getDb()
      const res = await setMemberStatusByAdmin(
        db,
        actor.id,
        parsed.data.memberIds,
        parsed.data.status,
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
    try {
      const actor = await requireLibrarianSession()
      const parsed = createCollectionSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'Data koleksi tidak valid.',
        }
      }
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
    try {
      const actor = await requireLibrarianSession()
      const parsed = addCopySchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'Data eksemplar tidak valid.',
        }
      }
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
  .validator((input: z.infer<typeof updateCopyStatusSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = updateCopyStatusSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ??
            'Status eksemplar tidak valid.',
        }
      }
      const db = await getDb()
      await updateCopyStatusByAdmin(
        db,
        actor.id,
        parsed.data.copyId,
        parsed.data.status,
      )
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
  .validator((input: z.infer<typeof processBorrowSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = processBorrowSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ??
            'Data peminjaman tidak valid.',
        }
      }
      const db = await getDb()
      const res = await processBorrowByAdmin(
        db,
        actor.id,
        parsed.data.memberIdentifier,
        parsed.data.barcode,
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
  .validator((input: z.infer<typeof processReturnSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = processReturnSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ??
            'Data pengembalian tidak valid.',
        }
      }
      const db = await getDb()
      const res = await processReturnByAdmin(
        db,
        actor.id,
        parsed.data.barcodeOrBorrowId,
        parsed.data.payImmediately,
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
  .validator((input: z.infer<typeof verifyFinePaidSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = verifyFinePaidSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error: parsed.error.issues[0]?.message ?? 'ID denda tidak valid.',
        }
      }
      const db = await getDb()
      await verifyFinePaidByAdmin(db, actor.id, parsed.data.fineId)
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
  .validator((input: z.infer<typeof curateRequestSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = curateRequestSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error: parsed.error.issues[0]?.message ?? 'Data kurasi tidak valid.',
        }
      }
      const db = await getDb()
      await curateRequestByAdmin(
        db,
        actor.id,
        parsed.data.requestId,
        parsed.data.status,
        parsed.data.adminNote,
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
  .validator((input: z.infer<typeof moderateReviewSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = moderateReviewSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'Data moderasi tidak valid.',
        }
      }
      const db = await getDb()
      await moderateReviewByAdmin(
        db,
        actor.id,
        parsed.data.reviewId,
        parsed.data.status,
      )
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
  .validator((input: z.infer<typeof deskCheckinSchema>) => input)
  .handler(async ({ data }) => {
    try {
      await requireLibrarianSession()
      const parsed = deskCheckinSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'Data presensi tidak valid.',
        }
      }
      const db = await getDb()
      const res = await recordAdminDeskCheckin(db, parsed.data)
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
    const safeDate =
      typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
        ? data.date
        : undefined
    return listAdminRoomData(db, safeDate)
  })

export const updateBookingStatusFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof updateBookingStatusSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = updateBookingStatusSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ??
            'Status booking ruang tidak valid.',
        }
      }
      const db = await getDb()
      await updateBookingStatusByAdmin(
        db,
        actor.id,
        parsed.data.bookingId,
        parsed.data.status,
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
  .validator((input: z.infer<typeof createAdminBookingSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = createAdminBookingSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ??
            'Data booking ruang tidak valid.',
        }
      }
      const db = await getDb()
      const res = await createBookingByAdmin(db, actor.id, parsed.data)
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
  .validator((input: z.infer<typeof startOpnameSessionSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = startOpnameSessionSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'Data sesi audit tidak valid.',
        }
      }
      const db = await getDb()
      const res = await startOpnameSessionByAdmin(
        db,
        actor.id,
        parsed.data.sessionName,
        parsed.data.notes,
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
  .validator((input: z.infer<typeof scanOpnameCopySchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = scanOpnameCopySchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ??
            'Data pemindaian audit tidak valid.',
        }
      }
      const db = await getDb()
      const res = await scanOpnameCopyByAdmin(
        db,
        actor.id,
        parsed.data.sessionId,
        parsed.data.barcode,
        parsed.data.verificationStatus,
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
  .validator((input: z.infer<typeof closeOpnameSessionSchema>) => input)
  .handler(async ({ data }) => {
    try {
      const actor = await requireLibrarianSession()
      const parsed = closeOpnameSessionSchema.safeParse(data)
      if (!parsed.success) {
        return {
          ok: false as const,
          error:
            parsed.error.issues[0]?.message ?? 'ID sesi audit tidak valid.',
        }
      }
      const db = await getDb()
      const res = await closeOpnameSessionByAdmin(
        db,
        actor.id,
        parsed.data.sessionId,
      )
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
  .validator((input: z.infer<typeof exportCsvDatasetSchema>) => input)
  .handler(async ({ data }) => {
    await requireLibrarianSession()
    const parsed = exportCsvDatasetSchema.safeParse(data)
    if (!parsed.success) {
      throw new AdminActionError('Jenis dataset ekspor CSV tidak valid.', 400)
    }
    const db = await getDb()
    return buildCsvExport(db, parsed.data.dataset)
  })
