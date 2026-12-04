/**
 * Sahte "dünya": GTA World hesabı ve karakterleri, çalma listeleri, radyo istasyonları,
 * abonelik planları ve oyun içi reklamlar.
 */
import { APP_NAME } from '../../../config'
import type { AdSpot, ID, Palette, Plan, PlanCompareRow, PlanId, Playlist, Station } from '../../types'

export interface AccountSeed {
  id: ID
  username: string
}

export interface CharacterSeed {
  id: ID
  accountId: ID | null
  name: string
  district: string
  bio: string
  palette: Palette
  followers: number
  following: number
  plan: PlanId
  balance: number
  artistId: ID | null
}

/** Mock girişte kullanılan GTA World hesabı. */
export const ACCOUNT: AccountSeed = { id: 'acc-demo', username: 'demo_oyuncu' }

export const CHARACTERS: CharacterSeed[] = [
  {
    id: 'chr-deniz', accountId: 'acc-demo', name: 'Deniz Arslan', district: 'Mirror Park',
    bio: 'Gece vardiyasından sonra uzun yol. Radyo hep açık.', palette: ['#ff9548', '#3ec6e0', '#13262e'],
    followers: 23, following: 41, plan: 'free', balance: 8420, artistId: null,
  },
  {
    id: 'chr-can', accountId: 'acc-demo', name: 'Can Demir', district: 'Davis',
    bio: "SNTOS adıyla rap yapıyor. Beat'ler de kendisinden.", palette: ['#ff2d55', '#ffd23f', '#1a1014'],
    followers: 312, following: 58, plan: 'premium', balance: 23150, artistId: 'sntos',
  },
  {
    id: 'chr-mike', accountId: 'acc-demo', name: 'Mike Hollister', district: 'Vespucci',
    bio: 'ULSA, işletme ikinci sınıf. Sabahları sörf, akşamları vardiya.', palette: ['#ffd166', '#118ab2', '#0d2a36'],
    followers: 47, following: 88, plan: 'student', balance: 3040, artistId: null,
  },
  {
    id: 'chr-ayse', accountId: null, name: 'Ayşe Karaca', district: 'Del Perro',
    bio: 'Kanal kıyısında kahve, akşamları caz.', palette: ['#d9a441', '#9e2a2b', '#1d1a2f'],
    followers: 186, following: 74, plan: 'premium', balance: 0, artistId: null,
  },
  {
    id: 'chr-tony', accountId: null, name: 'Tony Russo', district: 'Little Seoul',
    bio: "Davis Yeraltı'da 'Mikrofon Açık' programının sunucusu.", palette: ['#f9a03f', '#3d5a80', '#161618'],
    followers: 402, following: 120, plan: 'premium', balance: 0, artistId: null,
  },
  {
    id: 'chr-melis', accountId: null, name: 'Melis Er', district: 'Rockford Hills',
    bio: "LS Merkez FM'de 'Trafikte' programı. Her gün 16.00'da.", palette: ['#ff6f91', '#ffc75f', '#2a1020'],
    followers: 251, following: 66, plan: 'free', balance: 0, artistId: null,
  },
]

const now = Date.now()
const iso = (msAgo: number) => new Date(now - msAgo).toISOString()
const H = 3600000
const D = 24 * H

export const EDITORIAL_OWNER_ID = 'platform'

function editorial(p: Omit<Playlist, 'ownerId' | 'ownerName' | 'isPublic' | 'editorial' | 'createdAt' | 'updatedAt'>): Playlist {
  return { ...p, ownerId: EDITORIAL_OWNER_ID, ownerName: APP_NAME, isPublic: true, editorial: true, createdAt: iso(60 * D), updatedAt: iso(2 * D) }
}

export const EDITORIAL_PLAYLISTS: Playlist[] = [
  editorial({
    id: 'pl-gece-surusu', name: 'Los Santos Gece Sürüşü', description: 'Otoyolda, camlar açık, saat gece yarısını geçmişken.',
    cover: { pattern: 'grid', palette: ['#ff9548', '#3ff2d0', '#0d0c1d'], seed: 'pl-gece-surusu', text: 'Gece Sürüşü' }, followers: 1284,
    trackIds: ['neon-otoyol-1', 'gece-surusu-2-1', 'kalp-atisi-1', 'neon-otoyol-2', 'cati-kati-2', 'gece-surusu-2-2', 'neon-otoyol-3', 'cati-kati-1', 'gece-surusu-2-3', 'neon-otoyol-4', 'mor-saat-3', 'neon-otoyol-6'],
  }),
  editorial({
    id: 'pl-vinewood', name: 'Vinewood Bulvarı Hitleri', description: 'Şehrin her taksisinde çalan şarkılar.',
    cover: { pattern: 'sun', palette: ['#ffd166', '#ff4f7b', '#2b1631'], seed: 'pl-vinewood', text: 'Vinewood Hitleri' }, followers: 1876,
    trackIds: ['vinewood-isiklari-1', 'kalp-atisi-1', 'yaz-bitmeden-1', 'dalgalar-bizi-bekler-1', 'mor-saat-1', 'vinewood-isiklari-2', 'sen-yoksun-diye-1', 'vinewood-isiklari-4', 'dalgalar-bizi-bekler-2', 'yaz-bitmeden-2', 'vinewood-isiklari-3'],
  }),
  editorial({
    id: 'pl-davis', name: 'Davis Sokakları', description: "Forum Drive'dan Grove Street'e, mahallenin sesi.",
    cover: { pattern: 'stripes', palette: ['#f9a03f', '#0e0e10', '#ff2d55'], seed: 'pl-davis', text: 'Davis Sokakları' }, followers: 1033,
    trackIds: ['forum-drive-1', 'sunday-on-grove-1', 'forum-drive-3', 'nakit-1', 'sunday-on-grove-2', 'forum-drive-2', 'sunday-on-grove-5', 'forum-drive-4', 'sunday-on-grove-3', 'sunday-on-grove-4'],
  }),
  editorial({
    id: 'pl-odak', name: 'Odaklan: Lo-fi Çalışma', description: 'Ders, kod, rapor. Sakin ve uzun.',
    cover: { pattern: 'dots', palette: ['#e9c46a', '#264653', '#ece4d4'], seed: 'pl-odak', text: 'Odaklan' }, followers: 942,
    trackIds: ['calisma-masasi-1', 'calisma-masasi-2', 'kasim-1', 'calisma-masasi-4', 'kanal-kenarinda-3', 'calisma-masasi-3', 'neon-otoyol-5', 'calisma-masasi-5', 'calisma-masasi-6', 'kanal-kenarinda-2', 'kis-baladi-1'],
  }),
  editorial({
    id: 'pl-blaine', name: 'Blaine County Tozlu Yollar', description: "Sandy Shores'tan Paleto Bay'e kamyon radyosu.",
    cover: { pattern: 'arch', palette: ['#dda15e', '#283618', '#fefae0'], seed: 'pl-blaine', text: 'Tozlu Yollar' }, followers: 517,
    trackIds: ['col-postasi-1', 'paleto-limani-1', 'col-postasi-2', 'kuzey-ruzgari-1', 'kum-firtinasi-1', 'col-postasi-4', 'kuzey-ruzgari-2', 'tuzlu-su-4', 'col-postasi-3', 'paleto-limani-2', 'kuzey-ruzgari-3', 'col-postasi-5'],
  }),
  editorial({
    id: 'pl-arabesk', name: 'Gece Yarısı Arabesk', description: 'Taksimetre açık, şehir uyurken.',
    cover: { pattern: 'palms', palette: ['#e0a94a', '#7a1f35', '#1b0f14'], seed: 'pl-arabesk', text: 'Gece Yarısı' }, followers: 1402,
    trackIds: ['bu-sehir-bana-dar-1', 'bu-sehir-bana-dar-3', 'kanal-kenarinda-4', 'bu-sehir-bana-dar-2', 'mor-saat-4', 'bu-sehir-bana-dar-4', 'sen-yoksun-diye-1', 'bu-sehir-bana-dar-5'],
  }),
  editorial({
    id: 'pl-yeni', name: 'Haftanın Yenileri', description: 'Son günlerde çıkan her şey tek listede.',
    cover: { pattern: 'type', palette: ['#2bd166', '#0a0c0b', '#f1f3ee'], seed: 'pl-yeni', text: 'Yeni' }, followers: 2210,
    trackIds: ['kis-baladi-1', 'sen-yoksun-diye-1', 'nakit-1', 'kasim-1', 'kum-firtinasi-1', 'kalp-atisi-1', 'vinewood-isiklari-1', 'mor-saat-1'],
  }),
]

function userList(p: Omit<Playlist, 'editorial' | 'cover' | 'createdAt' | 'updatedAt'> & { daysAgo: number }): Playlist {
  const { daysAgo, ...rest } = p
  return { ...rest, editorial: false, cover: null, createdAt: iso(daysAgo * D), updatedAt: iso(Math.max(1, daysAgo / 3) * D) }
}

/** Kullanıcı (karakter) listeleri. Sahte veritabanına tohum olarak yüklenir. */
export const USER_PLAYLISTS: Playlist[] = [
  userList({
    id: 'pl-deniz-1', name: 'Gece Turları', description: 'Vardiya çıkışı, uzun yol.', ownerId: 'chr-deniz', ownerName: 'Deniz Arslan',
    isPublic: true, followers: 6, daysAgo: 40,
    trackIds: ['neon-otoyol-2', 'bu-sehir-bana-dar-1', 'kalp-atisi-1', 'tuzlu-su-1', 'mor-saat-1', 'gece-surusu-2-2', 'kanal-kenarinda-1'],
  }),
  userList({
    id: 'pl-can-1', name: 'Stüdyo Molası', description: 'Beat yaparken kafa dağıtmalık.', ownerId: 'chr-can', ownerName: 'Can Demir',
    isPublic: true, followers: 41, daysAgo: 90,
    trackIds: ['sunday-on-grove-1', 'calisma-masasi-1', 'kalp-atisi-1', 'vinewood-isiklari-1', 'neon-otoyol-1'],
  }),
  userList({
    id: 'pl-can-2', name: 'Davis Klasikleri', description: '', ownerId: 'chr-can', ownerName: 'Can Demir',
    isPublic: true, followers: 88, daysAgo: 120,
    trackIds: ['sunday-on-grove-2', 'forum-drive-1', 'sunday-on-grove-4', 'forum-drive-4', 'sunday-on-grove-1'],
  }),
  userList({
    id: 'pl-can-3', name: 'Mix referansları', description: 'Mix yaparken kulak ayarı için.', ownerId: 'chr-can', ownerName: 'Can Demir',
    isPublic: false, followers: 0, daysAgo: 30,
    trackIds: ['cati-kati-1', 'vinewood-isiklari-1', 'forum-drive-2'],
  }),
  userList({
    id: 'pl-mike-1', name: 'Sörf Sabahları', description: 'Chumash, sabah altı.', ownerId: 'chr-mike', ownerName: 'Mike Hollister',
    isPublic: true, followers: 12, daysAgo: 55,
    trackIds: ['dalgalar-bizi-bekler-1', 'dalgalar-bizi-bekler-2', 'yaz-bitmeden-1', 'tuzlu-su-1', 'dalgalar-bizi-bekler-4', 'kalp-atisi-1'],
  }),
  userList({
    id: 'pl-mike-2', name: 'Sınav Haftası', description: '', ownerId: 'chr-mike', ownerName: 'Mike Hollister',
    isPublic: false, followers: 0, daysAgo: 12,
    trackIds: ['calisma-masasi-3', 'calisma-masasi-1', 'kasim-1', 'calisma-masasi-5'],
  }),
  userList({
    id: 'pl-ayse-1', name: 'Vespucci Sahil Akşamları', description: 'Güneş batarken kanal boyunca.', ownerId: 'chr-ayse', ownerName: 'Ayşe Karaca',
    isPublic: true, followers: 64, daysAgo: 70,
    trackIds: ['kanal-kenarinda-1', 'yaz-bitmeden-2', 'tuzlu-su-3', 'mor-saat-1', 'kis-baladi-1', 'dalgalar-bizi-bekler-4', 'vinewood-isiklari-5'],
  }),
  userList({
    id: 'pl-tony-1', name: 'Lowrider Sunday', description: 'Yavaş sür, sesi aç.', ownerId: 'chr-tony', ownerName: 'Tony Russo',
    isPublic: true, followers: 38, daysAgo: 150,
    trackIds: ['sunday-on-grove-2', 'sunday-on-grove-1', 'forum-drive-3', 'sunday-on-grove-3'],
  }),
  userList({
    id: 'pl-melis-1', name: 'Kırmızı Halı Hazırlığı', description: 'Ayna karşısında, makyaj masasında.', ownerId: 'chr-melis', ownerName: 'Melis Er',
    isPublic: true, followers: 27, daysAgo: 20,
    trackIds: ['vinewood-isiklari-4', 'kalp-atisi-1', 'yaz-bitmeden-1', 'sen-yoksun-diye-1', 'vinewood-isiklari-1'],
  }),
]

export const STATIONS: Station[] = [
  {
    id: 'st-merkez', name: 'LS Merkez FM', frequency: '98.4', tagline: 'Şehrin hit radyosu', genreIds: ['pop', 'rnb', 'elektronik'],
    palette: ['#ff9548', '#ff4f7b', '#2b1631'], baseListeners: 142,
    rotation: ['vinewood-isiklari-1', 'kalp-atisi-1', 'dalgalar-bizi-bekler-1', 'yaz-bitmeden-1', 'mor-saat-1', 'vinewood-isiklari-2', 'sen-yoksun-diye-1', 'kanal-kenarinda-1', 'dalgalar-bizi-bekler-3', 'vinewood-isiklari-4', 'cati-kati-1', 'mor-saat-2', 'vinewood-isiklari-3', 'dalgalar-bizi-bekler-2'],
    schedule: [
      { start: '00:00', end: '08:00', show: 'Gece Akışı', host: null },
      { start: '08:00', end: '11:00', show: 'Sabah Kahvesi', host: 'Burak Tan' },
      { start: '11:00', end: '16:00', show: 'Öğle Arası', host: null },
      { start: '16:00', end: '19:00', show: 'Trafikte', host: 'Melis Er' },
      { start: '19:00', end: '22:00', show: 'Çatı Katı', host: 'DJ Pillbox' },
      { start: '22:00', end: '24:00', show: 'Gece Akışı', host: null },
    ],
  },
  {
    id: 'st-gece', name: 'Gece Sürüşü', frequency: '104.1', tagline: 'Synthwave ve elektronik, kesintisiz', genreIds: ['synthwave', 'elektronik', 'lofi'],
    palette: ['#3ff2d0', '#ff3fa4', '#0d0c1d'], baseListeners: 88,
    rotation: ['neon-otoyol-1', 'cati-kati-2', 'gece-surusu-2-1', 'neon-otoyol-2', 'calisma-masasi-4', 'neon-otoyol-3', 'gece-surusu-2-2', 'cati-kati-3', 'neon-otoyol-4', 'kasim-1', 'gece-surusu-2-3', 'neon-otoyol-5', 'cati-kati-4', 'neon-otoyol-6', 'cati-kati-1'],
    schedule: [{ start: '00:00', end: '24:00', show: 'Kesintisiz Gece', host: null }],
  },
  {
    id: 'st-davis', name: 'Davis Yeraltı', frequency: '89.7', tagline: 'Hip-hop, trap ve sokak', genreIds: ['hiphop', 'trap'],
    palette: ['#ffd23f', '#ff2d55', '#0e0e10'], baseListeners: 121,
    rotation: ['forum-drive-1', 'sunday-on-grove-1', 'nakit-1', 'sunday-on-grove-2', 'forum-drive-3', 'sunday-on-grove-5', 'forum-drive-2', 'sunday-on-grove-3', 'forum-drive-4', 'sunday-on-grove-4'],
    schedule: [
      { start: '00:00', end: '14:00', show: 'Sokak Akışı', host: null },
      { start: '14:00', end: '18:00', show: 'Beat Atölyesi', host: 'SNTOS' },
      { start: '18:00', end: '22:00', show: 'Mikrofon Açık', host: 'Tony Russo' },
      { start: '22:00', end: '24:00', show: 'Sokak Akışı', host: null },
    ],
  },
  {
    id: 'st-sahra', name: 'Sahra Radyo', frequency: '101.5', tagline: "Blaine County'nin sesi", genreIds: ['country', 'arabesk', 'rock'],
    palette: ['#dda15e', '#7a1f35', '#1b0f14'], baseListeners: 64,
    rotation: ['col-postasi-1', 'bu-sehir-bana-dar-1', 'paleto-limani-1', 'col-postasi-2', 'kuzey-ruzgari-1', 'bu-sehir-bana-dar-2', 'kum-firtinasi-1', 'col-postasi-3', 'bu-sehir-bana-dar-3', 'kuzey-ruzgari-2', 'col-postasi-4', 'paleto-limani-2', 'bu-sehir-bana-dar-4', 'kuzey-ruzgari-3', 'col-postasi-5', 'bu-sehir-bana-dar-5'],
    schedule: [
      { start: '00:00', end: '02:00', show: 'Gece Yarısı Arabesk', host: 'Kemal Derin' },
      { start: '02:00', end: '09:00', show: 'Çöl Sabahı', host: null },
      { start: '09:00', end: '12:00', show: 'Karavan Sohbetleri', host: 'Cenk Sahra' },
      { start: '12:00', end: '22:00', show: 'Tozlu Yollar', host: null },
      { start: '22:00', end: '24:00', show: 'Gece Yarısı Arabesk', host: 'Kemal Derin' },
    ],
  },
]

/** Fiyatlar örnektir; gerçek değerler sunucu ekonomisine göre belirlenecek. */
export const PLANS: Plan[] = [
  {
    id: 'free', name: 'Ücretsiz', priceMonthly: 0, tagline: 'Hemen dinlemeye başla.', playlistLimit: 1, ads: true, eq: false,
    highlights: ['Tüm katalog ve canlı radyo', 'Senkron sözler', '1 çalma listesi', 'Şarkı aralarında kısa sesli reklam'],
  },
  {
    id: 'premium', name: 'Premium', priceMonthly: 2500, tagline: 'Reklamsız dinle, 10 liste oluştur.', playlistLimit: 10, ads: false, eq: true,
    highlights: ['Reklamsız dinleme', '10 çalma listesi', 'EQ ön ayarları', 'Profilde Premium rozeti'],
  },
  {
    id: 'student', name: 'Öğrenci', priceMonthly: 1250, tagline: "Premium'un tamamı, yarı fiyatına.", playlistLimit: 10, ads: false, eq: true,
    requirement: 'ULSA öğrenci kimliği gerekir',
    highlights: ["Premium'daki her şey", 'Yarı fiyatına', 'ULSA öğrencilerine özel'],
  },
]

export const PLAN_COMPARE: PlanCompareRow[] = [
  { label: 'Çalma listesi', values: { free: '1', premium: '10', student: '10' } },
  { label: 'Şarkı arası sesli reklam', values: { free: 'Var', premium: 'Yok', student: 'Yok' } },
  { label: 'EQ ön ayarları', values: { free: false, premium: true, student: true } },
  { label: 'Senkron sözler', values: { free: true, premium: true, student: true } },
  { label: 'Canlı radyo', values: { free: true, premium: true, student: true } },
  { label: 'Çıkış öncesi kaydetme (presave)', values: { free: true, premium: true, student: true } },
  { label: 'Profilde Premium rozeti', values: { free: false, premium: true, student: true } },
]

/** Oyun içi işletmelerin sesli reklamları (ücretsiz planda şarkı aralarında). */
export const ADS: AdSpot[] = [
  { id: 'ad-1', sponsor: 'Vespucci Dondurmacısı', line: 'Kanal kıyısının en soğuk köşesi. Bugün iki top alana üçüncüsü bizden.', durationSec: 12, palette: ['#ffd6e0', '#ff4f7b', '#2b1631'] },
  { id: 'ad-2', sponsor: 'Mirror Park Oto Yıkama', line: "Çamurlu tekerlek, parlak jant. Gece ikiye kadar açığız.", durationSec: 10, palette: ['#bde0fe', '#118ab2', '#0d2a36'] },
  { id: 'ad-3', sponsor: 'Sandy Shores Benzin', line: 'Çölden önceki son benzinlik. Kahve bizden, manzara da.', durationSec: 12, palette: ['#ffd166', '#e76f51', '#2a1a12'] },
  { id: 'ad-4', sponsor: 'Del Perro Balıkçısı', line: 'Sabah tuttuk, öğlen tabağında. İskelenin hemen yanında.', durationSec: 11, palette: ['#8ecae6', '#023047', '#f1faee'] },
]

export interface CharacterStateSeed {
  liked: ID[]
  savedReleases: ID[]
  followedArtists: ID[]
  followedPlaylists: ID[]
  followedCharacters: ID[]
  recent: Array<{ kind: 'release' | 'playlist' | 'artist' | 'station' | 'liked'; id: ID; at: number }>
  playCounts: Record<ID, number>
}

export const CHARACTER_STATE_SEEDS: Record<ID, CharacterStateSeed> = {
  'chr-deniz': {
    liked: ['neon-otoyol-1', 'bu-sehir-bana-dar-1', 'kalp-atisi-1', 'tuzlu-su-1', 'mor-saat-1', 'vinewood-isiklari-1', 'calisma-masasi-2'],
    savedReleases: ['neon-otoyol', 'tuzlu-su'],
    followedArtists: ['gece-vardiyasi', 'kemal-derin', 'kara-marti', 'ece-mor'],
    followedPlaylists: ['pl-gece-surusu'],
    followedCharacters: ['chr-ayse'],
    recent: [
      { kind: 'release', id: 'neon-otoyol', at: now - 0.4 * H },
      { kind: 'playlist', id: 'pl-deniz-1', at: now - 3 * H },
      { kind: 'artist', id: 'kemal-derin', at: now - 6 * H },
      { kind: 'station', id: 'st-gece', at: now - 1 * D },
      { kind: 'release', id: 'mor-saat', at: now - 1.1 * D },
      { kind: 'playlist', id: 'pl-arabesk', at: now - 2 * D },
      { kind: 'liked', id: 'liked', at: now - 3 * D },
      { kind: 'release', id: 'tuzlu-su', at: now - 4 * D },
    ],
    playCounts: { 'neon-otoyol-1': 42, 'bu-sehir-bana-dar-1': 37, 'kalp-atisi-1': 30, 'tuzlu-su-1': 22, 'mor-saat-1': 19, 'neon-otoyol-2': 15, 'kanal-kenarinda-1': 9 },
  },
  'chr-can': {
    liked: ['sunday-on-grove-1', 'kalp-atisi-1', 'calisma-masasi-1', 'cati-kati-1', 'vinewood-isiklari-1', 'neon-otoyol-1', 'sunday-on-grove-2', 'kasim-1'],
    savedReleases: ['sunday-on-grove', 'cati-kati', 'calisma-masasi'],
    followedArtists: ['grove-saint', 'dj-pillbox', 'leyla-vine', 'neon-koyun'],
    followedPlaylists: ['pl-davis', 'pl-odak'],
    followedCharacters: ['chr-tony'],
    recent: [
      { kind: 'artist', id: 'sntos', at: now - 0.2 * H },
      { kind: 'release', id: 'sunday-on-grove', at: now - 2 * H },
      { kind: 'playlist', id: 'pl-can-3', at: now - 5 * H },
      { kind: 'station', id: 'st-davis', at: now - 9 * H },
      { kind: 'release', id: 'cati-kati', at: now - 1.2 * D },
      { kind: 'playlist', id: 'pl-odak', at: now - 2 * D },
    ],
    playCounts: { 'sunday-on-grove-1': 51, 'cati-kati-1': 33, 'calisma-masasi-1': 29, 'kalp-atisi-1': 24, 'sunday-on-grove-2': 18, 'vinewood-isiklari-1': 12 },
  },
  'chr-mike': {
    liked: ['dalgalar-bizi-bekler-1', 'yaz-bitmeden-1', 'calisma-masasi-3', 'kasim-1', 'dalgalar-bizi-bekler-2', 'tuzlu-su-1'],
    savedReleases: ['dalgalar-bizi-bekler', 'calisma-masasi'],
    followedArtists: ['chumash-kizlari', 'neon-koyun', 'leyla-vine'],
    followedPlaylists: ['pl-odak', 'pl-vinewood'],
    followedCharacters: [],
    recent: [
      { kind: 'playlist', id: 'pl-mike-2', at: now - 1 * H },
      { kind: 'release', id: 'dalgalar-bizi-bekler', at: now - 8 * H },
      { kind: 'playlist', id: 'pl-odak', at: now - 1 * D },
      { kind: 'station', id: 'st-merkez', at: now - 2 * D },
    ],
    playCounts: { 'dalgalar-bizi-bekler-1': 38, 'calisma-masasi-3': 31, 'yaz-bitmeden-1': 20, 'kasim-1': 17, 'tuzlu-su-1': 8 },
  },
  'chr-ayse': {
    liked: [], savedReleases: [], followedArtists: ['yasemin-rouge', 'kara-marti'], followedPlaylists: [], followedCharacters: [], recent: [],
    playCounts: { 'kanal-kenarinda-1': 44, 'kis-baladi-1': 21, 'tuzlu-su-3': 14, 'mor-saat-1': 9 },
  },
  'chr-tony': {
    liked: [], savedReleases: [], followedArtists: ['grove-saint', 'sntos'], followedPlaylists: [], followedCharacters: [], recent: [],
    playCounts: { 'sunday-on-grove-2': 60, 'forum-drive-1': 41, 'sunday-on-grove-1': 39, 'nakit-1': 12 },
  },
  'chr-melis': {
    liked: [], savedReleases: [], followedArtists: ['leyla-vine'], followedPlaylists: [], followedCharacters: [], recent: [],
    playCounts: { 'vinewood-isiklari-1': 52, 'kalp-atisi-1': 34, 'sen-yoksun-diye-1': 15 },
  },
}
