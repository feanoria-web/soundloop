import { db, parseJson } from './db.ts'

export type Palette = [string, string, string]

export const DEFAULT_PALETTE: Palette = ['#22c55e', '#16a34a', '#07080a']

export interface CoverSpec {
  palette: Palette
  pattern: string
  seed: string
  text?: string
  imageUrl?: string
}

export interface GenreRow {
  id: string
  name: string
  blurb: string
  palette_json: string
  sort_order: number
}

export interface LabelRow {
  id: string
  name: string
  city: string
  founded: number
  blurb: string
  logo_url: string | null
}

export interface ArtistRow {
  id: string
  name: string
  bio: string
  district: string
  genre_ids_json: string
  label_id: string | null
  verified: number
  avatar_url: string | null
  banner_url: string | null
  palette_json: string
  members_json: string
  owner_character_id: string | null
  since: number
  created_at: string
}

export interface ReleaseRow {
  id: string
  title: string
  type: 'album' | 'ep' | 'single'
  artist_id: string
  release_date: string
  label_id: string | null
  genre_id: string | null
  cover_json: string
  status: 'published' | 'scheduled' | 'review' | 'rejected'
  description: string | null
  reject_reason: string | null
  created_at: string
}

export interface TrackRow {
  id: string
  title: string
  release_id: string
  artist_ids_json: string
  featured_artist_ids_json: string
  track_number: number
  duration_sec: number
  audio_url: string
  plays: number
  explicit: number
  genre_id: string | null
  lyrics_lrc: string | null
  credits_json: string
  created_at: string
}

export interface PlaylistRow {
  id: string
  name: string
  description: string
  owner_id: string
  owner_name: string
  is_public: number
  editorial: number
  track_ids_json: string
  cover_json: string | null
  created_at: string
  updated_at: string
}

export interface StationRow {
  id: string
  name: string
  frequency: string
  tagline: string
  genre_ids_json: string
  palette_json: string
  cover_url: string | null
  stream_url: string | null
  rotation_json: string
  schedule_json: string
  base_listeners: number
  created_at: string
}

export interface PlanRow {
  id: string
  name: string
  price_monthly: number
  tagline: string
  playlist_limit: number
  ads: number
  eq: number
  is_default: number
  requirement: string | null
  highlights_json: string
  sort_order: number
}

export interface CharacterRow {
  id: string
  account_id: string
  gtaw_char_id: string | null
  name: string
  district: string
  bio: string
  avatar_url: string | null
  palette_json: string
  plan_id: string | null
  balance: number
  artist_id: string | null
  created_at: string
}

export function computeEffectiveReleaseStatus(r: ReleaseRow): 'published' | 'scheduled' | 'review' | 'rejected' {
  if (r.status === 'review' || r.status === 'rejected') return r.status
  return new Date(r.release_date).getTime() > Date.now() ? 'scheduled' : 'published'
}

export function isReleasePublic(r: ReleaseRow): boolean {
  const s = computeEffectiveReleaseStatus(r)
  return s === 'published' || s === 'scheduled'
}

export function buildGenreDTO(row: GenreRow) {
  return {
    id: row.id,
    name: row.name,
    blurb: row.blurb,
    palette: parseJson<Palette>(row.palette_json, DEFAULT_PALETTE),
  }
}

export function buildLabelDTO(row: LabelRow) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    founded: row.founded,
    blurb: row.blurb,
    logoUrl: row.logo_url ?? undefined,
  }
}

export function getGenreMap() {
  const rows = db.prepare('SELECT * FROM genres ORDER BY sort_order ASC, name ASC').all() as unknown as GenreRow[]
  return new Map(rows.map((r) => [r.id, buildGenreDTO(r)]))
}

export function getLabel(id: string | null) {
  if (!id) return null
  const row = db.prepare('SELECT * FROM labels WHERE id = ?').get(id) as LabelRow | undefined
  return row ? buildLabelDTO(row) : null
}

export function buildArtistRef(artistId: string) {
  const row = db.prepare('SELECT id, name, palette_json, avatar_url FROM artists WHERE id = ?').get(artistId) as
    | { id: string; name: string; palette_json: string; avatar_url: string | null }
    | undefined
  return {
    id: artistId,
    name: row?.name ?? 'Sanatçı',
    palette: parseJson<Palette>(row?.palette_json, DEFAULT_PALETTE),
    avatarUrl: row?.avatar_url ?? undefined,
  }
}

export function countFollowers(kind: 'artist' | 'playlist' | 'character', targetId: string): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM follows WHERE target_kind = ? AND target_id = ?').get(kind, targetId) as { cnt: number }
  return row.cnt
}

export function countFollowing(characterId: string): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM follows WHERE character_id = ?').get(characterId) as { cnt: number }
  return row.cnt
}

export function countMonthlyListeners(artistId: string): number {
  const since = Date.now() - 28 * 86_400_000
  const row = db
    .prepare(
      `SELECT COUNT(DISTINCT pe.character_id) as cnt
       FROM play_events pe
       JOIN tracks t ON t.id = pe.track_id
       JOIN releases r ON r.id = t.release_id
       WHERE r.artist_id = ? AND pe.played_at >= ? AND pe.character_id IS NOT NULL`,
    )
    .get(artistId, since) as { cnt: number }
  return row.cnt
}

export function buildArtistDTO(row: ArtistRow, genreMap?: Map<string, ReturnType<typeof buildGenreDTO>>) {
  const gMap = genreMap ?? getGenreMap()
  const genreIds = parseJson<string[]>(row.genre_ids_json, [])
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    district: row.district,
    genreIds,
    labelId: row.label_id,
    verified: Boolean(row.verified),
    monthlyListeners: countMonthlyListeners(row.id),
    followers: countFollowers('artist', row.id),
    palette: parseJson<Palette>(row.palette_json, DEFAULT_PALETTE),
    avatarUrl: row.avatar_url ?? undefined,
    bannerUrl: row.banner_url ?? undefined,
    members: parseJson<string[]>(row.members_json, []),
    ownerCharacterId: row.owner_character_id,
    since: row.since,
    genres: genreIds.map((id) => gMap.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x)),
    label: getLabel(row.label_id),
  }
}

export function buildReleaseRef(row: ReleaseRow) {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    cover: parseJson<CoverSpec>(row.cover_json, { palette: DEFAULT_PALETTE, pattern: 'blob', seed: row.id }),
    releaseDate: row.release_date,
  }
}

export function buildTrackDTO(row: TrackRow, releaseRow?: ReleaseRow) {
  const rel = releaseRow ?? (db.prepare('SELECT * FROM releases WHERE id = ?').get(row.release_id) as ReleaseRow | undefined)
  if (!rel) return null
  const artistIds = parseJson<string[]>(row.artist_ids_json, [rel.artist_id])
  const featuredIds = parseJson<string[]>(row.featured_artist_ids_json, [])
  const status = computeEffectiveReleaseStatus(rel)
  return {
    id: row.id,
    title: row.title,
    releaseId: row.release_id,
    artistIds,
    featuredArtistIds: featuredIds,
    trackNumber: row.track_number,
    durationSec: row.duration_sec,
    audioUrl: row.audio_url,
    plays: row.plays,
    explicit: Boolean(row.explicit),
    genreId: row.genre_id ?? rel.genre_id ?? '',
    hasLyrics: Boolean(row.lyrics_lrc && row.lyrics_lrc.trim().length > 0),
    artists: artistIds.map(buildArtistRef),
    featured: featuredIds.map(buildArtistRef),
    release: buildReleaseRef(rel),
    playable: status === 'published' && Boolean(row.audio_url),
  }
}

export function buildReleaseDTO(row: ReleaseRow) {
  const tracks = db.prepare('SELECT id, duration_sec FROM tracks WHERE release_id = ? ORDER BY track_number ASC').all(row.id) as Array<{
    id: string
    duration_sec: number
  }>
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    artistId: row.artist_id,
    releaseDate: row.release_date,
    labelId: row.label_id,
    genreId: row.genre_id ?? '',
    cover: parseJson<CoverSpec>(row.cover_json, { palette: DEFAULT_PALETTE, pattern: 'blob', seed: row.id }),
    trackIds: tracks.map((t) => t.id),
    status: computeEffectiveReleaseStatus(row),
    description: row.description ?? undefined,
    rejectReason: row.reject_reason ?? undefined,
    artist: buildArtistRef(row.artist_id),
    trackCount: tracks.length,
    totalDurationSec: tracks.reduce((sum, t) => sum + t.duration_sec, 0),
  }
}

export function buildPlaylistDTO(row: PlaylistRow) {
  const rawIds = parseJson<string[]>(row.track_ids_json, [])
  const validTracks: Array<{ id: string; duration_sec: number; release_id: string }> = []
  const getTrackStmt = db.prepare('SELECT id, duration_sec, release_id FROM tracks WHERE id = ?')
  for (const tid of rawIds) {
    const t = getTrackStmt.get(tid) as { id: string; duration_sec: number; release_id: string } | undefined
    if (t) validTracks.push(t)
  }
  const mosaic: CoverSpec[] = []
  const getRelStmt = db.prepare('SELECT cover_json FROM releases WHERE id = ?')
  for (const t of validTracks) {
    const rel = getRelStmt.get(t.release_id) as { cover_json: string } | undefined
    if (rel) {
      const cov = parseJson<CoverSpec | null>(rel.cover_json, null)
      if (cov && !mosaic.some((m) => (m.imageUrl ? m.imageUrl === cov.imageUrl : m.seed === cov.seed))) {
        mosaic.push(cov)
      }
    }
    if (mosaic.length === 4) break
  }

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    isPublic: Boolean(row.is_public),
    editorial: Boolean(row.editorial),
    trackIds: validTracks.map((t) => t.id),
    cover: parseJson<CoverSpec | null>(row.cover_json, null),
    followers: countFollowers('playlist', row.id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    trackCount: validTracks.length,
    totalDurationSec: validTracks.reduce((sum, t) => sum + t.duration_sec, 0),
    mosaic,
  }
}

export function buildPlanDTO(row: PlanRow) {
  return {
    id: row.id,
    name: row.name,
    priceMonthly: row.price_monthly,
    tagline: row.tagline,
    playlistLimit: row.playlist_limit,
    ads: Boolean(row.ads),
    eq: Boolean(row.eq),
    isDefault: Boolean(row.is_default),
    requirement: row.requirement ?? undefined,
    highlights: parseJson<string[]>(row.highlights_json, []),
  }
}

export function resolvePlanForCharacter(planId: string | null) {
  const plans = db.prepare('SELECT * FROM plans ORDER BY sort_order ASC, price_monthly ASC').all() as unknown as PlanRow[]
  if (plans.length === 0) {
    return {
      id: 'free',
      name: 'Standart',
      priceMonthly: 0,
      tagline: 'Platform varsayılan planı',
      playlistLimit: 50,
      ads: false,
      eq: true,
      isDefault: true,
      highlights: ['Tüm katalog ve canlı radyo', 'Senkron sözler ve 16 EQ', 'Jam oturumları'],
    }
  }
  const matched = planId ? plans.find((p) => p.id === planId) : undefined
  const fallback = plans.find((p) => p.is_default) ?? plans.find((p) => p.price_monthly === 0) ?? plans[0]
  return buildPlanDTO(matched ?? fallback)
}

export function buildCharacterPublic(row: CharacterRow) {
  const plan = resolvePlanForCharacter(row.plan_id)
  return {
    id: row.id,
    name: row.name,
    district: row.district,
    bio: row.bio,
    avatarUrl: row.avatar_url ?? undefined,
    palette: parseJson<Palette>(row.palette_json, DEFAULT_PALETTE),
    followers: countFollowers('character', row.id),
    following: countFollowing(row.id),
    artistId: row.artist_id,
    isPremium: plan.priceMonthly > 0,
  }
}

export function buildMe(characterId: string, accountRole: 'admin' | 'user' = 'user') {
  const charRow = db.prepare('SELECT * FROM characters WHERE id = ?').get(characterId) as CharacterRow | undefined
  if (!charRow) throw new Error('Karakter bulunamadı')
  const plan = resolvePlanForCharacter(charRow.plan_id)
  const ownedCount = (db.prepare('SELECT COUNT(*) as cnt FROM playlists WHERE owner_id = ? AND editorial = 0').get(characterId) as { cnt: number }).cnt
  const appRow = db
    .prepare('SELECT * FROM artist_applications WHERE character_id = ? ORDER BY submitted_at DESC LIMIT 1')
    .get(characterId) as
    | {
        id: string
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
      }
    | undefined

  return {
    character: buildCharacterPublic(charRow),
    plan,
    balance: charRow.balance,
    playlistCount: ownedCount,
    playlistLimit: plan.playlistLimit,
    canCreatePlaylist: ownedCount < plan.playlistLimit,
    artistId: charRow.artist_id,
    isAdmin: accountRole === 'admin',
    application: appRow
      ? {
          id: appRow.id,
          stageName: appRow.stage_name,
          genreId: appRow.genre_id ?? '',
          district: appRow.district,
          bio: appRow.bio,
          labelId: appRow.label_id,
          sampleUrl: appRow.sample_url,
          avatarUrl: appRow.avatar_url ?? undefined,
          status: appRow.status,
          adminNote: appRow.admin_note ?? undefined,
          submittedAt: appRow.submitted_at,
        }
      : null,
  }
}

export function buildStationDTO(row: StationRow, genreMap?: Map<string, ReturnType<typeof buildGenreDTO>>) {
  const gMap = genreMap ?? getGenreMap()
  const genreIds = parseJson<string[]>(row.genre_ids_json, [])
  return {
    id: row.id,
    name: row.name,
    frequency: row.frequency,
    tagline: row.tagline,
    genreIds,
    palette: parseJson<Palette>(row.palette_json, DEFAULT_PALETTE),
    coverUrl: row.cover_url ?? undefined,
    streamUrl: row.stream_url ?? undefined,
    baseListeners: row.base_listeners,
    rotation: parseJson<string[]>(row.rotation_json, []),
    schedule: parseJson<Array<{ start: string; end: string; show: string; host: string | null }>>(row.schedule_json, []),
    genres: genreIds.map((id) => gMap.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x)),
  }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function computeStationNowPlaying(row: StationRow, liveListenerCount = 0) {
  const station = buildStationDTO(row)
  const now = Date.now()
  const d = new Date(now)
  const mins = d.getHours() * 60 + d.getMinutes()
  const slot =
    station.schedule.find((s) => mins >= toMinutes(s.start) && mins < toMinutes(s.end)) ??
    station.schedule[0] ?? { start: '00:00', end: '24:00', show: `${station.name} Yayını`, host: null }

  // Rotasyondaki çalınabilir parçaları getir
  let rotationTracks = station.rotation
    .map((tid) => db.prepare('SELECT * FROM tracks WHERE id = ?').get(tid) as TrackRow | undefined)
    .filter((t): t is TrackRow => Boolean(t))
    .map((t) => buildTrackDTO(t))
    .filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))

  // Rotasyon boşsa ve istasyonun türlerinde parçalar varsa otomatik doldur
  if (rotationTracks.length === 0) {
    const allPublished = db
      .prepare(
        `SELECT t.* FROM tracks t
         JOIN releases r ON r.id = t.release_id
         WHERE r.status IN ('published', 'scheduled')
         ORDER BY t.plays DESC, t.created_at DESC LIMIT 40`,
      )
      .all() as unknown as TrackRow[]
    const mapped = allPublished.map((t) => buildTrackDTO(t)).filter((t): t is NonNullable<typeof t> => Boolean(t && t.playable))
    const byGenre = station.genreIds.length > 0 ? mapped.filter((t) => station.genreIds.includes(t.genreId)) : mapped
    rotationTracks = byGenre.length > 0 ? byGenre : mapped
  }

  const listeners = station.baseListeners + liveListenerCount

  if (rotationTracks.length === 0) {
    return {
      stationId: station.id,
      streamUrl: station.streamUrl ?? null,
      track: null,
      startedAt: now,
      endsAt: now + 30_000,
      next: null,
      listeners,
      slot,
      isLive: Boolean(slot.host || station.streamUrl),
    }
  }

  const cycleDurationMs = rotationTracks.reduce((acc, t) => acc + Math.max(5, t.durationSec) * 1000, 0)
  let offsetMs = now % cycleDurationMs
  let idx = 0
  for (let i = 0; i < rotationTracks.length; i++) {
    const durMs = Math.max(5, rotationTracks[i].durationSec) * 1000
    if (offsetMs < durMs) {
      idx = i
      break
    }
    offsetMs -= durMs
  }

  const currentTrack = rotationTracks[idx]
  const nextTrack = rotationTracks[(idx + 1) % rotationTracks.length]
  const startedAt = now - offsetMs
  const endsAt = startedAt + Math.max(5, currentTrack.durationSec) * 1000

  return {
    stationId: station.id,
    streamUrl: station.streamUrl ?? null,
    track: currentTrack,
    startedAt,
    endsAt,
    next: nextTrack,
    listeners,
    slot,
    isLive: Boolean(slot.host || station.streamUrl),
  }
}
