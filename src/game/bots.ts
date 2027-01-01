import { sameTeam, playObjective } from './domination'
import { protectedOnLanding } from './descent'
import { angle, dist, dist2, offset } from '../core/math'
import { fire, reload, visible } from './combat'
import { open } from './inventory'
import type { Match } from './match'
import { maxArmor } from './armor'
import type { Actor, Item } from './model'
import { guns } from './rules'

// En Bruma prima armarse. Al salir de una sala se recogen los suministros cercanos.
function supply(m: Match, a: Actor) {
  let best: Item | undefined,
    distance = Infinity
  for (const o of m.loot) {
    if (o.used) continue
    const crate = o.kind === 'crate' && !a.guns[0]
    if (!crate && !(o.kind === 'armor' && a.armor < maxArmor) && !(o.kind === 'med' && a.med < 2))
      continue
    const d = dist2(a, o)
    if (d < distance && d < (crate ? 690 : 155) ** 2 && !m.zone.outside(o)) {
      distance = d
      best = o
    }
  }
  return best
}
function decide(m: Match, a: Actor) {
  const skill = a.skill,
    z = m.zone
  a.think = m.rng(0.21, 0.34) * (1.35 - 0.17 * skill)
  const old = a.target
  let range = [235, 312, 393, 465][skill]
  a.target = undefined
  for (const b of m.actors) {
    if (
      b === a ||
      sameTeam(a, b) ||
      !b.hp ||
      b.flight !== 'ground' ||
      protectedOnLanding(m, b) ||
      (!m.dom && !m.options.flight && m.time < 2.4 && b.shotAt < 0) ||
      dist2(b, a) > range * range ||
      !visible(m, a, b)
    )
      continue
    range = dist(a, b)
    a.target = b
  }
  if (a.target && a.target !== old) a.reaction = m.rng(0.48, 0.82) * (1.4 - 0.27 * skill)
  if (a.target) {
    a.seen = { x: a.target.x, y: a.target.y }
    a.memory = 2.6
  }
  const danger = m.strikes.find((s) => s.kind !== 2 && s.kind !== 7 && dist2(s, a) < 160 ** 2)
  const retreat = !m.dom && (dist(z, a) > z.r - 70 || (z.closing && dist(a, z.next) > z.next.r + 55))
  if (a.car && (a.target || !retreat || a.stuck > 0.35)) m.toggleCar(a)
  if (!a.car && retreat && !a.target && dist(a, z) > 500 && a.stuck < 0.2 && m.vehicle(a)) m.toggleCar(a)
  if (a.hp < 50 && a.med && !a.target && !a.heal && !a.car && (m.dom || !z.outside(a))) a.heal = 1.6
  let box = !m.dom && !retreat && !a.car && !a.target ? supply(m, a) : undefined
  if (box?.kind === 'crate' && dist(a, box) < 43 && m.map.ray(a, box, 1) > 1) {
    open(m, a, box)
    box = supply(m, a)
  }
  a.pace = 75 + skill * 9
  if (danger) {
    a.path = []
    a.dir = angle(danger, a)
    a.pace = 185
    return
  }
  if (m.dom && (!a.target || range > 225 || m.dom.points.some((p) => dist(a, p) < 153))) {
    playObjective(m, a)
    return
  }
  if (a.target && !retreat) {
    if (m.rng() < 0.16 || a.stuck > 0.15) a.strafe *= -1
    a.dir = angle(a, a.target) + a.strafe * (range < 90 ? 2.2 : range < 218 ? 1.46 : 0.37)
    a.pace *= 0.74
    a.path = []
    a.goal = undefined
    return
  }
  if (!retreat && !box && a.goal && dist(a, a.goal) < 38 && z.r > 500) {
    a.rest = m.rng(1.8, 6.5)
    a.goal = undefined
    a.path = []
  }
  if (!retreat && !box && a.rest > 0) {
    a.pace = 0
    return
  }
  if (
    !a.goal ||
    (box && dist2(box, a.goal) > 16 ** 2) ||
    dist(a, a.goal) < 38 ||
    a.stuck > 0.4 ||
    dist(a.goal, z) > z.r ||
    !a.path.length ||
    (retreat && dist(a.goal, z.next) > z.next.r + 45)
  ) {
    let dest
    if (retreat) dest = offset(z.next, m.rng(0, z.next.r * 0.65), m.rng(0, 6.28))
    else if (box && !box.used) dest = box
    else if (a.memory > 0 && a.seen) dest = a.seen
    else if (m.leader?.human && a.id % 5 === 0) dest = offset(m.leader, 100, m.rng(0, 6.28))
    else if (z.r > 650 && m.rng() < 0.87) {
      const search = offset(a, m.rng(110, 360), m.rng(0, 6.28))
      dest = dist(search, z) < z.r - 50 ? search : offset(a, 230, angle(a, z))
    } else dest = offset(z.next, m.rng(0, z.next.r * 0.91), m.rng(0, 6.28))
    a.goal = m.map.free(dest, 12, false)
    a.path = m.nav.route(a, a.goal)
    a.stuck = 0
  }
  if (retreat) a.pace = 178
  if (a.car) a.pace = 297
}
export function ai(m: Match, a: Actor, dt: number) {
  a.think -= dt
  a.memory -= dt
  a.reaction -= dt
  a.rest -= dt
  if (a.blind > 0.1) {
    a.speed = 0
    return
  }
  if (a.think <= 0) decide(m, a)
  const point = a.path.at(-1)
  if (point) {
    if (dist(a, point) < 7) a.path.pop()
    a.dir = angle(a, point)
  }
  const d = m.map.nearDoor(a)
  if (d && !d.open) {
    d.open = true
    m.map.doorVersion++
  }
  const was = m.move(a, a.dir, a.heal ? 42 : a.pace, dt)
  a.stuck = a.pace && was < 0.18 ? a.stuck + dt : 0
  a.angle = a.dir
  if (a.target?.hp && visible(m, a, a.target)) {
    const g = guns[a.current.id]
    a.angle = angle(a, a.target)
    if (
      a.reaction <= 0 &&
      !protectedOnLanding(m, a) &&
      !protectedOnLanding(m, a.target) &&
      dist(a, a.target) < g.range &&
      !a.car &&
      a.current.cool <= 0 &&
      !a.current.reload
    ) {
      fire(m, a)
      a.current.cool += (m.dom ? m.rng(0.035, 0.14) : m.rng(0.18, 0.42)) * (1.8 - 0.45 * a.skill)
    }
  } else if (a.current.ammo < guns[a.current.id].mag * 0.35) reload(m, a)
  if (a.current.ammo + a.current.stock === 0) {
    if (a.guns[1 - a.slot]?.ammo) a.slot = 1 - a.slot
  }
}
