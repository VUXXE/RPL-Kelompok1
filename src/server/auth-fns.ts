import { createServerFn } from '@tanstack/react-start'
import type { z } from 'zod'
import { getDb } from '#/db/index'
import {
  AuthError,
  loginSchema,
  loginWithCredentials,
  registerMember,
  registerSchema,
  revokeSession
  
} from './auth'
import type {PublicUser} from './auth';
import {
  clearSessionCookie,
  getCurrentSessionUser,
  readSessionCookie,
  setSessionCookie,
} from './session-cookies'

export type AuthActionResult =
  | { ok: true; user: PublicUser }
  | { ok: false; error: string }

export const getCurrentUserFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    return getCurrentSessionUser()
  },
)

export const loginFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof loginSchema>) => input)
  .handler(async ({ data }): Promise<AuthActionResult> => {
    const parsed = loginSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Data login tidak valid.',
      }
    }

    try {
      const db = await getDb()
      const { user, token } = await loginWithCredentials(db, parsed.data)
      setSessionCookie(token)
      return { ok: true, user }
    } catch (err) {
      if (err instanceof AuthError) {
        return { ok: false, error: err.message }
      }
      throw err
    }
  })

export const registerFn = createServerFn({ method: 'POST' })
  .validator((input: z.infer<typeof registerSchema>) => input)
  .handler(async ({ data }): Promise<AuthActionResult> => {
    const parsed = registerSchema.safeParse(data)
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Data registrasi tidak valid.',
      }
    }

    try {
      const db = await getDb()
      const { user, token } = await registerMember(db, parsed.data)
      setSessionCookie(token)
      return { ok: true, user }
    } catch (err) {
      if (err instanceof AuthError) {
        return { ok: false, error: err.message }
      }
      throw err
    }
  })

export const logoutFn = createServerFn({ method: 'POST' }).handler(async () => {
  const token = readSessionCookie()
  if (token) {
    const db = await getDb()
    await revokeSession(db, token)
  }
  clearSessionCookie()
  return { ok: true }
})
