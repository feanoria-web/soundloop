/** Yazma işlemleri (beğen, takip et, liste oluştur, abone ol...) ve oynatma kısayolları. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api, isApiError } from '../api'
import type { ArtistApplicationInput, ID, Library, NewReleaseInput, PlanId, PlaylistInput, StationDTO, TrackDTO } from '../api/types'
import { usePlayer, type PlayContext } from '../player/store'
import { toast, useUi } from '../ui/uiStore'
import { qk } from './queries'

function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : 'Bir şeyler ters gitti.'
}

export function useToggleLike() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, liked }: { id: ID; liked: boolean }) => api.setTrackLiked(id, liked),
    onMutate: async ({ id, liked }) => {
      await qc.cancelQueries({ queryKey: qk.library })
      const prev = qc.getQueryData<Library>(qk.library)
      if (prev) {
        const rest = prev.likedTrackIds.filter((x) => x !== id)
        qc.setQueryData<Library>(qk.library, { ...prev, likedTrackIds: liked ? [id, ...rest] : rest })
      }
      return { prev }
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.library, ctx.prev)
      toast(errorMessage(e), { tone: 'error' })
    },
    onSuccess: (_d, { liked }) =>
      toast(liked ? 'Beğenilen Şarkılar listesine eklendi' : 'Beğenilen Şarkılar listesinden çıkarıldı', liked ? { action: { label: 'Listeye git', href: '/begenilenler' } } : undefined),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.library })
      qc.invalidateQueries({ queryKey: qk.liked })
    },
  })
}

export function useFollowArtist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, follow }: { id: ID; follow: boolean; name: string }) => api.setArtistFollowed(id, follow),
    onSuccess: (_d, { follow, name }) => toast(follow ? `${name} takip ediliyor` : `${name} artık takip edilmiyor`),
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: qk.artist(id) })
      qc.invalidateQueries({ queryKey: qk.library })
      qc.invalidateQueries({ queryKey: ['profile'] })
    },
  })
}

export function useSaveRelease() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, save }: { id: ID; save: boolean }) => api.setReleaseSaved(id, save),
    onSuccess: (_d, { save }) => toast(save ? 'Kütüphanene kaydedildi' : 'Kütüphanenden çıkarıldı'),
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: qk.release(id) })
      qc.invalidateQueries({ queryKey: qk.library })
    },
  })
}

export function usePresave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, on }: { id: ID; on: boolean }) => api.setReleasePresaved(id, on),
    onSuccess: (_d, { on }) => toast(on ? 'Ön kayıt tamam: çıktığı gün kütüphanende olacak' : 'Ön kayıt kaldırıldı'),
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: qk.release(id) })
      qc.invalidateQueries({ queryKey: qk.library })
    },
  })
}

export function useFollowPlaylist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, follow }: { id: ID; follow: boolean }) => api.setPlaylistFollowed(id, follow),
    onSuccess: (_d, { follow }) => toast(follow ? 'Kütüphanene eklendi' : 'Kütüphanenden çıkarıldı'),
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: qk.playlist(id) })
      qc.invalidateQueries({ queryKey: qk.library })
    },
  })
}

export function useFollowCharacter() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, follow }: { id: ID; follow: boolean }) => api.setCharacterFollowed(id, follow),
    onSettled: (_d, _e, { id }) => qc.invalidateQueries({ queryKey: qk.profile(id) }),
  })
}

/** Yeni liste: limit aşılırsa Premium penceresi açılır. */
export function useCreatePlaylist() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const openModal = useUi((s) => s.openModal)
  return useMutation({
    mutationFn: (input: PlaylistInput) => api.createPlaylist(input),
    onSuccess: (p) => {
      toast(`'${p.name}' oluşturuldu`)
      navigate(`/liste/${p.id}`)
    },
    onError: (e) => {
      if (isApiError(e, 'PLAYLIST_LIMIT')) openModal({ type: 'upsell', reason: 'playlist' })
      else toast(errorMessage(e), { tone: 'error' })
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.library })
      qc.invalidateQueries({ queryKey: qk.me })
    },
  })
}

export function useUpdatePlaylist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: ID; patch: Partial<PlaylistInput> }) => api.updatePlaylist(id, patch),
    onSuccess: () => toast('Değişiklikler kaydedildi'),
    onError: (e) => toast(errorMessage(e), { tone: 'error' }),
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: qk.playlist(id) })
      qc.invalidateQueries({ queryKey: qk.library })
    },
  })
}

export function useDeletePlaylist() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: (id: ID) => api.deletePlaylist(id),
    onSuccess: () => {
      toast('Çalma listesi silindi')
      navigate('/kutuphane')
    },
    onError: (e) => toast(errorMessage(e), { tone: 'error' }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.library })
      qc.invalidateQueries({ queryKey: qk.me })
    },
  })
}

export function useAddToPlaylist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, trackIds }: { id: ID; trackIds: ID[] }) => api.addTracksToPlaylist(id, trackIds),
    onSuccess: (p) => toast(`'${p.name}' listesine eklendi`, { action: { label: 'Listeye git', href: `/liste/${p.id}` } }),
    onError: (e) => toast(errorMessage(e), { tone: 'error' }),
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: qk.playlist(id) })
      qc.invalidateQueries({ queryKey: qk.recommendations(id) })
      qc.invalidateQueries({ queryKey: qk.library })
    },
  })
}

export function useRemoveFromPlaylist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, position }: { id: ID; position: number }) => api.removeTrackFromPlaylist(id, position),
    onSuccess: () => toast('Listeden çıkarıldı'),
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: qk.playlist(id) })
      qc.invalidateQueries({ queryKey: qk.recommendations(id) })
      qc.invalidateQueries({ queryKey: qk.library })
    },
  })
}

export function useMoveInPlaylist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, from, to }: { id: ID; from: number; to: number }) => api.moveTrackInPlaylist(id, from, to),
    onSettled: (_d, _e, { id }) => qc.invalidateQueries({ queryKey: qk.playlist(id) }),
  })
}

export function useSubscribe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (planId: PlanId) => api.subscribe(planId),
    onSuccess: (me) => {
      qc.setQueryData(qk.me, me)
      toast(`${me.plan.name} planına geçtin`)
    },
    onError: (e) => toast(errorMessage(e), { tone: 'error' }),
    onSettled: () => qc.invalidateQueries(),
  })
}

export function useCancelSubscription() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.cancelSubscription(),
    onSuccess: (me) => {
      qc.setQueryData(qk.me, me)
      toast('Ücretsiz plana döndün')
    },
    onSettled: () => qc.invalidateQueries(),
  })
}

export function useSubmitApplication() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ArtistApplicationInput) => api.submitArtistApplication(input),
    onSuccess: () => toast('Başvurun alındı'),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.me }),
  })
}

export function useApproveApplication() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.devApproveApplication?.() ?? Promise.resolve(),
    onSuccess: () => toast('Başvuru onaylandı (demo)'),
    onSettled: () => qc.invalidateQueries(),
  })
}

export function useSubmitRelease() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: NewReleaseInput) => api.submitRelease(input),
    onSuccess: (r) => toast(`'${r.title}' incelemeye gönderildi`),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.dashboard }),
  })
}

/* ---------- Oynatma kısayolları (kartlardaki çal düğmeleri) ---------- */

export function usePlayActions() {
  const qc = useQueryClient()
  const player = usePlayer

  const playRelease = async (id: ID) => {
    const d = await qc.fetchQuery({ queryKey: qk.release(id), queryFn: () => api.getRelease(id) })
    player.getState().playContext({ kind: 'release', id, name: d.release.title, href: `/yayin/${id}` }, d.tracks)
  }
  const playPlaylist = async (id: ID) => {
    const d = await qc.fetchQuery({ queryKey: qk.playlist(id), queryFn: () => api.getPlaylist(id) })
    player.getState().playContext({ kind: 'playlist', id, name: d.playlist.name, href: `/liste/${id}` }, d.tracks)
  }
  const playArtist = async (id: ID) => {
    const d = await qc.fetchQuery({ queryKey: qk.artist(id), queryFn: () => api.getArtist(id) })
    player.getState().playContext({ kind: 'artist', id, name: d.artist.name, href: `/sanatci/${id}` }, d.popular)
  }
  const playLiked = async () => {
    const tracks = await qc.fetchQuery({ queryKey: qk.liked, queryFn: () => api.getLikedTracks() })
    player.getState().playContext({ kind: 'liked', id: 'liked', name: 'Beğenilen Şarkılar', href: '/begenilenler' }, tracks)
  }
  const playStation = (s: StationDTO) => player.getState().playStation(s)
  const playTracks = (context: PlayContext, tracks: TrackDTO[], index = 0) => player.getState().playContext(context, tracks, index)

  return { playRelease, playPlaylist, playArtist, playLiked, playStation, playTracks }
}

/** Bir bağlamın şu an çalıp çalmadığı (kartlardaki düğme duraklat göstersin diye). */
export function useContextPlaying(kind: PlayContext['kind'] | 'station', id: ID) {
  return usePlayer((s) => {
    if (kind === 'station') return s.mode === 'radio' && s.station?.id === id ? (s.isPlaying ? 'playing' : 'paused') : null
    return s.context?.kind === kind && s.context.id === id && s.mode !== 'radio' ? (s.isPlaying ? 'playing' : 'paused') : null
  })
}
