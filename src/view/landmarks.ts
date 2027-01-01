import { center, random } from '../core/math'
import { hospital, pitch, runway, stadium, terminal } from '../game/landmarks'
import type { House, Island, Solid } from '../game/island'
import { circle, glow, label, line, mono, place, rect, ring, stamp, surface, type Ctx } from './draw'

const paint = '#fff4d9cc',
  navy = '#20363e',
  gold = '#e5a643',
  mint = '#488588'
export function airfield(g: Ctx) {
  const { x, y, w, h } = runway
  const u = x + w / 2
  rect(g, '#333d40', x - 6, y - 8, w + 12, h + 16)
  rect(g, '#495255', x, y, w, h)
  for (let k = 0; k < w; k += 34) rect(g, '#2634392c', x + k, y, 2, h)
  for (let k = 0; k < h; k += 68) rect(g, '#15232a22', x, y + k, w, 1)
  for (const side of [1, -1]) {
    const sx = u + side * 121
    rect(g, paint, sx, y + 14, 4, h - 28)
    for (let j = 0; j < 41; j++) {
      const v = y + 32 + 80 * j
      circle(g, navy, sx + side * 26, v, 5)
      circle(g, '#fff5bb', sx + side * 26, v, 3)
      glow(g, '#ffec9477', sx + side * 26, v, 14)
    }
    for (const b of [0, 1]) {
      const t = b ? y + h : y
      for (const k of [0, 1, 2, 3, 4, 5])
        rect(g, paint, u + side * (22 + k * 16) - 5, t + (b ? -124 : 22), 10, 102)
      for (const k of [0, 1, 2]) {
        rect(g, paint, u + side * 82 - 9, t + (b ? -455 - k * 186 : 365 + k * 186), 18, 90)
      }
      for (let j = 0; j < 16; j++)
        rect(
          g,
          '#17212b29',
          u + side * (20 + ((j * 13) % 53)),
          t + (b ? -870 + j * 21 : 295 + j * 20),
          2 + (j % 4),
          256 - j * 7,
        )
    }
  }
  for (let v = y + 290; v < y + h - 290; v += 120) rect(g, paint, u - 4, v, 8, 68)
  for (const b of [0, 1]) {
    place(g, { x: u, y: b ? y + h - 207 : y + 207 }, b ? 0 : Math.PI)
    label(g, b ? '36' : '18', 0, 0, 86, paint, 'center', stamp)
    g.restore()
  }
  // Las vías de rodaje comunican la pista y las puertas de embarque.
  for (const v of [2730, 3330, 3710, 4096, 4482, 4810, 5290]) {
    line(g, '#686f6d', 63, x + w, v - 70, x + w + 64, v, x + w + 110, v)
    line(g, '#fad662', 4, x + w, v - 70, x + w + 64, v, x + w + 110, v)
    rect(g, '#212d36', x + w + 50, v + 37, 43, 21)
    label(g, 'T' + Math.round((v - 2450) / 420), x + w + 71, v + 48, 14, '#fce54b')
  }
}
export function arena(g: Ctx) {
  const { x, y, w, h } = pitch,
    centre = center(pitch)
  rect(g, '#686d69', stadium.x, stadium.y, stadium.w, stadium.h)
  for (let j = 0; j < 4; j++) {
    const r = 75 + j * 7
    g.strokeStyle = j ? '#cf966e' : '#f3e5b6'
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(x - r, y - r, w + r * 2, h + r * 2, 115)
    g.stroke()
  }
  rect(g, '#315d3b', x - 30, y - 30, w + 60, h + 60)
  for (let j = 0; j < 16; j++) rect(g, j % 2 ? '#507f43' : '#608e4c', x + (j * w) / 16, y, w / 16, h)
  g.strokeStyle = paint
  g.lineWidth = 4
  g.strokeRect(x, y, w, h)
  line(g, paint, 4, centre.x, y, centre.x, y + h)
  ring(g, paint, centre.x, centre.y, 75, 4)
  circle(g, paint, centre.x, centre.y, 5)
  for (const side of [0, 1]) {
    const end = x + w * side,
      dir = side ? -1 : 1
    g.strokeRect(end, centre.y - 158, dir * 131, 316)
    g.strokeRect(end, centre.y - 73, dir * 43, 146)
    circle(g, paint, end + dir * 90, centre.y, 4.4)
    g.beginPath()
    g.arc(end + dir * 90, centre.y, 73, -0.97 + side * Math.PI, 0.97 + side * Math.PI)
    g.stroke()
    for (let k = 0; k < 5; k++)
      line(g, '#e8f4e3aa', 1.4, end - dir * k * 6, centre.y - 37, end - dir * k * 6, centre.y + 37)
    for (let k = 0; k <= 10; k++)
      line(g, '#e8f4e3aa', 1.4, end, centre.y - 37 + k * 7.4, end - dir * 25, centre.y - 37 + k * 7.4)
    g.strokeRect(end, centre.y - 38, -dir * 25, 76)
    for (const v of [y, y + h]) {
      circle(g, '#f7e296', end, v, 6)
      rect(g, '#d46a33', end, v - 15, 16, 8)
    }
    for (const sx of [x - 48, x + w + 48]) {
      const v = side ? y + h + 59 : y - 59
      rect(g, navy, sx - 41, v - 12, 82, 24)
      label(g, 'BRUMA FC', sx, v, 14, paint)
    }
    label(g, side ? 'SUR   /   04' : 'NORTE   /   02', centre.x, side ? y + h + 136 : y - 136, 21, paint)
  }
}
function furnishing(g: Ctx, b: Solid) {
  const { x, y, w, h, type } = b
  rect(g, '#14233166', x + 5, y + 7, w, h)
  rect(g, '#233038', x, y, w, h)
  if (type === 'stand') {
    const col = y < stadium.y + 120 || x < stadium.x + 118 ? '#2e7693' : '#b85939'
    for (let j = 3; j < h - 5; j += 14)
      for (let i = 4; i < w - 4; i += 13) {
        rect(g, col, x + i, y + j, 10, 10)
        rect(g, '#fff7c450', x + i, y + j, 10, 3)
      }
  } else if (type === 'bed') {
    rect(g, '#acbfbb', x + 2, y + 2, w - 4, h - 4)
    rect(g, '#fef7e9', x + 6, y + 5, w - 12, 17)
    rect(g, '#5c9899', x + 4, y + 26, w - 8, h - 32)
    rect(g, '#9dd0c9', x + 4, y + 26, w - 8, 5)
    rect(g, '#38686e', x + 9, y + 36, w - 18, 8)
    rect(g, '#a8ccbf', x + 8, y + h - 10, w - 16, 2)
    rect(g, navy, x + 19, y - 3, 19, 13)
    line(
      g,
      '#54ea92',
      1.4,
      x + 21,
      y + 4,
      x + 24,
      y + 4,
      x + 26,
      y + 1,
      x + 28,
      y + 7,
      x + 30,
      y + 4,
      x + 36,
      y + 4,
    )
    for (const sx of [x + 1, x + w - 4]) rect(g, '#efe9d8', sx, y + 9, 3, 47)
  } else if (type === 'seat') {
    for (let i = 3; i < w - 12; i += 21) {
      rect(g, '#47728a', x + i, y + 3, 18, h - 6)
      rect(g, '#82a7b6', x + i, y + 3, 18, 4)
    }
  } else {
    rect(g, '#b79973', x + 3, y + 3, w - 6, h - 6)
    rect(g, '#e7d3ad', x + 3, y + 3, w - 6, 3)
    rect(g, '#283c47', x + 10, y + 9, 19, 12)
    rect(g, '#79d2d8', x + 12, y + 11, 15, 7)
    if (w > 65) {
      rect(g, '#534f47', x + 10, y + 23, 22, 5)
      rect(g, '#c7ab7f', x + w - 52, y + 8, 18, 18)
      rect(g, '#fffae6', x + w - 48, y + 6, 16, 18)
      for (let k = 0; k < 4; k++) rect(g, '#9b978f', x + w - 45, y + 10 + 3 * k, 10, 1)
      circle(g, navy, x + w - 15, y + 17, 6)
      circle(g, '#568359', x + w - 14, y + 15, 5)
    } else {
      for (let k = 0; k < 6; k++) rect(g, '#414b4a', x + 5, y + 29 + k * 7, 30, 5)
      rect(g, navy, x + 11, y + 37, 19, 22)
      rect(g, '#829da5', x + 14, y + 38, 13, 20)
      rect(g, gold, x + 11, y + 50, 19, 3)
    }
  }
}
function hall(g: Ctx, b: House) {
  const { x, y, w, h } = b,
    air = b.style === 4
  rect(g, '#999e92', x, y, w, h)
  const tile = 32
  for (let v = 0; v < h; v += tile)
    for (let u = 0; u < w; u += tile)
      rect(g, (u + v) % 64 ? '#c5c3ae' : '#c1bfaa', x + u, y + v, tile - 1, tile - 1)
  if (b.style >= 6) {
    const south = b.style >= 8,
      blue = b.style % 2 === 0
    const accent = blue ? '#2c6282' : '#b04d33'
    rect(g, accent, x + 12, y + (south ? 126 : 12), w - 24, 22)
    for (let i = 0; i < 9; i++) {
      const dx = x + 15 + i * 18,
        dy = y + (south ? 129 : 15)
      rect(g, navy, dx, dy, 16, 16)
      rect(g, accent, dx + 1, dy + 2, 14, 14)
      rect(g, '#bfd5d8', dx + 3, dy + 3, 9, 2)
    }
    label(g, blue ? 'LOCAL' : 'VISITA', x + 96, y + 82, 14, navy)
    return
  }
  if (air) {
    rect(g, '#28475a40', x + 192, y, 256, h)
    for (const u of [208, 425]) {
      rect(g, gold, x + u, y + 16, 6, h - 32)
      for (let k = 0; k < 8; k++)
        line(
          g,
          paint,
          4,
          x + u + 10,
          y + 65 + k * 135,
          x + u + 21,
          y + 54 + k * 135,
          x + u + 32,
          y + 65 + k * 135,
        )
    }
    for (let j = 0; j < 4; j++)
      for (const side of [0, 1]) {
        const u = x + 94 + side * 450,
          v = y + 103 + j * 280
        rect(g, navy, u - 54, v - 20, 108, 40)
        label(g, (side ? 'B' : 'A') + ' 0' + (j + 1), u, v, 23, '#ffe6a3', 'center', mono)
        for (let k = 0; k < 6; k++)
          line(g, '#4b594638', 3, u - 41 + k * 16, v + 40, u - 46 + k * 16, v + 51)
      }
    // Franjas de seguridad junto a los arcos y cintas del control.
    for (const v of [212, 636]) {
      for (const dx of [240, 345]) {
        rect(g, '#19272735', x + dx, y + v - 15, 60, 108)
        for (const t of [v - 13, v + 81])
          for (let i = 0; i < 5; i++)
            line(g, gold, 5, x + dx + 4 + i * 11, y + t + 8, x + dx + 10 + i * 11, y + t)
      }
    }
    for (const [str, v] of [
      ['SALIDAS', 117],
      ['CONTROL', 317],
      ['BRUMA   /   T1', 570],
      ['LLEGADAS', 952],
    ] as const) {
      rect(g, navy, x + 245, y + v - 18, 150, 36)
      label(g, str, x + 320, y + v, 20, '#ffdc83')
    }
  } else {
    rect(g, '#548c8b60', x, y + 215, w, 209)
    for (const v of [263, 369]) {
      rect(g, mint, x + 12, y + v, w - 24, 7)
      rect(g, paint, x + 12, y + v - 2, w - 24, 2)
    }
    for (const side of [0, 1])
      for (let i = 0; i < 4; i++) {
        const sx = x + i * 176,
          sy = y + side * 436
        rect(g, i % 2 ? '#4484a127' : '#3e9a7927', sx + 12, sy + 12, 151, 181)
        label(g, (side ? 'B' : 'A') + '0' + (i + 1), sx + 88, y + (side ? 400 : 240), 20, navy)
      }
    circle(g, paint, x + 352, y + 320, 41)
    rect(g, '#be4834', x + 325, y + 312, 54, 16)
    rect(g, '#be4834', x + 344, y + 293, 16, 54)
    label(g, 'URGENCIAS', x + 78, y + 320, 16, navy)
    label(g, 'CIRUGÍA', x + w - 77, y + 320, 16, navy)
    for (const v of [y + 12, y + h - 24])
      for (const dx of [205, 390]) {
        rect(g, '#284955', x + dx, v, 82, 12)
        for (let i = 0; i < 4; i++) {
          rect(g, '#e1e9d8', x + dx + i * 20 + 2, v + 2, 18, 8)
          rect(g, '#607478', x + dx + i * 20 + 7, v + 4, 8, 2)
        }
      }
  }
  const rand = random(b.style)
  for (let k = 0; k < 3700; k++)
    rect(g, k % 2 ? '#23322b14' : '#fff4de1a', x + rand(0, w - 4), y + rand(0, h - 2), rand(1, 4), 1)
  for (const side of [0, 1]) {
    const from = x + side * w,
      to = from + (side ? -85 : 85)
    const fade = g.createLinearGradient(from, 0, to, 0)
    fade.addColorStop(0, '#13273647')
    fade.addColorStop(1, '#13273600')
    g.fillStyle = fade
    g.fillRect(from, y, to - from, h)
  }
}
// Las alas interiores se dibujan a resolución nativa solo al entrar.
const interiors = new Map<number, HTMLCanvasElement>()
export function insideHall(g: Ctx, map: Island, b: House) {
  let image = interiors.get(b.style)
  if (!image) {
    const c = surface(b.w, b.h)
    c.translate(-b.x, -b.y)
    hall(c, b)
    for (const o of map.items)
      if (['desk', 'seat', 'bed'].includes(o.type) && map.room(o) === b) furnishing(c, o)
    image = c.canvas
    interiors.set(b.style, image)
  }
  g.drawImage(image, b.x, b.y)
}
export function complexRoof(g: Ctx, b: House) {
  const { x, y, w, h } = b
  const air = b === terminal
  if (b.style >= 6) {
    const accent = b.style % 2 ? '#b44f2d' : '#2f7390'
    rect(g, navy, x, y, w, h)
    rect(g, accent, x + 10, y + 10, w - 20, h - 20)
    for (let k = 15; k < w - 16; k += 16) rect(g, '#111c2f24', x + k, y + 10, 6, h - 20)
    label(g, '0' + (b.style - 5), x + 96, y + 62, 48, paint, 'center', stamp)
    label(g, 'VESTUARIO', x + 96, y + 105, 18, paint)
    rect(g, gold, x + 60, y + (b.style >= 8 ? 0 : h - 12), 72, 12)
    rect(g, '#d1e9d9', x + (b.style % 2 ? 0 : w - 12), y + 46, 12, 68)
    return
  }
  rect(g, navy, x, y, w, h)
  rect(g, air ? '#536876' : '#a8b3ad', x + 10, y + 10, w - 20, h - 20)
  for (let i = 15; i < w - 16; i += 20) rect(g, '#202f352e', x + i, y + 10, 4, h - 20)
  for (const u of [x + 48, x + w - 150])
    for (let k = 0; k < (air ? 6 : 3); k++) {
      const v = y + 50 + 172 * k
      rect(g, '#1c31388a', u + 8, v + 12, 102, 117)
      rect(g, navy, u, v, 102, 117)
      for (let i = 0; i < 5; i++) rect(g, '#628c9b', u + 6, v + 6 + i * 22, 90, 17)
    }
  if (b === hospital) {
    circle(g, '#f9f4e4', x + w / 2, y + 237, 104)
    rect(g, '#c54d32', x + w / 2 - 69, y + 217, 138, 40)
    rect(g, '#c54d32', x + w / 2 - 20, y + 168, 40, 138)
  } else {
    for (const v of [203, 904]) {
      ring(g, paint, x + w / 2, y + v, 78, 5)
      label(g, 'T1', x + w / 2, y + v, 72, paint, 'center', stamp)
    }
  }
  const v = y + h / 2 + (air ? 0 : 104)
  rect(g, navy, x + w / 2 - 142, v - 48, 284, 96)
  label(g, air ? 'TERMINAL' : 'HOSPITAL', x + w / 2, v, 51, paint, 'center', stamp)
  for (const u of [x, x + w - 12])
    for (const v of air ? [150, 630, 970] : [320])
      rect(g, u === x ? '#d1e9d9' : gold, u, y + v - 42, 12, 84)
  for (const u of air ? [320] : [80, 636])
    for (const v of [y, y + h - 12]) rect(g, gold, x + u - 35, v, 70, 12)
}
export function furnishings(g: Ctx, map: Island) {
  for (const b of map.items) if (['desk', 'stand', 'seat', 'bed'].includes(b.type)) furnishing(g, b)
}
