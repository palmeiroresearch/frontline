import { validKit, type Kit } from './support'
import { Deployment } from './deployment'
import { advance, createDomination, deploy, type Domination, type Standing } from './domination'
import { botJump, descend, drop } from './descent'
import { angle, clamp, dist, offset, random, TAU, xy, type Point } from '../core/math'
import { Island, Navigator, channel, origin, water } from './island'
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
import { populate } from './loot'
import { collect, interact } from './inventory'
import { Zone } from './zone'
import { ai } from './bots'

const names =
  'Eco Cobre Niebla Alfa Orión Bravo Risco Delta Vega Yunque Duna Ámbar Morsa Tango Águila Tejo Kilo Río Puma Atlas Cobra Marea Lobo Lanza Halcón Búho Cruz Sable Cima Lince Draco Bronce Sierra Puma Sol Cobalto Nube Rayo Sombra Cuervo Acero Gacela Faro Puma Foxtrot Lima Viento Fresno Hielo Titán Filo Piedra Humo Halcón Llama Vela Azul Zorro Roca'.split(
    ' ',
  )
// Estado privado de cada persona. Los bots no tienen tienda, avisos ni interfaz.
export class Seat {
  mission?: { target: Actor; point: Point; left: number; pay: number; update: number }
  rank = 0
  shopping = false
  message = ''
  until = 0
  uav = 0
  selected = -1
  rotation = 0
  releaseFire = false
  exhausted = false
}

export class Match {
  readonly map: Island
  readonly nav: Navigator
  dom?: Domination
  readonly deployment?: Deployment
  standings?: Standing[]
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
  finished = false
  leader?: Actor
  marker?: Point
  radar?: number[][]
  private frame = 0
  readonly seats: Seat[]
  private focus = 0
  get player() {
    return this.actors[this.focus]
  }
  get seat() {
    return this.seats[this.focus]
  }
  // Solo durante la ejecución síncrona de una entrada o una compra.
  forPlayer<T>(id: number, fn: () => T): T {
    if (!this.seats[id]) throw RangeError('Plaza no válida')
    const previous = this.focus
    this.focus = id
    try {
      return fn()
    } finally {
      this.focus = previous
    }
  }
  get rank() {
    return this.seat.rank
  }
  set rank(v: Seat['rank']) {
    this.seat.rank = v
  }
  get shopping() {
    return this.seat.shopping
  }
  set shopping(v: Seat['shopping']) {
    this.seat.shopping = v
  }
  get message() {
    return this.seat.message
  }
  set message(v: Seat['message']) {
    this.seat.message = v
  }
  get until() {
    return this.seat.until
  }
  set until(v: Seat['until']) {
    this.seat.until = v
  }
  get uav() {
    return this.seat.uav
  }
  set uav(v: Seat['uav']) {
    this.seat.uav = v
  }
  get selected() {
    return this.seat.selected
  }
  set selected(v: Seat['selected']) {
    this.seat.selected = v
  }
  get rotation() {
    return this.seat.rotation
  }
  set rotation(v: Seat['rotation']) {
    this.seat.rotation = v
  }
  get releaseFire() {
    return this.seat.releaseFire
  }
  set releaseFire(v: Seat['releaseFire']) {
    this.seat.releaseFire = v
  }
  get mission() {
    return this.seat.mission
  }
  set mission(v: Seat['mission']) {
    this.seat.mission = v
  }
  get training() {
    return !this.dom && this.options.count === 1
  }
  constructor(
    readonly options: Options,
    readonly seed: number,
    readonly humans = 1,
    readonly online = false,
    kits: Kit[] = [],
  ) {
    if (!Number.isInteger(humans) || humans < 1 || humans > options.count)
      throw RangeError('Participantes no válidos')
    const tactical = options.mode === 'domination'
    this.map = new Island(tactical)
    this.nav = new Navigator(this.map)
    if (tactical) {
      if (options.count < 2 || options.count > 24)
        throw RangeError('Dominación requiere de 2 a 24 combatientes')
      this.dom = createDomination(options.scoreLimit, options.duration)
      this.deployment = new Deployment(this.map)
      this.options = { ...options, flight: false }
    }
    this.seats = Array.from({ length: humans }, () => new Seat())
    this.rng = random(seed)
    this.zone = new Zone(seed + 917, options.pace)
    const plan = planLobby({ capacity: options.count, minHumans: 1, fillBots: true }, humans)
    this.alive = humans + plan.bots
    const a = this.rng(-1.4, 1.4)
    this.flight = { from: offset(origin, -3200, a), to: offset(origin, 3200, a) }
    if (!this.dom) populate(this)
    for (let i = 0; i < this.alive; i++) {
      let p = this.dom ? xy(0, 0) : i ? this.spawn() : this.map.free(xy(4024, 4020))
      for (
        let k = 0;
        !this.dom && i && k < 70 && this.actors.some((b) => dist(b.landing, p) < (b.human ? 355 : 128));
        k++
      )
        p = this.spawn()
      const b = new Actor(i, i ? names[i - 1] + ' ' + String(i).padStart(2, '0') : 'Tú', p.x, p.y)
      b.human = i < humans
      this.actors.push(b)
      if (this.training) {
        b.cash = 25000
        b.inventory = gear.map((g) => g.max)
      }
      b.think = this.rng(0, 0.34)
      b.skill = options.skill
      b.landing = p
      if (this.dom) {
        if (b.human && validKit(kits[i]))
          b.kit = { primary: kits[i].primary, supports: [...kits[i].supports] }
        b.team = 1 + (i % 2)
        deploy(this, b)
      } else if (options.flight) {
        b.flight = 'plane'
        b.altitude = drop.height
        Object.assign(b, this.flight.from)
        b.jumpTime = !b.human ? botJump(this, p) : drop.planeTime
      }
    }
  }
  spawn() {
    return this.map.free(offset(origin, Math.sqrt(this.rng()) * 3390, this.rng(0, TAU)), 19)
  }
  note(text: string, owner = this.player) {
    const seat = this.seats[owner.id]
    if (!seat) return
    seat.message = text
    seat.until = this.time + 2.4
  }
  event(kind: Event['kind'], p: Point, value = 0) {
    if (!this.online && dist(p, this.player) > 1300 && kind !== 'kill') return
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
      if (a.human) this.seats[a.id].selected = -1
    }
  }
  move(a: Actor, dir: number, speed: number, dt: number) {
    const ox = a.x,
      oy = a.y,
      v = a.car
    const wet = !this.dom && !v && water(a)
    const n = speed * dt * (wet ? 0.52 : 1)
    const ok = () =>
      !this.map.block(a, v ? 24 : 10) && (!v || (v.boat ? channel(a) : !water(a) && !this.map.room(a)))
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
      if (code === 'KeyC' && moving && a.stamina >= 25 && a.slideCd <= 0 && (this.dom || !water(a))) {
        a.slide = 0.36
        a.slideCd = 1.3
        a.slideDir = dir
        a.stamina -= 25
      }
      if (code === 'KeyZ' && a.belt.length === 2) {
        a.belt.reverse()
        this.note('Se sustituirá ' + gear[a.belt[0]].name, a)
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
    if (a.stamina <= 1) this.seat.exhausted = true
    if (a.stamina >= 25) this.seat.exhausted = false
    const dash = moving && i.run && !this.seat.exhausted && !i.ads && !i.fire && !a.heal && !a.car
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
    this.tick([i])
  }
  tick(inputs: readonly Input[]) {
    if (inputs.length !== this.humans) throw RangeError('Faltan entradas')
    this.events.length = 0
    if (this.finished) return
    const dt = STEP
    this.time += dt
    this.frame++
    if (!this.training && !this.dom) this.zone.step(dt)
    for (const seat of this.seats) seat.uav = Math.max(0, seat.uav - dt)
    for (const a of this.actors) {
      if (!a.hp) continue
      if (a.flight !== 'ground') {
        descend(this, a, inputs[a.id] ?? inputs[0], dt)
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
      if (a.human) {
        if (!this.seats[a.id].shopping) this.forPlayer(a.id, () => this.control(inputs[a.id], dt))
        else a.speed = 0
      } else ai(this, a, dt)
      if (!this.dom && !a.car && (this.frame + a.id) % 7 === 0) collect(this, a)
      if (!this.dom && !this.training && this.zone.outside(a))
        hurt(this, a, dt * (this.zone.r ? 3 + this.zone.stage * 2.5 : 40), undefined, false)
    }
    bullets(this, dt)
    strikes(this, dt)
    if (this.dom) {
      advance(this)
      return
    }
    for (const [id, seat] of this.seats.entries()) {
      const c = seat.mission
      if (!c) continue
      if ((c.left -= dt) < 0) {
        seat.mission = undefined
        this.note('Contrato caducado', this.actors[id])
      } else if ((c.update -= dt) < 0) {
        c.update = 8
        c.point = offset(c.target, 68, this.rng(0, TAU))
      }
    }
    if (this.frame % 30 === 0) {
      this.leader = undefined
      for (const a of this.actors) if (a.hp && a.kills > (this.leader?.kills ?? 0)) this.leader = a
    }
    if (!this.seats.some((_, id) => this.actors[id].hp > 0) || (!this.training && this.alive <= 1)) {
      this.finished = true
      for (const [id, seat] of this.seats.entries()) {
        seat.shopping = false
        if (this.actors[id].hp) seat.rank = 1
      }
    }
  }
}
