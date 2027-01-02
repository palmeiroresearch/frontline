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
  move,
  obstructed,
  position,
  unit,
  type Vec,
} from './sector'

export const commands = ['KeyQ', 'KeyR', 'KeyE', 'KeyH', 'KeyX', 'Enter']
export const control = () => ({
  x: 0,
  z: 0,
  yaw: 2.74,
  pitch: 0,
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
  time: number
}
export type Mist = Vec & { age: number }
export const cloudSize = (m: Mist) => radius(2, m.age) / unit
const crate = position(cache.x, 0, cache.z)
export function canSupply(p: Vec) {
  return distance(p, crate) < 2.35 && obstructed(eye(p), eye(crate)) > 1
}
function dims(p: Person) {
  return { x: p.x - 0.4, y: p.y + 0.07, z: p.z - 0.4, w: 0.8, h: 2.09, d: 0.8 }
}
function walk(p: Person, x: number, z: number) {
  const before = { ...p }
  move(p, x * STEP, z * STEP)
  const d = distance(p, before)
  p.pace = clamp((d / STEP) * 0.23, 0, 1)
  p.phase = (p.phase + d * (d / STEP > 6 ? 1.88 : 2.46)) % (2 * Math.PI)
}
export class Practice {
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
  private sight(a: Person, b: Person) {
    const from = eye(a),
      to = eye(b)
    if (distance(a, b) > 38 || obstructed(from, to) <= 1) return false
    const dx = to.x - from.x,
      dz = to.z - from.z
    for (const m of this.mist) {
      const t = clamp(((m.x - from.x) * dx + (m.z - from.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const pt = along(from, to, t)
      if (distance(pt, eye(m)) < cloudSize(m)) return false
    }
    return true
  }
  // Las posiciones de los guardias tras una pared o en humo no se envían.
  frame() {
    const p = this.player
    const actors = this.guards.filter((b) => b.hp > 0 && this.sight(p, b))
    return {
      player: p,
      actors,
      kills: this.guards.filter((b) => b.hp <= 0).length,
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
  private shoot(p: Person, foes: Person[], range: number, damage: number, spread: number) {
    const a = eye(p),
      u = p.yaw + this.rng(-spread, spread),
      v = p.pitch + this.rng(-spread, spread)
    const b = position(
      a.x + Math.sin(u) * range * Math.cos(v),
      a.y + Math.sin(v) * range,
      a.z + Math.cos(u) * range * Math.cos(v),
    )
    const wall = Math.min(1, obstructed(a, b), b.y < 0 ? a.y / (a.y - b.y) : 1)
    let t = wall,
      victim: Person | undefined
    for (const enemy of foes) {
      if (enemy.hp <= 0) continue
      const hit = crossing(a, b, dims(enemy))
      if (hit < t) {
        t = hit
        victim = enemy
      }
    }
    if (victim) {
      if (!victim.id) {
        const blocked = Math.min(this.armor, 0.62 * damage)
        this.armor -= blocked
        damage -= blocked
        this.hurt = this.clock
      }
      victim.hp = Math.max(0, victim.hp - damage)
    }
    p.last = this.clock
    // Una bala puede cruzar el humo, pero su traza no delata la posición de un rival oculto.
    const hidden = victim && p.id === 0 && !this.sight(p, victim)
    this.shots.push({
      id: p.id,
      from: a,
      to: along(a, b, hidden ? wall : t),
      hit: !!victim && !hidden,
      kill: victim?.hp === 0 && !hidden,
      gun: p.id ? 1 : this.equipped,
      impact: (hidden ? wall : t) < 1,
      time: this.clock,
    })
  }
  step(c: Command) {
    const p = this.player
    if (this.mode === 'won' || this.mode === 'lost') {
      if (c.actions.includes('Enter')) Object.assign(this, new Practice())
      return
    }
    this.clock += STEP
    this.shots = this.shots.filter((s) => this.clock - s.time < 0.23)
    this.mist = this.mist.filter((m) => (m.age += STEP) < 14)
    if (this.mode === 'free' && (c.fire || c.actions.includes('Enter'))) {
      this.mode = 'live'
      this.ready.fill(this.clock + 1.55)
    }
    if (this.mode === 'live') this.elapsed += STEP
    for (const gun of this.gear) {
      gun.cool = Math.max(0, gun.cool - STEP)
      if (gun.reload > 0) {
        gun.reload = Math.max(0, gun.reload - STEP)
        if (!gun.reload) {
          const add = Math.min(gun.stock, guns[gun.id].mag - gun.ammo)
          gun.stock -= add
          gun.ammo += add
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
      if (key === 'KeyE' && !this.opened && canSupply(p)) {
        this.opened = true
        this.armor = maxArmor
        this.med++
        this.smoke++
        for (const w of this.gear) w.stock += guns[w.id].mag * 2
      }
      if (key === 'KeyX' && this.smoke) {
        const m = { ...position(p.x, p.y, p.z), age: 0 }
        for (let n = 0; n < 80; n++) move(m, 0.1 * Math.sin(p.yaw), 0.1 * Math.cos(p.yaw))
        this.mist.push(m)
        this.smoke--
      }
    }
    const speed = (c.ads ? 3.1 : c.run && !c.fire ? 8.8 : 5.25) / Math.max(1, Math.hypot(c.x, c.z))
    walk(p, c.x * speed, c.z * speed)
    const w = this.gear[this.equipped],
      g = guns[w.id]
    if (c.fire && !w.cool && !w.reload && w.ammo) {
      w.ammo--
      w.cool = g.interval
      this.shoot(p, this.guards, g.range / unit, g.dmg, g.spread * (c.ads ? 0.1 : 0.36))
    }
    if (!w.ammo && !w.cool) this.reload()
    if (this.mode !== 'live') return
    for (const [i, b] of this.guards.entries()) {
      if (!b.hp) continue
      const active = distance(p, b) < 29 && this.sight(b, p)
      const centers = [2.95, -2, 5]
      const goal = centers[i] + Math.sin(this.elapsed * 1.21 + i) * [1.8, 3.7, 4.25][i]
      walk(b, clamp((goal - b.x) * 2, -1.74, 1.74), 0)
      if (!active) {
        this.ready[i] = Math.max(this.ready[i], this.clock + 0.85)
        continue
      }
      b.yaw = Math.atan2(p.x - b.x, p.z - b.z)
      b.pitch = Math.atan2(p.y - b.y, Math.hypot(b.x - p.x, b.z - p.z))
      if (this.clock >= this.ready[i]) {
        this.shoot(b, [p], 36, 12, 0.049)
        this.ready[i] = this.clock + this.rng(0.65, 1.06)
      }
    }
    if (!p.hp) this.mode = 'lost'
    else if (this.guards.every((b) => !b.hp)) this.mode = 'won'
  }
}
export type Frame = ReturnType<Practice['frame']>
