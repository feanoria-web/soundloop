import type { FastifyInstance } from 'fastify'
import { GTAW_CONFIG, HAS_GTAW_OAUTH } from '../config.ts'
import {
  countAccounts,
  createAccountRecord,
  createSession,
  getAuth,
  HttpError,
  requireAccount,
  verifyPassword,
} from '../auth.ts'
import { db, getSettings, parseJson, uid } from '../db.ts'
import { DEFAULT_PALETTE, resolvePlanForCharacter, type CharacterRow, type Palette } from '../serializers.ts'

function mapCharacterSummary(row: CharacterRow) {
  const plan = resolvePlanForCharacter(row.plan_id)
  const artist = row.artist_id
    ? (db.prepare('SELECT name FROM artists WHERE id = ?').get(row.artist_id) as { name: string } | undefined)
    : undefined
  return {
    id: row.id,
    name: row.name,
    district: row.district,
    bio: row.bio,
    avatarUrl: row.avatar_url ?? undefined,
    palette: parseJson<Palette>(row.palette_json, DEFAULT_PALETTE),
    planName: plan.name,
    isPremium: plan.priceMonthly > 0,
    artistName: artist?.name ?? null,
    balance: row.balance,
  }
}

function listAccountCharacters(accountId: string) {
  const rows = db.prepare('SELECT * FROM characters WHERE account_id = ? ORDER BY created_at ASC').all(accountId) as unknown as CharacterRow[]
  return rows.map(mapCharacterSummary)
}

export async function registerAuthRoutes(app: FastifyInstance) {
  app.get('/api/auth/status', async (req) => {
    const auth = getAuth(req)
    return {
      hasAnyAccount: countAccounts() > 0,
      gtawEnabled: HAS_GTAW_OAUTH,
      session: auth
        ? {
            account: auth.account,
            characterId: auth.characterId,
          }
        : null,
    }
  })

  app.post('/api/auth/register', async (req) => {
    const body = (req.body ?? {}) as { username?: string; email?: string; password?: string }
    const username = (body.username ?? '').trim()
    const email = (body.email ?? '').trim() || null
    const password = body.password ?? ''

    if (username.length < 3 || username.length > 32) {
      throw new HttpError(400, 'VALIDATION', 'Kullanıcı adı 3–32 karakter arasında olmalı.')
    }
    if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
      throw new HttpError(400, 'VALIDATION', 'Kullanıcı adında yalnızca harf, rakam, nokta, tire ve alt çizgi kullanılabilir.')
    }
    if (password.length < 6) {
      throw new HttpError(400, 'VALIDATION', 'Şifre en az 6 karakter olmalı.')
    }

    const existingUser = db.prepare('SELECT id FROM accounts WHERE username = ?').get(username)
    if (existingUser) throw new HttpError(400, 'VALIDATION', 'Bu kullanıcı adı zaten alınmış.')
    if (email) {
      const existingEmail = db.prepare('SELECT id FROM accounts WHERE email = ?').get(email)
      if (existingEmail) throw new HttpError(400, 'VALIDATION', 'Bu e-posta adresi zaten kayıtlı.')
    }

    const account = createAccountRecord({ username, email, password })
    const token = createSession(account.id, null)
    return {
      token,
      session: { account, characterId: null },
      characters: [],
    }
  })

  app.post('/api/auth/login', async (req) => {
    const body = (req.body ?? {}) as { username?: string; password?: string }
    const identifier = (body.username ?? '').trim()
    const password = body.password ?? ''

    if (!identifier || !password) {
      throw new HttpError(400, 'VALIDATION', 'Kullanıcı adı ve şifre gerekli.')
    }

    const row = db
      .prepare('SELECT id, username, email, password_hash, role FROM accounts WHERE username = ? OR email = ?')
      .get(identifier, identifier) as
      | { id: string; username: string; email: string | null; password_hash: string | null; role: 'admin' | 'user' }
      | undefined

    if (!row || !verifyPassword(password, row.password_hash)) {
      throw new HttpError(401, 'VALIDATION', 'Kullanıcı adı veya şifre hatalı.')
    }

    const characters = listAccountCharacters(row.id)
    const autoCharId = characters.length === 1 ? characters[0].id : null
    const token = createSession(row.id, autoCharId)

    return {
      token,
      session: {
        account: { id: row.id, username: row.username, email: row.email, role: row.role },
        characterId: autoCharId,
      },
      characters,
    }
  })

  app.post('/api/auth/logout', async (req, reply) => {
    const auth = getAuth(req)
    if (auth) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(auth.token)
    }
    return reply.code(204).send()
  })

  app.get('/api/auth/characters', async (req) => {
    const auth = requireAccount(req)
    return listAccountCharacters(auth.account.id)
  })

  app.post('/api/auth/characters', async (req) => {
    const auth = requireAccount(req)
    const body = (req.body ?? {}) as {
      name?: string
      district?: string
      bio?: string
      avatarUrl?: string | null
      palette?: Palette
    }
    const name = (body.name ?? '').trim()
    if (name.length < 2 || name.length > 48) {
      throw new HttpError(400, 'VALIDATION', 'Karakter adı 2–48 karakter arasında olmalı.')
    }
    const count = (db.prepare('SELECT COUNT(*) as cnt FROM characters WHERE account_id = ?').get(auth.account.id) as { cnt: number }).cnt
    if (count >= 10) {
      throw new HttpError(400, 'VALIDATION', 'Bir hesapta en fazla 10 karakter oluşturabilirsin.')
    }

    const id = uid('chr')
    const settings = getSettings()
    const palette: Palette =
      Array.isArray(body.palette) && body.palette.length === 3 ? body.palette : DEFAULT_PALETTE

    db.prepare(
      `INSERT INTO characters (id, account_id, name, district, bio, avatar_url, palette_json, balance, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      auth.account.id,
      name,
      (body.district ?? '').trim().slice(0, 48),
      (body.bio ?? '').trim().slice(0, 280),
      body.avatarUrl?.trim() || null,
      JSON.stringify(palette),
      settings.startingBalance,
      new Date().toISOString(),
    )

    const row = db.prepare('SELECT * FROM characters WHERE id = ?').get(id) as unknown as CharacterRow
    return mapCharacterSummary(row)
  })

  app.patch('/api/auth/characters/:id', async (req) => {
    const auth = requireAccount(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM characters WHERE id = ? AND account_id = ?').get(id, auth.account.id) as CharacterRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Karakter bulunamadı.')

    const body = (req.body ?? {}) as {
      name?: string
      district?: string
      bio?: string
      avatarUrl?: string | null
      palette?: Palette
    }

    const name = body.name !== undefined ? body.name.trim() : row.name
    if (name.length < 2 || name.length > 48) {
      throw new HttpError(400, 'VALIDATION', 'Karakter adı 2–48 karakter arasında olmalı.')
    }
    const district = body.district !== undefined ? body.district.trim().slice(0, 48) : row.district
    const bio = body.bio !== undefined ? body.bio.trim().slice(0, 280) : row.bio
    const avatarUrl = body.avatarUrl !== undefined ? body.avatarUrl?.trim() || null : row.avatar_url
    const paletteJson =
      Array.isArray(body.palette) && body.palette.length === 3 ? JSON.stringify(body.palette) : row.palette_json

    db.prepare('UPDATE characters SET name = ?, district = ?, bio = ?, avatar_url = ?, palette_json = ? WHERE id = ?').run(
      name,
      district,
      bio,
      avatarUrl,
      paletteJson,
      id,
    )

    // Sahibi olunan listelerin owner_name bilgisini de güncelle
    if (name !== row.name) {
      db.prepare('UPDATE playlists SET owner_name = ? WHERE owner_id = ? AND editorial = 0').run(name, id)
    }

    const updated = db.prepare('SELECT * FROM characters WHERE id = ?').get(id) as unknown as CharacterRow
    return mapCharacterSummary(updated)
  })

  app.delete('/api/auth/characters/:id', async (req, reply) => {
    const auth = requireAccount(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT id FROM characters WHERE id = ? AND account_id = ?').get(id, auth.account.id)
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Karakter bulunamadı.')

    db.prepare('UPDATE sessions SET character_id = NULL WHERE character_id = ?').run(id)
    db.prepare('DELETE FROM playlists WHERE owner_id = ? AND editorial = 0').run(id)
    db.prepare('DELETE FROM characters WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  app.post('/api/auth/select-character', async (req) => {
    const auth = requireAccount(req)
    const { characterId } = (req.body ?? {}) as { characterId?: string }
    if (!characterId) throw new HttpError(400, 'VALIDATION', 'Karakter seçilmedi.')
    const row = db.prepare('SELECT id FROM characters WHERE id = ? AND account_id = ?').get(characterId, auth.account.id)
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Karakter bulunamadı.')

    db.prepare('UPDATE sessions SET character_id = ? WHERE token = ?').run(characterId, auth.token)
    return {
      account: auth.account,
      characterId,
    }
  })

  app.post('/api/auth/clear-character', async (req) => {
    const auth = requireAccount(req)
    db.prepare('UPDATE sessions SET character_id = NULL WHERE token = ?').run(auth.token)
    return {
      account: auth.account,
      characterId: null,
    }
  })

  /* ---------- GTA World UCP OAuth 2.0 ---------- */

  app.get('/api/auth/gtaw/start', async (_req, reply) => {
    if (!HAS_GTAW_OAUTH) {
      throw new HttpError(400, 'VALIDATION', 'GTA World OAuth yapılandırılmamış (.env dosyasındaki GTAW_* ayarlarını kontrol edin).')
    }
    const url = new URL(GTAW_CONFIG.authorizeUrl)
    url.searchParams.set('client_id', GTAW_CONFIG.clientId)
    url.searchParams.set('redirect_uri', GTAW_CONFIG.redirectUri)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', '')
    return reply.redirect(url.toString())
  })

  app.get('/api/auth/gtaw/callback', async (req, reply) => {
    if (!HAS_GTAW_OAUTH) {
      return reply.redirect('/giris?error=gtaw_not_configured')
    }
    const { code } = req.query as { code?: string }
    if (!code) {
      return reply.redirect('/giris?error=missing_code')
    }

    try {
      const tokenRes = await fetch(GTAW_CONFIG.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: GTAW_CONFIG.clientId,
          client_secret: GTAW_CONFIG.clientSecret,
          redirect_uri: GTAW_CONFIG.redirectUri,
          code,
        }),
      })

      if (!tokenRes.ok) return reply.redirect('/giris?error=token_exchange_failed')
      const tokenJson = (await tokenRes.json()) as { access_token?: string }
      if (!tokenJson.access_token) return reply.redirect('/giris?error=missing_access_token')

      const userRes = await fetch(GTAW_CONFIG.userUrl, {
        headers: { Authorization: `Bearer ${tokenJson.access_token}`, Accept: 'application/json' },
      })
      if (!userRes.ok) return reply.redirect('/giris?error=user_fetch_failed')

      const rawUser = (await userRes.json()) as {
        user?: { id?: string | number; username?: string; character?: Array<{ id: string | number; firstname?: string; lastname?: string }> }
        id?: string | number
        username?: string
        characters?: Array<{ id: string | number; firstname?: string; lastname?: string; name?: string }>
      }

      const u = rawUser.user ?? rawUser
      const gtawId = String(u.id ?? '')
      const username = String(u.username ?? `gtaw_${gtawId}`)
      if (!gtawId) return reply.redirect('/giris?error=invalid_gtaw_user')

      let acc = db.prepare('SELECT id, username, email, role FROM accounts WHERE gtaw_user_id = ?').get(gtawId) as
        | { id: string; username: string; email: string | null; role: 'admin' | 'user' }
        | undefined

      if (!acc) {
        let candidateName = username.replace(/[^a-zA-Z0-9_.-]/g, '_')
        if (db.prepare('SELECT 1 FROM accounts WHERE username = ?').get(candidateName)) {
          candidateName = `${candidateName}_${gtawId}`
        }
        acc = createAccountRecord({ username: candidateName, gtawUserId: gtawId })
      }

      const rawChars = rawUser.user?.character ?? rawUser.characters ?? []
      const settings = getSettings()
      for (const rc of rawChars) {
        const rcObj = rc as { id: string | number; firstname?: string; lastname?: string; name?: string }
        const gcid = String(rcObj.id)
        const fullName = (rcObj.name ? String(rcObj.name) : `${rcObj.firstname ?? ''} ${rcObj.lastname ?? ''}`).trim() || `Karakter ${gcid}`
        const existing = db.prepare('SELECT id FROM characters WHERE account_id = ? AND gtaw_char_id = ?').get(acc.id, gcid)
        if (!existing) {
          db.prepare(
            `INSERT INTO characters (id, account_id, gtaw_char_id, name, district, bio, palette_json, balance, created_at)
             VALUES (?, ?, ?, ?, 'Los Santos', '', ?, ?, ?)`,
          ).run(uid('chr'), acc.id, gcid, fullName, JSON.stringify(DEFAULT_PALETTE), settings.startingBalance, new Date().toISOString())
        }
      }

      const token = createSession(acc.id, null)
      return reply.redirect(`/giris?oauth_token=${encodeURIComponent(token)}`)
    } catch {
      return reply.redirect('/giris?error=gtaw_exception')
    }
  })
}
