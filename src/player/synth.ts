/**
 * Prototipte gerçek ses dosyası yok. Her şarkı için türüne ve id'sine göre kararlı bir
 * "müzik" tarifi üretiliyor; motor bunu Web Audio ile çalıyor. Aynı şarkı hep aynı çalar,
 * herhangi bir saniyeden başlatılabilir (ileri sarma çalışsın diye).
 */
import { hash, pick, rng } from '../lib/seed'

export type DrumKit = 'none' | 'soft' | 'four' | 'boom' | 'trap' | 'brush'

export interface SynthParams {
  key: string
  bpm: number
  root: number
  scale: number[]
  progression: number[]
  arp: number[]
  arpRate: 1 | 2
  lead: OscillatorType
  pad: boolean
  drums: DrumKit
  cutoff: number
  swing: number
  leadGain: number
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const MINOR = [0, 2, 3, 5, 7, 8, 10]
const DORIAN = [0, 2, 3, 5, 7, 9, 10]
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10]
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11]
/** Hicaz makamına yakın bir dizi (arabesk için). */
const HICAZ = [0, 1, 4, 5, 7, 8, 10]

const PROGRESSIONS: Record<string, number[][]> = {
  major: [
    [0, 4, 5, 3],
    [0, 5, 3, 4],
    [5, 3, 0, 4],
    [0, 3, 4, 3],
  ],
  minor: [
    [0, 5, 2, 6],
    [0, 3, 4, 0],
    [0, 6, 5, 6],
    [0, 2, 5, 4],
  ],
  hicaz: [
    [0, 1, 0, 6],
    [0, 6, 5, 1],
  ],
}

const ARPS: number[][] = [
  [0, 1, 2, 1, 0, 1, 2, 3],
  [0, 2, 1, 2, 0, 2, 1, 3],
  [0, -1, 2, -1, 1, -1, 3, -1],
  [0, 1, 2, 3, 2, 1, 0, -1],
  [3, 2, 1, 0, 1, 2, -1, 1],
  [0, -1, 1, 2, -1, 2, 3, -1],
]

interface GenrePreset {
  bpm: [number, number]
  scales: number[][]
  progressions: keyof typeof PROGRESSIONS | 'auto'
  drums: DrumKit
  lead: OscillatorType
  pad: boolean
  cutoff: number
  swing?: number
  arpRate?: 1 | 2
  leadGain?: number
}

const PRESETS: Record<string, GenrePreset> = {
  pop: { bpm: [98, 118], scales: [MAJOR], progressions: 'major', drums: 'four', lead: 'triangle', pad: true, cutoff: 3200 },
  hiphop: { bpm: [84, 94], scales: [MINOR, DORIAN], progressions: 'minor', drums: 'boom', lead: 'square', pad: false, cutoff: 1300, leadGain: 0.05 },
  trap: { bpm: [136, 148], scales: [MINOR, HARMONIC_MINOR], progressions: 'minor', drums: 'trap', lead: 'triangle', pad: true, cutoff: 1900 },
  rnb: { bpm: [72, 86], scales: [DORIAN, MINOR], progressions: 'minor', drums: 'soft', lead: 'sine', pad: true, cutoff: 2000 },
  rock: { bpm: [116, 134], scales: [MIXOLYDIAN, MINOR], progressions: 'auto', drums: 'four', lead: 'sawtooth', pad: false, cutoff: 1500, leadGain: 0.05 },
  indie: { bpm: [102, 124], scales: [MAJOR, MIXOLYDIAN], progressions: 'auto', drums: 'soft', lead: 'triangle', pad: true, cutoff: 2600 },
  elektronik: { bpm: [120, 126], scales: [MINOR], progressions: 'minor', drums: 'four', lead: 'sawtooth', pad: true, cutoff: 2200, arpRate: 1, leadGain: 0.045 },
  synthwave: { bpm: [92, 108], scales: [MINOR], progressions: 'minor', drums: 'four', lead: 'sawtooth', pad: true, cutoff: 2600, leadGain: 0.05 },
  lofi: { bpm: [70, 84], scales: [DORIAN, MAJOR], progressions: 'auto', drums: 'brush', lead: 'sine', pad: true, cutoff: 1100, swing: 0.18 },
  caz: { bpm: [78, 104], scales: [DORIAN], progressions: 'minor', drums: 'brush', lead: 'sine', pad: true, cutoff: 1800, swing: 0.24 },
  country: { bpm: [96, 116], scales: [MAJOR, MIXOLYDIAN], progressions: 'major', drums: 'soft', lead: 'triangle', pad: false, cutoff: 2400 },
  arabesk: { bpm: [78, 92], scales: [HICAZ], progressions: 'hicaz', drums: 'soft', lead: 'triangle', pad: true, cutoff: 2100 },
}

export function synthForTrack(trackId: string, genreId: string): SynthParams {
  const preset = PRESETS[genreId] ?? PRESETS.pop
  const r = rng(hash(trackId))
  const scale = pick(r, preset.scales)
  const isMajorish = scale === MAJOR || scale === MIXOLYDIAN
  const progKey = preset.progressions === 'auto' ? (isMajorish ? 'major' : 'minor') : preset.progressions
  return {
    key: trackId,
    bpm: Math.round(preset.bpm[0] + r() * (preset.bpm[1] - preset.bpm[0])),
    root: 52 + Math.floor(r() * 8), // E3–B3 arası
    scale,
    progression: pick(r, PROGRESSIONS[progKey]),
    arp: pick(r, ARPS),
    arpRate: preset.arpRate ?? 2,
    lead: preset.lead,
    pad: preset.pad,
    drums: preset.drums,
    cutoff: preset.cutoff,
    swing: preset.swing ?? 0,
    leadGain: preset.leadGain ?? 0.07,
  }
}

/** Reklam cıngılı: parlak, majör, hızlı. */
export function synthForAd(adId: string): SynthParams {
  const r = rng(hash(adId))
  return {
    key: `ad:${adId}`,
    bpm: 128,
    root: 60 + Math.floor(r() * 5),
    scale: MAJOR,
    progression: [0, 3, 4, 0],
    arp: [0, 1, 2, 3, 2, 1, 2, 3],
    arpRate: 1,
    lead: 'square',
    pad: false,
    drums: 'four',
    cutoff: 2800,
    swing: 0,
    leadGain: 0.04,
  }
}

export type EqPresetId = 'flat' | 'bass' | 'vocal' | 'bright' | 'night' | 'car'

export const EQ_PRESETS: Record<EqPresetId, { label: string; low: number; mid: number; high: number }> = {
  flat: { label: 'Düz', low: 0, mid: 0, high: 0 },
  bass: { label: 'Bas güçlendir', low: 7, mid: -1, high: 0 },
  vocal: { label: 'Vokal', low: -2, mid: 4, high: 2 },
  bright: { label: 'Parlak', low: -1, mid: 0, high: 6 },
  night: { label: 'Gece modu', low: 2, mid: -2, high: -6 },
  car: { label: 'Araba', low: 5, mid: 1, high: 3 },
}
