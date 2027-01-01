import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/game/match'
import { defaults, STEP, curtainId } from '../src/game/rules'
import { activate, launch, visible, strikes } from '../src/game/combat'
import { idle } from '../src/game/model'
import { buy } from '../src/game/inventory'
import { impactAt } from '../src/game/airstrike'
import { obscures, screen } from '../src/game/smoke'
import { snapshot } from '../server/snapshot'
test('Siete emisores en línea giran y ocultan rivales sin infligir daño', () => {
  const m = new Match({ ...defaults, count: 2, flight: false }, 56, 2, true)
  const [a, b] = m.actors
  Object.assign(a, { x: 5860, y: 4784, cash: 9000 })
  Object.assign(b, { x: 6300, y: 4784 })
  m.shopping = true
  buy(m, curtainId)
  m.shopping = false
  assert.ok(visible(m, a, b))
  const i = idle()
  i.actions = ['Digit8', ...Array(6).fill('KeyT')]
  i.target = { x: 6080, y: 4784 }
  i.fire = true
  m.tick([i, idle()])
  const s = m.strikes[0]
  assert.equal(s.kind, 7)
  assert.equal(a.inventory[7], 0)
  assert.ok(Math.abs(s.angle - Math.PI / 2) < 0.0001)
  assert.ok(visible(m, a, b))
  s.age = 0.44
  const p = impactAt(s, s.angle, 0),
    q = impactAt(s, s.angle, 6)
  assert.ok(obscures(s, p, p) && !obscures(s, q, q))
  s.age = 2
  assert.equal(snapshot(m, 0, [], 0).actors.length, 0)
  for (let k = 0; k < screen.count; k++) {
    const v = impactAt(s, s.angle, k)
    assert.ok(obscures(s, v, v))
  }
  for (let i = 0; i < 17 / STEP; i++) strikes(m, STEP)
  assert.equal(m.strikes.length, 0)
  assert.ok(visible(m, a, b))
  assert.equal(b.hp, 100)
})
test('El humo convencional se expande y se disipa', () => {
  const m = new Match({ ...defaults, count: 1, flight: false }, 56)
  const p = { x: 6080, y: 4784 },
    q = { x: 6190, y: 4784 }
  Object.assign(m.player, p)
  activate(m, 2)
  launch(m, p)
  const s = m.strikes[0]
  assert.ok(!obscures(s, q, q))
  s.age = 1.1
  assert.ok(obscures(s, q, q))
  s.age = 13.9
  assert.ok(!obscures(s, q, q))
  strikes(m, 0.2)
  assert.equal(m.strikes.length, 0)
})
