import { shortNames } from '../game/support'
import { tossTime } from '../game/loot'
import type { Actor, Car, Item } from '../game/model'
import { circle, glow, label, line, orange, place, poly, rect, ring, surface, type Ctx } from './draw'

const black = '#10191b',
  steel = '#38454a',
  metal = '#849292',
  pale = '#e2dcc3'
export function weaponArt(id: number) {
  const g = surface(500, 160)
  g.scale(2, 2)
  g.translate(id === 0 ? 44 : 0, 0)
  const smg = id === 2,
    pistol = id === 0,
    shotgun = id === 4,
    sniper = id === 3
  const end = pistol ? 128 : smg ? 197 : 242
  if (!pistol) {
    poly(g, black, 7, 22, 32, 22, 55, 30, 82, 30, 78, 42, 48, 42, 7, 64)
    poly(g, steel, 11, 26, 29, 26, 54, 32, 63, 38, 46, 39, 11, 55)
    rect(g, black, 4, 21, 6, 44)
    rect(g, metal, 12, 24, 22, 2)
  }
  poly(g, black, 76, 38, 94, 42, 80, 72, 64, 69)
  poly(g, steel, 78, 43, 89, 44, 78, 69, 68, 66)
  line(g, black, 3, 86, 56, 101, 56, 109, 42)
  if (!pistol && !shotgun && !sniper) {
    poly(g, black, 108, 39, 129, 38, 131, 56, smg ? 129 : 138, 71, smg ? 113 : 118, 76, 111, 60)
    line(g, steel, 9, 118, 42, 121, 57, 127, 71)
  }
  rect(g, black, 65, 24, end - 65, 19)
  if (!pistol) {
    rect(g, steel, 130, 26, end - 84 - 65, 13)
    rect(g, black, end - 45, 18, 6, 12)
    rect(g, '#253138', end - 40, 23, 40, 20)
    rect(g, metal, end - 40, 28, 40, 3)
    rect(g, black, end - 40, 37, 40, 6)
    rect(g, black, end - 10, 27, 13, 14)
    for (let i = 133; i < end - 45; i += 7) rect(g, black, i, 28, 4, 4)
  }
  if (sniper) {
    rect(g, black, 106, 41, 25, 14)
    rect(g, steel, 108, 43, 20, 10)
    rect(g, black, 191, 26, 59, 11)
    rect(g, metal, 194, 27, 53, 2)
  }
  rect(g, steel, 68, 26, 56, 13)
  rect(g, metal, 66, 25, 57, 2)
  rect(g, black, 91, 29, 27, 5)
  rect(g, '#db7730', 81, 33, 5, 4)
  if (shotgun) {
    rect(g, '#a75e34', 145, 36, 54, 10)
    rect(g, black, 202, 36, 38, 6)
  }
  if (sniper) {
    rect(g, black, 73, 9, 74, 11)
    rect(g, black, 129, 5, 24, 18)
    rect(g, black, 70, 7, 14, 15)
    rect(g, steel, 85, 9, 45, 3)
    rect(g, black, 101, 5, 14, 22)
    rect(g, orange, 151, 6, 3, 15)
  } else if (!pistol) {
    poly(g, black, 85, 26, 86, 13, 108, 13, 115, 26)
    rect(g, metal, 90, 16, 14, 6)
    rect(g, orange, 107, 16, 3, 6)
  }
  return g.canvas
}
export const weapons = [0, 1, 2, 3, 4].map(weaponArt)
function soldier(color: string) {
  const g = surface(160)
  g.translate(80, 80)
  g.scale(3, 3)
  const arm = color === orange ? '#b5925f' : '#718078'
  for (const v of [-1, 1]) {
    circle(g, black, 1, v * 11, 7)
    circle(g, arm, 1, v * 11, 5.6)
    line(g, black, 8, 1, v * 11, 9, v * 9, 16, v * 3)
    line(g, arm, 5, 1, v * 11, 9, v * 9, 16, v * 3)
    rect(g, color, -2, v * 12 - 2, 6, 4)
    circle(g, black, 14, v * 5, 3.5)
  }
  rect(g, black, -15, -10, 18, 21)
  rect(g, '#495044', -14, -8, 5, 17)
  rect(g, color, -14, -6, 2, 7)
  circle(g, '#111a1d', 0, 0, 12)
  circle(g, arm, -1, 0, 10)
  circle(g, '#313732', 4, 0, 8)
  rect(g, '#0e181d', 4, -9, 7, 18)
  rect(g, color, 7, -7, 4, 14)
  rect(g, '#ffefb7', 10, -5, 1, 8)
  poly(g, arm, -10, -6, -4, -10, 3, -9, 6, -5, 4, 8, -4, 9, -9, 6)
  poly(g, '#ffebbd85', -9, -5, -4, -9, 3, -8, 3, -6, -6, -3)
  rect(g, '#26333a', -5, -11, 7, 4)
  rect(g, '#26333a', -5, 7, 7, 4)
  line(g, '#232d2d', 2, -7, 0, 5, 0)
  return g.canvas
}
const players = [soldier(orange), soldier('#ed4937'), soldier('#56cfff')]
export function operator(g: Ctx, a: Actor, time: number, ally = false) {
  const local = a.id === 0
  circle(g, '#0e172555', a.x + 4, a.y + 6, 19)
  if (a.team && time < a.safeUntil) ring(g, '#b1fff6', a.x, a.y, 25, 2)
  if (local) ring(g, '#ffebc0c9', a.x, a.y, 22, 1.25)
  place(g, a, a.angle)
  if (a.slide) g.scale(1.28, 0.73)
  for (const i of [-1, 1]) {
    const leg = a.speed && !a.slide ? Math.cos(a.stride * Math.PI) * i * 7 : 0
    rect(g, black, -13 + leg, i * 7 - 4, 16, 8)
    rect(g, '#746448', -11 + leg, i * 7 - 3, 10, 6)
  }
  g.drawImage(players[local ? 0 : a.team === 1 ? 2 : 1], -26, -26, 52, 52)
  const len = [25, 38, 32, 45, 36][a.current.id]
  const fired = time - a.shotAt
  g.translate(fired < 0.09 ? -2 : 0, 0)
  rect(g, black, 12, -3, len - 12, 6)
  rect(g, '#536165', 14, -2, len - 16, 2)
  rect(g, black, len - 3, -4, 5, 8)
  rect(g, '#152227', 15, -4, 6, 8)
  rect(g, '#a1b0a3', 18, -2, 2, 4)
  if (fired < 0.06) {
    glow(g, '#ffc447', len + 7, 0, 28)
    poly(g, '#fff2ae', len - 1, 0, len + 6, -7, len + 5, -2, len + 22, 0, len + 5, 3, len + 7, 8)
  }
  g.restore()
  if (!local) {
    const color = a.team === 1 ? '#59d5ff' : '#ff785e'
    if (ally) {
      line(g, black, 6, a.x - 7, a.y - 29, a.x, a.y - 24, a.x + 7, a.y - 29)
      line(g, color, 3, a.x - 7, a.y - 29, a.x, a.y - 24, a.x + 7, a.y - 29)
    } else poly(g, color, a.x - 5, a.y - 29, a.x + 5, a.y - 29, a.x, a.y - 23)
    if (time - a.hitAt < 2) {
      rect(g, black, a.x - 15, a.y - 36, 30, 4)
      rect(g, color, a.x - 15, a.y - 36, 0.3 * a.hp, 3)
    }
  }
}
export function vehicle(g: Ctx, v: Car) {
  place(g, v, v.a)
  if (v.boat) {
    poly(g, black, -35, -15, 16, -15, 39, 0, 16, 15, -35, 15)
    poly(g, '#a37849', -32, -12, 16, -12, 34, 0, 16, 12, -32, 12)
    rect(g, '#293337', -38, -8, 11, 16)
  } else {
    for (const y of [-22, 13]) for (const x of [-27, 13]) rect(g, black, x, y, 16, 10)
    rect(g, black, -34, -18, 69, 36)
    rect(g, '#738162', -32, -16, 65, 32)
    rect(g, '#afae83', 17, -14, 14, 28)
    for (const y of [-15, 10]) rect(g, '#ffe39b', 32, y, 3, 5)
  }
  rect(g, '#24353a', -22, -14, 36, 28)
  rect(g, '#4b7175', 7, -12, 6, 24)
  rect(g, v.driver ? orange : '#858460', -20, -11, 24, 22)
  rect(g, '#474f3e', -17, -10, 17, 20)
  if (!v.hp) rect(g, '#15191cd6', -34, -18, 69, 36)
  g.restore()
}
export function loot(g: Ctx, b: Item, t: number) {
  const k = b.kind
  let { x, y } = b
  if (b.drop) {
    const f = Math.max(0, Math.min(1, (t - b.drop.at) / tossTime)),
      arc = 4 * f * (1 - f)
    x += (b.drop.x - x) * (1 - f) ** 2
    y += (b.drop.y - y) * (1 - f) ** 2
    if (f < 1) {
      circle(g, '#0c111c77', x, y, 8)
      y -= arc * 27
    }
    if (t - b.drop.at < 1.5) glow(g, k === 'armor' ? '#67d9ff88' : '#ffe59977', x, y, 31)
  }
  if (k === 'crate') {
    const c = b.rare ? '#ffa32d' : '#a4c785'
    glow(g, b.rare ? '#ffbb4777' : '#effbbc55', x, y, 41)
    rect(g, '#1d2930', x - 18, y - 13, 36, 28)
    rect(g, '#5a6245', x - 16, y - 11, 32, 21)
    rect(g, c, x - 16, y - 11, 32, 4)
    for (const i of [-12, 8]) rect(g, '#222f2d', x + i, y - 12, 4, 24)
    rect(g, '#1b292d', x - 16, y - 2, 32, 3)
    rect(g, '#35443d', x - 5, y - 4, 10, 9)
    rect(g, c, x - 4, y - 3, 8, 7)
    rect(g, '#e2f1be', x - 3, y - 3, 6, 2)
    if (b.rare) {
      const u = x + 16 * Math.sin(t * 2 + x),
        v = y - 11,
        r = 1.5 + Math.cos(t * 4)
      line(g, '#fff9c7', 1.5, u - r * 2, v, u + r * 2, v)
      line(g, '#fff9c7', 1.5, u, v - r * 3, u, v + r * 3)
    }
    poly(
      g,
      c,
      x - 5,
      y - 23 + Math.sin(t * 3) * 2,
      x + 5,
      y - 23 + Math.sin(t * 3) * 2,
      x,
      y - 17 + Math.sin(t * 3) * 2,
    )
  } else if (k === 'weapon') {
    rect(g, '#e3e1c3b8', x - 25, y - 11, 50, 22)
    g.drawImage(weapons[b.gun!.id], x - 24, y - 8, 48, 16)
  } else if (k === 'support') {
    glow(g, '#70effcaa', x, y, 33 + Math.cos(t * 4) * 6)
    rect(g, '#0e212b', x - 21, y - 13, 42, 28)
    rect(g, '#75edec', x - 20, y - 12, 40, 24)
    rect(g, '#10333b', x - 18, y - 10, 36, 20)
    label(g, shortNames[b.support!], x, y, 12, '#baffff')
    line(g, '#a5ffff', 2, x - 5, y - 20, x, y - 16, x + 5, y - 20)
  } else if (k === 'shop') {
    rect(g, black, x - 22, y - 15, 44, 30)
    rect(g, '#41735b', x - 19, y - 12, 38, 24)
    rect(g, '#8ae6a8', x - 16, y - 10, 32, 3)
    label(g, '$', x, y + 2, 20, '#97ffc5')
  } else {
    circle(g, '#0b191955', x + 2, y + 3, 13)
    if (k === 'contract') {
      circle(g, black, x, y, 12)
      ring(g, '#ffd267', x, y, 12, 1.6)
      ring(g, '#ffd267', x, y, 6, 1.7)
      circle(g, '#ffd267', x, y, 2.5)
    } else if (k === 'armor') {
      for (const [r, c] of [
        [12, '#0d2334'],
        [10, '#91e5ff'],
        [8, '#216598'],
      ] as const)
        poly(
          g,
          c,
          x - r,
          y - 6,
          x - r * 0.58,
          y - r,
          x + r * 0.58,
          y - r,
          x + r,
          y - 6,
          x + r,
          y + r,
          x - r,
          y + r,
        )
      rect(g, '#123950', x - 6, y - 2, 12, 4)
      rect(g, '#93eeff', x - 4, y - 1, 8, 2)
      rect(g, '#57b4df', x - 7, y + 5, 14, 2)
    } else if (k === 'cash') {
      for (let i = 2; i >= 0; i--) {
        rect(g, '#102423', x - 12 + i, y - 8 + i * 3, 24, 14)
        rect(g, i ? '#41765d' : '#8ee6a1', x - 11 + i, y - 7 + i * 3, 22, 12)
      }
      rect(g, '#388358', x - 9, y - 5, 18, 8)
      rect(g, '#ffe2a1', x - 3, y - 7, 6, 17)
    } else if (k === 'med') {
      rect(g, black, x - 6, y - 12, 12, 5)
      rect(g, black, x - 13, y - 9, 26, 20)
      rect(g, '#bb4437', x - 11, y - 7, 22, 16)
      rect(g, '#ff8d69', x - 11, y - 7, 22, 3)
      rect(g, '#fff4d8', x - 6, y - 1, 12, 4)
      rect(g, '#fff4d8', x - 2, y - 5, 4, 12)
    } else {
      rect(g, black, x - 12, y - 10, 24, 20)
      for (let j = -1; j <= 1; j++) {
        rect(g, pale, x + j * 6 - 2, y - 5, 4, 11)
        rect(g, '#e19f4a', x + j * 6 - 1, y - 8, 2, 3)
      }
    }
  }
}
export function plane(g: Ctx) {
  poly(
    g,
    '#17202a',
    -24,
    -2,
    -19,
    -4,
    -21,
    -12,
    -17,
    -12,
    -10,
    -5,
    0,
    -6,
    -8,
    -29,
    -2,
    -29,
    12,
    -6,
    23,
    -5,
    31,
    0,
    23,
    5,
    12,
    6,
    -2,
    29,
    -8,
    29,
    0,
    6,
    -10,
    5,
    -17,
    12,
    -21,
    12,
    -19,
    4,
  )
  poly(
    g,
    '#fff3dd',
    -21,
    -1,
    -18,
    -9,
    -15,
    -9,
    -10,
    -3,
    3,
    -4,
    -5,
    -27,
    -2,
    -27,
    13,
    -4,
    23,
    -3,
    28,
    0,
    23,
    3,
    13,
    4,
    -2,
    27,
    -5,
    27,
    3,
    4,
    -10,
    3,
    -15,
    9,
    -18,
    9,
  )
  for (const y of [-20, 12]) rect(g, orange, 0, y, 4, 8)
  rect(g, '#364952', 16, -3, 3, 6)
}
