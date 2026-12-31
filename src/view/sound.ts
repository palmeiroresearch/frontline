import { clamp, dist, random } from '../core/math'
import type { Match } from '../game/match'
import { prefs } from '../ui/lobby'

class Sound {
  private ac?: AudioContext
  private master?: GainNode
  private samples = new Map<string, AudioBuffer>()
  private engineAt = 0
  init() {
    this.engineAt = 0
    try {
      if (!this.ac) {
        const a = (this.ac = new AudioContext())
        this.master = a.createGain()
        const comp = a.createDynamicsCompressor()
        comp.threshold.value = -13
        this.master.connect(comp)
        comp.connect(a.destination)
      }
      void this.ac.resume()
    } catch {
      /* El juego sigue sin dispositivo de audio. */
    }
  }
  private sample(kind: string) {
    const ac = this.ac!,
      cached = this.samples.get(kind)
    if (cached) return cached
    const [duration, low, noise, tone, decay] = (
      {
        shot: [0.38, 124, 0.85, 0.5, 16],
        blast: [1, 69, 1, 0.53, 5],
        step: [0.14, 97, 0.34, 0.2, 31],
        water: [0.23, 220, 0.37, 0.1, 14],
        track: [0.22, 76, 0.23, 0.31, 6],
        reload: [0.29, 280, 0.38, 0.1, 21],
        hit: [0.15, 199, 0.6, 0.26, 27],
        pickup: [0.14, 920, 0.07, 0.3, 21],
        kill: [0.36, 700, 0.15, 0.25, 10],
        scan: [0.32, 1100, 0.02, 0.21, 10],
        flash: [0.6, 1600, 0.38, 0.15, 9],
        smoke: [0.8, 220, 0.6, 0.05, 4],
      } as Record<string, number[]>
    )[kind]
    const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * duration), ac.sampleRate)
    const out = b.getChannelData(0),
      rng = random(41)
    let smooth = 0,
      phase = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / ac.sampleRate
      phase += ((Math.PI * 2 * low) / ac.sampleRate) * (0.67 + 1.26 * Math.exp(-38 * t))
      smooth += (rng(-1, 1) - smooth) * (kind === 'blast' || kind === 'track' ? 0.12 : 0.68)
      const amp = Math.min(1, t * 850) * Math.exp(-decay * t) * Math.min(1, (duration - t) * 50)
      out[i] = amp * (smooth * noise + tone * Math.sin(phase))
    }
    this.samples.set(kind, b)
    return b
  }
  play(m: Match) {
    if (!this.ac || !this.master) return
    this.master.gain.value = prefs.sound ? prefs.volume / 100 : 0
    if (!prefs.sound) return
    const a = this.ac,
      p = m.player
    for (const e of m.events) {
      if (e.kind === 'spark') continue
      const engine = e.kind === 'track'
      const d = dist(e, p),
        range = e.kind === 'step' ? 245 : engine ? 520 : e.kind === 'blast' ? 1280 : 900
      if (d >= range || (engine && this.engineAt > m.time)) continue
      if (engine) this.engineAt = m.time + 0.095
      const src = a.createBufferSource(),
        vol = a.createGain(),
        pan = a.createStereoPanner()
      src.buffer = this.sample(e.kind === 'step' && e.value ? 'water' : e.kind)
      src.playbackRate.value =
        e.kind === 'shot' ? [1.23, 0.88, 1.41, 0.61, 0.72][e.value] : 0.95 + Math.random() * 0.1
      vol.gain.value =
        ((1 - d / range) ** 2 *
          (engine ? prefs.engine : e.kind === 'step' ? prefs.steps : prefs.combat)) /
        100
      pan.pan.value = clamp((e.x - p.x) / 330, -1, 1)
      src.connect(vol)
      vol.connect(pan)
      pan.connect(this.master)
      src.start()
    }
  }
}
export const audio = new Sound()
