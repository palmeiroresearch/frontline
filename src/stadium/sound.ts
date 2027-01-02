import { reloadPhase } from './motion'
import type { Frame } from '../game/practice'
import { get, soundIcon } from './options'
export class Effects {
  private ctx?: AudioContext
  private buf?: AudioBuffer
  private enabled = true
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
    source.connect(filter).connect(gain).connect(ctx.destination)
    const at = ctx.currentTime + delay
    gain.gain.setValueAtTime(volume, at)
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
    gain.gain.linearRampToValueAtTime(level, t + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    wave.connect(gain).connect(ctx.destination)
    wave.start(t)
    wave.stop(t + duration)
  }
  update(f: Frame) {
    if (this.last > f.clock) {
      this.last = -1
      this.gun = -1
      this.reload = 0
    }
    for (const s of f.shots) {
      if (s.time <= this.last) continue
      const rifle = !!s.gun
      const v = s.id ? 0.19 : 0.52
      this.noise(rifle ? 4750 : 6250, 0.053, v * 0.84)
      this.noise(rifle ? 800 : 1190, rifle ? 0.24 : 0.16, v * 1.12, 0.008)
      this.thump(rifle ? 176 : 262, rifle ? 49 : 81, 0.55 * v, rifle ? 0.155 : 0.106)
      this.noise(1550, 0.22, 0.21 * v, 0.084)
      if (s.id) continue
      this.noise(5200, 0.052, 0.093, 0.051)
      if (s.hit) {
        this.noise(7100, 0.041, 0.17, 0.049)
        this.thump(s.kill ? 1440 : 1160, s.kill ? 890 : 720, 0.068, s.kill ? 0.131 : 0.058, 0.043)
      }
    }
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
