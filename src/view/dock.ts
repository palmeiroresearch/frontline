import { harbor, warehouseWalls } from './port'
import { dist, random, TAU, xy } from '../core/math'
import { dock, radius } from '../game/dock'
import { teams } from '../game/domination'
import type { Island } from '../game/island'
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
  timer,
  type Ctx,
} from './draw'

const colors = ['#fff2c6', '#59d5ff', '#ff785e']
const pad = 222
// El agua se repite sin estirar la textura del muelle. La cubierta, las sombras
// de las grúas y las mercancías se hornean una vez al iniciar la ronda.
let sea: CanvasPattern | null = null
function water() {
  const g = surface(512),
    r = random(71)
  rect(g, '#1a4958', 0, 0, 512, 512)
  for (let i = 0; i < 5500; i++) {
    const x = r(0, 512),
      y = r(0, 512),
      l = r(4, 74)
    const c = i % 2 ? '#0d324718' : '#54b2ac10'
    for (const k of x + l > 512 ? [0, -512] : [0]) {
      line(g, c, r(1, 6), x + k, y, x + k + l * 0.36, y + r(-4, 4), x + k + l, y)
      if (i % 13 === 0) line(g, '#a8eddf34', 1, x + k, y, x + k + l * 0.38, y - 1)
    }
  }
  return g.createPattern(g.canvas, 'repeat')
}
export function dockArt(map: Island) {
  const { w, h } = dock,
    r = random(73)
  const g = surface(w + 2 * pad, h + 2 * pad)
  sea ??= water()
  g.translate(pad, pad)
  g.shadowColor = '#03161dd4'
  g.shadowBlur = 32
  g.shadowOffsetY = 9
  rect(g, '#18292c', -19, -19, w + 38, h + 38)
  g.shadowBlur = g.shadowOffsetY = 0
  for (let x = 0; x < w; x += 128)
    for (let y = 0; y < h; y += 96) {
      rect(g, '#555c5a', x, y, 128, 96)
      rect(g, ['#767a70', '#797c72', '#7c8075', '#777e76'][Math.floor(r(0, 4))], x + 1, y + 1, 127, 95)
      rect(g, '#fff8cb33', x + 1, y + 1, 127, 1)
      for (let i = 0; i < 4; i++)
        circle(g, '#272f2d70', x + (i % 2 ? 121 : 7), y + (i > 1 ? 89 : 7), 1.3)
    }
  for (const y of [152, h - 152]) {
    rect(g, '#303f4352', 0, y - 47, w, 94)
    for (const k of [-1, 1]) {
      rect(g, '#f5ce6db3', 0, y + 44 * k, w, 3)
      for (const offset of [-2, 2]) rect(g, '#22292426', 0, y + 22 * k + offset, w, 3)
    }
    for (let u = 0; u < w; u += 64) rect(g, '#f9f5d98c', u, y - 2, 27, 4)
  }
  // Marcas de estiba y alumbrado del borde
  for (const k of [0, 1, 2, 3]) {
    const l = k % 2 ? h : w
    g.save()
    g.translate(k === 1 || k === 2 ? w : 0, k >= 2 ? h : 0)
    g.rotate((k * Math.PI) / 2)
    rect(g, '#a9ac99', 0, -14, l, 14)
    rect(g, '#262d2a', 0, 0, l, 14)
    for (let x = 0; x < l - 10; x += 26) poly(g, '#ffbe51', x, 13, x + 8, 1, x + 20, 1, x + 12, 13)
    for (let x = 65; x < l; x += 128) {
      rect(g, '#1b262b', x - 17, -23, 35, 15)
      for (let i = -14; i < 17; i += 5) rect(g, '#394447', x + i, -22, 2, 12)
      circle(g, '#22292c', x, -6, 7)
      circle(g, '#687477', x - 1, -8, 5)
      if (x % 256 === 65) {
        glow(g, '#ffd1877d', x, -16, 45)
        rect(g, '#fff8c8', x - 7, -16, 14, 3)
      }
    }
    g.restore()
  }
  for (const side of [1, 2]) {
    const col = colors[side],
      x = side === 1 ? 118 : w - 118
    rect(g, col + '22', x - 99, 18, 198, h - 36)
    rect(g, col + 'af', x + (side === 1 ? 90 : -94), 18, 4, h - 36)
    for (const y of [520, 1016]) {
      label(g, '09', x, y, 89, '#ede7c995', 'center', stamp)
      label(g, 'P U E R T O', x, y - 57, 16, '#fff6d6bc', 'center', mono)
      rect(g, '#eae6ca80', x - 44, y + 52, 88, 3)
    }
    place(g, xy(x, h / 2), side === 1 ? 0 : Math.PI)
    for (let j = -1; j <= 1; j++) line(g, col + 'bd', 10, 22 * j - 9, -29, 22 * j + 9, 0, 22 * j - 9, 29)
    g.restore()
  }
  for (const y of [53, h - 53])
    for (const x of [493, 1152, 1811])
      label(g, '//  D Á R S E N A   0 9  //', x, y, 20, '#fff9d98f', 'center', mono)
  for (let i = 0; i < 400; i++) {
    const x = r(32, w - 32),
      y = r(32, h - 32)
    glow(g, i % 2 ? '#262f3042' : '#ece6c523', x, y, r(10, 90))
  }
  for (const angle of [0, Math.PI]) {
    place(g, xy(w / 2, h / 2), angle)
    place(g, xy(-676, -560), 0.48)
    for (const x of [0, 104]) rect(g, '#11212e2b', x, 0, 10, 740)
    for (let y = 0; y < 680; y += 89) line(g, '#11212e21', 7, 8, y, 104, y + 44, 8, y + 89)
    g.restore()
    g.restore()
  }
  harbor(g)
  warehouseWalls(g, map)
  const crates = map.items.filter((o) => o.type !== 'wall')
  for (const o of crates) {
    const x = o.x - dock.x,
      y = o.y - dock.y,
      b = o.w,
      c = o.h
    rect(g, '#0f1c2240', x + 9, y + 11, b + 5, c + 5)
    poly(
      g,
      '#16222669',
      x,
      y,
      x + b,
      y,
      x + b + 13,
      y + 16,
      x + b + 13,
      y + c + 16,
      x + 13,
      y + c + 16,
      x,
      y + c,
    )
  }
  for (const o of crates) {
    const vertical = o.h > o.w
    const b = Math.max(o.w, o.h),
      c = Math.min(o.w, o.h)
    place(g, xy(o.x - dock.x + o.w / 2, o.y - dock.y + o.h / 2), vertical ? Math.PI / 2 : 0)
    g.translate(-b / 2, -c / 2)
    rect(g, '#172b30', -1, -1, b + 2, c + 2)
    if (o.type === 'container') {
      const tint = ['#2a767b', '#b75436', '#ba8035', '#456072', '#566658'][o.id % 5]
      rect(g, tint, 1, 1, b - 2, c - 2)
      for (let i = 7; i < b - 7; i += 8) {
        rect(g, '#121e2747', i, 5, 4, c - 10)
        rect(g, '#ffefc637', i + 4, 5, 1, c - 10)
      }
      rect(g, '#ffeecd78', 1, 1, b - 2, 2)
      rect(g, '#14202b62', 1, c - 5, b - 2, 4)
      for (const x of [4, b - 6]) {
        rect(g, '#252b325a', x, 2, 3, c - 4)
        rect(g, '#d9d4c1', x, 2, 2, 4)
        rect(g, '#d9d4c1', x, c - 6, 2, 4)
      }
      rect(g, '#193038a8', 11, 9, 36, 14)
      label(g, 'FL–09', 29, 16, 10, '#f6e6bd', 'center', mono)
      rect(g, '#fdd05c', b - 24, c - 15, 13, 6)
    } else if (o.type === 'sand') {
      const n = Math.round(b / 19),
        stride = b / n
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < n; i++) {
          const x = i * stride + 1,
            y = (j * c) / 2 + 1
          rect(g, '#967852', x, y, stride - 1, c / 2 - 1)
          rect(g, '#bda781', x + 1, y + 1, stride - 4, c / 2 - 4)
          rect(g, '#ded0a8', x + 2, y + 2, stride - 6, 2)
        }
    } else {
      rect(g, '#8b653e', 2, 2, b - 4, c - 4)
      for (let i = 5; i < b - 6; i += 8) rect(g, '#54371f', i, 4, 1, c - 8)
      line(g, '#c79f62', 5, 4, 4, b - 4, c - 4)
      line(g, '#c79f62', 5, b - 4, 4, 4, c - 4)
      for (const x of [7, b - 10]) rect(g, '#363e38', x, 0, 3, c)
    }
    g.restore()
  }
  for (let i = 0; i < 51000; i++)
    rect(g, i % 2 ? '#24292929' : '#fff8cf29', r(0, w), r(0, h), r(0.5, 3), r(0.5, 2))
  const radar = surface(w / 2, h / 2)
  radar.drawImage(g.canvas, pad, pad, w, h, 0, 0, w / 2, h / 2)
  return { floor: g.canvas, radar: radar.canvas }
}
export function drawDock(
  g: Ctx,
  m: Match,
  floor: HTMLCanvasElement,
  box: { x: number; y: number; w: number; h: number },
) {
  if (sea) {
    g.fillStyle = sea
    g.fillRect(box.x - 30, box.y - 30, box.w + 60, box.h + 60)
  }
  g.drawImage(floor, dock.x - pad, dock.y - pad)
  for (const p of m.dom!.points) {
    const c = p.contested ? '#ffbc44' : colors[p.owner]
    const { x, y } = p
    circle(g, c + '26', x, y, radius)
    ring(g, '#101c2599', x, y, radius, 6)
    ring(g, c, x, y, radius, 3)
    ring(g, c + '85', x, y, radius - 7 - 3 * Math.sin(m.time * 2), 1)
    for (let i = 0; i < 12; i++) {
      place(g, p, (i * TAU) / 12)
      rect(g, c, radius - 13, -2, 10, 4)
      g.restore()
    }
    label(g, p.letter, x, y, 78, c + '9a', 'center', stamp)
    if (p.progress) {
      g.beginPath()
      g.arc(x, y, radius - 7, -TAU / 4, TAU * (p.progress - 0.25))
      g.strokeStyle = colors[p.claim]
      g.lineWidth = 7
      g.stroke()
    }
    const text = p.contested
      ? 'EN DISPUTA'
      : p.progress
        ? Math.floor(p.progress * 100) + ' %'
        : teams[p.owner].toUpperCase()
    rect(g, ink, x - 45, y - radius - 10, 90, 20)
    label(g, p.letter + '   /   ' + text, x, y - radius, 13, c)
  }
}
export function dockBounds(w: number, h: number) {
  const k = Math.min((w - 30) / dock.w, (h - 96) / dock.h)
  return { x: (w - k * dock.w) / 2, y: (h - k * dock.h) / 2, w: k * dock.w, h: k * dock.h }
}
export function dockMap(g: Ctx, m: Match, im: HTMLCanvasElement, w: number, h: number, mini: boolean) {
  const s = Math.min(222, w * 0.26, h * 0.325),
    {
      x,
      y,
      w: b,
      h: c,
    } = mini ? { x: w - s - 16, y: 15, w: s, h: (s * dock.h) / dock.w } : dockBounds(w, h)
  const k = b / dock.w,
    u = (n: number) => x + (n - dock.x) * k,
    v = (n: number) => y + (n - dock.y) * k,
    a = m.player
  if (!mini) {
    rect(g, '#07141c', 0, 0, w, h)
    label(g, 'DOMINACIÓN    /    DÁRSENA 09', w / 2, y - 24, 21, '#fff6df', 'center', stamp)
    label(g, 'TOCA PARA MARCAR   ·   M  /  VOLVER', w / 2, y + c + 22, 15)
  }
  rect(g, ink, x - 3, y - 3, b + 6, c + 6)
  g.drawImage(im, x, y, b, c)
  rect(g, '#08182055', x, y, b, c)
  for (const p of m.dom!.points) {
    const col = p.contested ? '#ffc346' : colors[p.owner],
      r = mini ? 8 : Math.max(14, radius * k)
    circle(g, '#0c1c24cf', u(p.x), v(p.y), r)
    ring(g, col, u(p.x), v(p.y), r, 2)
    label(g, p.letter, u(p.x), v(p.y), mini ? 12 : 21, col)
  }
  const dot = (xx: number, yy: number, ally: boolean) => {
    const x = u(xx),
      y = v(yy),
      r = mini ? 2.6 : 5
    circle(g, '#0b1820', x, y, r + 1)
    circle(g, colors[ally ? a.team : 3 - a.team], x, y, r)
  }
  if (m.radar) for (const [x, y, t] of m.radar) dot(x, y, t === 2)
  else
    for (const b of m.actors)
      if (b !== a && b.hp && (a.team === b.team || m.uav || m.time - b.shotAt < 1.2))
        dot(b.x, b.y, a.team === b.team)
  if (m.marker) ring(g, orange, u(m.marker.x), v(m.marker.y), 7, 2)
  place(g, xy(u(a.x), v(a.y)), a.angle)
  poly(g, '#0a151c', 10, 0, -7, -7, -4, 0, -7, 7)
  poly(g, '#fff8da', 8, 0, -5, -5, -2, 0, -5, 5)
  g.restore()
}
export function scoreBar(g: Ctx, m: Match, w: number) {
  const a = m.player,
    d = m.dom!,
    x = w < 560 ? 141 : w / 2
  const factor = w < 560 ? 0.78 : 1
  g.save()
  g.translate(x, 12)
  g.scale(factor, factor)
  rect(g, ink, -152, 0, 304, 50)
  for (const i of [1, 2]) {
    const side = i === 1 ? -1 : 1
    const col = colors[i]
    label(g, String(d.scores[i]), side * 72, 23, 24, col, 'center', stamp)
    label(g, teams[i].toUpperCase(), side * 121, 18, 15, col)
    label(g, i === a.team ? 'TU EQUIPO' : 'RIVAL', side * 121, 33, 10, '#e9eff1')
    rect(g, col + '35', side * 52, 46, side * 100, 4)
    rect(g, col, side * 52, 46, side * 100 * Math.min(1, d.scores[i] / d.limit), 4)
  }
  label(g, timer(Math.ceil(d.remaining)), 0, 13, 14, '#fff', 'center', mono)
  rect(g, ink, -37, 50, 74, 17)
  label(g, 'META ' + d.limit, 0, 58, 12, '#f6e6bc')
  d.points.forEach((p, j) => {
    const u = (j - 1) * 26,
      col = p.contested ? '#ffbf4a' : colors[p.owner]
    rect(g, col, u - 10, 25, 20, 20)
    label(g, p.letter, u, 35, 15, '#0f1a1e')
    if (p.progress) rect(g, colors[p.claim], u - 10, 45, p.progress * 20, 3)
  })
  g.restore()
}
export function captureHint(m: Match) {
  const a = m.player
  if (!a.hp) return 'REAPARICIÓN EN ' + Math.max(0, a.respawnAt - m.time).toFixed(1) + ' s'
  const p = m.dom!.points.find((p) => dist(a, p) <= radius)
  if (!p) return ''
  if (p.contested) return p.letter + '  /  EN DISPUTA'
  if (p.owner === a.team) return ''
  return (
    (p.owner ? 'NEUTRALIZANDO ' : 'CAPTURANDO ') +
    p.letter +
    '  /  ' +
    Math.floor(p.progress * 100) +
    ' %'
  )
}
