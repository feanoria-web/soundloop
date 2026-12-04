/**
 * Oynatıcı durumu: çalan şarkı, bağlam (albüm/liste), sıra, karıştır/tekrar,
 * 16 EQ ön ayarı, canlı radyo, reklam ve Jam / cihaz senkronizasyonu.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../api'
import type { AdSpot, ContextRef, NowPlaying, StationDTO, TrackDTO } from '../api/types'
import { STORAGE_PREFIX } from '../config'
import { rng, shuffled } from '../lib/seed'
import { engine } from './engine'
import { EQ_PRESETS, type EqGains, type EqPresetId } from './eq'

export type RepeatMode = 'off' | 'all' | 'one'

export interface PlayContext {
  kind: 'release' | 'playlist' | 'artist' | 'liked' | 'search' | 'genre' | 'track' | 'chart' | 'profile' | 'label' | 'jam'
  id: string
  name: string
  href?: string
}

export const ADS_EVERY = 3

interface PlayerData {
  mode: 'idle' | 'track' | 'radio' | 'ad'
  current: TrackDTO | null
  station: StationDTO | null
  nowPlaying: NowPlaying | null
  ad: AdSpot | null
  context: PlayContext | null
  tracks: TrackDTO[]
  order: number[]
  cursor: number
  queue: TrackDTO[]
  isPlaying: boolean
  position: number
  duration: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode
  eq: EqPresetId
  customGains: EqGains
  syncToken: number
  sinceAd: number
  adsEnabled: boolean
}

interface PlayerActions {
  playContext(context: PlayContext, tracks: TrackDTO[], startIndex?: number, opts?: { shuffle?: boolean }): void
  playTrack(track: TrackDTO, context?: PlayContext): void
  playStation(station: StationDTO): Promise<void>
  toggle(): void
  pause(): void
  next(): void
  prev(): void
  seek(seconds: number): void
  setVolume(volume: number): void
  toggleMute(): void
  toggleShuffle(): void
  cycleRepeat(): void
  addToQueue(tracks: TrackDTO[]): number
  removeFromQueue(index: number): void
  clearQueue(): void
  playFromQueue(index: number): void
  playFromOrder(orderPos: number): void
  setEq(eq: EqPresetId): void
  setCustomBand(bandIndex: number, gainDb: number): void
  setAdsEnabled(enabled: boolean): void
  onAudioTimeUpdate(positionSec: number, durationSec: number): void
  onAudioEnded(): void
  applyExternalSync(payload: {
    track: TrackDTO | null
    positionSec: number
    isPlaying: boolean
    queue?: TrackDTO[]
    context?: PlayContext | null
  }): void
  tickRadio(): void
  reset(): void
}

export type PlayerState = PlayerData & PlayerActions

const IDLE: Omit<PlayerData, 'volume' | 'muted' | 'shuffle' | 'repeat' | 'eq' | 'customGains' | 'adsEnabled'> = {
  mode: 'idle',
  current: null,
  station: null,
  nowPlaying: null,
  ad: null,
  context: null,
  tracks: [],
  order: [],
  cursor: -1,
  queue: [],
  isPlaying: false,
  position: 0,
  duration: 0,
  syncToken: 0,
  sinceAd: 0,
}

const RECENT_KINDS: ContextRef['kind'][] = ['release', 'playlist', 'artist', 'liked']

function identity(n: number) {
  return Array.from({ length: n }, (_, i) => i)
}

function shuffledOrder(n: number, first: number) {
  const rest = shuffled(rng(Date.now()), identity(n).filter((i) => i !== first))
  return [first, ...rest]
}

function record(track: TrackDTO | null, context?: PlayContext | null) {
  const ctx = context && RECENT_KINDS.includes(context.kind as ContextRef['kind']) ? ({ kind: context.kind, id: context.id } as ContextRef) : undefined
  api.recordPlay({ trackId: track?.id, context: ctx }).catch(() => {})
}

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => {
      const advance = (auto: boolean) => {
        const s = get()
        if (auto && s.repeat === 'one' && s.current) {
          set({ position: 0, isPlaying: true, syncToken: s.syncToken + 1 })
          return
        }
        if (s.queue.length > 0) {
          const [nextTrack, ...rest] = s.queue
          set({
            current: nextTrack,
            queue: rest,
            position: 0,
            duration: nextTrack.durationSec,
            isPlaying: true,
            mode: 'track',
            syncToken: s.syncToken + 1,
            sinceAd: s.sinceAd + 1,
          })
          record(nextTrack)
          return
        }
        let cursor = s.cursor + 1
        let order = s.order
        if (cursor >= order.length) {
          if (s.repeat === 'all' && order.length > 0) {
            cursor = 0
            if (s.shuffle) order = shuffledOrder(s.tracks.length, Math.floor(Math.random() * s.tracks.length))
          } else {
            const first = s.tracks[order[0]] ?? s.current
            set({
              isPlaying: false,
              position: 0,
              cursor: 0,
              current: first,
              duration: first?.durationSec ?? 0,
              syncToken: s.syncToken + 1,
            })
            return
          }
        }
        const track = s.tracks[order[cursor]]
        if (!track) {
          set({ isPlaying: false, position: 0, syncToken: s.syncToken + 1 })
          return
        }
        set({
          current: track,
          order,
          cursor,
          position: 0,
          duration: track.durationSec,
          isPlaying: true,
          mode: 'track',
          syncToken: s.syncToken + 1,
          sinceAd: s.sinceAd + 1,
        })
        record(track)
      }

      let adLoading = false
      const startAdOrAdvance = async (auto: boolean) => {
        if (adLoading) return
        adLoading = true
        try {
          const ad = await api.getNextAd().catch(() => null)
          if (!ad) {
            advance(auto)
            return
          }
          const s = get()
          set({
            mode: 'ad',
            ad,
            position: 0,
            duration: ad.durationSec,
            isPlaying: true,
            sinceAd: 0,
            syncToken: s.syncToken + 1,
          })
        } finally {
          adLoading = false
        }
      }

      const finish = (auto: boolean) => {
        const s = get()
        if (s.mode === 'ad') {
          set({ mode: 'track', ad: null })
          advance(false)
          return
        }
        if (s.adsEnabled && s.mode === 'track' && s.context?.kind !== 'jam' && s.sinceAd >= ADS_EVERY && !(auto && s.repeat === 'one')) {
          void startAdOrAdvance(auto)
          return
        }
        advance(auto)
      }

      let radioLoading = false
      const refreshRadio = async () => {
        const s = get()
        if (s.mode !== 'radio' || !s.station || radioLoading) return
        radioLoading = true
        try {
          const np = await api.getNowPlaying(s.station.id)
          const now = get()
          if (now.mode !== 'radio' || now.station?.id !== np.stationId) return
          const changed = now.nowPlaying?.track?.id !== np.track?.id || now.nowPlaying?.streamUrl !== np.streamUrl
          set({
            nowPlaying: np,
            current: np.track,
            duration: np.track?.durationSec ?? 0,
            position: np.track ? Math.max(0, (Date.now() - np.startedAt) / 1000) : 0,
            ...(changed ? { syncToken: now.syncToken + 1 } : {}),
          })
        } finally {
          radioLoading = false
        }
      }

      return {
        ...IDLE,
        volume: 0.75,
        muted: false,
        shuffle: false,
        repeat: 'off',
        eq: 'flat',
        customGains: [0, 0, 0, 0, 0],
        adsEnabled: false,

        playContext(context, tracks, startIndex = 0, opts) {
          engine.unlock()
          const playable = tracks.filter((t) => t.playable && t.audioUrl)
          if (playable.length === 0) return
          const wanted = tracks[startIndex]
          let start = Math.max(0, playable.findIndex((t) => t.id === wanted?.id))
          const shuffle = opts?.shuffle ?? get().shuffle
          if (opts?.shuffle) start = Math.floor(Math.random() * playable.length)
          const order = shuffle ? shuffledOrder(playable.length, start) : identity(playable.length)
          const cursor = shuffle ? 0 : start
          const track = playable[start]
          set({
            mode: 'track',
            station: null,
            nowPlaying: null,
            ad: null,
            context,
            tracks: playable,
            order,
            cursor,
            shuffle,
            current: track,
            position: 0,
            duration: track.durationSec,
            isPlaying: true,
            syncToken: get().syncToken + 1,
          })
          record(track, context)
        },

        playTrack(track, context) {
          get().playContext(context ?? { kind: 'track', id: track.id, name: track.title, href: `/sarki/${track.id}` }, [track], 0)
        },

        async playStation(station) {
          engine.unlock()
          set({
            mode: 'radio',
            station,
            ad: null,
            context: null,
            current: null,
            isPlaying: true,
            nowPlaying: null,
            syncToken: get().syncToken + 1,
          })
          api.recordPlay({ context: { kind: 'station', id: station.id } }).catch(() => {})
          await refreshRadio()
        },

        toggle() {
          engine.unlock()
          const s = get()
          if (s.mode === 'idle' && !s.current) return
          if (s.mode === 'idle' && s.current) {
            set({ mode: 'track', isPlaying: true, syncToken: s.syncToken + 1 })
            return
          }
          if (s.mode === 'radio' && !s.isPlaying) {
            void refreshRadio().then(() => set({ isPlaying: true, syncToken: get().syncToken + 1 }))
            return
          }
          set({ isPlaying: !s.isPlaying, syncToken: s.syncToken + 1 })
        },

        pause() {
          const s = get()
          if (s.isPlaying) set({ isPlaying: false, syncToken: s.syncToken + 1 })
        },

        next() {
          engine.unlock()
          const s = get()
          if (s.mode === 'ad' || s.mode === 'radio' || !s.current) return
          finish(false)
        },

        prev() {
          engine.unlock()
          const s = get()
          if (s.mode === 'ad' || s.mode === 'radio' || !s.current) return
          if (s.position > 3 || s.cursor <= 0) {
            engine.seek(0)
            set({ position: 0, syncToken: s.syncToken + 1 })
            return
          }
          const cursor = s.cursor - 1
          const track = s.tracks[s.order[cursor]]
          if (!track) return
          set({ cursor, current: track, position: 0, duration: track.durationSec, isPlaying: true, syncToken: s.syncToken + 1 })
          record(track)
        },

        seek(seconds) {
          const s = get()
          if (s.mode !== 'track' || !s.current) return
          const clamped = Math.max(0, Math.min(seconds, Math.max(0, s.duration - 0.25)))
          engine.seek(clamped)
          set({ position: clamped })
        },

        setVolume(volume) {
          set({ volume: Math.max(0, Math.min(1, volume)), muted: false })
        },

        toggleMute() {
          set({ muted: !get().muted })
        },

        toggleShuffle() {
          const s = get()
          const shuffle = !s.shuffle
          if (s.tracks.length === 0) {
            set({ shuffle })
            return
          }
          const currentIndex = s.order[s.cursor] ?? 0
          if (shuffle) set({ shuffle, order: shuffledOrder(s.tracks.length, currentIndex), cursor: 0 })
          else set({ shuffle, order: identity(s.tracks.length), cursor: currentIndex })
        },

        cycleRepeat() {
          const next: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' }
          set({ repeat: next[get().repeat] })
        },

        addToQueue(tracks) {
          const playable = tracks.filter((t) => t.playable && t.audioUrl)
          set({ queue: [...get().queue, ...playable] })
          return playable.length
        },

        removeFromQueue(index) {
          set({ queue: get().queue.filter((_, i) => i !== index) })
        },

        clearQueue() {
          set({ queue: [] })
        },

        playFromQueue(index) {
          engine.unlock()
          const s = get()
          const track = s.queue[index]
          if (!track) return
          set({
            current: track,
            queue: s.queue.slice(index + 1),
            mode: 'track',
            position: 0,
            duration: track.durationSec,
            isPlaying: true,
            syncToken: s.syncToken + 1,
          })
          record(track)
        },

        playFromOrder(orderPos) {
          engine.unlock()
          const s = get()
          const track = s.tracks[s.order[orderPos]]
          if (!track) return
          set({
            cursor: orderPos,
            current: track,
            mode: 'track',
            position: 0,
            duration: track.durationSec,
            isPlaying: true,
            syncToken: s.syncToken + 1,
          })
          record(track)
        },

        setEq(eq) {
          if (eq !== 'custom') {
            set({ eq, customGains: [...EQ_PRESETS[eq].gains] as EqGains })
          } else {
            set({ eq })
          }
        },

        setCustomBand(bandIndex, gainDb) {
          const s = get()
          const base: EqGains = s.eq === 'custom' ? [...s.customGains] : [...(EQ_PRESETS[s.eq]?.gains ?? [0, 0, 0, 0, 0])]
          base[bandIndex] = Math.max(-12, Math.min(12, gainDb))
          set({ eq: 'custom', customGains: base })
        },

        setAdsEnabled(adsEnabled) {
          if (get().adsEnabled !== adsEnabled) set({ adsEnabled })
        },

        onAudioTimeUpdate(positionSec, durationSec) {
          const s = get()
          if (s.mode === 'track' || s.mode === 'ad') {
            set({
              position: positionSec,
              ...(durationSec > 0 && Math.abs(durationSec - s.duration) > 1 ? { duration: Math.round(durationSec) } : {}),
            })
          }
        },

        onAudioEnded() {
          const s = get()
          if (s.mode === 'radio') {
            void refreshRadio()
            return
          }
          finish(true)
        },

        applyExternalSync({ track, positionSec, isPlaying, queue, context }) {
          const s = get()
          if (!track) {
            engine.pause()
            set({ current: null, isPlaying: false, position: 0, duration: 0, ...(queue ? { queue } : {}), ...(context !== undefined ? { context } : {}) })
            return
          }
          const trackChanged = s.current?.id !== track.id || s.mode !== 'track'
          const playChanged = s.isPlaying !== isPlaying
          const drift = Math.abs(s.position - positionSec)

          if (trackChanged || playChanged) {
            set({
              mode: 'track',
              station: null,
              ad: null,
              current: track,
              tracks: [track],
              order: [0],
              cursor: 0,
              position: positionSec,
              duration: track.durationSec,
              isPlaying,
              ...(queue ? { queue } : {}),
              ...(context !== undefined ? { context } : {}),
              syncToken: s.syncToken + 1,
            })
          } else {
            if (drift > 1.8) {
              engine.seek(positionSec)
              set({ position: positionSec, ...(queue ? { queue } : {}) })
            } else if (queue) {
              set({ queue })
            }
          }
        },

        tickRadio() {
          const s = get()
          if (s.mode !== 'radio' || !s.isPlaying || !s.nowPlaying) return
          if (s.nowPlaying.track && Date.now() >= s.nowPlaying.endsAt) {
            void refreshRadio()
          } else if (s.nowPlaying.track) {
            set({ position: Math.max(0, (Date.now() - s.nowPlaying.startedAt) / 1000) })
          }
        },

        reset() {
          engine.stop()
          set({ ...IDLE, syncToken: get().syncToken + 1 })
        },
      }
    },
    {
      name: `${STORAGE_PREFIX}:player`,
      version: 2,
      partialize: (s) => ({
        volume: s.volume,
        muted: s.muted,
        shuffle: s.shuffle,
        repeat: s.repeat,
        eq: s.eq,
        customGains: s.customGains,
        current: s.mode === 'track' ? s.current : null,
        context: s.mode === 'track' ? s.context : null,
        tracks: s.mode === 'track' ? s.tracks : [],
        order: s.mode === 'track' ? s.order : [],
        cursor: s.mode === 'track' ? s.cursor : -1,
        queue: s.queue,
        position: s.mode === 'track' ? s.position : 0,
        duration: s.mode === 'track' ? s.duration : 0,
      }),
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<PlayerData>), mode: 'idle', isPlaying: false }),
    },
  ),
)
