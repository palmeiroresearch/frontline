import { clamp, dist, mix, random, TAU, xy, type Point } from '../core/math'
import { drop } from '../game/descent'
import { district } from '../game/island'
import type { Actor } from '../game/model'
import type { Match } from '../game/match'
import {
  circle,
  glow,
  ink,
  label,
  line,
  mono,
  orange,
  place,
  poly,
  rect,
  ring,
  stamp,
  surface,
  type Ctx,
} from './draw'
import { drawMap } from './map'
import { plane } from './sprites'

export function smooth(t: number, a: number, b: number) {
  const f = clamp((t - a) / (b - a), 0, 1)
  return f * f * (3 - 2 * f)
}
const dark = '#10202a',
  cream = '#f5e1ac'
function wing(local: boolean) {
  const g = surface(540, 250)
  g.scale(3, 3)
  g.translate(90, 40)
  // Cada celda del ala tiene su propio frente curvo y un labio de entrada de aire.
  const top = (x: number) => -30 + 35 * (x / 78) ** 2
  const lip = (x: number) => top(x) + 47 - 13 * (x / 78) ** 2
  for (let i = 0; i < 12; i++) {
    const x = (i - 6) * 13,
      r = x + 13
    const col =
      i === 2 || i === 9
        ? ['#fff3c7', '#c8bda8', '#8e8c81']
        : i < 2 || i > 9 || i === 5 || i === 6
          ? ['#5d6d69', '#27363b', '#152129']
          : local
            ? ['#ffc263', '#ff7326', '#a53517']
            : ['#aab598', '#6a806b', '#35494c']
    const grad = g.createLinearGradient(x, top(x), x, lip(x))
    grad.addColorStop(0, col[0])
    grad.addColorStop(0.42, col[1])
    grad.addColorStop(1, col[2])
    g.beginPath()
    g.moveTo(x, top(x))
    g.quadraticCurveTo(x + 6, top(x + 6) - 5, r, top(r))
    g.lineTo(r * 0.95, lip(r))
    g.quadraticCurveTo(x + 6, lip(x + 6) + 7, x * 0.95, lip(x))
    g.closePath()
    g.fillStyle = grad
    g.fill()
    g.strokeStyle = '#18202bc9'
    g.lineWidth = 1.35
    g.stroke()
    line(g, '#fff9d965', 1, x + 2, top(x) + 2, x * 0.95 + 2, lip(x) - 4)
    line(g, '#0a111b99', 2, x * 0.95 + 2, lip(x), x * 0.95 + 6, lip(x + 6) + 2, r * 0.95 - 2, lip(r))
  }
  for (const dx of [-5, 0, 5]) poly(g, orange, dx - 3, -10, dx, -16, dx + 3, -16, dx, -10)
  return g.canvas
}
const canopies = [wing(true), wing(false)]
function jumper(g: Ctx, a: Actor, t: number) {
  const local = a.id === 0,
    cloth = local ? '#b39867' : '#809282'
  const inflated = a.flight === 'chute' ? smooth(t - a.openedAt, 0, 0.46) : 0
  const size = 1 + 0.15 * Math.sin(inflated * Math.PI)
  const spread = inflated * size * (0.62 + 0.38 * smooth(a.altitude, 0, 27))
  const sway = Math.sin(t * 2.5 + a.id) * 0.052
  g.save()
  if (inflated > 0) {
    g.save()
    g.globalAlpha *= smooth(a.altitude, 0, 9)
    g.rotate(sway + Math.cos(a.angle) * 0.1)
    const y = -18 - 57 * spread
    for (const s of [-1, 1]) {
      for (const x of [15, 48, 74]) {
        const ty = y + (x === 74 ? 36 : 20) * spread
        line(g, '#0f1827d9', 2.1, s * 8, -3, s * x * spread, ty)
        line(g, '#fff0c5d9', 0.82, s * 8, -3, s * x * spread, ty)
      }
    }
    g.drawImage(canopies[+!local], -90 * spread, y - 40 * spread, 180 * spread, 83 * spread)
    g.restore()
  }
  const facing = a.flight === 'fall' ? a.angle + Math.PI / 2 : a.openingTurn
  g.rotate(mix(facing, sway, inflated))
  g.lineCap = 'round'
  for (const s of [-1, 1]) {
    const x = s * mix(24, 10, inflated),
      y = 18 + Math.sin(t * 6 + s) * 1.7
    const k = s * mix(11, 6, inflated)
    for (const [c, width] of [
      [dark, 10],
      [cloth, 6],
    ] as const) {
      line(g, c, width, s * 5, 7, k, 16, x, y + 6)
      line(
        g,
        c,
        width,
        s * 7,
        -6,
        s * 17,
        1 - inflated * 4,
        s * mix(26, 13, inflated),
        -11 - inflated * 4,
      )
    }
    circle(g, dark, x, y + 7, 4.8)
    circle(g, dark, s * mix(26, 13, inflated), -11 - inflated * 4, 3.7)
  }
  rect(g, dark, -10, -9, 20, 24)
  rect(g, '#4e5d4c', -8, -5, 16, 17)
  for (const x of [-7, 4]) rect(g, local ? orange : '#a9c0ae', x, -7, 3, 19)
  rect(g, '#27302c', -8, 4, 16, 3)
  circle(g, dark, 0, -9, 10)
  circle(g, cloth, 0, -9, 8)
  rect(g, dark, -7, -15, 14, 6)
  rect(g, '#ffb05a', -5, -15, 9, 3)
  rect(g, '#fff3ba', -5, -15, 3, 1.5)
  g.restore()
}
function cloudArt() {
  const g = surface(360, 216),
    rand = random(3599)
  for (let j = 0; j < 50; j++) {
    glow(g, '#c6d5de40', rand(73, 282), rand(82, 146), rand(22, 78))
    glow(g, '#fff9e642', rand(78, 280), rand(60, 113), rand(18, 66))
  }
  return g.canvas
}
let cloud: HTMLCanvasElement | undefined
function breeze(g: Ctx, t: number, w: number, h: number, a: Actor, quality: number) {
  const depth = clamp(a.altitude / 600, 0, 1)
  const speed = clamp((a.sink - 45) / 140, 0, 1)
  g.save()
  if (depth > 0.15 && quality) {
    cloud ??= cloudArt()
    for (let i = 0; i < 12; i++) {
      const f = (t * 0.105 + i * 0.381) % 1
      const s = (0.23 + f * 0.54) * Math.max(720, w)
      const x = w / 2 + Math.cos(i * 2.4) * w * (0.32 + 0.48 * f) - a.airX * 0.05
      const y = h / 2 + Math.sin(i * 2.4) * h * (0.23 + 0.51 * f) - a.airY * 0.08
      g.globalAlpha = depth * 0.57 * Math.sin(f * Math.PI)
      g.drawImage(cloud, x - s * 0.5, y - s * 0.3, s, s * 0.6)
    }
  }
  g.globalAlpha = speed * 0.53
  for (let i = 0; i < 32 && speed > 0.01; i++) {
    const f = (i * 0.144 + t * (0.65 + (i % 5) * 0.12)) % 1,
      angle = i * 2.4,
      r = 0.11 + 0.71 * f * f
    const x = w * Math.cos(angle),
      y = h * Math.sin(angle)
    line(
      g,
      '#f6fff578',
      0.65 + f,
      w / 2 + x * r,
      h / 2 + y * r,
      w / 2 + x * (r + f * 0.062),
      h / 2 + y * (r + f * 0.062),
    )
  }
  g.restore()
}
export function aerialActors(g: Ctx, m: Match, w: number, h: number, zoom: number, cam: Point) {
  const p = m.player
  for (const a of m.actors) {
    if (a === p || a.flight === 'ground' || a.flight === 'plane' || !a.hp) continue
    const x = w / 2 + (a.x - cam.x) * zoom,
      y = h / 2 + (a.y - cam.y) * zoom
    const height = Math.min(55, a.altitude * 0.57)
    if (x < -65 || x > w + 65 || y < -80 || y > h + 100 || a.altitude > p.altitude + 420) continue
    g.save()
    g.globalAlpha = 0.62 + 0.3 * smooth(m.time - a.jumpedAt, 0, 0.6)
    circle(g, '#0c181949', x, y, 9)
    g.translate(x, y - height)
    const scale = clamp(0.42 * zoom, 0.18, 0.48)
    g.scale(scale, scale)
    jumper(g, a, m.time)
    g.restore()
  }
}
export function descent(
  g: Ctx,
  m: Match,
  im: HTMLCanvasElement,
  w: number,
  h: number,
  zoom: number,
  cam: Point,
  touch: boolean,
  quality: number,
  fade: number,
) {
  const a = m.player,
    t = m.time,
    age = t - a.jumpedAt,
    alt = a.altitude
  const loc = xy(w / 2 + (a.x - cam.x) * zoom, h / 2 + (a.y - cam.y) * zoom)
  const f = smooth(alt, 0, 250),
    low = heightScale(w, h)
  const hudScale = Math.min(1, w / 570, h / 530)
  const bottom = h < 500 ? h - 42 : h - 69
  const lift = Math.min(38, alt * 0.7)
  g.save()
  g.globalAlpha = 0.26 * f
  rect(g, '#81b9d7', 0, 0, w, h)
  g.globalAlpha = 1
  breeze(g, t, w, h, a, quality)
  if (age < 2) {
    const v = (0.05 + age ** 1.45) * Math.max(w, h) * 0.62
    place(
      g,
      xy(loc.x + v * Math.cos(m.player.jumpHeading), loc.y + v * Math.sin(m.player.jumpHeading)),
      a.jumpHeading,
    )
    g.scale(1.2 + age, 1.2 + age)
    plane(g)
    g.restore()
  }
  if (m.marker) {
    const dx = (m.marker.x - a.x) * zoom,
      dy = (m.marker.y - a.y) * zoom
    const fit = Math.min(
      1,
      (w * 0.36) / Math.max(1, Math.abs(dx)),
      (h * 0.32) / Math.max(1, Math.abs(dy)),
    )
    const x = loc.x + dx * fit,
      y = loc.y + dy * fit
    ring(g, '#93ffed', x, y, 10, 2)
    line(g, '#93ffed', 2, x, y - 14, x, y + 14)
    line(g, '#93ffed', 2, x - 14, y, x + 14, y)
    label(g, Math.round(dist(a, m.marker) / 4) + ' m', x, y + 26, 14, '#a6fff2', 'center', mono, 3)
  }
  if (a.finalApproach) {
    const x = loc.x + (a.landing.x - a.x) * zoom,
      y = loc.y + (a.landing.y - a.y) * zoom
    ring(g, '#fff3cc', x, y, 24 + alt * 0.3, 1.3)
    for (const sign of [-1, 1]) line(g, orange, 3, x + sign * 20, y, x + sign * 31, y)
  }
  place(g, loc, 0)
  const scale = low * (0.9 + 0.31 * f)
  g.scale(scale, scale)
  g.fillStyle = '#0a192863'
  g.beginPath()
  g.ellipse(5, lift * 0.6, 17 + 32 * f, 10 + 8 * f, 0.07, 0, TAU)
  g.fill()
  g.translate(0, -lift * 0.39)
  jumper(g, a, t)
  g.restore()
  g.globalAlpha = fade
  const compact = h < 520 || w < 600
  const left = compact ? 12 : 26,
    top = compact ? 12 : 26
  const width = compact ? 146 : 204
  rect(g, ink, left, top, width, compact ? 65 : 88)
  rect(g, orange, left, top, 4, compact ? 65 : 88)
  label(
    g,
    a.finalApproach ? 'ATERRIZANDO' : a.flight === 'fall' ? 'CAÍDA LIBRE' : 'PARACAÍDAS',
    left + 14,
    top + (compact ? 14 : 19),
    compact ? 14 : 17,
    '#ffab60',
    'left',
  )
  label(
    g,
    Math.ceil(alt) + ' m',
    left + 14,
    top + (compact ? 37 : 50),
    compact ? 22 : 31,
    '#fff6dc',
    'left',
    stamp,
  )
  label(
    g,
    '↓ ' + Math.round(a.sink) + ' m/s',
    left + width - 9,
    top + (compact ? 38 : 54),
    compact ? 10 : 13,
    '#d1e8e7',
    'right',
    mono,
  )
  const by = top + (compact ? 55 : 75)
  rect(g, '#677375', left + 14, by, width - 25, 4)
  rect(g, cream, left + 14, by, ((width - 25) * alt) / drop.height, 4)
  if (a.flight === 'fall')
    rect(g, orange, left + 14 + ((width - 25) * drop.opening) / drop.height, by - 3, 2, 10)
  if (w > 570) {
    drawMap(g, m, im, w, h, true)
    const side = Math.min(172, w * 0.213, h * 0.246)
    label(g, district(a).toUpperCase(), w - 17 - side / 2, side + 27, 13)
  } else {
    label(g, district(a).toUpperCase(), w - 17, top + 18, 16, '#fff6dc', 'right', undefined, 4)
  }
  if (!touch) {
    const text = a.finalApproach
      ? 'APROXIMACIÓN FINAL'
      : a.flight === 'fall'
        ? 'WASD   DIRIGIR      /      ESPACIO   ABRIR PARACAÍDAS'
        : 'WASD   DIRIGIR PARACAÍDAS'
    const width = Math.min(w - 26, 405)
    rect(g, ink, w / 2 - width / 2, bottom - 19, width, 38)
    label(g, text, w / 2, bottom, Math.max(12, 16 * hudScale), '#ffedc9')
  }
  g.restore()
}
function heightScale(w: number, h: number) {
  return clamp(Math.min(h / 640, w / 680), 0.64, 1.28)
}
