import * as T from 'three'
import { barriers, car, cache } from '../game/sector'
import { Batch, shade, paint, sheet, rng } from './geometry'
const metal = '#303638',
  rubber = '#22252b',
  olive = '#666844',
  light = '#87855c'
function jeep(b: Batch, x: number, z: number) {
  const block = (X: number, Y: number, Z: number, w: number, h: number, d: number, c = olive) =>
    b.box(c, x + X, Y, z + Z, w, h, d)
  block(0, 0.52, 0, 4.65, 0.34, 2.14, metal)
  block(0, 0.9, 0, 4.51, 0.62, 2.17)
  block(0, 1.19, -0.05, 4.33, 0.04, 1.98, '#282d2a')
  block(1.62, 1.26, 0, 1.36, 0.38, 2.18)
  block(1.68, 1.49, 0, 1.32, 0.1, 1.98, light)
  for (const i of [-1, 1]) {
    block(0, 1.18, i * 1.01, 4.4, 0.36, 0.19)
    block(-1.7, 1.47, i * 1.01, 1.1, 0.46, 0.18)
    block(-0.1, 1.19, 0.52 * i, 0.8, 0.32, 0.76, '#373936')
    block(-0.49, 1.56, 0.52 * i, 0.23, 0.91, 0.74, '#373936')
    block(-0.49, 2.06, 0.52 * i, 0.23, 0.32, 0.44, metal)
    block(2.32, 1.15, i * 0.83, 0.08, 0.31, 0.27, '#fff1aa')
    block(-2.3, 1.09, i * 0.78, 0.09, 0.21, 0.36, '#ce4120')
    block(0, 0.56, i * 1.22, 1.61, 0.11, 0.24, metal)
    for (const j of [-1, 1]) {
      const tx = x + 1.48 * j,
        tz = z + i * 1.099
      b.barrel(rubber, tx, 0.578, tz, 1.18, 0.53, 1.18, 0, Math.PI / 2)
      b.barrel(metal, tx, 0.578, tz + i * 0.28, 0.75, 0.08, 0.75, 0, Math.PI / 2)
      b.barrel(olive, tx, 0.578, tz + i * 0.34, 0.53, 0.06, 0.53, 0, Math.PI / 2)
      b.barrel(rubber, tx, 0.578, tz + i * 0.38, 0.23, 0.03, 0.23, 0, Math.PI / 2)
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6
        b.box(
          '#303136',
          tx + Math.sin(a) * 0.58,
          0.58 + Math.cos(a) * 0.58,
          tz,
          0.19,
          0.093,
          0.52,
          0,
          0,
          -a,
        )
      }
      block(j * 1.48, 1.25, i * 1.17, 1.32, 0.16, 0.53, olive)
    }
    for (const u of [-1.3, 0.97]) block(u, 1.86, i * 0.96, 0.098, 1.16, 0.119, metal)
    block(-0.18, 2.44, i * 0.96, 2.38, 0.107, 0.119, metal)
    b.box(metal, x - 1.76, 1.91, z + i * 0.96, 0.11, 1.32, 0.1, 0, 0, -0.73)
  }
  for (const u of [-1.3, 0.97]) block(u, 2.44, 0, 0.12, 0.107, 2, metal)
  block(0.97, 1.99, 0, 0.06, 0.8, 1.8, '#415a5e')
  block(-2.16, 1.36, 0, 0.19, 0.63, 2)
  block(2.39, 0.66, 0, 0.24, 0.24, 2.5, metal)
  for (let k = 0; k < 7; k++) block(2.315, 1, -0.49 + k * 0.163, 0.05, 0.45, 0.083, metal)
  b.barrel(rubber, x - 2.48, 1.42, z, 1.07, 0.48, 1.07, 0, 0, Math.PI / 2)
  b.barrel(olive, x - 2.73, 1.42, z, 0.59, 0.11, 0.59, 0, 0, Math.PI / 2)
}
export function supply(b: Batch, x: number, z: number, y = 0) {
  b.box('#685732', x, y + 0.39, z, 1.47, 0.75, 0.96)
  b.box('#9e8447', x, y + 0.79, z, 1.5, 0.19, 0.98)
  for (const i of [-1, 1]) {
    b.box(metal, x + 0.5 * i, y + 0.45, z, 0.12, 0.91, 1)
    b.box('#fd9c3c', x + 0.5 * i, y + 0.58, z + 0.51, 0.12, 0.18, 0.025)
    b.box('#453927', x + 0.748 * i, y + 0.44, z, 0.021, 0.15, 0.33)
  }
  b.box('#ffb561', x, y + 0.488, z + 0.486, 0.46, 0.041, 0.03)
}
export function props(root: T.Group, top: T.Group) {
  const b = new Batch(),
    up = new Batch()
  jeep(b, car.x, car.z)
  shade(root, car.x, 0, car.z, 7.8, 4.7, 0.92)
  const loot = new T.Group()
  root.add(loot)
  const bin = new Batch()
  supply(bin, cache.x, cache.z)
  bin.mesh(loot)
  shade(loot, cache.x, 0, cache.z, 2.8, 1.76)
  for (const [x, z, y = 0] of barriers) {
    const o = y ? up : b
    o.box('#98948b', x, y + 0.17, z, 3.18, 0.34, 0.76)
    o.box('#c6bdb0', x, y + 0.65, z, 3.14, 0.74, 0.4)
    o.box('#ded9ca', x, y + 1.03, z, 3.13, 0.04, 0.41)
    for (const i of [-1, 1]) {
      o.box('#595650', x + i * 0.81, y + 0.095, z, 0.34, 0.17, 0.78)
      for (const k of [-1, 0, 1])
        o.box('#ec631c', x + k * 0.87, y + 0.66, z + i * 0.204, 0.294, 0.77, 0.019, 0, 0, -0.46)
    }
    shade(y ? top : root, x, y, z, 5.2, 1.94)
  }
  for (let i = 0; i < 5; i++) {
    b.box('#e1c359', i * 0.4 - 1.82, 0.013, 8.94, 0.138, 0.018, 1.1, -0.36)
  }
  for (const x of [-15, 17]) {
    b.box('#46484a', x, 2.95, 1.77, 0.13, 5.9, 0.13)
    b.box('#494849', x, 0.54, 1.77, 0.27, 1.1, 0.27)
    b.box('#41424b', x, 5.82, 2.55, 0.13, 0.112, 1.72)
    b.box('#263039', x, 5.75, 3.26, 0.38, 0.21, 1.3)
    b.box('#fff1c9', x, 5.63, 3.26, 0.31, 0.057, 1.13)
  }
  for (let i = 0; i < 100; i++) {
    const x = rng(-25, 25),
      z = rng(1, 17)
    b.box(rng() < 0.6 ? '#bea579' : '#867562', x, 0.029, z, rng(0.03, 0.14), 0.017, 0.055, rng(0, 5))
  }
  const arrow = paint(192, 256, (g) => {
    g.fillStyle = '#e2dbcb'
    g.beginPath()
    g.moveTo(95, 0)
    g.lineTo(188, 126)
    g.lineTo(124, 126)
    g.lineTo(124, 256)
    g.lineTo(66, 256)
    g.lineTo(66, 126)
    g.lineTo(0, 126)
    g.fill()
  })
  sheet(root, arrow, 0, 0.031, 3.6, 1.4, 1.96, -Math.PI / 2)
  sheet(root, arrow, 8, 0.032, 8.94, 1.3, 1.6, -Math.PI / 2)
  b.mesh(root)
  up.mesh(top)
  return loot
}
