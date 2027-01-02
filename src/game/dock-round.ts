import { Match } from './match'
import { advance, playObjective, scoreboard } from './domination'
import { sectorOpen, selectSector } from './deployment'
import { hurt } from './combat'
import { dock } from './dock'
import { defaultKit, type Kit } from './support'
import { local, scale } from './arena'
import { defaults, STEP } from './rules'
import { dist } from '../core/math'
import type { Person } from './practice'

// El mismo motor de objetivos, equipamiento y despliegue que usa la sala clásica.
// La simulación espacial posee el movimiento y los impactos. Match conserva el marcador.
export class DockRound {
  readonly match: Match
  private table: ReturnType<typeof scoreboard> = []
  private refresh = -1
  constructor(kit: Kit = defaultKit(), count = 24, limit = 150, duration = 300, seed = 1709) {
    this.match = new Match(
      { ...defaults, mode: 'domination', count, scoreLimit: limit, duration },
      seed,
      1,
      false,
      [kit],
    )
  }
  get self() {
    return this.match.player
  }
  get state() {
    return this.match.dom!
  }
  sync(p: Person) {
    const a = this.match.actors[p.id]
    a.x = dock.x + p.x * scale
    a.y = dock.y + p.z * scale
    a.hp = p.hp
  }
  spawn(p: Person) {
    const a = this.match.actors[p.id]
    Object.assign(p, local(a), {
      hp: a.hp,
      team: a.team,
      yaw: a.team === 1 ? Math.PI / 2 : -Math.PI / 2,
      gun: a.current.id,
    })
  }
  direction(p: Person) {
    const m = this.match,
      a = m.actors[p.id]
    a.think -= STEP
    if (a.think <= 0) {
      playObjective(m, a)
      a.think = m.rng(0.18, 0.32)
    }
    const goal = a.path.at(-1)
    if (goal && dist(a, goal) < 8) a.path.pop()
    if (!goal || !a.pace) return { x: 0, z: 0 }
    const k = 6.2 / Math.max(1, dist(a, goal))
    return { x: (goal.x - a.x) * k, z: (goal.y - a.y) * k }
  }
  damage(victim: Person, by: Person, amount: number) {
    const m = this.match,
      a = m.actors[victim.id]
    hurt(m, a, amount, m.actors[by.id])
    victim.hp = a.hp
    this.refresh = -1
  }
  hazard(o: { x: number; z: number }) {
    this.match.deployment!.heat.mark(
      { x: dock.x + o.x * scale, y: dock.y + o.z * scale },
      this.match.time,
      5.5,
    )
  }
  choose(sector: number) {
    selectSector(this.match, this.self, sector, this.self.deaths)
  }
  tick(people: Person[], reset: (p: Person) => void) {
    const m = this.match
    m.time += STEP
    m.events.length = 0
    for (const p of people) this.sync(p)
    advance(m)
    for (const p of people) if (!p.hp && m.actors[p.id].hp) reset(p)
  }
  summary() {
    const m = this.match,
      d = this.state,
      p = this.self
    if (m.time >= this.refresh || m.finished) {
      this.table = scoreboard(m)
      this.refresh = m.time + 0.4
    }
    return {
      points: d.points,
      scores: d.scores,
      winner: d.winner,
      limit: d.limit,
      remaining: d.remaining,
      table: this.table,
      inventory: p.inventory,
      kit: p.kit,
      streak: p.streak,
      respawn: Math.max(0, p.respawnAt - m.time),
      preference: p.preference,
      available: [-1, 0, 1, 2, 3].filter((i) => sectorOpen(m, p.team, i)),
      safe: Math.max(0, p.safeUntil - m.time),
      message: m.until > m.time ? m.message : '',
    }
  }
}
