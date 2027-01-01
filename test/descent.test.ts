import { test } from 'node:test'
import assert from 'node:assert/strict'
import { center, dist, xy } from '../src/core/math'
import { drop, landingSite, protectedOnLanding } from '../src/game/descent'
import { Match } from '../src/game/match'
import { fire, hurt, launch } from '../src/game/combat'
import { idle } from '../src/game/model'
import { water } from '../src/game/island'
import { defaults } from '../src/game/rules'
test('Salto continuo, frenado, apertura automática y último tramo sin teletransporte', () => {
  for (const seed of [2, 481, 33042]) {
    const m = new Match({ ...defaults, count: 1 }, seed),
      a = m.player
    m.step({ ...idle(), actions: ['Space'] })
    let maxSink = 0
    for (let k = 0; k < 750 && a.flight !== 'ground'; k++) {
      const old = xy(a.x, a.y),
        h = a.altitude
      m.step({ ...idle(), x: 1, y: -1 })
      maxSink = Math.max(maxSink, a.sink)
      assert.ok(a.altitude < h)
      assert.ok(dist(old, a) < 7)
    }
    assert.equal(a.flight, 'ground')
    assert.ok(a.openedAt - a.jumpedAt > 3 && a.openedAt - a.jumpedAt < 5)
    assert.ok(a.landedAt - a.jumpedAt > 8 && a.landedAt - a.jumpedAt < 10)
    assert.ok(maxSink > 165 && a.sink < 36)
    assert.ok(!water(a) && !m.map.room(a) && !m.map.block(a))
    m.step({ ...idle(), fire: true })
    assert.equal(a.current.ammo, 14)
  }
})
test('La aproximación busca una zona despejada y evita enemigos expuestos', () => {
  const m = new Match({ ...defaults, count: 2, flight: false }, 222)
  const [p, enemy] = m.actors
  // El bot ya se ha alejado del punto donde aterrizó.
  Object.assign(enemy, xy(4024, 4192), { landing: xy(1400, 1600), landedAt: 5, finalApproach: true })
  const site = landingSite(m, p, enemy)
  assert.ok(dist(site, enemy) >= 95)
  const roof = center(m.map.houses[0])
  const land = landingSite(m, p, roof)
  assert.ok(!water(land) && !m.map.room(land) && !m.map.block(land))
})
test('En 60 jugadores, las balas perdidas no dañan al recién llegado y atacar cancela la protección', () => {
  const m = new Match({ ...defaults, count: 60, skill: 3 }, 520)
  for (let i = 0; i < 1200 && m.player.flight !== 'ground'; i++) m.step(idle())
  const p = m.player
  assert.equal(p.flight, 'ground')
  assert.ok(protectedOnLanding(m, p))
  const bot = m.actors.find((b) => b.id && b.hp && b.flight === 'ground')!
  m.shots.push({ x: p.x, y: p.y, vx: 1, vy: 1, life: 1, owner: bot, dmg: 85 })
  for (let i = 0; i < 120; i++) m.step(idle())
  assert.equal(p.hp, 100)
  assert.ok(m.actors.every((b) => b.target !== p))
  fire(m, p, true)
  assert.ok(!protectedOnLanding(m, p))
  hurt(m, p, 20, bot)
  assert.ok(Math.abs(p.hp - (100 - 20 * 0.38)) < 1e-6)
  p.safeUntil = m.time + drop.protection
  m.selected = 0
  launch(m, xy(p.x, p.y + 40))
  assert.equal(p.safeUntil, 0)
})
test('La protección caduca sola y las partidas sin avión mantienen el combate normal', () => {
  const m = new Match({ ...defaults, count: 1 }, 89)
  m.step({ ...idle(), actions: ['Space'] })
  while (m.time < 13) m.step(idle())
  assert.ok(!protectedOnLanding(m, m.player))
  const normal = new Match({ ...defaults, count: 2, flight: false }, 100)
  hurt(normal, normal.player, 10, normal.actors[1])
  assert.ok(Math.abs(normal.player.hp - (100 - 10 * 0.38)) < 1e-6)
})
