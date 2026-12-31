export type Point = { x: number; y: number }
export type Box = Point & { w: number; h: number }
export const TAU = Math.PI * 2
export const xy = (x: number, y: number): Point => ({ x, y })
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const dist2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export const dist = (a: Point, b: Point) => Math.sqrt(dist2(a, b))
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
export const offset = (a: Point, d: number, r: number) =>
  xy(a.x + Math.cos(r) * d, a.y + Math.sin(r) * d)
export const inside = (a: Point, b: Box, pad = 0) =>
  a.x >= b.x - pad && a.x <= b.x + b.w + pad && a.y >= b.y - pad && a.y <= b.y + b.h + pad
export const center = (b: Box) => xy(b.x + b.w / 2, b.y + b.h / 2)
export function random(seed: number) {
  return (lo = 0, hi = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return mix(lo, hi, seed / 4294967296)
  }
}
export function pointLine(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    y = b.y - a.y,
    t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1)
  return Math.sqrt((p.x - a.x - x * t) ** 2 + (p.y - a.y - y * t) ** 2)
}
// Distancia normalizada a la primera intersección con el rectángulo.
export function trace(a: Point, b: Point, o: Box, r = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  let lo = 0,
    hi = 1
  if (!dx) {
    if (a.x < o.x - r || a.x > o.x + o.w + r) return Infinity
  } else {
    const t = (o.x - r - a.x) / dx,
      u = (o.x + o.w + r - a.x) / dx
    lo = Math.max(lo, Math.min(t, u))
    hi = Math.min(hi, Math.max(t, u))
  }
  if (!dy) {
    if (a.y < o.y - r || a.y > o.y + o.h + r) return Infinity
  } else {
    const t = (o.y - r - a.y) / dy,
      u = (o.y + o.h + r - a.y) / dy
    lo = Math.max(lo, Math.min(t, u))
    hi = Math.min(hi, Math.max(t, u))
  }
  return hi >= lo ? lo : Infinity
}
