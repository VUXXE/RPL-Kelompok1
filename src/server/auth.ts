import bcrypt from 'bcryptjs'
import { and, eq, lt, or } from 'drizzle-orm'
import { z } from 'zod'
import type { AppDatabase, UserRole } from '#/db/index'
import { auditLogs, loginAttempts, sessions, users } from '#/db/index'

export const SESSION_COOKIE_NAME = 'pf_session'
export const SESSION_IDLE_MS = 30 * 60 * 1000 // FR-6: 30 minutes idle timeout
export const RATE_LIMIT_MAX_ATTEMPTS = 5 // NFR-13: max 5 consecutive failures
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // 15 minutes

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Masukkan Email atau NIK / NPM minimal 3 karakter'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
})

export const registerSchema = z.object({
  nikNpm: z
    .string()
    .trim()
    .min(4, 'NIK / NPM minimal 4 karakter')
    .max(50, 'NIK / NPM maksimal 50 karakter'),
  fullName: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter')
    .max(150, 'Nama lengkap maksimal 150 karakter'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Format email tidak valid')
    .max(150),
  phoneNumber: z
    .string()
    .trim()
    .min(8, 'Nomor kontak minimal 8 digit')
    .max(30, 'Nomor kontak maksimal 30 karakter'),
  institution: z
    .string()
    .trim()
    .min(2, 'Instansi atau universitas wajib diisi')
    .max(150),
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter')
    .max(100, 'Kata sandi maksimal 100 karakter'),
})

export interface PublicUser {
  id: string
  nikNpm: string
  fullName: string
  email: string
  phoneNumber: string
  institution: string
  role: UserRole
  status: 'ACTIVE' | 'SUSPENDED'
  employeeCode: string | null
  maxLoanQuota: number
  avatarUrl: string | null
}

function toPublicUser(row: typeof users.$inferSelect): PublicUser {
  return {
    id: row.id,
    nikNpm: row.nikNpm,
    fullName: row.fullName,
    email: row.email,
    phoneNumber: row.phoneNumber,
    institution: row.institution,
    role: row.role,
    status: row.status,
    employeeCode: row.employeeCode,
    maxLoanQuota: row.maxLoanQuota,
    avatarUrl: row.avatarUrl,
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10)
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash)
}

export async function createSession(
  db: AppDatabase,
  userId: string,
  nowMs = Date.now(),
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken()
  const hashedId = await sha256Hex(token)
  const now = new Date(nowMs)
  const expiresAt = new Date(nowMs + SESSION_IDLE_MS)

  await db.insert(sessions).values({
    id: hashedId,
    userId,
    lastActivityAt: now,
    expiresAt,
    createdAt: now,
  })

  return { token, expiresAt }
}

export async function getSessionUser(
  db: AppDatabase,
  rawToken: string | null | undefined,
  nowMs = Date.now(),
): Promise<PublicUser | null> {
  if (!rawToken || rawToken.length < 16) return null
  const hashedId = await sha256Hex(rawToken)

  const rows = await db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, hashedId))
    .limit(1)

  const match = rows.at(0)
  if (!match) return null

  const expiresMs = match.session.expiresAt.getTime()
  if (expiresMs <= nowMs || match.user.status !== 'ACTIVE') {
    await db.delete(sessions).where(eq(sessions.id, hashedId))
    return null
  }

  // Sliding 30-minute idle timeout (FR-6)
  const nextExpiry = new Date(nowMs + SESSION_IDLE_MS)
  await db
    .update(sessions)
    .set({
      lastActivityAt: new Date(nowMs),
      expiresAt: nextExpiry,
    })
    .where(eq(sessions.id, hashedId))

  return toPublicUser(match.user)
}

export async function revokeSession(
  db: AppDatabase,
  rawToken: string | null | undefined,
): Promise<void> {
  if (!rawToken) return
  const hashedId = await sha256Hex(rawToken)
  await db.delete(sessions).where(eq(sessions.id, hashedId))
}

function normalizeRateLimitKey(identifier: string): string {
  return `login:${identifier.trim().toLowerCase()}`
}

export async function assertNotRateLimited(
  db: AppDatabase,
  identifier: string,
  nowMs = Date.now(),
): Promise<void> {
  const key = normalizeRateLimitKey(identifier)
  const rows = await db
    .select()
    .from(loginAttempts)
    .where(eq(loginAttempts.key, key))
    .limit(1)

  const entry = rows.at(0)
  if (!entry) return

  if (entry.lockedUntil && entry.lockedUntil.getTime() > nowMs) {
    const minutesLeft = Math.ceil(
      (entry.lockedUntil.getTime() - nowMs) / 60_000,
    )
    throw new AuthError(
      `Terlalu banyak percobaan masuk gagal. Akun dikunci sementara selama ${minutesLeft} menit.`,
      429,
    )
  }

  // Reset expired window
  if (nowMs - entry.firstAttemptAt.getTime() > RATE_LIMIT_WINDOW_MS) {
    await db.delete(loginAttempts).where(eq(loginAttempts.key, key))
  }
}

export async function recordFailedAttempt(
  db: AppDatabase,
  identifier: string,
  nowMs = Date.now(),
): Promise<void> {
  const key = normalizeRateLimitKey(identifier)
  const rows = await db
    .select()
    .from(loginAttempts)
    .where(eq(loginAttempts.key, key))
    .limit(1)

  const entry = rows.at(0)
  const windowExpired =
    !entry || nowMs - entry.firstAttemptAt.getTime() > RATE_LIMIT_WINDOW_MS

  if (windowExpired) {
    await db
      .insert(loginAttempts)
      .values({
        key,
        failedCount: 1,
        firstAttemptAt: new Date(nowMs),
        lockedUntil: null,
      })
      .onConflictDoUpdate({
        target: loginAttempts.key,
        set: {
          failedCount: 1,
          firstAttemptAt: new Date(nowMs),
          lockedUntil: null,
        },
      })
    return
  }

  const nextCount = entry.failedCount + 1
  const lockedUntil =
    nextCount >= RATE_LIMIT_MAX_ATTEMPTS
      ? new Date(nowMs + RATE_LIMIT_WINDOW_MS)
      : null

  await db
    .update(loginAttempts)
    .set({
      failedCount: nextCount,
      lockedUntil,
    })
    .where(eq(loginAttempts.key, key))
}

export async function clearFailedAttempts(
  db: AppDatabase,
  identifier: string,
): Promise<void> {
  const key = normalizeRateLimitKey(identifier)
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key))
}

export class AuthError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.name = 'AuthError'
    this.status = status
  }
}

export async function loginWithCredentials(
  db: AppDatabase,
  input: z.infer<typeof loginSchema>,
  nowMs = Date.now(),
): Promise<{ user: PublicUser; token: string; expiresAt: Date }> {
  const parsed = loginSchema.parse(input)
  const normalized = parsed.identifier.trim()
  const lower = normalized.toLowerCase()

  await assertNotRateLimited(db, normalized, nowMs)

  const matchedUsers = await db
    .select()
    .from(users)
    .where(or(eq(users.email, lower), eq(users.nikNpm, normalized)))
    .limit(1)

  const user = matchedUsers.at(0)
  if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
    await recordFailedAttempt(db, normalized, nowMs)
    throw new AuthError(
      'Email / NIK-NPM atau kata sandi tidak sesuai. Periksa kembali data Anda.',
      401,
    )
  }

  if (user.status === 'SUSPENDED') {
    throw new AuthError(
      'Akun Anda sedang dinonaktifkan. Hubungi pustakawan di meja layanan.',
      403,
    )
  }

  await clearFailedAttempts(db, normalized)
  const { token, expiresAt } = await createSession(db, user.id, nowMs)

  // Clean up expired sessions for this user opportunistically
  await db
    .delete(sessions)
    .where(and(eq(sessions.userId, user.id), lt(sessions.expiresAt, new Date(nowMs))))

  return {
    user: toPublicUser(user),
    token,
    expiresAt,
  }
}

export async function registerMember(
  db: AppDatabase,
  input: z.infer<typeof registerSchema>,
  nowMs = Date.now(),
): Promise<{ user: PublicUser; token: string; expiresAt: Date }> {
  const parsed = registerSchema.parse(input)

  const existing = await db
    .select({ id: users.id, email: users.email, nikNpm: users.nikNpm })
    .from(users)
    .where(
      or(eq(users.email, parsed.email), eq(users.nikNpm, parsed.nikNpm)),
    )
    .limit(1)

  if (existing[0]) {
    if (existing[0].email === parsed.email) {
      throw new AuthError('Email sudah terdaftar pada sistem perpustakaan.', 409)
    }
    throw new AuthError(
      'NIK / NPM sudah terdaftar pada sistem perpustakaan.',
      409,
    )
  }

  const userId = `usr-${crypto.randomUUID()}`
  const passwordHash = hashPassword(parsed.password)

  await db.insert(users).values({
    id: userId,
    nikNpm: parsed.nikNpm,
    fullName: parsed.fullName,
    email: parsed.email,
    passwordHash,
    phoneNumber: parsed.phoneNumber,
    institution: parsed.institution,
    role: 'MEMBER',
    status: 'ACTIVE',
    employeeCode: null,
    maxLoanQuota: 3,
    avatarUrl: null,
    createdAt: new Date(nowMs),
  })

  await db.insert(auditLogs).values({
    id: `aud-${crypto.randomUUID()}`,
    actorId: userId,
    action: 'REGISTER_MEMBER',
    entityType: 'USER',
    entityId: userId,
    oldValue: null,
    newValue: JSON.stringify({
      nikNpm: parsed.nikNpm,
      email: parsed.email,
      institution: parsed.institution,
    }),
    createdAt: new Date(nowMs),
  })

  const createdRows = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  const created = createdRows.at(0)
  if (!created) {
    throw new AuthError('Gagal membuat akun anggota.', 500)
  }

  const { token, expiresAt } = await createSession(db, created.id, nowMs)
  return {
    user: toPublicUser(created),
    token,
    expiresAt,
  }
}
