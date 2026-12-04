/**
 * Web Audio ile çalışan küçük sentezleyici. Gerçek sistemde bunun yerine
 * R2'den gelen ses dosyası bir <audio> öğesiyle (ya da HLS ile) çalınacak;
 * oynatıcı deposu yalnızca start/stop/seek/volume çağırdığı için değişim küçük olur.
 */
import { EQ_PRESETS, type EqPresetId, type SynthParams } from './synth'

interface Session {
  params: SynthParams
  out: GainNode
  step: number
  nextTime: number
  timer: number
}

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

class SynthEngine {
  private ctx: AudioContext | null = null
  private input!: GainNode
  private master!: GainNode
  private eqLow!: BiquadFilterNode
  private eqMid!: BiquadFilterNode
  private eqHigh!: BiquadFilterNode
  private noise: AudioBuffer | null = null
  private session: Session | null = null
  private volume = 0.7
  private muted = false
  private eq: EqPresetId = 'flat'

  /** Tarayıcı ses politikası: ilk kullanıcı tıklamasında çağrılmalı. */
  unlock(): void {
    const ctx = this.ensure()
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {})
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    try {
      const ctx = new AC()
      this.ctx = ctx
      this.input = ctx.createGain()
      this.eqLow = ctx.createBiquadFilter()
      this.eqLow.type = 'lowshelf'
      this.eqLow.frequency.value = 140
      this.eqMid = ctx.createBiquadFilter()
      this.eqMid.type = 'peaking'
      this.eqMid.frequency.value = 1200
      this.eqMid.Q.value = 0.9
      this.eqHigh = ctx.createBiquadFilter()
      this.eqHigh.type = 'highshelf'
      this.eqHigh.frequency.value = 5500
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.ratio.value = 4
      this.master = ctx.createGain()
      this.input.connect(this.eqLow).connect(this.eqMid).connect(this.eqHigh).connect(comp).connect(this.master).connect(ctx.destination)
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.noise = buf
      this.applyVolume()
      this.applyEq()
      return ctx
    } catch {
      return null
    }
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = volume
    this.muted = muted
    this.applyVolume()
  }

  setEq(preset: EqPresetId): void {
    this.eq = preset
    this.applyEq()
  }

  private applyVolume() {
    if (!this.ctx) return
    const v = this.muted ? 0 : this.volume * this.volume * 0.9
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03)
  }

  private applyEq() {
    if (!this.ctx) return
    const p = EQ_PRESETS[this.eq]
    const t = this.ctx.currentTime
    this.eqLow.gain.setTargetAtTime(p.low, t, 0.05)
    this.eqMid.gain.setTargetAtTime(p.mid, t, 0.05)
    this.eqHigh.gain.setTargetAtTime(p.high, t, 0.05)
  }

  /** Verilen tarifi `position` saniyesinden itibaren çalar. */
  start(params: SynthParams, position: number): void {
    const ctx = this.ensure()
    this.stop()
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, ctx.currentTime)
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.08)
    out.connect(this.input)
    const stepDur = 60 / params.bpm / 4
    const step = Math.ceil(position / stepDur)
    const session: Session = {
      params,
      out,
      step,
      nextTime: ctx.currentTime + (step * stepDur - position) + 0.03,
      timer: 0,
    }
    session.timer = window.setInterval(() => this.schedule(session), 25)
    this.session = session
    this.schedule(session)
  }

  stop(): void {
    const s = this.session
    if (!s || !this.ctx) return
    window.clearInterval(s.timer)
    const t = this.ctx.currentTime
    s.out.gain.cancelScheduledValues(t)
    s.out.gain.setValueAtTime(s.out.gain.value, t)
    s.out.gain.linearRampToValueAtTime(0, t + 0.06)
    window.setTimeout(() => s.out.disconnect(), 400)
    this.session = null
  }

  private schedule(s: Session) {
    const ctx = this.ctx
    if (!ctx || this.session !== s) return
    const lookahead = document.hidden ? 1.6 : 0.14
    const stepDur = 60 / s.params.bpm / 4
    while (s.nextTime < ctx.currentTime + lookahead) {
      const swing = s.step % 2 === 1 ? s.params.swing * stepDur : 0
      this.playStep(s, s.step, s.nextTime + swing, stepDur)
      s.step++
      s.nextTime += stepDur
    }
  }

  private chord(p: SynthParams, degree: number): number[] {
    const note = (d: number) => {
      const octave = Math.floor(d / p.scale.length)
      return p.root + p.scale[((d % p.scale.length) + p.scale.length) % p.scale.length] + 12 * octave
    }
    return [note(degree), note(degree + 2), note(degree + 4), note(degree + 7)]
  }

  private playStep(s: Session, step: number, time: number, stepDur: number) {
    const p = s.params
    const bar = Math.floor(step / 16)
    const st = step % 16
    const chord = this.chord(p, p.progression[bar % p.progression.length])
    const intro = bar < 2
    const breakdown = bar % 16 >= 14
    const lift = Math.floor(bar / 8) % 2 === 1 ? 12 : 0

    if (p.pad && st === 0) {
      for (const n of chord.slice(0, 3)) this.voice(s, n, time, stepDur * 16, 'triangle', 0.028, 1300, 0.35, 0.5)
    }
    if (!intro && (st === 0 || st === 8 || (p.drums === 'boom' && st === 11))) {
      this.voice(s, chord[0] - 12, time, stepDur * (st === 11 ? 2 : 5), 'sine', 0.2, 500, 0.01, 0.08)
    }
    if (st % p.arpRate === 0) {
      const idx = p.arp[(st / p.arpRate) % p.arp.length]
      if (idx >= 0) this.voice(s, chord[idx] + 12 + lift, time, stepDur * p.arpRate * 0.9, p.lead, p.leadGain, p.cutoff, 0.008, 0.12)
    }
    if (intro || breakdown) return
    switch (p.drums) {
      case 'four':
        if (st % 4 === 0) this.kick(s, time, 0.8)
        if (st === 4 || st === 12) this.snare(s, time, 0.22)
        if (st % 4 === 2) this.hat(s, time, 0.06)
        break
      case 'boom':
        if (st === 0 || st === 7 || st === 10) this.kick(s, time, 0.85)
        if (st === 4 || st === 12) this.snare(s, time, 0.26)
        if (st % 2 === 0) this.hat(s, time, 0.045)
        break
      case 'trap':
        if (st === 0 || st === 10 || (bar % 2 === 1 && st === 3)) this.kick(s, time, 0.95)
        if (st === 8) this.snare(s, time, 0.28)
        this.hat(s, time, 0.04)
        if (st >= 12 && bar % 4 === 3) this.hat(s, time + stepDur / 2, 0.03)
        break
      case 'soft':
        if (st === 0 || st === 8) this.kick(s, time, 0.5)
        if (st === 4 || st === 12) this.snare(s, time, 0.1)
        if (st % 4 === 2) this.hat(s, time, 0.03)
        break
      case 'brush':
        if (st === 0) this.kick(s, time, 0.3)
        if (st === 4 || st === 12) this.brush(s, time, 0.06)
        if (st % 3 === 0) this.hat(s, time, 0.02)
        break
      case 'none':
        break
    }
  }

  private voice(s: Session, midi: number, time: number, dur: number, type: OscillatorType, gain: number, cutoff: number, attack: number, release: number) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = midiToHz(midi)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    filter.Q.value = 0.7
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.exponentialRampToValueAtTime(gain, time + attack)
    env.gain.setTargetAtTime(gain * 0.6, time + attack, dur * 0.4)
    env.gain.setTargetAtTime(0.0001, time + dur, release / 3)
    osc.connect(filter).connect(env).connect(s.out)
    osc.start(time)
    osc.stop(time + dur + release + 0.05)
  }

  private kick(s: Session, time: number, level: number) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    osc.frequency.setValueAtTime(130, time)
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12)
    const env = ctx.createGain()
    env.gain.setValueAtTime(level * 0.6, time)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.28)
    osc.connect(env).connect(s.out)
    osc.start(time)
    osc.stop(time + 0.3)
  }

  private noiseHit(s: Session, time: number, level: number, type: BiquadFilterType, freq: number, decay: number) {
    const ctx = this.ctx!
    if (!this.noise) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    const env = ctx.createGain()
    env.gain.setValueAtTime(level, time)
    env.gain.exponentialRampToValueAtTime(0.0001, time + decay)
    src.connect(filter).connect(env).connect(s.out)
    src.start(time, Math.random() * 0.5)
    src.stop(time + decay + 0.02)
  }

  private snare(s: Session, time: number, level: number) {
    this.noiseHit(s, time, level, 'bandpass', 1900, 0.16)
  }

  private hat(s: Session, time: number, level: number) {
    this.noiseHit(s, time, level, 'highpass', 7200, 0.045)
  }

  private brush(s: Session, time: number, level: number) {
    this.noiseHit(s, time, level, 'bandpass', 3200, 0.3)
  }
}

export const engine = new SynthEngine()
