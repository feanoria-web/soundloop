/**
 * Görünmez denetleyici:
 * - Zustand oynatıcı deposunu gerçek HTML5/WebAudio ses motoruna bağlar
 * - Jam Oturumu (WebSocket) senkronizasyonunu ve Cihazlar Arası (Looped) kaldığın yerden devam kaydını yönetir
 * - Boşluk tuşu ve işletim sistemi medya tuşlarını dinler
 */
import { useEffect } from 'react'
import { api } from '../api'
import { useSession } from '../auth/useSession'
import { toast } from '../ui/uiStore'
import { engine } from './engine'
import { isSuppressingJamOutbound, useJam } from './jamStore'
import { usePlayer } from './store'

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || el.isContentEditable
}

export function PlayerController() {
  const session = useSession()

  // Ses motoru geri çağrıları
  useEffect(() => {
    engine.onTimeUpdate = (pos, dur) => usePlayer.getState().onAudioTimeUpdate(pos, dur)
    engine.onEnded = () => {
      const jam = useJam.getState().room
      const myId = session?.characterId
      if (jam && jam.hostCharacterId === myId && jam.queue.length > 0) {
        useJam.getState().nextInJam()
        return
      }
      usePlayer.getState().onAudioEnded()
    }
    engine.onError = (msg) => toast(msg, { tone: 'error' })

    const s0 = usePlayer.getState()
    engine.setVolume(s0.volume, s0.muted)
    engine.setEq(s0.eq, s0.customGains)

    return () => {
      engine.onTimeUpdate = null
      engine.onEnded = null
      engine.onError = null
    }
  }, [session?.characterId])

  // WebSocket bağlantısı + sunucudan son dinleme durumunu (Looped) geri yükleme
  useEffect(() => {
    if (!session?.characterId) {
      useJam.getState().disconnect()
      return
    }
    useJam.getState().connect()

    // Yerel oynatıcı boşsa sunucuda kayıtlı son şarkı ve saniyeyi yükle
    if (!usePlayer.getState().current) {
      api
        .getPlaybackState()
        .then((remote) => {
          if (remote?.track && !usePlayer.getState().current) {
            usePlayer.getState().applyExternalSync({
              track: remote.track,
              positionSec: remote.positionSec,
              isPlaying: false,
              queue: remote.queue,
            })
          }
        })
        .catch(() => {})
    }

    return () => {
      useJam.getState().disconnect()
    }
  }, [session?.characterId])

  // Depo -> Ses Motoru ve Jam Yayını
  useEffect(() => {
    return usePlayer.subscribe((s, prev) => {
      if (s.volume !== prev.volume || s.muted !== prev.muted) {
        engine.setVolume(s.volume, s.muted)
      }
      if (s.eq !== prev.eq || s.customGains !== prev.customGains) {
        engine.setEq(s.eq, s.customGains)
      }

      if (s.mode !== prev.mode || s.station?.id !== prev.station?.id) {
        useJam.getState().notifyStation(s.mode === 'radio' ? (s.station?.id ?? null) : null)
      }

      if (s.syncToken !== prev.syncToken || s.isPlaying !== prev.isPlaying) {
        if (!s.isPlaying || s.mode === 'idle') {
          engine.pause()
        } else if (s.mode === 'ad' && s.ad) {
          if (s.ad.audioUrl) engine.playUrl(s.ad.audioUrl, s.position)
          else engine.playSilentSpot(s.ad.durationSec, s.position)
        } else if (s.mode === 'radio') {
          if (s.nowPlaying?.streamUrl) {
            engine.playStream(s.nowPlaying.streamUrl)
          } else if (s.current?.audioUrl) {
            engine.playUrl(s.current.audioUrl, s.position)
          }
        } else if (s.mode === 'track' && s.current?.audioUrl) {
          engine.playUrl(s.current.audioUrl, s.position)
        }

        // Aktif Jam odası varsa diğer dinleyicilere yayınla
        if (useJam.getState().room && !isSuppressingJamOutbound() && s.mode === 'track') {
          useJam.getState().broadcastPlayback({
            trackId: s.current?.id ?? null,
            positionSec: s.position,
            isPlaying: s.isPlaying,
            queueIds: s.queue.map((t) => t.id),
          })
        }
      }
    })
  }, [])

  // Radyo zamanlayıcısı + periyodik cihazlar arası (Looped) durum kaydı
  useEffect(() => {
    const radioTimer = window.setInterval(() => {
      usePlayer.getState().tickRadio()
    }, 1000)

    const syncTimer = window.setInterval(() => {
      const s = usePlayer.getState()
      if (!session?.characterId || !s.current || s.mode !== 'track' || !s.isPlaying) return
      api
        .savePlaybackState({
          trackId: s.current.id,
          positionSec: s.position,
          isPlaying: s.isPlaying,
          context: s.context,
          queueIds: s.queue.map((t) => t.id),
          shuffle: s.shuffle,
          repeat: s.repeat,
          eq: s.eq,
          volume: s.volume,
          deviceName: 'Web Oynatıcı',
        })
        .catch(() => {})
    }, 8000)

    return () => {
      window.clearInterval(radioTimer)
      window.clearInterval(syncTimer)
    }
  }, [session?.characterId])

  // Boşluk tuşu: çal/duraklat
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isTyping(e.target)) return
      e.preventDefault()
      usePlayer.getState().toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // İşletim sistemi MediaSession kontrolleri
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const ms = navigator.mediaSession
    const handlers: Array<[MediaSessionAction, () => void]> = [
      ['play', () => usePlayer.getState().toggle()],
      ['pause', () => usePlayer.getState().pause()],
      ['nexttrack', () => usePlayer.getState().next()],
      ['previoustrack', () => usePlayer.getState().prev()],
    ]
    for (const [action, fn] of handlers) {
      try {
        ms.setActionHandler(action, fn)
      } catch {
        // ignore
      }
    }
    return usePlayer.subscribe((s, prev) => {
      if (s.current?.id === prev.current?.id && s.mode === prev.mode && s.isPlaying === prev.isPlaying) return
      try {
        if (s.mode === 'ad' && s.ad) ms.metadata = new MediaMetadata({ title: 'Reklam', artist: s.ad.sponsor })
        else if (s.current)
          ms.metadata = new MediaMetadata({
            title: s.current.title,
            artist: s.current.artists.map((a) => a.name).join(', '),
            album: s.mode === 'radio' ? (s.station?.name ?? '') : s.current.release.title,
          })
        ms.playbackState = s.isPlaying ? 'playing' : 'paused'
      } catch {
        // ignore
      }
    })
  }, [])

  return null
}
