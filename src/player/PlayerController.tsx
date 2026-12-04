/**
 * Görünmez bileşen: oynatıcı deposunu ses motoruna bağlar, zamanı ilerletir,
 * boşluk tuşu ve işletim sistemi medya tuşlarını dinler.
 */
import { useEffect } from 'react'
import { engine } from './engine'
import { usePlayer, type PlayerState } from './store'
import { synthForAd, synthForTrack } from './synth'

function paramsFor(s: PlayerState) {
  if (s.mode === 'ad' && s.ad) return synthForAd(s.ad.id)
  if (s.current) return synthForTrack(s.current.id, s.current.genreId)
  return null
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || el.isContentEditable
}

export function PlayerController() {
  // Depo → ses motoru
  useEffect(() => {
    const s0 = usePlayer.getState()
    engine.setVolume(s0.volume, s0.muted)
    engine.setEq(s0.eq)
    return usePlayer.subscribe((s, prev) => {
      if (s.volume !== prev.volume || s.muted !== prev.muted) engine.setVolume(s.volume, s.muted)
      if (s.eq !== prev.eq) engine.setEq(s.eq)
      if (s.syncToken !== prev.syncToken || s.isPlaying !== prev.isPlaying) {
        const params = paramsFor(s)
        if (s.isPlaying && params && s.mode !== 'idle') engine.start(params, s.position)
        else engine.stop()
      }
    })
  }, [])

  // Zaman
  useEffect(() => {
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      usePlayer.getState().tick((now - last) / 1000)
      last = now
    }, 200)
    return () => window.clearInterval(id)
  }, [])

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

  // İşletim sistemi medya kontrolleri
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
        /* desteklenmiyor */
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
        /* yok say */
      }
    })
  }, [])

  return null
}
