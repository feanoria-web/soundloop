/**
 * Sahte radyo yayın akışı. Herkes aynı anda aynı şarkıyı "duyar": şarkı sırası istasyona
 * göre sabit, konum da duvar saatinden hesaplanır. Gerçekte bu bilgi AzuraCast'in
 * now-playing uç noktasından gelecek.
 */
import { hash, rng, shuffled } from '../../lib/seed'
import type { NowPlaying, Station, StationSlot, TrackDTO } from '../types'

const EPOCH = Date.UTC(2026, 0, 1)

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function currentSlot(schedule: StationSlot[], date = new Date()): StationSlot {
  const minutes = date.getHours() * 60 + date.getMinutes()
  return schedule.find((s) => minutes >= minutesOf(s.start) && minutes < minutesOf(s.end)) ?? schedule[0]
}

export function computeNowPlaying(station: Station, rotation: TrackDTO[], nowMs = Date.now()): NowPlaying {
  const order = shuffled(rng(hash(station.id)), rotation)
  const total = order.reduce((s, t) => s + t.durationSec, 0)
  const offset = hash(`${station.id}:offset`) % total
  let pos = (((nowMs - EPOCH) / 1000 + offset) % total + total) % total
  let i = 0
  while (pos >= order[i].durationSec) {
    pos -= order[i].durationSec
    i = (i + 1) % order.length
  }
  const track = order[i]
  const startedAt = nowMs - pos * 1000
  const slot = currentSlot(station.schedule, new Date(nowMs))
  const isLive = slot.host !== null
  const wave = Math.sin(nowMs / 540000 + (hash(station.id) % 10))
  const listeners = Math.max(3, Math.round(station.baseListeners * (1 + 0.14 * wave) * (isLive ? 1.35 : 1)))
  return {
    stationId: station.id,
    track,
    startedAt,
    endsAt: startedAt + track.durationSec * 1000,
    next: order[(i + 1) % order.length],
    listeners,
    slot,
    isLive,
  }
}
