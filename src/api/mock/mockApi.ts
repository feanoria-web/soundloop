/**
 * `Api` arayüzünün sahte uygulaması. Bütün ekranlar veriyi buradan alır.
 * Her çağrı küçük bir gecikmeyle döner ki yükleme durumları da prototipte görünsün.
 */
import { auth } from '../../auth'
import { hash, rng } from '../../lib/seed'
import { matchScore } from '../../lib/text'
import { ApiError } from '../errors'
import type {
  AdSpot, Api, Artist, ArtistApplication, ArtistApplicationInput, ArtistDashboard, ArtistDetail, ArtistDTO, ArtistRef,
  CharacterPublic, ContextRef, Genre, GenreDetail, HomeFeed, ID, Label, LabelDetail, Library, Me, NewReleaseInput,
  NowPlaying, Playlist, PlaylistDetail, PlaylistDTO, PlaylistInput, PlansInfo, PlanId, ProfileDetail, RecentItem,
  Release, ReleaseDetail, ReleaseDTO, ReleaseRef, ReleaseStatus, SearchResults, StatCard, Station, StationDTO, Track,
  TrackDetail, TrackDTO,
} from '../types'
import { GENRES, LABELS } from './data/catalog'
import { ADS, EDITORIAL_OWNER_ID, PLANS, PLAN_COMPARE, STATIONS } from './data/world'
import {
  allArtists, allCharacters, allPlaylists, allReleases, allTracks, bumpFollowers, characterState, commit, db,
  findArtist, findCharacter, findCredits, findLyrics, findPlaylist, findRelease, findTrack, followerDelta,
} from './db'
import { computeNowPlaying } from './radioSchedule'

const LATENCY = Number(import.meta.env.VITE_MOCK_LATENCY ?? 120)
const wait = (ms = LATENCY) => new Promise((r) => setTimeout(r, ms * (0.6 + Math.random() * 0.8)))

const genreById = new Map(GENRES.map((g) => [g.id, g]))
const labelById = new Map(LABELS.map((l) => [l.id, l]))
const stationById = new Map(STATIONS.map((s) => [s.id, s]))

const FEATURED: Array<{ releaseId: ID; headline: string; blurb: string }> = [
  { releaseId: 'vinewood-isiklari', headline: 'Yeni albüm', blurb: "Leyla Vine'ın ilk uzun çaları çıktı. Altı şarkıda Vinewood'un parlak ve yorgun yüzü." },
  { releaseId: 'kalp-atisi', headline: 'Yeni single', blurb: 'DJ Pillbox ile Leyla Vine ilk kez aynı şarkıda. Pillbox Hill çatılarından, güneş doğana kadar.' },
  { releaseId: 'forum-drive', headline: 'Haftanın EP’si', blurb: "SNTOS, Forum Drive'ın dört durağını anlatıyor. Konuk: Grove Saint." },
]

/* ---------- Oturum ---------- */

function currentId(): ID {
  const id = auth.getSession()?.characterId
  if (!id) throw new ApiError('NOT_AUTHENTICATED', 'Karakter seçilmedi.')
  return id
}

function notFound(what: string): never {
  throw new ApiError('NOT_FOUND', `${what} bulunamadı.`)
}

/* ---------- DTO dönüştürücüler ---------- */

function releaseStatus(r: Release): ReleaseStatus {
  if (r.status === 'review' || r.status === 'rejected') return r.status
  return new Date(r.releaseDate).getTime() > Date.now() ? 'scheduled' : 'published'
}

const isListed = (r: Release) => {
  const s = releaseStatus(r)
  return s === 'published' || s === 'scheduled'
}

function artistRef(id: ID): ArtistRef {
  const a = findArtist(id)
  return { id, name: a?.name ?? 'Bilinmeyen sanatçı', palette: a?.palette ?? ['#76827c', '#1a201d', '#0a0c0b'] }
}

const releaseRef = (r: Release): ReleaseRef => ({ id: r.id, title: r.title, type: r.type, cover: r.cover, releaseDate: r.releaseDate })

function trackDTO(t: Track): TrackDTO {
  const r = findRelease(t.releaseId)!
  return {
    ...t,
    hasLyrics: findLyrics(t.id) !== null,
    artists: t.artistIds.map(artistRef),
    featured: t.featuredArtistIds.map(artistRef),
    release: releaseRef(r),
    playable: releaseStatus(r) === 'published',
  }
}

function releaseTracks(r: Release): Track[] {
  return r.trackIds.map(findTrack).filter((t): t is Track => !!t)
}

function releaseDTO(r: Release): ReleaseDTO {
  const tracks = releaseTracks(r)
  return {
    ...r,
    status: releaseStatus(r),
    artist: artistRef(r.artistId),
    trackCount: tracks.length,
    totalDurationSec: tracks.reduce((s, t) => s + t.durationSec, 0),
  }
}

function artistDTO(a: Artist): ArtistDTO {
  return {
    ...a,
    followers: a.followers + followerDelta(a.id),
    genres: a.genreIds.map((g) => genreById.get(g)).filter((g): g is Genre => !!g),
    label: a.labelId ? (labelById.get(a.labelId) ?? null) : null,
  }
}

function playlistDTO(p: Playlist): PlaylistDTO {
  const tracks = p.trackIds.map(findTrack).filter((t): t is Track => !!t)
  const mosaic: PlaylistDTO['mosaic'] = []
  for (const t of tracks) {
    const cover = findRelease(t.releaseId)?.cover
    if (cover && !mosaic.some((c) => c.seed === cover.seed)) mosaic.push(cover)
    if (mosaic.length === 4) break
  }
  return {
    ...p,
    followers: p.followers + followerDelta(p.id),
    trackCount: tracks.length,
    totalDurationSec: tracks.reduce((s, t) => s + t.durationSec, 0),
    mosaic,
  }
}

const stationDTO = (s: Station): StationDTO => ({
  ...s,
  genres: s.genreIds.map((g) => genreById.get(g)).filter((g): g is Genre => !!g),
})

function characterPublic(id: ID): CharacterPublic {
  const c = findCharacter(id) ?? notFound('Profil')
  const st = characterState(id)
  const followedBy = Object.values(db().characters).filter((s) => s.followedCharacters.includes(id)).length
  return {
    id: c.id,
    name: c.name,
    district: c.district,
    bio: c.bio,
    palette: c.palette,
    followers: c.followers + followedBy,
    following: c.following,
    artistId: st.artistId,
    isPremium: st.plan !== 'free',
  }
}

const byPlays = (a: Track, b: Track) => b.plays - a.plays
const byDateDesc = (a: Release, b: Release) => +new Date(b.releaseDate) - +new Date(a.releaseDate)

function playableTracks(): Track[] {
  return allTracks().filter((t) => {
    const r = findRelease(t.releaseId)
    return r && releaseStatus(r) === 'published'
  })
}

function canSeePlaylist(p: Playlist, viewer: ID) {
  return p.isPublic || p.ownerId === viewer
}

function ownPlaylist(id: ID): Playlist {
  const p = db().playlists[id]
  if (!p) notFound('Çalma listesi')
  if (p.ownerId !== currentId()) throw new ApiError('FORBIDDEN', 'Bu liste sana ait değil.')
  return p
}

function recentItem(entry: { kind: ContextRef['kind']; id: ID; at: number }): RecentItem | null {
  const at = entry.at
  switch (entry.kind) {
    case 'release': {
      const r = findRelease(entry.id)
      return r ? { kind: 'release', at, release: releaseDTO(r) } : null
    }
    case 'playlist': {
      const p = findPlaylist(entry.id)
      return p ? { kind: 'playlist', at, playlist: playlistDTO(p) } : null
    }
    case 'artist': {
      const a = findArtist(entry.id)
      return a ? { kind: 'artist', at, artist: artistDTO(a) } : null
    }
    case 'station': {
      const s = stationById.get(entry.id)
      return s ? { kind: 'station', at, station: stationDTO(s) } : null
    }
    case 'liked':
      return { kind: 'liked', at, count: characterState(currentId()).liked.length }
  }
}

function topFromCounts(counts: Record<ID, number>) {
  const tracks = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => findTrack(id))
    .filter((t): t is Track => !!t)
  const artistScore = new Map<ID, number>()
  for (const [id, n] of Object.entries(counts)) {
    const t = findTrack(id)
    if (t) artistScore.set(t.artistIds[0], (artistScore.get(t.artistIds[0]) ?? 0) + n)
  }
  const artists = [...artistScore.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => findArtist(id))
    .filter((a): a is Artist => !!a)
  return { tracks, artists }
}

/** Sanatçı paneli için kararlı, inandırıcı 28 günlük seriler. */
function series(seed: string, base: number, trend: number): number[] {
  const r = rng(hash(seed))
  return Array.from({ length: 28 }, (_, i) => {
    const weekend = [5, 6].includes(i % 7) ? 1.25 : 1
    return Math.max(0, Math.round(base * (1 + trend * (i / 27)) * weekend * (0.82 + r() * 0.36)))
  })
}

/** `value` verilmezse seri toplanır (dinlenme gibi); verilirse olduğu gibi gösterilir (aylık dinleyici gibi). */
function statCard(key: StatCard['key'], label: string, values: number[], value?: number): StatCard {
  const half = values.length / 2
  const a = values.slice(0, half).reduce((s, v) => s + v, 0)
  const b = values.slice(half).reduce((s, v) => s + v, 0)
  const total = value ?? values.reduce((s, v) => s + v, 0)
  return { key, label, value: total, delta: a === 0 ? 0 : Math.round(((b - a) / a) * 100), series: values }
}

function slugify(s: string) {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

let adCursor = 0

/* ---------- Api ---------- */

export const mockApi: Api = {
  async getShowcase(): Promise<ReleaseRef[]> {
    await wait(40)
    return allReleases()
      .filter((r) => releaseStatus(r) === 'published')
      .sort(byDateDesc)
      .map(releaseRef)
  },

  async getMe(): Promise<Me> {
    await wait(60)
    const id = currentId()
    const st = characterState(id)
    const plan = PLANS.find((p) => p.id === st.plan) ?? PLANS[0]
    const count = Object.values(db().playlists).filter((p) => p.ownerId === id).length
    return {
      character: characterPublic(id),
      plan,
      balance: st.balance,
      playlistCount: count,
      playlistLimit: plan.playlistLimit,
      canCreatePlaylist: count < plan.playlistLimit,
      artistId: st.artistId,
      application: st.application,
    }
  },

  async getHome(): Promise<HomeFeed> {
    await wait()
    const id = currentId()
    const st = characterState(id)
    const releases = allReleases().filter(isListed)
    return {
      featured: FEATURED.map((f) => ({ ...f, release: releaseDTO(findRelease(f.releaseId)!) })),
      upcoming: releases.filter((r) => releaseStatus(r) === 'scheduled').map(releaseDTO),
      newReleases: releases.filter((r) => releaseStatus(r) === 'published').sort(byDateDesc).slice(0, 10).map(releaseDTO),
      recent: [...st.recent]
        .sort((a, b) => b.at - a.at)
        .map(recentItem)
        .filter((x): x is RecentItem => !!x)
        .slice(0, 8),
      popularArtists: allArtists().sort((a, b) => b.monthlyListeners - a.monthlyListeners).slice(0, 10).map(artistDTO),
      chart: playableTracks().sort(byPlays).slice(0, 10).map(trackDTO),
      editorial: allPlaylists().filter((p) => p.editorial).map(playlistDTO),
      genres: GENRES,
      stations: STATIONS.map(stationDTO),
    }
  },

  async search(query: string): Promise<SearchResults> {
    await wait(90)
    const q = query.trim()
    const empty: SearchResults = { query, top: null, tracks: [], artists: [], releases: [], playlists: [], profiles: [] }
    if (!q) return empty
    const viewer = currentId()
    const popularity = (n: number) => Math.log10(n + 10) * 2

    const tracks = playableTracks()
      .map((t) => {
        const own = matchScore(q, t.title)
        const by = Math.max(0, ...t.artistIds.concat(t.featuredArtistIds).map((a) => matchScore(q, findArtist(a)?.name ?? '')))
        const score = Math.max(own, by * 0.55)
        return { t, score: score > 0 ? score + popularity(t.plays) : 0 }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)

    const artists = allArtists()
      .map((a) => {
        const s = matchScore(q, a.name)
        return { a, score: s > 0 ? s + popularity(a.monthlyListeners) : 0 }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)

    const releases = allReleases()
      .filter(isListed)
      .map((r) => {
        const s = Math.max(matchScore(q, r.title), matchScore(q, findArtist(r.artistId)?.name ?? '') * 0.5)
        return { r, score: s }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)

    const playlists = allPlaylists()
      .filter((p) => canSeePlaylist(p, viewer))
      .map((p) => ({ p, score: Math.max(matchScore(q, p.name), matchScore(q, p.description) * 0.4) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)

    const profiles = allCharacters()
      .map((c) => ({ c, score: matchScore(q, c.name) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)

    const candidates: Array<{ score: number; top: SearchResults['top'] }> = []
    if (artists[0]) candidates.push({ score: artists[0].score + 6, top: { kind: 'artist', artist: artistDTO(artists[0].a) } })
    if (tracks[0]) candidates.push({ score: tracks[0].score, top: { kind: 'track', track: trackDTO(tracks[0].t) } })
    if (releases[0]) candidates.push({ score: releases[0].score + 2, top: { kind: 'release', release: releaseDTO(releases[0].r) } })
    if (playlists[0]) candidates.push({ score: playlists[0].score, top: { kind: 'playlist', playlist: playlistDTO(playlists[0].p) } })
    candidates.sort((a, b) => b.score - a.score)

    return {
      query,
      top: candidates[0]?.top ?? null,
      tracks: tracks.slice(0, 20).map((x) => trackDTO(x.t)),
      artists: artists.slice(0, 12).map((x) => artistDTO(x.a)),
      releases: releases.slice(0, 12).map((x) => releaseDTO(x.r)),
      playlists: playlists.slice(0, 12).map((x) => playlistDTO(x.p)),
      profiles: profiles.slice(0, 8).map((x) => characterPublic(x.c.id)),
    }
  },

  async getGenres(): Promise<Genre[]> {
    await wait(40)
    return GENRES
  },

  async getGenre(id: ID): Promise<GenreDetail> {
    await wait()
    const genre = genreById.get(id) ?? notFound('Tür')
    const tracks = playableTracks().filter((t) => t.genreId === id).sort(byPlays)
    const trackIds = new Set(tracks.map((t) => t.id))
    return {
      genre,
      tracks: tracks.slice(0, 10).map(trackDTO),
      releases: allReleases().filter((r) => isListed(r) && r.genreId === id).sort(byDateDesc).map(releaseDTO),
      artists: allArtists().filter((a) => a.genreIds.includes(id)).sort((a, b) => b.monthlyListeners - a.monthlyListeners).map(artistDTO),
      playlists: allPlaylists()
        .filter((p) => p.editorial && p.trackIds.filter((t) => trackIds.has(t)).length >= 3)
        .map(playlistDTO),
    }
  },

  async getArtist(id: ID): Promise<ArtistDetail> {
    await wait()
    const artist = findArtist(id) ?? notFound('Sanatçı')
    const st = characterState(currentId())
    const own = allReleases().filter((r) => r.artistId === id && isListed(r)).sort(byDateDesc)
    const featuredOn = allReleases().filter(
      (r) => r.artistId !== id && isListed(r) && releaseTracks(r).some((t) => t.featuredArtistIds.includes(id)),
    )
    const popular = playableTracks()
      .filter((t) => t.artistIds.includes(id) || t.featuredArtistIds.includes(id))
      .sort(byPlays)
      .slice(0, 5)
    const related = allArtists()
      .filter((a) => a.id !== id)
      .map((a) => ({ a, overlap: a.genreIds.filter((g) => artist.genreIds.includes(g)).length }))
      .filter((x) => x.overlap > 0)
      .sort((x, y) => y.overlap - x.overlap || y.a.monthlyListeners - x.a.monthlyListeners)
      .slice(0, 6)
      .map((x) => artistDTO(x.a))
    return {
      artist: artistDTO(artist),
      popular: popular.map(trackDTO),
      releases: own.filter((r) => releaseStatus(r) === 'published').map(releaseDTO),
      upcoming: own.filter((r) => releaseStatus(r) === 'scheduled').map(releaseDTO),
      appearsOn: featuredOn.map(releaseDTO),
      related,
      isFollowing: st.followedArtists.includes(id),
    }
  },

  async getRelease(id: ID): Promise<ReleaseDetail> {
    await wait()
    const release = findRelease(id) ?? notFound('Yayın')
    const viewer = currentId()
    const st = characterState(viewer)
    if (!isListed(release) && st.artistId !== release.artistId) notFound('Yayın')
    return {
      release: releaseDTO(release),
      tracks: releaseTracks(release).map(trackDTO),
      label: release.labelId ? (labelById.get(release.labelId) ?? null) : null,
      moreByArtist: allReleases()
        .filter((r) => r.artistId === release.artistId && r.id !== id && isListed(r))
        .sort(byDateDesc)
        .map(releaseDTO),
      isSaved: st.savedReleases.includes(id),
      isPresaved: st.presaves.includes(id),
    }
  },

  async getTrack(id: ID): Promise<TrackDetail> {
    await wait()
    const track = findTrack(id) ?? notFound('Şarkı')
    const release = findRelease(track.releaseId)!
    return {
      track: trackDTO(track),
      lyricsLrc: findLyrics(id),
      credits: findCredits(id),
      label: release.labelId ? (labelById.get(release.labelId) ?? null) : null,
      moreByArtist: playableTracks()
        .filter((t) => t.id !== id && t.artistIds[0] === track.artistIds[0])
        .sort(byPlays)
        .slice(0, 6)
        .map(trackDTO),
    }
  },

  async getLabel(id: ID): Promise<LabelDetail> {
    await wait()
    const label = labelById.get(id) ?? notFound('Label')
    return {
      label,
      releases: allReleases().filter((r) => r.labelId === id && isListed(r)).sort(byDateDesc).map(releaseDTO),
      artists: allArtists().filter((a) => a.labelId === id).map(artistDTO),
    }
  },

  async getLabels(): Promise<Label[]> {
    await wait(40)
    return LABELS
  },

  async getPlaylist(id: ID): Promise<PlaylistDetail> {
    await wait()
    const viewer = currentId()
    const p = findPlaylist(id)
    if (!p || !canSeePlaylist(p, viewer)) notFound('Çalma listesi')
    return {
      playlist: playlistDTO(p),
      tracks: p.trackIds.map(findTrack).filter((t): t is Track => !!t).map(trackDTO),
      isOwner: p.ownerId === viewer,
      isFollowing: characterState(viewer).followedPlaylists.includes(id),
    }
  },

  async getRecommendations(playlistId: ID): Promise<TrackDTO[]> {
    await wait()
    const p = findPlaylist(playlistId) ?? notFound('Çalma listesi')
    const inList = new Set(p.trackIds)
    const genres = new Set(p.trackIds.map((t) => findTrack(t)?.genreId).filter(Boolean))
    const pool = playableTracks().filter((t) => !inList.has(t.id))
    const matching = pool.filter((t) => genres.has(t.genreId)).sort(byPlays)
    const rest = pool.filter((t) => !genres.has(t.genreId)).sort(byPlays)
    return [...matching, ...rest].slice(0, 8).map(trackDTO)
  },

  async getProfile(characterId: ID): Promise<ProfileDetail> {
    await wait()
    const viewer = currentId()
    const character = characterPublic(characterId)
    const st = characterState(characterId)
    const top = topFromCounts(st.playCounts)
    return {
      character,
      isMe: viewer === characterId,
      isFollowing: characterState(viewer).followedCharacters.includes(characterId),
      playlists: Object.values(db().playlists)
        .filter((p) => p.ownerId === characterId && p.isPublic)
        .map(playlistDTO),
      topArtists: top.artists.slice(0, 6).map(artistDTO),
      topTracks: top.tracks.slice(0, 5).map(trackDTO),
      artist: st.artistId ? artistDTO(findArtist(st.artistId)!) : null,
      followingArtists: st.followedArtists.map(findArtist).filter((a): a is Artist => !!a).map(artistDTO),
    }
  },

  async getLibrary(): Promise<Library> {
    await wait(80)
    const id = currentId()
    const st = characterState(id)
    const owned = Object.values(db().playlists)
      .filter((p) => p.ownerId === id)
      .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
    const followed = st.followedPlaylists.map(findPlaylist).filter((p): p is Playlist => !!p && canSeePlaylist(p, id))
    return {
      playlists: [...owned, ...followed].map(playlistDTO),
      likedTrackIds: [...st.liked],
      savedReleases: st.savedReleases.map(findRelease).filter((r): r is Release => !!r).map(releaseDTO),
      followedArtists: st.followedArtists.map(findArtist).filter((a): a is Artist => !!a).map(artistDTO),
      presavedReleaseIds: [...st.presaves],
    }
  },

  async getLikedTracks(): Promise<TrackDTO[]> {
    await wait()
    const st = characterState(currentId())
    return st.liked.map(findTrack).filter((t): t is Track => !!t).map(trackDTO)
  },

  async setTrackLiked(trackId: ID, liked: boolean) {
    await wait(60)
    const st = characterState(currentId())
    st.liked = st.liked.filter((t) => t !== trackId)
    if (liked) st.liked.unshift(trackId)
    commit()
  },

  async setReleaseSaved(releaseId: ID, saved: boolean) {
    await wait(60)
    const st = characterState(currentId())
    st.savedReleases = st.savedReleases.filter((r) => r !== releaseId)
    if (saved) st.savedReleases.unshift(releaseId)
    commit()
  },

  async setReleasePresaved(releaseId: ID, presaved: boolean) {
    await wait(60)
    const st = characterState(currentId())
    st.presaves = st.presaves.filter((r) => r !== releaseId)
    if (presaved) st.presaves.unshift(releaseId)
    commit()
  },

  async setArtistFollowed(artistId: ID, followed: boolean) {
    await wait(60)
    const st = characterState(currentId())
    const was = st.followedArtists.includes(artistId)
    st.followedArtists = st.followedArtists.filter((a) => a !== artistId)
    if (followed) st.followedArtists.unshift(artistId)
    if (was !== followed) bumpFollowers(artistId, followed ? 1 : -1)
    commit()
  },

  async setPlaylistFollowed(playlistId: ID, followed: boolean) {
    await wait(60)
    const st = characterState(currentId())
    const was = st.followedPlaylists.includes(playlistId)
    st.followedPlaylists = st.followedPlaylists.filter((p) => p !== playlistId)
    if (followed) st.followedPlaylists.unshift(playlistId)
    if (was !== followed) bumpFollowers(playlistId, followed ? 1 : -1)
    commit()
  },

  async setCharacterFollowed(characterId: ID, followed: boolean) {
    await wait(60)
    const st = characterState(currentId())
    st.followedCharacters = st.followedCharacters.filter((c) => c !== characterId)
    if (followed) st.followedCharacters.unshift(characterId)
    commit()
  },

  async createPlaylist(input: PlaylistInput): Promise<PlaylistDTO> {
    await wait()
    const id = currentId()
    const st = characterState(id)
    const plan = PLANS.find((p) => p.id === st.plan) ?? PLANS[0]
    const mine = Object.values(db().playlists).filter((p) => p.ownerId === id)
    if (mine.length >= plan.playlistLimit) {
      throw new ApiError('PLAYLIST_LIMIT', `${plan.name} planda en fazla ${plan.playlistLimit} çalma listesi oluşturabilirsin.`, {
        limit: plan.playlistLimit,
        plan: plan.id,
      })
    }
    const name = input.name?.trim() || `Çalma listem #${mine.length + 1}`
    const nowIso = new Date().toISOString()
    const playlist: Playlist = {
      id: `pl-${Date.now().toString(36)}`,
      name: name.slice(0, 60),
      description: (input.description ?? '').slice(0, 200),
      ownerId: id,
      ownerName: findCharacter(id)?.name ?? 'Bilinmeyen',
      isPublic: input.isPublic ?? true,
      editorial: false,
      trackIds: [...new Set(input.trackIds ?? [])],
      cover: null,
      followers: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    db().playlists[playlist.id] = playlist
    commit()
    return playlistDTO(playlist)
  },

  async updatePlaylist(id: ID, patch: Partial<PlaylistInput>): Promise<PlaylistDTO> {
    await wait()
    const p = ownPlaylist(id)
    if (patch.name !== undefined) {
      if (!patch.name.trim()) throw new ApiError('VALIDATION', 'Listenin bir adı olmalı.')
      p.name = patch.name.trim().slice(0, 60)
    }
    if (patch.description !== undefined) p.description = patch.description.slice(0, 200)
    if (patch.isPublic !== undefined) p.isPublic = patch.isPublic
    p.updatedAt = new Date().toISOString()
    commit()
    return playlistDTO(p)
  },

  async deletePlaylist(id: ID) {
    await wait()
    ownPlaylist(id)
    delete db().playlists[id]
    commit()
  },

  async addTracksToPlaylist(id: ID, trackIds: ID[]): Promise<PlaylistDTO> {
    await wait(80)
    const p = ownPlaylist(id)
    for (const t of trackIds) if (!p.trackIds.includes(t) && findTrack(t)) p.trackIds.push(t)
    p.updatedAt = new Date().toISOString()
    commit()
    return playlistDTO(p)
  },

  async removeTrackFromPlaylist(id: ID, position: number): Promise<PlaylistDTO> {
    await wait(80)
    const p = ownPlaylist(id)
    p.trackIds.splice(position, 1)
    p.updatedAt = new Date().toISOString()
    commit()
    return playlistDTO(p)
  },

  async moveTrackInPlaylist(id: ID, from: number, to: number): Promise<PlaylistDTO> {
    await wait(60)
    const p = ownPlaylist(id)
    if (to < 0 || to >= p.trackIds.length) return playlistDTO(p)
    const [moved] = p.trackIds.splice(from, 1)
    p.trackIds.splice(to, 0, moved)
    p.updatedAt = new Date().toISOString()
    commit()
    return playlistDTO(p)
  },

  async recordPlay({ trackId, context }) {
    const session = auth.getSession()
    if (!session?.characterId) return
    const st = characterState(session.characterId)
    if (trackId) st.playCounts[trackId] = (st.playCounts[trackId] ?? 0) + 1
    if (context) {
      st.recent = st.recent.filter((r) => !(r.kind === context.kind && r.id === context.id))
      st.recent.unshift({ kind: context.kind, id: context.id, at: Date.now() })
      st.recent = st.recent.slice(0, 20)
    }
    commit()
  },

  async getStations(): Promise<StationDTO[]> {
    await wait(80)
    return STATIONS.map(stationDTO)
  },

  async getNowPlaying(stationId: ID): Promise<NowPlaying> {
    await wait(40)
    const station = stationById.get(stationId) ?? notFound('İstasyon')
    const rotation = station.rotation.map(findTrack).filter((t): t is Track => !!t).map(trackDTO)
    return computeNowPlaying(station, rotation)
  },

  async getPlans(): Promise<PlansInfo> {
    await wait(60)
    return { plans: PLANS, compare: PLAN_COMPARE }
  },

  async subscribe(planId: PlanId): Promise<Me> {
    await wait(500)
    const st = characterState(currentId())
    const plan = PLANS.find((p) => p.id === planId) ?? notFound('Plan')
    if (st.plan !== planId) {
      if (st.balance < plan.priceMonthly) {
        throw new ApiError('INSUFFICIENT_FUNDS', 'Oyun içi bakiyen bu plan için yetmiyor.', { needed: plan.priceMonthly, balance: st.balance })
      }
      st.balance -= plan.priceMonthly
      st.plan = planId
      commit()
    }
    return mockApi.getMe()
  },

  async cancelSubscription(): Promise<Me> {
    await wait(300)
    const st = characterState(currentId())
    st.plan = 'free'
    commit()
    return mockApi.getMe()
  },

  async getNextAd(): Promise<AdSpot> {
    await wait(20)
    const ad = ADS[adCursor % ADS.length]
    adCursor++
    return ad
  },

  async submitArtistApplication(input: ArtistApplicationInput): Promise<ArtistApplication> {
    await wait(400)
    if (!input.stageName.trim()) throw new ApiError('VALIDATION', 'Sahne adını yaz.')
    if (!input.rightsConfirmed) throw new ApiError('VALIDATION', 'Eserlerin hakları sende olmalı; onay kutusunu işaretle.')
    if (allArtists().some((a) => a.name.toLocaleLowerCase('tr-TR') === input.stageName.trim().toLocaleLowerCase('tr-TR'))) {
      throw new ApiError('VALIDATION', 'Bu sahne adı zaten kullanılıyor.')
    }
    const st = characterState(currentId())
    st.application = {
      stageName: input.stageName.trim(),
      genreId: input.genreId,
      district: input.district.trim(),
      bio: input.bio.trim(),
      labelId: input.labelId,
      sampleUrl: input.sampleUrl.trim(),
      status: 'pending',
      submittedAt: new Date().toISOString(),
    }
    commit()
    return st.application
  },

  async devApproveApplication() {
    await wait(300)
    const id = currentId()
    const st = characterState(id)
    const app = st.application
    if (!app || app.status !== 'pending') return
    const genre = genreById.get(app.genreId) ?? GENRES[0]
    const artistId = `${slugify(app.stageName) || 'sanatci'}-${Date.now().toString(36).slice(-4)}`
    db().artists[artistId] = {
      id: artistId,
      name: app.stageName,
      bio: app.bio || 'Henüz biyografi eklenmedi.',
      district: app.district || 'Los Santos',
      genreIds: [genre.id],
      labelId: app.labelId,
      verified: false,
      monthlyListeners: 0,
      followers: 0,
      palette: genre.palette,
      members: [findCharacter(id)?.name ?? app.stageName],
      ownerCharacterId: id,
      since: new Date().getFullYear(),
    }
    st.artistId = artistId
    st.application = { ...app, status: 'approved' }
    commit()
  },

  async getArtistDashboard(): Promise<ArtistDashboard | null> {
    await wait()
    const st = characterState(currentId())
    if (!st.artistId) return null
    const artist = findArtist(st.artistId) ?? notFound('Sanatçı')
    const tracks = allTracks().filter((t) => t.artistIds.includes(artist.id) && findRelease(t.releaseId)?.status !== 'review')
    const totalPlays = tracks.reduce((s, t) => s + t.plays, 0)
    const dailyPlays = totalPlays * 0.0045
    const followers = artist.followers + followerDelta(artist.id)
    const followerSeries = (() => {
      const r = rng(hash(`${artist.id}:f`))
      const out: number[] = []
      let v = Math.max(0, followers - 28 * 3)
      for (let i = 0; i < 28; i++) {
        v += Math.round(r() * 5)
        out.push(Math.min(v, followers))
      }
      out[27] = followers
      return out
    })()
    const r = rng(hash(`${artist.id}:top`))
    return {
      artist: artistDTO(artist),
      stats: [
        statCard('plays', 'Dinlenme', series(`${artist.id}:plays`, dailyPlays, 0.35)),
        statCard('listeners', 'Aylık dinleyici', series(`${artist.id}:listeners`, artist.monthlyListeners / 9, 0.2), artist.monthlyListeners),
        statCard('followers', 'Takipçi', followerSeries, followers),
        statCard('saves', 'Kaydetme', series(`${artist.id}:saves`, dailyPlays * 0.06, 0.1)),
      ],
      topTracks: tracks
        .filter((t) => t.plays > 0)
        .map((t) => ({ track: trackDTO(t), plays28: Math.round(t.plays * (0.1 + r() * 0.08)) }))
        .sort((x, y) => y.plays28 - x.plays28)
        .slice(0, 5),
      releases: allReleases()
        .filter((rel) => rel.artistId === artist.id)
        .sort(byDateDesc)
        .map(releaseDTO),
    }
  },

  async submitRelease(input: NewReleaseInput): Promise<ReleaseDTO> {
    await wait(700)
    const id = currentId()
    const st = characterState(id)
    if (!st.artistId) throw new ApiError('FORBIDDEN', 'Yayın yüklemek için onaylı bir sanatçı profili gerekir.')
    if (!input.title.trim()) throw new ApiError('VALIDATION', 'Yayının adını yaz.')
    if (input.tracks.length === 0) throw new ApiError('VALIDATION', 'En az bir parça ekle.')
    if (input.tracks.some((t) => !t.title.trim())) throw new ApiError('VALIDATION', 'Her parçanın bir adı olmalı.')
    if (!input.rightsConfirmed) throw new ApiError('VALIDATION', 'Hak onayını işaretle.')
    const artist = findArtist(st.artistId)!
    const releaseId = `yukleme-${Date.now().toString(36)}`
    const trackIds: ID[] = []
    input.tracks.forEach((t, i) => {
      const trackId = `${releaseId}-${i + 1}`
      trackIds.push(trackId)
      db().tracks[trackId] = {
        id: trackId,
        title: t.title.trim(),
        releaseId,
        artistIds: [artist.id],
        featuredArtistIds: [],
        trackNumber: i + 1,
        durationSec: Math.max(30, Math.round(t.durationSec || 180)),
        plays: 0,
        explicit: t.explicit,
        genreId: input.genreId,
        hasLyrics: !!t.lyricsLrc?.trim(),
      }
      if (t.lyricsLrc?.trim()) db().lyrics[trackId] = t.lyricsLrc.trim()
      db().credits[trackId] = [
        { role: 'Söz ve müzik', names: artist.members },
        { role: 'Dosya', names: [t.fileName || 'yüklenen dosya'] },
      ]
    })
    const release: Release = {
      id: releaseId,
      title: input.title.trim(),
      type: input.type,
      artistId: artist.id,
      releaseDate: new Date(input.releaseDate).toISOString(),
      labelId: input.labelId,
      genreId: input.genreId,
      cover: input.cover,
      trackIds,
      status: 'review',
    }
    db().releases[releaseId] = release
    commit()
    return releaseDTO(release)
  },
}

/** Profil sayfasında editör hesabı gibi özel sahipleri tanımak için. */
export const isEditorialOwner = (ownerId: ID) => ownerId === EDITORIAL_OWNER_ID
