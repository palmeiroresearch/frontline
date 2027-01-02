import type { Frame } from '../game/practice'
import { get, soundIcon } from './options'
export class Effects {
  private ctx?: AudioContext
  private buf?: AudioBuffer
  private enabled = true
  private last = -1
  private reload = false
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
    source.start(at)
    source.stop(at + time)
  }
  update(f: Frame) {
    if (this.last > f.clock) this.last = -1
    for (const s of f.shots) {
      if (s.time <= this.last) continue
      const v = s.id ? 0.23 : 0.59
      this.noise(3000, 0.073, v)
      this.noise(480, 0.32, v * 1.82)
      if (s.hit && !s.id) this.noise(5700, 0.07, 0.16, 0.08)
    }
    if ((f.gun.reload && !this.reload) || (f.opened && !this.opened)) {
      this.noise(1230, 0.11, 0.4)
      this.noise(3900, 0.084, 0.23, 0.2)
    }
    this.last = f.clock
    this.opened = f.opened
    this.reload = !!f.gun.reload
  }
}
