import wind from '../audio/viento.mp3'
import canopy from '../audio/apertura.mp3'
import swarm from '../audio/enjambre.mp3'
import rescue from '../audio/rescate.mp3'
import { clamp, dist, random } from '../core/math'
import type { Match } from '../game/match'
import type { Actor } from '../game/model'
import { groundAt, type Ground } from '../game/island'
import { prefs, refresh, el } from '../ui/lobby'
import theme from '../audio/isla-bruma.mp3'
import foley from '../audio/foley.mp3'
import flyby from '../audio/pasada.mp3'
import impact from '../audio/impacto.mp3'

const recordings =
  import.meta.env.MODE === 'lite'
    ? { foley }
    : { wind, canopy, swarm, rescue, foley, theme, flyby, impact }
// Cada celda del banco ocupa medio segundo, con un margen de silencio a los lados.
const steps: Record<Ground, [number, number]> = {
  grass: [0, 4],
  road: [4, 4],
  wood: [8, 4],
  water: [12, 3],
}
const cues = { hover: 15, select: 16, back: 17, deploy: 18 }
type Cue = keyof typeof cues
type Scene = 'menu' | 'match' | 'result' | 'rescue'

class Sound {
  private ac?: AudioContext
  private master?: GainNode
  private music?: { src: AudioBufferSourceNode; gain: GainNode; origin: number }
  private position = 0
  private samples = new Map<string, AudioBuffer>()
  private active = new Set<AudioBufferSourceNode>()
  private lastStep = new WeakMap<Actor, number>()
  private air?: { src: AudioBufferSourceNode; gain: GainNode; mode: Actor['flight']; volume: number }
  private mode: Scene = 'menu'
  private engineAt = 0
  private lastHover = -1
  private pendingCue?: Cue

  private setup() {
    if (this.ac) return
    try {
      const a = (this.ac = new AudioContext())
      this.master = a.createGain()
      const comp = a.createDynamicsCompressor()
      comp.threshold.value = -12
      comp.ratio.value = 5
      this.master.connect(comp).connect(a.destination)
      a.onstatechange = () => this.sync()
      for (const [name, url] of Object.entries(recordings)) {
        if (!url) continue
        void fetch(url)
          .then((r) => r.arrayBuffer())
          .then((data) => a.decodeAudioData(data))
          .then((buffer) => {
            this.samples.set(name, buffer)
            if (name === 'theme') this.sync()
            if (name === 'foley' && this.pendingCue) this.ui(this.pendingCue)
          })
          .catch(() => console.warn('No se pudo decodificar el sonido', name))
      }
      this.sync()
    } catch {
      /* Sin dispositivo de sonido la partida continúa. */
    }
  }
  private unlock() {
    this.setup()
    if (this.ac && this.ac.state !== 'running') void this.ac.resume().catch(() => {})
  }
  private sync() {
    const a = this.ac
    if (!a || !this.master) return
    const on = prefs.sound && !document.hidden
    this.master.gain.setTargetAtTime(on ? prefs.volume / 100 : 0, a.currentTime, 0.014)
    const track = this.samples.get('theme')
    const enabled =
      on &&
      prefs.musicOn &&
      prefs.music > 0 &&
      prefs.volume > 0 &&
      this.mode === 'menu' &&
      a.state === 'running'
    if (enabled && track && !this.music) {
      const src = a.createBufferSource()
      const gain = a.createGain()
      gain.gain.value = 0
      src.buffer = track
      src.loop = true
      src.connect(gain).connect(this.master)
      src.start(0, this.position)
      this.music = { src, gain, origin: a.currentTime - this.position }
    }
    if (this.music && track) {
      const { src, gain, origin } = this.music
      if (enabled) {
        gain.gain.setTargetAtTime(prefs.music / 100, a.currentTime, 0.13)
      } else {
        this.position = (a.currentTime - origin) % track.duration
        gain.gain.setTargetAtTime(0, a.currentTime, 0.065)
        src.stop(a.currentTime + 0.34)
        this.music = undefined
      }
    }
    const toggle = el('theme')
    toggle.setAttribute('aria-pressed', String(!!this.music))
    toggle.title = this.music ? 'Pausar música' : 'Reproducir música'
    toggle.setAttribute('aria-label', toggle.title)
  }
  bindMenu() {
    const toggle = el('theme')
    let playRequested = false
    const unlock = (e: Event) => {
      if ((e.target as Element)?.closest?.('#theme')) playRequested = !this.music
      this.unlock()
    }
    document.addEventListener('pointerdown', unlock, true)
    document.addEventListener('keydown', unlock, true)
    document.addEventListener('pointerup', () => this.unlock(), true)
    document.addEventListener('frontline:preferences', () => this.sync())
    document.addEventListener('visibilitychange', () => this.sync())
    const button = (e: Event) => (e.target as Element)?.closest?.('button:enabled:not([data-key])')
    const hover = (e: Event) => {
      const b = button(e)
      if (!b || !this.ac || this.ac.state !== 'running') return
      if (
        e instanceof PointerEvent &&
        (e.pointerType !== 'mouse' || b.contains(e.relatedTarget as Node))
      )
        return
      if (e instanceof FocusEvent && !b.matches(':focus-visible')) return
      if (this.ac.currentTime - this.lastHover > 0.09) {
        this.lastHover = this.ac.currentTime
        this.ui('hover')
      }
    }
    document.addEventListener('pointerover', hover)
    document.addEventListener('focusin', hover)
    document.addEventListener(
      'click',
      (e) => {
        const b = button(e)
        if (!b) return
        this.unlock()
        if (b === toggle) {
          prefs.musicOn = playRequested || !this.music
          if (prefs.musicOn) {
            if (!prefs.music) prefs.music = 42
            if (!prefs.volume) prefs.volume = 60
            prefs.sound = true
          }
          playRequested = false
          refresh()
        }
        const cue = b.matches('#start,#again')
          ? 'deploy'
          : b.matches('#dismiss,#cancel,#leave,#exit')
            ? 'back'
            : 'select'
        this.ui(cue)
      },
      true,
    )
    el('panel').addEventListener('cancel', () => this.ui('back'))
    document.addEventListener('change', (e) => {
      if ((e.target as Element)?.matches?.('#panel input,#panel select')) this.ui('select')
    })
    this.setup()
  }
  private ui(cue: Cue) {
    if (!this.ac || !prefs.sound || !prefs.buttons) return
    const reel = this.samples.get('foley')
    if (!reel) {
      if (cue !== 'hover') this.pendingCue = cue
      return
    }
    this.pendingCue = undefined
    const [gain, rate] = {
      hover: [0.39, 1.19],
      back: [0.82, 0.81],
      select: [0.98, 1],
      deploy: [1.2, 0.69],
    }[cue]
    this.voice(reel, (gain * prefs.buttons) / 100, rate, 0, cues[cue] * 0.5, 0.48, true)
    if (cue === 'deploy')
      this.voice(this.sample('scan'), (0.28 * prefs.buttons) / 100, 0.56, 0, 0, undefined, true)
  }
  scene(mode: Scene) {
    this.mode = mode
    if (mode !== 'match') {
      this.fadeWind()
      for (const src of this.active) src.stop()
      this.active.clear()
      this.engineAt = 0
    }
    this.sync()
  }
  rescue() {
    this.scene('rescue')
    const clip = this.samples.get('rescue')
    if (clip && this.ac) {
      const pan = this.voice(clip, prefs.engine / 100, 1, -0.66)
      const t = this.ac.currentTime
      pan.linearRampToValueAtTime(0, t + 3)
      pan.setValueAtTime(0, t + 5.5)
      pan.linearRampToValueAtTime(0.88, t + 8.6)
    }
  }
  private voice(
    buffer: AudioBuffer,
    gain: number,
    rate: number,
    pan: number,
    start = 0,
    duration?: number,
    ui = false,
  ) {
    const a = this.ac!
    const src = a.createBufferSource(),
      vol = a.createGain(),
      stereo = a.createStereoPanner()
    src.buffer = buffer
    src.playbackRate.value = rate
    vol.gain.value = gain
    stereo.pan.value = clamp(pan, -1, 1)
    src.connect(vol).connect(stereo).connect(this.master!)
    if (!ui) {
      this.active.add(src)
      src.onended = () => this.active.delete(src)
    }
    src.start(0, start, duration)
    return stereo.pan
  }
  private foot(m: Match, actor: Actor, gain: number, pan: number) {
    const reel = this.samples.get('foley')
    if (!reel || !prefs.steps) return
    const [first, n] = steps[groundAt(m.map, actor)]
    let index = first + Math.floor(Math.random() * n)
    if (index === this.lastStep.get(actor)) index = first + ((index - first + 1) % n)
    this.lastStep.set(actor, index)
    const effort = clamp((actor.speed - 80) / 137, 0, 1)
    const rate = 0.88 + 0.13 * effort + Math.random() * 0.09
    const level = (0.49 + 0.45 * effort) * (0.92 + Math.random() * 0.14)
    const obstruction = actor.id && m.map.ray(actor, m.player) < 1 ? 0.48 : 1
    this.voice(reel, (level * gain * obstruction * prefs.steps) / 100, rate, pan, index * 0.5, 0.49)
  }
  private sample(kind: string) {
    const ac = this.ac!,
      cached = this.samples.get(kind)
    if (cached) return cached
    const [duration, low, noise, tone, decay] = (
      {
        shot: [0.38, 124, 0.85, 0.5, 16],
        blast: [1, 69, 1, 0.53, 5],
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
  private fadeWind() {
    if (!this.ac || !this.air) return
    const a = this.ac
    this.air.gain.gain.setTargetAtTime(0, a.currentTime, 0.07)
    this.air.src.stop(a.currentTime + 0.4)
    this.air = undefined
  }
  private descentAudio(p: Actor) {
    const a = this.ac,
      clip = this.samples.get('wind')
    if (!a || !clip || !this.master) return
    if (p.flight === 'plane' || p.flight === 'ground') {
      this.fadeWind()
      return
    }
    if (!this.air) {
      const src = a.createBufferSource(),
        gain = a.createGain()
      gain.gain.value = 0
      src.buffer = clip
      src.loop = true
      src.connect(gain).connect(this.master)
      src.start()
      this.air = { src, gain, mode: 'plane', volume: 0 }
    }
    const { src, gain, mode, volume } = this.air
    if (p.flight === mode && volume === prefs.engine) return
    if (p.flight === 'chute' && mode !== 'chute') {
      const opening = this.samples.get('canopy')
      if (opening) this.voice(opening, prefs.engine / 66, 1, 0)
    }
    const falling = p.flight === 'fall'
    src.playbackRate.setTargetAtTime(falling ? 1.1 : 0.8, a.currentTime, 0.13)
    gain.gain.setTargetAtTime(
      ((falling ? 0.92 : 0.29) * prefs.engine) / 100,
      a.currentTime,
      falling ? 0.45 : 0.08,
    )
    this.air.mode = p.flight
    this.air.volume = prefs.engine
  }
  play(m: Match) {
    if (!this.ac || !this.master || this.mode !== 'match') return
    this.descentAudio(m.player)
    if (!prefs.sound || !prefs.volume) return
    const a = this.ac,
      p = m.player
    for (const e of m.events) {
      if (e.kind === 'spark' || e.kind === 'plate' || e.kind === 'crate') continue
      const engine = e.kind === 'track',
        d = dist(e, p)
      const range =
        e.kind === 'step'
          ? 245
          : engine
            ? 520
            : e.kind === 'blast' || e.kind === 'airHit' || e.kind === 'flyby'
              ? 1280
              : 900
      if (d >= range || (engine && this.engineAt > m.time)) continue
      if (engine) this.engineAt = m.time + 0.095
      const pan = (e.x - p.x) / 330,
        gain = (1 - d / range) ** 2
      if (e.kind === 'step') {
        this.foot(m, m.actors[e.source], gain, pan)
        continue
      }
      const volume = engine ? prefs.engine : prefs.combat
      if (!volume) continue
      if (e.kind === 'swarm') {
        const clip = this.samples.get('swarm')
        if (clip) this.voice(clip, ((0.18 + 0.35 * gain) * volume) / 100, 1, pan * 0.6)
        continue
      }
      if (e.kind === 'droneHit') {
        this.voice(this.sample('blast'), (gain * volume) / 175, 1.3 + Math.random() * 0.42, pan)
        continue
      }
      if (e.kind === 'flyby') {
        const jet = this.samples.get('flyby')
        if (jet) {
          const dir = Math.cos(e.value) * 0.93
          const sweep = this.voice(jet, ((0.35 + gain * 0.65) * volume) / 100, 1, -dir)
          sweep.setValueAtTime(-dir, a.currentTime + 1.2)
          sweep.linearRampToValueAtTime(clamp(pan * 0.3, -0.5, 0.5), a.currentTime + 1.94)
          sweep.linearRampToValueAtTime(dir, a.currentTime + 2.68)
        }
        continue
      }
      if (e.kind === 'airHit') {
        const impact = this.samples.get('impact') ?? this.sample('blast')
        this.voice(impact, (0.62 * gain * volume) / 100, 0.87 + Math.random() * 0.33, pan)
        continue
      }
      const rate =
        e.kind === 'shot' ? [1.23, 0.88, 1.41, 0.61, 0.72][e.value] : 0.95 + Math.random() * 0.1
      this.voice(this.sample(e.kind), (gain * volume) / 100, rate, pan)
    }
  }
}
export const audio = new Sound()
