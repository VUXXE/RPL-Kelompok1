import {
  deleteCookie,
  getCookie,
  getRequest,
  setCookie,
} from '@tanstack/react-start/server'
import { getDb } from '#/db/index'
import {
  SESSION_COOKIE_NAME,
  SESSION_IDLE_MS,
  getSessionUser
  
} from './auth'
import type {PublicUser} from './auth';

function getCookieBaseOptions() {
  let isHttps = false
  try {
    const req = getRequest()
    isHttps = new URL(req.url).protocol === 'https:'
  } catch {
    isHttps = process.env.NODE_ENV === 'production'
  }

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax' as const,
    path: '/',
  }
}

export function setSessionCookie(token: string) {
  setCookie(SESSION_COOKIE_NAME, token, {
    ...getCookieBaseOptions(),
    maxAge: Math.floor(SESSION_IDLE_MS / 1000),
  })
}

export function clearSessionCookie() {
  deleteCookie(SESSION_COOKIE_NAME, getCookieBaseOptions())
}

export function readSessionCookie(): string | null {
  return getCookie(SESSION_COOKIE_NAME) ?? null
}

export async function getCurrentSessionUser(): Promise<PublicUser | null> {
  const token = readSessionCookie()
  if (!token) return null
  const db = await getDb()
  const user = await getSessionUser(db, token)
  if (!user) {
    clearSessionCookie()
    return null
  }
  // Refresh cookie maxAge to align with 30-min sliding idle window
  setSessionCookie(token)
  return user
}
