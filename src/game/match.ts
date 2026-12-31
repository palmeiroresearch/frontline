import { angle, clamp, dist, mix, offset, random, TAU, xy, type Point } from '../core/math'
import { Island, Navigator, channel, origin, size, water } from './island'
import {
  Actor,
  type Car,
  type Event,
  type Input,
  type Item,
  type Projectile,
  type Strike,
} from './model'
import { guns, gear, planLobby, STEP, type Options } from './rules'
import { activate, bullets, fire, hurt, launch, reload, strikes } from './combat'
import { collect, interact, populate } from './inventory'
import { Zone } from './zone'
import { ai } from './bots'

const names =
  'Eco Cobre Niebla Alfa Orión Bravo Risco Delta Vega Yunque Duna Ámbar Morsa Tango Águila Tejo Kilo Río Puma Atlas Cobra Marea Lobo Lanza Halcón Búho Cruz Sable Cima Lince Draco Bronce Sierra Puma Sol Cobalto Nube Rayo Sombra Cuervo Acero Gacela Faro Puma Foxtrot Lima Viento Fresno Hielo Titán Filo Piedra Humo Halcón Llama Vela Azul Zorro Roca'.split(
    ' ',
  )
export class Match {
  readonly map = new Island()
  readonly nav = new Navigator(this.map)
  readonly zone: Zone
  readonly rng
  readonly actors: Actor[] = []
  readonly loot: Item[] = []
  readonly cars: Car[] = []
  readonly events: Event[] = []
  readonly shots: Projectile[] = []
  readonly strikes: Strike[] = []
  readonly feed: { text: string; at: number }[] = []
  readonly flight: { from: Point; to: Point }
  time = 0
  alive = 0
  rank = 0
  finished = false
  shopping = false
  message = ''
  until = 0
  uav = 0
  selected = -1
  rotation = 0
  releaseFire = false
  leader?: Actor
  mission?: { target: Actor; point: Point; left: number; pay: number; update: number }
  marker?: Point
  private frame = 0
  private exhausted = false
  get player() {
    return this.actors[0]
  }
  get training() {
    return this.options.count === 1
  }
  constructor(
    readonly options: Options,
    readonly seed: number,
  ) {
    this.rng = random(seed)
    this.zone = new Zone(seed + 917, options.pace)
    const n = planLobby({ capacity: options.count, minHumans: 1, fillBots: true }, 1).bots
    this.alive = n + 1
    const a = this.rng(-1.4, 1.4)
    this.flight = { from: offset(origin, -1660, a), to: offset(origin, 1660, a) }
    populate(this)
    for (let i = 0; i <= n; i++) {
      let p = i ? this.spawn() : this.map.free(xy(2110, 2110))
      for (
        let k = 0;
        i && k < 70 && this.actors.some((b) => dist(b.landing, p) < (b.id ? 128 : 355));
        k++
      )
        p = this.spawn()
      const b = new Actor(i, i ? names[i - 1] + ' ' + String(i).padStart(2, '0') : 'Tú', p.x, p.y)
      this.actors.push(b)
      if (this.training) {
        b.cash = 25000
        b.inventory = gear.map((g) => g.max)
      }
      b.think = this.rng(0, 0.34)
      b.skill = options.skill
      b.landing = p
      if (options.flight) {
        b.flight = 'plane'
        b.altitude = 900
        Object.assign(b, this.flight.from)
        b.jumpTime = this.rng(0.2, 8.5)
      }
    }
  }
  spawn() {
    return this.map.free(offset(origin, Math.sqrt(this.rng()) * 1780, this.rng(0, TAU)), 19)
  }
  note(text: string) {
    this.message = text
    this.until = this.time + 2.4
  }
  event(kind: Event['kind'], p: Point, value = 0) {
    if (dist(p, this.player) > 1300 && kind !== 'kill') return
    const a = p instanceof Actor ? p : null
    this.events.push({ x: p.x, y: p.y, kind, value, angle: a?.angle ?? 0, source: a?.id ?? -1 })
  }
  vehicle(a: Actor) {
    return this.cars.find((v) => v.hp && !v.driver && dist(v, a) < 73 && this.map.ray(a, v, 1) > 1)
  }
  toggleCar(a: Actor) {
    if (a.car) {
      for (let i = 0; i < 16; i++) {
        const p = offset(a, 41, (i * TAU) / 16)
        if (!this.map.block(p, 11) && this.map.ray(a, p, 10) > 1) {
          a.car.driver = undefined
          a.car = undefined
          Object.assign(a, p)
          return
        }
      }
    } else {
      const v = this.vehicle(a)
      if (!v) return
      a.x = v.x
      a.y = v.y
      a.car = v
      v.driver = a
      a.slide = 0
      a.heal = 0
      if (!a.id) this.selected = -1
    }
  }
  move(a: Actor, dir: number, speed: number, dt: number) {
    const ox = a.x,
      oy = a.y,
      v = a.car
    const wet = !v && water(a)
    const n = speed * dt * (wet ? 0.52 : 1)
    const ok = () => !this.map.block(a, v ? 24 : 10) && (!v || (v.boat ? channel(a) : !water(a)))
    if (n) {
      a.x += n * Math.cos(dir)
      if (!ok()) a.x = ox
      a.y += n * Math.sin(dir)
      if (!ok()) a.y = oy
    }
    const d = Math.hypot(a.x - ox, a.y - oy)
    a.speed = d / dt
    if (v) {
      v.x = a.x
      v.y = a.y
      if (d > 0) v.a = dir
    }
    if (v) {
      a.walk += d
      if (Math.floor(a.walk / 32) !== Math.floor((a.walk - d) / 32))
        this.event('track', a, Number(v.boat))
    } else if (!a.slide && d) {
      // Fracción del paso acumulada por distancia real. Una pared o un cambio
      // de velocidad no deben disparar un segundo sonido.
      const strideLength = wet ? 48 : clamp(48 + a.speed * 0.12, 52, 74)
      const before = Math.floor(a.stride)
      a.stride += d / strideLength
      if (Math.floor(a.stride) !== before) this.event('step', a, Number(wet))
    }
    return d
  }
  private descend(a: Actor, i: Input, dt: number) {
    const jump = i.actions.includes('Space')
    if (a.flight === 'plane') {
      const { from, to } = this.flight,
        f = clamp(this.time / 9, 0, 1)
      a.x = mix(from.x, to.x, f)
      a.y = mix(from.y, to.y, f)
      a.angle = angle(from, to)
      if (a.id ? this.time >= a.jumpTime : jump || f >= 1) a.flight = 'fall'
      return
    }
    const fast = a.flight === 'fall'
    if (!a.id) {
      const v = Math.min(1, 1 / (Math.hypot(i.x, i.y) || 1)) * (fast ? 268 : 191) * dt
      a.x = clamp(a.x + i.x * v, 40, size - 40)
      a.y = clamp(a.y + i.y * v, 40, size - 40)
    } else {
      const f = Math.min(1, (dt * (fast ? 330 : 123)) / a.altitude)
      a.x = mix(a.x, a.landing.x, f)
      a.y = mix(a.y, a.landing.y, f)
    }
    a.altitude = Math.max(0, a.altitude - dt * (fast ? 330 : 123))
    if (fast && (a.altitude <= 218 || (!a.id && jump))) a.flight = 'chute'
    if (!a.altitude) {
      Object.assign(a, this.map.free(a))
      a.flight = 'ground'
      a.landedAt = this.time
      if (!a.id) {
        this.note('En tierra · busca cajas de suministros')
        this.releaseFire = true
      }
    }
  }
  private control(i: Input, dt: number) {
    const a = this.player
    a.angle = angle(a, i.target)
    const moving = i.x || i.y,
      dir = Math.atan2(i.y, i.x)
    for (const code of i.actions) {
      if (code === 'KeyV') this.toggleCar(a)
      if (a.car) continue
      if (code === 'KeyE') {
        interact(this)
        if (this.shopping) return
      }
      if (code === 'KeyR') reload(this, a)
      if (code === 'KeyH' && a.med && a.hp < 100 && !a.heal) a.heal = 1.65
      if (code === 'KeyC' && moving && a.stamina >= 25 && a.slideCd <= 0 && !water(a)) {
        a.slide = 0.36
        a.slideCd = 1.3
        a.slideDir = dir
        a.stamina -= 25
      }
      if (code === 'KeyT') this.rotation += Math.PI / 12
      if (code === 'Escape') this.selected = -1
      if (['Digit1', 'Digit2', 'KeyQ'].includes(code)) {
        const s = code === 'KeyQ' ? 1 - a.slot : code === 'Digit1' ? 0 : 1
        if (a.guns[s]) {
          a.slot = s
          this.selected = -1
        }
      }
      const g = gear.findIndex((g) => code === 'Key' + g.key || code === 'Digit' + g.key)
      if (g >= 0) activate(this, g)
    }
    if (a.stamina <= 1) this.exhausted = true
    if (a.stamina >= 25) this.exhausted = false
    const dash = moving && i.run && !this.exhausted && !i.ads && !i.fire && !a.heal && !a.car
    a.stamina = clamp(a.stamina + (dash ? -18 : 12) * dt, 0, 100)
    this.move(
      a,
      a.slide ? a.slideDir : dir,
      a.slide
        ? 340 + a.slide * 300
        : !moving
          ? 0
          : a.car
            ? 365
            : a.heal
              ? 60
              : i.ads
                ? 94
                : dash
                  ? 217
                  : 148,
      dt,
    )
    if (!i.fire) this.releaseFire = false
    if (i.fire && !this.releaseFire && !a.car && !this.shopping) {
      if (this.selected >= 0) launch(this, i.target)
      else fire(this, a, i.ads)
    }
    if (!a.current.ammo && !a.current.cool) reload(this, a)
  }
  step(i: Input) {
    this.events.length = 0
    if (this.finished) return
    const dt = STEP
    this.time += dt
    this.frame++
    if (!this.training) this.zone.step(dt)
    this.uav = Math.max(0, this.uav - dt)
    for (const a of this.actors) {
      if (!a.hp) continue
      if (a.flight !== 'ground') {
        this.descend(a, i, dt)
        continue
      }
      for (const w of a.guns) {
        if (!w) continue
        w.cool = Math.max(0, w.cool - dt)
        if (w.reload > 0 && (w.reload = Math.max(0, w.reload - dt)) === 0) {
          const n = Math.min(w.stock, guns[w.id].mag - w.ammo)
          w.ammo += n
          w.stock -= n
        }
      }
      a.slide = Math.max(0, a.slide - dt)
      a.slideCd = Math.max(0, a.slideCd - dt)
      a.blind = Math.max(0, a.blind - dt)
      if (a.heal > 0 && (a.heal = Math.max(0, a.heal - dt)) === 0) {
        a.med--
        a.hp = Math.min(100, a.hp + 55)
      }
      if (!a.id) {
        if (!this.shopping) this.control(i, dt)
        else a.speed = 0
      } else ai(this, a, dt)
      if (!a.car && (this.frame + a.id) % 7 === 0) collect(this, a)
      if (!this.training && this.zone.outside(a))
        hurt(this, a, dt * (this.zone.r ? 3 + this.zone.stage * 2.5 : 40), undefined, false)
    }
    bullets(this, dt)
    strikes(this, dt)
    if (this.mission) {
      const c = this.mission
      if ((c.left -= dt) < 0) {
        this.mission = undefined
        this.note('Contrato caducado')
      } else if ((c.update -= dt) < 0) {
        c.update = 8
        c.point = offset(c.target, 68, this.rng(0, TAU))
      }
    }
    if (this.frame % 30 === 0) {
      this.leader = undefined
      for (const a of this.actors) if (a.hp && a.kills > (this.leader?.kills ?? 0)) this.leader = a
    }
    if (!this.player.hp || (!this.training && this.alive <= 1)) {
      this.finished = true
      this.shopping = false
      if (this.player.hp) this.rank = 1
    }
  }
}
