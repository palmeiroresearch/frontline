import { complexes, lockerRooms, hospital, terminal, stadium, runway, lighthouse } from './landmarks'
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

export const size = 8192,
  mid = size / 2,
  origin = xy(mid, mid)
const naturalCoast = (a: number) =>
  3625 +
  84 * Math.sin(5 * a + 0.7) +
  65 * Math.cos(9 * a) +
  50 * Math.cos(15 * a) +
  30 * Math.cos(28 * a) +
  17 * Math.sin(60 * a) +
  10 * Math.cos(115 * a)
// Las dos plataformas costeras mantienen los accesos a la pista y al faro en tierra.
export const coast = (a: number) =>
  Math.max(
    naturalCoast(a),
    3890 - 1320 * (1 - Math.cos(a - Math.PI)),
    3830 - 2100 * (1 - Math.cos(a + 0.05)),
  )
export const land = (p: Point) => dist(p, origin) < coast(angle(origin, p))
export const river = (y: number) => 5000 + 165 * Math.sin(y / 670) + 72 * Math.cos(y / 276)
export const bridges = [1824, 3200, 4192, 5504, 6560]
export const channel = (p: Point) => Math.abs(p.x - river(p.y)) < 82
export const water = (p: Point) =>
  !land(p) || (channel(p) && !bridges.some((y) => Math.abs(p.y - y) < 77))
export const roads = [
  [
    [2176, 2624],
    [2416, 1824],
    [2944, 1312],
    [3776, 1056],
    [4512, 1184],
    [4592, 1824],
    [6112, 1824],
    [6660, 2496],
    [6688, 3200],
    [7184, 3648],
    [7184, 4900],
    [6560, 5504],
    [6352, 6128],
    [5824, 6560],
    [2368, 6560],
    [1888, 5872],
    [2176, 5376],
    [2176, 2624],
  ],
  [
    [2416, 1824],
    [4592, 1824],
  ],
  [
    [2176, 3200],
    [6688, 3200],
  ],
  [
    [1984, 4192],
    [7184, 4192],
  ],
  [
    [2102, 5504],
    [6560, 5504],
  ],
  [
    [3136, 1253],
    [3136, 6560],
  ],
  [
    [4024, 1099],
    [4024, 7090],
  ],
  [
    [5616, 1824],
    [5616, 3200],
  ],
  [
    [5616, 5504],
    [5616, 6560],
  ],
  [
    [5376, 3200],
    [5376, 5504],
  ],
  [
    [6336, 3200],
    [6336, 4192],
  ],
  [
    [2176, 3200],
    [1984, 3200],
    [1984, 4992],
    [2176, 4992],
  ],
  [
    [2176, 2624],
    [4024, 2624],
  ],
  [
    [3136, 4544],
    [4024, 4544],
  ],
  [
    [2176, 4930],
    [3136, 4930],
  ],
  [
    [4024, 5968],
    [4544, 5968],
    [4544, 6560],
  ],
  [
    [1888, 5872],
    [1568, 5872],
    [1344, 6020],
  ],
  [
    [7184, 4192],
    [7488, 4192],
  ],
  [
    [4024, 3632],
    [4472, 3632],
    [4472, 4192],
  ],
  [
    [2176, 3712],
    [3136, 3712],
  ],
].map((path) => path.map(([x, y]) => xy(x, y)))
export function asphalt(p: Point) {
  for (const road of roads)
    for (let i = 1; i < road.length; i++) if (pointLine(p, road[i - 1], road[i]) < 60) return true
  return false
}
// Reserva también la anchura de los objetos que se generan al borde de la vía.
export function onRoad(box: Box, margin = 66) {
  return roads.some((path) => path.some((p, i) => i > 0 && trace(path[i - 1], p, box, margin) <= 1))
}
export const districts = [
  ['Radar', 2750, 1650],
  ['Base Norte', 3940, 1490],
  ['Cantera', 5940, 2450],
  ['Aeródromo', 1550, 3360],
  ['Ciudadela', 3890, 4090],
  ['Astillero', 6440, 3550],
  ['Aserradero', 2720, 5160],
  ['Hospital', 3550, 5370],
  ['Puerto Sur', 5700, 6070],
  ['Faro', 1420, 6150],
  ['Parque Solar', 7090, 3980],
  ['Granjas', 3660, 6740],
  ['Estadio', 6070, 4860],
  ['Terminal', 1590, 4770],
  ['Observatorio', 3650, 2220],
  ['Mercado', 2700, 3990],
  ['Canales', 4470, 5070],
  ['Depósitos', 1550, 2630],
  ['Mirador', 2830, 5970],
  ['Central', 4320, 6020],
] as const
export function district(p: Point) {
  if (inside(p, hospital)) return 'Hospital'
  if (inside(p, terminal, 70)) return 'Terminal'
  if (inside(p, stadium)) return 'Estadio'
  if (inside(p, runway)) return 'Aeródromo'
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
  type:
    | 'seat'
    | 'bed'
    | 'desk'
    | 'stand'
    | 'wall'
    | 'door'
    | 'glass'
    | 'tree'
    | 'rock'
    | 'container'
    | 'sand'
    | 'box'
    | 'beacon'
    | 'solar'
  open: boolean
  id: number
}
export type House = Box & { style: number; loot?: Point[] }
export const apron: Box[] = [
  { x: 785, y: 2432, w: 1250, h: 3328 },
  { x: 3130, y: 3330, w: 1400, h: 1152 },
  { x: 5430, y: 3270, w: 1480, h: 842 },
  { x: 3296, y: 1184, w: 1260, h: 636 },
  { x: 5250, y: 5632, w: 1040, h: 872 },
  { x: 3170, y: 4580, w: 819, h: 887 },
  { x: 5344, y: 2016, w: 1090, h: 1010 },
  { ...stadium },
  { x: 2250, y: 3800, w: 810, h: 710 },
  { x: 4112, y: 5610, w: 554, h: 800 },
]
export type Ground = 'grass' | 'road' | 'wood' | 'water'
export function groundAt(map: Island, p: Point): Ground {
  if (map.arena) return 'road'
  if (inside(p, stadium)) return inside(p, { x: 5620, y: 4500, w: 905, h: 580 }) ? 'grass' : 'road'
  if (water(p)) return 'water'
  const room = map.room(p)
  if (room) return room.style === 0 || room.style === 2 ? 'wood' : 'road'
  if (asphalt(p) || apron.some((b) => inside(p, b))) return 'road'
  return 'grass'
}
const cell = 160,
  stride = Math.ceil(size / cell) + 2
export class Island {
  houses: House[] = []
  doors: Solid[] = []
  walls: Solid[] = []
  items: Solid[] = []
  doorVersion = 0
  private grid: Solid[][] = Array.from({ length: stride * stride }, () => [])
  private rooms: House[][] = []
  private entrances: Solid[][] = []
  private indexBuildings() {
    function index<T extends Box>(list: T[], cells: T[][], r: number) {
      for (const b of list)
        for (let y = Math.floor((b.y - r) / cell); y <= Math.floor((b.y + b.h + r) / cell); y++)
          for (let x = Math.floor((b.x - r) / cell); x <= Math.floor((b.x + b.w + r) / cell); x++)
            (cells[x + y * stride] ??= []).push(b)
    }
    index(this.houses, this.rooms, 0)
    index(this.doors, this.entrances, 30)
  }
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
      x1 = Math.min(stride - 1, Math.floor((Math.max(a.x, b.x) + r) / cell))
    // Limita los rayos largos de luz y visión a las columnas que atraviesan
    // en esta fila, con el margen del proyectil o del cuerpo del operador.
    const slope = b.y === a.y ? 0 : (b.x - a.x) / (b.y - a.y)
    const last = Math.min(stride - 1, Math.floor((Math.max(a.y, b.y) + r) / cell))
    for (let j = Math.max(0, Math.floor((Math.min(a.y, b.y) - r) / cell)); j <= last; j++) {
      let left = x0,
        right = x1
      if (slope && x1 - x0 > 2) {
        const u = a.x + (j * cell - r - a.y) * slope,
          v = a.x + ((j + 1) * cell + r - a.y) * slope
        left = Math.max(left, Math.floor((Math.min(u, v) - r - 1e-7) / cell))
        right = Math.min(right, Math.floor((Math.max(u, v) + r + 1e-7) / cell))
      }
      for (let i = left; i <= right; i++) {
        for (const o of this.grid[i + j * stride]) {
          if (o.open || (!r && o.type === 'glass') || (ignoreDoors && o.type === 'door')) continue
          t = Math.min(t, trace(a, b, o, r))
        }
      }
    }
    return t
  }
  room(p: Point) {
    return this.rooms[Math.floor(p.x / cell) + Math.floor(p.y / cell) * stride]?.find((h) =>
      inside(p, h),
    )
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
      this.indexBuildings()
      return
    }
    const row = (x: number, y: number, n: number, w: number, h: number, style: number, gap = 66) => {
      for (let i = 0; i < n; i++) this.house(x + i * (w + gap), y, w, h, style)
    }
    // Barrios en torno a la circunvalación, con accesos entre cada hilera.
    row(2520, 1920, 2, 159, 138, 0)
    row(3120, 912, 2, 161, 126, 0)
    for (const y of [1328, 1540]) {
      row(3260, y, 3, 178, 142, 1)
      row(4150, y, 1, 215, 159, 1)
    }
    for (const y of [2176, 2760]) row(5750, y, 2, 204, 162, 2)
    row(5320, 2010, 1, 188, 177, 1)
    for (const y of [2520, 2740, 2930, 4880, 5170, 5440]) this.house(1440, y, 325, 169, 1)
    for (const y of [3400, 3680, 3900, 4300]) {
      row(3270, y, 3, 175, 147, 0)
      if (y !== 3680) this.house(4170, y, 189, 154, 2)
    }
    row(2450, 2304, 2, 207, 159, 2)
    row(2510, 2830, 2, 174, 164, 0)
    for (const y of [1980, 2320, 2832]) row(3380, y, 2, 214, 169, 0)
    for (const y of [3328, 3910]) {
      row(2350, y, 3, 175, 159, 2)
      row(5460, y, 3, 223, 164, 1)
    }
    for (const y of [4390, 4620, 5140]) row(2390, y, 2, 205, 142, 0)
    for (const y of [4580, 4840, 5200]) this.house(4260, y, 257, 155, 1)
    for (const y of [5640, 6050, 6320]) {
      row(2440, y, 2, 204, 149, 0)
      row(3330, y, 2, 163, 137, 0)
    }
    for (const y of [5680, 6220]) this.house(4160, y, 243, 144, 2)
    for (const y of [5770, 6100]) this.house(5760, y, 225, 181, 1)
    row(3420, 6810, 2, 159, 148, 0)
    this.house(4240, 6870, 211, 154, 0)
    this.house(1510, 6120, 177, 138, 0)
    this.house(6520, 3470, 201, 159, 1)
    this.house(7330, 3910, 184, 155, 2)
    this.house(6850, 4360, 154, 157, 2)
    this.houses.push(terminal, hospital, ...lockerRooms)
    complexes((...args) => this.add(...args))
    this.indexBuildings()
    this.walls = this.items.filter(
      (o) => o.type === 'wall' || o.type === 'glass' || o.type === 'door' || o.type === 'box',
    )
    for (const [x, y] of [
      [5770, 3600],
      [6000, 3640],
      [6490, 3740],
      [5310, 5770],
      [5360, 6290],
      [5750, 2480],
      [1430, 3210],
      [3260, 2830],
      [3620, 1920],
      [2860, 492],
      [2630, 414],
      [2320, 4264],
      [4200, 2440],
      [4360, 2930],
      [4320, 5400],
      [2540, 3480],
      [2450, 5400],
      [1540, 5595],
      [2850, 5880],
      [4450, 6840],
    ]) {
      if (!land(xy(x, y))) continue
      for (let i = 0; i < 3; i++) {
        const b = {
          x: x + (i === 2 ? 106 : 0),
          y: y + (i === 1 ? 60 : 0),
          w: i === 2 ? 38 : 88,
          h: i === 2 ? 98 : 38,
        }
        if (
          !onRoad(b) &&
          !water(center(b)) &&
          !this.block(center(b), 50) &&
          !this.houses.some((h) => inside(center(b), h, 65))
        )
          this.add('container', b.x, b.y, b.w, b.h)
      }
    }
    this.add('beacon', lighthouse.x - 25, lighthouse.y - 25, 50, 50)
    for (const x of [6580, 6690, 6800, 6910, 7020])
      for (const y of [3680, 3740, 3850, 3910, 4020, 4080])
        if (!onRoad({ x, y, w: 80, h: 28 })) this.add('solar', x, y, 80, 28)
    const rng = random(1931)
    for (let i = 0; i < 7250; i++) {
      const p = offset(origin, Math.sqrt(rng()) * 3920, rng() * TAU)
      if (
        water(p) ||
        inside(p, stadium, 45) ||
        inside(p, runway, 108) ||
        onRoad({ x: p.x - 29, y: p.y - 25, w: 58, h: 50 }) ||
        this.block(p, 38) ||
        this.houses.some((h) => inside(p, h, 46))
      )
        continue
      if (dist(p, lighthouse) < 92 || (p.x >= 6550 && p.x < 7140 && p.y >= 3650 && p.y < 4130)) continue
      if (apron.some((a) => inside(p, a))) {
        if (p.x < 2035 || rng() < 0.61) continue
        this.add('sand', p.x - 29, p.y - 10, 58, 20)
        continue
      }
      const tree = rng() > 0.27,
        r = tree ? 10 : Math.round(rng(13, 25))
      this.add(tree ? 'tree' : 'rock', p.x - r, p.y - r, 2 * r, 2 * r)
    }
  }
  nearDoor(p: Point) {
    const doors = this.entrances[Math.floor(p.x / cell) + Math.floor(p.y / cell) * stride]
    if (doors) for (const d of doors) if (inside(p, d, 30) && dist(p, center(d)) < 48) return d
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
  // En la isla priorizamos el avance al destino. Para una orden muy lejana o
  // inaccesible, el bot recorre el tramo resuelto y continúa al llegar.
  private cost = new Float32Array(N * N)
  private steps = new Uint16Array(N * N)
  private push(i: number, v: number) {
    const q = this.queue,
      c = this.cost
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (c[q[parent]] <= c[v]) break
      q[i] = q[parent]
      i = parent
    }
    q[i] = v
  }
  private pop(n: number) {
    const q = this.queue,
      c = this.cost,
      u = q[0],
      v = q[n]
    let i = 0
    while (2 * i + 1 < n) {
      let j = 2 * i + 1
      if (j + 1 < n && c[q[j + 1]] < c[q[j]]) j++
      if (c[v] <= c[q[j]]) break
      q[i] = q[j]
      i = j
    }
    q[i] = v
    return u
  }
  constructor(private map: Island) {}
  private pos = (i: number) => xy(((i % N) + 0.5) * unit, (Math.floor(i / N) + 0.5) * unit)
  private index = (p: Point) =>
    clamp(Math.floor(p.x / unit), 0, N - 1) + N * clamp(Math.floor(p.y / unit), 0, N - 1)
  private nearby(p: Point) {
    const n = this.index(p)
    for (const d of [0, 1, -1, N, -N, N - 1, N + 1, -N - 1, -N + 1])
      if (
        Math.abs((n % N) - ((n + d) % N)) <= 1 &&
        !this.map.block(this.pos(n + d), 11, true) &&
        this.map.ray(p, this.pos(n + d), 10, true) > 1
      )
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
    this.steps[start] = 0
    const island = !this.map.arena,
      tx = end % N,
      ty = Math.floor(end / N)
    const ds = [1, -1, N, -N]
    for (let h = 0; island ? count > 0 && h < 840 : h < count; h++) {
      const u = island ? this.pop(--count) : this.queue[h]
      if (u === end) {
        best = u
        break
      }
      if (!this.links[u]) {
        const p = this.pos(u)
        this.links[u] = 16
        for (let k = 0; k < 4; k++) {
          const q = this.pos(u + ds[k])
          if (
            Math.abs(p.x - q.x) <= unit &&
            !this.map.block(q, 11, true) &&
            this.map.ray(p, q, 10, true) > 1
          )
            this.links[u] |= 1 << k
        }
      }
      for (let j = 0; j < 4; j++) {
        const v = u + ds[j]
        if (!(this.links[u] & (1 << j)) || this.visited[v] === id) continue
        this.visited[v] = id
        this.parents[v] = u
        const dx = Math.abs((v % N) - tx),
          dy = Math.abs(Math.floor(v / N) - ty)
        if (island) {
          this.steps[v] = this.steps[u] + 1
          this.cost[v] = this.steps[v] + 1.25 * (dx + dy)
          this.push(count++, v)
        } else this.queue[count++] = v
        const d = island ? Math.sqrt(dx * dx + dy * dy) * unit : dist(this.pos(v), b)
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
