import { isSmoke, obscures, screen, smokeLife } from './smoke'
import { plateCount } from './armor'
import { scatter } from './loot'
import { sameTeam, eliminated } from './domination'
import { protectedOnLanding } from './descent'
import { formation, swarm, updateSwarm } from './swarm'
import { angle, dist, mix, offset, type Point } from '../core/math'
import type { Actor, Car, Item } from './model'
import type { Match } from './match'
import { run, impactAt } from './airstrike'
import { gear, guns } from './rules'

export function reload(m: Match, a: Actor) {
  const w = a.current,
    g = guns[w.id]
  if (!w.reload && w.ammo < g.mag && w.stock > 0) {
    w.reload = g.reload
    m.event('reload', a)
  }
}
export function fire(m: Match, a: Actor, focused = false) {
  const w = a.current,
    g = guns[w.id]
  if (a.heal || a.car || w.cool > 0 || w.reload > 0 || a.hp <= 0) return
  if (!w.ammo) {
    reload(m, a)
    return
  }
  w.ammo--
  w.cool = g.interval
  a.safeUntil = 0
  a.shotAt = m.time
  m.deployment?.heat.mark(a, m.time, 0.35)
  const spread =
    g.spread * (focused ? 0.48 : 1) * (a.speed > 165 ? 1.7 : 1) +
    (!a.human ? [0.23, 0.137, 0.083, 0.041][a.skill] : 0)
  m.event('shot', a, w.id)
  for (let i = 0; i < g.pellets; i++) {
    const dir = a.angle + m.rng(-spread, spread)
    m.shots.push({
      x: a.x,
      y: a.y,
      vx: Math.cos(dir) * g.speed,
      vy: Math.sin(dir) * g.speed,
      life: g.range / g.speed,
      owner: a,
      dmg: g.dmg,
    })
  }
}
export function hurt(m: Match, a: Actor, amount: number, by?: Actor, shield = true) {
  if (by && by !== a && sameTeam(a, by)) return
  if (a.hp <= 0 || a.flight !== 'ground' || (by && by !== a && protectedOnLanding(m, a))) return
  const armor = shield ? Math.min(a.armor, amount * 0.62) : 0
  const before = plateCount(a.armor)
  a.armor -= armor
  if (armor > 0) m.event('plate', a, Number(plateCount(a.armor) < before))
  if (by && by !== a) {
    by.damage += Math.min(a.hp, amount - armor) + armor
    a.hitAt = m.time
    a.hitFrom = angle(a, by)
  }
  a.hp = Math.max(0, a.hp - amount + armor)
  if (by) {
    m.event('hit', a, by.id)
    a.heal = 0
  }
  if (a.hp > 0) return
  if (a.car) {
    a.car.driver = undefined
    a.car = undefined
  }
  m.alive--
  if (m.dom) eliminated(m, a, by)
  else if (a.human) {
    m.seats[a.id].rank = m.alive + 1
    m.seats[a.id].shopping = false
  }
  if (by && by !== a) {
    by.kills++
    if (!m.dom) by.cash += 500
    if (by.human) {
      m.note('Baja · ' + a.name + (m.dom ? '  +100' : '  +$500'), by)
      m.event('kill', by)
      for (const [i, n] of [3, 5, 8, 12].entries())
        if ((m.dom ? by.streak : by.kills) % n === 0) {
          by.inventory[3 + i] = Math.min(gear[3 + i].max, by.inventory[3 + i] + 1)
          m.note('Racha · ' + gear[i + 3].name, by)
        }
    }
  }
  m.feed.unshift({
    text: (by ? (by === a ? 'Explosión' : by.name) : a.left ? 'Abandono' : 'Zona') + '   ▸   ' + a.name,
    at: m.time,
  })
  if (m.feed.length > 3) m.feed.pop()
  if (m.dom) return
  const spoils: Omit<Item, 'x' | 'y'>[] = [{ kind: 'weapon', gun: a.current }, { kind: 'cash' }]
  if (by && by !== a && m.rng() < 0.45) spoils.push({ kind: 'armor' })
  scatter(m, a, spoils)
  for (const [id, seat] of m.seats.entries()) {
    if (seat.mission?.target !== a) continue
    if (by && by.id === id) {
      by.cash += seat.mission.pay
      m.note('Contrato completado +$' + seat.mission.pay, by)
    } else m.note('Contrato perdido', m.actors[id])
    seat.mission = undefined
  }
}
function hitCar(m: Match, v: Car, dmg: number, owner: Actor) {
  v.hp = Math.max(0, v.hp - dmg)
  if (v.hp > 0) return
  if (v.driver) {
    v.driver.car = undefined
    v.driver = undefined
  }
  blast(m, v, 94, 130, owner)
}
function blast(m: Match, p: Point, r: number, dmg: number, by: Actor, aerial = false) {
  m.event(aerial ? 'airHit' : 'blast', p, r)
  for (const a of m.actors) {
    const d = dist(a, p)
    if (d < r && a.hp > 0 && m.map.ray(p, a) > 1) hurt(m, a, dmg * (1 - (0.78 * d) / r), by)
  }
  for (const v of m.cars) if (v.hp > 0 && dist(v, p) < r && m.map.ray(p, v) > 1) hitCar(m, v, dmg, by)
}
function circleHit(a: Point, b: Point, p: Point, r: number) {
  const x = b.x - a.x,
    y = b.y - a.y,
    dx = p.x - a.x,
    dy = p.y - a.y
  const l = x * x + y * y,
    d = dx * x + dy * y,
    c = dx * dx + dy * dy - r * r
  if (c <= 0) return 0
  const disc = d * d - l * c
  return disc < 0 || d < 0 ? Infinity : (d - Math.sqrt(disc)) / l
}
export function bullets(m: Match, dt: number) {
  for (let i = m.shots.length - 1; i >= 0; i--) {
    const s = m.shots[i],
      b = { x: s.x + dt * s.vx, y: s.y + dt * s.vy }
    let t = m.map.ray(s, b),
      victim: Actor | undefined,
      vehicle: Car | undefined
    for (const a of m.actors) {
      if (
        a === s.owner ||
        sameTeam(a, s.owner) ||
        a.hp <= 0 ||
        protectedOnLanding(m, a) ||
        a.flight !== 'ground' ||
        a.car ||
        Math.abs(s.x - a.x) > 50
      )
        continue
      const f = circleHit(s, b, a, 14)
      if (f < t) {
        t = f
        victim = a
      }
    }
    for (const v of m.cars) {
      if (!v.hp || v.driver === s.owner || Math.abs(s.x - v.x) > 60) continue
      const f = circleHit(s, b, v, 25)
      if (f < t) {
        t = f
        vehicle = v
      }
    }
    s.x = mix(s.x, b.x, Math.min(t, 1))
    s.y = mix(s.y, b.y, Math.min(t, 1))
    s.life -= dt
    if (t <= 1) {
      if (vehicle) hitCar(m, vehicle, s.dmg, s.owner)
      else if (victim) hurt(m, victim, s.dmg, s.owner)
      else m.event('spark', s)
    }
    if (t <= 1 || s.life <= 0) m.shots.splice(i, 1)
  }
}
export function visible(m: Match, a: Point, b: Point) {
  for (const s of m.strikes) if (obscures(s, a, b)) return false
  return m.map.ray(a, b) > 1
}
export function target(m: Match, p: Point) {
  const a = m.player
  if (m.selected > 2) return p
  const end = offset(a, Math.min(dist(a, p), 310), angle(a, p))
  const t = m.map.ray(a, end, 2)
  return t > 1 ? end : offset(a, Math.max(0, t * dist(a, end) - 4), angle(a, p))
}
export function activate(m: Match, i: number) {
  const a = m.player
  if (!a.inventory[i]) return m.note('Sin existencias · ' + gear[i].name)
  if (i === 3) {
    if (m.uav) return m.note('UAV activo')
    m.uav = 25
    a.inventory[3]--
    m.event('scan', a)
    m.note('UAV activo · 25 s')
    return
  }
  m.selected = m.selected === i ? -1 : i
}
export function launch(m: Match, p: Point) {
  const a = m.player,
    i = m.selected
  if (i < 0 || !a.inventory[i]) return
  a.safeUntil = 0
  const q = target(m, p)
  a.inventory[i]--
  m.selected = -1
  m.releaseFire = true
  if (i === 5) m.event('flyby', q, m.rotation)
  if (i === 6 || i === 7) m.event('swarm', q)
  m.strikes.push({
    ...q,
    kind: i,
    flight: i === 6 ? formation(m, q) : undefined,
    age:
      i === 7
        ? -screen.warning
        : i === 6
          ? -swarm.warning
          : i < 3
            ? -0.83
            : i === 5
              ? -run.warning
              : -1.8,
    owner: a,
    start: { x: a.x, y: a.y },
    angle: m.rotation,
    count: 0,
    delay: 0,
  })
}
export function strikes(m: Match, dt: number) {
  for (let j = m.strikes.length - 1; j >= 0; j--) {
    const s = m.strikes[j]
    s.age += dt
    if (s.age < 0) continue
    if (s.kind === 0) blast(m, s, 102, 138, s.owner)
    if (s.kind === 1) {
      m.event('flash', s)
      for (const a of m.actors)
        if (
          (!sameTeam(a, s.owner) || a === s.owner) &&
          !protectedOnLanding(m, a) &&
          dist(a, s) < 155 &&
          m.map.ray(a, s) > 1
        )
          a.blind = 2.8
    }
    if (isSmoke(s.kind)) {
      if (!s.count) {
        m.event('smoke', s)
        s.count++
      }
      if (s.age < smokeLife(s.kind)) continue
    } else if (s.kind === 6) {
      if (!updateSwarm(m, s, (a, n) => hurt(m, a, n, s.owner))) continue
    } else if (s.kind > 3) {
      if (s.age < s.delay) continue
      if (s.kind === 4)
        blast(m, offset(s, s.count ? m.rng(40, 128) : 0, m.rng(0, 6.28)), 94, 109, s.owner)
      if (s.kind === 5) blast(m, impactAt(s, s.angle, s.count), run.radius, run.damage, s.owner, true)
      s.delay += s.kind === 4 ? 0.36 : run.interval
      if (++s.count < (s.kind === 5 ? run.count : 7)) continue
    }
    m.strikes.splice(j, 1)
  }
}
