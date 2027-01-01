import { plate } from './armor'
import { dist, dist2, xy, angle, offset, TAU } from '../core/math'
import { at, bases, dock, radius, sectors } from './dock'
import type { Match } from './match'
import type { Actor } from './model'
import { respawnDelay, sectorOpen } from './deployment'
import { weapon, STEP } from './rules'

export const teams = ['Neutral', 'Marea', 'Ascua']
export const sameTeam = (a: Actor, b: Actor) => !!a.team && a.team === b.team
export const scoreOf = (a: Actor) => a.captures * 200 + a.kills * 100 + a.defenses * 50
export const scoreboard = (m: Match) =>
  m.actors
    .map((a) => ({
      id: a.id,
      name: a.name,
      team: a.team,
      kills: a.kills,
      deaths: a.deaths,
      captures: a.captures,
      defenses: a.defenses,
      points: scoreOf(a),
      left: a.left,
    }))
    .sort((a, b) => b.points - a.points || b.captures - a.captures || a.deaths - b.deaths || a.id - b.id)
export type Standing = ReturnType<typeof scoreboard>[number]
export function createDomination(limit = 150, duration = 300) {
  return {
    limit,
    duration,
    remaining: duration,
    scores: [0, 0, 0],
    winner: 0,
    points: bases.map((p, i) => ({
      ...p,
      letter: 'ABC'[i],
      owner: 0,
      claim: 0,
      progress: 0,
      contested: false,
    })),
    pulses: 0,
  }
}
export type Domination = ReturnType<typeof createDomination>
export function spawnSite(m: Match, a: Actor) {
  const { x, y } = m.deployment!.choose(m, a)
  return { x, y }
}
export function deploy(m: Match, a: Actor) {
  const { x, y, sector } = m.deployment!.choose(m, a)
  const rerouted = a.preference >= 0 && a.preference !== sector
  Object.assign(a, {
    x,
    y,
    spawnSector: sector,
    preference: -1,
    objective: -1,
    orderUntil: 0,
    hp: 100,
    armor: plate,
    med: 1,
    angle: a.team === 1 ? 0 : Math.PI,
    flight: 'ground',
    speed: 0,
    slot: 0,
    heal: 0,
    blind: 0,
    slide: 0,
    slideCd: 0,
    stamina: 100,
    shotAt: -10,
    hitAt: -10,
    think: 0,
    respawnAt: 0,
    target: undefined,
    seen: undefined,
    path: [],
    goal: undefined,
    stuck: 0,
    pace: 0,
    memory: 0,
    rest: 0,
    dir: a.team === 1 ? 0 : Math.PI,
    guns: [weapon(a.kit.primary), weapon(0)],
    inventory: [1, 1, 1, ...a.inventory.slice(3)],
    safeUntil: m.time + 2.25,
  })
  if (a.human) {
    const seat = m.seats[a.id]
    seat.selected = -1
    seat.releaseFire = a.deaths > 0
    seat.exhausted = false
    seat.shopping = false
    m.note(
      a.deaths
        ? (rerouted ? 'Desvío seguro · ' : 'Despliegue · ') + sectors[sector]
        : 'Captura y defiende A, B y C',
      a,
    )
  }
}
export function eliminated(m: Match, a: Actor, by?: Actor) {
  a.deaths++
  a.streak = 0
  a.respawnAt = m.time + respawnDelay
  if (!a.left) m.deployment!.heat.mark(a, m.time, 2.8)
  a.speed = 0
  if (a.human) m.seats[a.id].selected = -1
  if (by && by !== a) {
    by.streak++
    if (m.dom!.points.some((p) => p.owner === by.team && dist(p, a) < radius + 25)) by.defenses++
  }
}
export function advance(m: Match) {
  const d = m.dom!
  for (const p of d.points) {
    const inside = m.actors.filter((a) => a.hp && !a.disconnected && dist2(a, p) <= radius ** 2)
    for (const a of inside) a.safeUntil = 0
    const team = inside[0]?.team || 0
    p.contested = inside.some((a) => a.team !== team)
    if (p.contested) continue
    if (!team || team === p.owner) {
      p.progress = Math.max(0, p.progress - STEP * 0.35)
      if (!p.progress) p.claim = 0
      continue
    }
    if (p.claim !== team) {
      p.claim = team
      p.progress = 0
    }
    p.progress += (STEP * (1 + Math.min(2, inside.length - 1) * 0.35)) / (p.owner ? 2 : 3.5)
    if (p.progress >= 1 - 1e-7) {
      const neutral = !!p.owner
      p.owner = neutral ? 0 : team
      p.progress = 0
      p.claim = 0
      if (!neutral) {
        for (const a of inside) {
          a.captures++
          if (a.human) m.event('scan', a)
        }
        for (const a of m.actors) if (a.human) m.note(teams[team] + ' controla ' + p.letter, a)
      }
    }
  }
  // Primero se resuelve el control de este mismo paso. Una bandera perdida
  // mientras corre el reloj jamás puede generar una oleada enemiga.
  for (const a of m.actors) {
    if (a.hp || a.left) continue
    if (!sectorOpen(m, a.team, a.preference)) a.preference = -1
    if (!a.disconnected && m.time + 1e-7 >= a.respawnAt) {
      deploy(m, a)
      m.alive++
    }
  }
  d.remaining = Math.max(0, d.duration - m.time)
  if (m.time + 1e-7 >= (d.pulses + 1) * 2) {
    d.pulses++
    for (const p of d.points)
      if (p.owner && !p.contested && d.scores[p.owner] < d.limit) d.scores[p.owner]++
  }
  const [, blue, red] = d.scores
  const absent =
    m.online && m.humans === m.options.count
      ? [1, 2].find((team) => !m.actors.some((a) => a.team === team && !a.left))
      : undefined
  if (
    absent ||
    Math.max(blue, red) >= d.limit ||
    d.remaining < 1e-7 ||
    m.seats.every((_, i) => m.actors[i].left)
  ) {
    d.winner = absent ? 3 - absent : blue === red ? 0 : blue > red ? 1 : 2
    m.finished = true
    for (const [id, seat] of m.seats.entries()) {
      const a = m.actors[id]
      seat.rank = a.left ? 2 : !d.winner ? 3 : d.winner === a.team ? 1 : 2
    }
  }
}
// Las parejas abren rutas diferentes. Una orden corta evita que un cambio de
// propietario o de distancia haga oscilar a toda la escuadra entre dos banderas.
export function playObjective(m: Match, a: Actor) {
  const d = m.dom!,
    home = a.team === 1 ? 0 : 2,
    lane = Math.floor(a.id / 2)
  const allies = m.actors.filter((b) => b !== a && b.hp && sameTeam(a, b))
  const flank = lane % 4 === 3 || (lane % 4 === 2 && allies.length < 4)
  const preferred = [1, home, 1, 2 - home, home, 2 - home][lane % 6]
  let id = a.objective
  if (
    id < 0 ||
    m.time >= a.orderUntil ||
    (d.points[id].owner === a.team && !d.points[id].contested && lane % 6 !== 1 && a.goal)
  ) {
    let best = -Infinity
    for (const [i, p] of d.points.entries()) {
      const held = p.owner === a.team
      const threat = p.contested || (p.claim !== 0 && p.claim !== a.team)
      const defenders = allies.filter((b) => b.objective === i || dist2(b, p) < 150 ** 2).length
      const guard = held && i === home && lane % 6 === 1 && m.options.count >= 10
      const value =
        (held ? -1.3 : 1) +
        (guard ? 3.6 : 0) +
        (threat ? 2.4 : 0) +
        (preferred === i ? (m.time < 7 ? 5 : 1.9) : 0) -
        dist(a, p) / 840 -
        Math.max(0, defenders - 1) * 0.78 +
        (id === i ? 0.52 : 0)
      if (value > best) {
        best = value
        id = i
      }
    }
    if (a.objective !== id) {
      a.path = []
      a.goal = undefined
    }
    a.objective = id
    a.orderUntil = m.time + m.rng(1.6, 2.9)
  }
  const p = d.points[id],
    near = dist(a, p)
  if (near < radius * 0.76) {
    a.path = []
    a.pace = 0
    a.goal = undefined
    if (!a.target) a.angle = a.dir = angle(a, xy(bases[1].x + (a.team === 1 ? 640 : -640), bases[1].y))
    return
  }
  if (!a.goal || !a.path.length || a.stuck > 0.45) {
    const q = offset(p, m.rng(10, 54), m.rng(0, TAU))
    const first = !a.goal
    a.goal = q
    // Los flanqueadores se aproximan por el callejón norte o el sur de las vías.
    if (first && flank && near > 550) {
      const via =
        id === 1 ? at(a.x < dock.x + dock.w / 2 ? 903 : dock.w - 903, 1260) : xy(p.x, dock.y + 235)
      a.path = [...m.nav.route(via, q), ...m.nav.route(a, via)]
    } else a.path = m.nav.route(a, q)
    a.stuck = 0
  }
  a.pace = 152 + a.skill * 8
}
