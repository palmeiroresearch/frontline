import { angle, clamp, dist, mix, offset, TAU, xy, type Point } from '../core/math'
import type { Strike, Actor } from './model'
import type { Match } from './match'
import { gear } from './rules'

export const swarm = {
  count: 12,
  warning: 1.25,
  life: 6.65,
  interval: 0.47,
  dive: 0.58,
  damage: 24,
  radius: 54,
}
type Dummy = Point & { hp: number }
type Mark = Actor | Dummy
type Dive = { time: number; id: number; mark: Mark; point: Point }
export type Flight = { dives: Dive[]; dummies: Dummy[]; locks: Map<Mark, number> }
export function formation(m: Match, p: Point): Flight {
  const dummies: Dummy[] = []
  if (m.training)
    for (let i = 0; i < 3; i++) {
      const q = m.map.free(offset(p, 133, (TAU * i) / 3 - 0.63))
      if (dist(q, p) < gear[6].r && !dummies.some((o) => dist(q, o) < 64)) dummies.push({ ...q, hp: 80 })
    }
  return { dives: [], dummies, locks: new Map() }
}
export function patrol(p: Point, id: number, t: number) {
  const a = (id * TAU) / swarm.count + t * (id % 2 ? 0.76 : -0.6)
  const r = (id % 2 ? 0.78 : 0.45) * gear[6].r + 22 * Math.sin(2.4 * t + id)
  const pos = offset(p, r, a)
  const f = clamp(-t / swarm.warning, 0, 1) ** 2
  return {
    x: pos.x - f * (480 + id * 25),
    y: pos.y - 200 * f,
    a: angle(p, pos) + ((id % 2 ? 1 : -1) * Math.PI) / 2,
  }
}
export function diving(p: Point, d: Dive, t: number) {
  const o = patrol(p, d.id, d.time)
  const f = clamp((t - d.time) / swarm.dive, 0, 1) ** 1.6
  return {
    x: mix(o.x, d.point.x, f),
    y: mix(o.y, d.point.y, f) - Math.sin(f * Math.PI) * 36,
    a: angle(o, d.point),
    f,
  }
}
// La protección se comprueba al adquirir, durante el seguimiento y al impactar.
function exposed(m: Match, s: Strike, a: Mark) {
  return (
    a !== s.owner &&
    (!('team' in a) || !a.team || a.team !== s.owner.team) &&
    a.hp > 0 &&
    (!('flight' in a) || (a.flight === 'ground' && a.safeUntil <= m.time)) &&
    dist(a, s) <= gear[6].r &&
    !m.map.room(a) &&
    !m.strikes.some(
      (q) =>
        q.kind === 2 && q.age > 0 && dist(q, a) < gear[2].r * clamp(Math.min(q.age, 14 - q.age), 0, 1),
    )
  )
}
export function updateSwarm(m: Match, s: Strike, damage: (a: Actor, n: number) => void) {
  const f = s.flight!
  const targets: Mark[] = m.training ? f.dummies : m.actors
  if (s.count < swarm.count && s.age >= s.delay && s.age <= swarm.life - swarm.dive) {
    let pick: Mark | undefined,
      best = Infinity
    const drone = patrol(s, s.count, s.age)
    for (const a of targets) {
      if (!exposed(m, s, a)) continue
      const cost = dist(a, drone) + (f.locks.get(a) || 0) * 700
      if (cost < best) {
        best = cost
        pick = a
      }
    }
    if (pick) {
      f.dives.push({ time: s.age, id: s.count++, mark: pick, point: xy(pick.x, pick.y) })
      f.locks.set(pick, (f.locks.get(pick) || 0) + 1)
    }
    s.delay = s.age + (pick ? swarm.interval : 0.1)
  }
  for (let j = f.dives.length - 1; j >= 0; j--) {
    const d = f.dives[j],
      elapsed = s.age - d.time
    if (elapsed < swarm.dive - 0.16 && exposed(m, s, d.mark)) {
      d.point.x = d.mark.x
      d.point.y = d.mark.y
    }
    if (elapsed < swarm.dive) continue
    m.event('droneHit', d.point, swarm.radius)
    for (const a of targets) {
      const r = dist(a, d.point)
      if (r >= swarm.radius || !exposed(m, s, a) || m.map.ray(d.point, a) <= 1) continue
      const n = swarm.damage * (1 - (0.78 * r) / swarm.radius)
      if ('flight' in a) damage(a, n)
      else a.hp = Math.max(0, a.hp - n)
    }
    f.dives.splice(j, 1)
  }
  return s.age >= swarm.life || (s.count === swarm.count && !f.dives.length)
}
