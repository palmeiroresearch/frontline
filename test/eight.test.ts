import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { control, Practice, validControl } from '../src/game/practice'
import { eye, move, position, distance } from '../src/game/sector'
import { flags, stadiumWorld, surface, cargo, dockWorld } from '../src/game/arena'
import { offices, rise } from '../src/game/rooms'
import { exposure } from '../src/game/throwables'
import { defaultKit } from '../src/game/support'
import { protocol } from '../src/net/protocol'
import { createGame } from '../server/server'
import { configure } from '../server/config'

const run = (s: Practice, n: number) => {
  for (let j = 0; j < n; j++) s.step(control())
}
test('8.0 · agacharse protege tras hormigón, saltar permite cruzarlo y se vuelve al suelo', () => {
  const sim = new Practice(),
    p = sim.player,
    c = control()
  Object.assign(p, position(5, 0, 7.7))
  for (let i = 0; i < 22; i++) sim.step({ ...c, z: 1 })
  assert.ok(p.z < 8.7)
  const target = position(5, 1.48, 15)
  assert.ok(stadiumWorld.ray(eye(p), target).t > 1)
  sim.step({ ...c, actions: ['KeyC'] })
  run(sim, 11)
  assert.equal(p.duck, 1)
  assert.ok(stadiumWorld.ray(eye(p), target).t < 1)
  for (let i = 0; i < 54; i++) sim.step({ ...c, z: 1, actions: i === 0 ? ['Space'] : [] })
  assert.ok(p.z > 11)
  assert.equal(p.lift, 0)
  assert.equal(p.duck, 0)
  assert.equal(p.ground, 'cemento')
  assert.ok(p.step > 0)
  assert.equal(surface(position(0, 0, -25), false), 'hierba')
  assert.equal(surface(position(7, 2, 4), false), 'metal')
})
test('8.0 · una pared corta la onda y el flash no revela la patrulla', () => {
  const s = new Practice(),
    p = s.player
  Object.assign(p, position(13.8, 0, -3))
  assert.equal(exposure(stadiumWorld, position(11, 1, -3), p, 7), 0)
  assert.ok(exposure(stadiumWorld, position(14, 1, -3), p, 7) > 0.8)
  s.blind = 0.82
  assert.equal(s.frame().actors.length, 0)
  s.step({ ...control(), actions: ['KeyF', 'KeyX'] })
  assert.equal(s.charges.length, 2)
  run(s, 89)
  assert.equal(s.charges.length, 0)
  assert.equal(s.bursts[0].kind, 1)
  assert.equal(s.mist.length, 1)
  assert.equal(s.flash, 0)
  assert.equal(s.smoke, 1)
  assert.ok(!validControl({ ...control(), range: Infinity }))
  assert.ok(!validControl({ ...control(), range: -1 }))
})
test('8.1 · ida y vuelta por las dos oficinas, altura de las ventanas y forjado', () => {
  for (const { x, z } of offices) {
    const p = position(x + 1.84, 0, 1)
    function go(a: number, b: number, y: number) {
      const end = position(x + a, y, z + b)
      for (let i = 0; i < 140; i++) {
        const step = (n: number) => Math.min(0.08, Math.max(-0.08, n))
        move(p, step(end.x - p.x), step(end.z - p.z))
      }
      assert.ok(distance(p, end) < 0.01, JSON.stringify({ p, end }))
    }
    go(1.84, 9.58, 0)
    go(5.66, 9.58, 0)
    go(5.66, 1.18, rise)
    go(2.76, 1.18, rise)
    go(2.76, 9.43, rise)
    assert.equal(surface(p, false), 'madera')
    assert.ok(stadiumWorld.ray(eye(p), eye({ ...p, y: 0 })).t < 1)
    const through = (y: number) =>
      stadiumWorld.ray(position(x + 1.83, rise + y, z + 9.8), position(x + 1.83, rise + y, z + 12)).t
    assert.ok(through(1.55) > 1 && through(0.7) < 1)
    go(2.76, 1.18, rise)
    go(5.66, 1.18, rise)
    go(5.66, 9.58, 0)
    go(1.84, 9.58, 0)
    go(1.84, 11.9, 0)
  }
})
test('8.1 · las patrullas atraviesan el túnel y alcanzan las dos alturas', () => {
  const s = new Practice()
  Object.assign(s.player, position(-40, 0, 13))
  s.mode = 'live'
  let deck = false,
    office = false,
    under = false
  for (let i = 0; i < 1550; i++) {
    s.step(control())
    deck ||= s.guards[1].y > 4
    under ||= s.guards[1].y === 0 && Math.abs(s.guards[1].z + 5) < 1
    office ||= s.guards[2].y === rise
  }
  assert.ok(deck && office && under)
})
test('8.2 · partida completa 12 contra 12 con tres capturas, puntuación y reinicio', () => {
  const sim = new Practice({ count: 24, kit: defaultKit() })
  const c = control()
  sim.step({ ...c, actions: ['Enter'] })
  const owned = new Set<number>()
  for (let i = 0; i < 18100 && sim.mode === 'live'; i++) {
    sim.step(c)
    for (const [k, o] of sim.round!.state.points.entries()) if (o.owner) owned.add(k)
  }
  assert.equal(owned.size, 3)
  const d = sim.frame().tactical!
  assert.equal(d.table.length, 24)
  assert.ok(d.table.some((a) => a.captures) && d.table.some((a) => a.deaths > 1))
  assert.ok(d.remaining < 0.001 || Math.max(...d.scores) === 150)
  assert.ok(sim.round!.match.finished)
  sim.step({ ...c, actions: ['Enter'] })
  assert.equal(sim.mode, 'free')
  assert.equal(sim.frame().kills, 0)
  assert.deepEqual(sim.frame().tactical!.scores, [0, 0, 0])
})
test('8.2 · equipo, niebla de guerra, cortina, preferencias y protección de reaparición', () => {
  const sim = new Practice({ count: 8, kit: { primary: 2, supports: [3, 4, 5, 7] } })
  const r = sim.round!,
    p = sim.player
  assert.equal(sim.frame().gun.id, 2)
  assert.ok(sim.frame().actors.every((a) => a.team === 1))
  assert.ok(sim.frame().tactical!.table.every((a) => !('x' in a)))
  r.self.inventory[7] = 1
  sim.step({ ...control(), actions: ['Enter', 'Digit8', 'Digit7'] })
  assert.equal(sim.frame().warnings.length, 7)
  assert.equal(r.self.inventory[7], 0)
  run(sim, 146)
  assert.equal(sim.mist.length, 7)
  r.damage(p, sim.guards[0], 999)
  assert.equal(p.hp, 0)
  sim.step({ ...control(), actions: ['Sector3'] })
  assert.equal(r.self.preference, -1)
  sim.step({ ...control(), actions: ['Sector0'] })
  assert.equal(r.self.preference, 0)
  run(sim, 300)
  assert.equal(p.hp, 100)
  assert.ok(sim.frame().tactical!.safe > 0)
  assert.ok(cargo.every((o) => dockWorld.ray(eye(p), eye(p)).object !== o))
  assert.ok(flags.every((a) => distance(a, p) > 4))
})
test(
  '8.2 · el servidor limita el tamaño y las rachas, ignora las puntuaciones aportadas',
  { timeout: 12000 },
  async () => {
    const server = createGame(configure({ database: ':memory:' }), 'dist')
    const listener = server.server.listen(0, '127.0.0.1')
    await once(listener, 'listening')
    const origin = 'http://127.0.0.1:' + (listener.address() as { port: number }).port
    async function connect(count: number, kit = defaultKit()) {
      const ws = new WebSocket(origin.replace('http', 'ws') + '/play', { origin })
      await once(ws, 'open')
      ws.send(
        JSON.stringify({
          type: 'training',
          version: protocol,
          mode: 'domination',
          count,
          kit,
          limit: 1,
          scores: [0, 147, 2],
        }),
      )
      const reply = JSON.parse((await once(ws, 'message'))[0])
      ws.close()
      return reply
    }
    try {
      assert.equal((await connect(80)).type, 'error')
      assert.equal((await connect(16, { primary: 1, supports: [7, 7, 7, 7] })).type, 'error')
      const m = await connect(16)
      assert.equal(m.type, 'training')
      assert.equal(m.frame.tactical.table.length, 16)
      assert.equal(m.frame.tactical.limit, 150)
      assert.deepEqual(m.frame.tactical.scores, [0, 0, 0])
      assert.ok(!m.token && !m.stats)
    } finally {
      server.close()
    }
  },
)
