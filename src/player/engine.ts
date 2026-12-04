/**
 * Gerçek HTML5 <audio> + Web Audio API 5 Bant Ekolayzır ve Canlı Akış Motoru.
 * - Yerel / R2 ses dosyalarını Web Audio 5 bant BiquadFilter zincirinden geçirir (16 EQ ön ayarı + özel bantlar).
 * - Harici Icecast/AzuraCast canlı radyo akışlarını (CORS başlığı olmasa bile) kesintisiz çalar.
 */
import { EQ_BANDS, EQ_PRESETS, type EqGains, type EqPresetId } from './eq'

type TimeCallback = (positionSec: number, durationSec: number) => void
type VoidCallback = () => void

class AudioEngine {
  private trackAudio: HTMLAudioElement
  private streamAudio: HTMLAudioElement
  private ctx: AudioContext | null = null
  private filters: BiquadFilterNode[] = []
  private masterGain: GainNode | null = null
  private graphConnected = false

  private activeKind: 'none' | 'track' | 'stream' | 'silent' = 'none'
  private currentUrl = ''
  private silentTimer: number | null = null
  private silentStart = 0
  private silentOffset = 0
  private silentDuration = 0

  private volume = 0.75
  private muted = false
  private eqPreset: EqPresetId = 'flat'
  private customGains: EqGains = [0, 0, 0, 0, 0]

  onTimeUpdate: TimeCallback | null = null
  onEnded: VoidCallback | null = null
  onError: ((msg: string) => void) | null = null

  constructor() {
    this.trackAudio = new Audio()
    this.trackAudio.preload = 'auto'
    this.trackAudio.crossOrigin = 'anonymous'

    this.streamAudio = new Audio()
    this.streamAudio.preload = 'none'

    this.trackAudio.addEventListener('timeupdate', () => {
      if (this.activeKind !== 'track') return
      const dur = Number.isFinite(this.trackAudio.duration) ? this.trackAudio.duration : 0
      this.onTimeUpdate?.(this.trackAudio.currentTime, dur)
    })

    this.trackAudio.addEventListener('loadedmetadata', () => {
      if (this.activeKind !== 'track') return
      const dur = Number.isFinite(this.trackAudio.duration) ? this.trackAudio.duration : 0
      this.onTimeUpdate?.(this.trackAudio.currentTime, dur)
    })

    this.trackAudio.addEventListener('ended', () => {
      if (this.activeKind !== 'track') return
      this.onEnded?.()
    })

    this.trackAudio.addEventListener('error', () => {
      if (this.activeKind !== 'track') return
      this.onError?.('Ses dosyası çalınamadı.')
    })

    this.streamAudio.addEventListener('error', () => {
      if (this.activeKind !== 'stream') return
      this.onError?.('Canlı radyo akışına bağlanılamadı.')
    })
  }

  unlock(): void {
    const ctx = this.ensureWebAudio()
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
  }

  private ensureWebAudio(): AudioContext | null {
    if (this.ctx) return this.ctx
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    try {
      const ctx = new AC()
      this.ctx = ctx

      this.filters = EQ_BANDS.map((band) => {
        const f = ctx.createBiquadFilter()
        f.type = band.type
        f.frequency.value = band.freq
        f.Q.value = 0.95
        return f
      })

      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -12
      comp.ratio.value = 3

      this.masterGain = ctx.createGain()

      if (!this.graphConnected) {
        const source = ctx.createMediaElementSource(this.trackAudio)
        let node: AudioNode = source
        for (const f of this.filters) {
          node.connect(f)
          node = f
        }
        node.connect(comp)
        comp.connect(this.masterGain)
        this.masterGain.connect(ctx.destination)
        this.graphConnected = true
      }

      this.applyVolume()
      this.applyEq()
      return ctx
    } catch {
      return null
    }
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume))
    this.muted = muted
    this.applyVolume()
  }

  setEq(preset: EqPresetId, customGains?: EqGains): void {
    this.eqPreset = preset
    if (customGains) this.customGains = customGains
    this.applyEq()
  }

  getActiveGains(): EqGains {
    if (this.eqPreset === 'custom') return this.customGains
    return EQ_PRESETS[this.eqPreset]?.gains ?? [0, 0, 0, 0, 0]
  }

  private applyVolume() {
    const effective = this.muted ? 0 : this.volume
    this.streamAudio.volume = effective
    if (this.ctx && this.masterGain) {
      this.trackAudio.volume = 1
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.02)
    } else {
      this.trackAudio.volume = effective
    }
  }

  private applyEq() {
    if (!this.ctx || this.filters.length === 0) return
    const gains = this.getActiveGains()
    const t = this.ctx.currentTime
    this.filters.forEach((f, idx) => {
      f.gain.setTargetAtTime(gains[idx] ?? 0, t, 0.04)
    })
  }

  playUrl(url: string, startPositionSec = 0): void {
    this.unlock()
    this.clearSilentTimer()
    this.streamAudio.pause()
    this.streamAudio.removeAttribute('src')

    this.activeKind = 'track'
    const isSameUrl = this.currentUrl === url

    if (!isSameUrl) {
      this.currentUrl = url
      this.trackAudio.src = url
      this.trackAudio.load()
    }

    const applySeekAndPlay = () => {
      try {
        if (Math.abs(this.trackAudio.currentTime - startPositionSec) > 0.6 && startPositionSec >= 0) {
          this.trackAudio.currentTime = startPositionSec
        }
      } catch {
        // metadata henüz hazır değilse loadedmetadata'da ayarlanır
      }
      this.trackAudio.play().catch(() => {})
    }

    if (this.trackAudio.readyState >= 1) {
      applySeekAndPlay()
    } else {
      const onLoaded = () => {
        this.trackAudio.removeEventListener('loadedmetadata', onLoaded)
        if (this.activeKind === 'track' && this.currentUrl === url) {
          applySeekAndPlay()
        }
      }
      this.trackAudio.addEventListener('loadedmetadata', onLoaded)
      this.trackAudio.play().catch(() => {})
    }
  }

  playStream(streamUrl: string): void {
    this.clearSilentTimer()
    this.trackAudio.pause()
    this.activeKind = 'stream'
    if (this.streamAudio.src !== streamUrl) {
      this.streamAudio.src = streamUrl
    }
    this.applyVolume()
    this.streamAudio.play().catch(() => {})
  }

  /** Ses dosyası olmayan sponsor spotları için sessiz zamanlayıcı. */
  playSilentSpot(durationSec: number, startPos = 0): void {
    this.stop()
    this.activeKind = 'silent'
    this.silentDuration = Math.max(1, durationSec)
    this.silentOffset = startPos
    this.silentStart = performance.now()
    this.silentTimer = window.setInterval(() => {
      const elapsed = this.silentOffset + (performance.now() - this.silentStart) / 1000
      if (elapsed >= this.silentDuration) {
        this.onTimeUpdate?.(this.silentDuration, this.silentDuration)
        this.clearSilentTimer()
        this.onEnded?.()
      } else {
        this.onTimeUpdate?.(elapsed, this.silentDuration)
      }
    }, 200)
  }

  seek(seconds: number): void {
    if (this.activeKind === 'track') {
      try {
        this.trackAudio.currentTime = Math.max(0, seconds)
      } catch {
        // ignore
      }
    }
  }

  pause(): void {
    this.clearSilentTimer()
    this.trackAudio.pause()
    this.streamAudio.pause()
  }

  stop(): void {
    this.clearSilentTimer()
    this.activeKind = 'none'
    this.trackAudio.pause()
    this.streamAudio.pause()
  }

  private clearSilentTimer() {
    if (this.silentTimer !== null) {
      window.clearInterval(this.silentTimer)
      this.silentTimer = null
    }
  }
}

export const engine = new AudioEngine()
