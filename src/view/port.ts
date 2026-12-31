// Elementos estáticos de Dársena. Todo lo que bloquea una ruta procede de
// dockLayout. Los barcos están amarrados más allá del perímetro navegable.
import { dock, halls } from '../game/dock'
import { xy } from '../core/math'
import type { Island } from '../game/island'
import { circle, glow, label, line, mono, place, poly, rect, ring, stamp, type Ctx } from './draw'

function vessel(g: Ctx, x: number, y: number, heading: number, number: string) {
  place(g, xy(x, y), heading)
  for (const [color, pad] of [
    ['#051b2680', 9],
    ['#221c1c', 4],
    ['#b65738', 0],
    ['#e4ce99', -6],
    ['#3e575c', -10],
  ] as const) {
    const b = 60 + pad
    poly(g, color, -b, -203, b, -203, b, 150, b * 0.7, 204, 0, 252, -b * 0.7, 204, -b, 150)
  }
  for (const k of [-1, 1]) {
    line(g, '#172c34', 4, 58 * k, -166, 103 * k, -235)
    line(g, '#cfbb85', 1.5, 58 * k, -166, 103 * k, -235)
    for (let j = 0; j < 5; j++) {
      circle(g, '#16232c', k * 59, j * 68 - 152, 10)
      ring(g, '#455157', k * 59, j * 68 - 152, 6, 2)
    }
  }
  rect(g, '#131c23aa', -42, -185, 92, 84)
  rect(g, '#c6c2a6', -46, -190, 92, 78)
  for (let i = 0; i < 6; i++) rect(g, '#142e39', -39 + i * 14, -124, 9, 7)
  rect(g, '#6f827d', -34, -179, 68, 44)
  rect(g, '#39474a', -26, -175, 15, 31)
  circle(g, '#17242d', -19, -152, 7)
  circle(g, '#e2dec4', 13, -158, 12)
  line(g, '#d8cdac', 3, -25, -138, 26, -138)
  for (let i = 0; i < 6; i++) {
    const u = (i % 2) * 43 - 42,
      v = Math.floor(i / 2) * 82 - 98
    rect(g, '#162c32', u, v, 43, 82)
    rect(g, ['#b95534', '#2c7383', '#b89950', '#446778'][i % 4], u + 2, v + 2, 39, 78)
    for (let j = 0; j < 10; j++) rect(g, '#0a1a294d', u + 5, v + 5 + j * 7, 32, 3)
  }
  label(g, number, 0, 169, 22, '#eee2b9', 'center', stamp)
  glow(g, '#8affab9c', 48, 140, 30)
  circle(g, '#adffc3', 48, 140, 3)
  glow(g, '#ff633d93', -48, 140, 30)
  circle(g, '#ff7547', -48, 140, 3)
  g.restore()
}
function crane(g: Ctx, x: number, y: number, angle: number) {
  place(g, xy(x, y), angle)
  for (const layer of [0, 1]) {
    g.save()
    if (!layer) {
      g.translate(16, 10)
      g.globalAlpha = 0.45
    }
    const c = layer ? '#f6b647' : '#0a1d2a',
      rim = layer ? '#ac5628' : '#061320'
    rect(g, rim, -43, -41, 86, 84)
    circle(g, rim, 0, 0, 52)
    ring(g, c, 0, 0, 41, 8)
    rect(g, rim, -82, -25, 345, 50)
    rect(g, '#18363f', 46, -16, 207, 32)
    for (let i = 0; i < 6; i++) line(g, c, 6, 46 + i * 34, -17, 63 + i * 34, 17, 80 + i * 34, -17)
    for (const k of [-1, 1]) rect(g, c, -78, k * 21 - 3, 337, 6)
    rect(g, c, -50, -19, 93, 38)
    rect(g, '#40515a', -37, -13, 43, 26)
    for (let i = 0; i < 6; i++) rect(g, '#172835', -33 + i * 6, -10, 3, 20)
    rect(g, '#b8e3e2', 19, -13, 16, 26)
    rect(g, c, 242, -17, 15, 34)
    if (layer) {
      glow(g, '#ff922366', 255, 0, 30)
      circle(g, '#fff7b6', 255, 0, 4)
    }
    g.restore()
  }
  g.restore()
}
export function harbor(g: Ctx) {
  const { w, h } = dock
  vessel(g, -113, h * 0.46, 0, 'M 04')
  vessel(g, w + 113, h * 0.54, Math.PI, 'A 07')
  vessel(g, w / 2, -119, -Math.PI / 2, 'T 12')
  for (const [i, x] of [718, 1586].entries()) crane(g, x, h + 92, i ? Math.PI : 0)
  for (const x of [956, 1348]) {
    for (const k of [-1, 1]) {
      rect(g, '#20363f96', x + 6 * k, 804, 4, 506)
      rect(g, '#d3cfafaa', x + 6 * k, 804, 1.5, 506)
    }
  }
  rect(g, '#20364020', 957, 842, 390, 403)
  for (const y of [846, 1240]) {
    for (let j = 0; j < 20; j++) line(g, '#fad674bb', 4, 958 + j * 20, y + 10, 966 + j * 20, y)
  }
  label(g, 'G R Ú A S   /   0 9', 1152, 1201, 23, '#f3eac197', 'center', mono)
  for (const [i, b] of halls.entries()) {
    const x = b.x - dock.x,
      y = b.y - dock.y
    g.save()
    g.translate(x, y)
    const tint = i ? '#82dfe4' : '#ffd16e'
    rect(g, i ? '#3d535b' : '#675849', 0, 0, b.w, b.h)
    for (let k = 0; k < b.w; k += 32) {
      rect(g, '#b7d0d014', k, 0, 16, b.h)
      rect(g, '#1b25253d', k, 0, 1, b.h)
    }
    for (const y of [21, b.h - 31])
      for (const x of [22, 260]) {
        rect(g, tint, x, y, 102, 7)
        for (let n = 0; n < 7; n++) line(g, '#152733b3', 5, x + 4 + n * 14, y + 7, x + 9 + n * 14, y)
      }
    for (const k of [0, 1]) {
      const u = k ? b.w - 36 : 8
      rect(g, '#1a263298', u, 119, 28, 114)
      for (let j = 0; j < 7; j++) rect(g, tint + '99', u + 2, 124 + j * 16, 24, 6)
      rect(g, '#f5eeda7f', 162, k ? 303 : 49, 60, 2)
      glow(g, tint + '57', u + 12, 177, 115)
    }
    label(g, i ? 'TALLER  C' : 'ALMACÉN  A', b.w / 2, 34, 18, tint, 'center', stamp)
    for (const h of [100, 248]) {
      for (const u of [29, b.w - 29]) {
        glow(g, tint + '80', u, h, 80)
        rect(g, tint, u - 3, h - 11, 5, 22)
      }
    }
    g.restore()
  }
  // Sombra de las vigas del pórtico y marcas sobre las dos vías de carga.
  for (const y of [915, 1192]) {
    rect(g, '#1424312b', 945, y, 420, 9)
    rect(g, '#1424312b', 945, y + 42, 420, 9)
    for (let i = 0; i < 7; i++)
      line(g, '#14243126', 4, 945 + i * 60, y + 7, 975 + i * 60, y + 43, 1005 + i * 60, y + 7)
  }
}
export function warehouseWalls(g: Ctx, map: Island) {
  for (const wall of map.items) {
    const { w, h } = wall,
      x = wall.x - dock.x,
      y = wall.y - dock.y
    if (wall.type !== 'wall' || x < 0 || x >= dock.w || y < 0 || y >= dock.h) continue
    rect(g, '#101d2496', x + 10, y + 12, w, h)
    rect(g, '#0e1a22', x - 1, y - 1, w + 2, h + 2)
    rect(g, x > dock.w / 2 ? '#437582' : '#a96236', x + 2, y + 2, w - 4, h - 4)
    rect(g, '#fff1c87a', x + 2, y + 2, w - 4, 2)
    for (const k of [0, 0.5, 1]) {
      const u = x + (w - 16) * k,
        v = y + (h - 16) * k
      rect(g, '#253238', u, v, 16, 16)
      rect(g, '#839294', u + 3, v + 3, 10, 10)
    }
  }
}
