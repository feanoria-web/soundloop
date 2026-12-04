/**
 * Sahte veritabanı. Statik katalog + kullanıcıya ait değişen veri (beğeniler, listeler,
 * abonelik, başvurular, yüklenen yayınlar). Değişen kısım localStorage'da saklanır,
 * böylece prototip sayfa yenilense de "hatırlar". Gerçek sistemde PostgreSQL'e karşılık gelir.
 */
import { readJSON, removeKey, writeJSON } from '../../lib/storage'
import type { Artist, ArtistApplication, Credit, ID, PlanId, Playlist, Release, Track } from '../types'
import { ARTISTS, CREDITS, RELEASES, TRACKS } from './data/catalog'
import { LYRICS } from './data/lyrics'
import { CHARACTERS, CHARACTER_STATE_SEEDS, EDITORIAL_PLAYLISTS, USER_PLAYLISTS, type CharacterSeed } from './data/world'

const DB_KEY = 'mockdb-v1'
const DB_VERSION = 1

export type RecentKind = 'release' | 'playlist' | 'artist' | 'station' | 'liked'

export interface CharacterState {
  plan: PlanId
  balance: number
  liked: ID[]
  savedReleases: ID[]
  presaves: ID[]
  followedArtists: ID[]
  followedPlaylists: ID[]
  followedCharacters: ID[]
  recent: Array<{ kind: RecentKind; id: ID; at: number }>
  playCounts: Record<ID, number>
  application: ArtistApplication | null
  artistId: ID | null
}

export interface DbState {
  version: number
  characters: Record<ID, CharacterState>
  playlists: Record<ID, Playlist>
  artists: Record<ID, Artist>
  releases: Record<ID, Release>
  tracks: Record<ID, Track>
  lyrics: Record<ID, string>
  credits: Record<ID, Credit[]>
  followerDelta: Record<ID, number>
}

function seed(): DbState {
  const characters: Record<ID, CharacterState> = {}
  for (const c of CHARACTERS) {
    const s = CHARACTER_STATE_SEEDS[c.id]
    characters[c.id] = {
      plan: c.plan,
      balance: c.balance,
      liked: [...(s?.liked ?? [])],
      savedReleases: [...(s?.savedReleases ?? [])],
      presaves: [],
      followedArtists: [...(s?.followedArtists ?? [])],
      followedPlaylists: [...(s?.followedPlaylists ?? [])],
      followedCharacters: [...(s?.followedCharacters ?? [])],
      recent: [...(s?.recent ?? [])],
      playCounts: { ...(s?.playCounts ?? {}) },
      application: null,
      artistId: c.artistId,
    }
  }
  return {
    version: DB_VERSION,
    characters,
    playlists: Object.fromEntries(USER_PLAYLISTS.map((p) => [p.id, structuredClone(p)])),
    artists: {},
    releases: {},
    tracks: {},
    lyrics: {},
    credits: {},
    followerDelta: {},
  }
}

function load(): DbState {
  const saved = readJSON<DbState>(DB_KEY)
  if (saved && saved.version === DB_VERSION) return saved
  return seed()
}

let state: DbState = load()

export const db = () => state

export function commit(): void {
  writeJSON(DB_KEY, state)
}

export function resetDb(): void {
  state = seed()
  removeKey(DB_KEY)
}

/* ---------- Katalog erişimi (statik + sonradan eklenen) ---------- */

const staticArtists = new Map(ARTISTS.map((a) => [a.id, a]))
const staticReleases = new Map(RELEASES.map((r) => [r.id, r]))
const staticTracks = new Map(TRACKS.map((t) => [t.id, t]))
const editorialPlaylists = new Map(EDITORIAL_PLAYLISTS.map((p) => [p.id, p]))
const characterSeeds = new Map(CHARACTERS.map((c) => [c.id, c]))

export const findArtist = (id: ID): Artist | undefined => state.artists[id] ?? staticArtists.get(id)
export const findRelease = (id: ID): Release | undefined => state.releases[id] ?? staticReleases.get(id)
export const findTrack = (id: ID): Track | undefined => state.tracks[id] ?? staticTracks.get(id)
export const findPlaylist = (id: ID): Playlist | undefined => state.playlists[id] ?? editorialPlaylists.get(id)
export const findCharacter = (id: ID): CharacterSeed | undefined => characterSeeds.get(id)
export const findLyrics = (trackId: ID): string | null => state.lyrics[trackId] ?? LYRICS[trackId] ?? null
export const findCredits = (trackId: ID): Credit[] => state.credits[trackId] ?? CREDITS[trackId] ?? []

export const allArtists = (): Artist[] => [...ARTISTS, ...Object.values(state.artists)]
export const allReleases = (): Release[] => [...RELEASES, ...Object.values(state.releases)]
export const allTracks = (): Track[] => [...TRACKS, ...Object.values(state.tracks)]
export const allPlaylists = (): Playlist[] => [...EDITORIAL_PLAYLISTS, ...Object.values(state.playlists)]
export const allCharacters = (): CharacterSeed[] => CHARACTERS

export function characterState(id: ID): CharacterState {
  const existing = state.characters[id]
  if (existing) return existing
  const c = findCharacter(id)
  const fresh: CharacterState = {
    plan: c?.plan ?? 'free',
    balance: c?.balance ?? 0,
    liked: [],
    savedReleases: [],
    presaves: [],
    followedArtists: [],
    followedPlaylists: [],
    followedCharacters: [],
    recent: [],
    playCounts: {},
    application: null,
    artistId: c?.artistId ?? null,
  }
  state.characters[id] = fresh
  return fresh
}

export function bumpFollowers(id: ID, by: number): void {
  state.followerDelta[id] = (state.followerDelta[id] ?? 0) + by
}

export const followerDelta = (id: ID) => state.followerDelta[id] ?? 0
