import { dock, dockLayout, bases, halls, radius } from './dock'
import { blocks, crossing, level, move, within, position, field, type Vec, structures } from './sector'
import { offices } from './rooms'
export const scale = 20
export const local = (p: { x: number; y: number }) =>
  position((p.x - dock.x) / scale, 0, (p.y - dock.y) / scale)
export const flags = bases.map(local)
export const flagRadius = radius / scale
export const port = { x: 0, z: 0, w: dock.w / scale, d: dock.h / scale }
export const warehouses = halls.map((h) => ({
  ...local(h),
  w: h.w / scale,
  d: h.h / scale,
  style: h.style,
}))
export type Solid = { x: number; y: number; z: number; w: number; h: number; d: number; kind?: string }
export const cargo: Solid[] = []
dockLayout((kind, x, y, w, d) =>
  cargo.push({
    ...local({ x, y }),
    w: w / scale,
    d: d / scale,
    h: { sand: 1.02, container: 3.1, box: 2.25, wall: 4.35 }[kind],
    kind,
  }),
)
export type Surface = 'hierba' | 'metal' | 'madera' | 'cemento' | 'arena'
export const surface = (p: Vec, harbor: boolean): Surface => {
  if (harbor) return warehouses.some((w) => within(p, w)) ? 'metal' : 'cemento'
  if (offices.some((r) => within(p, r))) return p.y > 2 ? 'madera' : 'cemento'
  if (p.y > 0 && p.y < 4.4) return 'metal'
  return within(p, field) ? 'hierba' : 'cemento'
}
export const material = (o?: Solid): Surface => {
  if (!o) return 'cemento'
  if (o.kind === 'container' || o.kind === 'rail' || o.h === 2.3 || o.h === 5.9) return 'metal'
  if (['box', 'crate', 'desk', 'cabinet'].includes(o.kind || '')) return 'madera'
  if (o.kind === 'sand') return 'arena'
  return 'cemento'
}
export function arena(portMode: boolean) {
  const boxes: Solid[] = portMode ? cargo : blocks
  const solids: Solid[] = portMode ? cargo : structures
  const ray = (a: Vec, b: Vec, min = -Infinity) => {
    let t = Infinity,
      object: Solid | undefined
    const left = Math.min(a.x, b.x),
      right = Math.max(a.x, b.x),
      top = Math.min(a.z, b.z),
      bottom = Math.max(a.z, b.z)
    for (const o of boxes) {
      if (o.x > right || o.x + o.w < left || o.z > bottom || o.z + o.d < top || o.y + o.h < min) continue
      const u = crossing(a, b, o)
      if (u < t) {
        t = u
        object = o
      }
    }
    return { t, object }
  }
  function walk(p: Vec, dx: number, dz: number, lift = 0) {
    if (!portMode) {
      move(p, dx, dz, lift)
      return
    }
    for (const key of ['x', 'z'] as const) {
      const prev = p[key]
      p[key] += key === 'x' ? dx : dz
      if (!within(p, port, -0.42) || cargo.some((o) => o.h > lift + 0.15 && within(p, o, 0.42)))
        p[key] = prev
    }
  }
  function platform(p: Vec) {
    let v = 0
    for (const o of solids) {
      const h = o.y + o.h - p.y
      if (
        o.h <= 1.28 &&
        h > 0.2 &&
        h < 1.28 &&
        within(p, o, portMode ? 0.42 : 0.33) &&
        o.kind !== 'sill' &&
        o.kind !== 'rail'
      )
        v = Math.max(v, h)
    }
    return v
  }
  return { boxes, walk, ray, platform, floor: portMode ? () => 0 : level, harbor: portMode }
}
export const stadiumWorld = arena(false),
  dockWorld = arena(true)
export type World = ReturnType<typeof arena>
