import { dockLayout, halls } from './dock'
import {
  angle,
  center,
  clamp,
  dist,
  inside,
  offset,
  pointLine,
  random,
  TAU,
  trace,
  xy,
  type Point,
  type Box,
} from '../core/math'

export const size = 4480,
  mid = size / 2,
  origin = xy(mid, mid)
const naturalCoast = (a: number) =>
  1950 +
  84 * Math.sin(5 * a + 0.7) +
  65 * Math.cos(9 * a) +
  50 * Math.cos(15 * a) +
  30 * Math.cos(28 * a) +
  17 * Math.sin(60 * a) +
  10 * Math.cos(115 * a)
// Dos cabos de contorno suave para el faro y el parque solar.
export const coast = (a: number) =>
  Math.max(
    naturalCoast(a),
    2090 - 2700 * (1 - Math.cos(a - 2.94)),
    2090 - 2700 * (1 - Math.cos(a - 0.21)),
  )
export const land = (p: Point) => dist(p, origin) < coast(angle(origin, p))
export const river = (y: number) => 2740 + 125 * Math.sin(y / 412) + 70 * Math.cos(y / 210)
export const bridges = [1080, 2220, 3300]
export const channel = (p: Point) => Math.abs(p.x - river(p.y)) < 70
export const water = (p: Point) =>
  !land(p) || (channel(p) && !bridges.some((y) => Math.abs(p.y - y) < 52))
export const roads = [
  [
    [1050, 950],
    [1540, 1080],
    [3390, 1080],
    [3560, 1610],
    [3560, 2740],
    [3300, 3300],
    [1020, 3300],
    [850, 2670],
    [850, 1600],
    [1050, 950],
  ],
  [
    [850, 2220],
    [3560, 2220],
  ],
  [
    [2090, 545],
    [2090, 3710],
  ],
  [
    [850, 1600],
    [1460, 1600],
    [1715, 1840],
    [1715, 2540],
    [1450, 2780],
    [850, 2780],
  ],
  [
    [3560, 1680],
    [3150, 1680],
    [3150, 2780],
    [3540, 2780],
  ],
  [
    [1460, 1080],
    [1460, 1600],
  ],
  [
    [1460, 2780],
    [1460, 3300],
  ],
  [
    [850, 2670],
    [540, 2670],
    [435, 2570],
  ],
  [
    [3560, 2590],
    [4020, 2590],
  ],
].map((path) => path.map(([x, y]) => xy(x, y)))
export function asphalt(p: Point) {
  for (const road of roads)
    for (let i = 1; i < road.length; i++) if (pointLine(p, road[i - 1], road[i]) < 46) return true
  return false
}
// Reserva también la anchura de los objetos que se generan al borde de la vía.
export function onRoad(box: Box, margin = 46) {
  return roads.some((path) => path.some((p, i) => i > 0 && trace(path[i - 1], p, box, margin) <= 1))
}
export const districts = [
  ['Radar', 1240, 850],
  ['Base Norte', 2090, 780],
  ['Cantera', 3200, 1090],
  ['Aeródromo', 935, 1980],
  ['Ciudadela', 2100, 2180],
  ['Astillero', 3580, 2080],
  ['Aserradero', 1100, 3000],
  ['Hospital', 2010, 3020],
  ['Puerto Sur', 3100, 3180],
  ['Faro', 420, 2530],
  ['Parque Solar', 3980, 2600],
  ['Granjas', 1870, 3610],
] as const
export function district(p: Point) {
  let d = 510,
    name = channel(p) ? 'Río Azul' : land(p) ? 'Bosque' : 'Costa'
  for (const [n, x, y] of districts) {
    const r = dist(p, { x, y })
    if (r < d) {
      d = r
      name = n
    }
  }
  return name
}
export type Solid = Box & {
  type: 'wall' | 'door' | 'glass' | 'tree' | 'rock' | 'container' | 'sand' | 'box' | 'beacon' | 'solar'
  open: boolean
  id: number
}
export type House = Box & { style: number }
export const apron: Box[] = [
  { x: 620, y: 1370, w: 654, h: 1220 },
  { x: 1750, y: 1640, w: 720, h: 984 },
  { x: 3180, y: 1740, w: 640, h: 740 },
  { x: 1750, y: 540, w: 680, h: 820 },
  { x: 2860, y: 2950, w: 530, h: 550 },
  { x: 1670, y: 2800, w: 810, h: 455 },
  { x: 2950, y: 800, w: 550, h: 550 },
]
export type Ground = 'grass' | 'road' | 'wood' | 'water'
export function groundAt(map: Island, p: Point): Ground {
  if (map.arena) return 'road'
  if (water(p)) return 'water'
  const room = map.room(p)
  if (room) return room.style === 0 || room.style === 2 ? 'wood' : 'road'
  if (asphalt(p) || apron.some((b) => inside(p, b))) return 'road'
  return 'grass'
}
const cell = 160,
  stride = 32
export class Island {
  houses: House[] = []
  doors: Solid[] = []
  walls: Solid[] = []
  items: Solid[] = []
  doorVersion = 0
  private grid: Solid[][] = Array.from({ length: 1024 }, () => [])
  private add(type: Solid['type'], x: number, y: number, w: number, h: number) {
    const obj = { x, y, w, h, type, open: false, id: this.items.length }
    this.items.push(obj)
    if (type === 'door') this.doors.push(obj)
    for (let i = Math.floor(x / cell); i <= Math.floor((x + w) / cell); i++)
      for (let j = Math.floor(y / cell); j <= Math.floor((y + h) / cell); j++)
        this.grid[i + j * stride].push(obj)
  }
  block(p: Point, r = 10, skipDoors = false) {
    if (p.x < r || p.y < r || p.x > size - r || p.y > size - r) return true
    for (let j = Math.floor((p.y - r) / cell); j <= Math.floor((p.y + r) / cell); j++)
      for (let i = Math.floor((p.x - r) / cell); i <= Math.floor((p.x + r) / cell); i++) {
        const group = this.grid[i + j * stride]
        for (const o of group)
          if (!o.open && (!skipDoors || o.type !== 'door') && inside(p, o, r)) return true
      }
    return false
  }
  ray(a: Point, b: Point, r = 0, ignoreDoors = false) {
    let t = Infinity
    const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r) / cell)),
      x1 = Math.min(28, Math.floor((Math.max(a.x, b.x) + r) / cell))
    for (
      let j = Math.max(0, Math.floor((Math.min(a.y, b.y) - r) / cell));
      j <= Math.min(28, Math.floor((Math.max(a.y, b.y) + r) / cell));
      j++
    )
      for (let i = x0; i <= x1; i++) {
        for (const o of this.grid[i + j * stride]) {
          if (o.open || (!r && o.type === 'glass') || (ignoreDoors && o.type === 'door')) continue
          t = Math.min(t, trace(a, b, o, r))
        }
      }
    return t
  }
  room(p: Point) {
    return this.houses.find((h) => inside(p, h))
  }
  free(p: Point, r = 14, outdoors = true) {
    const valid = (q: Point) => !this.block(q, r) && (!outdoors || (!this.room(q) && !water(q)))
    if (valid(p)) return xy(p.x, p.y)
    for (let n = 15; n < size; n += 15)
      for (let i = 0; i < 32; i++) {
        const q = offset(p, n, (i * TAU) / 32)
        if (valid(q)) return q
      }
    throw Error('Sin espacio')
  }
  private house(x: number, y: number, w: number, h: number, style: number) {
    this.houses.push({ x, y, w, h, style })
    const a = (w - 64) / 2,
      b = (h - 64) / 2
    for (const dy of [y, y + h - 9]) {
      this.add('wall', x, dy, a, 9)
      this.add(dy === y ? 'glass' : 'door', x + a, dy, 64, 9)
      this.add('wall', x + a + 64, dy, a, 9)
    }
    for (const dx of [x, x + w - 9]) {
      this.add('wall', dx, y, 9, b)
      this.add(dx === x || w >= 225 ? 'door' : 'glass', dx, y + b, 9, 64)
      this.add('wall', dx, y + b + 64, 9, b)
    }
    this.add('box', x + w - 54, y + 17, 34, 27)
    if (w > 210) this.add('wall', x + w * 0.38, y, 9, h * 0.35)
    if (h >= 185) this.add('box', x + 25, y + h - 55, 45, 34)
  }
  constructor(readonly arena = false) {
    if (arena) {
      this.houses.push(...halls)
      dockLayout((...args) => this.add(...args))
      return
    }
    const row = (x: number, y: number, n: number, w: number, h: number, style: number, gap = 66) => {
      for (let i = 0; i < n; i++) this.house(x + i * (w + gap), y, w, h, style)
    }
    // Radar, base y cantera
    row(1100, 745, 2, 162, 132, 0)
    for (const y of [654, 849, 1170]) row(1780, y, 2, 226, 144, 1, 164)
    row(3040, 865, 2, 161, 128, 2)
    this.house(3135, 1170, 194, 132, 2)
    // Pista, hangares y centro urbano
    for (const y of [1420, 1710, 1960, 2350]) this.house(1010, y === 1420 ? 1365 : y, 264, 155, 1)
    for (const y of [1710, 1950, 2330]) {
      this.house(1810, y, 187, 168, 0)
      this.house(2200, y, 215, 162, 2)
    }
    this.house(1480, 2015, 164, 136, 0)
    this.house(1410, 2310, 190, 145, 2)
    for (const y of [1790, 2320]) this.house(3240, y, 220, 145, 1)
    this.house(3650, 1850, 153, 198, 2)
    // Aserradero, hospital, granjas, puerto
    row(1040, 2880, 2, 146, 145, 0)
    this.house(1150, 3080, 190, 124, 0)
    for (const x of [1720, 2200]) this.house(x, 2860, 252, 265, 3)
    for (const y of [3000, 3380]) this.house(2940, y, 214, 142, 1)
    row(1570, 3480, 2, 163, 137, 0)
    this.house(2190, 3540, 218, 150, 0)
    this.house(384, 2330, 164, 142, 0)
    this.house(492, 2760, 188, 138, 2)
    this.house(3785, 2690, 186, 140, 1)
    this.house(3895, 2350, 172, 142, 1)
    this.walls = this.items.slice()
    for (const [x, y] of [
      [3240, 1980],
      [3660, 2320],
      [2930, 1160],
      [2940, 3148],
      [3190, 2905],
      [1020, 2600],
      [1620, 1190],
      [2260, 2580],
    ]) {
      for (let i = 0; i < 3; i++)
        this.add(
          'container',
          x + (i === 2 ? 106 : 0),
          y + (i === 1 ? 60 : 0),
          i === 2 ? 38 : 88,
          i === 2 ? 98 : 38,
        )
    }
    // Hileras de paneles con pasillos y un faro que sirve de cobertura.
    this.add('beacon', 299, 2503, 50, 50)
    for (const x of [3650, 3755, 3860, 3965])
      for (const y of [2245, 2506]) this.add('solar', x, y, 80, 28)
    const rng = random(1931)
    for (let i = 0; i < 2600; i++) {
      const p = offset(origin, Math.sqrt(rng()) * 2080, rng() * TAU)
      if (
        water(p) ||
        onRoad({ x: p.x - 29, y: p.y - 25, w: 58, h: 50 }) ||
        this.block(p, 38) ||
        this.houses.some((h) => inside(p, h, 46))
      )
        continue
      if (dist(p, xy(324, 2528)) < 92 || (p.x >= 3600 && p.x < 4100 && p.y >= 2190 && p.y < 2600))
        continue
      if (apron.some((a) => inside(p, a))) {
        if ((p.x < 1300 && p.y < 2590) || rng() < 0.61) continue
        this.add('sand', p.x - 29, p.y - 10, 58, 20)
        continue
      }
      const tree = rng() > 0.27,
        r = tree ? 10 : Math.round(rng(13, 25))
      this.add(tree ? 'tree' : 'rock', p.x - r, p.y - r, 2 * r, 2 * r)
    }
  }
  nearDoor(p: Point) {
    for (const d of this.doors) if (inside(p, d, 30) && dist(p, center(d)) < 48) return d
  }
}
// Nodo de 32 px. Los bots cruzan puertas, sin atravesar marcos ni ventanas.
const unit = 32,
  N = size / unit
export class Navigator {
  private parents = new Int32Array(N * N)
  private queue = new Int32Array(N * N)
  private links = new Uint8Array(N * N)
  private visited = new Int32Array(N * N)
  private stamp = 0
  constructor(private map: Island) {}
  private pos = (i: number) => xy(((i % N) + 0.5) * unit, (Math.floor(i / N) + 0.5) * unit)
  private index = (p: Point) =>
    clamp(Math.floor(p.x / unit), 0, N - 1) + N * clamp(Math.floor(p.y / unit), 0, N - 1)
  private nearby(p: Point) {
    const n = this.index(p)
    for (const d of [0, 1, -1, N, -N, N - 1, N + 1, -N - 1, -N + 1])
      if (!this.map.block(this.pos(n + d), 11, true) && this.map.ray(p, this.pos(n + d), 10, true) > 1)
        return n + d
    return n
  }
  route(a: Point, b: Point): Point[] {
    if (this.map.ray(a, b, 10, true) > 1) return [b]
    const start = this.nearby(a),
      end = this.nearby(b),
      id = ++this.stamp
    let count = 1,
      best = start,
      score = dist(a, b)
    this.queue[0] = start
    this.visited[start] = id
    this.parents[start] = -1
    for (let h = 0; h < count; h++) {
      const u = this.queue[h]
      if (u === end) {
        best = u
        break
      }
      const ds = [1, -1, N, -N]
      if (!this.links[u]) {
        const p = this.pos(u)
        this.links[u] = 16
        for (let k = 0; k < 4; k++) {
          const q = this.pos(u + ds[k])
          if (!this.map.block(q, 11, true) && this.map.ray(p, q, 10, true) > 1) this.links[u] |= 1 << k
        }
      }
      for (let j = 0; j < 4; j++) {
        const v = u + ds[j]
        if (!(this.links[u] & (1 << j)) || this.visited[v] === id) continue
        this.visited[v] = id
        this.parents[v] = u
        this.queue[count++] = v
        const d = dist(this.pos(v), b)
        if (d < score) {
          best = v
          score = d
        }
      }
    }
    const path: Point[] = []
    if (this.map.ray(this.pos(best), b, 10, true) > 1) path.push(b)
    for (let i = best; i >= 0; i = this.parents[i]) path.push(this.pos(i))
    while (path.length > 1 && this.map.ray(a, path.at(-2)!, 10, true) > 1) path.pop()
    return path
  }
}
