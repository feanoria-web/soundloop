/**
 * TASLAK: Gerçek arka uca (Fastify + PostgreSQL) bağlanacak uygulama.
 * Henüz bir sunucu olmadığı için denenmedi; uç noktalar önerilen REST sözleşmesidir
 * ve arka uç yazılırken birlikte netleşecek. `VITE_API_MODE=http` ile seçilir.
 */
import { ApiError, type ApiErrorCode } from '../errors'
import type { Api } from '../types'

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export function createHttpApi(baseUrl: string, getToken: () => string | null): Api {
  async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const token = getToken()
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
    })
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { code?: ApiErrorCode; message?: string; meta?: Record<string, unknown> }
      throw new ApiError(payload.code ?? 'NOT_FOUND', payload.message ?? `İstek başarısız (${res.status})`, payload.meta)
    }
    return (res.status === 204 ? undefined : await res.json()) as T
  }

  const get = <T>(p: string) => request<T>('GET', p)
  const put = (p: string) => request<void>('PUT', p)
  const del = <T = void>(p: string) => request<T>('DELETE', p)
  const toggle = (p: string, on: boolean) => (on ? put(p) : del(p))
  const q = encodeURIComponent

  return {
    getShowcase: () => get('/showcase'),
    getMe: () => get('/me'),
    getHome: () => get('/home'),
    search: (query) => get(`/search?q=${q(query)}`),
    getGenres: () => get('/genres'),
    getGenre: (id) => get(`/genres/${q(id)}`),
    getArtist: (id) => get(`/artists/${q(id)}`),
    getRelease: (id) => get(`/releases/${q(id)}`),
    getTrack: (id) => get(`/tracks/${q(id)}`),
    getLabel: (id) => get(`/labels/${q(id)}`),
    getLabels: () => get('/labels'),
    getPlaylist: (id) => get(`/playlists/${q(id)}`),
    getRecommendations: (id) => get(`/playlists/${q(id)}/recommendations`),
    getProfile: (id) => get(`/profiles/${q(id)}`),

    getLibrary: () => get('/me/library'),
    getLikedTracks: () => get('/me/likes'),
    setTrackLiked: (id, on) => toggle(`/me/likes/${q(id)}`, on),
    setReleaseSaved: (id, on) => toggle(`/me/saved-releases/${q(id)}`, on),
    setReleasePresaved: (id, on) => toggle(`/me/presaves/${q(id)}`, on),
    setArtistFollowed: (id, on) => toggle(`/me/following/artists/${q(id)}`, on),
    setPlaylistFollowed: (id, on) => toggle(`/me/following/playlists/${q(id)}`, on),
    setCharacterFollowed: (id, on) => toggle(`/me/following/characters/${q(id)}`, on),

    createPlaylist: (input) => request('POST', '/playlists', input),
    updatePlaylist: (id, patch) => request('PATCH', `/playlists/${q(id)}`, patch),
    deletePlaylist: (id) => del(`/playlists/${q(id)}`),
    addTracksToPlaylist: (id, trackIds) => request('POST', `/playlists/${q(id)}/tracks`, { trackIds }),
    removeTrackFromPlaylist: (id, position) => del(`/playlists/${q(id)}/tracks/${position}`),
    moveTrackInPlaylist: (id, from, to) => request('POST', `/playlists/${q(id)}/tracks/move`, { from, to }),

    recordPlay: (input) => request('POST', '/me/plays', input),

    getStations: () => get('/stations'),
    getNowPlaying: (id) => get(`/stations/${q(id)}/now-playing`),

    getPlans: () => get('/plans'),
    subscribe: (planId) => request('POST', '/me/subscription', { planId }),
    cancelSubscription: () => del('/me/subscription'),
    getNextAd: () => get('/ads/next'),

    submitArtistApplication: (input) => request('POST', '/artist-applications', input),
    getArtistDashboard: () => get('/me/artist/dashboard'),
    submitRelease: (input) => request('POST', '/me/artist/releases', input),
  }
}
