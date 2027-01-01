import { dist, dist2, offset, pointLine, TAU, type Point } from '../core/math'
import { at, bases, dock, quay, sectors } from './dock'
import type { Match } from './match'
import type { Actor } from './model'
import type { Island } from './island'
import { impactAt, run } from './airstrike'
import { gear } from './rules'

export const auto = -1,
  respawnDelay = 5
export const sectorOpen = (m: Match, team: number, sector: number) => {
  if (!m.dom || !Number.isInteger(sector) || sector < auto || sector >= sectors.length) return false
  if (sector <= 0) return true
  const p = m.dom.points[sector - 1]
  return p.owner === team && !p.contested && !p.claim
}
export function selectSector(m: Match, a: Actor, sector: number, death: number) {
  if (
    m.finished ||
    !a.human ||
    a.hp ||
    a.left ||
    a.disconnected ||
    death !== a.deaths ||
    !sectorOpen(m, a.team, sector)
  )
    return false
  a.preference = sector
  return true
}

// Malla privada de peligro. Solo se actualizan las celdas próximas al incidente.
// La contribución decae con el tiempo incluso si el sector se queda vacío.
const cell = 64,
  cols = dock.w / cell,
  rows = dock.h / cell
class Danger {
  private values = new Float32Array(cols * rows)
  private times = new Float32Array(cols * rows)
  private read(i: number, time: number) {
    return this.values[i] * Math.exp((this.times[i] - time) / 5)
  }
  at(p: Point, time: number) {
    return this.read(Math.floor((p.y - dock.y) / cell) * cols + Math.floor((p.x - dock.x) / cell), time)
  }
  mark(p: Point, time: number, weight: number) {
    const u = (p.x - dock.x) / cell,
      v = (p.y - dock.y) / cell
    for (let j = Math.max(0, Math.floor(v) - 3); j <= Math.min(rows - 1, v + 3); j++)
      for (let i = Math.max(0, Math.floor(u) - 3); i <= Math.min(cols - 1, u + 3); i++) {
        const intensity = 1 - ((i + 0.5 - u) ** 2 + (j + 0.5 - v) ** 2) / 9
        if (intensity <= 0) continue
        const n = j * cols + i
        this.values[n] = Math.min(12, this.read(n, time) + weight * intensity)
        this.times[n] = time
      }
  }
}
type Site = Point & { sector: number; cover: number; exits: number }
function sites(map: Island, points: Point[], sector: number) {
  const list: Site[] = []
  for (const p of points) {
    if (map.block(p, 18)) continue
    let cover = 0,
      exits = 0
    for (let i = 0; i < 8; i++) {
      const q = offset(p, 116, (i * TAU) / 8)
      if (map.ray(p, q) <= 1) cover++
      if (map.ray(p, q, 12) > 0.72) exits++
    }
    if (exits >= 3) list.push({ ...p, sector, cover, exits })
  }
  return list
}
function hazard(m: Match, p: Point, a: Actor) {
  for (const s of m.strikes) {
    if (s.kind === 2 || s.kind === 7 || (s.owner !== a && s.owner.team === a.team)) continue
    if (s.kind === 5) {
      for (let i = s.count; i < run.count; i++)
        if (dist2(p, impactAt(s, s.angle, i)) < (run.radius + 65) ** 2) return true
    } else if (dist2(p, s) < (gear[s.kind].r + 95) ** 2) return true
  }
  for (const s of m.shots) {
    if (s.owner.team === a.team || dist2(p, s) > 440 ** 2) continue
    const t = Math.min(0.35, s.life)
    if (pointLine(p, s, { x: s.x + s.vx * t, y: s.y + s.vy * t }) < 38) return true
  }
  return false
}
// Cada instancia pertenece a una partida. Ninguna de estas estructuras viaja al cliente.
export class Deployment {
  readonly heat = new Danger()
  private rear: Site[][]
  private flags: Site[][]
  constructor(map: Island) {
    this.rear = [1, 2].map((team) =>
      sites(
        map,
        [64, 128, 184].flatMap((x) =>
          Array.from({ length: 22 }, (_, i) => at(team === 1 ? x : dock.w - x, 96 + i * 64)),
        ),
        0,
      ),
    )
    this.flags = bases.map((p, i) =>
      sites(
        map,
        [198, 249, 307].flatMap((r, k) =>
          Array.from({ length: 20 }, (_, j) => offset(p, r, (TAU * (j + 0.5 * (k % 2))) / 20)),
        ),
        i + 1,
      ),
    )
  }
  choose(m: Match, a: Actor) {
    const team = a.team,
      home = this.rear[team - 1]
    const friends = m.actors.filter((b) => b !== a && b.hp && b.team === team)
    const enemies = m.actors.filter((b) => b.hp && b.team !== team)
    let best = -Infinity,
      choice = home[0]
    const evaluate = (p: Site) => {
      let score = m.rng(0, 32) + p.exits * 3 + Math.min(3, p.cover) * 9
      // La primera oleada sale de su base. Después se favorece el frente con menos aliados.
      if (p.sector) {
        score += 145
        const flag = bases[p.sector - 1]
        score -= dist(p, flag) * 0.08
        if ((p.x - flag.x) * (team === 1 ? 1 : -1) > 0) score -= 22
      } else if (!a.deaths) {
        const start = [1050, 480, 915, 256, 525, 640][Math.floor(a.id / 2) % 6]
        score -= Math.abs(p.y - start) * 0.42
      } else score -= dist(p, quay[team - 1]) * 0.085
      if (a.preference === p.sector) score += 600
      let support = 0
      for (const b of friends) {
        const d = dist(p, b)
        if (d < 46) return
        if (d < 116) score -= 116 - d
        if (d < 340) support++
      }
      score += support === 1 ? 18 : -support * 8
      // Solo la base permanente admite un último recurso si está rodeada.
      const risk = this.heat.at(p, m.time)
      if (p.sector && risk >= 2.4) return
      score -= risk * 86
      if (hazard(m, p, a)) {
        if (p.sector) return
        score -= 12000
      }
      for (const b of enemies) {
        const d = dist(p, b)
        if (d < 280) {
          if (p.sector) return
          score -= 10000 + (280 - d) * 25
        }
        if (d < 960 && m.map.ray(b, p) > 1) {
          if (p.sector) return
          score -= 3600 + (960 - d) * 2
        }
        if (d < 430) score -= (430 - d) * 0.28
      }
      if (score > best) {
        best = score
        choice = p
      }
    }
    for (const p of home) evaluate(p)
    if (a.deaths)
      for (const [index, group] of this.flags.entries()) {
        if (!sectorOpen(m, team, index + 1)) continue
        for (const p of group) evaluate(p)
      }
    return choice
  }
}
