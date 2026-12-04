/**
 * Alan modeli ve API sözleşmesi.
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
  seed: string
  text?: string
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
  logoUrl?: string
}

export interface ArtistRef {
  id: ID
  name: string
  palette: Palette
  avatarUrl?: string
}

export type ReleaseType = 'album' | 'ep' | 'single'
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
  avatarUrl?: string
  bannerUrl?: string
  members: string[]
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
  audioUrl: string
  plays: number
  explicit: boolean
  genreId: ID
  hasLyrics: boolean
}

export interface TrackDTO extends Track {
  artists: ArtistRef[]
  featured: ArtistRef[]
  release: ReleaseRef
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
  rejectReason?: string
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
  start: string
  end: string
  show: string
  host: string | null
}

export interface Station {
  id: ID
  name: string
  frequency: string
  tagline: string
  genreIds: ID[]
  palette: Palette
  coverUrl?: string
  streamUrl?: string
  baseListeners: number
  rotation: ID[]
  schedule: StationSlot[]
}

export interface StationDTO extends Station {
  genres: Genre[]
}

export interface NowPlaying {
  stationId: ID
  streamUrl?: string | null
  track: TrackDTO | null
  startedAt: number
  endsAt: number
  next: TrackDTO | null
  listeners: number
  slot: StationSlot
  isLive: boolean
}

export type PlanId = string

export interface Plan {
  id: PlanId
  name: string
  priceMonthly: number
  tagline: string
  playlistLimit: number
  ads: boolean
  eq: boolean
  badge?: boolean
  isDefault?: boolean
  highlights: string[]
  requirement?: string
}

export interface PlanCompareRow {
  label: string
  values: Record<string, string | boolean>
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
  avatarUrl?: string
  palette: Palette
  followers: number
  following: number
  artistId: ID | null
  isPremium: boolean
}

export type ApplicationStatus = 'pending' | 'approved' | 'rejected'

export interface ArtistApplication {
  id?: ID
  stageName: string
  genreId: ID
  district: string
  bio: string
  labelId: ID | null
  sampleUrl: string
  avatarUrl?: string
  status: ApplicationStatus
  adminNote?: string
  submittedAt: string
}

export interface Me {
  character: CharacterPublic
  plan: Plan
  balance: number
  playlistCount: number
  playlistLimit: number
  canCreatePlaylist: boolean
  artistId: ID | null
  isAdmin: boolean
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
  top:
    | { kind: 'track'; track: TrackDTO }
    | { kind: 'artist'; artist: ArtistDTO }
    | { kind: 'release'; release: ReleaseDTO }
    | { kind: 'playlist'; playlist: PlaylistDTO }
    | null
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
  delta: number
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
  audioUrl?: string
  coverUrl?: string
  durationSec: number
  palette: Palette
  active?: boolean
}

export interface ArtistApplicationInput {
  stageName: string
  genreId: ID | null
  district: string
  bio: string
  labelId: ID | null
  sampleUrl: string
  avatarUrl?: string | null
  rightsConfirmed: boolean
}

export interface NewTrackInput {
  title: string
  durationSec: number
  audioUrl: string
  explicit: boolean
  fileName?: string
  genreId?: ID | null
  featuredArtistIds?: ID[]
  lyricsLrc?: string
  credits?: Credit[]
}

export interface NewReleaseInput {
  title: string
  type: ReleaseType
  releaseDate: string
  genreId: ID | null
  labelId: ID | null
  description?: string
  cover: CoverSpec
  tracks: NewTrackInput[]
  rightsConfirmed: boolean
}

export interface PlaylistInput {
  name: string
  description?: string
  isPublic?: boolean
  trackIds?: ID[]
  coverUrl?: string | null
}

export interface UploadResult {
  url: string
  fileName: string
  size: number
}

export interface PublicLandingData {
  stats: {
    totalPlays: number
    totalTracks: number
    totalArtists: number
    totalStations: number
    eqCount: number
    activeJams: number
  }
  releases: ReleaseDTO[]
  sampleLyrics: { track: TrackDTO; lyricsLrc: string } | null
}

export interface JamChatMessage {
  id: ID
  characterId: ID
  characterName: string
  text: string
  sentAt: number
}

export interface JamRoomDTO {
  code: string
  name: string
  hostCharacterId: ID
  allowGuestControl: boolean
  currentTrack: TrackDTO | null
  positionSec: number
  isPlaying: boolean
  queue: TrackDTO[]
  participants: CharacterPublic[]
  messages: JamChatMessage[]
  updatedAt: number
  serverNow: number
}

export interface RemotePlaybackState {
  track: TrackDTO | null
  positionSec: number
  isPlaying: boolean
  context: unknown
  queue: TrackDTO[]
  shuffle: boolean
  repeat: string
  eq: string
  volume: number
  deviceName: string | null
  updatedAt: number
}

export interface AdminOverview {
  counts: {
    accounts: number
    characters: number
    artists: number
    releases: number
    tracks: number
    plays: number
    stations: number
    activeJams: number
  }
  settings: {
    requireReleaseReview: boolean
    startingBalance: number
    adsEvery: number
  }
  applications: Array<
    ArtistApplication & {
      id: ID
      characterId: ID
      characterName: string
    }
  >
  releases: Array<ReleaseDTO & { rawStatus: ReleaseStatus; tracks: TrackDTO[] }>
  featured: Array<{ id: ID; releaseId: ID; headline: string; blurb: string; sortOrder: number; release: ReleaseDTO | null }>
  editorialPlaylists: PlaylistDTO[]
  genres: Genre[]
  labels: Label[]
  stations: StationDTO[]
  plans: Plan[]
  ads: AdSpot[]
  artists: ArtistDTO[]
  tracks: TrackDTO[]
}

export interface AdminAccountRow {
  id: ID
  username: string
  email: string | null
  gtaw_user_id: string | null
  role: 'admin' | 'user'
  created_at: string
  characters: Array<{
    id: ID
    name: string
    district: string
    balance: number
    planId: string | null
    artistId: string | null
  }>
}

export interface Api {
  // Herkese açık
  getPublicLanding(): Promise<PublicLandingData>
  getShowcase(): Promise<ReleaseRef[]>

  // Dosya yükleme (ilerleme yüzdesi destekli)
  uploadAudio(file: File, onProgress?: (pct: number) => void): Promise<UploadResult>
  uploadImage(file: File, onProgress?: (pct: number) => void): Promise<UploadResult>

  // Oturum ve cihazlar arası senkron
  getMe(): Promise<Me>
  getPlaybackState(): Promise<RemotePlaybackState | null>
  savePlaybackState(input: {
    trackId?: ID | null
    positionSec?: number
    isPlaying?: boolean
    context?: unknown
    queueIds?: ID[]
    shuffle?: boolean
    repeat?: string
    eq?: string
    volume?: number
    deviceName?: string
  }): Promise<void>

  // Katalog
  getHome(): Promise<HomeFeed>
  search(query: string): Promise<SearchResults>
  getGenres(): Promise<Genre[]>
  getGenre(id: ID): Promise<GenreDetail>
  getArtists(): Promise<ArtistDTO[]>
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

  // Abonelik ve reklamlar
  getPlans(): Promise<PlansInfo>
  subscribe(planId: PlanId): Promise<Me>
  cancelSubscription(): Promise<Me>
  getNextAd(): Promise<AdSpot | null>

  // Jam Oturumları
  listJams(): Promise<JamRoomDTO[]>
  getJam(code: string): Promise<JamRoomDTO>
  createJam(input: {
    name?: string
    allowGuestControl?: boolean
    currentTrackId?: ID | null
    positionSec?: number
    isPlaying?: boolean
    queueIds?: ID[]
  }): Promise<JamRoomDTO>

  // Sanatçı Stüdyosu
  submitArtistApplication(input: ArtistApplicationInput): Promise<ArtistApplication>
  getArtistDashboard(): Promise<ArtistDashboard | null>
  updateArtistProfile(patch: {
    name?: string
    bio?: string
    district?: string
    genreIds?: ID[]
    labelId?: ID | null
    members?: string[]
    avatarUrl?: string | null
    bannerUrl?: string | null
    palette?: Palette
  }): Promise<ArtistDTO>
  submitRelease(input: NewReleaseInput): Promise<ReleaseDTO>
  updateRelease(
    id: ID,
    patch: {
      title?: string
      description?: string | null
      releaseDate?: string
      genreId?: ID | null
      labelId?: ID | null
      cover?: CoverSpec
      tracks?: Array<{ id: ID; title?: string; explicit?: boolean; lyricsLrc?: string | null; credits?: Credit[] }>
    },
  ): Promise<ReleaseDTO>
  deleteRelease(id: ID): Promise<void>

  // Yönetim Paneli (Admin)
  adminGetOverview(): Promise<AdminOverview>
  adminUpdateSettings(patch: Partial<AdminOverview['settings']>): Promise<AdminOverview['settings']>
  adminReviewApplication(id: ID, action: 'approve' | 'reject', note?: string): Promise<void>
  adminReviewRelease(id: ID, action: 'approve' | 'reject', reason?: string): Promise<ReleaseDTO>
  adminDeleteRelease(id: ID): Promise<void>
  adminAddFeatured(input: { releaseId: ID; headline: string; blurb: string; sortOrder?: number }): Promise<void>
  adminRemoveFeatured(id: ID): Promise<void>
  adminCreateEditorialPlaylist(input: { name: string; description?: string; trackIds?: ID[]; coverUrl?: string; palette?: Palette }): Promise<PlaylistDTO>
  adminCreateGenre(input: { name: string; blurb?: string; palette?: Palette }): Promise<Genre>
  adminCreateStarterGenres(): Promise<Genre[]>
  adminDeleteGenre(id: ID): Promise<void>
  adminCreateLabel(input: { name: string; city?: string; founded?: number; blurb?: string; logoUrl?: string }): Promise<Label>
  adminDeleteLabel(id: ID): Promise<void>
  adminCreateStation(input: {
    name: string
    frequency: string
    tagline?: string
    genreIds?: ID[]
    palette?: Palette
    coverUrl?: string
    streamUrl?: string
    rotation?: ID[]
    schedule?: StationSlot[]
    baseListeners?: number
  }): Promise<StationDTO>
  adminUpdateStation(id: ID, patch: Partial<Station>): Promise<StationDTO>
  adminDeleteStation(id: ID): Promise<void>
  adminCreatePlan(input: {
    name: string
    priceMonthly: number
    tagline?: string
    playlistLimit: number
    ads: boolean
    eq: boolean
    isDefault?: boolean
    requirement?: string
    highlights?: string[]
  }): Promise<Plan>
  adminCreateStarterPlans(): Promise<Plan[]>
  adminDeletePlan(id: ID): Promise<void>
  adminCreateAd(input: { sponsor: string; line: string; audioUrl?: string; coverUrl?: string; durationSec?: number; palette?: Palette }): Promise<void>
  adminDeleteAd(id: ID): Promise<void>
  adminGetUsers(): Promise<AdminAccountRow[]>
  adminUpdateAccountRole(id: ID, role: 'admin' | 'user'): Promise<void>
  adminUpdateCharacter(id: ID, patch: { balance?: number; planId?: string | null; artistId?: string | null }): Promise<void>
  adminCreateArtist(input: {
    name: string
    bio?: string
    district?: string
    genreIds?: ID[]
    labelId?: ID | null
    verified?: boolean
    avatarUrl?: string
    bannerUrl?: string
    ownerCharacterId?: ID | null
    palette?: Palette
  }): Promise<ArtistDTO>
  adminUpdateArtist(id: ID, patch: { verified?: boolean; ownerCharacterId?: ID | null }): Promise<ArtistDTO>
  adminDeleteArtist(id: ID): Promise<void>
}
