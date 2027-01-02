import { rooms, rise } from './rooms'
import { stadium, pitch } from './landmarks'
// Metros desde la boca sureste del estadio de Bruma. Z aumenta hacia el sur.
export const unit = 14
const origin = { x: stadium.x + 892, z: stadium.y + stadium.h }
export const field = {
  x: (pitch.x - origin.x) / unit,
  z: (pitch.y - origin.z) / unit,
  w: pitch.w / unit,
  d: pitch.h / unit,
}
export const height = 4.4,
  mouth = 46 / unit
export const deck = { x: -7, z: -9, w: 17, d: 9 }
export const stairs = { x: 6, z: 0, w: 4, d: 8 }
export const rear = { x: -7, z: -17, w: 3.5, d: 8 }
export const car = { x: -8.3, z: 5.4 }
export const cache = { x: 2.12, z: 8.35 }
export const barriers = [
  [-12.3, 8.75],
  [-9.1, 8.75],
  [2.2, 9.4],
  [5.48, 9.4],
  [-8.9, -14.1],
  [7, -23.8],
  [-1, -29.5],
  [1.3, -5.6, height],
]

export interface Vec {
  x: number
  y: number
  z: number
}
export const position = (x: number, y: number, z: number): Vec => ({ x, y, z })
export const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
type Rect = typeof deck
export const within = (p: Vec, r: Rect, pad = 0) =>
  p.x >= r.x - pad && p.z >= r.z - pad && p.x <= r.x + r.w + pad && p.z <= r.z + r.d + pad
const solid = (x: number, y: number, z: number, w: number, h: number, d: number) => ({
  x,
  y,
  z,
  w,
  h,
  d,
})
export const bleachers = [
  [-28.5, -11.9, 20.98, 5.45],
  [-47, -11.9, 15, 5.45],
  [-43, -58, 37, 5.5],
  [-59, -49, 4, 30],
  [11, -49, 4, 30],
]
export const limits = { x: -62, z: -61, w: 82, d: 81 }
export const structures = [
  ...[-1, 1].map((k) => solid(3.08 * k - 0.09, 0, 0.33, 0.18, 1.06, 0.18)),
  solid(-7, 0, -9, 7 - mouth, 3.8, 9),
  solid(mouth, 0, -9, 10 - mouth, 3.8, 9),
  solid(-7, 3.8, -9, 17, 0.6, 9),
  solid(-5.85, height, -7.675, 4.9, 3.69, 3.35),
  ...rooms.flatMap((b) => b.parts),
  solid(-55, 0, -0.54, 48, 1, 0.48),
  solid(car.x - 2.45, 0, car.z - 1.21, 4.88, 2.3, 2.42),
  ...bleachers.map(([x, z, w, d]) => solid(x, 0, z, w, 3.9, d)),
  ...barriers.map(([x, z, y = 0]) => solid(x - 1.59, y, z - 0.38, 3.18, 1.04, 0.76)),
  ...[-15, 17].map((x) => solid(x - 0.11, 0, 1.66, 0.22, 5.9, 0.22)),
]
export const blocks = [...structures, ...rooms.flatMap((b) => b.steps)]
for (let k = 0; k < 24; k++) {
  const h = height * (1 - k / 24)
  blocks.push(
    solid(stairs.x, 0, k / 3, stairs.w, h, 1 / 3),
    solid(rear.x, 0, -9 - (k + 1) / 3, rear.w, h, 1 / 3),
  )
}
export function level(p: Vec) {
  for (const { r, ramp } of rooms) {
    if (within(p, ramp)) return rise * (1 - (p.z - ramp.z) / ramp.d)
    if (within(p, r) && p.y > rise / 2) return rise
  }
  if (within(p, stairs)) return height * (1 - p.z / 8)
  if (within(p, rear)) return (height * (p.z + 17)) / 8
  if (within(p, deck) && p.y > height / 2) return height
  return 0
}
export function move(p: Vec, dx: number, dz: number, lift = 0) {
  const q = { ...p }
  function advance(axis: 'x' | 'z', amount: number) {
    q[axis] = p[axis] + amount
    q.y = level(q)
    const ramp = within(q, stairs) || within(q, rear) || rooms.some((b) => within(q, b.ramp))
    if (
      !within(q, limits, -0.36) ||
      Math.abs(q.y - p.y) > 0.18 ||
      (ramp && p.y === 0 && q.y > 0 && axis === 'x') ||
      structures.some((o) => {
        const part = 'kind' in o ? o.kind : ''
        if (part === 'slab' && ramp) return false
        const clearance = part === 'sill' || part === 'rail' ? 0 : lift
        return (
          o.y + o.h > q.y + 0.19 + clearance &&
          o.y < q.y + 2.04 + lift &&
          within(q, o, part === 'slab' ? 0 : 0.33)
        )
      })
    ) {
      q[axis] = p[axis]
      q.y = p.y
      return
    }
    Object.assign(p, q)
  }
  advance('x', dx)
  advance('z', dz)
}
// Intersección segmento / prisma en los tres ejes. El techo también bloquea los disparos.
export function crossing(a: Vec, b: Vec, o: ReturnType<typeof solid>) {
  let enter = 0,
    end = 1
  for (const k of ['x', 'y', 'z'] as const) {
    const len = k === 'x' ? o.w : k === 'y' ? o.h : o.d,
      delta = b[k] - a[k]
    if (!delta) {
      if (a[k] < o[k] || a[k] > o[k] + len) return Infinity
      continue
    }
    const v = (o[k] - a[k]) / delta,
      u = v + len / delta
    enter = Math.max(enter, Math.min(v, u))
    end = Math.min(end, Math.max(v, u))
    if (enter > end) return Infinity
  }
  return enter
}
// El trazado de cámara omite defensas bajas. La simulación siempre usa todos los sólidos.
export function obstructed(a: Vec, b: Vec, minTop = -Infinity) {
  let t = Infinity
  for (const o of blocks) if (o.y + o.h >= minTop) t = Math.min(t, crossing(a, b, o))
  return t
}
export const eye = (p: Vec & { lift?: number; duck?: number }) =>
  position(p.x, p.y + (p.lift || 0) + 1.49 - (p.duck || 0) * 0.66, p.z)
export const along = (a: Vec, b: Vec, t: number) =>
  position(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
