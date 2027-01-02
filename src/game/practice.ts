import { DockRound } from './dock-round'
import { Patrol } from './patrol'
import { dockWorld, stadiumWorld, material, surface, scale, type Surface } from './arena'
import { type Kit } from './support'
import { bounce, exposure, toss, type Burst, type Charge } from './throwables'
import { weapon, guns, STEP } from './rules'
import { plate, maxArmor } from './armor'
import { radius } from './smoke'
import { clamp, random } from '../core/math'
import {
  along,
  cache,
  crossing,
  distance,
  eye,
  height,
  obstructed,
  position,
  unit,
  type Vec,
} from './sector'

export const commands = [
  'KeyQ',
  'KeyR',
  'KeyE',
  'KeyH',
  'KeyX',
  'KeyG',
  'KeyF',
  'KeyC',
  'Space',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
  'KeyT',
  'Sector-1',
  'Sector0',
  'Sector1',
  'Sector2',
  'Sector3',
  'Enter',
]
export const control = () => ({
  x: 0,
  z: 0,
  yaw: 2.74,
  pitch: 0,
  range: 8,
  fire: false,
  run: false,
  ads: false,
  actions: [] as string[],
})
export type Command = ReturnType<typeof control>
export function validControl(i: unknown): i is Command {
  const c = i as Command
  return (
    !!c &&
    [c.x, c.z, c.yaw, c.pitch].every(Number.isFinite) &&
    Math.abs(c.x) <= 1 &&
    Math.abs(c.z) <= 1 &&
    Math.abs(c.yaw) <= Math.PI * 2 &&
    Math.abs(c.pitch) <= 1.5 &&
    (c.range === undefined || (Number.isFinite(c.range) && c.range >= 0 && c.range <= 80)) &&
    [c.fire, c.run, c.ads].every((n) => typeof n === 'boolean') &&
    Array.isArray(c.actions) &&
    c.actions.length <= 6 &&
    c.actions.every((k) => commands.includes(k)) &&
    new Set(c.actions).size === c.actions.length
  )
}
const soldier = (id: number, x: number, y: number, z: number, yaw: number) => ({
  id,
  x,
  y,
  z,
  yaw,
  pitch: 0,
  hp: 100,
  team: id ? 2 : 1,
  gun: 1,
  duck: 0,
  lift: 0,
  hit: -10,
  down: -10,
  step: -10,
  ground: 'cemento' as Surface,
  phase: 0,
  pace: 0,
  last: -10,
})
export type Person = ReturnType<typeof soldier>
export type Shot = {
  id: number
  from: Vec
  to: Vec
  hit: boolean
  kill: boolean
  gun: number
  impact: boolean
  surface: Surface
  time: number
}
export type Mist = Vec & { age: number }
export const cloudSize = (m: Mist) => radius(2, m.age) / unit
const crate = position(cache.x, 0, cache.z)
export function canSupply(p: Vec) {
  return distance(p, crate) < 2.35 && obstructed(eye(p), eye(crate)) > 1
}
function dims(p: Person) {
  return { x: p.x - 0.4, y: p.y + p.lift + 0.07, z: p.z - 0.4, w: 0.8, h: 2.09 - p.duck * 0.72, d: 0.8 }
}
export type BattleOptions = { kit: Kit; count: number; limit?: number; duration?: number; seed?: number }
export class Practice {
  round?: DockRound
  world = stadiumWorld
  frag = 2
  flash = 1
  blind = 0
  charges: Charge[] = []
  bursts: Burst[] = []
  private scheduled: Burst[] = []
  private heading = 0
  private radar = 0
  private low = false
  private slide = 0
  private velocity = 0
  private patrol = [new Patrol(), new Patrol(), new Patrol()]
  private targets: number[] = []
  private nextThink: number[] = []
  private crew: Person[]
  private meters: number[] = []
  private wait: number[] = []
  player = soldier(0, -1, 0, 7.4, 2.74)
  guards = [
    soldier(1, 3.23, height, -1.3, -0.4),
    soldier(2, -1.85, 0, -17.7, 0),
    soldier(3, 6, 0, -26, 0),
  ]
  gear = [weapon(0), weapon(1)]
  clock = 0
  elapsed = 0
  equipped = 1
  armor = plate
  med = 1
  smoke = 2
  mist: Mist[] = []
  opened = false
  mode: 'free' | 'live' | 'won' | 'lost' = 'free'
  shots: Shot[] = []
  hurt = -10
  healed = -10
  private rng = random(453)
  private ready = [0, 0, 0]
  constructor(readonly options?: BattleOptions) {
    if (options) {
      this.round = new DockRound(
        options.kit,
        options.count,
        options.limit,
        options.duration,
        options.seed,
      )
      this.world = dockWorld
      this.guards = Array.from({ length: options.count - 1 }, (_, i) => soldier(i + 1, 0, 0, 0, 0))
      this.ready = this.guards.map(() => 0)
    }
    this.crew = [this.player, ...this.guards]
    if (this.round) for (const p of this.crew) this.reset(p)
  }
  private reset(p: Person) {
    const round = this.round!
    Object.assign(p, soldier(p.id, 0, 0, 0, 0))
    round.spawn(p)
    this.meters[p.id] = 0
    this.nextThink[p.id] = 0
    this.targets[p.id] = -1
    this.wait[p.id] = 0
    if (p.id === 0) {
      this.gear = [weapon(0), weapon(round.self.kit.primary)]
      this.equipped = 1
      this.smoke = this.frag = this.flash = this.med = 1
      this.armor = plate
      this.blind = this.velocity = this.slide = 0
      this.low = false
    } else this.ready[p.id - 1] = this.clock + 0.75
  }
  private walk(p: Person, x: number, z: number) {
    const ox = p.x,
      oz = p.z
    this.world.walk(p, x * STEP, z * STEP, p.lift)
    const d = Math.hypot(p.x - ox, p.z - oz)
    p.pace = clamp((d / STEP) * 0.23, 0, 1)
    p.phase = (p.phase + d * (d / STEP > 6 ? 1.88 : 2.46)) % (Math.PI * 2)
    this.meters[p.id] = (this.meters[p.id] ?? 0) + d
    if (this.meters[p.id] > (d / STEP > 6 ? 1.92 : 1.47) && p.lift < 0.08) {
      this.meters[p.id] = 0
      p.step = this.clock
      p.ground = surface(p, !!this.round)
    }
    if (this.round) {
      const a = this.round.match.actors[p.id]
      a.stuck = d < 0.007 && Math.hypot(x, z) > 1 ? a.stuck + STEP : 0
      this.round.sync(p)
    }
  }
  private sight(a: Person, b: Person) {
    const from = eye(a),
      to = eye(b)
    if (distance(a, b) > (this.round ? 52 : 38) || this.world.ray(from, to).t <= 1) return false
    const dx = to.x - from.x,
      dz = to.z - from.z
    for (const m of this.mist) {
      const t = clamp(((m.x - from.x) * dx + (m.z - from.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const pt = along(from, to, t)
      if (distance(pt, eye(m)) < cloudSize(m) && this.world.ray(eye(m), pt).t > 1) return false
    }
    return true
  }
  // Las posiciones de los guardias tras una pared o en humo no se envían.
  frame() {
    const p = this.player
    const actors = this.guards.filter(
      (b) =>
        (b.hp > 0 || this.clock - b.down < 1.45) &&
        (b.team === p.team || (p.hp > 0 && this.blind < 0.45 && this.sight(p, b))),
    )
    const tactical = this.round?.summary()
    return {
      player: p,
      actors,
      kills: this.round?.self.kills ?? this.guards.filter((b) => !b.hp).length,
      tactical,
      frag: this.frag,
      flash: this.flash,
      blind: this.blind,
      charges: this.charges,
      bursts: this.bursts,
      warnings: this.scheduled,
      heading: this.heading,
      radar:
        p.hp && this.radar > 0
          ? this.guards
              .filter((a) => a.hp && a.team !== p.team)
              .map((a) => ({ x: Math.round(a.x / 5) * 5, z: Math.round(a.z / 5) * 5 }))
          : [],
      gun: this.gear[this.equipped],
      armor: this.armor,
      med: this.med,
      smoke: this.smoke,
      opened: this.opened,
      clock: this.clock,
      elapsed: this.elapsed,
      mode: this.mode,
      hurt: this.hurt,
      healed: this.healed,
      shots: this.shots.filter((s) => !s.id || actors.some((a) => a.id === s.id)),
      mist: this.mist,
    }
  }
  private reload() {
    const w = this.gear[this.equipped],
      g = guns[w.id]
    if (!w.reload && w.ammo < g.mag && w.stock > 0) w.reload = g.reload
  }
  private damage(victim: Person, by: Person, amount: number) {
    if (!victim.hp) return
    const before = victim.hp
    if (this.round) {
      this.round.damage(victim, by, amount)
      this.armor = this.round.self.armor
    } else {
      if (!victim.id) {
        const blocked = Math.min(this.armor, 0.62 * amount)
        this.armor -= blocked
        amount -= blocked
      }
      victim.hp = Math.max(0, victim.hp - amount)
    }
    if (victim.hp < before) {
      victim.hit = this.clock
      if (!victim.id) this.hurt = this.clock
      if (!victim.hp) victim.down = this.clock
    }
  }
  private shoot(p: Person, foes: Person[], range: number, damage: number, spread: number) {
    const a = eye(p),
      u = p.yaw + this.rng(-spread, spread),
      v = p.pitch + this.rng(-spread, spread)
    const b = position(
      a.x + Math.sin(u) * range * Math.cos(v),
      a.y + Math.sin(v) * range,
      a.z + Math.cos(u) * range * Math.cos(v),
    )
    const ray = this.world.ray(a, b)
    const wall = Math.min(1, ray.t, b.y < 0 ? a.y / (a.y - b.y) : 1)
    let t = wall,
      victim: Person | undefined
    for (const enemy of foes) {
      if (
        !enemy.hp ||
        enemy.team === p.team ||
        (this.round && this.round.match.actors[enemy.id].safeUntil > this.round.match.time)
      )
        continue
      const hit = crossing(a, b, dims(enemy))
      if (hit < t) {
        t = hit
        victim = enemy
      }
    }
    if (victim) this.damage(victim, p, damage)
    p.last = this.clock
    // Una bala puede cruzar el humo, pero su traza no delata la posición de un rival oculto.
    const hidden = victim && victim.id !== 0 && (this.blind >= 0.45 || !this.sight(this.player, victim))
    this.shots.push({
      id: p.id,
      from: a,
      to: along(a, b, hidden ? wall : t),
      hit: !!victim && !hidden,
      kill: victim?.hp === 0 && !hidden,
      gun: p.gun,
      surface: ray.t <= 1 ? material(ray.object) : surface(b, !!this.round),
      impact: (hidden ? wall : t) < 1,
      time: this.clock,
    })
  }
  private explode(o: Burst) {
    if (o.kind === 2 || o.kind === 7) {
      this.mist.push({ ...position(o.x, o.y, o.z), age: 0 })
      return
    }
    this.bursts.push(o)
    for (const a of this.crew) {
      if (!a.hp || (a.team === this.player.team && a.id)) continue
      const e = exposure(this.world, o, a, o.r)
      if (!e) continue
      if (o.kind === 1) {
        if (!a.id) this.blind = 1.8 * e
        else this.wait[a.id] = this.clock + 3 * e
      } else this.damage(a, this.player, e * (o.kind === 6 ? 26 : 145))
    }
  }
  private support(kind: number, range: number) {
    if (!this.round || !this.round.self.inventory[kind]) return
    this.round.self.inventory[kind]--
    this.round.self.safeUntil = 0
    if (kind === 3) {
      this.radar = 10
      return
    }
    const p = this.player,
      t = p.yaw + this.heading
    const target = position(p.x + Math.sin(p.yaw) * range, 0.25, p.z + Math.cos(p.yaw) * range)
    const n = kind === 4 ? 5 : kind === 6 ? 16 : 7
    for (let j = 0; j < n; j++) {
      const line = kind === 5 || kind === 7
      const u = line ? (j - 3) * 3.8 : this.rng(-4, 4),
        v = line ? 0 : this.rng(-4, 4)
      this.scheduled.push({
        x: target.x + u * Math.cos(t) + v * Math.sin(t),
        z: target.z - u * Math.sin(t) + v * Math.cos(t),
        y: 0.32,
        kind,
        r: kind === 6 ? 5.8 : kind === 4 ? 6 : 5.4,
        time: this.clock + 1.35 + j * (kind === 4 ? 0.53 : 0.16),
      })
    }
  }
  private projectiles() {
    this.charges = this.charges.filter((c) => {
      if (!bounce(c, this.world)) return true
      this.explode({
        ...position(c.x, c.y, c.z),
        time: this.clock,
        kind: c.kind,
        r: c.kind === 1 ? 10 : 7.25,
      })
      return false
    })
    this.scheduled = this.scheduled.filter((o) => {
      if (o.time > this.clock) {
        if (this.round && o.kind !== 7 && o.time - this.clock <= 1 && o.time - this.clock > 1 - STEP)
          this.round.hazard(o)
        return true
      }
      if (o.kind === 6) {
        const target = this.guards
          .filter((a) => a.hp && a.team === 2 && distance(a, o) < 11)
          .sort((a, b) => distance(a, o) - distance(b, o))[0]
        if (target) {
          o.x += clamp(target.x - o.x, -2, 2)
          o.z += clamp(target.z - o.z, -2, 2)
        }
      }
      this.explode(o)
      return false
    })
    this.bursts = this.bursts.filter((b) => this.clock - b.time < 0.85)
  }
  private bot(b: Person) {
    const i = b.id - 1,
      port = this.round
    if (!b.hp || this.wait[b.id] > this.clock) return
    if (this.clock >= (this.nextThink[b.id] ?? 0)) {
      this.nextThink[b.id] = this.clock + this.rng(0.14, 0.28)
      let best = port ? 24 : 30,
        chosen = -1
      for (const a of this.crew) {
        if (!a.hp || a.team === b.team || (port && port.match.actors[a.id].safeUntil > port.match.time))
          continue
        const d = distance(a, b)
        if (d < best && this.sight(b, a)) {
          chosen = a.id
          best = d
        }
      }
      if (chosen !== this.targets[b.id])
        this.ready[i] = Math.max(this.ready[i], this.clock + (port ? 0.38 : 0.68))
      this.targets[b.id] = chosen
    }
    const target = this.crew[this.targets[b.id]]
    const active = !!target?.hp
    const dir = port ? port.direction(b) : this.patrol[i].walk(b, this.player, active, this.elapsed)
    if (!active) {
      b.duck = 0
      if (dir.x || dir.z) b.yaw = Math.atan2(dir.x, dir.z)
      b.pitch = 0
    } else {
      // Buscar refugio tras una defensa baja, asomarse al terminar la ráfaga.
      const cover = this.world.ray({ x: b.x, y: b.y + 0.73, z: b.z }, eye(target)).t
      const close = cover < 1 && cover * distance(b, target) < 2.35
      b.duck = close && Math.sin(this.clock * 3 + i) > 0.4 ? 1 : 0
      if (close) {
        dir.x = 0
        dir.z = 0
      } else if (port && distance(target, b) < 10) {
        const a = Math.atan2(target.x - b.x, target.z - b.z) + Math.sin(this.elapsed * 1.6 + i) * 1.8
        dir.x = Math.sin(a) * 2.2
        dir.z = Math.cos(a) * 2.2
      }
    }
    if (port) {
      // Repartir la escuadra cuando se detiene a defender una bandera.
      for (const a of this.crew) {
        if (a === b || !a.hp || Math.abs(a.x - b.x) > 1.28 || Math.abs(a.z - b.z) > 1.28) continue
        const dx = b.x - a.x,
          dz = b.z - a.z,
          d = Math.hypot(dx, dz)
        if (d >= 1.28 || !d) continue
        const repel = ((1.28 - d) * 3.6) / d
        dir.x += dx * repel
        dir.z += dz * repel
      }
    }
    this.walk(b, dir.x, dir.z)
    if (!active) return
    const a = eye(target),
      s = eye(b)
    b.yaw = Math.atan2(a.x - s.x, a.z - s.z)
    b.pitch = Math.atan2(a.y - s.y, Math.hypot(a.x - s.x, a.z - s.z))
    if (this.clock >= this.ready[i] && !b.duck && this.sight(b, target)) {
      if (port) port.match.actors[b.id].safeUntil = 0
      const gun = guns[b.gun]
      if (port) {
        for (let n = 0; n < gun.pellets; n++)
          this.shoot(b, this.crew, gun.range / scale, gun.dmg * 0.78, gun.spread * 0.65 + 0.05)
      } else this.shoot(b, this.crew, 36, 12, 0.049)
      this.ready[i] =
        this.clock + (port ? Math.max(gun.interval, this.rng(0.18, 0.37)) : this.rng(0.65, 1.06))
    }
  }
  step(c: Command) {
    const p = this.player,
      r = this.round
    if (this.mode === 'won' || this.mode === 'lost') {
      if (c.actions.includes('Enter')) Object.assign(this, new Practice(this.options))
      else if (this.clock - Math.max(...this.crew.map((a) => a.down)) < 1.6) this.clock += STEP
      return
    }
    this.clock += STEP
    this.shots = this.shots.filter((s) => this.clock - s.time < 0.23)
    this.mist = this.mist.filter((m) => (m.age += STEP) < 14)
    this.blind = Math.max(0, this.blind - STEP)
    this.radar = Math.max(0, this.radar - STEP)
    if (this.mode === 'free' && (c.fire || c.actions.includes('Enter') || c.actions.includes('KeyG'))) {
      this.mode = 'live'
      this.ready.fill(this.clock + 1.55)
    }
    if (this.mode === 'live') this.elapsed += STEP
    if (r && this.mode === 'free') return
    if (p.hp) this.control(c)
    else if (r) for (const key of c.actions) if (key.startsWith('Sector')) r.choose(Number(key.slice(6)))
    this.projectiles()
    if (this.mode !== 'live') return
    for (const b of this.guards) this.bot(b)
    if (r) {
      r.tick(this.crew, (a) => this.reset(a))
      if (r.match.finished) this.mode = r.state.winner === 1 ? 'won' : 'lost'
    } else if (!p.hp) this.mode = 'lost'
    else if (this.guards.every((b) => !b.hp)) this.mode = 'won'
  }
  private control(c: Command) {
    const p = this.player,
      r = this.round
    for (const w of this.gear) {
      w.cool = Math.max(0, w.cool - STEP)
      if (w.reload) {
        w.reload = Math.max(0, w.reload - STEP)
        if (!w.reload) {
          const add = Math.min(w.stock, guns[w.id].mag - w.ammo)
          w.stock -= add
          w.ammo += add
        }
      }
    }
    p.yaw = c.yaw
    p.pitch = c.pitch
    for (const key of c.actions) {
      if (key === 'KeyQ') {
        this.gear[this.equipped].reload = 0
        this.equipped = 1 - this.equipped
      }
      if (key === 'KeyR') this.reload()
      if (key === 'KeyH' && this.med && p.hp < 100) {
        p.hp = Math.min(100, p.hp + 65)
        this.med--
        this.healed = this.clock
      }
      if (key === 'KeyE' && !r && !this.opened && canSupply(p)) {
        this.opened = true
        this.armor = maxArmor
        this.med++
        this.smoke++
        this.frag++
        for (const w of this.gear) w.stock += guns[w.id].mag * 2
      }
      if (key === 'KeyC') this.low = !this.low
      if (key === 'Space' && !this.velocity && this.clock >= this.slide) {
        this.low = false
        this.velocity = 7.35
        this.slide = this.clock + 0.79
      }
      if (key === 'KeyT')
        this.heading = (((Math.round((this.heading * 6) / Math.PI) + 1) % 6) * Math.PI) / 6
      if (key.startsWith('Digit')) this.support([3, 4, 5, 6, 7][Number(key.slice(5)) - 4], c.range ?? 8)
      const kind = ['KeyG', 'KeyF', 'KeyX'].indexOf(key)
      if (kind >= 0) {
        const field = (['frag', 'flash', 'smoke'] as const)[kind]
        if (this[field]) {
          this[field]--
          this.charges.push(toss(p, kind, c.range ?? 8))
          if (r) r.self.safeUntil = 0
        }
      }
    }
    p.duck = clamp(p.duck + (this.low ? 1 : -1) * STEP * 7, 0, 1)
    const base = p.lift > 0.1 ? this.world.platform(p) : 0
    this.velocity -= STEP * 21
    const lift = Math.max(base, p.lift + this.velocity * STEP)
    if (lift <= base) this.velocity = 0
    // Topes en forjados y dinteles bajos.
    if (
      lift > p.lift &&
      this.world.ray(position(p.x, p.y + 2 + p.lift, p.z), position(p.x, p.y + 2 + lift, p.z)).t <= 1
    )
      this.velocity = 0
    else p.lift = lift
    const speed =
      (this.low ? 2.65 : c.ads ? 3.1 : c.run && !c.fire ? 8.8 : 5.25) / Math.max(1, Math.hypot(c.x, c.z))
    this.walk(p, c.x * speed, c.z * speed)
    const w = this.gear[this.equipped],
      g = guns[w.id]
    p.gun = w.id
    if (c.fire && !w.cool && !w.reload && w.ammo) {
      w.ammo--
      w.cool = g.interval
      if (r) {
        r.self.safeUntil = 0
        r.match.deployment!.heat.mark(r.self, r.match.time, 0.35)
      }
      for (let n = 0; n < g.pellets; n++)
        this.shoot(
          p,
          this.guards,
          g.range / (r ? scale : unit),
          g.dmg,
          g.spread * (w.id === 4 ? 0.58 : c.ads ? 0.1 : 0.36),
        )
    }
    if (!w.ammo && !w.cool) this.reload()
  }
}
export type Frame = ReturnType<Practice['frame']>
