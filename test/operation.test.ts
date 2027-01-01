import { test } from 'node:test'
import assert from 'node:assert/strict'
import { center, dist, mix, xy } from '../src/core/math'
import { Island, roads, water, onRoad } from '../src/game/island'
import { Match } from '../src/game/match'
import { defaults, STEP } from '../src/game/rules'
import { idle } from '../src/game/model'
import { hurt, launch, strikes } from '../src/game/combat'
import { swarm } from '../src/game/swarm'
import { canBuy, interact } from '../src/game/inventory'

test('Vías, arcenes y puentes libres para un vehículo en toda la isla', () => {
  const map = new Island()
  for (const box of [...map.houses, ...map.items]) assert.ok(!onRoad(box), JSON.stringify(box))
  for (const road of roads)
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i],
        n = Math.ceil(dist(a, b) / 4)
      for (let j = 0; j <= n; j++) {
        const p = xy(mix(a.x, b.x, j / n), mix(a.y, b.y, j / n))
        assert.ok(!water(p) && !map.block(p, 24), JSON.stringify(p))
      }
    }
})
test('La tienda permite avanzar el reloj, recibir daño y terminar la partida', () => {
  const m = new Match({ ...defaults, count: 2, flight: false }, 43)
  const shop = m.loot.find((o) => o.kind === 'shop')!
  const a = m.player
  Object.assign(a, xy(shop.x, shop.y))
  interact(m)
  assert.ok(m.shopping)
  const remaining = m.zone.left
  for (let i = 0; i < 20; i++) m.step({ ...idle(), fire: true, x: 1 })
  assert.ok(m.time > 0.31 && m.zone.left < remaining)
  assert.equal(a.current.ammo, 15)
  assert.equal(a.x, shop.x)
  hurt(m, a, 200, m.actors[1])
  m.step(idle())
  assert.ok(m.finished && !m.shopping && !canBuy(m, 0))
})
function setup() {
  const m = new Match({ ...defaults, flight: false, count: 4 }, 612)
  const [p, a, b, c] = m.actors
  Object.assign(p, xy(4024, 3830))
  Object.assign(a, xy(4024, 3920))
  Object.assign(b, xy(4024, 4080))
  Object.assign(c, center(m.map.houses.find((h) => h.x === 3752 && h.y === 3900)!))
  a.armor = b.armor = 0 // Aísla el reparto de daño sin equipo defensivo.
  m.selected = 6
  p.inventory[6] = 1
  launch(m, xy(4024, 3950))
  return { m, p, a, b, c }
}
function advance(m: Match, seconds: number) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    m.time += STEP
    strikes(m, STEP)
  }
}
test('Drones escalonados, objetivos repartidos, interiores y lanzador protegidos', () => {
  const { m, p, a, b, c } = setup()
  advance(m, 1.7)
  assert.equal(a.hp + b.hp, 200)
  advance(m, 0.2)
  assert.equal(a.hp + b.hp, 200 - swarm.damage)
  advance(m, 0.5)
  assert.equal(a.hp, b.hp)
  advance(m, 7)
  assert.equal(a.hp + b.hp, 0)
  assert.equal(p.kills, 2)
  assert.equal(c.hp, 100)
  assert.equal(p.hp, 100)
  assert.equal(m.strikes.length, 0)
})
test('El humo y la retirada antes del impacto permiten eludir al enjambre', () => {
  const { m, a, b, c } = setup()
  advance(m, 1.45)
  const tracked = m.strikes[0].flight!.dives[0].mark
  const other = tracked === a ? b : a
  Object.assign(tracked, xy(4024, 4490))
  m.player.inventory[2] = 1
  m.selected = 2
  launch(m, other)
  advance(m, 8)
  assert.equal(a.hp + b.hp + c.hp, 300)
})
test('El entrenamiento permite ver doce ataques sin alterar las estadísticas', () => {
  const m = new Match({ ...defaults, flight: false, count: 1 }, 80)
  m.selected = 6
  launch(m, xy(4024, 4050))
  advance(m, 9)
  assert.equal(m.events.filter((e) => e.kind === 'droneHit').length, 12)
  assert.equal(m.player.kills, 0)
  assert.equal(m.strikes.length, 0)
})
