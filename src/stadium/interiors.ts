import { Group } from 'three'
import { Batch, paint, sheet } from './geometry'
import { within, type Vec } from '../game/sector'
import { rooms, rise } from '../game/rooms'

const ink = '#283742',
  trim = '#536c75',
  chalk = '#e7dfcc',
  orange = '#e86b25'
export function sign(label: string, background: string, color = chalk) {
  return paint(384, 96, (g) => {
    g.fillStyle = background
    g.fillRect(0, 0, 384, 96)
    g.fillStyle = color
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 68px sans-serif'
    g.fillText(label, 192, 52, 356)
  })
}
// El perímetro bajo siempre queda visible. Solo se retira la parte alta de la planta ocupada.
export function officesArt(parent: Group) {
  const cuts = rooms.map(({ r, parts, steps, index }) => {
    const root = new Group()
    parent.add(root)
    root.position.set(r.x, 0, r.z)
    const slab = new Group(),
      roof = new Group(),
      low = new Group(),
      high = new Group()
    root.add(slab, roof, low)
    slab.add(high)
    const groups = [root, low, slab, high, roof]
    const [base, lower, upper, tall, top] = groups.map(() => new Batch())
    const accent = index ? '#218396' : orange
    for (const p of parts) {
      const x = p.x - r.x + p.w / 2,
        z = p.z - r.z + p.d / 2,
        y = p.y,
        w = p.w,
        d = p.d,
        h = p.h
      const b = p.storey ? upper : base,
        head = p.storey ? tall : lower
      switch (p.kind) {
        case 'roof':
          top.box(chalk, x, y + h / 2, z, w, h, d)
          break
        case 'slab':
          b.box('#aa8767', x, y + h / 2, z, w, h, d)
          break
        case 'wall':
        case 'sill':
          b.box(trim, x, y + 0.42, z, w, 0.84, d)
          b.box(chalk, x, y + 0.94, z, w, 0.2, d)
          if (h > 1.05) head.box('#cfcbc0', x, y + 1.04 + (h - 1.04) / 2, z, w, h - 1.04, d)
          break
        case 'lintel':
          head.box('#bebbb1', x, y + h / 2, z, w, h, d)
          break
        case 'rail':
          b.box(ink, x, y + h, z, w, 0.09, d)
          for (let j = -2; j <= 2; j++)
            b.box(
              ink,
              x + (w > 0.2 ? (w * j) / 4 : 0),
              y + h * 0.5,
              z + (d > 0.2 ? (d * j) / 4 : 0),
              0.074,
              h,
              0.074,
            )
          break
        case 'crate':
          b.box('#bd8d50', x, y + 0.45, z, w, 0.9, d)
          for (const a of [-0.25, 0.25]) b.box(ink, x + a, y + 0.46, z, 0.058, 0.92, d + 0.02)
          break
        case 'cabinet':
          b.box(ink, x, y + 0.91, z, w, 1.82, d)
          for (const a of [-0.25, 0.25]) {
            b.box('#799399', x + a, y + 0.92, z + 0.27, 0.47, 1.72, 0.06)
            for (let i = 0; i < 4; i++)
              b.box(ink, x + a, y + 1.59 - i * 0.06, z + 0.31, 0.27, 0.023, 0.01)
          }
          break
        case 'desk':
          b.box(trim, x, y + 0.41, z, w - 0.12, 0.82, d - 0.1)
          b.box('#e7c288', x, y + 0.83, z, w, 0.1, d)
          b.box(ink, x - 0.2, y + 1.13, z, 0.075, 0.49, 0.86)
          b.box('#479bb2', x - 0.155, y + 1.16, z, 0.036, 0.39, 0.77)
          b.box(ink, x + 0.12, y + 0.9, z, 0.22, 0.035, 0.56)
          b.box(chalk, x + 0.02, y + 0.897, z + 0.57, 0.35, 0.03, 0.25, 0.2)
      }
    }
    for (const s of steps) {
      const z = s.z - r.z + 0.15
      base.box('#939690', 5.92, s.h / 2, z, 2.24, s.h, 0.3)
      base.box('#f2be50', 5.92, s.h + 0.008, z + 0.125, 2.24, 0.018, 0.05)
    }
    for (const n of [0, 1]) {
      const y = n * rise,
        b = n ? upper : base,
        head = n ? tall : lower
      if (!n) b.box('#b5aea1', 3.61, 0.025, 5.43, 7.2, 0.05, 10.86)
      for (let j = 0; j < 18; j++) {
        const z = 0.3 + 0.6 * j,
          w = n && z > 1.8 && z < 8.4 ? 4.79 : 7.21
        b.box(n ? '#89684b' : '#94958c', w / 2, y + (n ? 0.012 : 0.055), z, w, 0.012, 0.022)
      }
      for (const z of [0, 10.86]) {
        head.box(accent, 3.61, y + 3.16, z, 7.35, 0.43, 0.27)
        if (!n) for (const x of [1.02, 2.73]) head.box(accent, x, 1.28, z, 0.12, 2.56, 0.25)
      }
      head.box(accent, 7.21, y + 3.16, 5.43, 0.21, 0.43, 10.86)
      const label = sign(n ? '02   /   OPS' : index ? 'OESTE  /  01' : 'ESTE   /   01', ink)
      sheet(n ? high : low, label, 1.88, y + 2.91, 11.01, 2.59, 0.65)
      sheet(
        n ? slab : root,
        sign(n ? '02    ↑' : '01    ↑', trim),
        2.18,
        y + 0.075,
        7.87,
        2.21,
        0.67,
        -Math.PI / 2,
      )
      for (const x of [0.6, 3.68, 6.8]) b.box(accent, x, y + 0.51, 10.87, 0.17, 0.94, 0.06)
    }
    for (const x of [1.41, 5.7]) {
      top.box(trim, x, 7.56, 4.14, 1.62, 0.82, 1.8)
      for (let j = 0; j < 7; j++) top.box(ink, x, 8, 3.54 + j * 0.2, 1.33, 0.07, 0.11)
    }
    for (let i = 0; i < 3; i++) top.box(accent, 2.43 + i * 0.69, 7.18, 8, 0.44, 0.04, 2.27, 0.37)
    ;[base, lower, upper, tall, top].forEach((b, i) => b.mesh(groups[i]))
    return (p: Vec) => {
      const inside = within(p, r, 0.03),
        above = p.y > rise - 0.58
      const changed = roof.visible === inside || slab.visible !== (!inside || above)
      roof.visible = !inside
      slab.visible = !inside || above
      low.visible = !inside || above
      high.visible = !inside
      return changed
    }
  })
  return (p: Vec) => cuts.map((c) => c(p)).some(Boolean)
}
