import { position, distance, move, type Vec } from './sector'
import type { Person } from './practice'
// Vías practicables por el túnel y los dos accesos a la terraza. Cada patrulla
// tiene una ruta distinta y se desvía hacia el último contacto que vio.
const nodes = [
  [3.2, 4.4, -1.3],
  [7.9, 4.4, -1.3],
  [7.9, 0, 8.45],
  [4.7, 0, 7.95],
  [0, 0, 6],
  [0, 0, -3],
  [0, 0, -11],
  [0, 0, -17],
  [-5.3, 0, -18],
  [-5.3, 4.4, -8.7],
  [-6.41, 4.4, -8.42],
  [-6.41, 4.4, -1.68],
  [5, 0, -21],
  [6, 0, -27],
  [-3, 0, -24],
  [10.8, 0, 7],
  [13.6, 0, 1.1],
  [13.6, 0, -1.21],
  [14.49, 0, -5.91],
  [13.6, 0, -9.9],
  [13.6, 0, -12.8],
  [17.45, 0, -1.23],
  [17.45, 3.45, -9.65],
  [14.42, 3.45, -9.78],
  [14.45, 3.45, -5.92],
  [14.4, 3.45, -1.63],
  [10.98, 0, -13],
  [10.97, 0, 1.06],
  [10.97, 0, -5],
  [8, 0, -13.03],
  [3.6, 0, -14.3],
].map(([x, y, z]) => position(x, y, z))
const links = nodes.map(() => [] as number[])
for (const path of [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0],
  [7, 12, 13, 14, 8],
  [2, 15, 16, 17, 18, 19, 20, 26, 28, 27, 16],
  [17, 21, 22, 23, 24, 25],
  [26, 29, 30, 6],
  [12, 30],
]) {
  for (let k = 1; k < path.length; k++) {
    const a = path[k - 1],
      b = path[k]
    links[a].push(b)
    links[b].push(a)
  }
}
function nearest(p: Vec) {
  let best = Infinity,
    n = 0
  for (const [i, node] of nodes.entries()) {
    const d = distance(node, p) + Math.abs(node.y - p.y) * 3
    if (d < best) {
      best = d
      n = i
    }
  }
  return n
}
function route(from: number, to: number) {
  const prev = nodes.map(() => -1),
    q = [from]
  prev[from] = from
  for (const n of q) {
    if (n === to) break
    for (const k of links[n])
      if (prev[k] < 0) {
        prev[k] = n
        q.push(k)
      }
  }
  const path = [to]
  for (let k = to; k !== from && prev[k] >= 0;) {
    k = prev[k]
    path.push(k)
  }
  return path
}
export class Patrol {
  private path: number[] = []
  private index = 0
  private goal = -1
  private seen = -1
  private until = 0
  private stuck = 0
  walk(p: Person, target: Person, contact: boolean, t: number) {
    const tour = [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      [7, 6, 5, 4, 3, 2, 1, 0, 11, 10, 9, 8],
      [13, 12, 30, 29, 26, 20, 19, 18, 17, 21, 22, 23, 24, 25, 24, 23, 22, 21, 17, 16, 15, 2],
    ][p.id - 1]
    if (contact) {
      this.seen = nearest(target)
      this.until = t + 5
    }
    let next = t < this.until ? this.seen : tour[this.index % tour.length]
    // El tirador de la terraza mantiene altura. Los otros dos intentan flanquear.
    if (contact && p.id === 1 && p.y > 4.3 && distance(p, target) > 5)
      next = Math.sin(t * 1.3) > 0 ? 0 : 11
    if (next !== this.goal || this.stuck > 0.65) {
      this.path = route(nearest(p), next)
      this.goal = next
      this.stuck = 0
    }
    const dest = this.path.at(-1)
    if (dest === undefined) return { x: 0, z: 0 }
    const a = nodes[dest],
      d = distance(a, p)
    if (d < 0.24) {
      this.path.pop()
      if (!this.path.length) {
        if (t >= this.until) this.index++
        this.goal = -1
      }
      return { x: 0, z: 0 }
    }
    const speed = (contact ? 1.65 : 3.85) / d
    const x = (a.x - p.x) * speed,
      z = (a.z - p.z) * speed
    const sample = { ...p }
    move(sample, x * 0.06, z * 0.06)
    this.stuck = distance(sample, p) < 0.01 ? this.stuck + 1 / 60 : 0
    return { x, z }
  }
}
