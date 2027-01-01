import { test } from 'node:test'
import assert from 'node:assert/strict'
import { items, snapshot } from '../server/snapshot'
import { center, dist, inside, xy, random, trace } from '../src/core/math'
import { maxArmor, plate, plateCount, plateFill } from '../src/game/armor'
import { hurt, visible } from '../src/game/combat'
import { buy, canBuy, collect, open } from '../src/game/inventory'
import { bridges, districts, size, water, asphalt } from '../src/game/island'
import { hospital, terminal, stadium, lockerRooms, runway, pitch } from '../src/game/landmarks'
import { tossTime } from '../src/game/loot'
import { Match } from '../src/game/match'
import { defaults } from '../src/game/rules'

const solo = () => new Match({ ...defaults, flight: false, count: 1 }, 178)
test('La placa se recoge y compra por unidad, recibe daño y no se gasta al tener tres', () => {
  const m = solo(),
    a = m.player
  assert.equal(a.armor, plate)
  assert.equal(plateFill(a.armor, 0), 1)
  assert.equal(plateFill(a.armor, 1), 0)
  m.loot.push({ x: a.x, y: a.y, kind: 'armor' })
  collect(m, a)
  assert.equal(plateCount(a.armor), 2)
  const cash = a.cash
  m.shopping = true
  buy(m, 7)
  assert.equal(a.armor, maxArmor)
  assert.equal(cash - a.cash, 250)
  assert.ok(!canBuy(m, 7))
  m.loot.push({ x: a.x, y: a.y, kind: 'armor' })
  collect(m, a)
  assert.ok(!m.loot.at(-1)!.used)
  hurt(m, a, 20)
  assert.equal(a.armor, 87.6)
  assert.ok(plateFill(a.armor, 2) < 1)
  hurt(m, a, 40)
  assert.equal(plateCount(a.armor), 2)
  assert.ok(m.events.some((e) => e.kind === 'plate' && e.value === 1))
  collect(m, a)
  assert.ok(m.loot.at(-1)!.used)
  assert.equal(plateCount(a.armor), 3)
})

test('El botín de élite sale una sola vez, queda físicamente en el suelo y llega al servidor', () => {
  const m = new Match({ ...defaults, count: 2, flight: false }, 203, 2, true)
  const a = m.player,
    box = m.loot.find((o) => o.kind === 'crate' && o.rare && !m.map.room(o))!
  Object.assign(a, xy(box.x, box.y))
  const known = new Set<number>(),
    key = m.loot.indexOf(box)
  assert.ok(items(m, 0, known).added.some((o) => o.key === key))
  assert.equal(items(m, 0, known).added.length, 0)
  const start = m.loot.length
  open(m, a, box)
  const n = m.loot.length
  open(m, m.actors[1], box)
  assert.equal(m.loot.length, n)
  assert.ok(a.guns[0] && !m.actors[1].guns[0])
  const change = items(m, 0, known)
  assert.ok(change.removed.includes(key))
  assert.ok(change.added.some((o) => o.kind === 'cash' && o.amount === 1250 && o.drop))
  const supplies = m.loot.slice(start)
  for (const kind of ['med', 'cash', 'armor']) assert.ok(supplies.some((o) => o.kind === kind))
  for (const q of supplies) {
    Object.assign(a, xy(q.x, q.y))
    collect(m, a)
    assert.ok(!q.used)
  }
  m.time += tossTime + 0.01
  for (const q of supplies) {
    Object.assign(a, xy(q.x, q.y))
    collect(m, a)
    assert.ok(q.used)
  }
  assert.equal(a.cash, 1250)
  assert.equal(a.med, 2)
  assert.equal(a.armor, 2 * plate)
  assert.equal(snapshot(m, 0, m.events, 0).self.armor, 2 * plate)
  const other = m.loot.find((o) => o.kind === 'crate' && !o.used)!
  Object.assign(a, xy(other.x, other.y))
  open(m, a, other)
  assert.ok(m.loot.slice(n).some((o) => o.kind === 'weapon' && o.gun))
})

test('Bruma tiene pistas transitables, rutas completas al botín interior y muros con cobertura', () => {
  const m = solo()
  const rng = random(78)
  for (let j = 0; j < 384; j++) {
    const a = xy(rng(0, size), rng(0, size)),
      b = xy(rng(0, size), rng(0, size)),
      r = j % 3 === 0 ? 10 : 0
    let expected = Infinity
    for (const o of m.map.items)
      if (r || o.type !== 'glass') expected = Math.min(expected, trace(a, b, o, r))
    assert.equal(m.map.ray(a, b, r), expected)
  }
  assert.equal(size, 8192)
  assert.equal(bridges.length, 5)
  for (let x = runway.x; x <= runway.x + runway.w; x += 16)
    for (let y = runway.y; y <= runway.y + runway.h; y += 16)
      assert.ok(!m.map.block({ x, y }, 12) && !water({ x, y }))
  for (const h of [terminal, hospital, ...lockerRooms]) {
    const entrance = h.style >= 6 ? center(stadium) : xy(h.x - 32, h.y + h.h / 2)
    for (const p of h.loot!) {
      const path = m.nav.route(entrance, p)
      assert.ok(path.length && dist(path[0], p) < 0.01, JSON.stringify(p))
      let at = entrance
      for (const step of path.reverse()) {
        assert.ok(m.map.ray(at, step, 10, true) > 1)
        at = step
      }
    }
  }
  assert.ok(!visible(m, xy(3540, 4760), xy(3616, 4760)))
  const known = new Set<number>()
  Object.assign(m.player, xy(3540, 4760))
  assert.ok(!items(m, 0, known).added.some((o) => o.x === 3641 && o.y === 4822))
  Object.assign(m.player, xy(3641, 4822))
  assert.ok(items(m, 0, known).added.some((o) => o.x === 3641 && o.y === 4822))
  assert.ok(visible(m, xy(5650, 4784), xy(6496, 4784)))
})

test('Cofres dentro de edificios o distritos y suministros separados sin atravesar paredes', () => {
  const m = solo(),
    boxes = m.loot.filter((o) => o.kind === 'crate')
  const loose = m.loot.filter((q) => ['armor', 'med', 'ammo', 'cash'].includes(q.kind))
  for (const v of m.cars) if (!v.boat) assert.ok(!m.map.block(v, 24) && !m.map.room(v) && !water(v))
  assert.equal(loose.length, districts.length)
  assert.equal(boxes.length, 150)
  assert.equal(boxes.filter((o) => !m.map.room(o)).length, 2 * districts.length)
  for (const o of [...boxes, ...loose]) {
    assert.ok(!m.map.block(o, 12) && !water(o))
    if (!m.map.room(o)) {
      assert.ok(!asphalt(o) && !inside(o, pitch) && !inside(o, runway))
      assert.ok(inside(o, stadium) || districts.some(([, x, y]) => dist(o, { x, y }) <= 258))
    }
  }
  for (const box of boxes) {
    Object.assign(m.player, xy(box.x, box.y))
    box.rare = true
    const n = m.loot.length
    open(m, m.player, box)
    const drops = m.loot.slice(n)
    for (const q of drops) {
      assert.ok(!m.map.block(q, 12) && m.map.room(q) === m.map.room(box))
      assert.ok(m.map.ray(box, q, 1) > 1)
      assert.ok(drops.every((u) => u === q || dist(q, u) > 20))
    }
  }
})

test('Una baja puede soltar una placa. Zona, daño propio y Dominación quedan excluidos', () => {
  const m = new Match({ ...defaults, count: 40, flight: false }, 177)
  const count = () => m.loot.filter((o) => o.kind === 'armor').length
  const before = count()
  hurt(m, m.actors[1], 500)
  hurt(m, m.actors[2], 500, m.actors[2])
  assert.equal(count(), before)
  for (const a of m.actors.slice(3)) {
    const n = count()
    hurt(m, a, 500, m.player)
    assert.ok(count() - n <= 1)
  }
  assert.ok(count() > before && count() < before + 37)
  const arena = new Match({ ...defaults, mode: 'domination', count: 2 }, 178)
  hurt(arena, arena.actors[1], 500, arena.player)
  assert.equal(arena.loot.length, 0)
})
