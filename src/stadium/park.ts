import * as T from 'three'
import { quality } from './options'
import { Batch, paint, sheet, rng, shade } from './geometry'
import { bleachers, deck, stairs, rear, height as H, mouth } from '../game/sector'
const iron = '#34404a',
  orange = '#f6681c',
  white = '#e4dfce',
  stone = '#aaa397'
function railing(b: Batch, x: number, y: number, z: number, dx: number, dz: number, fall = 0) {
  const n = Math.ceil(Math.hypot(dx, dz) / 2)
  for (let j = 0; j <= n; j++)
    b.box(iron, x + (dx * j) / n, y + 0.54 - (fall * j) / n, z + (dz * j) / n, 0.069, 1.08, 0.069)
  for (const h of [0.48, 1.07])
    b.box(
      iron,
      x + dx / 2,
      y + h - fall / 2,
      z + dz / 2,
      Math.hypot(dx, dz, fall) + 0.06,
      0.068,
      0.072,
      -Math.atan2(dz, dx),
      0,
      -Math.atan2(fall, Math.hypot(dx, dz)),
    )
}
function steps(b: Batch, x: number, z: number, w: number, d: number, sign = 1) {
  for (let i = 0; i < 24; i++) {
    const h = H * (1 - i / 24),
      a = z + (sign * d * (i + 0.5)) / 24
    b.box('#b6afa2', x + w / 2, h / 2, a, w, h, d / 24)
    b.box('#dad3c0', x + w / 2, h, a, w, 0.02, 0.07)
  }
  for (const a of [x + 0.085, x + w - 0.085]) railing(b, a, H, z, 0, d * sign, H)
}
export function stadium(root: T.Group) {
  const deckGroup = new T.Group()
  root.add(deckGroup)
  const b = new Batch(),
    top = new Batch(),
    bottom = new Batch()
  b.box('#6f7375', 1.5, 0.02, -4, 17, 0.04, 8)
  for (const [x, r] of [
    [-7, -mouth],
    [mouth, 10],
  ]) {
    const w = r - x
    bottom.box('#aaa298', x + w / 2, 2, -4.5, w, 4, 9)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 2; i++)
        bottom.box('#c0b7aa', x + (w / 4) * (j + 0.5), 1 + 2 * i, 0.012, w / 4 - 0.019, 1.98, 0.07)
    bottom.box('#777974', x + w / 2, 0.17, 0.04, w, 0.34, 0.095)
  }
  top.box(stone, 1.5, H - 0.3, -4.5, deck.w, 0.6, deck.d)
  top.box('#68655f', 1.5, H - 0.58, 0.013, 17, 0.055, 0.08)
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 6; j++)
      top.box('#c9c1b3', -7 + (i + 0.5) * 1.7, H - 0.017, -(j + 0.5) * 1.5, 1.685, 0.05, 1.482)
  top.box(orange, 0, H - 0.33, 0.12, 7, 0.72, 0.26)
  for (const z of [-0.5, -3.9, -7.4]) {
    top.box('#262e33', 0, H - 0.72, z, 6.6, 0.26, 0.28)
    top.box('#ffefb3', 0, H - 0.86, z, 2, 0.07, 0.18)
  }
  for (const k of [-1, 1]) {
    bottom.box('#334147', 3.08 * k, 0.54, 0.42, 0.18, 1.02, 0.18)
    bottom.box('#ffc251', 3.08 * k, 0.91, 0.42, 0.195, 0.18, 0.195)
  }
  const facade = new T.Group()
  root.add(facade)
  const number = paint(512, 512, (g) => {
    g.fillStyle = '#fff7db'
    g.font = '700 383px sans-serif'
    g.textAlign = 'center'
    g.fillText('09', 256, 388)
    g.clearRect(0, 265, 512, 7)
  })
  sheet(facade, number, 4.49, 2.15, 0.07, 2.29, 3.1)
  for (let i = 0; i < 3; i++)
    bottom.box(orange, -5.19 + i * 0.51, 2.08, 0.065, 0.36, 1.42, 0.045, 0, 0, -0.36)
  steps(b, stairs.x, 0, stairs.w, stairs.d)
  steps(b, rear.x, -9, rear.w, rear.d, -1)
  railing(top, -7, H, -0.13, 13, 0)
  railing(top, -7, H, -0.13, 0, -8.8)
  railing(top, 9.92, H, -0.13, 0, -8.8)
  railing(top, -3.46, H, -8.92, 13.44, 0)
  for (const x of [-5.7, -1.4, 4.8]) {
    top.box(iron, x, H + 1.8, -0.37, 0.07, 3.6, 0.07)
    top.box(orange, x + 0.43, H + 2.24, -0.36, 0.84, 2.63, 0.063)
    for (let k = 0; k < 3; k++)
      top.box(white, x + 0.24 + k * 0.178, H + 1.69, -0.32, 0.128, 0.49, 0.02, 0, 0, -0.36)
  }
  top.box('#b4aca1', -3.4, H + 1.67, -6, 4.9, 3.34, 3.35)
  top.box(orange, -3.4, H + 2.84, -6, 5, 0.32, 3.49)
  top.box('#e3ddcc', -3.4, H + 3.35, -6, 5.22, 0.23, 3.7)
  top.box(iron, -4.64, H + 1.18, -4.3, 1.26, 2.38, 0.13)
  top.box('#3c5962', -2.45, H + 1.67, -4.29, 2.12, 1.13, 0.15)
  for (const x of [-4.44, -2.46]) {
    top.box('#a49e91', x, H + 3.84, -6, 1.33, 0.86, 1.44)
    for (let k = 0; k < 8; k++) top.box('#484b4b', x, H + 4.28, -6.51 + k * 0.14, 1.18, 0.035, 0.076)
  }

  const seating = new T.Group()
  root.add(seating)
  const seats = new Batch()
  for (const [ox, oz, width, depth] of bleachers) {
    const wide = width > depth,
      span = wide ? width : depth
    const sign = (wide ? oz < -40 : ox < 0) ? -1 : 1
    const center = wide ? oz + depth / 2 : ox + width / 2
    for (let j = 0; j < 5; j++) {
      const a = center + (j - 2) * 1.076 * sign,
        y = 0.52 + j * 0.49
      b.box(
        '#b7b1aa',
        wide ? ox + width / 2 : a,
        y / 2,
        wide ? a : oz + depth / 2,
        wide ? width : 1.08,
        y,
        wide ? 1.08 : depth,
      )
      if (!quality.seats) {
        b.box(
          '#1e6b82',
          wide ? ox + width / 2 : a,
          y + 0.23,
          wide ? a : oz + depth / 2,
          wide ? width - 0.4 : 0.7,
          0.43,
          wide ? 0.7 : depth - 0.4,
        )
        continue
      }
      for (let i = 0; i < Math.floor(span / 0.84); i++)
        if (i % 9 !== 0) {
          const x = wide ? ox + 0.4 + 0.84 * i : a,
            z = wide ? a : oz + 0.4 + 0.84 * i
          seats.box(j === 0 ? '#0c5566' : '#18758c', x, y + 0.41, z, 0.694, 0.23, 0.68)
          seats.box(
            '#226787',
            x + (wide ? 0 : 0.31 * sign),
            y + 0.68,
            z + (wide ? 0.31 * sign : 0),
            wide ? 0.695 : 0.16,
            0.76,
            wide ? 0.16 : 0.695,
            wide ? 0 : Math.PI / 2,
            sign * 0.11,
          )
          seats.box(iron, x, y + 0.205, z, 0.44, 0.41, 0.45)
        }
    }
  }
  seats.mesh(seating)
  const lights = new T.Group()
  root.add(lights)
  for (const side of [-1, 1]) {
    for (const z of [-1, -4.4, -7.8]) {
      const lamp = paint(64, 64, (g) => {
        const d = g.createRadialGradient(32, 32, 0, 32, 32, 32)
        d.addColorStop(0, '#ffbd5277')
        d.addColorStop(1, '#f0ad3a00')
        g.fillStyle = d
        g.fillRect(0, 0, 64, 64)
      })
      sheet(lights, lamp, 2.41 * side, 0.057, z, 3.45, 4.4, -Math.PI / 2, 0, false)
      b.box('#fbd887', 3.204 * side, 0.25, z, 0.13, 0.3, 0.58)
    }
    for (const z of [-1.95, -6.2]) b.box('#f79a29', 3.21 * side, 0.06, z, 0.14, 0.02, 3.78)
  }
  for (let i = 0; i < 29; i++) {
    const x = -7.84 - 1.7 * i
    b.box(stone, x, 0.49, -0.3, 1.69, 0.98, 0.48)
  }
  railing(b, -7, 0.98, -0.3, -48, 0)
  for (const x of [-9, 9]) shade(root, x, 0, -1, 6, 8)
  bottom.mesh(facade)
  b.mesh(root)
  top.mesh(deckGroup)
  return { deckGroup, facade, lights, seating }
}
export function trees(root: T.Group, n: number) {
  const b = new Batch()
  for (let i = 0; i < n; i++) {
    const x = rng(-90, 49),
      z = rng(-88, 48)
    if (x < 23 && x > -65 && z > -64 && z < 23) continue
    const h = rng(4, 10)
    b.barrel('#705239', x, h * 0.24, z, 0.45, h * 0.48, 0.45)
    for (let k = 0; k < 3; k++)
      b.cone(
        ['#315747', '#3f694f', '#598050'][k],
        x,
        h * (0.43 + k * 0.19),
        z,
        h * (0.61 - k * 0.11),
        h * 0.49,
        h * (0.61 - k * 0.11),
        rng(0, 3),
      )
  }
  b.mesh(root)
}

export function perimeter(root: T.Group) {
  const b = new Batch()
  for (let i = -16; i <= 16; i++) {
    const x = -21 + i * 2.56,
      z = -20.5 + i * 2.53
    for (const end of [-61.5, 20.65]) {
      b.box('#a09888', x, 0.52, end, 2.54, 1.05, 0.56)
      for (const sign of [-1, 1])
        if (i % 3 === 0) b.box('#f76e24', x, 0.58, end + sign * 0.289, 1, 0.44, 0.024)
    }
    for (const end of [-62.65, 20.65]) b.box('#999792', end, 0.5, z, 0.53, 1, 2.51)
  }
  for (const x of [-62.65, 20.65]) railing(b, x, 1, -62, 0, 70)
  railing(b, -62, 1, -61.5, 82, 0)
  for (let i = 0; i < 12; i++) {
    const x = -53 + i * 6
    b.box('#aaa49a', x, 2.7, -64, 5.99, 5.4, 3)
    b.box(orange, x, 4.9, -62.42, 5.99, 0.37, 0.3)
    b.box('#514e49', x, 2, -62.42, 4, 4, 0.29)
  }
  for (const x of [-59, 15.35]) {
    b.box('#b0a99b', x, 1.9, -5.5, 7.22, 3.8, 10.86)
    b.box('#e97429', x, 3.4, -0.041, 7.25, 0.44, 0.2)
    b.box('#d8d5c4', x, 3.89, -5.5, 7.47, 0.22, 11.24)
    b.box('#50595a', x - 0.4, 1.41, 0.001, 2, 2.83, 0.12)
    for (const j of [-1, 1]) {
      b.box('#908d88', x + j * 1.7, 4.37, -3.9, 1.7, 0.82, 1.67)
      for (let k = 0; k < 6; k++) b.box(iron, x + j * 1.7, 4.807, -4.46 + 0.22 * k, 1.35, 0.06, 0.104)
    }
  }
  b.mesh(root)
  const grass = new Batch()
  for (let i = 0; i < 35; i++) {
    const x = rng(-18, 19),
      z = i % 2 ? 0.08 : -0.84
    if (x > -7 && x < 11) continue
    for (let j = 0; j < 6; j++)
      grass.cone(
        j % 2 ? '#879448' : '#677f41',
        x + rng(-0.29, 0.29),
        0.217,
        z,
        0.105,
        rng(0.21, 0.48),
        0.109,
        0,
        0,
        rng(-0.76, 0.78),
      )
  }
  grass.mesh(root, false)
}
