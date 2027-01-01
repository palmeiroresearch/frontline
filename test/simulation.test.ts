import { test } from 'node:test'
import assert from 'node:assert/strict'
import { center, dist, trace, xy } from '../src/core/math'
import { Match } from '../src/game/match'
import { idle } from '../src/game/model'
import { groundAt, Island, Navigator, water } from '../src/game/island'
import { defaults, gear, planLobby, STEP, weapon } from '../src/game/rules'
import { buy, canBuy, interact, open } from '../src/game/inventory'
import { bullets, fire, hurt, visible } from '../src/game/combat'
import { Zone } from '../src/game/zone'
import { impactAt, run as strikeRun } from '../src/game/airstrike'

const solo = () => new Match({ ...defaults, count: 1, flight: false }, 4096)
const run = (m: Match, n: number) => {
  const i = idle()
  for (let k = 0; k < n; k++) m.step(i)
}
test('Sala de 40 con umbral de tres, en solitario y sin bots', () => {
  const rules = { capacity: 40, minHumans: 3, fillBots: true }
  assert.deepEqual(planLobby(rules, 2), { ready: false, bots: 0, waiting: 1 })
  assert.deepEqual(planLobby(rules, 3), { ready: true, bots: 37, waiting: 0 })
  assert.equal(planLobby({ ...rules, minHumans: 1 }, 1).bots, 39)
  assert.equal(planLobby({ ...rules, minHumans: 40 }, 39).ready, false)
  assert.equal(planLobby({ ...rules, minHumans: 40 }, 40).ready, true)
  assert.equal(planLobby({ ...rules, fillBots: false }, 3).bots, 0)
  assert.throws(() => planLobby(rules, 41))
  assert.throws(() => planLobby({ ...rules, minHumans: 0 }, 1))
})
test('El mapa y las puertas coinciden con navegación y balística', () => {
  const map = new Island(),
    nav = new Navigator(map)
  assert.ok(map.houses.length >= 32)
  for (const b of map.houses) assert.ok(!water(center(b)))
  const d = map.doors[0],
    p = center(d),
    a = xy(p.x, p.y - 25),
    b = xy(p.x, p.y + 25)
  assert.ok(map.block(p))
  assert.ok(map.ray(a, b) < 1)
  assert.ok(nav.route(a, b).length)
  d.open = true
  assert.equal(map.ray(a, b), Infinity)
  assert.ok(!map.block(p))
  const win = map.items.find((o) => o.type === 'glass')!,
    q = center(win)
  assert.ok(map.block(q))
  assert.ok(map.ray(xy(q.x, q.y - 18), xy(q.x, q.y + 18)) > 1)
  assert.equal(trace(xy(0, 0), xy(1000, 0), { x: 20, y: -2, w: 2, h: 4 }), 0.02)
})
test('Salto manual, apertura y control inmediato al tocar tierra', () => {
  const m = new Match({ ...defaults, count: 1 }, 48),
    a = m.player
  for (const phase of ['fall', 'chute']) {
    m.step({ ...idle(), actions: ['Space'] })
    assert.equal(a.flight, phase)
  }
  while (a.altitude > 0 && m.time < 20) m.step(idle())
  assert.equal(a.flight, 'ground')
  assert.ok(!water(a))
  assert.ok(!m.map.block(a))
  m.step({ ...idle(), fire: true })
  assert.equal(a.current.ammo, 14)
  assert.ok(m.time > 12 && m.time < 20)
})
test('Salto y apertura automáticos en una partida de 60', () => {
  const m = new Match({ ...defaults, count: 60 }, 4756)
  run(m, 60 * 20)
  assert.equal(m.player.flight, 'ground')
  assert.equal(m.actors.length, 60)
  assert.ok(m.actors.every((a) => Number.isFinite(a.x) && !a.name.includes('undefined')))
  assert.equal(m.alive, m.actors.filter((a) => a.hp).length)
})
test('Las cajas ofrecen armas, la tienda limita crédito y existencias', () => {
  const m = solo(),
    a = m.player
  open(
    m,
    a,
    m.loot.find((i) => i.kind === 'crate')!,
  )
  assert.ok(a.guns[0] && a.current.id !== 0)
  const shop = m.loot.find((i) => i.kind === 'shop')!
  a.x = shop.x
  a.y = shop.y
  interact(m)
  assert.ok(m.shopping)
  a.cash = 1499
  buy(m, 10)
  assert.equal(a.cash, 1499)
  a.inventory[3] = 0
  a.cash = 4000
  buy(m, 3)
  buy(m, 3)
  buy(m, 3)
  assert.equal(a.inventory[3], gear[3].max)
  assert.equal(a.cash, 1000)
  assert.ok(!canBuy(m, 3))
  const t = m.time
  run(m, 120)
  assert.ok(m.time > t + 1.9)
})
test('Curar, recargar y cambiar de arma conservan los recursos', () => {
  const m = solo(),
    a = m.player
  a.hp = 35
  a.current.ammo = 3
  m.step({ ...idle(), actions: ['KeyH', 'KeyR'] })
  run(m, 101)
  assert.equal(a.hp, 90)
  assert.equal(a.med, 0)
  assert.equal(a.current.ammo, 15)
  assert.equal(a.current.stock, 48)
  a.guns[0] = weapon(2)
  m.step({ ...idle(), actions: ['Digit1'] })
  assert.equal(a.current.id, 2)
  m.step({ ...idle(), actions: ['KeyQ'] })
  assert.equal(a.current.id, 0)
})
test('La bala cruza una ventana, el blindaje absorbe daño y se resuelve la victoria', () => {
  const m = new Match({ ...defaults, count: 2, flight: false }, 55)
  const [a, b] = m.actors
  const d = center(m.map.items.find((o) => o.type === 'glass')!)
  a.x = b.x = d.x
  a.y = d.y - 39
  b.y = d.y + 39
  a.angle = Math.PI / 2
  b.armor = 40
  fire(m, a)
  for (let i = 0; i < 7; i++) bullets(m, STEP)
  assert.ok(b.armor < 40 && b.hp > 76 && b.hp < 100)
  hurt(m, b, 200, a)
  hurt(m, b, 200, a)
  m.step(idle())
  assert.equal(m.rank, 1)
  assert.equal(m.alive, 1)
  assert.equal(a.kills, 1)
  assert.ok(m.finished)
})
test('La eliminación termina la partida y congela el resultado', () => {
  const m = new Match({ ...defaults, count: 20, flight: false }, 888)
  hurt(m, m.player, 200, m.actors[2])
  m.step(idle())
  assert.equal(m.rank, 20)
  const t = m.time
  run(m, 200)
  assert.equal(m.time, t)
})
test('El humo bloquea la detección temporalmente y consume una sola carga', () => {
  const m = solo(),
    p = m.player
  const o = { ...idle(), target: xy(p.x, p.y + 85), fire: true }
  m.step({ ...o, actions: ['KeyX'] })
  run(m, 120)
  assert.equal(p.inventory[2], gear[2].max - 1)
  assert.ok(!visible(m, p, o.target))
  run(m, 810)
  assert.equal(m.strikes.length, 0)
  assert.ok(visible(m, p, o.target))
})
test('Los vehículos permiten entrar, moverse y salir sin penetrar muros', () => {
  const m = solo(),
    a = m.player,
    v = m.cars[0]
  a.x = v.x
  a.y = v.y
  m.toggleCar(a)
  assert.equal(a.car, v)
  m.step({ ...idle(), x: 1 })
  assert.equal(a.x, v.x)
  m.toggleCar(a)
  assert.ok(!a.car && !v.driver && !m.map.block(a))
})
test('El cierre es monótono y cada zona queda dentro de la anterior', () => {
  const z = new Zone(500, 1)
  for (let i = 0; i < 345 / STEP; i++) {
    const r = z.r
    z.step(STEP)
    assert.ok(z.r <= r)
    assert.ok(dist(z.from, z.next) + z.next.r <= z.from.r + 0.001)
  }
  assert.equal(z.r, 0)
})
test('Mismo mapa, semilla y entradas producen los mismos resultados sin DOM', () => {
  const snapshot = () => {
    const m = new Match({ ...defaults, count: 40 }, 123456)
    run(m, 1750)
    return m.actors.map((a) => [a.x, a.y, a.hp, a.current.ammo, a.kills, a.armor])
  }
  assert.deepEqual(snapshot(), snapshot())
})
test('Las pisadas distinguen cuatro superficies y siguen la distancia recorrida', () => {
  const m = solo(),
    p = m.player
  assert.equal(groundAt(m.map, xy(10, 10)), 'water')
  assert.equal(groundAt(m.map, xy(2140, 2070)), 'grass')
  assert.equal(groundAt(m.map, xy(4024, 4192)), 'road')
  assert.equal(groundAt(m.map, center(m.map.houses.find((h) => h.style === 0)!)), 'wood')

  const walk = (speed: number) => {
    Object.assign(p, xy(4024, 4020), { stride: 0.5 })
    m.events.length = 0
    for (let i = 0; i < 240; i++) {
      m.move(p, Math.floor(i / 60) % 2 ? -Math.PI / 2 : Math.PI / 2, speed, STEP)
    }
    return m.events.filter((e) => e.kind === 'step').length
  }
  assert.equal(walk(148), 9)
  assert.equal(walk(0), 0)
  assert.equal(walk(217), 12)
  p.slide = 1
  assert.equal(walk(360), 0)
})
test('La pasada rotada consume una carga y respeta los siete puntos y tiempos de impacto', () => {
  const m = solo(),
    p = m.player,
    heading = Math.PI / 12
  const target = xy(p.x + 450, p.y)
  const charges = p.inventory[5]
  m.step({ ...idle(), actions: ['Digit6', 'KeyT'], target, fire: true })
  assert.equal(p.inventory[5], charges - 1)
  assert.deepEqual(
    m.events.filter((e) => e.kind === 'flyby').map((e) => e.value),
    [heading],
  )
  let hits = 0
  for (let i = 0; i < 200; i++) {
    m.step(idle())
    for (const e of m.events.filter((e) => e.kind === 'airHit')) {
      assert.ok(dist(e, impactAt(target, heading, hits)) < 1e-6)
      assert.ok(Math.abs(m.time - strikeRun.warning - hits * strikeRun.interval) < STEP * 1.01)
      assert.equal(e.value, strikeRun.radius)
      hits++
    }
  }
  assert.equal(hits, 7)
  assert.equal(m.strikes.length, 0)
})
