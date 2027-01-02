import * as T from 'three'
import { flags, flagRadius, cargo, port, warehouses } from '../game/arena'
import { within } from '../game/sector'
import type { Frame } from '../game/practice'
import { Batch, paint, sheet, shade } from './geometry'
import { sign } from './interiors'
import { quality } from './options'
import { random } from '../core/math'

const cream = '#fbebca',
  ink = '#243843',
  amber = '#f9b33d',
  dark = '#4a555b'
const palette = ['#258295', '#a64635', '#e98230', '#3a667d', '#50806e', '#ceb373']
export const colors = ['#faebc7', '#59dafa', '#ff6848']
function gantry(b: Batch, x: number, z: number) {
  const paint = '#ec7428'
  for (const dx of [-6, 6]) {
    b.box(ink, x + dx, 1, z, 2, 2, 4)
    b.box(paint, x + dx, 5, z, 1.1, 8, 1.3)
    b.box(amber, x + dx, 2.6, z, 1.14, 0.87, 1.34)
    b.box(ink, x + dx, 7.4, z, 1.17, 0.19, 1.37)
    b.box(paint, x + dx * 0.77, 7.6, z, 0.56, 4, 0.85, 0, 0, Math.sign(dx) * 0.72)
  }
  b.box(ink, x, 9.1, z, 18, 0.27, 2.2)
  b.box(paint, x, 10.13, z, 18, 1.85, 2)
  for (let i = -8; i < 9; i++) b.box(amber, x + i, 11.6, z, 0.08, 1.1, 0.08)
  b.box(amber, x, 12.1, z, 16, 0.09, 0.09)
  b.box(dark, x - 3, 8.23, z + 1.2, 2.5, 2.2, 2)
  b.box('#6ea9b3', x - 3, 8.34, z + 2.23, 2.23, 1.27, 0.12)
  for (const dx of [-1, 1]) b.box(ink, x + dx, 7.2, z, 0.07, 4, 0.07)
  b.box(amber, x, 5.05, z, 3, 0.56, 1.15)
}
// Separar la decoración en parcelas permite al frustum descartar sectores completos.
class Yard extends Batch {
  private tiles = new Map<string, Batch>()
  override part(...args: Parameters<Batch['part']>) {
    const [, , x, , z, w, , d] = args
    if (w > 22 || d > 22) return super.part(...args)
    const key = Math.floor(x / 20) + ',' + Math.floor(z / 20)
    let tile = this.tiles.get(key)
    if (!tile) {
      tile = new Batch()
      this.tiles.set(key, tile)
    }
    tile.part(...args)
    return this
  }
  flush(parent: T.Group) {
    this.mesh(parent)
    for (const tile of this.tiles.values()) tile.mesh(parent)
    this.tiles.clear()
  }
}
export function portArt(parent: T.Group) {
  const rng = random(558),
    { w, d } = port,
    b = new Yard()
  // Olas de baja frecuencia en una textura teselada sobre un solo plano.
  const water = paint(512, 512, (g) => {
    g.fillStyle = '#296e7c'
    g.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 82; j++) {
      g.fillStyle = j % 4 ? '#41818e' : '#6098a4'
      g.fillRect(rng(0, 480), rng(0, 510), rng(5, 32), rng(1, 4))
    }
  })
  water.wrapS = water.wrapT = T.RepeatWrapping
  water.repeat.set(8, 7)
  const sea = new T.Mesh(new T.PlaneGeometry(285, 245), new T.MeshBasicMaterial({ map: water }))
  sea.rotation.x = -Math.PI / 2
  sea.position.set(w / 2, -1.62, d / 2)
  sea.renderOrder = 4
  parent.add(sea)
  const size = [128, 256, 512, 768, 1024][quality.textures]
  const deck = paint(size, size, (g) => {
    g.fillStyle = '#868482'
    g.fillRect(0, 0, size, size)
    for (let i = 0; i < size * size * 0.125; i++) {
      g.fillStyle = i % 2 ? '#3e393623' : '#faf4d91e'
      g.fillRect(rng() * size, rng() * size, rng(0.7, 2), rng(0.8, 1.8))
    }
    g.fillStyle = '#252d2f55'
    g.fillRect(0, 0, size, 2)
    g.fillRect(0, 0, 2, size)
  })
  deck.wrapS = deck.wrapT = T.RepeatWrapping
  deck.repeat.set(18, 12)
  const floor = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: deck }))
  floor.position.set(w / 2, 0, d / 2)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  parent.add(floor)
  b.box(dark, w / 2, -1.25, d / 2, w + 2, 2.44, d + 2)
  for (let j = 0; j < 2; j++) {
    gantry(b, 39 + j * 38, -4.2)
    for (let k = 0; k < 7; k++) {
      const a = k * 17.4 + 5
      b.box(j ? '#995135' : '#317682', a, 2.79, j ? d + 0.02 : -0.02, 9.98, 1.76, 0.08)
      for (let i = -1; i <= 1; i++)
        b.box(cream, a + i * 0.81, 2.78, j ? d - 0.04 : 0.04, 0.48, 1.36, 0.08, 0, 0, -0.4)
    }
    for (let i = 0; i < 18; i++) {
      b.box(ink, j ? w + 1.7 : -1.7, 0.1, 2 + i * 4.3, 1.6, 1.4, 1.3)
      b.barrel(amber, j ? w + 0.64 : -0.64, 4.67, 2 + i * 4.3, 0.5, 0.68, 0.5)
    }
  }
  for (const z of [46, 59]) {
    for (let k = 0; k < 90; k++) b.box('#625949', 1.2 + k * 1.27, 0.015, z, 0.28, 0.03, 2.54)
    for (const s of [-1, 1]) b.box(ink, w / 2, 0.057, z + s * 0.85, w, 0.071, 0.12)
  }
  for (const z of [12, 35.5, 44, 62]) {
    b.box(amber, w / 2, 0.013, z, w, 0.024, 0.105)
    for (let i = 0; i < 30; i++) b.box(cream, 2 + i * 3.85, 0.01, z + 0.31, 1.7, 0.02, 0.08)
  }
  for (const x of [14.9, 42, 73, w - 14.9]) {
    b.box(cream, x, 0.01, d / 2, 0.088, 0.02, d)
    for (let i = 0; i < 13; i++) b.box(cream, x + 1.23, 0.011, 2 + i * 6, 2.46, 0.022, 0.08)
  }
  for (const x of [7, w - 7]) {
    const left = x < 10
    const team = left ? '#258598' : '#bd532f'
    for (const row of [6, 26, 47, 67]) {
      // Los números de muelle y los chevrones orientan las salidas de base.
      sheet(
        parent,
        sign((left ? 'M' : 'A') + '  /  0' + (1 + Math.floor(row / 20)), team),
        x - 0.2,
        0.046,
        row,
        5.3,
        1.38,
        -Math.PI / 2,
      )
      for (const s of [-1, 1])
        for (const j of [0, 1])
          b.box(
            cream,
            x + (left ? 1 : -1) * (0.57 - j * 0.74),
            0.038,
            row + 2.6 + s * 0.53,
            0.27,
            0.018,
            1.32,
            s * (left ? -0.64 : 0.64),
          )
    }
    sheet(
      parent,
      sign(left ? 'MAREA' : 'ASCUA', ink, colors[left ? 1 : 2]),
      x,
      0.046,
      42,
      6.8,
      1.74,
      -Math.PI / 2,
    )
    for (let i = 0; i < 3; i++)
      b.box(left ? '#4ca9c0' : '#cd6744', x + i * 0.74 - 1, 0.016, 34, 0.48, 0.024, 3, 0.4)
  }
  const halls = warehouses.map((r, i) => {
    const roof = new T.Group()
    parent.add(roof)
    const upper = new Batch(),
      tint = i ? '#b45333' : '#217b89',
      x = r.x + r.w / 2,
      z = r.z + r.d / 2
    b.box('#545d5d', x, 0.006, z, r.w, 0.05, r.d)
    for (let j = 0; j < 14; j++) b.box('#434d50', r.x + j * 1.41, 0.039, z, 0.035, 0.013, r.d)
    for (const s of [-1, 1]) {
      b.box(amber, x, 0.047, z + s * 6.9, 15, 0.015, 0.11)
      b.box(amber, x + s * 7.57, 0.047, z, 0.1, 0.015, 13.88)
      for (let j = -3; j <= 3; j++)
        b.box(amber, x + j * 0.64, 0.035, z + s * 9.34, 0.31, 0.024, 1.21, 0.42)
    }
    for (const o of cargo.slice(4)) {
      if (o.kind !== 'wall' || !within(o, r, 0.02)) continue
      const a = o.x + o.w / 2,
        c = o.z + o.d / 2
      b.box(ink, a, 0.49, c, o.w, 0.98, o.d)
      b.box(tint, a, 1.04, c, o.w, 0.12, o.d)
      upper.box('#cdc8b7', a, 2.72, c, o.w, 3.25, o.d)
      upper.box(tint, a, 3.64, c, o.w + 0.04, 0.62, o.d + 0.04)
    }
    upper.box('#aeb2ad', x, 4.44, z, 19.54, 0.19, 18.03)
    for (let k = -15; k <= 15; k++) upper.box('#899494', x + k * 0.62, 4.55, z, 0.072, 0.11, 18)
    for (const s of [-1, 1]) {
      upper.box(tint, x, 4.31, z + s * 8.95, 19.65, 0.66, 0.27)
      upper.box(tint, x + s * 9.75, 4.31, z, 0.23, 0.66, 18.12)
      upper.box(ink, x + s * 5.64, 4.71, z, 2.54, 0.31, 11.4)
      for (let k = -5; k <= 5; k++) upper.box('#77abaf', x + s * 5.64, 4.87, z + k, 2.31, 0.08, 0.88)
    }
    sheet(roof, sign(i ? 'C    09' : 'A    09', tint), x, 4.67, z, 7.62, 3.5, -Math.PI / 2)
    sheet(roof, sign(i ? 'TALLERES' : 'ALMACÉN', ink), x, 4.04, z + 9.12, 5.12, 1.16)
    upper.mesh(roof)
    return { r, roof }
  })
  const label = sign('///   09', ink)
  for (const [i, o] of cargo.entries()) {
    const { w, h, d } = o,
      x = o.x + w / 2,
      z = o.z + d / 2
    if (o.kind === 'wall') {
      if (i < 4) {
        b.box(dark, x, h / 2, z, w, h, d)
        b.box(ink, x, h, z, w, 0.22, d)
        const n = Math.floor(Math.max(w, d) / 2)
        for (let k = 0; k < n; k++)
          b.box(
            k % 2 ? amber : ink,
            o.x + (w > d ? k * 2 + 1 : 0.5),
            h + 0.15,
            o.z + (d > w ? k * 2 + 1 : 0.5),
            w > d ? 2 : 0.89,
            0.1,
            d > w ? 2 : 0.89,
          )
      }
      continue
    }
    if (quality.contact) shade(parent, x, 0.058, z, w + 2.7, d + 2, 0.8)
    if (o.kind === 'container') {
      const tint = palette[(i + Math.floor(x * 0.3) + Math.floor(z * 0.41)) % palette.length],
        wide = w > d
      b.box(tint, x, h / 2, z, w, h, d)
      const n = Math.floor(Math.max(w, d) / 0.55)
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n - 0.5
        b.box(
          tint,
          x + (wide ? u * w : 0),
          h / 2,
          z + (wide ? 0 : u * d),
          wide ? 0.13 : w + 0.098,
          h + 0.085,
          wide ? d + 0.098 : 0.13,
        )
      }
      for (const y of [0.15, h - 0.1]) b.box(ink, x, y, z, w + 0.11, 0.16, d + 0.11)
      for (const a of [-1, 1])
        for (const c of [-1, 1])
          b.box(ink, x + a * (w / 2 - 0.04), 1.55, z + c * (d / 2 - 0.04), 0.16, h + 0.12, 0.16)
      sheet(parent, label, x, h + 0.07, z, 2, 0.69, -Math.PI / 2, wide ? 0 : Math.PI / 2)
      for (const v of [-0.64, 0.64])
        b.box(
          cream,
          x + (wide ? w / 2 + 0.065 : v),
          1.49,
          z + (wide ? v : d / 2 + 0.067),
          0.076,
          2.42,
          0.076,
        )
    } else if (o.kind === 'box') {
      b.box('#b08958', x, h / 2, z, w, h, d)
      for (const s of [-1, 1]) {
        b.box('#d3ae73', x + s * (w / 2 - 0.12), h / 2, z, 0.27, h + 0.09, d + 0.04)
        b.box('#d3ae73', x, h / 2, z + s * (d / 2 - 0.12), w + 0.04, h + 0.08, 0.26)
        b.box(dark, x + s * w * 0.27, h / 2, z, 0.102, h + 0.12, d + 0.13)
      }
      b.box(cream, x, h + 0.039, z, 0.6, 0.056, 0.48, 0.14)
    } else {
      const n = Math.ceil(w / 1.23)
      for (let k = 0; k < n; k++)
        for (let j = 0; j < 3; j++)
          b.barrel(
            (k + j) % 3 ? '#968665' : '#ac9d73',
            o.x + (w * (k + 0.5)) / n,
            0.17 + j * 0.33,
            z,
            w / n + 0.05,
            0.36,
            d - j * 0.07,
          )
    }
  }
  b.flush(parent)
  const targets = flags.map(({ x, z }, i) => {
    const material = new T.MeshBasicMaterial({ color: colors[0] })
    const ring = new T.Mesh(new T.RingGeometry(flagRadius - 0.13, flagRadius, 64), material)
    ring.rotation.x = -Math.PI / 2
    ring.position.set(x, 0.116, z)
    const flag = new T.Mesh(new T.BoxGeometry(1.41, 0.89, 0.05), material)
    flag.position.set(x + 0.71, 2.82, z)
    parent.add(ring, flag)
    const mast = new Batch()
    mast.barrel(ink, x, 1.73, z, 0.09, 3.4, 0.09)
    mast.barrel(ink, x, 0.15, z, 0.58, 0.25, 0.58)
    mast.mesh(parent, false)
    sheet(parent, sign('  /  ' + 'ABC'[i] + '  /  ', ink), x, 0.114, z + 1.22, 3.6, 1.03, -Math.PI / 2)
    return { flag, material }
  })
  return (f: Frame) => {
    let changed = false
    for (const { r, roof } of halls) {
      const show = !within(f.player, r, 0.62)
      if (show !== roof.visible) {
        roof.visible = show
        changed = true
      }
    }
    targets.forEach(({ flag, material }, i) => {
      const p = f.tactical!.points[i]
      material.color.set(p.contested ? '#ffbc3a' : colors[p.owner])
      flag.rotation.y = 0.16 * Math.sin(i * 2 + f.clock * 4)
      flag.position.y = 2.82 - 0.6 * p.progress
    })
    return changed
  }
}
