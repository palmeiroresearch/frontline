import { test } from 'node:test'
import assert from 'node:assert/strict'
import { items, snapshot } from '../server/snapshot'
import { Match } from '../src/game/match'
import { defaults, curtainId } from '../src/game/rules'
import { activate, hurt, launch } from '../src/game/combat'
import { buy, collect, open, interact } from '../src/game/inventory'
import { validKit } from '../src/game/support'
import { idle } from '../src/game/model'
import { deploy } from '../src/game/domination'
import { InputBuffer } from '../server/input'

const royale = () => new Match({ ...defaults, count: 15, flight: false }, 314, 2, true)
test('Las bajas de BR dan créditos y ninguna racha', () => {
  const m = royale()
  for (const target of m.actors.slice(1)) hurt(m, target, 500, m.player)
  assert.equal(m.player.cash, 7000)
  assert.deepEqual(m.player.inventory.slice(3), [0, 0, 0, 0, 0])
  assert.deepEqual(m.player.belt, [])
})
test('Compra, sustitución dirigida y recuperación por un rival conservan las cargas', () => {
  const m = royale(),
    [a, b] = m.actors
  Object.assign(a, { x: 6080, y: 4784, cash: 40000 })
  m.shopping = true
  buy(m, 3)
  buy(m, 5)
  assert.deepEqual(a.belt, [3, 5])
  buy(m, curtainId, 1)
  assert.deepEqual(a.belt, [3, 7])
  assert.equal(a.inventory[5], 0)
  const drop = m.loot.at(-1)!
  assert.equal(drop.support, 5)
  assert.ok(items(m, 0, new Set()).added.some((o) => o.support === 5 && o.drop))
  Object.assign(b, { x: drop.x, y: drop.y })
  m.forPlayer(1, () => interact(m))
  assert.equal(b.belt.length, 0)
  m.time += 1
  collect(m, b)
  assert.ok(!drop.used)
  m.forPlayer(1, () => interact(m))
  assert.ok(drop.used)
  assert.equal(b.inventory[5], 1)
  assert.deepEqual(b.belt, [5])
  m.shopping = false
  m.tick([{ ...idle(), actions: ['KeyZ'] }, idle()])
  assert.deepEqual(a.belt, [7, 3])
  activate(m, 7)
  launch(m, a)
  assert.deepEqual(a.belt, [3])
  activate(m, 3)
  assert.equal(a.belt.length, 0)
  assert.equal(m.uav, 25)
})
test('Los cofres solo entregan rachas muy raras como objetos recogibles', () => {
  const m = royale(),
    a = m.player
  const boxes = m.loot.filter((q) => q.kind === 'crate')
  for (const q of boxes) open(m, a, q)
  const drops = m.loot.filter((o) => o.kind === 'support')
  assert.ok(drops.length >= 1 && drops.length <= 10)
  assert.equal(a.belt.length, 0)
  assert.ok(a.inventory.slice(3).every((n) => n === 0))
})
test('Dominación respeta el equipo individual, las cuatro rachas y su selección tras morir', () => {
  const kit = { primary: 2, supports: [7, 4, 5, 6] }
  assert.ok(validKit(kit))
  for (const q of [
    null,
    { ...kit, primary: 0 },
    { ...kit, primary: 50 },
    { ...kit, supports: [3, 3, 3, 3] },
    { ...kit, supports: [3, 4, 5, 6, 7] },
    { ...kit, supports: [0, 1, 2, 3] },
  ])
    assert.ok(!validKit(q))
  const m = new Match({ ...defaults, count: 12, mode: 'domination' }, 60, 2, true, [kit])
  const [a, b] = m.actors
  assert.deepEqual(
    a.guns.map((w) => w?.id),
    [2, 0],
  )
  assert.equal(b.current.id, 1)
  for (const target of m.actors.filter((t) => t.team !== a.team).slice(0, 4)) {
    target.safeUntil = 0
    hurt(m, target, 500, a)
  }
  assert.equal(a.inventory[3], 0)
  assert.equal(a.inventory[7], 1)
  assert.deepEqual(snapshot(m, 0, [], 0).self.kit, kit)
  a.safeUntil = 0
  hurt(m, a, 500, b)
  deploy(m, a)
  assert.equal(a.streak, 0)
  assert.equal(a.current.id, 2)
  assert.equal(a.inventory[7], 1)
  assert.ok(!new InputBuffer().read({ type: 'buy', seq: 1, item: 5, replacement: 8 }, 10))
})
