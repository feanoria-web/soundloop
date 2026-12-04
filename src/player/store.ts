/**
 * Oynatıcı durumu: çalan şarkı, bağlam (albüm/liste), sıra, karıştır/tekrar,
 * radyo ve reklam modları. Ses motoru bu durumu `PlayerController` üzerinden izler.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../api'
import type { AdSpot, ContextRef, NowPlaying, StationDTO, TrackDTO } from '../api/types'
import { STORAGE_PREFIX } from '../config'
import { rng, shuffled } from '../lib/seed'
import { engine } from './engine'
import type { EqPresetId } from './synth'

export type RepeatMode = 'off' | 'all' | 'one'

export interface PlayContext {
  kind: 'release' | 'playlist' | 'artist' | 'liked' | 'search' | 'genre' | 'track' | 'chart' | 'profile' | 'label'
  id: string
  name: string
  /** Bağlamın sayfası (sıra ekranında bağlantı için). */
  href?: string
}

/** Kaç şarkıda bir reklam çalınacağı (ücretsiz plan). */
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
  setAdsEnabled(enabled: boolean): void
  tick(dtSeconds: number): void
  reset(): void
}

export type PlayerState = PlayerData & PlayerActions

const IDLE: Omit<PlayerData, 'volume' | 'muted' | 'shuffle' | 'repeat' | 'eq' | 'adsEnabled'> = {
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
      /** Sıradaki şarkıya geçer. `auto`: şarkı kendiliğinden bitti. */
      const advance = (auto: boolean) => {
        const s = get()
        if (auto && s.repeat === 'one' && s.current) {
          set({ position: 0, isPlaying: true, syncToken: s.syncToken + 1 })
          return
        }
        if (s.queue.length > 0) {
          const [nextTrack, ...rest] = s.queue
          set({ current: nextTrack, queue: rest, position: 0, duration: nextTrack.durationSec, isPlaying: true, mode: 'track', syncToken: s.syncToken + 1, sinceAd: s.sinceAd + 1 })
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
            // Bağlamın sonu: başa sar ve dur.
            const first = s.tracks[order[0]] ?? s.current
            set({ isPlaying: false, position: 0, cursor: 0, current: first, duration: first?.durationSec ?? 0, syncToken: s.syncToken + 1 })
            return
          }
        }
        const track = s.tracks[order[cursor]]
        set({ current: track, order, cursor, position: 0, duration: track.durationSec, isPlaying: true, mode: 'track', syncToken: s.syncToken + 1, sinceAd: s.sinceAd + 1 })
        record(track)
      }

      let adLoading = false
      const startAd = async () => {
        if (adLoading) return
        adLoading = true
        try {
          const ad = await api.getNextAd()
          const s = get()
          set({ mode: 'ad', ad, position: 0, duration: ad.durationSec, isPlaying: true, sinceAd: 0, syncToken: s.syncToken + 1 })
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
        if (s.adsEnabled && s.mode === 'track' && s.sinceAd >= ADS_EVERY && !(auto && s.repeat === 'one')) {
          void startAd()
          return
        }
        advance(auto)
      }

      let radioLoading = false
      const refreshRadio = async () => {
        const s = get()
        if (s.mode !== 'radio' || !s.station || radioLoading) return
        radioLoading = true
        const np = await api.getNowPlaying(s.station.id).finally(() => {
          radioLoading = false
        })
        const now = get()
        if (now.mode !== 'radio' || now.station?.id !== np.stationId) return
        const changed = now.nowPlaying?.track.id !== np.track.id
        set({
          nowPlaying: np,
          current: np.track,
          duration: np.track.durationSec,
          position: (Date.now() - np.startedAt) / 1000,
          ...(changed ? { syncToken: now.syncToken + 1 } : {}),
        })
      }

      return {
        ...IDLE,
        volume: 0.7,
        muted: false,
        shuffle: false,
        repeat: 'off',
        eq: 'flat',
        adsEnabled: true,

        playContext(context, tracks, startIndex = 0, opts) {
          engine.unlock()
          const playable = tracks.filter((t) => t.playable)
          if (playable.length === 0) return
          const wanted = tracks[startIndex]
          let start = Math.max(0, playable.findIndex((t) => t.id === wanted?.id))
          const shuffle = opts?.shuffle ?? get().shuffle
          // "Karıştırarak çal" düğmesi rastgele bir şarkıdan başlar.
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
          set({ mode: 'radio', station, ad: null, context: null, current: null, isPlaying: true, nowPlaying: null, syncToken: get().syncToken + 1 })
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
            set({ position: 0, syncToken: s.syncToken + 1 })
            return
          }
          const cursor = s.cursor - 1
          const track = s.tracks[s.order[cursor]]
          set({ cursor, current: track, position: 0, duration: track.durationSec, isPlaying: true, syncToken: s.syncToken + 1 })
          record(track)
        },

        seek(seconds) {
          const s = get()
          if (s.mode !== 'track' || !s.current) return
          set({ position: Math.max(0, Math.min(seconds, s.duration - 0.5)), syncToken: s.syncToken + 1 })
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
          const playable = tracks.filter((t) => t.playable)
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
          set({ current: track, queue: s.queue.slice(index + 1), mode: 'track', position: 0, duration: track.durationSec, isPlaying: true, syncToken: s.syncToken + 1 })
          record(track)
        },

        playFromOrder(orderPos) {
          engine.unlock()
          const s = get()
          const track = s.tracks[s.order[orderPos]]
          if (!track) return
          set({ cursor: orderPos, current: track, mode: 'track', position: 0, duration: track.durationSec, isPlaying: true, syncToken: s.syncToken + 1 })
          record(track)
        },

        setEq(eq) {
          set({ eq })
        },

        setAdsEnabled(adsEnabled) {
          if (get().adsEnabled !== adsEnabled) set({ adsEnabled })
        },

        tick(dt) {
          const s = get()
          if (!s.isPlaying) return
          if (s.mode === 'radio') {
            if (!s.nowPlaying) return
            if (Date.now() >= s.nowPlaying.endsAt) void refreshRadio()
            else set({ position: (Date.now() - s.nowPlaying.startedAt) / 1000 })
            return
          }
          if (s.mode !== 'track' && s.mode !== 'ad') return
          const position = s.position + dt
          if (position >= s.duration) {
            set({ position: s.duration })
            finish(true)
          } else set({ position })
        },

        reset() {
          engine.stop()
          set({ ...IDLE, syncToken: get().syncToken + 1 })
        },
      }
    },
    {
      name: `${STORAGE_PREFIX}:player`,
      version: 1,
      partialize: (s) => ({
        volume: s.volume,
        muted: s.muted,
        shuffle: s.shuffle,
        repeat: s.repeat,
        eq: s.eq,
        current: s.mode === 'track' ? s.current : null,
        context: s.mode === 'track' ? s.context : null,
        tracks: s.mode === 'track' ? s.tracks : [],
        order: s.mode === 'track' ? s.order : [],
        cursor: s.mode === 'track' ? s.cursor : -1,
        queue: s.queue,
        position: s.mode === 'track' ? s.position : 0,
        duration: s.mode === 'track' ? s.duration : 0,
      }),
      // Sayfa yenilenince son şarkı duraklatılmış olarak geri gelir.
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<PlayerData>), mode: 'idle', isPlaying: false }),
    },
  ),
)
