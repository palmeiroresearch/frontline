import { angle, clamp, dist2, mix, offset, TAU, xy, type Point } from '../core/math'
import { land, water } from './island'
import type { Match } from './match'
import type { Actor, Input } from './model'

export const drop = { height: 900, opening: 245, approach: 55, protection: 3, planeTime: 9 }

export const protectedOnLanding = (m: Match, a: Actor) => m.time < a.safeUntil

// El salto de cada bot corresponde al tramo de la ruta más cercano a su destino.
export function botJump(m: Match, end: Point) {
  const { from, to } = m.flight
  const f = ((end.x - from.x) * (to.x - from.x) + (end.y - from.y) * (to.y - from.y)) / dist2(from, to)
  return clamp(f * drop.planeTime + m.rng(-0.7, 0.7), 0.25, drop.planeTime - 0.22)
}

// La maniobra final empieza aún en el aire. Evita que al tocar suelo se traslade
// al jugador desde el centro de un tejado, un río o un grupo de rivales.
export function landingSite(m: Match, a: Actor, aim: Point) {
  const rivals = m.actors.filter(
    (b) => b !== a && b.hp > 0 && b.altitude <= drop.opening && dist2(b, aim) < 600 ** 2,
  )
  let best: Point | undefined,
    cost = Infinity
  for (let r = 0; r <= 460; r += 20) {
    const n = r ? Math.max(12, Math.ceil(r * 0.19)) : 1
    for (let j = 0; j < n; j++) {
      const q = offset(aim, r, (j * TAU) / n + a.angle)
      if (
        water(q) ||
        m.map.block(q, 17) ||
        m.map.room(q) ||
        m.cars.some((v) => v.hp && dist2(q, v) < 46 ** 2)
      )
        continue
      let score = r
      for (const b of rivals) {
        const other = b.flight === 'chute' && b.finalApproach ? b.landing : b
        const d = dist2(other, q)
        if (d < 95 ** 2) score += 450
        else if (d < 235 ** 2 && m.map.ray(q, other) > 1) score += 245 - Math.sqrt(d)
      }
      if (score < cost) {
        cost = score
        best = q
      }
    }
    if (cost <= r + 20 && best) return best
  }
  return best ?? m.map.free(aim, 17)
}

function steer(a: Actor, i: Input, dt: number) {
  const fast = a.flight === 'fall'
  const speed = (fast ? 308 : 191) / Math.max(1, Math.hypot(i.x, i.y))
  const blend = 1 - Math.exp(-dt * (fast ? 3.9 : 5.3))
  a.airX = mix(a.airX, i.x * speed, blend)
  a.airY = mix(a.airY, i.y * speed, blend)
  const dir = Math.atan2(a.airY, a.airX) - a.angle
  if (Math.hypot(a.airX, a.airY) > 7)
    a.angle += Math.atan2(Math.sin(dir), Math.cos(dir)) * Math.min(1, dt * 8)
  // Se puede sobrevolar el río, pero no salir volando mar adentro.
  const q = xy(a.x + dt * a.airX, a.y + dt * a.airY)
  if (land(q)) {
    a.x = q.x
    a.y = q.y
  } else {
    if (land(xy(q.x, a.y))) a.x = q.x
    if (land(xy(a.x, q.y))) a.y = q.y
  }
}

export function descend(m: Match, a: Actor, i: Input, dt: number) {
  const jump = i.actions.includes('Space')
  if (a.flight === 'plane') {
    const { from, to } = m.flight,
      f = clamp(m.time / drop.planeTime, 0, 1)
    a.x = mix(from.x, to.x, f)
    a.y = mix(from.y, to.y, f)
    a.angle = angle(from, to)
    if (!a.human ? m.time >= a.jumpTime : jump || f >= 1) {
      a.flight = 'fall'
      a.jumpedAt = m.time
      a.jumpHeading = a.angle
      a.airX = 170 * Math.cos(a.angle)
      a.airY = 170 * Math.sin(a.angle)
      a.sink = 38
    }
    return
  }
  if (a.flight === 'fall' && (a.altitude <= drop.opening || (a.human && jump))) {
    a.flight = 'chute'
    a.openedAt = m.time
    const turn = a.angle + Math.PI / 2
    a.openingTurn = Math.atan2(Math.sin(turn), Math.cos(turn))
  }
  const fast = a.flight === 'fall'
  const terminal = fast
    ? 190
    : clamp(26 + a.altitude * 0.275, 26, 48) + clamp((a.altitude - drop.opening) * 0.15, 0, 38)
  a.sink = mix(a.sink, terminal, 1 - Math.exp(-dt * (fast ? 1.6 : 4.1)))
  const dz = Math.min(a.altitude, dt * a.sink)
  if (a.altitude <= drop.approach && !a.finalApproach) {
    const aim = !a.human ? a.landing : xy(a.x + a.airX * 0.6, a.y + a.airY * 0.6)
    a.landing = landingSite(m, a, aim)
    a.finalApproach = true
  }
  if (a.finalApproach) {
    const f = dz / a.altitude
    a.x = mix(a.x, a.landing.x, f)
    a.y = mix(a.y, a.landing.y, f)
  } else if (!a.human) {
    const t = fast ? 4.8 + (a.altitude - drop.opening) / 175 : a.altitude / 48
    const f = Math.min(1, dt / t)
    a.angle = angle(a, a.landing)
    a.x = mix(a.x, a.landing.x, f)
    a.y = mix(a.y, a.landing.y, f)
  } else steer(a, i, dt)
  a.altitude -= dz
  if (!a.altitude) {
    a.flight = 'ground'
    a.finalApproach = false
    a.landedAt = m.time
    a.safeUntil = m.time + drop.protection
    if (a.human) {
      m.seats[a.id].releaseFire = i.fire
      m.note('En tierra · busca suministros', a)
    }
  }
}
