/**
 * Alan modeli ve API sözleşmesi.
 *
 * Arayüz veriye yalnızca `Api` arayüzü üzerinden ulaşır. Şu an `mock/mockApi.ts`
 * uygulanıyor; gerçek arka uç hazır olunca `http/httpApi.ts` aynı arayüzü
 * uygulayacak ve `api/index.ts`te tek satırla geçiş yapılacak.
 *
 * "...DTO" tipleri, arayüzün ihtiyaç duyduğu ilişkileri (sanatçı adı, kapak vb.)
 * hazır taşıyan, sunucudan dönmesi beklenen şekillerdir.
 */

export type ID = string

/** Kapaklar için üç renk: [baskın, destek, zemin]. */
export type Palette = [string, string, string]

export type CoverPattern =
  | 'sun'
  | 'rings'
  | 'blob'
  | 'stripes'
  | 'grid'
  | 'wave'
  | 'type'
  | 'split'
  | 'dots'
  | 'arch'
  | 'palms'
  | 'dial'

export interface CoverSpec {
  palette: Palette
  pattern: CoverPattern
  /** Desen varyasyonu için tohum. */
  seed: string
  /** Kapak üstüne basılan yazı (isteğe bağlı). */
  text?: string
  /** Yüklenmiş görsel (sanatçı yüklemesi). Varsa üretilen kapak yerine bu gösterilir. */
  imageUrl?: string
}

export interface Genre {
  id: ID
  name: string
  palette: Palette
  blurb: string
}

export interface Label {
  id: ID
  name: string
  city: string
  founded: number
  blurb: string
}

export interface ArtistRef {
  id: ID
  name: string
  palette: Palette
}

export type ReleaseType = 'album' | 'ep' | 'single'

/** published: yayında · scheduled: tarihi gelecekte (presave) · review: admin onayı bekliyor */
export type ReleaseStatus = 'published' | 'scheduled' | 'review' | 'rejected'

export interface ReleaseRef {
  id: ID
  title: string
  type: ReleaseType
  cover: CoverSpec
  releaseDate: string
}

export interface Artist {
  id: ID
  name: string
  bio: string
  district: string
  genreIds: ID[]
  labelId: ID | null
  verified: boolean
  monthlyListeners: number
  followers: number
  palette: Palette
  /** Grup üyeleri ya da sanatçının karakter adı. */
  members: string[]
  /** Sanatçı profilini yöneten karakter. */
  ownerCharacterId: ID | null
  since: number
}

export interface ArtistDTO extends Artist {
  genres: Genre[]
  label: Label | null
}

export interface Track {
  id: ID
  title: string
  releaseId: ID
  artistIds: ID[]
  featuredArtistIds: ID[]
  trackNumber: number
  durationSec: number
  plays: number
  explicit: boolean
  genreId: ID
  hasLyrics: boolean
}

export interface TrackDTO extends Track {
  artists: ArtistRef[]
  featured: ArtistRef[]
  release: ReleaseRef
  /** Yayın tarihi gelmemişse çalınamaz. */
  playable: boolean
}

export interface Credit {
  role: string
  names: string[]
}

export interface TrackDetail {
  track: TrackDTO
  lyricsLrc: string | null
  credits: Credit[]
  label: Label | null
  moreByArtist: TrackDTO[]
}

export interface Release {
  id: ID
  title: string
  type: ReleaseType
  artistId: ID
  releaseDate: string
  labelId: ID | null
  genreId: ID
  cover: CoverSpec
  trackIds: ID[]
  status: ReleaseStatus
  description?: string
}

export interface ReleaseDTO extends Release {
  artist: ArtistRef
  trackCount: number
  totalDurationSec: number
}

export interface ReleaseDetail {
  release: ReleaseDTO
  tracks: TrackDTO[]
  label: Label | null
  moreByArtist: ReleaseDTO[]
  isSaved: boolean
  isPresaved: boolean
}

export interface ArtistDetail {
  artist: ArtistDTO
  popular: TrackDTO[]
  releases: ReleaseDTO[]
  upcoming: ReleaseDTO[]
  appearsOn: ReleaseDTO[]
  related: ArtistDTO[]
  isFollowing: boolean
}

export interface Playlist {
  id: ID
  name: string
  description: string
  ownerId: ID
  ownerName: string
  isPublic: boolean
  editorial: boolean
  trackIds: ID[]
  /** null → ilk şarkıların kapaklarından mozaik. */
  cover: CoverSpec | null
  followers: number
  createdAt: string
  updatedAt: string
}

export interface PlaylistDTO extends Playlist {
  trackCount: number
  totalDurationSec: number
  mosaic: CoverSpec[]
}

export interface PlaylistDetail {
  playlist: PlaylistDTO
  tracks: TrackDTO[]
  isOwner: boolean
  isFollowing: boolean
}

export interface StationSlot {
  start: string // "08:00"
  end: string // "11:00"
  show: string
  host: string | null // null → AutoDJ
}

export interface Station {
  id: ID
  name: string
  frequency: string
  tagline: string
  genreIds: ID[]
  palette: Palette
  baseListeners: number
  rotation: ID[]
  schedule: StationSlot[]
}

export interface StationDTO extends Station {
  genres: Genre[]
}

/** AzuraCast'in "now playing" yanıtına benzer şekil. */
export interface NowPlaying {
  stationId: ID
  track: TrackDTO
  startedAt: number
  endsAt: number
  next: TrackDTO
  listeners: number
  slot: StationSlot
  isLive: boolean
}

export type PlanId = 'free' | 'premium' | 'student'

export interface Plan {
  id: PlanId
  name: string
  priceMonthly: number
  tagline: string
  playlistLimit: number
  ads: boolean
  eq: boolean
  highlights: string[]
  requirement?: string
}

export interface PlanCompareRow {
  label: string
  values: Record<PlanId, string | boolean>
}

export interface PlansInfo {
  plans: Plan[]
  compare: PlanCompareRow[]
}

export interface CharacterPublic {
  id: ID
  name: string
  district: string
  bio: string
  palette: Palette
  followers: number
  following: number
  artistId: ID | null
  isPremium: boolean
}

export type ApplicationStatus = 'pending' | 'approved' | 'rejected'

export interface ArtistApplication {
  stageName: string
  genreId: ID
  district: string
  bio: string
  labelId: ID | null
  sampleUrl: string
  status: ApplicationStatus
  submittedAt: string
}

/** Oturumdaki karakterin özel görünümü. */
export interface Me {
  character: CharacterPublic
  plan: Plan
  balance: number
  playlistCount: number
  playlistLimit: number
  canCreatePlaylist: boolean
  artistId: ID | null
  application: ArtistApplication | null
}

export interface Library {
  playlists: PlaylistDTO[]
  likedTrackIds: ID[]
  savedReleases: ReleaseDTO[]
  followedArtists: ArtistDTO[]
  presavedReleaseIds: ID[]
}

export type RecentItem =
  | { kind: 'release'; at: number; release: ReleaseDTO }
  | { kind: 'playlist'; at: number; playlist: PlaylistDTO }
  | { kind: 'artist'; at: number; artist: ArtistDTO }
  | { kind: 'station'; at: number; station: StationDTO }
  | { kind: 'liked'; at: number; count: number }

export type ContextRef = { kind: 'release' | 'playlist' | 'artist' | 'station' | 'liked'; id: ID }

export interface FeaturedItem {
  release: ReleaseDTO
  headline: string
  blurb: string
}

export interface HomeFeed {
  featured: FeaturedItem[]
  upcoming: ReleaseDTO[]
  newReleases: ReleaseDTO[]
  recent: RecentItem[]
  popularArtists: ArtistDTO[]
  chart: TrackDTO[]
  editorial: PlaylistDTO[]
  genres: Genre[]
  stations: StationDTO[]
}

export interface GenreDetail {
  genre: Genre
  tracks: TrackDTO[]
  releases: ReleaseDTO[]
  artists: ArtistDTO[]
  playlists: PlaylistDTO[]
}

export interface LabelDetail {
  label: Label
  releases: ReleaseDTO[]
  artists: ArtistDTO[]
}

export interface ProfileDetail {
  character: CharacterPublic
  isMe: boolean
  isFollowing: boolean
  playlists: PlaylistDTO[]
  topArtists: ArtistDTO[]
  topTracks: TrackDTO[]
  artist: ArtistDTO | null
  followingArtists: ArtistDTO[]
}

export interface SearchResults {
  query: string
  top: { kind: 'track'; track: TrackDTO } | { kind: 'artist'; artist: ArtistDTO } | { kind: 'release'; release: ReleaseDTO } | { kind: 'playlist'; playlist: PlaylistDTO } | null
  tracks: TrackDTO[]
  artists: ArtistDTO[]
  releases: ReleaseDTO[]
  playlists: PlaylistDTO[]
  profiles: CharacterPublic[]
}

export interface StatCard {
  key: 'plays' | 'listeners' | 'followers' | 'saves'
  label: string
  value: number
  /** Önceki 28 güne göre değişim (%). */
  delta: number
  /** Son 28 günün günlük değerleri. */
  series: number[]
}

export interface ArtistDashboard {
  artist: ArtistDTO
  stats: StatCard[]
  topTracks: Array<{ track: TrackDTO; plays28: number }>
  releases: ReleaseDTO[]
}

export interface AdSpot {
  id: ID
  sponsor: string
  line: string
  durationSec: number
  palette: Palette
}

export interface ArtistApplicationInput {
  stageName: string
  genreId: ID
  district: string
  bio: string
  labelId: ID | null
  sampleUrl: string
  rightsConfirmed: boolean
}

export interface NewTrackInput {
  title: string
  durationSec: number
  explicit: boolean
  fileName: string
  lyricsLrc?: string
}

export interface NewReleaseInput {
  title: string
  type: ReleaseType
  releaseDate: string
  genreId: ID
  labelId: ID | null
  cover: CoverSpec
  tracks: NewTrackInput[]
  rightsConfirmed: boolean
}

export interface PlaylistInput {
  name: string
  description?: string
  isPublic?: boolean
  trackIds?: ID[]
}

export interface Api {
  /** Herkese açık: giriş ekranındaki kapak duvarı için. Oturum gerektirmez. */
  getShowcase(): Promise<ReleaseRef[]>

  // Oturum sahibi karakter
  getMe(): Promise<Me>

  // Katalog
  getHome(): Promise<HomeFeed>
  search(query: string): Promise<SearchResults>
  getGenres(): Promise<Genre[]>
  getGenre(id: ID): Promise<GenreDetail>
  getArtist(id: ID): Promise<ArtistDetail>
  getRelease(id: ID): Promise<ReleaseDetail>
  getTrack(id: ID): Promise<TrackDetail>
  getLabel(id: ID): Promise<LabelDetail>
  getLabels(): Promise<Label[]>
  getPlaylist(id: ID): Promise<PlaylistDetail>
  getRecommendations(playlistId: ID): Promise<TrackDTO[]>
  getProfile(characterId: ID): Promise<ProfileDetail>

  // Kütüphane
  getLibrary(): Promise<Library>
  getLikedTracks(): Promise<TrackDTO[]>
  setTrackLiked(trackId: ID, liked: boolean): Promise<void>
  setReleaseSaved(releaseId: ID, saved: boolean): Promise<void>
  setReleasePresaved(releaseId: ID, presaved: boolean): Promise<void>
  setArtistFollowed(artistId: ID, followed: boolean): Promise<void>
  setPlaylistFollowed(playlistId: ID, followed: boolean): Promise<void>
  setCharacterFollowed(characterId: ID, followed: boolean): Promise<void>

  // Çalma listeleri
  createPlaylist(input: PlaylistInput): Promise<PlaylistDTO>
  updatePlaylist(id: ID, patch: Partial<PlaylistInput>): Promise<PlaylistDTO>
  deletePlaylist(id: ID): Promise<void>
  addTracksToPlaylist(id: ID, trackIds: ID[]): Promise<PlaylistDTO>
  removeTrackFromPlaylist(id: ID, position: number): Promise<PlaylistDTO>
  moveTrackInPlaylist(id: ID, from: number, to: number): Promise<PlaylistDTO>

  // Dinleme geçmişi
  recordPlay(input: { trackId?: ID; context?: ContextRef }): Promise<void>

  // Radyo
  getStations(): Promise<StationDTO[]>
  getNowPlaying(stationId: ID): Promise<NowPlaying>

  // Abonelik (oyun içi para)
  getPlans(): Promise<PlansInfo>
  subscribe(planId: PlanId): Promise<Me>
  cancelSubscription(): Promise<Me>
  getNextAd(): Promise<AdSpot>

  // Sanatçı paneli
  submitArtistApplication(input: ArtistApplicationInput): Promise<ArtistApplication>
  getArtistDashboard(): Promise<ArtistDashboard | null>
  submitRelease(input: NewReleaseInput): Promise<ReleaseDTO>

  /** Yalnızca prototipte: admin onayını taklit eder. Gerçek API'de admin panelinden yapılır. */
  devApproveApplication?(): Promise<void>
}
