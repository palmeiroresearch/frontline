import { random, TAU, type Point } from '../core/math'
import type { Event } from '../game/model'
import { circle, glow, line, poly, rect, ring, surface, type Ctx } from './draw'

// Los gradientes se crean una vez. No consumen el generador de la simulación.
const colors = ['#ff9631', '#a1efff', '#ffe794', '#a4ffbf', '#fff8ed', '#dec7a3', '#4f504c']
const flares = colors.map((col) => {
  const c = surface(96)
  glow(c, col, 48, 48, 48)
  return c.canvas
})
type Kind = 'burst' | 'glint' | 'shell' | 'trail' | 'puff' | 'shock' | 'chip' | 'spray'
type Particle = Point & {
  kind: Kind
  vx: number
  vy: number
  born: number
  life: number
  r: number
  color: number
  spin: number
}
const barrel = [25, 38, 32, 45, 36]
export class Particles {
  private pool: Particle[] = []
  private n = 0
  private rand = random(9395)
  private reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  clear() {
    this.n = 0
  }
  emit(e: Event, time: number, detail: number) {
    const q = this.reduce ? 0 : detail,
      limit = [78, 190, 360][q],
      rng = this.rand
    if (this.n >= limit) return
    let x = e.x,
      y = e.y
    const add = (kind: Kind, life: number, r: number, color: number, speed = 0, dir = 0) => {
      if (this.n >= limit) return
      const p = this.pool[this.n] ?? (this.pool[this.n] = {} as Particle)
      this.n++
      p.x = x
      p.y = y
      p.kind = kind
      p.born = time
      p.color = color
      p.r = r
      p.life = life
      p.vx = Math.cos(dir) * speed
      p.vy = Math.sin(dir) * speed
      p.spin = rng(-9, 9)
    }
    const spray = (kind: Kind, n: number, color: number, velocity: number) => {
      for (let i = 0; i < n && this.n < limit; i++)
        add(kind, rng(0.21, 0.58), rng(1.2, 3.5), color, rng(velocity * 0.25, velocity), rng(0, TAU))
    }
    switch (e.kind) {
      case 'shot': {
        const a = e.angle
        if (q) add('shell', 0.6, 3, 2, rng(72, 115), a + rng(1.3, 2.3))
        x += Math.cos(a) * barrel[e.value]
        y += Math.sin(a) * barrel[e.value]
        add('burst', 0.095, e.value === 3 || e.value === 4 ? 58 : 37, 0)
        for (let i = 0; i < q; i++) add('trail', 0.12, 1.7, 2, rng(150, 335), a + rng(-0.37, 0.37))
        if (q) add('puff', 0.36, 13, 5, 69, a)
        break
      }
      case 'spark':
        add('burst', 0.13, 26, 2)
        spray('trail', 3 + 3 * q, 2, 285)
        if (q) add('puff', 0.36, 18, 5, 19, -1)
        break
      case 'hit':
        spray('spray', 2 + q, 0, 114)
        break
      case 'plate':
        add('burst', 0.23, e.value ? 59 : 32, 1)
        if (e.value === 2) {
          add('shock', 0.38, 36, 1)
          spray('glint', 3 + q, 1, 86)
        } else if (e.value === 1) {
          add('shock', 0.28, 42, 1)
          spray('chip', 6 + 4 * q, 1, 218)
        } else spray('trail', 3, 1, 124)
        break
      case 'crate':
        add('burst', 0.31, 88, e.value ? 2 : 3)
        add('shock', 0.38, 64, e.value ? 2 : 3)
        spray('glint', 7 + q * 5, e.value ? 2 : 3, 205)
        break
      case 'blast':
      case 'droneHit':
      case 'flash': {
        const r = e.value || 105
        add('burst', 0.36, r * 1.7, e.kind === 'flash' ? 4 : 0)
        add('shock', 0.39, r, 2)
        if (e.kind === 'flash') break
        for (let i = 0; i < 4 + q * 3; i++)
          add('puff', rng(0.65, 1.2), r * 0.39, i % 2 ? 5 : 6, rng(32, 165), rng(0, TAU))
        spray('trail', 9 + q * 7, 0, 480)
        spray('chip', 3 + q * 2, 5, 290)
        break
      }
      case 'track':
      case 'step':
        if (!q) return
        if (e.value) add('shock', 0.46, 21, 1)
        else add('puff', 0.32, 10, 5, 23, e.angle + Math.PI)
    }
  }
  draw(g: Ctx, t: number) {
    g.save()
    for (let i = this.n - 1; i >= 0; i--) {
      const p = this.pool[i],
        age = Math.max(0, t - p.born),
        f = age / p.life
      if (f >= 1) {
        this.pool[i] = this.pool[--this.n]
        this.pool[this.n] = p
        continue
      }
      const k = 1 - f,
        move = age * (1 - 0.42 * f),
        x = p.x + p.vx * move,
        y = p.y + p.vy * move,
        r = p.r
      const light = p.kind === 'burst' || p.kind === 'trail' || p.kind === 'glint'
      g.globalCompositeOperation = light ? 'lighter' : 'source-over'
      g.globalAlpha = k * (this.reduce ? 0.48 : 1)
      switch (p.kind) {
        case 'burst':
        case 'puff': {
          const burst = p.kind === 'burst',
            s = burst ? r * (1 + f * 0.2) : r * (0.42 + f)
          const cy = burst ? y : y - 15 * f
          if (!burst) g.globalAlpha *= 0.5
          g.drawImage(flares[p.color], x - s, cy - s, s * 2, s * 2)
          if (burst) {
            circle(g, '#fffcdd', x, y, r * 0.21 * k)
            g.globalAlpha *= 0.48
            g.drawImage(flares[p.color], x - r, y - r * 0.09, r * 2, r * 0.18)
          }
          break
        }
        case 'shock':
          g.globalAlpha *= 0.76
          ring(g, colors[p.color], x, y, r * Math.sqrt(f), 0.7 + 2.4 * k)
          break
        case 'trail': {
          const dx = p.vx * 0.048 * k,
            dy = p.vy * 0.048 * k
          line(g, colors[p.color], r * k, x - dx, y - dy, x, y)
          circle(g, '#fffce5', x, y, 1.2 * k)
          break
        }
        case 'glint': {
          const s = r * (1 + Math.sin(f * Math.PI)) * k,
            cy = y - 24 * f * k
          g.drawImage(flares[p.color], x - 12, cy - 12, 24, 24)
          poly(
            g,
            '#fffee1',
            x,
            cy - 2 * s,
            x + s * 0.3,
            cy - s * 0.26,
            x + s * 1.5,
            cy,
            x + s * 0.3,
            cy + s * 0.26,
            x,
            cy + 2 * s,
            x - s * 0.3,
            cy + s * 0.26,
            x - s * 1.5,
            cy,
            x - s * 0.3,
            cy - s * 0.26,
          )
          break
        }
        case 'shell':
        case 'chip': {
          const h = 15 * Math.abs(Math.sin(f * 4.8)) * k
          circle(g, '#08191d77', x, y + 2, 2)
          g.save()
          g.translate(x, y - h)
          g.rotate(p.spin * (1 + f))
          if (p.kind === 'shell') {
            rect(g, '#9d621a', -3, -1, 6, 3)
            rect(g, '#ffe397', -3, -1, 6, 1.6)
          } else poly(g, colors[p.color], -r, -r, r * 1.7, -r * 0.5, 0, r * 1.4)
          g.restore()
          break
        }
        case 'spray':
          circle(g, '#9b392b', x, y, r * k)
          break
      }
    }
    g.restore()
  }
}
