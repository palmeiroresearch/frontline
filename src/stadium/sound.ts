import { side, forward } from './camera'
import type { Vec } from '../game/sector'
import { reloadPhase } from './motion'
import type { Frame } from '../game/practice'
import { get, soundIcon } from './options'
export class Effects {
  private ctx?: AudioContext
  private buf?: AudioBuffer
  private enabled = true
  private pan = 0
  private attenuation = 1
  private locate(p: Vec, source: Vec) {
    const x = source.x - p.x,
      z = source.z - p.z
    const r = Math.hypot(x, z)
    this.pan = (x * forward - z * side) / Math.max(4, r)
    this.attenuation = 1 / (1 + r * r * 0.012)
  }
  private output(gain: GainNode) {
    const ctx = this.ctx!
    if (!this.pan || !ctx.createStereoPanner) {
      gain.connect(ctx.destination)
      return
    }
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = Math.min(1, Math.max(-1, this.pan))
    gain.connect(stereo).connect(ctx.destination)
  }
  private last = -1
  private reload = 0
  private gun = -1
  private opened = false
  constructor() {
    try {
      this.enabled = localStorage.getItem('frontline.stadium.sound') !== 'off'
    } catch {}
    soundIcon(this.enabled)
    get('audio').onclick = () => {
      this.enabled = !this.enabled
      try {
        localStorage.setItem('frontline.stadium.sound', this.enabled ? 'on' : 'off')
      } catch {}
      soundIcon(this.enabled)
      if (this.enabled) {
        unlock()
        this.noise(1400, 0.05, 0.11)
      }
    }
    const unlock = () => {
      if (!this.enabled || !window.AudioContext) return
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext())
        this.buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate)
        const channel = this.buf.getChannelData(0)
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume()
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
  }
  private noise(hz: number, time: number, volume: number, delay = 0) {
    const ctx = this.ctx
    if (!this.enabled || !ctx || !this.buf) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = hz
    source.buffer = this.buf
    source.connect(filter).connect(gain)
    this.output(gain)
    const at = ctx.currentTime + delay
    gain.gain.setValueAtTime(volume * this.attenuation, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + time)
    source.start(at, Math.random() * 0.05)
    source.stop(at + time)
  }
  // Transitorio grave y caída de presión distintos para cada arma, sin archivos adicionales.
  private thump(from: number, to: number, level: number, duration: number, delay = 0) {
    const ctx = this.ctx
    if (!this.enabled || !ctx) return
    const wave = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + delay
    wave.frequency.setValueAtTime(from, t)
    wave.frequency.exponentialRampToValueAtTime(to, t + duration * 0.65)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level * this.attenuation, t + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    wave.connect(gain)
    this.output(gain)
    wave.start(t)
    wave.stop(t + duration)
  }
  update(f: Frame) {
    if (this.last > f.clock) {
      this.last = -1
      this.gun = -1
      this.reload = 0
    }
    if (!this.enabled || !this.ctx) {
      this.last = f.clock
      return
    }
    const p = f.player
    let steps = 0
    for (const a of [p, ...f.actors]) {
      if (a.step <= this.last || steps >= 5 || !a.hp) continue
      this.locate(p, a)
      if (this.attenuation < 0.31) continue
      steps++
      const ground = a.ground
      const level = (a.id ? 0.45 : 0.65) * (a.duck ? 0.5 : 1) * (a.pace + 0.32)
      const tone = ground === 'hierba' ? 288 : ground === 'madera' ? 371 : ground === 'metal' ? 686 : 496
      this.noise(tone, 0.117, 0.146 * level)
      this.thump(tone * 0.37, 54, 0.056 * level, 0.099)
      if (ground === 'hierba') {
        this.noise(2520, 0.132, 0.033 * level, 0.029)
        this.noise(1610, 0.081, 0.028 * level, 0.075)
      } else if (ground === 'metal') {
        this.thump(842, 719, 0.019 * level, 0.13, 0.012)
        this.noise(3160, 0.067, 0.069 * level, 0.01)
      } else this.noise(ground === 'madera' ? 1220 : 2300, 0.069, 0.036 * level, 0.046)
    }
    for (const o of f.bursts)
      if (o.time > this.last) {
        this.locate(p, o)
        this.noise(3428, 0.146, 0.54)
        this.noise(540, 0.343, 0.91, 0.009)
        this.thump(147, 34, 0.53, 0.53)
        if (o.kind === 1) this.thump(3200, 2700, 0.042, 0.86)
      }
    for (const o of f.mist)
      if (f.clock - o.age > this.last + 0.001) {
        this.locate(p, o)
        this.noise(3410, 0.33, 0.12)
        this.noise(1800, 0.31, 0.094, 0.18)
      }
    const heard = new Set<number>()
    let voices = 0
    for (const s of f.shots) {
      if (s.time <= this.last) continue
      if (heard.has(s.time * 10000 + s.id) || (s.id && voices >= 7)) continue
      heard.add(s.time * 10000 + s.id)
      voices++
      this.locate(p, s.from)
      const rifle = !!s.gun
      const v = s.id ? 0.19 : 0.52
      this.noise(rifle ? 4750 : 6250, 0.053, v * 0.84)
      this.noise(rifle ? 800 : 1190, rifle ? 0.24 : 0.16, v * 1.12, 0.008)
      this.thump(rifle ? 176 : 262, rifle ? 49 : 81, 0.55 * v, rifle ? 0.155 : 0.106)
      this.noise(1550, 0.22, 0.21 * v, 0.084)
      if (s.impact && !s.hit && s.surface === 'metal') {
        this.locate(p, s.to)
        this.thump(1621, 982, 0.053, 0.135, 0.046)
      }
      if (s.id) continue
      this.locate(p, p)
      this.noise(5200, 0.052, 0.093, 0.051)
      if (s.hit) {
        this.noise(7100, 0.041, 0.17, 0.049)
        this.thump(s.kill ? 1440 : 1160, s.kill ? 890 : 720, 0.068, s.kill ? 0.131 : 0.058, 0.043)
      }
    }
    this.locate(p, p)
    const r = reloadPhase(f.gun.reload, f.gun.id)
    if ((this.gun !== -1 && this.gun !== f.gun.id) || (f.opened && !this.opened)) {
      this.noise(870, 0.113, 0.37)
      this.noise(2860, 0.073, 0.21, 0.102)
    }
    if (this.reload < 0.14 && r >= 0.14) this.noise(2450, 0.091, 0.27)
    if (this.reload < 0.7 && r >= 0.7) {
      this.noise(1250, 0.093, 0.46)
      this.thump(387, 109, 0.12, 0.083)
    }
    if (this.reload < 0.9 && r >= 0.9) {
      this.noise(3110, 0.09, 0.29)
      this.noise(4090, 0.053, 0.21, 0.05)
    }
    this.last = f.clock
    this.gun = f.gun.id
    this.opened = f.opened
    this.reload = r
  }
}
