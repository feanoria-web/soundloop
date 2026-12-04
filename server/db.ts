import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { DB_PATH } from './config.ts'

export const db = new DatabaseSync(DB_PATH)

db.exec('PRAGMA journal_mode = WAL;')
db.exec('PRAGMA foreign_keys = ON;')
db.exec('PRAGMA synchronous = NORMAL;')

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT UNIQUE COLLATE NOCASE,
    password_hash TEXT,
    gtaw_user_id TEXT UNIQUE,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS characters (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    gtaw_char_id TEXT,
    name TEXT NOT NULL,
    district TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    avatar_url TEXT,
    palette_json TEXT NOT NULL DEFAULT '["#22c55e","#16a34a","#07080a"]',
    plan_id TEXT,
    balance INTEGER NOT NULL DEFAULT 0,
    artist_id TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    character_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS genres (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    blurb TEXT NOT NULL DEFAULT '',
    palette_json TEXT NOT NULL DEFAULT '["#22c55e","#16a34a","#0b1410"]',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS labels (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT 'Los Santos',
    founded INTEGER NOT NULL DEFAULT 2025,
    blurb TEXT NOT NULL DEFAULT '',
    logo_url TEXT
  );

  CREATE TABLE IF NOT EXISTS artists (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    district TEXT NOT NULL DEFAULT '',
    genre_ids_json TEXT NOT NULL DEFAULT '[]',
    label_id TEXT REFERENCES labels(id) ON DELETE SET NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    avatar_url TEXT,
    banner_url TEXT,
    palette_json TEXT NOT NULL DEFAULT '["#22c55e","#16a34a","#07080a"]',
    members_json TEXT NOT NULL DEFAULT '[]',
    owner_character_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
    since INTEGER NOT NULL DEFAULT 2025,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS artist_applications (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    stage_name TEXT NOT NULL,
    genre_id TEXT,
    district TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    label_id TEXT,
    sample_url TEXT NOT NULL DEFAULT '',
    avatar_url TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT,
    submitted_at TEXT NOT NULL,
    reviewed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS releases (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
    release_date TEXT NOT NULL,
    label_id TEXT REFERENCES labels(id) ON DELETE SET NULL,
    genre_id TEXT,
    cover_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published',
    description TEXT,
    reject_reason TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
    artist_ids_json TEXT NOT NULL,
    featured_artist_ids_json TEXT NOT NULL DEFAULT '[]',
    track_number INTEGER NOT NULL DEFAULT 1,
    duration_sec INTEGER NOT NULL DEFAULT 0,
    audio_url TEXT NOT NULL,
    plays INTEGER NOT NULL DEFAULT 0,
    explicit INTEGER NOT NULL DEFAULT 0,
    genre_id TEXT,
    lyrics_lrc TEXT,
    credits_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS featured_items (
    id TEXT PRIMARY KEY,
    release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
    headline TEXT NOT NULL,
    blurb TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS playlists (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    owner_id TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    is_public INTEGER NOT NULL DEFAULT 1,
    editorial INTEGER NOT NULL DEFAULT 0,
    track_ids_json TEXT NOT NULL DEFAULT '[]',
    cover_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS likes (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (character_id, track_id)
  );

  CREATE TABLE IF NOT EXISTS saved_releases (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (character_id, release_id)
  );

  CREATE TABLE IF NOT EXISTS presaves (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (character_id, release_id)
  );

  CREATE TABLE IF NOT EXISTS follows (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    target_kind TEXT NOT NULL,
    target_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (character_id, target_kind, target_id)
  );

  CREATE TABLE IF NOT EXISTS recent_contexts (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    target_id TEXT NOT NULL,
    played_at INTEGER NOT NULL,
    PRIMARY KEY (character_id, kind, target_id)
  );

  CREATE TABLE IF NOT EXISTS play_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    character_id TEXT REFERENCES characters(id) ON DELETE SET NULL,
    track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    played_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS playback_states (
    character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
    track_id TEXT REFERENCES tracks(id) ON DELETE SET NULL,
    position_sec REAL NOT NULL DEFAULT 0,
    is_playing INTEGER NOT NULL DEFAULT 0,
    context_json TEXT,
    queue_ids_json TEXT NOT NULL DEFAULT '[]',
    shuffle INTEGER NOT NULL DEFAULT 0,
    repeat_mode TEXT NOT NULL DEFAULT 'off',
    eq_preset TEXT NOT NULL DEFAULT 'flat',
    volume REAL NOT NULL DEFAULT 0.75,
    device_name TEXT,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS stations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    frequency TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    genre_ids_json TEXT NOT NULL DEFAULT '[]',
    palette_json TEXT NOT NULL DEFAULT '["#22c55e","#16a34a","#07080a"]',
    cover_url TEXT,
    stream_url TEXT,
    rotation_json TEXT NOT NULL DEFAULT '[]',
    schedule_json TEXT NOT NULL DEFAULT '[]',
    base_listeners INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price_monthly INTEGER NOT NULL DEFAULT 0,
    tagline TEXT NOT NULL DEFAULT '',
    playlist_limit INTEGER NOT NULL DEFAULT 10,
    ads INTEGER NOT NULL DEFAULT 0,
    eq INTEGER NOT NULL DEFAULT 1,
    is_default INTEGER NOT NULL DEFAULT 0,
    requirement TEXT,
    highlights_json TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS ads (
    id TEXT PRIMARY KEY,
    sponsor TEXT NOT NULL,
    line TEXT NOT NULL,
    audio_url TEXT,
    cover_url TEXT,
    duration_sec INTEGER NOT NULL DEFAULT 12,
    palette_json TEXT NOT NULL DEFAULT '["#ffd12e","#22c55e","#07080a"]',
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE INDEX IF NOT EXISTS idx_characters_account ON characters(account_id);
  CREATE INDEX IF NOT EXISTS idx_releases_artist ON releases(artist_id);
  CREATE INDEX IF NOT EXISTS idx_tracks_release ON tracks(release_id);
  CREATE INDEX IF NOT EXISTS idx_play_events_track_time ON play_events(track_id, played_at);
  CREATE INDEX IF NOT EXISTS idx_follows_target ON follows(target_kind, target_id);
`)

export function uid(prefix?: string): string {
  const short = randomUUID().replace(/-/g, '').slice(0, 12)
  return prefix ? `${prefix}_${short}` : short
}

export function slugify(text: string): string {
  const trMap: Record<string, string> = {
    ç: 'c',
    Ç: 'c',
    ğ: 'g',
    Ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    Ö: 'o',
    ş: 's',
    Ş: 's',
    ü: 'u',
    Ü: 'u',
  }
  const base = text
    .split('')
    .map((ch) => trMap[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return base || uid('item')
}

export function uniqueSlug(table: 'genres' | 'labels' | 'artists' | 'releases' | 'tracks' | 'playlists' | 'stations' | 'plans', text: string): string {
  const base = slugify(text)
  const check = db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`)
  if (!check.get(base)) return base
  let n = 2
  while (check.get(`${base}-${n}`)) n++
  return `${base}-${n}`
}

export interface PlatformSettings {
  requireReleaseReview: boolean
  startingBalance: number
  adsEvery: number
}

const DEFAULT_SETTINGS: PlatformSettings = {
  requireReleaseReview: false,
  startingBalance: 5000,
  adsEvery: 3,
}

export function getSettings(): PlatformSettings {
  const row = db.prepare('SELECT value_json FROM site_settings WHERE key = ?').get('platform') as { value_json: string } | undefined
  if (!row) return { ...DEFAULT_SETTINGS }
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(row.value_json) as Partial<PlatformSettings>) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(patch: Partial<PlatformSettings>): PlatformSettings {
  const next = { ...getSettings(), ...patch }
  db.prepare(
    'INSERT INTO site_settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json',
  ).run('platform', JSON.stringify(next))
  return next
}

export function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
