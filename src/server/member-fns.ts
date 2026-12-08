import { createServerFn } from '@tanstack/react-start'
import type { z } from 'zod'
import { getDb } from '#/db/index'
import {
  MemberActionError,
  cancelMemberRoomBooking,
  changeMemberPassword,
  changePasswordSchema,
  createBookRequestSchema,
  createMemberBookRequest,
  createMemberRoomBooking,
  createRoomBookingSchema,
  extendMemberLoan,
  getMemberDashboard,
  getMemberRoomSchedule,
  submitMemberReview,
  submitReviewSchema,
  updateMemberProfile,
  updateProfileSchema,
} from './member'
import { getCurrentSessionUser } from './session-cookies'

async function requireMemberSession() {
  const user = await getCurrentSessionUser()
  if (!user) {
    throw new MemberActionError(
      'Sesi Anda telah berakhir. Silakan masuk kembali.',
      401,
    )
  }
  return user
}

export const getMemberDashboardFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const user = await requireMemberSession()
    const db = await getDb()
    return getMemberDashboard(db, user.id)
  },
)

export const extendMemberLoanFn = createServerFn({ method: 'POST' })
  .validator((input: { borrowId: string }) => input)
  .handler(async ({ data }) => {
    try {
      const user = await requireMemberSession()
      const db = await getDb()
      const res = await extendMemberLoan(db, user.id, data.borrowId)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof MemberActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const createBookRequestFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof createBookRequestSchema>) => input)
  .handler(async ({ data }) => {
    const parsed = createBookRequestSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data usulan buku tidak valid.',
      }
    }
    try {
      const user = await requireMemberSession()
      const db = await getDb()
      const res = await createMemberBookRequest(db, user.id, parsed.data)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof MemberActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const submitMemberReviewFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof submitReviewSchema>) => input)
  .handler(async ({ data }) => {
    const parsed = submitReviewSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data ulasan tidak valid.',
      }
    }
    try {
      const user = await requireMemberSession()
      const db = await getDb()
      const res = await submitMemberReview(db, user.id, parsed.data)
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof MemberActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const getMemberRoomScheduleFn = createServerFn({ method: 'GET' })
  .validator((input?: { date?: string }) => input ?? {})
  .handler(async ({ data }) => {
    const user = await requireMemberSession()
    const db = await getDb()
    return getMemberRoomSchedule(db, user.id, data.date)
  })

export const saveRoomBookingFn = createServerFn({ method: 'POST' })
  .validator(
    (
      input: z.infer<typeof createRoomBookingSchema> & { bookingId?: string },
    ) => input,
  )
  .handler(async ({ data }) => {
    const parsed = createRoomBookingSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data reservasi tidak valid.',
      }
    }
    try {
      const user = await requireMemberSession()
      const db = await getDb()
      const res = await createMemberRoomBooking(
        db,
        user.id,
        parsed.data,
        data.bookingId,
      )
      return { ok: true as const, ...res }
    } catch (err) {
      if (err instanceof MemberActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const cancelRoomBookingFn = createServerFn({ method: 'POST' })
  .validator((input: { bookingId: string }) => input)
  .handler(async ({ data }) => {
    try {
      const user = await requireMemberSession()
      const db = await getDb()
      await cancelMemberRoomBooking(db, user.id, data.bookingId)
      return { ok: true as const }
    } catch (err) {
      if (err instanceof MemberActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const updateMemberProfileFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof updateProfileSchema>) => input)
  .handler(async ({ data }) => {
    const parsed = updateProfileSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.',
      }
    }
    try {
      const user = await requireMemberSession()
      const db = await getDb()
      const updated = await updateMemberProfile(db, user.id, parsed.data)
      return { ok: true as const, user: updated }
    } catch (err) {
      if (err instanceof MemberActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })

export const changeMemberPasswordFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof changePasswordSchema>) => input)
  .handler(async ({ data }) => {
    const parsed = changePasswordSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false as const,
        error:
          parsed.error.issues[0]?.message ?? 'Data kata sandi tidak valid.',
      }
    }
    try {
      const user = await requireMemberSession()
      const db = await getDb()
      await changeMemberPassword(db, user.id, parsed.data)
      return { ok: true as const }
    } catch (err) {
      if (err instanceof MemberActionError) {
        return { ok: false as const, error: err.message }
      }
      throw err
    }
  })
