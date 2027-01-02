import { STEP } from './rules'
import { along, eye, distance, position, type Vec } from './sector'
import type { World } from './arena'
import type { Person } from './practice'
export type Charge = Vec & {
  vx: number
  vy: number
  vz: number
  age: number
  fuse: number
  kind: number
}
export type Burst = Vec & { time: number; r: number; kind: number }
export function toss(p: Person, kind: number, range: number): Charge {
  const speed = Math.max(2, Math.min(19, range)) / 0.86
  return {
    ...eye(p),
    vx: Math.sin(p.yaw) * speed,
    vz: Math.cos(p.yaw) * speed,
    vy: 4.24 + Math.sin(p.pitch) * 5,
    age: 0,
    fuse: kind === 2 ? 0.92 : 1.35,
    kind,
  }
}
export function bounce(c: Charge, w: World) {
  c.age += STEP
  if (c.age >= c.fuse) return true
  if (!c.vx && !c.vy && !c.vz) return false
  c.vy -= 14 * STEP
  const to = position(c.x + c.vx * STEP, c.y + c.vy * STEP, c.z + c.vz * STEP)
  const { t, object } = w.ray(c, to)
  if (t <= 1 || to.y < 0.12) {
    const floor = object ? object.y + object.h : 0
    if (to.y < 0.12 || (c.y >= floor - 0.005 && c.vy < 0)) {
      c.y = Math.max(0.12, to.y < 0.12 ? 0.12 : floor + 0.07)
      c.vy = Math.max(0, -c.vy * 0.24)
      c.vx *= 0.42
      c.vz *= 0.42
      if (c.vy < 0.74) c.vx = c.vy = c.vz = 0
    } else {
      const hit = along(c, to, Math.max(0, t - 0.01))
      if (object && c.y <= object.y && c.vy > 0) c.vy *= -0.38
      else if (
        object &&
        Math.min(Math.abs(hit.x - object.x), Math.abs(hit.x - object.x - object.w)) < 0.01
      )
        c.vx *= -0.43
      else c.vz *= -0.43
      Object.assign(c, hit)
    }
  } else Object.assign(c, to)
  return false
}
export function exposure(w: World, blast: Vec, p: Person, r: number) {
  const center = eye(p),
    d = distance(blast, center)
  return d >= r || w.ray(blast, center).t <= 1 ? 0 : 1 - (0.78 * d) / r
}
