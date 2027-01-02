import * as T from 'three'
import { field } from '../game/sector'
import { Batch, paint, rng } from './geometry'
export function ground(root: T.Group, texture: number) {
  const t = paint(texture, texture, (g) => {
    g.scale(texture / 1536, texture / 1536)
    g.fillStyle = '#62636a'
    g.fillRect(0, 0, 1536, 1536)
    for (let i = 0; i < 1200; i++) {
      g.fillStyle = rng() < 0.5 ? '#eaf1f905' : '#19151007'
      g.fillRect(rng(0, 1536), rng(0, 1536), rng(4, 110), rng(2, 80))
    }
    for (let i = 0; i < texture * 42; i++) {
      g.fillStyle = rng() < 0.5 ? '#eaf1f92a' : '#19151030'
      g.fillRect(rng(0, 1536), rng(0, 1536), rng(0.5, 2.6), rng(0.4, 2.2))
    }
    for (let i = 0; i < 8; i++) {
      let x = rng(0, 1536),
        z = rng(0, 1536)
      g.strokeStyle = '#2e303446'
      g.lineWidth = 1.6
      g.beginPath()
      g.moveTo(x, z)
      for (let j = 0; j < 25; j++) {
        x += rng(-3, 10)
        z += rng(-8, 11)
        g.lineTo(x, z)
      }
      g.stroke()
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(7, 7)
  const asphalt = new T.Mesh(new T.PlaneGeometry(225, 225), new T.MeshLambertMaterial({ map: t }))
  asphalt.receiveShadow = true
  asphalt.rotation.x = -Math.PI / 2
  root.add(asphalt)
  const b = new Batch(),
    white = '#e8e4d5'
  const { x, z, w, d } = field
  b.box('#557a32', x + w / 2, 0, z + d / 2, w + 4, 0.06, d + 4)
  for (let i = 0; i < 16; i++)
    b.box(i % 2 ? '#699345' : '#5f863c', x + (w / 16) * (i + 0.5), 0.042, z + d / 2, w / 16, 0.02, d + 2)
  const line = (a: number, c: number, u: number, v: number) =>
    b.box(white, x + a, 0.074, z + c, u, 0.016, v)
  for (const k of [0, 1]) {
    line(w / 2, k * d, w, 0.11)
    line(k * w, d / 2, 0.11, d)
    for (const [depth, width] of [
      [10.5, 22],
      [3.8, 11],
    ]) {
      line(k ? w - depth : depth, d / 2, 0.11, width)
      for (const n of [-1, 1]) line(k ? w - depth / 2 : depth / 2, d / 2 + (n * width) / 2, depth, 0.11)
    }
    const gx = x + k * w,
      cz = z + d / 2,
      back = k ? 1 : -1
    for (const sign of [-1, 1]) {
      b.barrel(white, gx, 1.25, cz + 3.6 * sign, 0.16, 2.5, 0.16)
      b.box(white, gx + back * 0.9, 0.13, cz + 3.6 * sign, 1.8, 0.09, 0.09)
      b.box(white, gx + back * 1.55, 1.3, cz + 3.6 * sign, 0.06, 2.45, 0.06, 0, 0, 0.25 * back)
    }
    b.box(white, gx, 2.47, cz, 0.13, 0.13, 7.32)
    for (let j = -18; j <= 18; j++)
      b.box('#d4e1dc', gx + back * 1.55, 1.3, cz + j * 0.2, 0.019, 2.45, 0.019, 0, 0, 0.25 * back)
    for (let j = 0; j < 13; j++)
      b.box('#d4e1dc', gx + back * (1.85 - j * 0.05), 0.13 + j * 0.19, cz, 0.018, 0.018, 7.2)
  }
  line(w / 2, d / 2, 0.11, d)
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30
    b.box(white, x + w / 2 + 6 * Math.sin(a), 0.074, z + d / 2 + 6 * Math.cos(a), 0.67, 0.019, 0.11, a)
  }
  for (let i = -10; i < 11; i++) b.box('#f5e9ca', i * 5, 0.009, 13.8, 2.5, 0.01, 0.13)
  for (const y of [10.6, 17]) b.box('#dfd4b6', 0, 0.009, y, 105, 0.012, 0.1)
  for (let i = -12; i < 13; i++) b.box('#d6d5c7', 3 * i, 0.01, 20, 0.105, 0.011, 5)
  for (let i = -5; i <= 5; i++) b.box('#ddd8c6', 13.9, 0.01, 13.8 + i * 0.6, 2.55, 0.011, 0.32)
  for (let i = -19; i < 20; i++) {
    b.box('#beb8ab', i * 2.04, 0.049, 1.06, 2.02, 0.1, 2.1)
    b.box('#d7d1c4', i * 2.04, 0.084, 2.14, 2.02, 0.17, 0.2)
    b.box('#bbb5a7', i * 2.04, 0.05, 23.2, 2.01, 0.12, 2.2)
  }
  b.mesh(root, false)
}
