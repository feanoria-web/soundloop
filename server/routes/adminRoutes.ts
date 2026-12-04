import type { FastifyInstance } from 'fastify'
import { HttpError, requireAdmin } from '../auth.ts'
import { db, getSettings, parseJson, saveSettings, uid, uniqueSlug } from '../db.ts'
import {
  buildArtistDTO,
  buildGenreDTO,
  buildLabelDTO,
  buildPlanDTO,
  buildPlaylistDTO,
  buildReleaseDTO,
  buildStationDTO,
  buildTrackDTO,
  DEFAULT_PALETTE,
  getGenreMap,
  type ArtistRow,
  type CharacterRow,
  type GenreRow,
  type LabelRow,
  type Palette,
  type PlanRow,
  type PlaylistRow,
  type ReleaseRow,
  type StationRow,
  type TrackRow,
} from '../serializers.ts'
import { countActiveJamRooms } from '../ws.ts'

const STARTER_GENRES: Array<{ id: string; name: string; blurb: string; palette: Palette }> = [
  { id: 'pop', name: 'Pop', blurb: 'Şehrin radyo hitleri ve parlak melodiler.', palette: ['#ff4f7b', '#ffd166', '#261224'] },
  { id: 'hiphop', name: 'Hip-Hop', blurb: 'Davis ve Forum Drive sokaklarından ritimler.', palette: ['#22c55e', '#f59e0b', '#0d1912'] },
  { id: 'trap', name: 'Trap', blurb: 'Derin 808 baslar ve gece enerjisi.', palette: ['#a855f7', '#ec4899', '#170d24'] },
  { id: 'rnb', name: 'R&B ve Soul', blurb: 'Yumuşak vokaller ve gece yarısı akışı.', palette: ['#38bdf8', '#818cf8', '#0e1729'] },
  { id: 'elektronik', name: 'Elektronik', blurb: 'Kulüp setleri ve kesintisiz dans.', palette: ['#2dd4bf', '#3b82f6', '#0a1c20'] },
  { id: 'synthwave', name: 'Synthwave', blurb: 'Neon otoyollar ve analog sentezleyiciler.', palette: ['#f43f5e', '#8b5cf6', '#160b24'] },
  { id: 'rock', name: 'Rock', blurb: 'Yüksek gitarlar ve sahne enerjisi.', palette: ['#ef4444', '#f97316', '#210f0d'] },
  { id: 'indie', name: 'Indie', blurb: 'Bağımsız sahneden samimi kayıtlar.', palette: ['#facc15', '#14b8a6', '#1b1d12'] },
  { id: 'lofi', name: 'Lo-Fi', blurb: 'Odaklanma, ders ve sakin geceler için.', palette: ['#fbbf24', '#60a5fa', '#1a1c26'] },
  { id: 'caz', name: 'Caz', blurb: 'Gece kulüplerinden doğaçlama tınılar.', palette: ['#d97706', '#9333ea', '#1e1410'] },
  { id: 'country', name: 'Country ve Folk', blurb: 'Blaine County yollarından akustik hikayeler.', palette: ['#eab308', '#84cc16', '#1f1a10'] },
  { id: 'arabesk', name: 'Arabesk', blurb: 'Şehir uyurken içli melodiler.', palette: ['#fb7185', '#e11d48', '#220c14'] },
]

const STARTER_PLANS: Array<{
  id: string
  name: string
  priceMonthly: number
  tagline: string
  playlistLimit: number
  ads: boolean
  eq: boolean
  isDefault: boolean
  requirement?: string
  highlights: string[]
}> = [
  {
    id: 'free',
    name: 'Ücretsiz',
    priceMonthly: 0,
    tagline: 'Hemen dinlemeye başla.',
    playlistLimit: 3,
    ads: true,
    eq: false,
    isDefault: true,
    highlights: ['Tüm katalog ve canlı radyo', 'Senkron sözler ve Jam oturumları', '3 çalma listesi', 'Şarkı aralarında kısa sesli reklam'],
  },
  {
    id: 'premium',
    name: 'Premium',
    priceMonthly: 2500,
    tagline: 'Reklamsız dinle, 16 EQ ön ayarını aç ve 25 liste oluştur.',
    playlistLimit: 25,
    ads: false,
    eq: true,
    isDefault: false,
    highlights: ['Kesintisiz, reklamsız dinleme', '16 EQ ön ayarı ve 5 bant özel ekolayzır', '25 çalma listesi', 'Profilde altın Premium rozeti'],
  },
  {
    id: 'student',
    name: 'Öğrenci',
    priceMonthly: 1250,
    tagline: "Premium'un tüm ayrıcalıkları, öğrenci indirimiyle.",
    playlistLimit: 25,
    ads: false,
    eq: true,
    isDefault: false,
    requirement: 'Öğrenci kimliği doğrulaması',
    highlights: ["Premium'daki her şey", 'Yarı fiyatına abonelik', '16 EQ ön ayarı ve reklamsız akış'],
  },
]

export async function registerAdminRoutes(app: FastifyInstance) {
  app.get('/api/admin/overview', async (req) => {
    requireAdmin(req)
    const genreMap = getGenreMap()

    const counts = {
      accounts: (db.prepare('SELECT COUNT(*) as c FROM accounts').get() as { c: number }).c,
      characters: (db.prepare('SELECT COUNT(*) as c FROM characters').get() as { c: number }).c,
      artists: (db.prepare('SELECT COUNT(*) as c FROM artists').get() as { c: number }).c,
      releases: (db.prepare('SELECT COUNT(*) as c FROM releases').get() as { c: number }).c,
      tracks: (db.prepare('SELECT COUNT(*) as c FROM tracks').get() as { c: number }).c,
      plays: ((db.prepare('SELECT COALESCE(SUM(plays), 0) as c FROM tracks').get() as { c: number }).c) || 0,
      stations: (db.prepare('SELECT COUNT(*) as c FROM stations').get() as { c: number }).c,
      activeJams: countActiveJamRooms(),
    }

    const applications = (
      db
        .prepare(
          `SELECT ap.*, c.name as character_name
           FROM artist_applications ap
           JOIN characters c ON c.id = ap.character_id
           ORDER BY CASE WHEN ap.status = 'pending' THEN 0 ELSE 1 END, ap.submitted_at DESC`,
        )
        .all() as Array<{
          id: string
          character_id: string
          character_name: string
          stage_name: string
          genre_id: string | null
          district: string
          bio: string
          label_id: string | null
          sample_url: string
          avatar_url: string | null
          status: 'pending' | 'approved' | 'rejected'
          admin_note: string | null
          submitted_at: string
        }>
    ).map((a) => ({
      id: a.id,
      characterId: a.character_id,
      characterName: a.character_name,
      stageName: a.stage_name,
      genreId: a.genre_id,
      district: a.district,
      bio: a.bio,
      labelId: a.label_id,
      sampleUrl: a.sample_url,
      avatarUrl: a.avatar_url ?? undefined,
      status: a.status,
      adminNote: a.admin_note ?? undefined,
      submittedAt: a.submitted_at,
    }))

    const allReleaseRows = db.prepare('SELECT * FROM releases ORDER BY created_at DESC').all() as unknown as ReleaseRow[]
    const releases = allReleaseRows.map((r) => {
      const dto = buildReleaseDTO(r)
      const trs = (db.prepare('SELECT * FROM tracks WHERE release_id = ? ORDER BY track_number ASC').all(r.id) as unknown as TrackRow[])
        .map((t) => buildTrackDTO(t, r))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
      return { ...dto, rawStatus: r.status, tracks: trs }
    })

    const featured = (
      db.prepare('SELECT * FROM featured_items ORDER BY sort_order ASC').all() as Array<{
        id: string
        release_id: string
        headline: string
        blurb: string
        sort_order: number
      }>
    ).map((f) => {
      const r = db.prepare('SELECT * FROM releases WHERE id = ?').get(f.release_id) as ReleaseRow | undefined
      return {
        id: f.id,
        releaseId: f.release_id,
        headline: f.headline,
        blurb: f.blurb,
        sortOrder: f.sort_order,
        release: r ? buildReleaseDTO(r) : null,
      }
    })

    const editorialPlaylists = (
      db.prepare('SELECT * FROM playlists WHERE editorial = 1 ORDER BY updated_at DESC').all() as unknown as PlaylistRow[]
    ).map(buildPlaylistDTO)

    const genres = (db.prepare('SELECT * FROM genres ORDER BY sort_order ASC, name ASC').all() as unknown as GenreRow[]).map(buildGenreDTO)
    const labels = (db.prepare('SELECT * FROM labels ORDER BY name ASC').all() as unknown as LabelRow[]).map(buildLabelDTO)
    const stations = (db.prepare('SELECT * FROM stations ORDER BY CAST(frequency AS REAL) ASC').all() as unknown as StationRow[]).map(
      (s) => buildStationDTO(s, genreMap),
    )
    const plans = (db.prepare('SELECT * FROM plans ORDER BY sort_order ASC, price_monthly ASC').all() as unknown as PlanRow[]).map(buildPlanDTO)
    const ads = (
      db.prepare('SELECT * FROM ads ORDER BY id DESC').all() as Array<{
        id: string
        sponsor: string
        line: string
        audio_url: string | null
        cover_url: string | null
        duration_sec: number
        palette_json: string
        active: number
      }>
    ).map((ad) => ({
      id: ad.id,
      sponsor: ad.sponsor,
      line: ad.line,
      audioUrl: ad.audio_url ?? undefined,
      coverUrl: ad.cover_url ?? undefined,
      durationSec: ad.duration_sec,
      palette: parseJson<Palette>(ad.palette_json, DEFAULT_PALETTE),
      active: Boolean(ad.active),
    }))

    const artists = (db.prepare('SELECT * FROM artists ORDER BY created_at DESC').all() as unknown as ArtistRow[]).map((a) =>
      buildArtistDTO(a, genreMap),
    )

    const allTracks = (db.prepare('SELECT * FROM tracks ORDER BY created_at DESC LIMIT 200').all() as unknown as TrackRow[])
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))

    return {
      counts,
      settings: getSettings(),
      applications,
      releases,
      featured,
      editorialPlaylists,
      genres,
      labels,
      stations,
      plans,
      ads,
      artists,
      tracks: allTracks,
    }
  })

  app.patch('/api/admin/settings', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as { requireReleaseReview?: boolean; startingBalance?: number; adsEvery?: number }
    return saveSettings({
      ...(typeof body.requireReleaseReview === 'boolean' ? { requireReleaseReview: body.requireReleaseReview } : {}),
      ...(typeof body.startingBalance === 'number' ? { startingBalance: Math.max(0, Math.round(body.startingBalance)) } : {}),
      ...(typeof body.adsEvery === 'number' ? { adsEvery: Math.max(1, Math.round(body.adsEvery)) } : {}),
    })
  })

  /* ---------- Başvuru ve Yayın Moderasyonu ---------- */

  app.post('/api/admin/applications/:id/review', async (req) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    const { action, note } = (req.body ?? {}) as { action?: 'approve' | 'reject'; note?: string }
    const appRow = db.prepare('SELECT * FROM artist_applications WHERE id = ?').get(id) as
      | {
          id: string
          character_id: string
          stage_name: string
          genre_id: string | null
          district: string
          bio: string
          label_id: string | null
          avatar_url: string | null
          status: string
        }
      | undefined
    if (!appRow) throw new HttpError(404, 'NOT_FOUND', 'Başvuru bulunamadı.')

    const now = new Date().toISOString()
    if (action === 'reject') {
      db.prepare("UPDATE artist_applications SET status = 'rejected', admin_note = ?, reviewed_at = ? WHERE id = ?").run(
        note?.trim() || null,
        now,
        id,
      )
      return { ok: true, status: 'rejected' }
    }

    const charRow = db.prepare('SELECT * FROM characters WHERE id = ?').get(appRow.character_id) as CharacterRow | undefined
    if (!charRow) throw new HttpError(404, 'NOT_FOUND', 'Başvuru sahibi karakter bulunamadı.')

    const artistId = uniqueSlug('artists', appRow.stage_name)
    db.prepare(
      `INSERT INTO artists (id, name, bio, district, genre_ids_json, label_id, verified, avatar_url, palette_json, members_json, owner_character_id, since, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
    ).run(
      artistId,
      appRow.stage_name,
      appRow.bio,
      appRow.district || charRow.district,
      JSON.stringify(appRow.genre_id ? [appRow.genre_id] : []),
      appRow.label_id || null,
      appRow.avatar_url || charRow.avatar_url || null,
      charRow.palette_json,
      JSON.stringify([charRow.name]),
      charRow.id,
      new Date().getFullYear(),
      now,
    )

    db.prepare('UPDATE characters SET artist_id = ? WHERE id = ?').run(artistId, charRow.id)
    db.prepare("UPDATE artist_applications SET status = 'approved', admin_note = ?, reviewed_at = ? WHERE id = ?").run(
      note?.trim() || null,
      now,
      id,
    )
    return { ok: true, status: 'approved', artistId }
  })

  app.post('/api/admin/releases/:id/review', async (req) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    const { action, reason } = (req.body ?? {}) as { action?: 'approve' | 'reject'; reason?: string }
    const rel = db.prepare('SELECT * FROM releases WHERE id = ?').get(id) as ReleaseRow | undefined
    if (!rel) throw new HttpError(404, 'NOT_FOUND', 'Yayın bulunamadı.')

    if (action === 'reject') {
      db.prepare("UPDATE releases SET status = 'rejected', reject_reason = ? WHERE id = ?").run(reason?.trim() || null, id)
    } else {
      const nextStatus = new Date(rel.release_date).getTime() > Date.now() ? 'scheduled' : 'published'
      db.prepare('UPDATE releases SET status = ?, reject_reason = NULL WHERE id = ?').run(nextStatus, id)
    }
    return buildReleaseDTO(db.prepare('SELECT * FROM releases WHERE id = ?').get(id) as unknown as ReleaseRow)
  })

  app.delete('/api/admin/releases/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM releases WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  /* ---------- Öne Çıkan Vitrin (Billboard) & Editör Listeleri ---------- */

  app.post('/api/admin/featured', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as { releaseId?: string; headline?: string; blurb?: string; sortOrder?: number }
    if (!body.releaseId) throw new HttpError(400, 'VALIDATION', 'Yayın seçilmedi.')
    const id = uid('feat')
    db.prepare('INSERT INTO featured_items (id, release_id, headline, blurb, sort_order) VALUES (?, ?, ?, ?, ?)').run(
      id,
      body.releaseId,
      (body.headline ?? 'Öne çıkan').trim().slice(0, 60),
      (body.blurb ?? '').trim().slice(0, 240),
      Number(body.sortOrder ?? 0),
    )
    return { id }
  })

  app.delete('/api/admin/featured/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM featured_items WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  app.post('/api/admin/editorial-playlists', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as { name?: string; description?: string; trackIds?: string[]; coverUrl?: string; palette?: Palette }
    const name = (body.name ?? '').trim()
    if (!name) throw new HttpError(400, 'VALIDATION', 'Liste adı zorunludur.')
    const id = uniqueSlug('playlists', `ed-${name}`)
    const now = new Date().toISOString()
    const cover = {
      palette: Array.isArray(body.palette) && body.palette.length === 3 ? body.palette : DEFAULT_PALETTE,
      pattern: 'grid',
      seed: id,
      text: name,
      ...(body.coverUrl ? { imageUrl: body.coverUrl } : {}),
    }
    db.prepare(
      `INSERT INTO playlists (id, name, description, owner_id, owner_name, is_public, editorial, track_ids_json, cover_json, created_at, updated_at)
       VALUES (?, ?, ?, 'platform', 'Soundloop', 1, 1, ?, ?, ?, ?)`,
    ).run(id, name.slice(0, 60), (body.description ?? '').trim().slice(0, 240), JSON.stringify(body.trackIds ?? []), JSON.stringify(cover), now, now)
    return buildPlaylistDTO(db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as unknown as PlaylistRow)
  })

  /* ---------- Türler (Genres) ---------- */

  app.post('/api/admin/genres', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as { name?: string; blurb?: string; palette?: Palette; sortOrder?: number }
    const name = (body.name ?? '').trim()
    if (!name) throw new HttpError(400, 'VALIDATION', 'Tür adı zorunludur.')
    const id = uniqueSlug('genres', name)
    const palette = Array.isArray(body.palette) && body.palette.length === 3 ? body.palette : DEFAULT_PALETTE
    db.prepare('INSERT INTO genres (id, name, blurb, palette_json, sort_order) VALUES (?, ?, ?, ?, ?)').run(
      id,
      name.slice(0, 40),
      (body.blurb ?? '').trim().slice(0, 200),
      JSON.stringify(palette),
      Number(body.sortOrder ?? 0),
    )
    return buildGenreDTO(db.prepare('SELECT * FROM genres WHERE id = ?').get(id) as unknown as GenreRow)
  })

  app.post('/api/admin/genres/starter', async (req) => {
    requireAdmin(req)
    const stmt = db.prepare('INSERT OR IGNORE INTO genres (id, name, blurb, palette_json, sort_order) VALUES (?, ?, ?, ?, ?)')
    STARTER_GENRES.forEach((g, idx) => {
      stmt.run(g.id, g.name, g.blurb, JSON.stringify(g.palette), idx)
    })
    return (db.prepare('SELECT * FROM genres ORDER BY sort_order ASC').all() as unknown as GenreRow[]).map(buildGenreDTO)
  })

  app.patch('/api/admin/genres/:id', async (req) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM genres WHERE id = ?').get(id) as GenreRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Tür bulunamadı.')
    const body = (req.body ?? {}) as { name?: string; blurb?: string; palette?: Palette; sortOrder?: number }
    db.prepare('UPDATE genres SET name = ?, blurb = ?, palette_json = ?, sort_order = ? WHERE id = ?').run(
      body.name !== undefined ? body.name.trim() || row.name : row.name,
      body.blurb !== undefined ? body.blurb.trim() : row.blurb,
      Array.isArray(body.palette) && body.palette.length === 3 ? JSON.stringify(body.palette) : row.palette_json,
      body.sortOrder !== undefined ? Number(body.sortOrder) : row.sort_order,
      id,
    )
    return buildGenreDTO(db.prepare('SELECT * FROM genres WHERE id = ?').get(id) as unknown as GenreRow)
  })

  app.delete('/api/admin/genres/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('UPDATE releases SET genre_id = NULL WHERE genre_id = ?').run(id)
    db.prepare('UPDATE tracks SET genre_id = NULL WHERE genre_id = ?').run(id)
    db.prepare('DELETE FROM genres WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  /* ---------- Plak Şirketleri (Labels) ---------- */

  app.post('/api/admin/labels', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as { name?: string; city?: string; founded?: number; blurb?: string; logoUrl?: string }
    const name = (body.name ?? '').trim()
    if (!name) throw new HttpError(400, 'VALIDATION', 'Plak şirketi adı zorunludur.')
    const id = uniqueSlug('labels', name)
    db.prepare('INSERT INTO labels (id, name, city, founded, blurb, logo_url) VALUES (?, ?, ?, ?, ?, ?)').run(
      id,
      name.slice(0, 60),
      (body.city ?? 'Los Santos').trim().slice(0, 48),
      Number(body.founded ?? new Date().getFullYear()),
      (body.blurb ?? '').trim().slice(0, 300),
      body.logoUrl?.trim() || null,
    )
    return buildLabelDTO(db.prepare('SELECT * FROM labels WHERE id = ?').get(id) as unknown as LabelRow)
  })

  app.delete('/api/admin/labels/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM labels WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  /* ---------- Radyo İstasyonları (Stations) ---------- */

  app.post('/api/admin/stations', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as {
      name?: string
      frequency?: string
      tagline?: string
      genreIds?: string[]
      palette?: Palette
      coverUrl?: string
      streamUrl?: string
      rotation?: string[]
      schedule?: Array<{ start: string; end: string; show: string; host: string | null }>
      baseListeners?: number
    }
    const name = (body.name ?? '').trim()
    const frequency = (body.frequency ?? '').trim()
    if (!name || !frequency) throw new HttpError(400, 'VALIDATION', 'İstasyon adı ve FM frekansı zorunludur.')

    const id = uniqueSlug('stations', `st-${name}`)
    const schedule =
      Array.isArray(body.schedule) && body.schedule.length > 0
        ? body.schedule
        : [{ start: '00:00', end: '24:00', show: `${name} Kesintisiz Yayın`, host: null }]

    db.prepare(
      `INSERT INTO stations (id, name, frequency, tagline, genre_ids_json, palette_json, cover_url, stream_url, rotation_json, schedule_json, base_listeners, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name.slice(0, 50),
      frequency.slice(0, 10),
      (body.tagline ?? '').trim().slice(0, 120),
      JSON.stringify(body.genreIds ?? []),
      JSON.stringify(Array.isArray(body.palette) && body.palette.length === 3 ? body.palette : DEFAULT_PALETTE),
      body.coverUrl?.trim() || null,
      body.streamUrl?.trim() || null,
      JSON.stringify(body.rotation ?? []),
      JSON.stringify(schedule),
      Math.max(0, Number(body.baseListeners ?? 0)),
      new Date().toISOString(),
    )
    return buildStationDTO(db.prepare('SELECT * FROM stations WHERE id = ?').get(id) as unknown as StationRow)
  })

  app.patch('/api/admin/stations/:id', async (req) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM stations WHERE id = ?').get(id) as StationRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'İstasyon bulunamadı.')
    const body = (req.body ?? {}) as {
      name?: string
      frequency?: string
      tagline?: string
      genreIds?: string[]
      palette?: Palette
      coverUrl?: string | null
      streamUrl?: string | null
      rotation?: string[]
      schedule?: Array<{ start: string; end: string; show: string; host: string | null }>
      baseListeners?: number
    }
    db.prepare(
      `UPDATE stations SET
         name = ?, frequency = ?, tagline = ?, genre_ids_json = ?, palette_json = ?,
         cover_url = ?, stream_url = ?, rotation_json = ?, schedule_json = ?, base_listeners = ?
       WHERE id = ?`,
    ).run(
      body.name !== undefined ? body.name.trim() || row.name : row.name,
      body.frequency !== undefined ? body.frequency.trim() || row.frequency : row.frequency,
      body.tagline !== undefined ? body.tagline.trim() : row.tagline,
      body.genreIds !== undefined ? JSON.stringify(body.genreIds) : row.genre_ids_json,
      Array.isArray(body.palette) && body.palette.length === 3 ? JSON.stringify(body.palette) : row.palette_json,
      body.coverUrl !== undefined ? body.coverUrl?.trim() || null : row.cover_url,
      body.streamUrl !== undefined ? body.streamUrl?.trim() || null : row.stream_url,
      body.rotation !== undefined ? JSON.stringify(body.rotation) : row.rotation_json,
      body.schedule !== undefined ? JSON.stringify(body.schedule) : row.schedule_json,
      body.baseListeners !== undefined ? Math.max(0, Number(body.baseListeners)) : row.base_listeners,
      id,
    )
    return buildStationDTO(db.prepare('SELECT * FROM stations WHERE id = ?').get(id) as unknown as StationRow)
  })

  app.delete('/api/admin/stations/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM stations WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  /* ---------- Abonelik Planları & Reklamlar ---------- */

  app.post('/api/admin/plans', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as {
      id?: string
      name?: string
      priceMonthly?: number
      tagline?: string
      playlistLimit?: number
      ads?: boolean
      eq?: boolean
      isDefault?: boolean
      requirement?: string
      highlights?: string[]
      sortOrder?: number
    }
    const name = (body.name ?? '').trim()
    if (!name) throw new HttpError(400, 'VALIDATION', 'Plan adı zorunludur.')
    const id = body.id?.trim() ? uniqueSlug('plans', body.id) : uniqueSlug('plans', name)
    if (body.isDefault) db.prepare('UPDATE plans SET is_default = 0').run()

    db.prepare(
      `INSERT INTO plans (id, name, price_monthly, tagline, playlist_limit, ads, eq, is_default, requirement, highlights_json, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name,
      Math.max(0, Math.round(Number(body.priceMonthly ?? 0))),
      (body.tagline ?? '').trim(),
      Math.max(1, Math.round(Number(body.playlistLimit ?? 10))),
      body.ads ? 1 : 0,
      body.eq === false ? 0 : 1,
      body.isDefault ? 1 : 0,
      body.requirement?.trim() || null,
      JSON.stringify((body.highlights ?? []).filter(Boolean)),
      Number(body.sortOrder ?? 0),
    )
    return buildPlanDTO(db.prepare('SELECT * FROM plans WHERE id = ?').get(id) as unknown as PlanRow)
  })

  app.post('/api/admin/plans/starter', async (req) => {
    requireAdmin(req)
    const stmt = db.prepare(
      `INSERT OR IGNORE INTO plans (id, name, price_monthly, tagline, playlist_limit, ads, eq, is_default, requirement, highlights_json, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    STARTER_PLANS.forEach((p, idx) => {
      stmt.run(p.id, p.name, p.priceMonthly, p.tagline, p.playlistLimit, p.ads ? 1 : 0, p.eq ? 1 : 0, p.isDefault ? 1 : 0, p.requirement ?? null, JSON.stringify(p.highlights), idx)
    })
    return (db.prepare('SELECT * FROM plans ORDER BY sort_order ASC').all() as unknown as PlanRow[]).map(buildPlanDTO)
  })

  app.delete('/api/admin/plans/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('UPDATE characters SET plan_id = NULL WHERE plan_id = ?').run(id)
    db.prepare('DELETE FROM plans WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  app.post('/api/admin/ads', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as {
      sponsor?: string
      line?: string
      audioUrl?: string
      coverUrl?: string
      durationSec?: number
      palette?: Palette
    }
    const sponsor = (body.sponsor ?? '').trim()
    if (!sponsor) throw new HttpError(400, 'VALIDATION', 'Sponsor adı zorunludur.')
    const id = uid('ad')
    db.prepare(
      'INSERT INTO ads (id, sponsor, line, audio_url, cover_url, duration_sec, palette_json, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
    ).run(
      id,
      sponsor,
      (body.line ?? '').trim() || sponsor,
      body.audioUrl?.trim() || null,
      body.coverUrl?.trim() || null,
      Math.max(3, Math.round(Number(body.durationSec ?? 12))),
      JSON.stringify(Array.isArray(body.palette) && body.palette.length === 3 ? body.palette : DEFAULT_PALETTE),
    )
    return { id }
  })

  app.delete('/api/admin/ads/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM ads WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  /* ---------- Kullanıcılar, Karakterler ve Doğrudan Sanatçı Yönetimi ---------- */

  app.get('/api/admin/users', async (req) => {
    requireAdmin(req)
    const accounts = db.prepare('SELECT id, username, email, gtaw_user_id, role, created_at FROM accounts ORDER BY created_at DESC').all() as Array<{
      id: string
      username: string
      email: string | null
      gtaw_user_id: string | null
      role: 'admin' | 'user'
      created_at: string
    }>
    const characters = db.prepare('SELECT * FROM characters ORDER BY created_at DESC').all() as unknown as CharacterRow[]

    return accounts.map((a) => ({
      ...a,
      characters: characters
        .filter((c) => c.account_id === a.id)
        .map((c) => ({
          id: c.id,
          name: c.name,
          district: c.district,
          balance: c.balance,
          planId: c.plan_id,
          artistId: c.artist_id,
        })),
    }))
  })

  app.patch('/api/admin/accounts/:id', async (req) => {
    const auth = requireAdmin(req)
    const { id } = req.params as { id: string }
    const { role } = (req.body ?? {}) as { role?: 'admin' | 'user' }
    if (role !== 'admin' && role !== 'user') throw new HttpError(400, 'VALIDATION', 'Geçersiz rol.')
    if (id === auth.account.id && role !== 'admin') {
      throw new HttpError(400, 'VALIDATION', 'Kendi yönetici yetkini kaldıramazsın.')
    }
    db.prepare('UPDATE accounts SET role = ? WHERE id = ?').run(role, id)
    return { ok: true }
  })

  app.patch('/api/admin/characters/:id', async (req) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM characters WHERE id = ?').get(id) as CharacterRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Karakter bulunamadı.')
    const body = (req.body ?? {}) as { balance?: number; planId?: string | null; artistId?: string | null }
    db.prepare('UPDATE characters SET balance = ?, plan_id = ?, artist_id = ? WHERE id = ?').run(
      body.balance !== undefined ? Math.max(0, Math.round(Number(body.balance))) : row.balance,
      body.planId !== undefined ? body.planId || null : row.plan_id,
      body.artistId !== undefined ? body.artistId || null : row.artist_id,
      id,
    )
    return { ok: true }
  })

  app.post('/api/admin/artists', async (req) => {
    requireAdmin(req)
    const body = (req.body ?? {}) as {
      name?: string
      bio?: string
      district?: string
      genreIds?: string[]
      labelId?: string | null
      verified?: boolean
      avatarUrl?: string
      bannerUrl?: string
      ownerCharacterId?: string | null
      palette?: Palette
    }
    const name = (body.name ?? '').trim()
    if (!name) throw new HttpError(400, 'VALIDATION', 'Sanatçı adı zorunludur.')
    const id = uniqueSlug('artists', name)
    const now = new Date().toISOString()

    db.prepare(
      `INSERT INTO artists (id, name, bio, district, genre_ids_json, label_id, verified, avatar_url, banner_url, palette_json, members_json, owner_character_id, since, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name,
      (body.bio ?? '').trim(),
      (body.district ?? '').trim(),
      JSON.stringify(body.genreIds ?? []),
      body.labelId || null,
      body.verified === false ? 0 : 1,
      body.avatarUrl?.trim() || null,
      body.bannerUrl?.trim() || null,
      JSON.stringify(Array.isArray(body.palette) && body.palette.length === 3 ? body.palette : DEFAULT_PALETTE),
      JSON.stringify([name]),
      body.ownerCharacterId || null,
      new Date().getFullYear(),
      now,
    )

    if (body.ownerCharacterId) {
      db.prepare('UPDATE characters SET artist_id = ? WHERE id = ?').run(id, body.ownerCharacterId)
    }

    return buildArtistDTO(db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as unknown as ArtistRow)
  })

  app.patch('/api/admin/artists/:id', async (req) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as ArtistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Sanatçı bulunamadı.')
    const body = (req.body ?? {}) as { verified?: boolean; ownerCharacterId?: string | null }
    if (body.verified !== undefined) {
      db.prepare('UPDATE artists SET verified = ? WHERE id = ?').run(body.verified ? 1 : 0, id)
    }
    if (body.ownerCharacterId !== undefined) {
      if (row.owner_character_id) {
        db.prepare('UPDATE characters SET artist_id = NULL WHERE id = ?').run(row.owner_character_id)
      }
      db.prepare('UPDATE artists SET owner_character_id = ? WHERE id = ?').run(body.ownerCharacterId || null, id)
      if (body.ownerCharacterId) {
        db.prepare('UPDATE characters SET artist_id = ? WHERE id = ?').run(id, body.ownerCharacterId)
      }
    }
    return buildArtistDTO(db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as unknown as ArtistRow)
  })

  app.delete('/api/admin/artists/:id', async (req, reply) => {
    requireAdmin(req)
    const { id } = req.params as { id: string }
    db.prepare('UPDATE characters SET artist_id = NULL WHERE artist_id = ?').run(id)
    db.prepare('DELETE FROM artists WHERE id = ?').run(id)
    return reply.code(204).send()
  })
}
