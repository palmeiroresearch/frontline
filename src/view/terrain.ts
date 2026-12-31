import { angle, center, offset, random, TAU, xy } from '../core/math'
import {
  apron,
  bridges,
  coast,
  origin,
  river,
  roads,
  size,
  type House,
  type Island,
  type Solid,
} from '../game/island'
import { circle, label, line, place, poly, rect, ring, surface, type Ctx } from './draw'
const spruces = ['#304f3e', '#49603e', '#365541', '#526b43', '#557047', '#779153', '#9da853']
function tree(seed: number) {
  const g = surface(160),
    rand = random(seed)
  g.translate(80, 80)
  const pine = seed % 3 !== 0
  const col = pine
    ? spruces
    : ['#4f482c', '#816039', '#915b2d', '#ac7132', '#c2893c', '#d6a14b', '#ebbf63']
  for (let j = 0; j < 4; j++) {
    const r = 61 - 11 * j
    for (let i = 0; i < 13; i++) {
      const a = ((i + j * 0.5) * TAU) / 13 + rand(-0.12, 0.12),
        l = r * rand(0.68, 1.12)
      g.save()
      g.rotate(a)
      poly(
        g,
        col[j],
        -4,
        0,
        l * 0.61,
        -14,
        l * 0.59,
        -9,
        l * 0.84,
        -11,
        l * 0.79,
        -6,
        l,
        0,
        l * 0.78,
        5,
        l * 0.85,
        9,
        l * 0.65,
        9,
        l * 0.63,
        12,
      )
      poly(g, col[j + 2], -3, 0, l * 0.62, -13, l * 0.56, -9, l * 0.86, -10, l * 0.74, -6, l, 0)
      line(g, col[j + 3], 2, l * 0.46, -1, l * 0.82, -2)
      g.restore()
    }
    g.translate(-2, -3)
  }
  return g.canvas
}
const leaves = Array.from({ length: 12 }, (_, i) => tree(i + 1))
export function cover(g: Ctx, b: Solid) {
  const { x, y, w, h, id, type } = b
  const p = center(b)
  if (type === 'beacon') {
    place(g, p, 0)
    poly(g, '#14202a77', -23, 11, 21, -15, 69, 57, 40, 82)
    for (const [r, col] of [
      [38, '#787b6b'],
      [31, '#233238'],
      [28, '#e5e2cb'],
      [23, '#b14126'],
      [17, '#efebd9'],
      [13, '#293c43'],
      [9, '#ffb755'],
      [6, '#fffae2'],
    ] as const)
      circle(g, col, 0, 0, r)
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12)
      rect(g, '#283435', 24, -1, 6, 2)
    }
    g.restore()
  } else if (type === 'solar') {
    rect(g, '#16212d77', x + 5, y + 10, w, h)
    rect(g, '#9ca9ac', x - 2, y - 2, w + 4, h + 4)
    rect(g, '#172d44', x, y, w, h)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++)
        rect(g, (i + j + id) % 5 === 0 ? '#416584' : '#314b6a', x + 1 + i * 10, y + 1 + j * 9, 9, 8)
    poly(g, '#a2e2ff3d', x + 4, y, x + 36, y, x + 16, y + h, x, y + h, x, y + 7)
    line(g, '#a0afb8', 2, x + 40, y, x + 40, y + h)
  } else if (type === 'tree') {
    const s = 78 + (id % 5) * 11
    circle(g, '#10272856', p.x + 14, p.y + 21, s * 0.4)
    circle(g, '#101f2266', p.x + 6, p.y + 10, s * 0.32)
    g.drawImage(leaves[id % 12], p.x - s / 2, p.y - s / 2, s, s)
  } else if (type === 'rock') {
    place(g, p, id)
    g.scale(w / 40, h / 40)
    poly(g, '#24363999', -17, 6, 0, -17, 21, -14, 29, 13, 13, 29, -12, 21)
    poly(g, '#424d49', -24, -7, -6, -22, 18, -15, 22, 11, 9, 21, -17, 14)
    poly(g, '#88897b', -24, -7, -6, -22, 18, -15, 12, 3, -14, 11)
    poly(g, '#b3ac93', -24, -7, -6, -22, 18, -15, 1, -13, -14, 6)
    poly(g, '#696e63', 18, -15, 22, 11, 9, 21, 12, 3)
    g.restore()
  } else if (type === 'container') {
    rect(g, '#14252b66', x + 5, y + 8, w, h)
    rect(g, '#203339', x - 2, y - 2, w + 4, h + 4)
    rect(g, ['#a94830', '#297077', '#ba883c'][id % 3], x, y, w, h)
    for (let i = 5; i < Math.max(w, h); i += 7) {
      rect(
        g,
        '#10171c55',
        x + (w > h ? i : 3),
        y + (h > w ? i : 3),
        w > h ? 3 : w - 6,
        h > w ? 3 : h - 6,
      )
      rect(
        g,
        '#fff0ca44',
        x + (w > h ? i - 1 : 3),
        y + (h > w ? i - 1 : 3),
        w > h ? 1 : w - 6,
        h > w ? 1 : h - 6,
      )
    }
    rect(g, '#f4e6bc', x + 3, y + 4, 9, 4)
  } else if (type === 'sand') {
    rect(g, '#26312e88', x + 3, y + 4, w, h)
    for (let n = 0; n < 6; n++) {
      const tx = x + (n % 3) * 19,
        ty = y + Math.floor(n / 3) * 10
      rect(g, '#514b36', tx, ty, 19, 10)
      rect(g, '#b5a377', tx + 1, ty, 17, 8)
      rect(g, '#ddcb9d', tx + 2, ty + 1, 15, 2)
    }
  }
}
export function roof(g: Ctx, b: House) {
  const { x, y, w, h, style: s } = b
  rect(g, '#223035', x - 3, y - 3, w + 6, h + 6)
  rect(g, ['#a75239', '#61737a', '#a48969', '#adb0a5'][s], x, y, w, h)
  rect(g, '#16283244', x, y + h / 2, w, h / 2)
  for (let i = 4; i < w; i += s === 0 ? 8 : 13) {
    rect(g, '#151b2833', x + i, y, 2, h)
    rect(g, '#fed9b739', x + i + 2, y, 1, h)
  }
  if (s < 2) {
    poly(g, '#00000022', x, y, x + h * 0.36, y + h / 2, x, y + h)
    poly(g, '#0c273738', x + w, y, x + w - h * 0.36, y + h / 2, x + w, y + h)
    line(g, '#d4cbb0', 4, x + h * 0.36, y + h / 2, x + w - h * 0.36, y + h / 2)
  } else for (let i = 24; i < h; i += 32) rect(g, '#1d272533', x, y + i, w, 1)
  rect(g, '#f5e8bf99', x, y, w, 3)
  rect(g, '#1e2c30', x, y + h - 4, w, 4)
  rect(g, '#1d2c2a66', x + 22, y + 23, 45, 34)
  rect(g, '#415359', x + 15, y + 15, 46, 34)
  rect(g, '#a3aea4', x + 16, y + 16, 44, 30)
  for (let n = 0; n < 2; n++) {
    const cx = x + 27 + 21 * n
    circle(g, '#334548', cx, y + 31, 9)
    for (let i = -5; i <= 5; i += 3) line(g, '#687876', 1, cx - 7, y + 31 + i, cx + 7, y + 31 + i)
  }
  if (s === 3) {
    circle(g, '#e2dec6', x + w / 2, y + h / 2, 44)
    rect(g, '#a83726', x + w / 2 - 27, y + h / 2 - 9, 54, 18)
    rect(g, '#a83726', x + w / 2 - 9, y + h / 2 - 27, 18, 54)
  }
  if (s === 1)
    label(g, '0' + ((Math.floor((x * y) / 111) % 9) + 1), x + w - 43, y + h / 2 - 25, 34, '#e9e3c9aa')
}
function paintIsland(g: Ctx) {
  const rand = random(727)
  rect(g, '#1c4959', 0, 0, size, size)
  const island = new Path2D(),
    stream = new Path2D()
  for (let i = 0; i < 1024; i++) {
    const a = (i / 1024) * TAU,
      p = offset(origin, coast(a), a)
    island.lineTo(p.x, p.y)
  }
  island.closePath()
  for (let y = 0; y <= size; y += 10) stream.lineTo(river(y), y)
  g.lineJoin = 'round'
  for (const [w, c] of [
    [247, '#205665'],
    [154, '#236976'],
    [80, '#32858b'],
    [27, '#5ea8a0'],
    [11, '#c0d7b8'],
  ] as const) {
    g.lineWidth = w
    g.strokeStyle = c
    g.stroke(island)
  }
  g.fillStyle = '#c2ae7b'
  g.fill(island)
  g.save()
  g.clip(island)
  const midColor = '#7a8955'
  g.lineWidth = 77
  g.strokeStyle = '#a8a369'
  g.stroke(island)
  g.fillStyle = midColor
  const inner = new Path2D()
  for (let i = 0; i < 1024; i++) {
    const a = (i / 1024) * TAU,
      p = offset(origin, coast(a) - 62 - 15 * Math.sin(19 * a), a)
    inner.lineTo(p.x, p.y)
  }
  g.fill(inner)
  for (let i = 0; i < 5500; i++) {
    const x = rand(0, size),
      y = rand(0, size)
    circle(g, ['#3f683d27', '#c8ba742a', '#41634123', '#e5b46c24'][i % 4], x, y, rand(16, 117))
  }
  // Un único patrón para la hierba evita recortar cada brizna contra la costa.
  const grass = surface(768)
  const blades = [new Path2D(), new Path2D()]
  for (let i = 0; i < 470; i++) {
    const x = rand(0, 768),
      y = rand(0, 768)
    for (let j = 0; j < 10; j++) {
      const q = x + rand(-25, 25),
        k = y + rand(-18, 18),
        path = blades[j % 2]
      path.moveTo(q, k)
      path.lineTo(q + rand(-3, 3), k - rand(2, 8))
      path.lineTo(q + 2, k)
      path.closePath()
    }
  }
  grass.fillStyle = '#dbc97d6b'
  grass.fill(blades[0])
  grass.fillStyle = '#46522744'
  grass.fill(blades[1])
  g.fillStyle = g.createPattern(grass.canvas, 'repeat')!
  g.fillRect(0, 0, size, size)
  for (const a of apron) {
    rect(g, '#8c8e75', a.x - 12, a.y - 12, a.w + 24, a.h + 24)
    rect(g, '#929080', a.x, a.y, a.w, a.h)
    for (let i = 0; i < a.h - 30; i += 40)
      for (let j = 0; j < a.w - 30; j += 40)
        rect(g, rand() > 0.5 ? '#37484921' : '#25363a0e', a.x + j, a.y + i, 39, 39)
  }
  rect(g, '#4a5050', 629, 1440, 146, 1070)
  for (const x of [635, 767]) rect(g, '#cec9ac', x, 1455, 3, 1035)
  for (let j = 0; j < 10; j++) rect(g, '#e5dec6', 698, 1590 + 77 * j, 6, 44)
  for (let i = 0; i < 8; i++) for (const y of [1452, 2430]) rect(g, '#e5dec6', 647 + i * 14, y, 11, 60)
  label(g, '07', 702, 1554, 50)
  for (const y of [2950, 3540, 3780])
    for (let i = 0; i < 16; i++) {
      rect(g, i % 2 ? '#b29954' : '#a38343', y === 2950 ? 805 : 1540, y + 10 * i, 322, 9)
    }
  for (const [w, c] of [
    [194, '#8f9167'],
    [162, '#baae82'],
    [145, '#6daba0'],
    [137, '#398282'],
    [108, '#2f737a'],
  ] as const) {
    g.lineWidth = w
    g.strokeStyle = c
    g.stroke(stream)
  }
  for (const y of bridges) {
    const x = river(y)
    rect(g, '#283b40', x - 117, y - 59, 234, 118)
    rect(g, '#bfbaa2', x - 117, y - 55, 234, 110)
    for (let i = -112; i < 116; i += 19)
      for (const d of [-1, 1]) rect(g, '#514b37', x + i, y + d * 54 - 3, 8, 6)
  }
  for (const [w, c] of [
    [90, '#594d3944'],
    [80, '#b3a88a'],
    [74, '#4b5555'],
    [60, '#626969'],
    [56, '#545b5b'],
    [2, '#ecd299'],
  ] as const) {
    g.strokeStyle = c
    g.lineWidth = w
    if (w === 2) g.setLineDash([26, 19])
    for (const path of roads) {
      g.beginPath()
      for (const p of path) g.lineTo(p.x, p.y)
      g.stroke()
    }
  }
  g.setLineDash([])
  g.restore()
  for (let i = 0; i < 18500; i++) {
    const p = xy(rand(0, size), rand(0, size))
    if (
      Math.hypot(p.x - origin.x, p.y - origin.y) > coast(angle(origin, p)) ||
      (Math.abs(p.x - river(p.y)) < 65 && !bridges.some((y) => Math.abs(y - p.y) < 65))
    )
      rect(g, '#b8f6dc46', p.x, p.y, rand(3, 35), rand(1, 3))
  }
}
// Un lienzo estático por partida, reutilizado también por el radar.
let cached: ReturnType<typeof buildTerrain> | undefined
export function terrain(map: Island) {
  return (cached ??= buildTerrain(map))
}
function buildTerrain(map: Island) {
  const g = surface(3136)
  g.scale(0.7, 0.7)
  paintIsland(g)
  for (const h of map.houses) {
    rect(g, '#1721295e', h.x + 11, h.y + 17, h.w + 4, h.h + 3)
    rect(g, '#a49375', h.x, h.y, h.w, h.h)
    for (let k = 0; k < h.h; k += 12) rect(g, '#523e2c44', h.x, h.y + k, h.w, 1)
    rect(g, '#635d50', h.x + h.w * 0.36, h.y + h.h * 0.33, h.w * 0.33, h.h * 0.36)
  }
  for (const o of map.items) cover(g, o)
  for (const [x, y] of [
    [1375, 670],
    [2520, 1800],
    [2430, 3190],
  ]) {
    ring(g, '#efe7c0a8', x, y, 46, 5)
    label(g, 'H', x, y, 66, '#efe7c0')
  }
  const grain = surface(256),
    im = grain.createImageData(256, 256),
    r = random(500)
  for (let i = 0; i < im.data.length; i += 4) {
    im.data[i] = im.data[i + 1] = im.data[i + 2] = r(0, 256)
    im.data[i + 3] = 24
  }
  grain.putImageData(im, 0, 0)
  g.resetTransform()
  g.fillStyle = g.createPattern(grain.canvas, 'repeat')!
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  const radar = surface(1200)
  radar.drawImage(g.canvas, 0, 0, 1200, 1200)
  radar.scale(1200 / size, 1200 / size)
  for (const h of map.houses) roof(radar, h)
  return { floor: g.canvas, radar: radar.canvas }
}
