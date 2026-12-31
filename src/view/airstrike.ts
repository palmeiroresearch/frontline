import { clamp, dist, mix, random, TAU, type Point } from '../core/math'
import { alongRun, halfRun, jetSpeed, run } from '../game/airstrike'
import { water } from '../game/island'
import type { Event, Strike } from '../game/model'
import { circle, glow, line, place, poly, rect, ring, surface, type Ctx } from './draw'

// Avión, sombra y texturas se rasterizan una vez, sin aleatoriedad en el núcleo del juego.
function fighter() {
  const g = surface(384, 320)
  g.translate(192, 160)
  g.scale(2, 2)
  const ink = '#111e24'
  g.lineJoin = 'round'
  for (const side of [-1, 1]) {
    g.save()
    g.scale(1, side)
    const top = side < 0
    const hull = top ? '#94a4a5' : '#6d8088'
    poly(g, ink, 41, 6, -24, 67, -45, 67, -35, 25, -61, 45, -78, 44, -61, 12, -66, 0)
    poly(g, hull, 34, 10, -25, 65, -42, 65, -32, 21, -61, 42, -74, 42, -58, 10)
    poly(g, '#445661', 25, 15, -27, 59, -38, 59, -27, 17)
    poly(g, hull, 19, 20, -19, 48, -33, 51, -28, 25)
    poly(g, '#c9d0c5', 36, 10, -25, 65, -28, 65, -10, 43)
    poly(g, '#2b3c43', -27, 25, -23, 42, -33, 48, -30, 31)
    poly(g, '#e76d30', -14, 55, -19, 60, -41, 60, -39, 55)
    line(g, '#324856', 1, -8, 31, -24, 33, -30, 50, -34, 61)
    line(g, ink, 3, -21, 66, -40, 66)
    line(g, '#b5c1bc', 1, -22, 65, -42, 65)
    for (const y of [27, 43]) {
      const x = 30 - y
      rect(g, ink, x - 17, y - 2, 31, 4)
      rect(g, '#dadccb', x - 15, y - 1.4, 28, 2)
      rect(g, '#ed8d44', x + 8, y - 1.4, 3, 2)
    }
    poly(g, ink, 28, 6, 14, 20, -53, 20, -69, 12, -69, 2)
    poly(g, hull, 26, 7, 12, 18, -53, 18, -65, 10, -65, 3)
    poly(g, '#35434c', 18, 12, 10, 17, -46, 17, -34, 13)
    poly(g, '#b5bdb2', -8, 9, -33, 15, -55, 32, -63, 31, -50, 12)
    poly(g, '#33434b', -21, 11, -53, 25, -61, 25, -45, 12)
    line(g, '#f7752a', 2, -49, 18, -61, 25)
    rect(g, ink, -71, 4, 18, 11)
    for (let k = 0; k < 4; k++) rect(g, k === 0 ? '#f1b681' : '#647481', -70 + k * 4, 4, 2, 9)
    g.restore()
  }
  poly(g, ink, 89, 0, 53, 10, 23, 12, -28, 9, -59, 5, -70, 0, -59, -5, -25, -10, 27, -12, 53, -9)
  poly(g, '#b8c5c0', 86, 0, 51, 8, 16, 10, -32, 7, -66, 0, -32, -8, 46, -9)
  poly(g, '#516572', 86, 0, 51, 8, 16, 10, -32, 7, -66, 0)
  poly(g, '#829698', -60, 0, -22, -4, 23, -5, 23, 4, -22, 4)
  poly(g, '#344852', 86, 0, 54, -7, 58, 5)
  for (const x of [-30, -24, -18]) line(g, '#e1642f', 3, x - 2, 4, x + 2, -4)
  poly(g, ink, 53, 0, 39, 7, 20, 7, 8, 0, 20, -7, 39, -7)
  poly(g, '#19404f', 50, 0, 38, 5, 21, 5, 14, 0, 21, -5, 38, -5)
  poly(g, '#74c6d1', 47, 0, 36, -4, 21, -4, 15, -1, 32, -2)
  line(g, '#bceddc', 1, 32, -4, 40, -2)
  line(g, ink, 2, 27, -7, 27, 7)
  const shadow = surface(g.canvas.width, g.canvas.height)
  shadow.drawImage(g.canvas, 0, 0)
  shadow.globalCompositeOperation = 'source-in'
  rect(shadow, '#09141888', 0, 0, 384, 320)
  return { jet: g.canvas, shadow: shadow.canvas }
}

type Swatch = [number, number, number]
const palettes: Record<string, Swatch[]> = {
  fire: [
    [49, 36, 32],
    [122, 48, 22],
    [238, 72, 12],
    [255, 157, 26],
    [255, 221, 119],
    [255, 251, 203],
  ],
  smoke: [
    [25, 28, 30],
    [44, 46, 47],
    [72, 72, 69],
    [106, 103, 95],
    [151, 144, 128],
  ],
  spray: [
    [50, 103, 121],
    [107, 178, 184],
    [191, 236, 230],
    [250, 253, 242],
  ],
}
// Campos de ruido con detalle a varias escalas. El borde irregular se desvanece
// hasta alfa cero y el sombreado interno da volumen a cada nube.
function puff(type: string, seed: number) {
  const n = 144,
    g = surface(n),
    pix = g.createImageData(n, n),
    rand = random(seed)
  const table = Float32Array.from({ length: 256 * 256 }, () => rand(-1, 1))
  function noise(x: number, y: number) {
    const i = (x | 0) + (y | 0) * 256,
      u = x % 1,
      v = y % 1
    return mix(mix(table[i], table[i + 1], u), mix(table[i + 256], table[i + 257], u), v)
  }
  const colors = palettes[type]
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        rx = 2 * u - 1,
        ry = 2 * v - 1
      let f = 0
      for (let k = 0; k < 5; k++) {
        const s = 5 << k
        f += noise(u * s, v * s) * 0.5 ** k
      }
      const density = 1 - Math.hypot(rx, ry) + f * 0.24
      const d = clamp(
        type === 'fire' ? density * 0.92 + f * 0.27 : 0.48 + f * 0.25 - (rx + ry) * 0.15,
        0,
        0.999,
      )
      const t = d * (colors.length - 1),
        i = Math.floor(t),
        off = 4 * (x + n * y)
      for (let c = 0; c < 3; c++) pix.data[off + c] = mix(colors[i][c], colors[i + 1][c], t - i)
      pix.data[off + 3] =
        255 * clamp((density - 0.17) * 4, 0, 1) * clamp((1 - rx * rx - ry * ry) * 4, 0, 1)
    }
  g.putImageData(pix, 0, 0)
  return g.canvas
}
function atlas() {
  return { ...fighter(), fire: puff('fire', 107), smoke: puff('smoke', 39), spray: puff('spray', 52) }
}
let sprites: ReturnType<typeof atlas> | undefined

export function corridor(g: Ctx, p: Point, heading: number, t: number, confirmed?: Strike) {
  place(g, p, heading)
  const color = confirmed ? '#ff6636' : '#ffdd86'
  const radius = run.radius
  const first = confirmed?.count ?? 0
  const left = alongRun(first)
  const arc = Math.acos(run.spacing / (2 * radius))
  g.beginPath()
  // Unión de los radios, incluidos los extremos y los huecos entre impactos.
  for (let i = first; i < run.count; i++)
    g.arc(
      alongRun(i),
      0,
      radius,
      i === first ? Math.PI : Math.PI + arc,
      i === run.count - 1 ? TAU : TAU - arc,
    )
  for (let i = run.count - 1; i >= first; i--)
    g.arc(alongRun(i), 0, radius, i === run.count - 1 ? 0 : arc, i === first ? Math.PI : Math.PI - arc)
  g.closePath()
  g.fillStyle = confirmed ? '#ca301b30' : '#f6aa211c'
  g.fill()
  g.strokeStyle = '#101a22a8'
  g.lineWidth = 4
  g.stroke()
  g.strokeStyle = color
  g.lineWidth = 1.8
  g.setLineDash([13, 6])
  g.lineDashOffset = -t * 28
  g.stroke()
  g.setLineDash([])
  g.globalAlpha = 0.8
  line(g, color, 1, left - 55, 0, halfRun + 55, 0)
  for (let i = first; i < run.count; i++) {
    const x = alongRun(i)
    const f = confirmed ? clamp(1 - (i * run.interval - confirmed.age) * 1.3, 0, 1) : 0
    circle(g, '#1e2225', x, 0, 5)
    circle(g, color, x, 0, 3)
    if (confirmed) ring(g, color, x, 0, 9 + 23 * (1 - f), 1.8 + f)
  }
  for (const side of [-1, 1]) {
    const y = side * 64
    for (let x = left - 62 + ((t * 85) % 63); x < halfRun + 45; x += 63) {
      line(g, color, 2.6, x - 6, y - 6, x + 1, y, x - 6, y + 6)
    }
    line(g, color, 2, halfRun + 49, side * 20, halfRun + 74, 0)
  }
  g.restore()
}

type Burst = Point & { time: number; wet: boolean; rotation: number }
type Pass = Point & { time: number; angle: number }
const fragments = Array.from({ length: 32 }, (_, i) => {
  const r = random(912 + 951 * i)
  return { x: Math.cos(i * 2.4), y: Math.sin(i * 2.4), speed: r(68, 210), lift: r(66, 184) }
})
export class AirstrikeArt {
  private bursts: Burst[] = []
  private passes: Pass[] = []
  receive(e: Event, now: number) {
    if (e.kind === 'flyby') {
      sprites ??= atlas()
      this.passes.push({ time: now, angle: e.value, x: e.x, y: e.y })
    }
    if (e.kind === 'airHit') {
      sprites ??= atlas()
      this.bursts.push({ time: now, wet: water(e), rotation: this.bursts.length * 2.4, x: e.x, y: e.y })
    }
  }
  floor(g: Ctx, t: number) {
    for (let j = this.bursts.length - 1; j >= 0; j--) {
      const b = this.bursts[j],
        age = t - b.time
      if (age > 9) {
        this.bursts.splice(j, 1)
        continue
      }
      if (b.wet) continue
      place(g, b, b.rotation)
      g.globalAlpha = 0.78 * clamp((9 - age) / 3, 0, 1)
      glow(g, '#161117', 0, 0, 86)
      for (let i = 0; i < 14; i++) {
        const p = fragments[i]
        line(g, '#20191677', 6, 0, 0, p.x * p.speed * 0.23, p.y * p.speed * 0.23)
      }
      circle(g, '#191a19b0', 0, 0, 22)
      g.restore()
    }
  }
  draw(g: Ctx, t: number, quality: number, player: Point) {
    if (!sprites) return
    for (const b of this.bursts) {
      const age = t - b.time
      if (age > 2.5) continue
      const near = dist(player, b) < 96
      g.save()
      g.translate(b.x, b.y)
      if (age < 0.52) {
        const f = age / 0.52
        g.globalAlpha = (1 - f) * 0.8
        ring(g, b.wet ? '#b7ecff' : '#ffe6b1', 0, 0, run.radius * Math.sqrt(f), 1 + 7 * (1 - f))
        glow(g, b.wet ? '#d9fbff' : '#ff7314', 0, 0, 170)
      }
      const count = [4, 8, 13][quality]
      for (let i = 0; i < count; i++) {
        const p = fragments[i],
          f = age / (b.wet ? 1.25 : 2.5)
        if (f >= 1) break
        const drift = (i ? 12 : 0) + p.speed * 0.34 * Math.sqrt(f)
        const theta = i * 2.4 + b.rotation
        const x = Math.cos(theta) * drift + f * 24,
          y = Math.sin(theta) * drift - age * 24
        const radius = (45 + 42 * f + (i % 3) * 10) * Math.min(1, age * 7 + 0.21)
        g.save()
        g.translate(x, y)
        g.rotate(theta * 0.4 + age * 0.37)
        g.globalAlpha = clamp(age * 5, 0, 0.84) * (1 - f) ** 1.3 * (near ? 0.55 : 1)
        g.drawImage(b.wet ? sprites.spray : sprites.smoke, -radius, -radius, 2 * radius, 2 * radius)
        g.restore()
      }
      if (!b.wet && age < 0.72) {
        const f = age / 0.72
        for (let i = 0; i < Math.min(7, count); i++) {
          const a = i * 2.4 + b.rotation,
            d = i === 0 ? 0 : Math.sqrt(f) * 64
          g.save()
          g.translate(Math.cos(a) * d, Math.sin(a) * d - 28 * f)
          g.rotate(a + f)
          g.globalAlpha = clamp(1.4 - f * 1.6 - (i % 3) * 0.13, 0, 1)
          const r = (78 - (i % 4) * 8) * (1 - f * f) * Math.min(0.95, 0.35 + f * 5)
          g.drawImage(sprites.fire, -r, -r, 2 * r, 2 * r)
          g.restore()
        }
        g.globalAlpha = Math.max(0, 1 - f * 4)
        glow(g, '#fffde3', 0, 0, 95)
      }
      g.globalAlpha = 1
      if (age < 1.1)
        for (let i = 0; i < [9, 21, 32][quality]; i++) {
          const p = fragments[i],
            h = age * (p.lift - 180 * age)
          if (h < 0) continue
          const d = p.speed * age,
            x = p.x * d,
            y = p.y * d - h
          line(
            g,
            b.wet ? '#cffaff' : i % 3 === 1 ? '#241c19' : '#ffb535',
            i % 3 === 1 ? 3 : 1.6,
            x,
            y,
            x - p.x * 8,
            y - p.y * 8 + 4 - age * 9,
          )
        }
      g.restore()
    }
    for (let j = this.passes.length - 1; j >= 0; j--) {
      const p = this.passes[j],
        age = t - p.time - run.warning
      if (age > 3.4) {
        this.passes.splice(j, 1)
        continue
      }
      place(g, p, p.angle)
      const x = (age + run.fall) * jetSpeed - halfRun
      g.drawImage(sprites.shadow, x - 74, -42, 190, 150)
      // La carga desciende, alcanza su sombra y detona en la posición de la simulación.
      for (let i = 0; i < run.count; i++) {
        const f = 1 + (age - i * run.interval) / run.fall
        if (f < 0 || f > 1) continue
        const y = -42 * (1 - f * f) * (i % 2 ? -1 : 1),
          u = alongRun(i)
        circle(g, '#171b1d88', u, 0, 5)
        line(g, '#fff6dab5', 1.8, u, y, u, y - 16 * (i % 2 ? -1 : 1))
        circle(g, '#272a2e', u, y, 5)
        circle(g, '#ffb654', u, y, 2.4)
      }
      g.translate(x, 0)
      for (const s of [-1, 1]) {
        const y = s * 10
        const plume = g.createLinearGradient(-208, 0, -68, 0)
        plume.addColorStop(0, '#bacfd100')
        plume.addColorStop(0.8, '#e2e7e56e')
        plume.addColorStop(1, '#fece67')
        g.fillStyle = plume
        g.fillRect(-208, y - 4, 142, 8)
        line(g, '#f0fffc55', 1.5, -224, 65 * s, -31, 65 * s)
        glow(g, '#ff8c26', -74, y, 24)
        poly(g, '#fff2ae', -68, y - 4, -101 + 6 * Math.sin(t * 56), y, -68, y + 4)
      }
      g.drawImage(sprites.jet, -96, -80, 192, 160)
      g.restore()
    }
  }
}
