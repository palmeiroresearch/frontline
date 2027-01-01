import { dockMap } from './dock'
import { gear } from '../game/rules'
import { halfRun, run } from '../game/airstrike'
import { angle, dist, TAU, type Point } from '../core/math'
import { districts, size } from '../game/island'
import type { Match } from '../game/match'
import {
  type Ctx,
  circle,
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
  timer,
} from './draw'
import { plane } from './sprites'
export function bounds(w: number, h: number) {
  const side = Math.min(w - 26, h - 65)
  return { x: (w - side) / 2, y: (h - side) / 2 - 12, w: side, h: side }
}
export function drawMap(g: Ctx, m: Match, im: HTMLCanvasElement, w: number, h: number, mini = false) {
  if (m.dom) return dockMap(g, m, im, w, h, mini)
  const p = m.player,
    f = p.flight !== 'ground',
    s = mini ? Math.min(172, w * 0.213, h * 0.246) : bounds(w, h).w
  let x = mini ? w - s - 17 : bounds(w, h).x,
    y = mini ? 16 : bounds(w, h).y
  const scale = s / (mini ? 1320 : size),
    z = m.zone,
    t = m.time
  if (!mini) {
    rect(g, '#0d181e', 0, 0, w, h)
    for (let i = 0; i < w; i += 36) rect(g, '#a4c0c50b', i, 0, 1, h)
    for (let i = 0; i < h; i += 36) rect(g, '#a4c0c50b', 0, i, w, 1)
    const spacious = x > 209 && h > 510
    if (spacious) {
      const left = x / 2
      label(g, 'OPERACIÓN', left, h * 0.22, 15, orange)
      label(g, 'ISLA BRUMA', left, h * 0.22 + 38, Math.min(41, x * 0.16), '#fff4de', 'center', stamp)
      label(
        g,
        m.training ? 'ENTRENAMIENTO' : m.alive + ' SUPERVIVIENTES',
        left,
        h * 0.22 + 88,
        14,
        '#b6c7c6',
        'center',
        mono,
      )
      label(g, f ? 'ALTITUD' : 'ZONA 0' + (z.stage + 1), left, h * 0.56, 15, orange)
      label(
        g,
        f ? Math.ceil(p.altitude) + ' m' : m.training ? 'LIBRE' : timer(z.left),
        left,
        h * 0.56 + 36,
        33,
        '#fff4de',
        'center',
        stamp,
      )
      const right = w - x + 34
      label(g, 'LEYENDA', right, h * 0.29, 16, orange, 'left')
      const rows = [
        ['▶', '#ff7a35', 'Tu posición'],
        ['$', '#8ef9b6', 'Estación de compra'],
        ['◎', '#ffd567', 'Contrato'],
        ['○', '#ffffff', 'Próxima zona'],
        ['✛', '#83dbff', 'Marcador'],
      ]
      rows.forEach(([icon, c, name], i) => {
        label(g, icon, right + 6, h * 0.29 + 42 + i * 34, 18, c, 'center', mono)
        label(g, name, right + 24, h * 0.29 + 42 + i * 34, 16, '#dbe4db', 'left')
      })
      label(g, 'CLIC · MARCAR', right, h * 0.29 + 223, 13, '#b6c7c6', 'left', mono)
    }
    for (let i = 0; i < 8; i++) {
      label(g, 'ABCDEFGH'[i], x + ((i + 0.5) * s) / 8, y - 11, 11, '#9cb3b4', 'center', mono)
      label(g, String(i + 1), x - 10, y + ((i + 0.5) * s) / 8, 11, '#9cb3b4', 'center', mono)
    }
    const hint =
      p.flight === 'plane'
        ? 'ESPACIO    /    SALTAR'
        : p.flight === 'fall'
          ? 'ESPACIO    /    ABRIR PARACAÍDAS'
          : p.flight === 'chute'
            ? 'WASD    /    DIRIGIR PARACAÍDAS'
            : 'M    /    VOLVER AL COMBATE'
    if (!matchMedia('(pointer:coarse)').matches) label(g, hint, w / 2, y + s + 22, 18, orange)
    else label(g, f ? Math.ceil(p.altitude) + ' m' : timer(z.left), w / 2, y + s + 22, 16, orange)
  }
  rect(g, '#0a1218', x - 4, y - 4, s + 8, s + 8)
  g.strokeStyle = '#f1e5bf9c'
  g.lineWidth = 1
  g.strokeRect(x - 1, y - 1, s + 2, s + 2)
  g.save()
  g.beginPath()
  g.rect(x, y, s, s)
  g.clip()
  if (mini) {
    x += s / 2 - p.x * scale
    y += s / 2 - p.y * scale
  }
  const pos = (p: Point) => ({ x: x + p.x * scale, y: y + p.y * scale })
  rect(g, '#1d4959', 0, 0, w, h)
  g.drawImage(im, x, y, size * scale, size * scale)
  rect(g, '#0727363b', 0, 0, w, h)
  for (let i = 1; i < 8; i++) {
    rect(g, '#e5e6ca33', x + ((i * size) / 8) * scale, y, 1, size * scale)
    rect(g, '#e5e6ca33', x, y + ((i * size) / 8) * scale, size * scale, 1)
  }
  const c = pos(z),
    n = pos(z.next),
    a = pos(p)
  if (!m.training) {
    g.fillStyle = '#207dff63'
    g.beginPath()
    g.rect(0, 0, w, h)
    g.arc(c.x, c.y, z.r * scale, 0, TAU)
    g.fill('evenodd')
    ring(g, '#79d7ff', c.x, c.y, z.r * scale, 2)
    ring(g, '#f8f5e1', n.x, n.y, z.next.r * scale, 1.35)
    if (dist(p, z.next) > z.next.r) line(g, '#e2f6f899', 1, a.x, a.y, n.x, n.y)
  }
  for (const i of m.loot) {
    if (i.used || (i.kind !== 'shop' && i.kind !== 'contract')) continue
    const b = pos(i),
      shop = i.kind === 'shop'
    circle(g, '#0c151dca', b.x, b.y, mini ? 7 : 8)
    if (shop) label(g, '$', b.x, b.y, 14, '#8ff5bf')
    else {
      ring(g, '#ffcf57', b.x, b.y, 4, 1.3)
      circle(g, '#ffcf57', b.x, b.y, 1.4)
    }
  }
  if (m.mission) {
    const b = pos(m.mission.point)
    circle(g, '#ffbc3544', b.x, b.y, 155 * scale)
    ring(g, '#ffcf57', b.x, b.y, 155 * scale, 2)
  }
  if (!mini)
    for (const [name, u, v] of districts) {
      const b = pos({ x: u, y: v })
      label(
        g,
        name.toUpperCase(),
        b.x,
        b.y - 17,
        Math.min(17, s * 0.025),
        '#fffbeb',
        'center',
        '700 "Barlow Condensed"',
        4,
      )
    }
  if (f) {
    const start = pos(m.flight.from),
      end = pos(m.flight.to)
    g.setLineDash([10, 8])
    line(g, '#fffff6', 2, start.x, start.y, end.x, end.y)
    g.setLineDash([])
    ring(g, orange, end.x, end.y, 6, 2)
  }
  if (m.radar) {
    for (const [u, v, air] of m.radar) {
      const q = pos({ x: u, y: v })
      circle(g, '#241011', q.x, q.y, 4)
      circle(g, air ? '#ffc679' : '#ff4e45', q.x, q.y, 3)
    }
  } else
    for (const b of m.actors) {
      if (!b.id || !b.hp || b.flight === 'plane') continue
      const air = b.flight !== 'ground'
      if ((f && air) || m.uav || t - b.shotAt < 1.2) {
        const v = pos(b)
        circle(g, '#241011', v.x, v.y, 4)
        circle(g, air ? '#ffc679' : '#ff4e45', v.x, v.y, 3)
      }
    }
  for (const strike of m.strikes)
    if (strike.kind === 6) {
      const b = pos(strike)
      circle(g, '#4bfff237', b.x, b.y, gear[6].r * scale)
      ring(g, '#72eddc', b.x, b.y, gear[6].r * scale, 2)
    } else if (strike.kind === 5 || strike.kind === 7) {
      place(g, pos(strike), strike.angle)
      g.lineCap = 'round'
      const r = halfRun * scale
      line(
        g,
        strike.kind === 7 ? '#b4e4eca8' : '#ff442878',
        (strike.kind === 7 ? gear[7].r : run.radius) * 2 * scale,
        -r,
        0,
        r,
        0,
      )
      line(g, '#fff9e7', 2, -r, 0, r, 0)
      poly(g, '#fff9e7', r + 5, 0, r - 4, -4, r - 4, 4)
      g.restore()
    }
  if (m.marker) {
    const v = pos(m.marker)
    line(g, '#97efff', 2, v.x - 10, v.y, v.x + 10, v.y)
    line(g, '#97efff', 2, v.x, v.y - 10, v.x, v.y + 10)
    ring(g, '#97efff', v.x, v.y, 7)
  }
  if (p.flight === 'plane') {
    place(g, a, angle(m.flight.from, m.flight.to))
    plane(g)
    g.restore()
  } else {
    ring(g, '#fff6e2', a.x, a.y, 10, 1.6)
    place(g, a, p.angle)
    poly(g, '#171e20', -8, -8, 14, 0, -8, 8, -5, 0)
    poly(g, orange, -6, -6, 11, 0, -6, 6, -3, 0)
    g.restore()
  }
  g.restore()
  if (mini) rect(g, ink, w - s - 17, s + 16, s, 23)
}
