import type { FastifyInstance } from 'fastify'
import { HttpError, requireCharacter } from '../auth.ts'
import { db, getSettings, parseJson, uid, uniqueSlug } from '../db.ts'
import {
  buildArtistDTO,
  buildReleaseDTO,
  buildTrackDTO,
  countFollowers,
  DEFAULT_PALETTE,
  getGenreMap,
  type ArtistRow,
  type CharacterRow,
  type CoverSpec,
  type Palette,
  type ReleaseRow,
  type TrackRow,
} from '../serializers.ts'

export async function registerArtistRoutes(app: FastifyInstance) {
  app.post('/api/artist-applications', async (req) => {
    const auth = requireCharacter(req)
    const charRow = db.prepare('SELECT * FROM characters WHERE id = ?').get(auth.characterId) as unknown as CharacterRow
    if (charRow.artist_id) {
      throw new HttpError(400, 'VALIDATION', 'Bu karakterin zaten bir sanatçı profili var.')
    }
    const existingPending = db
      .prepare("SELECT id FROM artist_applications WHERE character_id = ? AND status = 'pending'")
      .get(auth.characterId)
    if (existingPending) {
      throw new HttpError(400, 'VALIDATION', 'Zaten incelenmekte olan bir başvurun var.')
    }

    const body = (req.body ?? {}) as {
      stageName?: string
      genreId?: string | null
      district?: string
      bio?: string
      labelId?: string | null
      sampleUrl?: string
      avatarUrl?: string | null
      rightsConfirmed?: boolean
    }

    const stageName = (body.stageName ?? '').trim()
    if (stageName.length < 2 || stageName.length > 48) {
      throw new HttpError(400, 'VALIDATION', 'Sahne adı 2–48 karakter arasında olmalı.')
    }
    if (!body.rightsConfirmed) {
      throw new HttpError(400, 'VALIDATION', 'Telif ve kullanım hakkı onayı zorunludur.')
    }

    const id = uid('app')
    const now = new Date().toISOString()
    db.prepare(
      `INSERT INTO artist_applications (id, character_id, stage_name, genre_id, district, bio, label_id, sample_url, avatar_url, status, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    ).run(
      id,
      auth.characterId,
      stageName,
      body.genreId || null,
      (body.district ?? charRow.district ?? '').trim().slice(0, 48),
      (body.bio ?? '').trim().slice(0, 600),
      body.labelId || null,
      (body.sampleUrl ?? '').trim().slice(0, 300),
      body.avatarUrl?.trim() || null,
      now,
    )

    return {
      id,
      stageName,
      genreId: body.genreId ?? '',
      district: (body.district ?? charRow.district ?? '').trim(),
      bio: (body.bio ?? '').trim(),
      labelId: body.labelId ?? null,
      sampleUrl: (body.sampleUrl ?? '').trim(),
      avatarUrl: body.avatarUrl ?? undefined,
      status: 'pending' as const,
      submittedAt: now,
    }
  })

  app.get('/api/me/artist/dashboard', async (req) => {
    const auth = requireCharacter(req)
    const charRow = db.prepare('SELECT artist_id FROM characters WHERE id = ?').get(auth.characterId) as { artist_id: string | null }
    if (!charRow.artist_id) return null

    const artistRow = db.prepare('SELECT * FROM artists WHERE id = ?').get(charRow.artist_id) as ArtistRow | undefined
    if (!artistRow) return null

    const genreMap = getGenreMap()
    const artist = buildArtistDTO(artistRow, genreMap)

    const releaseRows = db
      .prepare('SELECT * FROM releases WHERE artist_id = ? ORDER BY created_at DESC')
      .all(artist.id) as unknown as ReleaseRow[]
    const releases = releaseRows.map(buildReleaseDTO)

    // Son 28 gün ve önceki 28 gün gerçek dinlenme verileri
    const now = Date.now()
    const dayMs = 86_400_000
    const start28 = now - 28 * dayMs
    const prev28 = now - 56 * dayMs

    const events28 = db
      .prepare(
        `SELECT pe.played_at, pe.character_id, pe.track_id
         FROM play_events pe
         JOIN tracks t ON t.id = pe.track_id
         JOIN releases r ON r.id = t.release_id
         WHERE r.artist_id = ? AND pe.played_at >= ?`,
      )
      .all(artist.id, prev28) as Array<{ played_at: number; character_id: string | null; track_id: string }>

    const dailyPlays = Array.from({ length: 28 }, () => 0)
    const dailyListenersSets = Array.from({ length: 28 }, () => new Set<string>())
    const trackPlays28 = new Map<string, number>()
    const listenersCurr = new Set<string>()
    const listenersPrev = new Set<string>()
    let playsCurr = 0
    let playsPrev = 0

    for (const ev of events28) {
      if (ev.played_at >= start28) {
        playsCurr++
        if (ev.character_id) listenersCurr.add(ev.character_id)
        trackPlays28.set(ev.track_id, (trackPlays28.get(ev.track_id) ?? 0) + 1)
        const bucket = Math.min(27, Math.max(0, Math.floor((ev.played_at - start28) / dayMs)))
        dailyPlays[bucket]++
        if (ev.character_id) dailyListenersSets[bucket].add(ev.character_id)
      } else {
        playsPrev++
        if (ev.character_id) listenersPrev.add(ev.character_id)
      }
    }

    const calcDelta = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? 100 : 0
      return Math.round(((curr - prev) / prev) * 100)
    }

    const totalSaves = (
      db
        .prepare(
          `SELECT COUNT(*) as cnt FROM saved_releases sr
           JOIN releases r ON r.id = sr.release_id
           WHERE r.artist_id = ?`,
        )
        .get(artist.id) as { cnt: number }
    ).cnt

    const totalLikes = (
      db
        .prepare(
          `SELECT COUNT(*) as cnt FROM likes l
           JOIN tracks t ON t.id = l.track_id
           JOIN releases r ON r.id = t.release_id
           WHERE r.artist_id = ?`,
        )
        .get(artist.id) as { cnt: number }
    ).cnt

    const followers = countFollowers('artist', artist.id)

    const allArtistTracks = db
      .prepare(
        `SELECT t.* FROM tracks t
         JOIN releases r ON r.id = t.release_id
         WHERE r.artist_id = ?
         ORDER BY t.plays DESC`,
      )
      .all(artist.id) as unknown as TrackRow[]

    const topTracks = allArtistTracks
      .map((t) => {
        const dto = buildTrackDTO(t)
        return dto ? { track: dto, plays28: trackPlays28.get(t.id) ?? t.plays } : null
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.plays28 - a.plays28)
      .slice(0, 8)

    return {
      artist,
      stats: [
        {
          key: 'plays',
          label: '28 günlük dinlenme',
          value: playsCurr,
          delta: calcDelta(playsCurr, playsPrev),
          series: dailyPlays,
        },
        {
          key: 'listeners',
          label: 'Aylık tekil dinleyici',
          value: listenersCurr.size,
          delta: calcDelta(listenersCurr.size, listenersPrev.size),
          series: dailyListenersSets.map((s) => s.size),
        },
        {
          key: 'followers',
          label: 'Takipçi',
          value: followers,
          delta: followers > 0 ? 100 : 0,
          series: Array.from({ length: 28 }, (_, i) => Math.round((followers * (i + 1)) / 28)),
        },
        {
          key: 'saves',
          label: 'Kaydetme ve beğeni',
          value: totalSaves + totalLikes,
          delta: totalSaves + totalLikes > 0 ? 100 : 0,
          series: Array.from({ length: 28 }, (_, i) => Math.round(((totalSaves + totalLikes) * (i + 1)) / 28)),
        },
      ],
      topTracks,
      releases,
    }
  })

  app.patch('/api/me/artist/profile', async (req) => {
    const auth = requireCharacter(req)
    const charRow = db.prepare('SELECT artist_id FROM characters WHERE id = ?').get(auth.characterId) as { artist_id: string | null }
    if (!charRow.artist_id) throw new HttpError(403, 'FORBIDDEN', 'Sanatçı profilin bulunmuyor.')
    const artistRow = db.prepare('SELECT * FROM artists WHERE id = ?').get(charRow.artist_id) as ArtistRow | undefined
    if (!artistRow) throw new HttpError(404, 'NOT_FOUND', 'Sanatçı bulunamadı.')

    const body = (req.body ?? {}) as {
      name?: string
      bio?: string
      district?: string
      genreIds?: string[]
      labelId?: string | null
      members?: string[]
      avatarUrl?: string | null
      bannerUrl?: string | null
      palette?: Palette
    }

    const name = body.name !== undefined ? body.name.trim() : artistRow.name
    if (name.length < 2 || name.length > 48) {
      throw new HttpError(400, 'VALIDATION', 'Sanatçı adı 2–48 karakter arasında olmalı.')
    }

    db.prepare(
      `UPDATE artists SET
         name = ?,
         bio = ?,
         district = ?,
         genre_ids_json = ?,
         label_id = ?,
         members_json = ?,
         avatar_url = ?,
         banner_url = ?,
         palette_json = ?
       WHERE id = ?`,
    ).run(
      name,
      body.bio !== undefined ? body.bio.trim().slice(0, 800) : artistRow.bio,
      body.district !== undefined ? body.district.trim().slice(0, 48) : artistRow.district,
      body.genreIds !== undefined ? JSON.stringify(body.genreIds) : artistRow.genre_ids_json,
      body.labelId !== undefined ? body.labelId || null : artistRow.label_id,
      body.members !== undefined ? JSON.stringify(body.members.map((m) => m.trim()).filter(Boolean)) : artistRow.members_json,
      body.avatarUrl !== undefined ? body.avatarUrl?.trim() || null : artistRow.avatar_url,
      body.bannerUrl !== undefined ? body.bannerUrl?.trim() || null : artistRow.banner_url,
      Array.isArray(body.palette) && body.palette.length === 3 ? JSON.stringify(body.palette) : artistRow.palette_json,
      artistRow.id,
    )

    const updated = db.prepare('SELECT * FROM artists WHERE id = ?').get(artistRow.id) as unknown as ArtistRow
    return buildArtistDTO(updated)
  })

  app.post('/api/me/artist/releases', async (req) => {
    const auth = requireCharacter(req)
    const charRow = db.prepare('SELECT artist_id FROM characters WHERE id = ?').get(auth.characterId) as { artist_id: string | null }
    if (!charRow.artist_id) throw new HttpError(403, 'FORBIDDEN', 'Yayın yüklemek için sanatçı profilin olmalı.')

    const artistRow = db.prepare('SELECT * FROM artists WHERE id = ?').get(charRow.artist_id) as ArtistRow | undefined
    if (!artistRow) throw new HttpError(404, 'NOT_FOUND', 'Sanatçı profili bulunamadı.')

    const body = (req.body ?? {}) as {
      title?: string
      type?: 'single' | 'ep' | 'album'
      releaseDate?: string
      genreId?: string | null
      labelId?: string | null
      description?: string
      cover?: CoverSpec
      rightsConfirmed?: boolean
      tracks?: Array<{
        title: string
        durationSec: number
        audioUrl: string
        explicit?: boolean
        genreId?: string | null
        featuredArtistIds?: string[]
        lyricsLrc?: string
        credits?: Array<{ role: string; names: string[] }>
      }>
    }

    const title = (body.title ?? '').trim()
    if (!title) throw new HttpError(400, 'VALIDATION', 'Yayın adı zorunludur.')
    if (!body.rightsConfirmed) throw new HttpError(400, 'VALIDATION', 'Telif ve hak onayı zorunludur.')
    if (!Array.isArray(body.tracks) || body.tracks.length === 0) {
      throw new HttpError(400, 'VALIDATION', 'En az bir ses parçası yüklemelisin.')
    }
    for (const [idx, t] of body.tracks.entries()) {
      if (!t.title?.trim()) throw new HttpError(400, 'VALIDATION', `${idx + 1}. parçanın adı boş olamaz.`)
      if (!t.audioUrl?.trim()) throw new HttpError(400, 'VALIDATION', `${idx + 1}. parça için ses dosyası yüklenmedi.`)
    }

    const type = body.type === 'album' || body.type === 'ep' ? body.type : 'single'
    const releaseId = uniqueSlug('releases', title)
    const releaseDateIso = body.releaseDate ? new Date(body.releaseDate).toISOString() : new Date().toISOString()
    const settings = getSettings()
    const needsReview = settings.requireReleaseReview && auth.account.role !== 'admin'
    const initialStatus = needsReview
      ? 'review'
      : new Date(releaseDateIso).getTime() > Date.now()
        ? 'scheduled'
        : 'published'

    const cover: CoverSpec = body.cover ?? {
      palette: parseJson<Palette>(artistRow.palette_json, DEFAULT_PALETTE),
      pattern: 'blob',
      seed: releaseId,
      text: title,
    }
    const now = new Date().toISOString()

    db.prepare(
      `INSERT INTO releases (id, title, type, artist_id, release_date, label_id, genre_id, cover_json, status, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      releaseId,
      title.slice(0, 80),
      type,
      artistRow.id,
      releaseDateIso,
      body.labelId || null,
      body.genreId || null,
      JSON.stringify(cover),
      initialStatus,
      body.description?.trim().slice(0, 600) || null,
      now,
    )

    const insertTrack = db.prepare(
      `INSERT INTO tracks (id, title, release_id, artist_ids_json, featured_artist_ids_json, track_number, duration_sec, audio_url, plays, explicit, genre_id, lyrics_lrc, credits_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
    )

    body.tracks.forEach((t, idx) => {
      const trackId = uniqueSlug('tracks', `${releaseId}-${idx + 1}-${t.title}`)
      const credits =
        Array.isArray(t.credits) && t.credits.length > 0
          ? t.credits.filter((c) => c.role?.trim() && c.names?.length > 0)
          : [{ role: 'Sanatçı', names: [artistRow.name] }]

      insertTrack.run(
        trackId,
        t.title.trim().slice(0, 80),
        releaseId,
        JSON.stringify([artistRow.id]),
        JSON.stringify(Array.isArray(t.featuredArtistIds) ? t.featuredArtistIds.filter((id) => id !== artistRow.id) : []),
        idx + 1,
        Math.max(1, Math.round(Number(t.durationSec) || 180)),
        t.audioUrl.trim(),
        t.explicit ? 1 : 0,
        t.genreId || body.genreId || null,
        t.lyricsLrc?.trim() || null,
        JSON.stringify(credits),
        now,
      )
    })

    const created = db.prepare('SELECT * FROM releases WHERE id = ?').get(releaseId) as unknown as ReleaseRow
    return buildReleaseDTO(created)
  })

  app.patch('/api/me/artist/releases/:id', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const rel = db.prepare('SELECT * FROM releases WHERE id = ?').get(id) as ReleaseRow | undefined
    if (!rel) throw new HttpError(404, 'NOT_FOUND', 'Yayın bulunamadı.')

    const charRow = db.prepare('SELECT artist_id FROM characters WHERE id = ?').get(auth.characterId) as { artist_id: string | null }
    if (charRow.artist_id !== rel.artist_id && auth.account.role !== 'admin') {
      throw new HttpError(403, 'FORBIDDEN', 'Bu yayını düzenleme yetkin yok.')
    }

    const body = (req.body ?? {}) as {
      title?: string
      description?: string | null
      releaseDate?: string
      genreId?: string | null
      labelId?: string | null
      cover?: CoverSpec
      tracks?: Array<{
        id: string
        title?: string
        explicit?: boolean
        lyricsLrc?: string | null
        credits?: Array<{ role: string; names: string[] }>
      }>
    }

    db.prepare(
      `UPDATE releases SET
         title = ?,
         description = ?,
         release_date = ?,
         genre_id = ?,
         label_id = ?,
         cover_json = ?
       WHERE id = ?`,
    ).run(
      body.title !== undefined ? body.title.trim().slice(0, 80) || rel.title : rel.title,
      body.description !== undefined ? body.description?.trim() || null : rel.description,
      body.releaseDate ? new Date(body.releaseDate).toISOString() : rel.release_date,
      body.genreId !== undefined ? body.genreId || null : rel.genre_id,
      body.labelId !== undefined ? body.labelId || null : rel.label_id,
      body.cover ? JSON.stringify(body.cover) : rel.cover_json,
      id,
    )

    if (Array.isArray(body.tracks)) {
      for (const patch of body.tracks) {
        const tr = db.prepare('SELECT * FROM tracks WHERE id = ? AND release_id = ?').get(patch.id, id) as TrackRow | undefined
        if (!tr) continue
        db.prepare('UPDATE tracks SET title = ?, explicit = ?, lyrics_lrc = ?, credits_json = ? WHERE id = ?').run(
          patch.title !== undefined ? patch.title.trim().slice(0, 80) || tr.title : tr.title,
          patch.explicit !== undefined ? (patch.explicit ? 1 : 0) : tr.explicit,
          patch.lyricsLrc !== undefined ? patch.lyricsLrc?.trim() || null : tr.lyrics_lrc,
          patch.credits !== undefined ? JSON.stringify(patch.credits) : tr.credits_json,
          tr.id,
        )
      }
    }

    return buildReleaseDTO(db.prepare('SELECT * FROM releases WHERE id = ?').get(id) as unknown as ReleaseRow)
  })

  app.delete('/api/me/artist/releases/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const rel = db.prepare('SELECT * FROM releases WHERE id = ?').get(id) as ReleaseRow | undefined
    if (!rel) throw new HttpError(404, 'NOT_FOUND', 'Yayın bulunamadı.')

    const charRow = db.prepare('SELECT artist_id FROM characters WHERE id = ?').get(auth.characterId) as { artist_id: string | null }
    if (charRow.artist_id !== rel.artist_id && auth.account.role !== 'admin') {
      throw new HttpError(403, 'FORBIDDEN', 'Bu yayını silme yetkin yok.')
    }

    db.prepare('DELETE FROM releases WHERE id = ?').run(id)
    return reply.code(204).send()
  })
}
