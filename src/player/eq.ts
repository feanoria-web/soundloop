/**
 * Soundloop 16 EQ Ön Ayarı ve 5 Bant Parametrik Ekolayzır Tanımları.
 * Bantlar: 60Hz (Sub), 230Hz (Bas), 910Hz (Orta), 3.6kHz (Vokal/Parlaklık), 14kHz (Tiz/Hava).
 */

export type EqGains = [number, number, number, number, number]

export const EQ_BANDS = [
  { freq: 60, label: '60 Hz', type: 'lowshelf' as BiquadFilterType },
  { freq: 230, label: '230 Hz', type: 'peaking' as BiquadFilterType },
  { freq: 910, label: '910 Hz', type: 'peaking' as BiquadFilterType },
  { freq: 3600, label: '3.6 kHz', type: 'peaking' as BiquadFilterType },
  { freq: 14000, label: '14 kHz', type: 'highshelf' as BiquadFilterType },
] as const

export type EqPresetId =
  | 'flat'
  | 'bass'
  | 'bass_cut'
  | 'vocal'
  | 'acoustic'
  | 'electronic'
  | 'hiphop'
  | 'trap'
  | 'pop'
  | 'rock'
  | 'rnb'
  | 'jazz'
  | 'lofi'
  | 'classical'
  | 'night'
  | 'car'
  | 'custom'

export const EQ_PRESETS: Record<Exclude<EqPresetId, 'custom'>, { label: string; gains: EqGains }> = {
  flat: { label: 'Düz (Flat)', gains: [0, 0, 0, 0, 0] },
  bass: { label: 'Bas Güçlendir', gains: [7, 5, 0, -1, 0] },
  bass_cut: { label: 'Bas Azalt', gains: [-6, -4, 0, 1, 1] },
  vocal: { label: 'Vokal Öne Çıkar', gains: [-2, -1, 3, 5, 2] },
  acoustic: { label: 'Akustik', gains: [3, 1, 1, 3, 4] },
  electronic: { label: 'Elektronik', gains: [6, 3, -2, 2, 5] },
  hiphop: { label: 'Hip-Hop', gains: [6, 4, -1, 2, 3] },
  trap: { label: 'Trap / 808', gains: [8, 4, -2, 3, 5] },
  pop: { label: 'Pop', gains: [-1, 2, 4, 3, 1] },
  rock: { label: 'Rock', gains: [5, 3, -2, 3, 5] },
  rnb: { label: 'R&B ve Soul', gains: [4, 5, 1, 2, 3] },
  jazz: { label: 'Caz', gains: [3, 2, -1, 2, 4] },
  lofi: { label: 'Lo-Fi Sıcaklık', gains: [3, 4, 2, -3, -6] },
  classical: { label: 'Klasik / Sahne', gains: [4, 2, -1, 2, 4] },
  night: { label: 'Gece Modu', gains: [2, 1, 0, -2, -5] },
  car: { label: 'Araba Sistemi', gains: [6, 3, -1, 3, 4] },
}

export const EQ_PRESET_LIST = Object.entries(EQ_PRESETS) as Array<[Exclude<EqPresetId, 'custom'>, { label: string; gains: EqGains }]>

export function getPresetLabel(preset: EqPresetId): string {
  if (preset === 'custom') return 'Özel Ayar'
  return EQ_PRESETS[preset]?.label ?? 'Düz'
}
