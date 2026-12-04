/** Okuma sorguları. Bileşenler veriyi yalnızca bu kancalarla ister. */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api'
import type { ID } from '../api/types'

export const qk = {
  landing: ['publicLanding'] as const,
  me: ['me'] as const,
  home: ['home'] as const,
  search: (q: string) => ['search', q] as const,
  genres: ['genres'] as const,
  genre: (id: ID) => ['genre', id] as const,
  artists: ['artists'] as const,
  artist: (id: ID) => ['artist', id] as const,
  release: (id: ID) => ['release', id] as const,
  track: (id: ID) => ['track', id] as const,
  label: (id: ID) => ['label', id] as const,
  labels: ['labels'] as const,
  playlist: (id: ID) => ['playlist', id] as const,
  recommendations: (id: ID) => ['recommendations', id] as const,
  profile: (id: ID) => ['profile', id] as const,
  library: ['library'] as const,
  liked: ['liked'] as const,
  stations: ['stations'] as const,
  nowPlaying: (id: ID) => ['nowPlaying', id] as const,
  plans: ['plans'] as const,
  jams: ['jams'] as const,
  dashboard: ['artistDashboard'] as const,
  adminOverview: ['adminOverview'] as const,
  adminUsers: ['adminUsers'] as const,
}

export const usePublicLanding = () => useQuery({ queryKey: qk.landing, queryFn: () => api.getPublicLanding() })
export const useMe = () => useQuery({ queryKey: qk.me, queryFn: () => api.getMe() })
export const useHome = () => useQuery({ queryKey: qk.home, queryFn: () => api.getHome() })
export const useSearch = (q: string) =>
  useQuery({ queryKey: qk.search(q), queryFn: () => api.search(q), enabled: q.trim().length > 0, placeholderData: keepPreviousData })
export const useGenres = () => useQuery({ queryKey: qk.genres, queryFn: () => api.getGenres() })
export const useGenre = (id: ID) => useQuery({ queryKey: qk.genre(id), queryFn: () => api.getGenre(id) })
export const useArtists = () => useQuery({ queryKey: qk.artists, queryFn: () => api.getArtists() })
export const useArtist = (id: ID) => useQuery({ queryKey: qk.artist(id), queryFn: () => api.getArtist(id) })
export const useRelease = (id: ID) => useQuery({ queryKey: qk.release(id), queryFn: () => api.getRelease(id) })
export const useTrack = (id: ID) => useQuery({ queryKey: qk.track(id), queryFn: () => api.getTrack(id), enabled: !!id })
export const useLabel = (id: ID) => useQuery({ queryKey: qk.label(id), queryFn: () => api.getLabel(id) })
export const useLabels = () => useQuery({ queryKey: qk.labels, queryFn: () => api.getLabels() })
export const usePlaylist = (id: ID) => useQuery({ queryKey: qk.playlist(id), queryFn: () => api.getPlaylist(id) })
export const useRecommendations = (id: ID, enabled = true) =>
  useQuery({ queryKey: qk.recommendations(id), queryFn: () => api.getRecommendations(id), enabled })
export const useProfile = (id: ID) => useQuery({ queryKey: qk.profile(id), queryFn: () => api.getProfile(id) })
export const useLibrary = () => useQuery({ queryKey: qk.library, queryFn: () => api.getLibrary() })
export const useLikedTracks = () => useQuery({ queryKey: qk.liked, queryFn: () => api.getLikedTracks() })
export const useStations = () => useQuery({ queryKey: qk.stations, queryFn: () => api.getStations() })
export const useNowPlaying = (id: ID) =>
  useQuery({ queryKey: qk.nowPlaying(id), queryFn: () => api.getNowPlaying(id), enabled: !!id, refetchInterval: 5000, staleTime: 0 })
export const usePlans = () => useQuery({ queryKey: qk.plans, queryFn: () => api.getPlans() })
export const useJams = () => useQuery({ queryKey: qk.jams, queryFn: () => api.listJams(), refetchInterval: 6000 })
export const useArtistDashboard = () => useQuery({ queryKey: qk.dashboard, queryFn: () => api.getArtistDashboard() })
export const useAdminOverview = () => useQuery({ queryKey: qk.adminOverview, queryFn: () => api.adminGetOverview() })
export const useAdminUsers = () => useQuery({ queryKey: qk.adminUsers, queryFn: () => api.adminGetUsers() })

/** Beğeni durumu kütüphaneden okunur. */
export function useLikedSet(): Set<ID> {
  const { data } = useLibrary()
  return new Set(data?.likedTrackIds ?? [])
}
