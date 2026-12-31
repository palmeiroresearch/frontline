import { dockArt, drawDock, dockBounds } from './dock'
import { dock } from '../game/dock'
import { aerialActors, descent, smooth } from './descent'
import { origin } from '../game/island'
import { drawSwarm } from './swarm'
import { AirstrikeArt, corridor } from './airstrike'
import { clamp, dist, inside, mix, offset, random, TAU, xy, type Point } from '../core/math'
import { size } from '../game/island'
import { smokeRadius, target, visible } from '../game/combat'
import type { Match } from '../game/match'
import { gear } from '../game/rules'
import { prefs } from '../ui/lobby'
import { circle, glow, label, line, mono, place, poly, rect, ring, type Ctx } from './draw'
import { terrain, roof } from './terrain'
import { loot, operator, vehicle } from './sprites'
import { bounds, drawMap } from './map'
import { hud } from './hud'

type Effect = Point & {
  born: number
  vx: number
  vy: number
  color: string
  r: number
  duration: number
  type: string
}
export class Renderer {
  private g: Ctx
  private imgs
  private air = new AirstrikeArt()
  private fx: Effect[] = []
  private shake = 0
  private hit = 0
  private rand = random(331)
  private zoom = 1
  private mask?: Path2D
  private nextMask = 0
  private maskOrigin = xy(-1, -1)
  private maskDoors = -1
  private maskQuality = -1
  private cam = xy(0, 0)
  private cursor = xy(0, 0)
  constructor(
    private canvas: HTMLCanvasElement,
    private m: Match,
  ) {
    this.g = canvas.getContext('2d', { alpha: false })!
    this.imgs = m.dom ? dockArt(m.map) : terrain(m.map)
  }
  get radar() {
    return this.imgs.radar
  }
  recenter() {
    this.fx.length = 0
    this.shake = this.hit = 0
    this.mask = undefined
    this.cam = xy(this.m.player.x, this.m.player.y)
  }
  get floor() {
    return this.imgs.floor
  }
  toWorld(p: Point) {
    return xy(
      (p.x - innerWidth / 2) / this.zoom + this.cam.x,
      (p.y - innerHeight / 2) / this.zoom + this.cam.y,
    )
  }
  pin(p: Point) {
    const b = (this.m.dom ? dockBounds : bounds)(innerWidth, innerHeight)
    if (!inside(p, b)) return
    const q = this.m.dom
      ? xy(dock.x + ((p.x - b.x) * dock.w) / b.w, dock.y + ((p.y - b.y) * dock.h) / b.h)
      : xy(((p.x - b.x) * size) / b.w, ((p.y - b.y) * size) / b.h)
    this.m.marker = this.m.marker && dist(q, this.m.marker) < 100 ? undefined : q
  }
  effects() {
    const m = this.m,
      rand = this.rand
    for (const e of m.events) {
      if (e.kind === 'flyby' || e.kind === 'airHit') {
        this.air.receive(e, m.time)
        if (e.kind === 'airHit') this.shake = Math.max(this.shake, 7 - dist(e, m.player) / 70)
        continue
      }
      if (e.kind === 'hit' && e.value === 0) this.hit = 0.17
      if (e.kind === 'hit' && e.source === 0) this.shake = 6
      if (e.kind === 'shot' && e.source === 0) this.shake = e.value === 3 ? 6 : 2
      if (dist(e, m.player) > 850) continue
      const blast = e.kind === 'blast' || e.kind === 'droneHit',
        spark = e.kind === 'spark',
        blood = e.kind === 'hit',
        shot = e.kind === 'shot',
        dust = e.kind === 'step' || e.kind === 'track'
      if (blast || e.kind === 'flash') {
        this.fx.push({
          ...e,
          born: m.time,
          vx: 0,
          vy: 0,
          color: blast ? '#ff902d' : '#fff',
          r: e.value || 110,
          duration: 0.48,
          type: 'flare',
        })
        this.shake = Math.max(this.shake, (e.kind === 'droneHit' ? 3 : 12) - dist(e, m.player) / 40)
      }
      if (!blast && !spark && !blood && !shot && !dust) continue
      const n = blast ? 28 : spark || blood ? 6 : dust ? 2 : 1
      for (let i = 0; i < n && this.fx.length < [64, 175, 330][prefs.detail]; i++) {
        const dir = shot ? e.angle + 1.5 : rand(0, TAU),
          v = rand(10, blast ? 268 : dust ? 30 : 126)
        this.fx.push({
          ...e,
          born: m.time,
          vx: Math.cos(dir) * v,
          vy: Math.sin(dir) * v,
          color: dust
            ? e.value
              ? '#bbfaff'
              : '#ebe0ba'
            : blood
              ? '#8d3120'
              : shot
                ? '#ffc24b'
                : '#ffe199',
          r: rand(1.3, dust ? 6 : 3.6),
          duration: rand(0.14, blast ? 0.82 : 0.4),
          type: dust ? 'dust' : 'spark',
        })
      }
    }
  }
  draw(pointer: Point, mapOpen: boolean, focused: boolean, touch: boolean, dt: number, fps: number) {
    const g = this.g,
      m = this.m,
      a = m.player,
      w = innerWidth,
      h = innerHeight,
      quality = prefs.detail
    const resolution = Math.min(
      devicePixelRatio,
      [0.82, 1.3, 2][quality],
      Math.sqrt([1.1e6, 2.3e6, 4.4e6][quality] / (w * h)),
    )
    if (
      this.canvas.width !== Math.round(w * resolution) ||
      this.canvas.height !== Math.round(h * resolution)
    ) {
      this.canvas.width = Math.round(w * resolution)
      this.canvas.height = Math.round(h * resolution)
    }
    g.setTransform(resolution, 0, 0, resolution, 0, 0)
    this.cursor = pointer
    this.zoom =
      clamp(Math.min(w / 1100, h / 680), 0.63, 1.8) * (focused ? (a.current.id === 3 ? 0.73 : 0.88) : 1)
    const onFoot = a.flight === 'ground'
    const lead =
      (touch ? 0 : focused ? 0.32 : 0.12) * (a.landedAt ? smooth(m.time - a.landedAt, 0, 0.36) : 1)
    this.cam = xy(
      a.x + ((pointer.x - w / 2) * lead) / this.zoom,
      a.y + ((pointer.y - h / 2) * lead) / this.zoom,
    )
    this.shake = Math.max(0, this.shake - dt * 28)
    this.hit -= dt
    if (mapOpen || a.flight === 'plane') {
      drawMap(g, m, this.imgs.radar, w, h)
      return
    }
    if (!onFoot) {
      const age = m.time - a.jumpedAt
      const blend = smooth(age, 0, 1.22),
        frame = bounds(w, h)
      this.zoom = mix(frame.w / size, this.zoom / (1 + a.altitude / 360), blend)
      this.cam = xy(
        mix(origin.x, a.x, blend),
        mix(origin.y, a.y, blend) + (12 * (1 - blend)) / this.zoom,
      )
      g.save()
      if (blend < 1) {
        if (age < 0.38) drawMap(g, m, this.imgs.radar, w, h)
        g.globalAlpha = smooth(age, 0, 0.38)
        rect(g, '#0d181e', 0, 0, w, h)
        g.globalAlpha = 1
        const x = frame.x * (1 - blend),
          y = frame.y * (1 - blend)
        g.beginPath()
        g.rect(x, y, w - x * 2, mix(frame.h, h, blend))
        g.clip()
      }
      rect(g, '#1c4959', 0, 0, w, h)
      g.save()
      g.translate(w / 2, h / 2)
      g.scale(this.zoom, this.zoom)
      g.translate(-this.cam.x, -this.cam.y)
      this.world(w / this.zoom, h / this.zoom)
      g.restore()
      aerialActors(g, m, w, h, this.zoom, this.cam)
      g.restore()
      descent(g, m, this.imgs.radar, w, h, this.zoom, this.cam, touch, quality, blend)
      return
    }
    rect(g, '#1c4959', 0, 0, w, h)
    const sh = prefs.shake ? this.shake : 0
    g.save()
    g.translate(w / 2 + this.rand(-sh, sh), h / 2 + this.rand(-sh, sh))
    g.scale(this.zoom, this.zoom)
    g.translate(-this.cam.x, -this.cam.y)
    this.world(w / this.zoom, h / this.zoom)
    g.restore()
    if (m.options.flight) aerialActors(g, m, w, h, this.zoom, this.cam)
    const weather =
      prefs.weather === 'auto' ? ['clear', 'rain', 'fog'][Math.floor(m.time / 72) % 3] : prefs.weather
    if (weather === 'fog') rect(g, '#e3eef034', 0, 0, w, h)
    if (weather === 'rain' && !m.map.room(a)) {
      rect(g, '#16355438', 0, 0, w, h)
      for (let i = 0; i < 90 * (quality + 1); i++) {
        const x = (i * 739 + m.time * 280) % w,
          y = (i * 137 + m.time * 755) % h
        line(g, '#deeee952', 1, x, y, x + 5, y + 14)
      }
    }
    const hurt = clamp(1 - (m.time - a.hitAt) * 1.7, 0, 1)
    const vignette = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.53)
    vignette.addColorStop(0.45, 'transparent')
    vignette.addColorStop(1, hurt > 0 ? 'rgba(215,38,12,' + hurt + ')' : '#0309146b')
    g.fillStyle = vignette
    g.fillRect(0, 0, w, h)
    if (hurt > 0) {
      place(g, xy(w / 2, h / 2), a.hitFrom)
      poly(g, '#ff4529', 103, -32, 118, 0, 103, 32, 109, 0)
      g.restore()
    }
    hud(g, m, this.imgs.radar, w, h, pointer, this.hit, touch)
    if (a.blind) {
      g.globalAlpha = Math.min(1, a.blind * 0.61)
      rect(g, '#fffef3', 0, 0, w, h)
      g.globalAlpha = 1
    }
    if (prefs.fps)
      label(g, fps + ' FPS', m.dom ? 80 : w / 2, m.dom ? 69 : 76, 12, 'white', 'center', mono, 3)
  }
  // La visibilidad para los disparos se resuelve en el núcleo, nunca con estos rayos visuales.
  private shadows(g: Ctx, m: Match) {
    if (!prefs.detail) return
    const a = m.player
    if (
      !this.mask ||
      this.maskDoors !== m.map.doorVersion ||
      prefs.detail !== this.maskQuality ||
      (m.time >= this.nextMask && (this.maskOrigin.x !== a.x || this.maskOrigin.y !== a.y))
    ) {
      this.maskOrigin = xy(a.x, a.y)
      this.maskDoors = m.map.doorVersion
      this.maskQuality = prefs.detail
      const shape = new Path2D(),
        n = prefs.detail === 2 ? 280 : 168
      shape.rect(-2500, -2500, 9500, 9500)
      for (let j = 0; j < n; j++) {
        const q = offset(a, 1700, (j * TAU) / n)
        const t = Math.min(1, m.map.ray(a, q))
        if (j === 0) shape.moveTo(mix(a.x, q.x, t), mix(a.y, q.y, t))
        else shape.lineTo(mix(a.x, q.x, t), mix(a.y, q.y, t))
      }
      shape.closePath()
      this.mask = shape
      this.nextMask = m.time + 0.065
    }
    g.fillStyle = '#07152338'
    g.fill(this.mask, 'evenodd')
  }
  private world(w: number, h: number) {
    const m = this.m,
      a = m.player,
      t = m.time,
      g = this.g,
      airborne = a.flight !== 'ground',
      home = airborne ? undefined : m.map.room(a)
    const box = { x: this.cam.x - w / 2, y: this.cam.y - h / 2, w, h }
    const show = (o: Point, r = 50) => inside(o, box, r)
    if (m.dom) drawDock(g, m, this.imgs.floor, box)
    else g.drawImage(this.imgs.floor, 0, 0, size, size)
    if (!m.dom && show({ x: 324, y: 2528 }, 410)) {
      place(g, xy(324, 2528), t * 0.96)
      const beam = g.createLinearGradient(0, 0, 410, 0)
      beam.addColorStop(0, '#fff6bd99')
      beam.addColorStop(1, '#fff6bd00')
      g.fillStyle = beam
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, 410, -0.136, 0.136)
      g.fill()
      glow(g, '#fffbd7', 0, 0, 26)
      g.restore()
    }
    if (!m.dom) for (const b of m.map.houses) if (b !== home && show(b, 300)) roof(g, b)
    for (const o of m.map.walls) {
      if (!show(o, 280) || o.open) continue
      const { x, y, w, h } = o
      if (o.type === 'box') {
        if (!home || !inside(o, home)) continue
        rect(g, '#574431', x, y, w, h)
        rect(g, '#987450', x + 3, y + 3, w - 6, h - 6)
        line(g, '#65472f', 3, x, y, x + w, y + h)
        line(g, '#65472f', 3, x + w, y, x, y + h)
      } else {
        rect(g, '#243234', x - 1, y - 1, w + 2, h + 2)
        rect(
          g,
          o.type === 'door' ? '#eead5c' : o.type === 'glass' ? '#91c8d0' : '#62635c',
          x + 2,
          y + 2,
          w - 4,
          h - 4,
        )
      }
    }
    this.air.floor(g, m.time)
    if (!airborne) this.shadows(g, m)
    for (const b of m.loot)
      if (a.altitude < 255 && !b.used && show(b) && m.map.room(b) === home) loot(g, b, t)
    for (const v of m.cars) if (show(v)) vehicle(g, v)
    for (const b of m.actors) {
      if (!b.hp || b.car || b.flight !== 'ground' || !show(b)) continue
      if (b !== a && (airborne ? a.altitude > 365 || m.map.room(b) : !visible(m, a, b))) continue
      operator(g, b, t, !!a.team && b.team === a.team)
    }
    for (const s of m.shots)
      if (show(s)) {
        line(g, '#ffb64888', 4, s.x - s.vx * 0.018, s.y - s.vy * 0.018, s.x, s.y)
        line(g, '#fff3ba', 1.8, s.x - s.vx * 0.018, s.y - s.vy * 0.018, s.x, s.y)
      }
    if (a.current.id === 3 && m.selected < 0 && !a.car) {
      const end = offset(a, 940, a.angle),
        d = m.map.ray(a, end)
      line(g, '#fc442eaa', 1, a.x, a.y, mix(a.x, end.x, Math.min(d, 1)), mix(a.y, end.y, Math.min(d, 1)))
    }
    const z = m.zone
    if (!m.training && !m.dom) {
      g.fillStyle = '#075de867'
      g.beginPath()
      g.rect(box.x - 50, box.y - 50, w + 100, h + 100)
      g.arc(z.x, z.y, z.r, 0, TAU)
      g.fill('evenodd')
      ring(g, '#62d7ff', z.x, z.y, z.r, 4)
      ring(g, '#d5fcff', z.x, z.y, z.r + 2, 1)
    }
    for (let j = this.fx.length - 1; j >= 0; j--) {
      const e = this.fx[j],
        age = t - e.born,
        f = age / e.duration
      if (f >= 1) {
        this.fx.splice(j, 1)
        continue
      }
      const x = e.x + e.vx * age,
        y = e.y + e.vy * age
      g.globalAlpha = (1 - f) * (e.type === 'dust' ? 0.4 : 1)
      if (e.type === 'flare') {
        glow(g, e.color, x, y, e.r * 1.8)
        ring(g, '#ffe09c', x, y, e.r * Math.sqrt(f), 4)
        circle(g, '#fff8b5', x, y, e.r * (1 - f) * 0.51)
      } else circle(g, e.color, x, y, e.r)
    }
    g.globalAlpha = 1
    for (const s of m.strikes) {
      if (s.age < 0 && s.kind < 3) {
        const f = clamp((s.age + 0.83) * 2, 0, 1)
        circle(
          g,
          '#0b1f22',
          mix(s.start.x, s.x, f),
          mix(s.start.y, s.y, f) - Math.sin(f * Math.PI) * 24,
          6,
        )
      } else if (s.kind === 2) {
        const r = smokeRadius(s)
        if (r > 0) {
          circle(g, '#c6c8bede', s.x, s.y, r)
          for (let i = 0; i < 14; i++)
            glow(
              g,
              '#e7e6d6',
              s.x + Math.cos(i + t * 0.17) * r * 0.62,
              s.y + Math.sin(i + t * 0.17) * r * 0.61,
              r * 0.76,
            )
        }
      } else if (s.kind === 6) drawSwarm(g, s, t, s)
      else if (s.kind === 5) corridor(g, s, s.angle, t, s)
      else this.area(s, s.kind, s.angle, false)
    }
    this.air.draw(g, t, prefs.detail, a)
    if (m.selected >= 0) {
      const b = target(m, this.toWorld(this.cursor))
      g.setLineDash([5, 6])
      line(g, '#fff7c8', 2, a.x, a.y, b.x, b.y)
      g.setLineDash([])
      this.area(b, m.selected, m.rotation, true)
    }
  }
  private area(p: Point, i: number, angleRad: number, friendly: boolean) {
    const g = this.g,
      r = gear[i].r,
      c = friendly ? '#fbcd72' : '#ff6336'
    if (i === 6) return drawSwarm(g, p, this.m.time)
    if (i === 5) return corridor(g, p, angleRad, this.m.time)
    place(g, p, angleRad)
    circle(g, c + '33', 0, 0, r)
    ring(g, c, 0, 0, r, 2)
    g.restore()
  }
}
