import type { FastifyInstance } from 'fastify'
import { getAuth, HttpError, requireCharacter } from '../auth.ts'
import { db, parseJson, uniqueSlug } from '../db.ts'
import {
  buildArtistDTO,
  buildCharacterPublic,
  buildGenreDTO,
  buildLabelDTO,
  buildMe,
  buildPlanDTO,
  buildPlaylistDTO,
  buildReleaseDTO,
  buildReleaseRef,
  buildStationDTO,
  buildTrackDTO,
  computeEffectiveReleaseStatus,
  computeStationNowPlaying,
  DEFAULT_PALETTE,
  getGenreMap,
  getLabel,
  isReleasePublic,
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
import {
  countActiveJamRooms,
  countStationListeners,
  createJamRoom,
  getJamRoom,
  listActiveJamRooms,
  notifyCharacterPlayback,
} from '../ws.ts'

function foldTr(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
}

function scoreMatch(haystack: string, query: string): number {
  const h = foldTr(haystack)
  const q = foldTr(query)
  if (!q) return 0
  if (h === q) return 100
  if (h.startsWith(q)) return 80
  if (h.includes(` ${q}`)) return 65
  if (h.includes(q)) return 45
  return 0
}

export async function registerCatalogRoutes(app: FastifyInstance) {
  /* ---------- Herkese Açık Tanıtım (soundloop.app Landing) ve Vitrin ---------- */

  app.get('/api/public/landing', async () => {
    const totalPlays = ((db.prepare('SELECT COALESCE(SUM(plays), 0) as s FROM tracks').get() as { s: number }).s) || 0
    const totalTracks = (db.prepare('SELECT COUNT(*) as c FROM tracks').get() as { c: number }).c
    const totalArtists = (db.prepare('SELECT COUNT(*) as c FROM artists').get() as { c: number }).c
    const totalStations = (db.prepare('SELECT COUNT(*) as c FROM stations').get() as { c: number }).c

    const pubReleases = (db.prepare('SELECT * FROM releases ORDER BY release_date DESC LIMIT 24').all() as unknown as ReleaseRow[])
      .filter(isReleasePublic)
      .map(buildReleaseDTO)

    const lyricRow = db
      .prepare("SELECT * FROM tracks WHERE lyrics_lrc IS NOT NULL AND TRIM(lyrics_lrc) != '' ORDER BY plays DESC LIMIT 1")
      .get() as TrackRow | undefined
    const lyricTrack = lyricRow ? buildTrackDTO(lyricRow) : null

    return {
      stats: {
        totalPlays,
        totalTracks,
        totalArtists,
        totalStations,
        eqCount: 16,
        activeJams: countActiveJamRooms(),
      },
      releases: pubReleases,
      sampleLyrics: lyricTrack && lyricTrack.playable ? { track: lyricTrack, lyricsLrc: lyricRow!.lyrics_lrc } : null,
    }
  })

  app.get('/api/showcase', async () => {
    const rows = db.prepare('SELECT * FROM releases ORDER BY release_date DESC LIMIT 24').all() as unknown as ReleaseRow[]
    return rows.filter(isReleasePublic).map(buildReleaseRef)
  })

  /* ---------- Oturumdaki Karakter ve Cihazlar Arası Looped Senkron ---------- */

  app.get('/api/me', async (req) => {
    const auth = requireCharacter(req)
    return buildMe(auth.characterId, auth.account.role)
  })

  app.get('/api/me/playback', async (req) => {
    const auth = requireCharacter(req)
    const row = db.prepare('SELECT * FROM playback_states WHERE character_id = ?').get(auth.characterId) as
      | {
          track_id: string | null
          position_sec: number
          is_playing: number
          context_json: string | null
          queue_ids_json: string
          shuffle: number
          repeat_mode: string
          eq_preset: string
          volume: number
          device_name: string | null
          updated_at: number
        }
      | undefined
    if (!row) return null

    const trackRow = row.track_id ? (db.prepare('SELECT * FROM tracks WHERE id = ?').get(row.track_id) as TrackRow | undefined) : undefined
    const track = trackRow ? buildTrackDTO(trackRow) : null
    const queueIds = parseJson<string[]>(row.queue_ids_json, [])
    const queue = queueIds
      .map((id) => db.prepare('SELECT * FROM tracks WHERE id = ?').get(id) as TrackRow | undefined)
      .filter((t): t is TrackRow => Boolean(t))
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))

    return {
      track,
      positionSec: row.position_sec,
      isPlaying: Boolean(row.is_playing),
      context: parseJson<unknown>(row.context_json, null),
      queue,
      shuffle: Boolean(row.shuffle),
      repeat: row.repeat_mode,
      eq: row.eq_preset,
      volume: row.volume,
      deviceName: row.device_name,
      updatedAt: row.updated_at,
    }
  })

  app.put('/api/me/playback', async (req, reply) => {
    const auth = requireCharacter(req)
    const body = (req.body ?? {}) as {
      trackId?: string | null
      positionSec?: number
      isPlaying?: boolean
      context?: unknown
      queueIds?: string[]
      shuffle?: boolean
      repeat?: string
      eq?: string
      volume?: number
      deviceName?: string
    }
    const now = Date.now()
    db.prepare(
      `INSERT INTO playback_states (character_id, track_id, position_sec, is_playing, context_json, queue_ids_json, shuffle, repeat_mode, eq_preset, volume, device_name, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(character_id) DO UPDATE SET
         track_id = excluded.track_id,
         position_sec = excluded.position_sec,
         is_playing = excluded.is_playing,
         context_json = excluded.context_json,
         queue_ids_json = excluded.queue_ids_json,
         shuffle = excluded.shuffle,
         repeat_mode = excluded.repeat_mode,
         eq_preset = excluded.eq_preset,
         volume = excluded.volume,
         device_name = excluded.device_name,
         updated_at = excluded.updated_at`,
    ).run(
      auth.characterId,
      body.trackId ?? null,
      Math.max(0, Number(body.positionSec ?? 0)),
      body.isPlaying ? 1 : 0,
      body.context ? JSON.stringify(body.context) : null,
      JSON.stringify(Array.isArray(body.queueIds) ? body.queueIds.slice(0, 60) : []),
      body.shuffle ? 1 : 0,
      body.repeat ?? 'off',
      body.eq ?? 'flat',
      Math.max(0, Math.min(1, Number(body.volume ?? 0.75))),
      body.deviceName?.slice(0, 48) ?? null,
      now,
    )
    notifyCharacterPlayback(auth.characterId, undefined, { ...body, updatedAt: now })
    return reply.code(204).send()
  })

  /* ---------- Ana Sayfa Akışı ---------- */

  app.get('/api/home', async (req) => {
    const auth = requireCharacter(req)
    const genreMap = getGenreMap()

    const allReleases = db.prepare('SELECT * FROM releases ORDER BY release_date DESC, created_at DESC').all() as unknown as ReleaseRow[]
    const published = allReleases.filter((r) => computeEffectiveReleaseStatus(r) === 'published')
    const upcoming = allReleases.filter((r) => computeEffectiveReleaseStatus(r) === 'scheduled').reverse()

    // Öne çıkan vitrin (Admin tarafından seçilmişler veya en yeni yayınlar)
    const featRows = db.prepare('SELECT * FROM featured_items ORDER BY sort_order ASC').all() as Array<{
      id: string
      release_id: string
      headline: string
      blurb: string
    }>
    let featured = featRows
      .map((f) => {
        const r = allReleases.find((x) => x.id === f.release_id && isReleasePublic(x))
        return r ? { release: buildReleaseDTO(r), headline: f.headline, blurb: f.blurb } : null
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))

    if (featured.length === 0 && published.length > 0) {
      featured = published.slice(0, 3).map((r) => ({
        release: buildReleaseDTO(r),
        headline: r.type === 'album' ? 'Yeni albüm' : r.type === 'ep' ? 'Yeni EP' : 'Yeni single',
        blurb: r.description || `${buildReleaseDTO(r).artist.name} tarafından yayımlandı.`,
      }))
    }

    // Son dinlenen bağlamlar
    const recRows = db
      .prepare('SELECT kind, target_id, played_at FROM recent_contexts WHERE character_id = ? ORDER BY played_at DESC LIMIT 8')
      .all(auth.characterId) as Array<{ kind: string; target_id: string; played_at: number }>

    const recent = recRows
      .map((rc) => {
        if (rc.kind === 'release') {
          const r = db.prepare('SELECT * FROM releases WHERE id = ?').get(rc.target_id) as ReleaseRow | undefined
          return r && isReleasePublic(r) ? { kind: 'release' as const, at: rc.played_at, release: buildReleaseDTO(r) } : null
        }
        if (rc.kind === 'playlist') {
          const p = db.prepare('SELECT * FROM playlists WHERE id = ?').get(rc.target_id) as PlaylistRow | undefined
          return p && (p.is_public || p.owner_id === auth.characterId)
            ? { kind: 'playlist' as const, at: rc.played_at, playlist: buildPlaylistDTO(p) }
            : null
        }
        if (rc.kind === 'artist') {
          const a = db.prepare('SELECT * FROM artists WHERE id = ?').get(rc.target_id) as ArtistRow | undefined
          return a ? { kind: 'artist' as const, at: rc.played_at, artist: buildArtistDTO(a, genreMap) } : null
        }
        if (rc.kind === 'station') {
          const s = db.prepare('SELECT * FROM stations WHERE id = ?').get(rc.target_id) as StationRow | undefined
          return s ? { kind: 'station' as const, at: rc.played_at, station: buildStationDTO(s, genreMap) } : null
        }
        if (rc.kind === 'liked') {
          const cnt = (db.prepare('SELECT COUNT(*) as c FROM likes WHERE character_id = ?').get(auth.characterId) as { c: number }).c
          return cnt > 0 ? { kind: 'liked' as const, at: rc.played_at, count: cnt } : null
        }
        return null
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))

    const artistRows = db.prepare('SELECT * FROM artists').all() as unknown as ArtistRow[]
    const popularArtists = artistRows
      .map((a) => buildArtistDTO(a, genreMap))
      .sort((a, b) => b.monthlyListeners - a.monthlyListeners || b.followers - a.followers)
      .slice(0, 12)

    const trackRows = db.prepare('SELECT * FROM tracks ORDER BY plays DESC, created_at DESC LIMIT 30').all() as unknown as TrackRow[]
    const chart = trackRows
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
      .slice(0, 10)

    const edRows = db.prepare('SELECT * FROM playlists WHERE editorial = 1 ORDER BY updated_at DESC').all() as unknown as PlaylistRow[]
    const editorial = edRows.map(buildPlaylistDTO)

    const genres = [...genreMap.values()]
    const stations = (db.prepare('SELECT * FROM stations ORDER BY frequency ASC').all() as unknown as StationRow[]).map((s) =>
      buildStationDTO(s, genreMap),
    )

    return {
      featured,
      upcoming: upcoming.slice(0, 4).map(buildReleaseDTO),
      newReleases: published.slice(0, 14).map(buildReleaseDTO),
      recent,
      popularArtists,
      chart,
      editorial,
      genres,
      stations,
    }
  })

  /* ---------- Arama ---------- */

  app.get('/api/search', async (req) => {
    const auth = requireCharacter(req)
    const q = String((req.query as { q?: string }).q ?? '').trim()
    if (!q) {
      return { query: '', top: null, tracks: [], artists: [], releases: [], playlists: [], profiles: [] }
    }
    const genreMap = getGenreMap()

    const artists = (db.prepare('SELECT * FROM artists').all() as unknown as ArtistRow[])
      .map((a) => ({ dto: buildArtistDTO(a, genreMap), s: scoreMatch(a.name, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || b.dto.followers - a.dto.followers)
      .slice(0, 12)

    const releases = (db.prepare('SELECT * FROM releases').all() as unknown as ReleaseRow[])
      .filter(isReleasePublic)
      .map((r) => {
        const dto = buildReleaseDTO(r)
        return { dto, s: Math.max(scoreMatch(r.title, q), scoreMatch(dto.artist.name, q) * 0.7) }
      })
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 12)

    const tracks = (db.prepare('SELECT * FROM tracks').all() as unknown as TrackRow[])
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
      .map((dto) => ({
        dto,
        s: Math.max(scoreMatch(dto.title, q), ...dto.artists.map((a) => scoreMatch(a.name, q) * 0.75)),
      }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || b.dto.plays - a.dto.plays)
      .slice(0, 20)

    const playlists = (db.prepare('SELECT * FROM playlists').all() as unknown as PlaylistRow[])
      .filter((p) => p.is_public || p.owner_id === auth.characterId)
      .map((p) => ({ dto: buildPlaylistDTO(p), s: Math.max(scoreMatch(p.name, q), scoreMatch(p.description, q) * 0.5) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 12)

    const profiles = (db.prepare('SELECT * FROM characters').all() as unknown as CharacterRow[])
      .map((c) => ({ dto: buildCharacterPublic(c), s: Math.max(scoreMatch(c.name, q), scoreMatch(c.district, q) * 0.6) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 12)

    type Candidate = { score: number; top: unknown }
    const candidates: Candidate[] = []
    if (artists[0]) candidates.push({ score: artists[0].s + 5, top: { kind: 'artist', artist: artists[0].dto } })
    if (tracks[0]) candidates.push({ score: tracks[0].s, top: { kind: 'track', track: tracks[0].dto } })
    if (releases[0]) candidates.push({ score: releases[0].s, top: { kind: 'release', release: releases[0].dto } })
    if (playlists[0]) candidates.push({ score: playlists[0].s - 3, top: { kind: 'playlist', playlist: playlists[0].dto } })
    candidates.sort((a, b) => b.score - a.score)

    return {
      query: q,
      top: candidates[0]?.top ?? null,
      tracks: tracks.map((x) => x.dto),
      artists: artists.map((x) => x.dto),
      releases: releases.map((x) => x.dto),
      playlists: playlists.map((x) => x.dto),
      profiles: profiles.map((x) => x.dto),
    }
  })

  /* ---------- Türler, Plak Şirketleri, Sanatçılar, Yayınlar, Şarkılar, Profiller ---------- */

  app.get('/api/genres', async () => {
    const rows = db.prepare('SELECT * FROM genres ORDER BY sort_order ASC, name ASC').all() as unknown as GenreRow[]
    return rows.map(buildGenreDTO)
  })

  app.get('/api/genres/:id', async (req) => {
    requireCharacter(req)
    const { id } = req.params as { id: string }
    const gRow = db.prepare('SELECT * FROM genres WHERE id = ?').get(id) as GenreRow | undefined
    if (!gRow) throw new HttpError(404, 'NOT_FOUND', 'Tür bulunamadı.')
    const genre = buildGenreDTO(gRow)
    const genreMap = getGenreMap()

    const releases = (db.prepare('SELECT * FROM releases WHERE genre_id = ? ORDER BY release_date DESC').all(id) as unknown as ReleaseRow[])
      .filter(isReleasePublic)
      .map(buildReleaseDTO)

    const tracks = (db.prepare('SELECT * FROM tracks WHERE genre_id = ? ORDER BY plays DESC LIMIT 20').all(id) as unknown as TrackRow[])
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))

    const artists = (db.prepare('SELECT * FROM artists').all() as unknown as ArtistRow[])
      .filter((a) => parseJson<string[]>(a.genre_ids_json, []).includes(id))
      .map((a) => buildArtistDTO(a, genreMap))

    const playlists = (db.prepare('SELECT * FROM playlists WHERE is_public = 1').all() as unknown as PlaylistRow[])
      .map(buildPlaylistDTO)
      .filter((p) =>
        p.trackIds.some((tid) => {
          const tr = db.prepare('SELECT genre_id FROM tracks WHERE id = ?').get(tid) as { genre_id: string | null } | undefined
          return tr?.genre_id === id
        }),
      )

    return { genre, tracks, releases, artists, playlists }
  })

  app.get('/api/labels', async () => {
    const rows = db.prepare('SELECT * FROM labels ORDER BY name ASC').all() as unknown as LabelRow[]
    return rows.map(buildLabelDTO)
  })

  app.get('/api/labels/:id', async (req) => {
    requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM labels WHERE id = ?').get(id) as LabelRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Plak şirketi bulunamadı.')
    const genreMap = getGenreMap()
    const releases = (db.prepare('SELECT * FROM releases WHERE label_id = ? ORDER BY release_date DESC').all(id) as unknown as ReleaseRow[])
      .filter(isReleasePublic)
      .map(buildReleaseDTO)
    const artists = (db.prepare('SELECT * FROM artists WHERE label_id = ? ORDER BY name ASC').all(id) as unknown as ArtistRow[]).map((a) =>
      buildArtistDTO(a, genreMap),
    )
    return { label: buildLabelDTO(row), releases, artists }
  })

  app.get('/api/artists', async () => {
    const genreMap = getGenreMap()
    const rows = db.prepare('SELECT * FROM artists ORDER BY name ASC').all() as unknown as ArtistRow[]
    return rows.map((r) => buildArtistDTO(r, genreMap))
  })

  app.get('/api/artists/:id', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as ArtistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Sanatçı bulunamadı.')
    const genreMap = getGenreMap()
    const artist = buildArtistDTO(row, genreMap)

    const allArtistReleases = db
      .prepare('SELECT * FROM releases WHERE artist_id = ? ORDER BY release_date DESC')
      .all(id) as unknown as ReleaseRow[]
    const publishedRels = allArtistReleases.filter((r) => computeEffectiveReleaseStatus(r) === 'published')
    const upcomingRels = allArtistReleases.filter((r) => computeEffectiveReleaseStatus(r) === 'scheduled')

    const allTracks = db.prepare('SELECT * FROM tracks ORDER BY plays DESC').all() as unknown as TrackRow[]
    const popular = allTracks
      .filter((t) => {
        const aIds = parseJson<string[]>(t.artist_ids_json, [])
        const fIds = parseJson<string[]>(t.featured_artist_ids_json, [])
        return aIds.includes(id) || fIds.includes(id)
      })
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
      .slice(0, 10)

    const appearsReleaseIds = new Set(
      allTracks
        .filter((t) => parseJson<string[]>(t.featured_artist_ids_json, []).includes(id))
        .map((t) => t.release_id),
    )
    const appearsOn = [...appearsReleaseIds]
      .map((rid) => db.prepare('SELECT * FROM releases WHERE id = ?').get(rid) as ReleaseRow | undefined)
      .filter((r): r is ReleaseRow => Boolean(r && r.artist_id !== id && isReleasePublic(r)))
      .map(buildReleaseDTO)

    const related = (db.prepare('SELECT * FROM artists WHERE id != ?').all(id) as unknown as ArtistRow[])
      .filter((a) => {
        const gIds = parseJson<string[]>(a.genre_ids_json, [])
        return gIds.some((g) => artist.genreIds.includes(g)) || (artist.labelId && a.label_id === artist.labelId)
      })
      .map((a) => buildArtistDTO(a, genreMap))
      .slice(0, 8)

    const isFollowing = Boolean(
      db.prepare("SELECT 1 FROM follows WHERE character_id = ? AND target_kind = 'artist' AND target_id = ?").get(auth.characterId, id),
    )

    return {
      artist,
      popular,
      releases: publishedRels.map(buildReleaseDTO),
      upcoming: upcomingRels.map(buildReleaseDTO),
      appearsOn,
      related,
      isFollowing,
    }
  })

  app.get('/api/releases/:id', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM releases WHERE id = ?').get(id) as ReleaseRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Yayın bulunamadı.')

    const artistOwner = db.prepare('SELECT owner_character_id FROM artists WHERE id = ?').get(row.artist_id) as
      | { owner_character_id: string | null }
      | undefined
    const canSeeUnlisted = auth.account.role === 'admin' || artistOwner?.owner_character_id === auth.characterId
    if (!isReleasePublic(row) && !canSeeUnlisted) {
      throw new HttpError(404, 'NOT_FOUND', 'Yayın bulunamadı.')
    }

    const release = buildReleaseDTO(row)
    const trackRows = db.prepare('SELECT * FROM tracks WHERE release_id = ? ORDER BY track_number ASC').all(id) as unknown as TrackRow[]
    const tracks = trackRows.map((t) => buildTrackDTO(t, row)).filter((t): t is NonNullable<typeof t> => Boolean(t))

    const moreByArtist = (
      db
        .prepare('SELECT * FROM releases WHERE artist_id = ? AND id != ? ORDER BY release_date DESC')
        .all(row.artist_id, id) as unknown as ReleaseRow[]
    )
      .filter(isReleasePublic)
      .slice(0, 8)
      .map(buildReleaseDTO)

    const isSaved = Boolean(db.prepare('SELECT 1 FROM saved_releases WHERE character_id = ? AND release_id = ?').get(auth.characterId, id))
    const isPresaved = Boolean(db.prepare('SELECT 1 FROM presaves WHERE character_id = ? AND release_id = ?').get(auth.characterId, id))

    return {
      release,
      tracks,
      label: getLabel(row.label_id),
      moreByArtist,
      isSaved,
      isPresaved,
    }
  })

  app.get('/api/tracks/:id', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM tracks WHERE id = ?').get(id) as TrackRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Şarkı bulunamadı.')
    const rel = db.prepare('SELECT * FROM releases WHERE id = ?').get(row.release_id) as ReleaseRow | undefined
    if (!rel) throw new HttpError(404, 'NOT_FOUND', 'Yayın bulunamadı.')

    const artistOwner = db.prepare('SELECT owner_character_id FROM artists WHERE id = ?').get(rel.artist_id) as
      | { owner_character_id: string | null }
      | undefined
    if (!isReleasePublic(rel) && auth.account.role !== 'admin' && artistOwner?.owner_character_id !== auth.characterId) {
      throw new HttpError(404, 'NOT_FOUND', 'Şarkı bulunamadı.')
    }

    const track = buildTrackDTO(row, rel)!
    const credits = parseJson<Array<{ role: string; names: string[] }>>(row.credits_json, [])
    const primaryArtistId = track.artists[0]?.id ?? rel.artist_id

    const moreByArtist = (db.prepare('SELECT * FROM tracks WHERE id != ? ORDER BY plays DESC LIMIT 20').all(id) as unknown as TrackRow[])
      .filter((t) => parseJson<string[]>(t.artist_ids_json, []).includes(primaryArtistId))
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
      .slice(0, 6)

    return {
      track,
      lyricsLrc: row.lyrics_lrc ?? null,
      credits,
      label: getLabel(rel.label_id),
      moreByArtist,
    }
  })

  app.get('/api/profiles/:id', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM characters WHERE id = ?').get(id) as CharacterRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Profil bulunamadı.')

    const genreMap = getGenreMap()
    const isMe = id === auth.characterId
    const isFollowing = Boolean(
      db.prepare("SELECT 1 FROM follows WHERE character_id = ? AND target_kind = 'character' AND target_id = ?").get(auth.characterId, id),
    )

    const playlists = (
      db
        .prepare('SELECT * FROM playlists WHERE owner_id = ? AND editorial = 0 AND is_public = 1 ORDER BY updated_at DESC')
        .all(id) as unknown as PlaylistRow[]
    ).map(buildPlaylistDTO)

    const since30 = Date.now() - 30 * 86_400_000
    const topTrackRows = db
      .prepare(
        `SELECT t.*, COUNT(pe.id) as cnt
         FROM play_events pe
         JOIN tracks t ON t.id = pe.track_id
         WHERE pe.character_id = ? AND pe.played_at >= ?
         GROUP BY t.id
         ORDER BY cnt DESC
         LIMIT 8`,
      )
      .all(id, since30) as unknown as TrackRow[]

    const topTracks = isMe
      ? topTrackRows.map((t) => buildTrackDTO(t)).filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
      : []

    const topArtistIds = new Map<string, number>()
    for (const tr of topTrackRows) {
      for (const aid of parseJson<string[]>(tr.artist_ids_json, [])) {
        topArtistIds.set(aid, (topArtistIds.get(aid) ?? 0) + 1)
      }
    }
    const topArtists = [...topArtistIds.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([aid]) => db.prepare('SELECT * FROM artists WHERE id = ?').get(aid) as ArtistRow | undefined)
      .filter((a): a is ArtistRow => Boolean(a))
      .map((a) => buildArtistDTO(a, genreMap))

    const artistRow = row.artist_id ? (db.prepare('SELECT * FROM artists WHERE id = ?').get(row.artist_id) as ArtistRow | undefined) : undefined
    const followingArtistRows = db
      .prepare("SELECT target_id FROM follows WHERE character_id = ? AND target_kind = 'artist' ORDER BY created_at DESC")
      .all(id) as Array<{ target_id: string }>
    const followingArtists = followingArtistRows
      .map((f) => db.prepare('SELECT * FROM artists WHERE id = ?').get(f.target_id) as ArtistRow | undefined)
      .filter((a): a is ArtistRow => Boolean(a))
      .map((a) => buildArtistDTO(a, genreMap))

    return {
      character: buildCharacterPublic(row),
      isMe,
      isFollowing,
      playlists,
      topArtists,
      topTracks,
      artist: artistRow ? buildArtistDTO(artistRow, genreMap) : null,
      followingArtists,
    }
  })

  /* ---------- Kütüphane ve Çalma Listeleri ---------- */

  app.get('/api/me/library', async (req) => {
    const auth = requireCharacter(req)
    const genreMap = getGenreMap()

    const ownedPlaylists = db
      .prepare('SELECT * FROM playlists WHERE owner_id = ? AND editorial = 0 ORDER BY updated_at DESC')
      .all(auth.characterId) as unknown as PlaylistRow[]

    const followedPlIds = db
      .prepare("SELECT target_id FROM follows WHERE character_id = ? AND target_kind = 'playlist' ORDER BY created_at DESC")
      .all(auth.characterId) as Array<{ target_id: string }>
    const followedPlaylists = followedPlIds
      .map((f) => db.prepare('SELECT * FROM playlists WHERE id = ? AND is_public = 1').get(f.target_id) as PlaylistRow | undefined)
      .filter((p): p is PlaylistRow => Boolean(p && p.owner_id !== auth.characterId))

    const likedTrackIds = (
      db.prepare('SELECT track_id FROM likes WHERE character_id = ? ORDER BY created_at DESC').all(auth.characterId) as Array<{
        track_id: string
      }>
    ).map((x) => x.track_id)

    const savedRelIds = db
      .prepare('SELECT release_id FROM saved_releases WHERE character_id = ? ORDER BY created_at DESC')
      .all(auth.characterId) as Array<{ release_id: string }>
    const savedReleases = savedRelIds
      .map((s) => db.prepare('SELECT * FROM releases WHERE id = ?').get(s.release_id) as ReleaseRow | undefined)
      .filter((r): r is ReleaseRow => Boolean(r && isReleasePublic(r)))
      .map(buildReleaseDTO)

    const followedArtIds = db
      .prepare("SELECT target_id FROM follows WHERE character_id = ? AND target_kind = 'artist' ORDER BY created_at DESC")
      .all(auth.characterId) as Array<{ target_id: string }>
    const followedArtists = followedArtIds
      .map((f) => db.prepare('SELECT * FROM artists WHERE id = ?').get(f.target_id) as ArtistRow | undefined)
      .filter((a): a is ArtistRow => Boolean(a))
      .map((a) => buildArtistDTO(a, genreMap))

    const presavedReleaseIds = (
      db.prepare('SELECT release_id FROM presaves WHERE character_id = ?').all(auth.characterId) as Array<{ release_id: string }>
    ).map((x) => x.release_id)

    return {
      playlists: [...ownedPlaylists, ...followedPlaylists].map(buildPlaylistDTO),
      likedTrackIds,
      savedReleases,
      followedArtists,
      presavedReleaseIds,
    }
  })

  app.get('/api/me/likes', async (req) => {
    const auth = requireCharacter(req)
    const rows = db
      .prepare(
        `SELECT t.* FROM likes l
         JOIN tracks t ON t.id = l.track_id
         WHERE l.character_id = ?
         ORDER BY l.created_at DESC`,
      )
      .all(auth.characterId) as unknown as TrackRow[]
    return rows.map((t) => buildTrackDTO(t)).filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
  })

  app.put('/api/me/likes/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    db.prepare('INSERT OR IGNORE INTO likes (character_id, track_id, created_at) VALUES (?, ?, ?)').run(
      auth.characterId,
      id,
      new Date().toISOString(),
    )
    return reply.code(204).send()
  })

  app.delete('/api/me/likes/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM likes WHERE character_id = ? AND track_id = ?').run(auth.characterId, id)
    return reply.code(204).send()
  })

  app.put('/api/me/saved-releases/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    db.prepare('INSERT OR IGNORE INTO saved_releases (character_id, release_id, created_at) VALUES (?, ?, ?)').run(
      auth.characterId,
      id,
      new Date().toISOString(),
    )
    return reply.code(204).send()
  })

  app.delete('/api/me/saved-releases/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM saved_releases WHERE character_id = ? AND release_id = ?').run(auth.characterId, id)
    return reply.code(204).send()
  })

  app.put('/api/me/presaves/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    db.prepare('INSERT OR IGNORE INTO presaves (character_id, release_id, created_at) VALUES (?, ?, ?)').run(
      auth.characterId,
      id,
      new Date().toISOString(),
    )
    return reply.code(204).send()
  })

  app.delete('/api/me/presaves/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    db.prepare('DELETE FROM presaves WHERE character_id = ? AND release_id = ?').run(auth.characterId, id)
    return reply.code(204).send()
  })

  for (const [plural, kind] of [
    ['artists', 'artist'],
    ['playlists', 'playlist'],
    ['characters', 'character'],
  ] as const) {
    app.put(`/api/me/following/${plural}/:id`, async (req, reply) => {
      const auth = requireCharacter(req)
      const { id } = req.params as { id: string }
      db.prepare('INSERT OR IGNORE INTO follows (character_id, target_kind, target_id, created_at) VALUES (?, ?, ?, ?)').run(
        auth.characterId,
        kind,
        id,
        new Date().toISOString(),
      )
      return reply.code(204).send()
    })

    app.delete(`/api/me/following/${plural}/:id`, async (req, reply) => {
      const auth = requireCharacter(req)
      const { id } = req.params as { id: string }
      db.prepare('DELETE FROM follows WHERE character_id = ? AND target_kind = ? AND target_id = ?').run(auth.characterId, kind, id)
      return reply.code(204).send()
    })
  }

  app.get('/api/playlists/:id', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as PlaylistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Çalma listesi bulunamadı.')

    const isOwner = row.owner_id === auth.characterId || (Boolean(row.editorial) && auth.account.role === 'admin')
    if (!row.is_public && !isOwner) {
      throw new HttpError(404, 'NOT_FOUND', 'Bu çalma listesi gizli.')
    }

    const dto = buildPlaylistDTO(row)
    const tracks = dto.trackIds
      .map((tid) => db.prepare('SELECT * FROM tracks WHERE id = ?').get(tid) as TrackRow | undefined)
      .filter((t): t is TrackRow => Boolean(t))
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))

    const isFollowing = Boolean(
      db.prepare("SELECT 1 FROM follows WHERE character_id = ? AND target_kind = 'playlist' AND target_id = ?").get(auth.characterId, id),
    )

    return { playlist: dto, tracks, isOwner, isFollowing }
  })

  app.get('/api/playlists/:id/recommendations', async (req) => {
    requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as PlaylistRow | undefined
    if (!row) return []
    const existing = new Set(parseJson<string[]>(row.track_ids_json, []))
    const candidates = db.prepare('SELECT * FROM tracks ORDER BY plays DESC, created_at DESC LIMIT 30').all() as unknown as TrackRow[]
    return candidates
      .filter((t) => !existing.has(t.id))
      .map((t) => buildTrackDTO(t))
      .filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
      .slice(0, 8)
  })

  app.post('/api/playlists', async (req) => {
    const auth = requireCharacter(req)
    const me = buildMe(auth.characterId, auth.account.role)
    if (!me.canCreatePlaylist) {
      throw new HttpError(403, 'PLAYLIST_LIMIT', 'Planındaki çalma listesi sınırına ulaştın.')
    }

    const body = (req.body ?? {}) as { name?: string; description?: string; isPublic?: boolean; trackIds?: string[]; coverUrl?: string }
    const count = me.playlistCount + 1
    const name = (body.name ?? '').trim() || `Çalma Listem #${count}`
    const id = uniqueSlug('playlists', `pl-${name}`)
    const now = new Date().toISOString()
    const coverJson = body.coverUrl
      ? JSON.stringify({ palette: DEFAULT_PALETTE, pattern: 'blob', seed: id, imageUrl: body.coverUrl })
      : null

    db.prepare(
      `INSERT INTO playlists (id, name, description, owner_id, owner_name, is_public, editorial, track_ids_json, cover_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    ).run(
      id,
      name.slice(0, 60),
      (body.description ?? '').trim().slice(0, 240),
      auth.characterId,
      me.character.name,
      body.isPublic === false ? 0 : 1,
      JSON.stringify(Array.isArray(body.trackIds) ? body.trackIds : []),
      coverJson,
      now,
      now,
    )

    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as unknown as PlaylistRow
    return buildPlaylistDTO(row)
  })

  app.patch('/api/playlists/:id', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as PlaylistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Liste bulunamadı.')
    const canEdit = row.owner_id === auth.characterId || (Boolean(row.editorial) && auth.account.role === 'admin')
    if (!canEdit) throw new HttpError(403, 'FORBIDDEN', 'Bu listeyi düzenleme yetkin yok.')

    const body = (req.body ?? {}) as { name?: string; description?: string; isPublic?: boolean; coverUrl?: string | null }
    const name = body.name !== undefined ? body.name.trim().slice(0, 60) || row.name : row.name
    const description = body.description !== undefined ? body.description.trim().slice(0, 240) : row.description
    const isPublic = body.isPublic !== undefined ? (body.isPublic ? 1 : 0) : row.is_public
    let coverJson = row.cover_json
    if (body.coverUrl !== undefined) {
      coverJson = body.coverUrl
        ? JSON.stringify({ palette: DEFAULT_PALETTE, pattern: 'blob', seed: id, imageUrl: body.coverUrl })
        : null
    }

    db.prepare('UPDATE playlists SET name = ?, description = ?, is_public = ?, cover_json = ?, updated_at = ? WHERE id = ?').run(
      name,
      description,
      isPublic,
      coverJson,
      new Date().toISOString(),
      id,
    )
    return buildPlaylistDTO(db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as unknown as PlaylistRow)
  })

  app.delete('/api/playlists/:id', async (req, reply) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as PlaylistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Liste bulunamadı.')
    const canEdit = row.owner_id === auth.characterId || (Boolean(row.editorial) && auth.account.role === 'admin')
    if (!canEdit) throw new HttpError(403, 'FORBIDDEN', 'Bu listeyi silme yetkin yok.')

    db.prepare("DELETE FROM follows WHERE target_kind = 'playlist' AND target_id = ?").run(id)
    db.prepare('DELETE FROM playlists WHERE id = ?').run(id)
    return reply.code(204).send()
  })

  app.post('/api/playlists/:id/tracks', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as PlaylistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Liste bulunamadı.')
    const canEdit = row.owner_id === auth.characterId || (Boolean(row.editorial) && auth.account.role === 'admin')
    if (!canEdit) throw new HttpError(403, 'FORBIDDEN', 'Yetkisiz işlem.')

    const { trackIds = [] } = (req.body ?? {}) as { trackIds?: string[] }
    const existing = parseJson<string[]>(row.track_ids_json, [])
    for (const tid of trackIds) {
      if (!existing.includes(tid)) existing.push(tid)
    }
    db.prepare('UPDATE playlists SET track_ids_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(existing),
      new Date().toISOString(),
      id,
    )
    return buildPlaylistDTO(db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as unknown as PlaylistRow)
  })

  app.delete('/api/playlists/:id/tracks/:position', async (req) => {
    const auth = requireCharacter(req)
    const { id, position } = req.params as { id: string; position: string }
    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as PlaylistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Liste bulunamadı.')
    const canEdit = row.owner_id === auth.characterId || (Boolean(row.editorial) && auth.account.role === 'admin')
    if (!canEdit) throw new HttpError(403, 'FORBIDDEN', 'Yetkisiz işlem.')

    const pos = parseInt(position, 10)
    const existing = parseJson<string[]>(row.track_ids_json, [])
    if (pos >= 0 && pos < existing.length) existing.splice(pos, 1)
    db.prepare('UPDATE playlists SET track_ids_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(existing),
      new Date().toISOString(),
      id,
    )
    return buildPlaylistDTO(db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as unknown as PlaylistRow)
  })

  app.post('/api/playlists/:id/tracks/move', async (req) => {
    const auth = requireCharacter(req)
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as PlaylistRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Liste bulunamadı.')
    const canEdit = row.owner_id === auth.characterId || (Boolean(row.editorial) && auth.account.role === 'admin')
    if (!canEdit) throw new HttpError(403, 'FORBIDDEN', 'Yetkisiz işlem.')

    const { from, to } = (req.body ?? {}) as { from: number; to: number }
    const existing = parseJson<string[]>(row.track_ids_json, [])
    if (from >= 0 && from < existing.length && to >= 0 && to < existing.length) {
      const [moved] = existing.splice(from, 1)
      existing.splice(to, 0, moved)
    }
    db.prepare('UPDATE playlists SET track_ids_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(existing),
      new Date().toISOString(),
      id,
    )
    return buildPlaylistDTO(db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as unknown as PlaylistRow)
  })

  /* ---------- Dinlenme Kaydı ---------- */

  app.post('/api/me/plays', async (req, reply) => {
    const auth = requireCharacter(req)
    const { trackId, context } = (req.body ?? {}) as {
      trackId?: string
      context?: { kind: string; id: string }
    }
    const now = Date.now()
    if (trackId) {
      const exists = db.prepare('SELECT 1 FROM tracks WHERE id = ?').get(trackId)
      if (exists) {
        db.prepare('UPDATE tracks SET plays = plays + 1 WHERE id = ?').run(trackId)
        db.prepare('INSERT INTO play_events (character_id, track_id, played_at) VALUES (?, ?, ?)').run(auth.characterId, trackId, now)
      }
    }
    if (context?.kind && context?.id) {
      db.prepare(
        `INSERT INTO recent_contexts (character_id, kind, target_id, played_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(character_id, kind, target_id) DO UPDATE SET played_at = excluded.played_at`,
      ).run(auth.characterId, context.kind, context.id, now)
    }
    return reply.code(204).send()
  })

  /* ---------- Canlı Radyo, Planlar ve Sesli Reklamlar ---------- */

  app.get('/api/stations', async () => {
    const genreMap = getGenreMap()
    const rows = db.prepare('SELECT * FROM stations ORDER BY CAST(frequency AS REAL) ASC').all() as unknown as StationRow[]
    return rows.map((r) => buildStationDTO(r, genreMap))
  })

  app.get('/api/stations/:id/now-playing', async (req) => {
    const { id } = req.params as { id: string }
    const row = db.prepare('SELECT * FROM stations WHERE id = ?').get(id) as StationRow | undefined
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Radyo istasyonu bulunamadı.')
    return computeStationNowPlaying(row, countStationListeners(id))
  })

  app.get('/api/plans', async () => {
    const rows = db.prepare('SELECT * FROM plans ORDER BY sort_order ASC, price_monthly ASC').all() as unknown as PlanRow[]
    const plans = rows.map(buildPlanDTO)
    const compare =
      plans.length > 0
        ? [
            {
              label: 'Çalma listesi sınırı',
              values: Object.fromEntries(plans.map((p) => [p.id, String(p.playlistLimit)])),
            },
            {
              label: 'Şarkı arası sesli reklam',
              values: Object.fromEntries(plans.map((p) => [p.id, p.ads ? 'Var' : 'Yok'])),
            },
            {
              label: '16 EQ ön ayarı ve özel ekolayzır',
              values: Object.fromEntries(plans.map((p) => [p.id, p.eq])),
            },
            {
              label: 'Senkron sözler ve Jam oturumları',
              values: Object.fromEntries(plans.map((p) => [p.id, true])),
            },
            {
              label: 'Profilde Premium rozeti',
              values: Object.fromEntries(plans.map((p) => [p.id, p.priceMonthly > 0])),
            },
          ]
        : []
    return { plans, compare }
  })

  app.post('/api/me/subscription', async (req) => {
    const auth = requireCharacter(req)
    const { planId } = (req.body ?? {}) as { planId?: string }
    if (!planId) throw new HttpError(400, 'VALIDATION', 'Plan seçilmedi.')
    const planRow = db.prepare('SELECT * FROM plans WHERE id = ?').get(planId) as PlanRow | undefined
    if (!planRow) throw new HttpError(404, 'NOT_FOUND', 'Plan bulunamadı.')

    const charRow = db.prepare('SELECT * FROM characters WHERE id = ?').get(auth.characterId) as unknown as CharacterRow
    if (charRow.balance < planRow.price_monthly) {
      throw new HttpError(400, 'INSUFFICIENT_FUNDS', 'Oyun içi bakiyen bu plan için yetersiz.')
    }

    db.prepare('UPDATE characters SET plan_id = ?, balance = balance - ? WHERE id = ?').run(
      planRow.id,
      planRow.price_monthly,
      auth.characterId,
    )
    return buildMe(auth.characterId, auth.account.role)
  })

  app.delete('/api/me/subscription', async (req) => {
    const auth = requireCharacter(req)
    const defaultPlan = db.prepare('SELECT id FROM plans WHERE is_default = 1 OR price_monthly = 0 ORDER BY is_default DESC LIMIT 1').get() as
      | { id: string }
      | undefined
    db.prepare('UPDATE characters SET plan_id = ? WHERE id = ?').run(defaultPlan?.id ?? null, auth.characterId)
    return buildMe(auth.characterId, auth.account.role)
  })

  app.get('/api/ads/next', async () => {
    const rows = db.prepare('SELECT * FROM ads WHERE active = 1').all() as Array<{
      id: string
      sponsor: string
      line: string
      audio_url: string | null
      cover_url: string | null
      duration_sec: number
      palette_json: string
    }>
    if (rows.length === 0) {
      return null
    }
    const picked = rows[Math.floor(Math.random() * rows.length)]
    return {
      id: picked.id,
      sponsor: picked.sponsor,
      line: picked.line,
      audioUrl: picked.audio_url ?? undefined,
      coverUrl: picked.cover_url ?? undefined,
      durationSec: picked.duration_sec,
      palette: parseJson<Palette>(picked.palette_json, DEFAULT_PALETTE),
    }
  })

  /* ---------- Jam Oturumu REST Uçları ---------- */

  app.get('/api/jam', async (req) => {
    requireCharacter(req)
    return listActiveJamRooms()
  })

  app.get('/api/jam/:code', async (req) => {
    requireCharacter(req)
    const { code } = req.params as { code: string }
    const room = getJamRoom(code)
    if (!room) throw new HttpError(404, 'NOT_FOUND', 'Jam oturumu bulunamadı veya sona erdi.')
    return room
  })

  app.post('/api/jam', async (req) => {
    const auth = requireCharacter(req)
    const body = (req.body ?? {}) as {
      name?: string
      allowGuestControl?: boolean
      currentTrackId?: string | null
      positionSec?: number
      isPlaying?: boolean
      queueIds?: string[]
    }
    return createJamRoom({
      hostCharacterId: auth.characterId,
      name: body.name,
      allowGuestControl: body.allowGuestControl,
      currentTrackId: body.currentTrackId,
      positionSec: body.positionSec,
      isPlaying: body.isPlaying,
      queueIds: body.queueIds,
    })
  })

  app.get('/api/health', async (req) => {
    const auth = getAuth(req)
    return { ok: true, authenticated: Boolean(auth) }
  })
}
