import { ApiError, type ApiErrorCode } from '../errors'
import type { Api, UploadResult } from '../types'

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export function createHttpApi(baseUrl: string, getToken: () => string | null): Api {
  async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const token = getToken()
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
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

  function uploadFile(endpoint: string, file: File, onProgress?: (pct: number) => void): Promise<UploadResult> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${baseUrl}${endpoint}`)
      const token = getToken()
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.withCredentials = true

      if (onProgress) {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100))
        }
      }

      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText || '{}')
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(json as UploadResult)
          } else {
            reject(new ApiError(json.code ?? 'VALIDATION', json.message ?? `Yükleme başarısız (${xhr.status})`))
          }
        } catch {
          reject(new ApiError('VALIDATION', `Yükleme yanıtı okunamadı (${xhr.status})`))
        }
      }
      xhr.onerror = () => reject(new ApiError('VALIDATION', 'Ağ bağlantısı kesildi, yükleme başarısız.'))

      const form = new FormData()
      form.append('file', file)
      xhr.send(form)
    })
  }

  const get = <T>(p: string) => request<T>('GET', p)
  const put = (p: string, body?: unknown) => request<void>('PUT', p, body)
  const del = <T = void>(p: string) => request<T>('DELETE', p)
  const toggle = (p: string, on: boolean) => (on ? put(p) : del(p))
  const q = encodeURIComponent

  return {
    getPublicLanding: () => get('/public/landing'),
    getShowcase: () => get('/showcase'),

    uploadAudio: (file, onProgress) => uploadFile('/upload/audio', file, onProgress),
    uploadImage: (file, onProgress) => uploadFile('/upload/image', file, onProgress),

    getMe: () => get('/me'),
    getPlaybackState: () => get('/me/playback'),
    savePlaybackState: (input) => put('/me/playback', input),

    getHome: () => get('/home'),
    search: (query) => get(`/search?q=${q(query)}`),
    getGenres: () => get('/genres'),
    getGenre: (id) => get(`/genres/${q(id)}`),
    getArtists: () => get('/artists'),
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

    listJams: () => get('/jam'),
    getJam: (code) => get(`/jam/${q(code)}`),
    createJam: (input) => request('POST', '/jam', input),

    submitArtistApplication: (input) => request('POST', '/artist-applications', input),
    getArtistDashboard: () => get('/me/artist/dashboard'),
    updateArtistProfile: (patch) => request('PATCH', '/me/artist/profile', patch),
    submitRelease: (input) => request('POST', '/me/artist/releases', input),
    updateRelease: (id, patch) => request('PATCH', `/me/artist/releases/${q(id)}`, patch),
    deleteRelease: (id) => del(`/me/artist/releases/${q(id)}`),

    adminGetOverview: () => get('/admin/overview'),
    adminUpdateSettings: (patch) => request('PATCH', '/admin/settings', patch),
    adminReviewApplication: (id, action, note) => request('POST', `/admin/applications/${q(id)}/review`, { action, note }),
    adminReviewRelease: (id, action, reason) => request('POST', `/admin/releases/${q(id)}/review`, { action, reason }),
    adminDeleteRelease: (id) => del(`/admin/releases/${q(id)}`),
    adminAddFeatured: (input) => request('POST', '/admin/featured', input),
    adminRemoveFeatured: (id) => del(`/admin/featured/${q(id)}`),
    adminCreateEditorialPlaylist: (input) => request('POST', '/admin/editorial-playlists', input),
    adminCreateGenre: (input) => request('POST', '/admin/genres', input),
    adminCreateStarterGenres: () => request('POST', '/admin/genres/starter', {}),
    adminDeleteGenre: (id) => del(`/admin/genres/${q(id)}`),
    adminCreateLabel: (input) => request('POST', '/admin/labels', input),
    adminDeleteLabel: (id) => del(`/admin/labels/${q(id)}`),
    adminCreateStation: (input) => request('POST', '/admin/stations', input),
    adminUpdateStation: (id, patch) => request('PATCH', `/admin/stations/${q(id)}`, patch),
    adminDeleteStation: (id) => del(`/admin/stations/${q(id)}`),
    adminCreatePlan: (input) => request('POST', '/admin/plans', input),
    adminCreateStarterPlans: () => request('POST', '/admin/plans/starter', {}),
    adminDeletePlan: (id) => del(`/admin/plans/${q(id)}`),
    adminCreateAd: (input) => request('POST', '/admin/ads', input),
    adminDeleteAd: (id) => del(`/admin/ads/${q(id)}`),
    adminGetUsers: () => get('/admin/users'),
    adminUpdateAccountRole: (id, role) => request('PATCH', `/admin/accounts/${q(id)}`, { role }),
    adminUpdateCharacter: (id, patch) => request('PATCH', `/admin/characters/${q(id)}`, patch),
    adminCreateArtist: (input) => request('POST', '/admin/artists', input),
    adminUpdateArtist: (id, patch) => request('PATCH', `/admin/artists/${q(id)}`, patch),
    adminDeleteArtist: (id) => del(`/admin/artists/${q(id)}`),
  }
}
