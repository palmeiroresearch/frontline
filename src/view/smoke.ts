import { clamp, dist, random, TAU, type Point } from '../core/math'
import { alongRun, halfRun, impactAt } from '../game/airstrike'
import type { Strike } from '../game/model'
import { gear } from '../game/rules'
import { radius, screen } from '../game/smoke'
import { circle, line, place, ring, surface, type Ctx } from './draw'
import { drone } from './swarm'

// Textura de densidad con ruido a cinco escalas y luz del noroeste.
// Se genera una sola vez. Cada nube reutiliza la misma textura a varias escalas.
function billow(seed: number) {
  const n = 160,
    g = surface(n),
    pixels = g.createImageData(n, n),
    rng = random(seed)
  const field = new Float32Array(n * n)
  for (let j = 0; j < 5; j++) {
    const cells = 5 << j,
      stride = cells + 1
    const values = Float32Array.from({ length: stride * stride }, () => rng(-1, 1))
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x * cells) / n,
          v = (y * cells) / n,
          ix = Math.floor(u),
          iy = Math.floor(v),
          k = ix + iy * stride
        let a = u - ix,
          b = v - iy
        a = a * a * (3 - 2 * a)
        b = b * b * (3 - 2 * b)
        field[x + y * n] +=
          ((1 - b) * (values[k] * (1 - a) + values[k + 1] * a) +
            b * (values[k + stride] * (1 - a) + values[k + stride + 1] * a)) *
          0.56 ** j
      }
  }
  for (let y = 1; y < n - 1; y++)
    for (let x = 1; x < n - 1; x++) {
      const i = x + y * n,
        k = i * 4,
        dx = (x / n) * 2 - 1,
        dy = (y / n) * 2 - 1,
        d = Math.sqrt(dx * dx + dy * dy)
      const density = clamp((0.86 - d + 0.15 * field[i]) * 3, 0, 1) * clamp((1 - d) * 7, 0, 1)
      const light = 178 - 37 * (dx + dy) + field[i] * 34 + 75 * (field[i + n + 1] - field[i - n - 1])
      pixels.data[k] = light - 6
      pixels.data[k + 1] = light
      pixels.data[k + 2] = light + 5
      pixels.data[k + 3] = 255 * density * (0.68 + 0.16 * field[i])
    }
  g.putImageData(pixels, 0, 0)
  return g.canvas
}
let clouds: HTMLCanvasElement[] = []
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
function plume(g: Ctx, p: Point, age: number, kind: number, id: number, q: number) {
  const r = radius(kind, age)
  if (r < 1) return
  if (!clouds.length) clouds = [billow(391), billow(511), billow(725)]
  const alpha = Math.min(1, (r / gear[kind].r) * 2.5)
  const drift = reduce ? 0 : age
  g.save()
  g.globalAlpha = alpha * 0.41
  g.drawImage(clouds[0], p.x - r * 1.42 + 8, p.y - r * 1.42 + 14, r * 2.84, r * 2.84)
  const n = q === 0 ? 4 : q === 1 ? 7 : 10
  for (let j = 0; j < n; j++) {
    const phase = id * 5.41 + j * 2.4,
      theta = phase + drift * (0.12 + 0.08 * Math.sin(phase))
    const h = j === 0 ? 0 : r * (0.52 + 0.16 * Math.sin(phase * 3 + drift * 0.62))
    const s = j === 0 ? r * 1.28 : r * (0.78 + 0.14 * Math.cos(phase + drift))
    const x = p.x + Math.cos(theta) * h,
      y = p.y + Math.sin(theta) * h - 2
    g.globalAlpha = alpha * (j ? 0.83 : 1)
    g.drawImage(clouds[(j + id) % 3], x - s, y - s, 2 * s, 2 * s)
  }
  g.restore()
}
export function previewScreen(g: Ctx, p: Point, heading: number, t: number) {
  place(g, p, heading)
  const r = gear[7].r
  g.lineCap = 'round'
  line(g, '#81e8ff38', r * 2, -halfRun, 0, halfRun, 0)
  g.beginPath()
  g.roundRect(-halfRun - r, -r, 2 * (halfRun + r), 2 * r, r)
  g.strokeStyle = '#bdfffb'
  g.lineWidth = 2
  g.setLineDash([15, 7])
  g.lineDashOffset = -30 * t
  g.stroke()
  g.setLineDash([])
  for (let j = 0; j < screen.count; j++) {
    const x = alongRun(j)
    ring(g, '#112632', x, 0, 11, 4)
    ring(g, '#bffffe', x, 0, 10, 2)
    circle(g, '#e4fffa', x, 0, 3)
  }
  g.restore()
}
export function drawSmoke(g: Ctx, s: Strike, t: number, q: number, player: Point) {
  const wall = s.kind === 7
  if (wall && s.age < 0) previewScreen(g, s, s.angle, t)
  for (let i = 0; i < (wall ? screen.count : 1); i++) {
    const a = wall ? s.age - screen.interval * i : s.age
    const p = wall ? impactAt(s, s.angle, i) : s
    plume(g, p, a, s.kind, i, q)
  }
  if (wall && s.age < 3.1) {
    for (let i = 0; i < screen.count; i++) {
      const a = s.age - i * screen.interval
      if (a >= 2) continue
      const h = s.angle + ((i % 2 ? -1 : 1) * Math.PI) / 2,
        p = impactAt(s, s.angle, i)
      const d = a < 0 ? -Math.min(500, 200 * a * a) : a < 0.42 ? 0 : 190 * (a - 0.42) ** 2
      const x = p.x + Math.cos(h) * d,
        y = p.y + Math.sin(h) * d - 27 + Math.sin(6 * t + i) * 2
      g.save()
      g.globalAlpha = clamp(Math.min((s.age + screen.warning) * 4, (2 - a) * 3), 0, 1)
      if (a > -0.24 && a < 0.4) line(g, '#d9ffffac', 5, x, y, p.x, p.y)
      drone(g, { x, y }, h, t + i)
      g.restore()
    }
  }
  // Referencia local para poder orientarse sin revelar objetivos ocultos.
  if (dist(player, s) < (wall ? halfRun + 84 : 123) && s.age > 0) {
    ring(g, '#fcf6d47a', player.x, player.y, 19, 1.5)
    for (let i = 0; i < 4; i++)
      circle(
        g,
        '#fffbe6',
        player.x + Math.cos((i * TAU) / 4) * 19,
        player.y + Math.sin((i * TAU) / 4) * 19,
        1.7,
      )
  }
}
