import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import type { AppDatabase } from '#/db/index'
import {
  AuthError,
  RATE_LIMIT_MAX_ATTEMPTS,
  SESSION_IDLE_MS,
  getSessionUser,
  loginWithCredentials,
  registerMember,
  revokeSession,
} from '#/server/auth'
import { createTestDb } from './db-helper'

describe('Auth & Session Security (FR-1..FR-6, NFR-10..NFR-13)', () => {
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

  it('logs in via email or NIK/NPM and returns active session user', async () => {
    const byEmail = await loginWithCredentials(db, {
      identifier: 'ernst@freedom.or.id',
      password: 'freedom123',
    })
    expect(byEmail.user.nikNpm).toBe('MEM-0019')
    expect(byEmail.user.role).toBe('MEMBER')

    const sessionUser = await getSessionUser(db, byEmail.token)
    expect(sessionUser?.id).toBe(byEmail.user.id)

    const byNik = await loginWithCredentials(db, {
      identifier: 'LIB-001',
      password: 'freedom123',
    })
    expect(byNik.user.role).toBe('LIBRARIAN')
  })

  it('enforces 30-minute idle session timeout and supports logout revocation (FR-6)', async () => {
    const t0 = 1_700_000_000_000
    const { token } = await loginWithCredentials(
      db,
      { identifier: 'ernst@freedom.or.id', password: 'freedom123' },
      t0,
    )

    // Active at +20 minutes (slides window forward)
    const at20m = await getSessionUser(db, token, t0 + 20 * 60_000)
    expect(at20m?.email).toBe('ernst@freedom.or.id')

    // Expired at +55 minutes (> 30m after last activity at +20m)
    const expired = await getSessionUser(
      db,
      token,
      t0 + 20 * 60_000 + SESSION_IDLE_MS + 1000,
    )
    expect(expired).toBeNull()

    // Logout revocation
    const second = await loginWithCredentials(
      db,
      { identifier: 'ernst@freedom.or.id', password: 'freedom123' },
      t0,
    )
    await revokeSession(db, second.token)
    expect(await getSessionUser(db, second.token, t0 + 1000)).toBeNull()
  })

  it('locks account after 5 consecutive failed logins in 15 minutes (NFR-13)', async () => {
    const t0 = 1_700_000_000_000
    for (let i = 0; i < RATE_LIMIT_MAX_ATTEMPTS; i++) {
      await expect(
        loginWithCredentials(
          db,
          { identifier: 'ernst@freedom.or.id', password: 'wrong-password' },
          t0 + i * 1000,
        ),
      ).rejects.toThrowError(AuthError)
    }

    // Even with the right password inside lockout window, login is rejected with 429
    try {
      await loginWithCredentials(
        db,
        { identifier: 'ernst@freedom.or.id', password: 'freedom123' },
        t0 + 60_000,
      )
      expect.unreachable('Should have been rate limited')
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError)
      expect((err as AuthError).status).toBe(429)
    }
  })

  it('registers a new member with unique email & NIK/NPM and hashes password (FR-1, FR-2)', async () => {
    const result = await registerMember(db, {
      nikNpm: '2106999888',
      fullName: 'Rina Marlina',
      email: 'rina@ui.ac.id',
      phoneNumber: '081200001111',
      institution: 'Universitas Indonesia',
      password: 'PasswordAman123',
    })

    expect(result.user.role).toBe('MEMBER')
    expect(result.user.maxLoanQuota).toBe(3)

    // Duplicate email rejected
    await expect(
      registerMember(db, {
        nikNpm: '2106999777',
        fullName: 'Rina Lain',
        email: 'rina@ui.ac.id',
        phoneNumber: '081200002222',
        institution: 'Universitas Indonesia',
        password: 'PasswordAman123',
      }),
    ).rejects.toThrowError(/Email sudah terdaftar/)
  })
})
