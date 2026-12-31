import { dist, dist2, xy, angle, offset } from '../core/math'
import { at, bases, dock, radius } from './dock'
import type { Match } from './match'
import type { Actor } from './model'
import { weapon, STEP, gear } from './rules'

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
const candidates = [1, 2].map((team) =>
  [70, 134, 188].flatMap((x) =>
    [120, 184, 248, 306, 390, 474, 542, 610, 676, 762, 846, 904, 968, 1032].map((y) =>
      at(team === 1 ? x : dock.w - x, y),
    ),
  ),
)
export function spawnSite(m: Match, a: Actor) {
  const enemies = m.actors.filter((b) => b !== a && b.hp && !sameTeam(a, b))
  const allies = m.actors.filter((b) => b !== a && b.hp && sameTeam(a, b))
  let best = -Infinity,
    choice = candidates[a.team - 1][0]
  for (const p of candidates[a.team - 1]) {
    if (m.map.block(p, 18)) continue
    let value = m.rng(0, 52) - Math.abs(p.y - bases[1].y) * 0.04
    for (const b of allies) {
      const d = dist(p, b)
      if (d < 42) value -= 100000
      else if (d < 100) value -= 120 - d
    }
    for (const enemy of enemies) {
      const d = dist(p, enemy)
      if (d < 280) value -= 8000 + (280 - d) * 10
      if (d < 960 && m.map.ray(enemy, p) > 1) value -= 2400 + (960 - d)
      if (d < 440) value -= 440 - d
    }
    for (const s of m.strikes)
      if (!sameTeam(a, s.owner) && s.kind !== 2 && dist(p, s) < gear[s.kind].r + 95) value -= 5000
    if (value > best) {
      best = value
      choice = p
    }
  }
  return choice
}
export function deploy(m: Match, a: Actor) {
  const p = spawnSite(m, a)
  Object.assign(a, p, {
    hp: 100,
    armor: 25,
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
    guns: [weapon(1), weapon(0)],
    inventory: [1, 1, 1, ...a.inventory.slice(3)],
    safeUntil: m.time + 2.25,
  })
  if (a.human) {
    const seat = m.seats[a.id]
    seat.selected = -1
    seat.releaseFire = a.deaths > 0
    seat.exhausted = false
    seat.shopping = false
    m.note(a.deaths ? 'De vuelta · ' + teams[a.team] : 'Captura y defiende A, B y C', a)
  }
}
export function eliminated(m: Match, a: Actor, by?: Actor) {
  a.deaths++
  a.streak = 0
  a.respawnAt = m.time + 3
  a.speed = 0
  if (a.human) m.seats[a.id].selected = -1
  if (by && by !== a) {
    by.streak++
    if (m.dom!.points.some((p) => p.owner === by.team && dist(p, a) < radius + 25)) by.defenses++
  }
}
export function advance(m: Match) {
  const d = m.dom!
  for (const a of m.actors) {
    if (!a.hp && !a.left && !a.disconnected && m.time + 1e-7 >= a.respawnAt) {
      deploy(m, a)
      m.alive++
    }
  }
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
// Cada escuadra asigna defensores y atacantes. Un punto disputado requiere refuerzo.
// Los bots recorren las mismas rutas transitables que los jugadores.
export function playObjective(m: Match, a: Actor) {
  const { points } = m.dom!
  const lane = Math.floor(a.id / 2)
  const home = a.team === 1 ? 0 : 2
  let best = -Infinity,
    destination = points[home]
  for (const [i, p] of points.entries()) {
    const preferred = [1, home, 1, 2 - home, home, 2 - home][lane % 6]
    const reward =
      (p.owner === a.team ? -2 : 1) +
      (p.contested || (p.claim && p.claim !== a.team) ? 1.4 : 0) +
      (preferred === i ? 2.8 : 0) -
      dist(a, p) / 650
    if (reward > best) {
      best = reward
      destination = p
    }
  }
  const p = destination,
    near = dist(a, p)
  if (near < radius * 0.77) {
    a.path = []
    a.pace = 0
    a.goal = undefined
    if (!a.target) a.angle = a.dir = angle(a, xy(bases[1].x + (a.team === 1 ? 640 : -640), bases[1].y))
    return
  }
  if (!a.goal || dist(a.goal, p) > radius || !a.path.length || a.stuck > 0.4) {
    const q = offset(p, m.rng(12, 48), m.rng(0, 6.28))
    a.goal = q
    a.path = m.nav.route(a, q)
    a.stuck = 0
  }
  a.pace = 152 + a.skill * 8
}
