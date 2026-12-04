import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { FastifyRequest } from 'fastify'
import { db, uid } from './db.ts'

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored || !stored.includes(':')) return false
  const [salt, hex] = stored.split(':')
  const derived = scryptSync(password, salt, 64)
  const expected = Buffer.from(hex, 'hex')
  return derived.length === expected.length && timingSafeEqual(derived, expected)
}

export interface AuthContext {
  token: string
  account: {
    id: string
    username: string
    email: string | null
    role: 'admin' | 'user'
  }
  characterId: string | null
}

export function createSession(accountId: string, characterId: string | null = null): string {
  const token = `sl_${randomBytes(32).toString('hex')}`
  const now = new Date()
  const expires = new Date(now.getTime() + 60 * 86_400_000) // 60 gün
  db.prepare('INSERT INTO sessions (token, account_id, character_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(
    token,
    accountId,
    characterId,
    now.toISOString(),
    expires.toISOString(),
  )
  return token
}

export function extractToken(req: FastifyRequest): string | null {
  const auth = req.headers.authorization
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7).trim()
  const query = req.query as { token?: string } | undefined
  if (query?.token) return query.token
  return null
}

export function getAuth(req: FastifyRequest): AuthContext | null {
  const token = extractToken(req)
  if (!token) return null
  const row = db
    .prepare(
      `SELECT s.token, s.character_id, s.expires_at, a.id as account_id, a.username, a.email, a.role
       FROM sessions s
       JOIN accounts a ON a.id = s.account_id
       WHERE s.token = ?`,
    )
    .get(token) as
    | {
        token: string
        character_id: string | null
        expires_at: string
        account_id: string
        username: string
        email: string | null
        role: 'admin' | 'user'
      }
    | undefined

  if (!row) return null
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    return null
  }

  return {
    token: row.token,
    account: {
      id: row.account_id,
      username: row.username,
      email: row.email,
      role: row.role,
    },
    characterId: row.character_id,
  }
}

export class HttpError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly meta?: Record<string, unknown>

  constructor(statusCode: number, code: string, message: string, meta?: Record<string, unknown>) {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.meta = meta
  }
}

export function requireAccount(req: FastifyRequest): AuthContext {
  const ctx = getAuth(req)
  if (!ctx) throw new HttpError(401, 'NOT_AUTHENTICATED', 'Devam etmek için giriş yapmalısın.')
  return ctx
}

export function requireCharacter(req: FastifyRequest): AuthContext & { characterId: string } {
  const ctx = requireAccount(req)
  if (!ctx.characterId) throw new HttpError(401, 'NOT_AUTHENTICATED', 'Önce bir karakter seçmelisin.')
  const exists = db.prepare('SELECT 1 FROM characters WHERE id = ? AND account_id = ?').get(ctx.characterId, ctx.account.id)
  if (!exists) throw new HttpError(401, 'NOT_AUTHENTICATED', 'Seçili karakter bulunamadı.')
  return ctx as AuthContext & { characterId: string }
}

export function requireAdmin(req: FastifyRequest): AuthContext {
  const ctx = requireAccount(req)
  if (ctx.account.role !== 'admin') {
    throw new HttpError(403, 'FORBIDDEN', 'Bu işlem yalnızca yöneticiler (Admin) içindir.')
  }
  return ctx
}

export function countAccounts(): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM accounts').get() as { cnt: number }
  return row.cnt
}

export function createAccountRecord(params: { username: string; email?: string | null; password?: string | null; gtawUserId?: string | null }) {
  const isFirst = countAccounts() === 0
  const role: 'admin' | 'user' = isFirst ? 'admin' : 'user'
  const id = uid('acc')
  const now = new Date().toISOString()
  const pwHash = params.password ? hashPassword(params.password) : null
  db.prepare(
    'INSERT INTO accounts (id, username, email, password_hash, gtaw_user_id, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(id, params.username.trim(), params.email?.trim() || null, pwHash, params.gtawUserId ?? null, role, now)
  return { id, username: params.username.trim(), email: params.email?.trim() || null, role }
}
