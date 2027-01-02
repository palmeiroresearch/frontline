// Geometría en metros compartida por colisión, balística y dibujo.
export type Part = {
  x: number
  y: number
  z: number
  w: number
  d: number
  h: number
  kind: string
  storey: number
}
export const rise = 3.45
export const offices = [
  { x: 11.74, z: -10.93, w: 7.22, d: 10.86 },
  { x: -62.61, z: -10.93, w: 7.22, d: 10.86 },
]
export const rooms = offices.map((r, index) => {
  const parts: Part[] = []
  const add = (
    kind: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    storey = 0,
  ) => {
    parts.push({ kind, x: x + r.x, y, z: z + r.z, w, d, h, storey })
  }
  // La escalera sube hacia el norte. Descansillos con acceso por el lado oeste.
  const ramp = { x: r.x + 4.8, z: r.z + 1.8, w: 2.05, d: 6.6 }
  for (let floor = 0; floor < 2; floor++) {
    const y = floor * rise
    const wall = (x: number, z: number, w: number, d: number) => add('wall', x, y, z, w, rise, d, floor)
    // Huecos reales, con antepechos y dinteles.
    const window = (x: number, z: number, w: number, d: number) => {
      add('sill', x, y, z, w, 1.04, d, floor)
      add('lintel', x, y + 2.35, z, w, 1.1, d, floor)
    }
    for (const z of [0, r.d - 0.18]) {
      wall(0, z, 1.05, 0.18)
      if (floor) window(1.05, z, 1.65, 0.18)
      else add('lintel', 1.05, 2.55, z, 1.65, 0.9, 0.18)
      wall(2.7, z, 1.33, 0.18)
      window(4.03, z, 2.35, 0.18)
      wall(6.38, z, 0.84, 0.18)
    }
    for (const x of [0, r.w - 0.18]) {
      wall(x, 0.18, 0.18, 2.9)
      window(x, 3.08, 0.18, 2.55)
      wall(x, 5.63, 0.18, 5.05)
    }
    wall(0.18, 5.95, 1.62, 0.15)
    wall(3.62, 5.95, 1.18, 0.15)
    add('desk', 0.26, y, 3.31, 0.79, 0.85, 1.82, floor)
    add('cabinet', 0.46, y, 0.34, 1.05, 1.82, 0.55, floor)
    add('crate', 3.34, y, 7.34, 0.84, 0.91, 0.85, floor)
  }
  // Forjado dividido en tres piezas para dejar libre toda la caja de escalera.
  add('slab', 0, rise - 0.18, 0, 4.8, 0.18, r.d, 1)
  add('slab', 4.8, rise - 0.18, 0, 2.42, 0.18, 1.8, 1)
  add('slab', 4.8, rise - 0.18, 8.4, 2.42, 0.18, 2.46, 1)
  add('rail', 4.66, rise, 2.1, 0.14, 0.97, 6.3, 1)
  add('rail', 4.8, rise, 8.4, 2.24, 0.97, 0.12, 1)
  add('roof', -0.12, rise * 2, -0.12, 7.46, 0.26, 11.1, 2)
  const steps = Array.from({ length: 22 }, (_, i) => ({
    x: ramp.x,
    y: 0,
    z: ramp.z + i * 0.3,
    w: 2.24,
    h: rise * (1 - i / 22),
    d: 0.3,
    kind: 'stair',
    storey: 0,
  }))
  return { r, ramp, parts, steps, index }
})
