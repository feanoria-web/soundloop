/**
 * Sahte katalog: türler, label'lar, kurgusal Los Santos sanatçıları, yayınlar ve şarkılar.
 * Hepsi uydurmadır; gerçek sanatçılar eserlerini sanatçı panelinden kendileri yükleyecek.
 */
import type { Artist, CoverSpec, Credit, Genre, ID, Label, Palette, Release, ReleaseType, Track } from '../../types'
import { LYRICS } from './lyrics'

export const GENRES: Genre[] = [
  { id: 'pop', name: 'Pop', palette: ['#ff6f91', '#ffc75f', '#3d1027'], blurb: "Vinewood Bulvarı'nın radyo hitleri." },
  { id: 'hiphop', name: 'Hip-Hop', palette: ['#f9a03f', '#3d5a80', '#1b1b1e'], blurb: "Strawberry'den Grove Street'e sokak şiiri." },
  { id: 'trap', name: 'Trap', palette: ['#ff2d55', '#ffd23f', '#120d14'], blurb: "808'ler, hi-hat'ler, gece yarısı." },
  { id: 'rnb', name: 'R&B ve Soul', palette: ['#e07a5f', '#f2cc8f', '#2b2d42'], blurb: 'Yavaş, sıcak, geç saat.' },
  { id: 'rock', name: 'Rock', palette: ['#e63946', '#f1faee', '#1d3557'], blurb: 'Amfiler sonuna kadar açık.' },
  { id: 'indie', name: 'Indie', palette: ['#2ec4b6', '#ff9f1c', '#0b2027'], blurb: 'Garajlardan ve yatak odalarından.' },
  { id: 'elektronik', name: 'Elektronik', palette: ['#4cc9f0', '#f72585', '#10002b'], blurb: 'Pillbox Hill çatılarında güneş doğana kadar.' },
  { id: 'synthwave', name: 'Synthwave', palette: ['#ff4ecd', '#53f3ff', '#120a2a'], blurb: 'Gece, otoyol, analog synth.' },
  { id: 'lofi', name: 'Lo-fi', palette: ['#a7c4a0', '#e9c46a', '#264653'], blurb: 'Ders, kod, yağmur.' },
  { id: 'caz', name: 'Caz', palette: ['#e9b44c', '#9b2915', '#1c1c2e'], blurb: 'Vespucci kulüplerinden perşembe geceleri.' },
  { id: 'country', name: 'Country ve Folk', palette: ['#dda15e', '#606c38', '#283618'], blurb: "Blaine County'nin tozlu yolları." },
  { id: 'arabesk', name: 'Arabesk', palette: ['#d4a373', '#7a1f35', '#1b0f14'], blurb: 'Taksimetre açık, şehir uyurken.' },
]

export const LABELS: Label[] = [
  { id: 'vinewood-plak', name: 'Vinewood Plak', city: 'Rockford Hills', founded: 2019, blurb: "Los Santos'un en eski bağımsız plak şirketi. Pop ve caz." },
  { id: 'davis-yeralti', name: 'Davis Yeraltı Kayıtları', city: 'Davis', founded: 2022, blurb: 'Bir garajda kuruldu, sokaktan beslenen hip-hop label’ı.' },
  { id: 'del-perro-dalga', name: 'Del Perro Dalga Müzik', city: 'Del Perro', founded: 2021, blurb: 'Sahil şeridinin indie ve sörf pop evi.' },
  { id: 'pillbox-ses', name: 'Pillbox Ses Stüdyoları', city: 'Pillbox Hill', founded: 2020, blurb: 'Downtown’da stüdyo ve elektronik müzik label’ı.' },
  { id: 'alamo-tapes', name: 'Alamo Sea Tapes', city: 'Sandy Shores', founded: 2023, blurb: 'Kasetle başlayan Blaine County country ve folk label’ı.' },
]

interface CreditPlan {
  writers: string[]
  producers: string[]
  mix: string
}

interface ArtistSeed extends Omit<Artist, 'id'> {
  id: ID
  credits: CreditPlan
}

const ARTIST_SEEDS: ArtistSeed[] = [
  {
    id: 'leyla-vine', name: 'Leyla Vine', district: 'Rockford Hills', genreIds: ['pop', 'rnb'], labelId: 'vinewood-plak',
    verified: true, monthlyListeners: 2184, followers: 1412, palette: ['#ff8a4c', '#ff4f7b', '#2b1631'], members: ['Leyla Yıldız'],
    ownerCharacterId: null, since: 2023,
    bio: "Rockford Hills'te büyüdü, ilk şarkısını Vespucci'de bir karaoke barında söyledi. Bugün Vinewood Bulvarı'ndaki taksilerin çoğunda bir şarkısı çalıyor.",
    credits: { writers: ['Leyla Yıldız'], producers: ['Okan Ural'], mix: 'Pillbox Ses Stüdyoları' },
  },
  {
    id: 'sntos', name: 'SNTOS', district: 'Davis', genreIds: ['trap', 'hiphop'], labelId: 'davis-yeralti',
    verified: true, monthlyListeners: 1936, followers: 1288, palette: ['#ff2d55', '#ffd23f', '#0e0e10'], members: ['Can Demir'],
    ownerCharacterId: 'chr-can', since: 2024,
    bio: "Davis'in arka sokaklarında, otobüs duraklarında yazıyor. Beat'lerini de kendisi yapıyor; mikrofonu ilk kez Forum Drive'daki bir garaj partisinde aldı.",
    credits: { writers: ['Can Demir'], producers: ['Can Demir'], mix: 'Davis Yeraltı Stüdyo' },
  },
  {
    id: 'kara-marti', name: 'Kara Martı', district: 'Del Perro', genreIds: ['indie', 'rock'], labelId: 'del-perro-dalga',
    verified: true, monthlyListeners: 1322, followers: 964, palette: ['#2ec4b6', '#ff9f1c', '#0b2027'], members: ['Emre Aksoy', 'Bora Şen', 'Nehir Ay'],
    ownerCharacterId: null, since: 2022,
    bio: "Del Perro İskelesi'nde sokak konserleriyle başlayan üçlü. Bir minibüs, iki amfi ve hiç kapanmayan bir fuzz pedalı.",
    credits: { writers: ['Emre Aksoy'], producers: ['Bora Şen'], mix: 'Del Perro Dalga Müzik' },
  },
  {
    id: 'gece-vardiyasi', name: 'Gece Vardiyası', district: 'Mirror Park', genreIds: ['synthwave', 'elektronik'], labelId: 'pillbox-ses',
    verified: true, monthlyListeners: 1105, followers: 802, palette: ['#3ff2d0', '#ff3fa4', '#0d0c1d'], members: ['Arda Koç', 'Mira Lane'],
    ownerCharacterId: null, since: 2023,
    bio: "Gündüzleri Mirror Park'ta bir benzin istasyonunda çalışan ikili, geceleri analog synth'lerle şehrin ışıklarını kaydediyor.",
    credits: { writers: ['Mira Lane'], producers: ['Arda Koç', 'Mira Lane'], mix: 'Pillbox Ses Stüdyoları' },
  },
  {
    id: 'cenk-sahra', name: 'Cenk Sahra', district: 'Sandy Shores', genreIds: ['country'], labelId: 'alamo-tapes',
    verified: false, monthlyListeners: 642, followers: 431, palette: ['#d99a5b', '#5c3d2e', '#f3e6cc'], members: ['Cenk Yılmaz'],
    ownerCharacterId: null, since: 2024,
    bio: "Sandy Shores'ta bir karavanda yaşıyor. Country'yi bağlamayla çalan ilk adam olduğunu söylüyor, kasabada kimse itiraz etmiyor.",
    credits: { writers: ['Cenk Yılmaz'], producers: ['Cenk Yılmaz'], mix: 'Alamo Sea Tapes' },
  },
  {
    id: 'yasemin-rouge', name: 'Yasemin Rouge', district: 'Vespucci Kanalları', genreIds: ['caz', 'rnb'], labelId: 'vinewood-plak',
    verified: true, monthlyListeners: 874, followers: 690, palette: ['#d9a441', '#9e2a2b', '#1d1a2f'], members: ['Yasemin Arı'],
    ownerCharacterId: null, since: 2021,
    bio: 'Vespucci kanallarının kıyısındaki küçük bir caz kulübünde her perşembe sahnede. Sesi kadar kırmızı rujuyla da tanınıyor.',
    credits: { writers: ['Yasemin Arı'], producers: ['Selim Akın'], mix: 'Vinewood Plak Stüdyosu' },
  },
  {
    id: 'kemal-derin', name: 'Kemal Derin', district: 'Chamberlain Hills', genreIds: ['arabesk'], labelId: null,
    verified: true, monthlyListeners: 1567, followers: 1190, palette: ['#c8963e', '#7a1f35', '#1b0f14'], members: ['Kemal Derin'],
    ownerCharacterId: null, since: 2020,
    bio: "Gündüz taksi şoförü, gece arabeskin Los Santos'taki sesi. Şarkılarını taksimetre başında yazıyor; gece yarısı radyolarının değişmez adı.",
    credits: { writers: ['Kemal Derin'], producers: ['Rıza Tunç'], mix: 'Chamberlain Kayıt' },
  },
  {
    id: 'chumash-kizlari', name: 'Chumash Kızları', district: 'Chumash', genreIds: ['pop', 'indie'], labelId: 'del-perro-dalga',
    verified: false, monthlyListeners: 538, followers: 377, palette: ['#ffd166', '#06d6a0', '#118ab2'], members: ['Derya Su', 'Melis Tan', 'Zoe Park'],
    ownerCharacterId: null, since: 2025,
    bio: 'Chumash sahilinde sörf okulu işleten üç arkadaş. Şarkılarını dalga beklerken yazıyorlar, kayıtları da çoğunlukla kumsalda yapıyorlar.',
    credits: { writers: ['Derya Su', 'Zoe Park'], producers: ['Okan Ural'], mix: 'Del Perro Dalga Müzik' },
  },
  {
    id: 'neon-koyun', name: 'Neon Koyun', district: 'Little Seoul', genreIds: ['lofi'], labelId: null,
    verified: false, monthlyListeners: 912, followers: 455, palette: ['#a7c4a0', '#3e5641', '#ece4d4'], members: ['Barış Ateş'],
    ownerCharacterId: null, since: 2024,
    bio: "Little Seoul'daki dairesinden lo-fi beat'ler gönderiyor. Yüzünü kimse görmedi; sahneye de koyun maskesiyle çıkıyor.",
    credits: { writers: [], producers: ['Barış Ateş'], mix: 'Ev stüdyosu' },
  },
  {
    id: 'dj-pillbox', name: 'DJ Pillbox', district: 'Pillbox Hill', genreIds: ['elektronik'], labelId: 'pillbox-ses',
    verified: true, monthlyListeners: 1033, followers: 718, palette: ['#4cc9f0', '#f72585', '#10002b'], members: ['Okan Ural'],
    ownerCharacterId: null, since: 2021,
    bio: "Pillbox Hill çatı partilerinin vazgeçilmezi. Her akşam LS Merkez FM'de 'Çatı Katı' programını sunuyor.",
    credits: { writers: ['Okan Ural'], producers: ['Okan Ural'], mix: 'Pillbox Ses Stüdyoları' },
  },
  {
    id: 'grove-saint', name: 'Grove Saint', district: 'Strawberry', genreIds: ['hiphop'], labelId: 'davis-yeralti',
    verified: true, monthlyListeners: 1248, followers: 1002, palette: ['#f9a03f', '#3d5a80', '#1b1b1e'], members: ['Marcus Hale'],
    ownerCharacterId: null, since: 2019,
    bio: "West coast'un eski okulunu yaşatan emektar MC. Strawberry'de büyüdü; şarkılarını İngilizce yazıyor ama sahneye Türkçe bir selam vermeden çıkmıyor.",
    credits: { writers: ['Marcus Hale'], producers: ['Marcus Hale', 'Can Demir'], mix: 'Davis Yeraltı Stüdyo' },
  },
  {
    id: 'ece-mor', name: 'Ece Mor', district: 'West Vinewood', genreIds: ['indie', 'pop'], labelId: null,
    verified: false, monthlyListeners: 776, followers: 520, palette: ['#c9a7ff', '#5b2a86', '#fbe7ff'], members: ['Ece Morgül'],
    ownerCharacterId: null, since: 2025,
    bio: 'Yatak odasında kaydettiği demolarla tanındı. Şarkılarının çoğu gece üçle dört arasında geçiyor.',
    credits: { writers: ['Ece Morgül'], producers: ['Ece Morgül'], mix: 'Ev stüdyosu' },
  },
  {
    id: 'paleto-kardesler', name: 'Paleto Kardeşler', district: 'Paleto Bay', genreIds: ['country', 'rock'], labelId: 'alamo-tapes',
    verified: false, monthlyListeners: 401, followers: 298, palette: ['#8ecae6', '#219ebc', '#023047'], members: ['Hasan Kaya', 'Hüseyin Kaya'],
    ownerCharacterId: null, since: 2023,
    bio: "Paleto Bay'de bir balıkçı teknesinde büyüyen iki kardeş. Akordeon, banjo ve bolca deniz türküsü.",
    credits: { writers: ['Hüseyin Kaya'], producers: ['Hasan Kaya'], mix: 'Alamo Sea Tapes' },
  },
]

export const ARTISTS: Artist[] = ARTIST_SEEDS.map((seed) => {
  const artist: Artist & { credits?: CreditPlan } = { ...seed }
  delete artist.credits
  return artist
})

/* ---------- Yayınlar ve şarkılar ---------- */

type TrackSeed = [title: string, duration: string, plays: number, opts?: { explicit?: boolean; feat?: ID[] }]

interface ReleaseSeed {
  id: ID
  title: string
  type: ReleaseType
  artistId: ID
  date: string
  labelId: ID | null
  genreId: ID
  cover: { pattern: CoverSpec['pattern']; palette: Palette; text?: string }
  description?: string
  tracks: TrackSeed[]
}

/** Presave örneği için çıkış tarihi her zaman ~3 gün sonrası (sayaç hep çalışsın). */
const UPCOMING_DATE = new Date(Math.ceil((Date.now() + 3 * 86400000 + 5 * 3600000) / 3600000) * 3600000).toISOString()

const RELEASE_SEEDS: ReleaseSeed[] = [
  {
    id: 'vinewood-isiklari', title: 'Vinewood Işıkları', type: 'album', artistId: 'leyla-vine', date: '2026-10-17',
    labelId: 'vinewood-plak', genreId: 'pop', cover: { pattern: 'sun', palette: ['#ffb067', '#ff4f7b', '#2b1631'], text: 'LEYLA VINE' },
    description: "Leyla Vine'ın ilk uzun çaları, şöhretin parlak ve yorgun iki yüzünü anlatıyor. Rockford Hills'teki evinin çatı katında kaydedildi.",
    tracks: [
      ['Vinewood Işıkları', '3:24', 18432],
      ['Gece Yarısı Taksisi', '3:02', 9120],
      ["Rockford Hills'te Pazar", '3:41', 6904],
      ['Kırmızı Halı', '2:58', 7488],
      ['Sessiz Film', '4:05', 4211],
      ['Son Sahne', '3:47', 3870],
    ],
  },
  {
    id: 'yaz-bitmeden', title: 'Yaz Bitmeden', type: 'single', artistId: 'leyla-vine', date: '2025-07-04',
    labelId: 'vinewood-plak', genreId: 'pop', cover: { pattern: 'blob', palette: ['#ffd166', '#ff6b6b', '#1a535c'] },
    tracks: [
      ['Yaz Bitmeden', '3:12', 12650],
      ['Yaz Bitmeden (Akustik)', '3:30', 3302],
    ],
  },
  {
    id: 'kartpostal', title: 'Kartpostal', type: 'single', artistId: 'leyla-vine', date: UPCOMING_DATE,
    labelId: 'vinewood-plak', genreId: 'pop', cover: { pattern: 'type', palette: ['#f7f3e8', '#1b1b1b', '#ff4f7b'], text: 'KARTPOSTAL' },
    description: "Leyla Vine'dan yeni single. Çıkış gününde kütüphanene düşmesi için şimdiden kaydet.",
    tracks: [['Kartpostal', '3:18', 0]],
  },
  {
    id: 'forum-drive', title: 'Forum Drive', type: 'ep', artistId: 'sntos', date: '2026-09-05',
    labelId: 'davis-yeralti', genreId: 'trap', cover: { pattern: 'stripes', palette: ['#ff2d55', '#ffd23f', '#0e0e10'], text: 'FORUM DRIVE' },
    description: "SNTOS'un mahallesine yazdığı dört parça. Her biri Forum Drive'da başka bir durak.",
    tracks: [
      ["Davis'ten Selam", '2:56', 15890],
      ['Forum Drive', '2:41', 11234, { explicit: true }],
      ["Grove'da Akşam", '3:15', 8710, { feat: ['grove-saint'] }],
      ['Sokak Lambası', '3:03', 6022],
    ],
  },
  {
    id: 'nakit', title: 'Nakit', type: 'single', artistId: 'sntos', date: '2026-11-21',
    labelId: 'davis-yeralti', genreId: 'trap', cover: { pattern: 'split', palette: ['#ffd23f', '#0e0e10', '#ff2d55'] },
    tracks: [['Nakit', '2:34', 5480, { explicit: true }]],
  },
  {
    id: 'tuzlu-su', title: 'Tuzlu Su', type: 'album', artistId: 'kara-marti', date: '2026-03-14',
    labelId: 'del-perro-dalga', genreId: 'indie', cover: { pattern: 'wave', palette: ['#2ec4b6', '#ff9f1c', '#0b2027'] },
    description: 'Üçlünün ilk albümü, iskelenin altındaki prova odasında canlı kaydedildi.',
    tracks: [
      ['Del Perro İskelesi', '3:52', 10340],
      ['Tuzlu Su', '4:11', 6120],
      ['Martılar Uyumaz', '3:29', 5233],
      ['Otoyol 1', '3:05', 4840],
      ['Fener', '4:38', 3011],
      ['Eve Dönüş Yok', '5:02', 2760],
    ],
  },
  {
    id: 'kum-firtinasi', title: 'Kum Fırtınası', type: 'single', artistId: 'kara-marti', date: '2026-11-07',
    labelId: 'del-perro-dalga', genreId: 'rock', cover: { pattern: 'dots', palette: ['#f2a65a', '#b5483b', '#1f1b16'] },
    tracks: [['Kum Fırtınası', '3:36', 4102]],
  },
  {
    id: 'neon-otoyol', title: 'Neon Otoyol', type: 'album', artistId: 'gece-vardiyasi', date: '2025-11-28',
    labelId: 'pillbox-ses', genreId: 'synthwave', cover: { pattern: 'grid', palette: ['#3ff2d0', '#ff3fa4', '#0d0c1d'], text: 'NEON OTOYOL' },
    description: 'Gece boyunca Los Santos otoyollarında kaydedilen, baştan sona analog bir albüm.',
    tracks: [
      ['Neon Otoyol', '4:12', 9870],
      ['Mirror Park 03:00', '3:58', 6544],
      ['Krom', '3:33', 5012],
      ['Tünel', '4:20', 3980],
      ['Sabah Vardiyası', '3:49', 3420],
      ['Elysian Adası', '5:14', 2890],
    ],
  },
  {
    id: 'gece-surusu-2', title: 'Gece Sürüşü, Cilt 2', type: 'ep', artistId: 'gece-vardiyasi', date: '2026-08-22',
    labelId: 'pillbox-ses', genreId: 'synthwave', cover: { pattern: 'sun', palette: ['#ff3fa4', '#53f3ff', '#120a2a'] },
    tracks: [
      ['Pillbox Hill', '3:41', 4320],
      ['Kırmızı Işıklar', '3:27', 3876],
      ['Akan Şerit', '4:02', 3110],
    ],
  },
  {
    id: 'col-postasi', title: 'Çöl Postası', type: 'album', artistId: 'cenk-sahra', date: '2026-05-09',
    labelId: 'alamo-tapes', genreId: 'country', cover: { pattern: 'arch', palette: ['#e9a15e', '#5c3d2e', '#f3e6cc'] },
    description: "Sandy Shores'taki karavanında, tek mikrofon ve bir bağlamayla kaydedildi.",
    tracks: [
      ['Alamo Gölü', '3:44', 6120],
      ['Route 68', '3:12', 4410],
      ['Karavan', '3:58', 3022],
      ['Toz ve Benzin', '2:49', 2870],
      ['Grapeseed Hasadı', '4:21', 1904],
    ],
  },
  {
    id: 'kanal-kenarinda', title: 'Kanal Kenarında', type: 'ep', artistId: 'yasemin-rouge', date: '2026-02-14',
    labelId: 'vinewood-plak', genreId: 'caz', cover: { pattern: 'rings', palette: ['#d9a441', '#9e2a2b', '#1d1a2f'] },
    description: 'Perşembe gecelerinden dört kayıt. Kulüp kapandıktan sonra, tek seferde alındı.',
    tracks: [
      ['Kanal Kenarında', '4:26', 7140],
      ['Perşembe Gecesi', '5:03', 4120],
      ['Mavi Duman', '4:47', 3560],
      ['Son Kadeh', '3:58', 2980],
    ],
  },
  {
    id: 'kis-baladi', title: 'Kış Baladı', type: 'single', artistId: 'yasemin-rouge', date: '2026-12-01',
    labelId: 'vinewood-plak', genreId: 'caz', cover: { pattern: 'dots', palette: ['#e9eef2', '#3a5a98', '#0f1b2d'] },
    tracks: [['Kış Baladı', '4:12', 1210]],
  },
  {
    id: 'bu-sehir-bana-dar', title: 'Bu Şehir Bana Dar', type: 'album', artistId: 'kemal-derin', date: '2026-06-26',
    labelId: null, genreId: 'arabesk', cover: { pattern: 'palms', palette: ['#e0a94a', '#7a1f35', '#1b0f14'], text: 'KEMAL DERİN' },
    description: "Taksimetre başında yazılmış beş şarkı. Kapaktaki palmiyeler Chamberlain Hills'teki taksi durağından.",
    tracks: [
      ['Bu Şehir Bana Dar', '4:48', 16210],
      ['Vinewood Yalanı', '4:15', 9930],
      ['Gurbet Otobanı', '5:02', 8150],
      ['Kader Taksisi', '4:33', 7410],
      ['Mektup', '5:20', 6630],
    ],
  },
  {
    id: 'dalgalar-bizi-bekler', title: 'Dalgalar Bizi Bekler', type: 'ep', artistId: 'chumash-kizlari', date: '2026-07-18',
    labelId: 'del-perro-dalga', genreId: 'pop', cover: { pattern: 'wave', palette: ['#ffd166', '#06d6a0', '#118ab2'] },
    description: "Chumash'ta bir yaz boyunca kumsalda kaydedilen dört şarkı.",
    tracks: [
      ['Dalgalar Bizi Bekler', '3:06', 6870],
      ['Güneş Kremi', '2:52', 4210],
      ['Otoyol Kızları', '3:18', 3380],
      ['Kumda İz', '3:41', 2540],
    ],
  },
  {
    id: 'calisma-masasi', title: 'Çalışma Masası', type: 'album', artistId: 'neon-koyun', date: '2026-01-23',
    labelId: null, genreId: 'lofi', cover: { pattern: 'split', palette: ['#a7c4a0', '#3e5641', '#ece4d4'] },
    description: 'Ders çalışırken, kod yazarken ya da yalnızca yağmuru izlerken.',
    tracks: [
      ['Kahve Lekesi', '2:31', 8840],
      ['Yağmurlu Pencere', '2:48', 7920],
      ['Ödev Gecesi', '2:22', 6410],
      ['Little Seoul 02:14', '3:05', 5320],
      ['Kedi Uyuyor', '2:16', 4890],
      ['Son Durak', '3:12', 3770],
    ],
  },
  {
    id: 'kasim', title: 'Kasım', type: 'single', artistId: 'neon-koyun', date: '2026-11-14',
    labelId: null, genreId: 'lofi', cover: { pattern: 'blob', palette: ['#e76f51', '#f4a261', '#2a2a2a'] },
    tracks: [['Kasım', '2:44', 2140]],
  },
  {
    id: 'cati-kati', title: 'Çatı Katı', type: 'ep', artistId: 'dj-pillbox', date: '2026-04-03',
    labelId: 'pillbox-ses', genreId: 'elektronik', cover: { pattern: 'rings', palette: ['#4cc9f0', '#f72585', '#10002b'] },
    description: 'Pillbox Hill çatı partilerinden doğan dört parça. Güneş doğana kadar.',
    tracks: [
      ['Çatı Katı', '5:12', 6980],
      ['Downtown 04:00', '4:46', 5120],
      ['Cam Kuleler', '5:31', 3990],
      ['Son Asansör', '4:58', 3010],
    ],
  },
  {
    id: 'kalp-atisi', title: 'Kalp Atışı', type: 'single', artistId: 'dj-pillbox', date: '2026-10-31',
    labelId: 'pillbox-ses', genreId: 'elektronik', cover: { pattern: 'stripes', palette: ['#f72585', '#4cc9f0', '#10002b'] },
    tracks: [['Kalp Atışı', '3:38', 9450, { feat: ['leyla-vine'] }]],
  },
  {
    id: 'sunday-on-grove', title: 'Sunday on Grove', type: 'album', artistId: 'grove-saint', date: '2025-09-12',
    labelId: 'davis-yeralti', genreId: 'hiphop', cover: { pattern: 'palms', palette: ['#f9a03f', '#3d5a80', '#1b1b1e'], text: 'GROVE SAINT' },
    description: "Strawberry'de bir pazar günü: lowrider'lar, verandada eski plaklar ve eve dönen son otobüs.",
    tracks: [
      ['Old School Sunday', '3:37', 11280],
      ['Lowrider Dreams', '3:52', 7840],
      ["Mama's Porch", '3:20', 5430],
      ['Cul-de-sac', '3:05', 4320],
      ['Last Bus Home', '4:02', 3990],
    ],
  },
  {
    id: 'mor-saat', title: 'Mor Saat', type: 'ep', artistId: 'ece-mor', date: '2026-10-03',
    labelId: null, genreId: 'indie', cover: { pattern: 'blob', palette: ['#c9a7ff', '#5b2a86', '#fbe7ff'] },
    description: 'Gece üçle dört arasında yazılmış, yatak odasında kaydedilmiş dört şarkı.',
    tracks: [
      ['Mor Saat', '3:21', 7310],
      ['Bildirim', '2:47', 4880],
      ['Ekran Işığı', '3:09', 4012],
      ['Uyuyamayanlar Kulübü', '3:44', 3320],
    ],
  },
  {
    id: 'sen-yoksun-diye', title: 'Sen Yoksun Diye', type: 'single', artistId: 'ece-mor', date: '2026-11-28',
    labelId: null, genreId: 'pop', cover: { pattern: 'type', palette: ['#c9a7ff', '#2d1048', '#fbe7ff'], text: 'SEN YOKSUN DİYE' },
    tracks: [['Sen Yoksun Diye', '3:02', 2980]],
  },
  {
    id: 'paleto-limani', title: 'Paleto Limanı', type: 'single', artistId: 'paleto-kardesler', date: '2026-02-27',
    labelId: 'alamo-tapes', genreId: 'country', cover: { pattern: 'arch', palette: ['#8ecae6', '#023047', '#ffb703'] },
    tracks: [
      ['Paleto Limanı', '3:33', 3120],
      ['Ağlar ve Ağlar', '2:59', 1840],
    ],
  },
  {
    id: 'kuzey-ruzgari', title: 'Kuzey Rüzgârı', type: 'ep', artistId: 'paleto-kardesler', date: '2025-12-12',
    labelId: 'alamo-tapes', genreId: 'country', cover: { pattern: 'wave', palette: ['#bde0fe', '#264653', '#f1faee'] },
    tracks: [
      ['Kuzey Rüzgârı', '4:05', 2410],
      ['Mount Chiliad', '3:48', 2230],
      ['Sis Düdüğü', '3:22', 1650],
    ],
  },
]

function toSeconds(mmss: string): number {
  const [m, s] = mmss.split(':').map(Number)
  return m * 60 + s
}

const artistSeedById = new Map(ARTIST_SEEDS.map((a) => [a.id, a]))

export const RELEASES: Release[] = []
export const TRACKS: Track[] = []
export const CREDITS: Record<ID, Credit[]> = {}

for (const r of RELEASE_SEEDS) {
  const trackIds: ID[] = []
  r.tracks.forEach(([title, duration, plays, opts], i) => {
    const id = `${r.id}-${i + 1}`
    trackIds.push(id)
    const feat = opts?.feat ?? []
    TRACKS.push({
      id,
      title,
      releaseId: r.id,
      artistIds: [r.artistId],
      featuredArtistIds: feat,
      trackNumber: i + 1,
      durationSec: toSeconds(duration),
      plays,
      explicit: opts?.explicit ?? false,
      genreId: r.genreId,
      hasLyrics: id in LYRICS,
    })
    const seed = artistSeedById.get(r.artistId)!
    const credits: Credit[] = []
    if (seed.credits.writers.length) credits.push({ role: 'Söz', names: seed.credits.writers })
    credits.push({ role: 'Müzik', names: seed.members })
    if (feat.length) credits.push({ role: 'Konuk sanatçı', names: feat.map((f) => artistSeedById.get(f)?.name ?? f) })
    credits.push({ role: 'Prodüktör', names: seed.credits.producers })
    credits.push({ role: 'Mix', names: [seed.credits.mix] })
    credits.push({ role: 'Mastering', names: ['Alamo Mastering'] })
    CREDITS[id] = credits
  })
  RELEASES.push({
    id: r.id,
    title: r.title,
    type: r.type,
    artistId: r.artistId,
    releaseDate: r.date.length === 10 ? `${r.date}T12:00:00.000Z` : r.date,
    labelId: r.labelId,
    genreId: r.genreId,
    cover: { ...r.cover, seed: r.id },
    trackIds,
    status: 'published',
    description: r.description,
  })
}
