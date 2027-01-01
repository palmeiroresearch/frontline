import { insideHall } from './landmarks'
import { clamp, dist, inside, mix, TAU, xy, type Point } from '../core/math'
import { size, water } from '../game/island'
import type { Match } from '../game/match'
import {
  circle,
  glow,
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
import { roof } from './terrain'
import { operator, vehicle } from './sprites'
import { prefs } from '../ui/lobby'

const smooth = (t: number, a: number, b: number) => {
  const v = clamp((t - a) / (b - a), 0, 1)
  return v * v * (3 - 2 * v)
}
const night = '#121f24',
  steel = '#637269',
  edge = '#a5af91'
function fuselage() {
  const g = surface(960, 480)
  g.scale(3, 3)
  g.translate(183, 80)
  // Fuselaje, cola, bancada de las turbinas y paneles de acceso.
  poly(g, night, -158, -8, -122, -10, -43, -19, -37, 19, -158, 7)
  poly(g, steel, -155, -5, -42, -15, -42, 15, -155, 4)
  poly(g, '#47544b', -155, 0, -41, 0, -41, 14, -155, 4)
  poly(g, night, -155, -3, -173, -30, -157, -30, -134, -5, -134, 5, -157, 30, -173, 30, -155, 3)
  for (const s of [-1, 1]) {
    g.save()
    g.scale(1, s)
    poly(g, steel, -159, 6, -168, 27, -158, 27, -141, 6)
    line(g, '#ffa531', 4, -169, 26, -157, 26)
    line(g, night, 6, -94, 0, -102, 41, -86, 40, -72, 0)
    poly(g, steel, -90, 0, -98, 39, -88, 37, -77, 0)
    line(g, orange, 4, -98, 37, -87, 36)
    rect(g, night, -37, 25, 76, 14)
    rect(g, '#c6b895', -30, 29, 68, 3)
    for (const x of [-32, 28]) {
      rect(g, night, x, 33, 15, 10)
      rect(g, '#566469', x + 3, 35, 9, 3)
    }
    g.restore()
  }
  for (const x of [-134, -124, -114]) rect(g, '#ed9d34', x, -5, 4, 10)
  const shell = g.createLinearGradient(0, -37, 0, 37)
  for (const [i, c] of [edge, '#788569', '#596c57', '#404e40', '#2d3b31'].entries())
    shell.addColorStop(i / 4, c)
  g.beginPath()
  g.moveTo(-75, -9)
  g.lineTo(-36, -34)
  g.lineTo(45, -34)
  g.bezierCurveTo(104, -30, 108, 29, 45, 34)
  g.lineTo(-36, 34)
  g.lineTo(-75, 9)
  g.closePath()
  g.fillStyle = shell
  g.fill()
  g.strokeStyle = night
  g.lineWidth = 4
  g.stroke()
  rect(g, '#2f4436', -50, -7, 102, 14)
  for (const s of [-1, 1]) {
    g.save()
    g.scale(1, s)
    poly(g, night, 38, 2, 89, 2, 81, 16, 61, 29, 36, 29)
    poly(g, '#35606a', 53, 4, 85, 4, 78, 15, 63, 23, 53, 24)
    poly(g, '#749e9f', 62, 5, 83, 5, 78, 12, 73, 15)
    poly(g, '#213f4a', 39, 4, 49, 4, 49, 26, 38, 26)
    line(g, '#a0a891', 1, 33, 0, 33, 31)
    rect(g, night, -58, 10, 35, 13)
    rect(g, '#aeb3a7', -57, 12, 24, 3)
    rect(g, '#252f2f', -55, 7, 63, 21)
    rect(g, '#798376', -50, 9, 50, 16)
    for (let i = 0; i < 6; i++) rect(g, night, -44 + i * 4, 11, 2, 11)
    poly(g, night, -1, 7, 24, 10, 24, 22, -2, 27)
    poly(g, '#556454', 1, 9, 21, 12, 21, 20, 0, 24)
    for (let i = 0; i < 3; i++) line(g, orange, 3, 4 + i * 5, 19, 7 + i * 5, 13)
    rect(g, '#c9d0bc', 37, 29, 16, 2)
    g.restore()
  }
  circle(g, night, 87, 0, 8)
  circle(g, '#6b9190', 88, 0, 4)
  circle(g, night, 0, 0, 14)
  ring(g, edge, 0, 0, 11, 2)
  return g.canvas
}
let hull: HTMLCanvasElement | undefined
function rotors(g: Ctx, t: number) {
  g.save()
  g.rotate(t * 18)
  for (let i = 0; i < 4; i++) {
    g.rotate(TAU / 4)
    for (let j = 1; j < 6; j++) {
      g.save()
      g.rotate(-j * 0.057)
      line(g, '#14242324', 8, 15, 0, 141, 1)
      g.restore()
    }
    poly(g, '#0a151dce', 5, -3, 37, -5, 141, -3, 149, 3, 38, 5, 5, 3)
    line(g, '#7e8b859c', 2, 24, -4, 139, -2)
    line(g, '#f7bc55', 6, 133, 0, 144, 0)
    rect(g, '#d8d6ba', 11, -2, 13, 4)
  }
  g.restore()
  ring(g, '#ddeae52b', 0, 0, 146, 2)
  circle(g, night, 0, 0, 9)
  circle(g, '#a8b1a0', 0, 0, 6)
  circle(g, night, 0, 0, 3)
  place(g, xy(-151, 0), -t * 27)
  for (let i = 0; i < 3; i++) {
    g.rotate(TAU / 3)
    line(g, night, 4, 0, 0, 19, 0)
    rect(g, '#efd794', 15, -2, 4, 4)
  }
  g.restore()
}
function helo(g: Ctx, t: number, door: number) {
  hull ??= fuselage()
  const light = t % 1 < 0.12 || (t + 0.2) % 1 < 0.08
  g.drawImage(hull, -183, -80, 320, 160)
  if (door) {
    rect(g, night, -22, 21, 47 * door, 15)
    rect(g, '#ffad47', -22, 35, 47 * door, 2)
    rect(g, '#758272', -26 - 13 * door, 23, 13 * door, 10)
  }
  for (const i of [-1, 1]) {
    const col = i > 0 ? '#8afdc5' : '#ff4528'
    glow(g, col, 3, i * 34, 16)
    circle(g, col, 3, i * 34, 3)
  }
  if (light) glow(g, '#ff5221', -115, -3, 26)
  rotors(g, t)
}
export class Extraction {
  private start?: number
  private pickup: Point
  private origin: Point
  private path: Point[] = []
  private length = 0
  constructor(
    private m: Match,
    private floor: HTMLCanvasElement,
  ) {
    const p = m.player,
      room = m.map.room(p)
    this.origin = xy(p.x, p.y)
    // La ruta de rescate usa las mismas salidas que los bots, incluso en la terminal.
    this.pickup = xy(p.x, p.y + (p.car ? 48 : 0))
    if (room) {
      const exit = m.map.free(p, 17)
      const route = m.nav.route(p, exit)
      if (route[0] === exit) {
        this.pickup = exit
        this.path = route.reverse()
        let at = this.origin
        for (const q of this.path) {
          this.length += dist(at, q)
          at = q
        }
      }
    }
  }
  private position(f: number) {
    let left = f * this.length,
      at = this.origin
    for (const q of this.path) {
      const d = dist(q, at)
      if (d > left) return xy(mix(at.x, q.x, left / d), mix(at.y, q.y, left / d))
      left -= d
      at = q
    }
    return this.pickup
  }
  draw(canvas: HTMLCanvasElement, now: number) {
    this.start ??= now
    const t = (now - this.start) / 1000,
      g = canvas.getContext('2d')!,
      w = innerWidth,
      h = innerHeight
    const dpr = Math.min(devicePixelRatio, prefs.detail ? 1.5 : 1)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const intro = smooth(t, 0, 2.95),
      aboard = smooth(t, 4.18, 5.64),
      exit = smooth(t, 5.95, 9.1)
    const k = clamp(Math.min(w / 640, h / 488), 0.66, 2)
    const zoom = k * (1 + 0.22 * intro - 0.55 * exit)
    const p = this.pickup,
      drift = 1 - intro
    const center = xy(
      p.x - drift * ((w / k) * 0.68 + 228) + exit * ((w / k) * 1.6 + 465),
      p.y - 126 - 160 * drift - exit * 440 + 2.1 * Math.cos(t * 3),
    )
    const yaw = -0.17 - 0.32 * drift - 0.18 * exit
    const scale = 1 + 0.32 * drift + 0.59 * exit
    const walk = smooth(t, 0, 1.95)
    const ground = this.position(walk)
    const cam = xy(ground.x + exit * 210, ground.y - 66 * intro - exit * 84)
    rect(g, '#194457', 0, 0, w, h)
    g.save()
    g.translate(w / 2, h / 2)
    g.scale(zoom, zoom)
    g.translate(-cam.x, -cam.y)
    g.drawImage(this.floor, 0, 0, size, size)
    const home = this.m.map.room(this.origin)
    if (home && home.style >= 4 && t < 2.54) {
      insideHall(g, this.m.map, home)
      for (const o of this.m.map.walls)
        if (o.type === 'wall' && inside(o, home)) rect(g, '#434c47', o.x, o.y, o.w, o.h)
    }
    for (const b of this.m.map.houses) {
      if (b === home) g.globalAlpha = smooth(t, 1.94, 2.54)
      roof(g, b)
      g.globalAlpha = 1
    }
    for (const v of this.m.cars) if (v.hp) vehicle(g, v)
    // Sombra separada según altura, polvo de rotor y bengala de señalización.
    place(g, xy(center.x + 45 + drift * 125, center.y + 97 + exit * 126), yaw)
    g.globalAlpha = 0.27
    g.scale(0.91, 0.91)
    circle(g, '#07141e', 0, 0, 137)
    poly(g, '#031220', -161, -7, -17, -25, 78, -19, 94, 0, 78, 19, -17, 25, -161, 7)
    g.restore()
    const wet = water(p)
    for (let i = 0; i < (prefs.detail ? 57 : 23); i++) {
      const a = i * 2.4,
        f = (t * 0.79 + i * 0.39) % 1
      const r = 34 + f * 190
      g.globalAlpha = Math.sin(f * Math.PI) * intro * (1 - exit) * 0.36
      glow(
        g,
        wet ? '#a0f0ff' : '#efdaa5',
        center.x + Math.cos(a) * r,
        center.y + 94 + Math.sin(a) * r,
        26 + f * 46,
      )
    }
    for (let j = 0; j < 35; j++) {
      const f = (j / 35 + t * 0.43) % 1
      g.globalAlpha = (1 - f) * 0.83 * smooth(t, 0, 0.55) * (1 - smooth(t, 5, 8))
      glow(
        g,
        '#ff5315',
        p.x - 45 - f * (37 + 68 * intro) + 13 * Math.sin(j * 2.4),
        p.y + 2 - f * 97 + Math.cos(j * 1.9) * 16,
        14 + 40 * f,
      )
    }
    g.globalAlpha = 1
    const door = xy(center.x - 32 * Math.sin(yaw), center.y + 32 * Math.cos(yaw))
    const rider = xy(mix(ground.x, door.x, aboard), mix(ground.y, door.y, aboard))
    const cable = smooth(t, 2.82, 4.1)
    if (cable > 0 && aboard < 1) {
      const x = mix(door.x, rider.x, cable),
        y = mix(door.y, rider.y, cable)
      line(g, night, 5, door.x, door.y, x, y)
      line(g, '#ffe7a1', 2, door.x, door.y, x, y)
      circle(g, orange, x, y, 4)
    }
    if (aboard < 1) {
      g.save()
      const a = this.m.player
      g.translate(rider.x, rider.y)
      g.rotate(-Math.PI / 2 - a.angle)
      g.scale(1 - 0.38 * aboard, 1 - 0.38 * aboard)
      g.translate(-a.x, -a.y)
      operator(g, a, this.m.time + t)
      g.restore()
    }
    place(g, center, yaw)
    g.scale(scale, scale)
    helo(g, t, smooth(t, 2.4, 3.1) * (1 - smooth(t, 5.62, 6.04)))
    g.restore()
    g.restore()
    const fade = smooth(t, 7.3, 8.6)
    const vignette = g.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.12,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.55,
    )
    vignette.addColorStop(0, '#17141a00')
    vignette.addColorStop(1, '#040d16dd')
    g.fillStyle = vignette
    g.fillRect(0, 0, w, h)
    const bar = h * 0.094 * smooth(t, 0, 0.56)
    for (const y of [0, h - bar]) rect(g, '#070e13', 0, y, w, bar)
    g.globalAlpha = smooth(t, 0.35, 0.9) * (1 - fade)
    label(
      g,
      'CUERVO  01    /    ISLA BRUMA',
      w / 2,
      h * 0.05,
      Math.min(w / 27, 14),
      '#ffb56e',
      'center',
      mono,
    )
    label(
      g,
      t < 2.8 ? 'EXTRACCIÓN EN CAMINO' : t < 5.65 ? 'SUBIENDO A BORDO' : 'OPERADOR A SALVO',
      w / 2,
      h * 0.827,
      Math.min(28, w / 17),
      '#fff3db',
      'center',
      stamp,
      4,
    )
    rect(g, '#0d1820', w / 2 - 101, h * 0.87, 202, 3)
    rect(g, orange, w / 2 - 101, h * 0.87, 202 * clamp(t / 6, 0, 1), 3)
    g.globalAlpha = fade
    rect(g, '#060d17c9', 0, 0, w, h)
    const title = this.m.training ? 'EXTRACCIÓN COMPLETA' : 'LA ISLA ES TUYA'
    const fs = Math.min(w / (this.m.training ? 10 : 7.8), h * 0.155, 132)
    label(
      g,
      this.m.training ? 'ENTRENAMIENTO  /  ISLA BRUMA' : 'VICTORIA   /   #1 DE ' + this.m.options.count,
      w / 2,
      h / 2 - fs * 0.87,
      Math.min(21, w / 22),
      orange,
      'center',
      mono,
    )
    label(g, title, w / 2, h / 2 + 20 * (1 - fade), fs, '#fff5e0', 'center', stamp)
    rect(g, orange, w / 2 - w * 0.18 * fade, h / 2 + fs * 0.79, w * 0.36 * fade, 4)
    g.globalAlpha = 1
    return t >= 10.6
  }
}
