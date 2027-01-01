import { equipped, shortNames } from '../game/support'
import { plateFill, plateCount, plates } from '../game/armor'
import { scoreBar, captureHint } from './dock'
import { swarm } from '../game/swarm'
import { run } from '../game/airstrike'
import { angle, dist, offset, xy, type Point } from '../core/math'
import { district } from '../game/island'
import { nearby } from '../game/inventory'
import type { Match } from '../game/match'
import { gear, guns } from '../game/rules'
import {
  circle,
  ink,
  label,
  line,
  mono,
  orange,
  place,
  poly,
  rect,
  stamp,
  timer,
  type Ctx,
} from './draw'
import { weapons } from './sprites'
import { drawMap } from './map'
export function hud(
  g: Ctx,
  m: Match,
  im: HTMLCanvasElement,
  w: number,
  h: number,
  pointer: Point,
  hit: number,
  touch: boolean,
) {
  const ratio = Math.min(1, w / 430, h / 440)
  if (ratio < 1) {
    g.save()
    g.scale(ratio, ratio)
    pointer = xy(pointer.x / ratio, pointer.y / ratio)
    w /= ratio
    h /= ratio
  }
  const a = m.player,
    gun = a.current,
    z = m.zone,
    mid = w / 2,
    small = h < 520 || w < 790
  const s = Math.min(172, w * 0.213, h * 0.246)
  drawMap(g, m, im, w, h, true)
  if (m.dom) scoreBar(g, m, w)
  else {
    label(g, (touch ? '' : 'M   /   ') + district(a).toUpperCase(), w - 17 - s / 2, s + 27, 13)
    rect(g, ink, 16, 16, small ? 154 : 210, 46)
    rect(g, orange, 16, 16, 4, 46)
    label(g, m.training ? 'LIBRE' : String(m.alive), 33, 38, 24, '#fff5dc', 'left', stamp)
    if (!m.training) label(g, 'VIVOS', 68, 40, 15, '#ced6cb', 'left')
    label(
      g,
      a.kills + (a.kills === 1 ? '  BAJA' : '  BAJAS'),
      small ? 160 : 208,
      39,
      16,
      orange,
      'right',
    )
    if (!m.training) {
      rect(g, ink, 16, 64, small ? 154 : 210, 27)
      label(
        g,
        (z.closing ? 'CIERRE ' : 'ZONA 0' + (z.stage + 1) + '  ') + timer(z.left),
        31,
        78,
        13,
        '#b3e3ff',
        'left',
        mono,
      )
    }
    if (m.leader && !small && !touch)
      label(
        g,
        'LÍDER   ' + m.leader.name.toUpperCase() + '  /  ' + m.leader.kills,
        19,
        110,
        14,
        '#ffdd99',
        'left',
        '700 "Barlow Condensed"',
        3,
      )
  }
  if (m.mission)
    label(
      g,
      'OBJETIVO   ' + m.mission.target.name + ' · ' + timer(m.mission.left),
      19,
      touch ? 217 : 134,
      15,
      '#ffdb79',
      'left',
      '700 "Barlow Condensed"',
      3,
    )
  if (!small)
    m.feed.forEach((l, i) => {
      if (m.time - l.at < 4) label(g, l.text, w - 18, s + 63 + i * 21, 13, '#fff3d6', 'right', mono, 4)
    })
  if (m.uav)
    label(
      g,
      'UAV · ' + Math.ceil(m.uav) + ' s',
      w - 18,
      s + 144,
      15,
      '#b6ef96',
      'right',
      '700 "Barlow Condensed"',
      3,
    )
  if (!small && !m.dom) {
    const bearing = ((a.angle * 180) / Math.PI + 450) % 360
    rect(g, ink, mid - 142, 16, 284, 40)
    for (let j = -3; j <= 3; j++) {
      const n = (Math.round(bearing / 15) * 15 + 360 + 15 * j) % 360
      label(
        g,
        ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][n / 45] || String(n),
        mid + j * 39,
        34,
        14,
        j ? '#d6dbd8' : orange,
      )
    }
    poly(g, orange, mid - 5, 52, mid + 5, 52, mid, 46)
  }
  const y = touch ? 95 : h - 26,
    bar = small ? 150 : 230
  rect(g, ink, 16, touch ? y : y - 75, bar + 24, 84)
  const top = touch ? y + 16 : y - 59
  label(g, '+  ' + Math.ceil(a.hp), 28, top, 20, a.hp < 35 ? '#ff6f50' : '#fff8eb', 'left')
  label(g, m.dom ? a.kills + ' BAJAS' : '$' + a.cash, bar + 28, top, 16, '#a6f1b5', 'right')
  rect(g, '#4c5351', 28, top + 16, bar, 9)
  rect(g, '#e0efd2', 28, top + 16, (bar * a.hp) / 100, 9)
  const width = (bar - 8) / plates
  for (let i = 0; i < plates; i++) {
    const left = 28 + i * (width + 4),
      amount = width * plateFill(a.armor, i)
    rect(g, '#334955', left, top + 29, width, 7)
    rect(g, '#399bdd', left, top + 29, amount, 7)
    rect(g, '#91e5ff', left, top + 29, amount, 3)
  }
  rect(g, orange, 28, top + 38, (bar * a.stamina) / 100, 2)
  label(g, (touch ? '' : '[H]  ') + 'BOTIQUÍN ×' + a.med, 28, top + 54, 13, '#dee6da', 'left')
  if (!small)
    label(g, 'PLACAS ' + plateCount(a.armor) + '/3', bar + 28, top + 54, 13, '#97d7ff', 'right')
  if (!touch) {
    const x = w - (small ? 202 : 259),
      ay = h - 102
    rect(g, ink, x, ay, w - x - 16, 86)
    label(
      g,
      a.car ? (a.car.boat ? 'LANCHA' : 'TODOTERRENO') : guns[gun.id].name.toUpperCase(),
      x + 13,
      ay + 16,
      17,
      orange,
      'left',
    )
    label(
      g,
      String(a.car ? Math.ceil(a.car.hp) : gun.ammo),
      x + 13,
      ay + 46,
      29,
      '#fff9e8',
      'left',
      stamp,
    )
    if (!a.car) {
      label(g, '/ ' + gun.stock, x + 51, ay + 51, 16, '#e1e4d9', 'left')
      g.save()
      g.globalAlpha = 0.88
      g.filter = 'brightness(2.3)'
      g.drawImage(weapons[gun.id], w - (small ? 101 : 158), ay + 13, small ? 79 : 133, 43)
      g.restore()
    }
    const other = a.guns[1 - a.slot]
    label(
      g,
      a.car
        ? '[V] SALIR'
        : gun.reload
          ? 'RECARGANDO…'
          : !gun.ammo
            ? 'SIN MUNICIÓN'
            : other
              ? '[Q]  ' + guns[other.id].name.toUpperCase()
              : '[E]  BUSCAR ARMA',
      x + 13,
      ay + 72,
      13,
      '#d5dddd',
      'left',
    )
    if (gun.reload) rect(g, orange, x, ay + 83, (w - x - 16) * (1 - gun.reload / guns[gun.id].reload), 3)
  }
  if (!small && !touch) {
    const slots = equipped(m)
    const d = Math.min(74, (w - 536) / slots.length)
    if (d >= 36)
      slots.forEach((i, index) => {
        const l = mid + d * (index - slots.length / 2),
          active = i >= 0 && m.selected === i
        rect(g, active ? orange : ink, l, h - 72, d - 3, 56)
        if (i < 0) {
          label(g, '+', l + d / 2, h - 56, 20, '#89b9c6')
          label(g, 'VACÍO', l + d / 2, h - 34, 12, '#89b9c6')
          return
        }
        const c = a.inventory[i] ? (active ? '#121b1d' : '#fff5dc') : '#98a1a1'
        label(g, gear[i].key, l + 9, h - 57, 15, active ? '#131a1d' : orange)
        label(g, String(a.belt.length && i >= 3 ? 1 : a.inventory[i]), l + d - 14, h - 57, 15, c)
        label(g, shortNames[i], l + d / 2 - 2, h - 34, d < 48 ? 11 : 14, c)
        if (index === 3 && a.belt.length === 2) rect(g, '#79e3d2', l, h - 18, d - 3, 2)
      })
  }
  if (m.marker) {
    const dir = angle(a, m.marker),
      q = offset(xy(mid, h / 2), Math.min(dist(a, m.marker), h * 0.31), dir)
    label(
      g,
      '◆ ' + Math.ceil(dist(a, m.marker) / 4) + ' m',
      q.x,
      q.y,
      15,
      '#8ef9ff',
      'center',
      '700 "Barlow Condensed"',
      3,
    )
  }
  const incoming = m.strikes.find((s) => s.kind === 5)
  if (incoming) {
    const top = m.dom ? 99 : small ? 64 : 76
    const remaining = Math.max(0, -incoming.age)
    const title = remaining
      ? 'ATAQUE AÉREO   /   ' + remaining.toFixed(1) + ' s'
      : 'ATAQUE AÉREO   /   IMPACTO'
    const y = small && w < 600 ? h * 0.29 : top
    rect(g, ink, mid - 103, y - 14, 206, 29)
    rect(g, orange, mid - 103, y + 14, 206 * (1 - remaining / run.warning), 2)
    label(g, title, mid, y, 15, '#ffbe7d')
  }
  const fleet = m.strikes.find((s) => s.kind === 6)
  if (fleet && !incoming) {
    const y = small && w < 600 ? h * 0.29 : m.dom ? 99 : 76
    rect(g, ink, mid - 118, y - 14, 236, 29)
    const n = swarm.count - fleet.count + fleet.flight!.dives.length
    label(
      g,
      'ENJAMBRE   /   ' + n + ' DRONES   /   ' + Math.ceil(swarm.life - fleet.age) + ' s',
      mid,
      y,
      15,
      '#82f2d9',
    )
  }
  if (a.hp && a.safeUntil > m.time && !m.training) {
    const x = small ? 16 : 26,
      y = touch ? 182 : small ? 96 : 99
    rect(g, ink, x, y, 162, 23)
    label(
      g,
      'PROTECCIÓN  ·  ' + (a.safeUntil - m.time).toFixed(1) + ' s',
      x + 81,
      y + 11.5,
      14,
      '#9dffe1',
    )
  }
  const o = nearby(m)
  const hint =
    (m.dom ? captureHint(m) : '') ||
    (a.heal
      ? 'CURANDO…'
      : m.selected >= 0
        ? 'CLIC  /  ' +
          gear[m.selected].name.toUpperCase() +
          (m.selected === 5 || m.selected === 7 ? '   [T] GIRAR' : '')
        : o
          ? '[E]  ' + o.label.toUpperCase()
          : !a.car && m.vehicle(a)
            ? '[V]  SUBIR'
            : m.until > m.time
              ? m.message
              : '')
  if (hint) {
    const y = touch ? Math.min(h * 0.655, h - 117) : small ? h * 0.69 : h * 0.68
    rect(g, ink, mid - 145, y - 16, 290, 32)
    const message = touch
      ? hint
          .replace(/\[[A-Z]\] ?/g, '')
          .replace('CLIC', 'LANZAR')
          .replace('   GIRAR', '')
      : hint
    label(g, message, mid, y, message.length > 34 ? 12 : 16)
  }
  if (!m.dom && !m.training && z.outside(a))
    label(g, '¡FUERA DE LA ZONA!', mid, 100, 23, '#ff8752', 'center', '700 "Barlow Condensed"', 4)
  if (!a.car) {
    const { x, y } = pointer
    for (let i = 0; i < 4; i++) {
      place(g, xy(x, y), (i * Math.PI) / 2)
      line(g, '#101317', 4, 6, 0, 14, 0)
      line(g, '#fff8e7', 2, 6, 0, 14, 0)
      if (hit > 0) line(g, orange, 3, 5, 5, 11, 11)
      g.restore()
    }
    circle(g, orange, x, y, 2)
  }
  if (ratio < 1) g.restore()
}
