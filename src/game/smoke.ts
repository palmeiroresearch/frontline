import { clamp, pointLine, type Point } from '../core/math'
import { impactAt, run } from './airstrike'
import type { Strike } from './model'
import { gear } from './rules'

// La oclusión se calcula por emisor, incluso durante el despliegue escalonado.
export const screen = { warning: 1.45, interval: 0.14, life: 16, count: run.count }
export const isSmoke = (i: number) => i === 2 || i === 7
export const smokeLife = (kind: number) =>
  kind === 2 ? 14 : screen.life + (screen.count - 1) * screen.interval
export function radius(kind: number, t: number) {
  const life = kind === 2 ? 14 : screen.life
  const u = clamp(Math.min(t / (kind === 2 ? 1 : 0.74), (life - t) / 2.1), 0, 1)
  return gear[kind].r * u * (2 - u)
}
export function obscures(s: Strike, a: Point, b: Point) {
  if (!isSmoke(s.kind) || s.age <= 0) return false
  if (s.kind === 2) return pointLine(s, a, b) < radius(2, s.age)
  for (let i = 0; i < screen.count; i++) {
    const r = radius(7, s.age - i * screen.interval)
    if (r > 0 && pointLine(impactAt(s, s.angle, i), a, b) < r) return true
  }
  return false
}
