import test from 'node:test'
import assert from 'node:assert/strict'
import { dist } from '../src/core/math'
import { Match } from '../src/game/match'
import { at, bases, dock } from '../src/game/dock'
import { scoreboard, spawnSite } from '../src/game/domination'
import { fire, hurt, visible } from '../src/game/combat'
import { idle } from '../src/game/model'
import { groundAt } from '../src/game/island'
import { snapshot } from '../server/snapshot'
import { Ledger } from '../server/stats'
import { configure } from '../server/config'

function setup(n = 4, limit = 150, duration = 300) {
  return new Match(
    { mode: 'domination', flight: true, skill: 1, pace: 1, count: n, scoreLimit: limit, duration },
    213,
    n,
    true,
  )
}
function ticks(m: Match, n: number) {
  const inputs = m.seats.map(() => idle())
  for (let i = 0; i < n; i++) m.tick(inputs)
}
test('Dársena 09 reparte equipos, protege las bases y deja rutas a los tres círculos', () => {
  for (const n of [2, 6, 12, 17, 24]) {
    const m = setup(n)
    assert.equal(m.options.flight, false)
    assert.equal(m.loot.length + m.cars.length, 0)
    assert.equal(m.actors.filter((a) => a.team === 1).length, Math.ceil(n / 2))
    for (const a of m.actors) {
      assert.equal(m.map.block(a, 18), false)
      assert.equal(groundAt(m.map, a), 'road')
      assert.ok(m.actors.every((b) => b === a || dist(a, b) >= 42))
      for (const p of bases) assert.deepEqual(m.nav.route(a, p)[0], p)
    }
  }
  const m = setup()
  const [a, b] = m.actors
  Object.assign(b, at(113, 548))
  const p = spawnSite(m, a)
  assert.ok(dist(p, b) > 280)
  assert.equal(visible(m, p, b), false)
})
test('Un objetivo en disputa congela la captura y la puntuación. Hay que neutralizar antes de tomarlo', () => {
  const m = setup(),
    [a, b] = m.actors,
    d = m.dom!,
    p = d.points[0]
  Object.assign(a, bases[0])
  ticks(m, 60)
  assert.ok(p.progress > 0 && p.progress < 1)
  assert.equal(a.safeUntil, 0)
  const progress = p.progress
  Object.assign(b, bases[0])
  ticks(m, 120)
  assert.equal(p.contested, true)
  assert.equal(p.progress, progress)
  Object.assign(b, at(1660, 300))
  ticks(m, 180)
  assert.equal(p.owner, 1)
  assert.equal(a.captures, 1)
  assert.equal(d.scores[1], 1)
  Object.assign(b, bases[0])
  ticks(m, 120)
  assert.equal(d.scores[1], 1)
  Object.assign(a, at(128, 250))
  ticks(m, 120)
  assert.equal(p.owner, 0)
  ticks(m, 210)
  assert.equal(p.owner, 2)
  assert.equal(b.captures, 1)
})
test('Sin fuego aliado. Reaparición a los 3 s con protección cancelable y sin acabar la ronda', () => {
  const m = setup(),
    [a, b, c] = m.actors
  hurt(m, a, 999, b)
  assert.equal(a.hp, 100)
  fire(m, a)
  assert.equal(a.safeUntil, 0)
  hurt(m, a, 999, c)
  assert.equal(a.hp, 100)
  hurt(m, a, 999, b)
  assert.equal(a.deaths, 1)
  assert.equal(m.alive, 3)
  ticks(m, 179)
  assert.equal(a.hp, 0)
  assert.equal(snapshot(m, 0, [], 0).finished, false)
  ticks(m, 1)
  assert.equal(a.hp, 100)
  assert.equal(m.alive, 4)
  assert.ok(a.safeUntil > m.time)
  assert.ok(dist(a, b) > 280)
  assert.equal(a.current.id, 1)
  hurt(m, a, 999, b)
  assert.equal(a.hp, 100)
  ticks(m, 136)
  hurt(m, a, 999, b)
  assert.equal(a.deaths, 2)
  assert.equal(b.kills, 2)
  assert.equal(m.loot.length, 0)
  assert.ok(!m.finished)
})
test('Defensa, victoria colectiva y resultados por modo, incluso durante la reaparición', () => {
  const m = setup(4, 2),
    [a, b, c] = m.actors
  Object.assign(a, bases[0])
  ticks(m, 235)
  Object.assign(b, bases[0])
  hurt(m, b, 999, a)
  assert.equal(a.defenses, 1)
  const rows = scoreboard(m)
  assert.equal(rows[0].points, 350)
  hurt(m, c, 999, b)
  ticks(m, 126)
  assert.equal(c.hp, 0)
  assert.ok(m.finished)
  assert.equal(m.dom!.winner, 1)
  assert.deepEqual(
    m.seats.map((s) => s.rank),
    [1, 2, 1, 2],
  )
  const ledger = new Ledger(':memory:')
  try {
    const key = ledger.identify('').id
    ledger.record('round', key, m, c.id)
    ledger.record('round', key, m, c.id)
    assert.equal(ledger.read(key, 'domination').wins, 1)
    assert.equal(ledger.read(key).games, 0)
  } finally {
    ledger.db.close()
  }
})
test('Servidor proyecta solo posiciones permitidas, remapea al jugador y distingue empate y abandono', () => {
  const m = setup(4, 150, 5)
  const msg = snapshot(m, 1, [], 0)
  assert.equal(msg.self.team, 2)
  assert.equal(msg.standings!.find((r) => r.id === 0)!.name, m.actors[1].name)
  assert.equal(msg.radar.length, 1)
  assert.equal(msg.radar[0][2], 2)
  assert.ok(!msg.standings!.some((row) => 'x' in row || 'y' in row))
  assert.ok(msg.actors.every((a) => a.team === 2))
  assert.ok(!snapshot(m, 1, [], 0, false).standings)
  ticks(m, 300)
  assert.equal(m.dom!.winner, 0)
  assert.ok(m.finished)
  assert.equal(m.rank, 3)
  const r = setup(2)
  r.actors[1].left = true
  hurt(r, r.actors[1], 1000)
  ticks(r, 200)
  assert.equal(r.dom!.winner, 1)
  assert.equal(r.actors[1].hp, 0)
  assert.equal(r.seats[1].rank, 2)
})
test('Bots capturan y terminan la partida sin atravesar el perímetro', () => {
  const m = new Match(
    { mode: 'domination', count: 12, skill: 1, pace: 1, flight: false, scoreLimit: 30 },
    4019,
  )
  for (let i = 0; i < 18000 && !m.finished; i++) {
    m.step(idle())
    if (i % 30 === 0)
      assert.ok(
        m.actors.every(
          (a) => a.x > dock.x && a.x < dock.x + dock.w && a.y > dock.y && a.y < dock.y + dock.h,
        ),
      )
  }
  assert.ok(m.finished && m.time < 300)
  assert.ok(m.actors.some((a) => a.captures))
  assert.ok(m.actors.some((a) => a.deaths))
  assert.equal(Math.max(...m.dom!.scores), 30)
})
test('El servidor conserva las salas anteriores y valida las reglas de Dominación', () => {
  assert.equal(configure({}).mode, 'royale')
  const dom = { mode: 'domination' }
  assert.equal(configure(dom).capacity, 12)
  assert.equal(configure({ ...dom, fillBots: false }).minHumans, 2)
  for (const c of [
    { capacity: 1 },
    { capacity: 25 },
    { mode: 'unknown' },
    { duration: 0 },
    { scoreLimit: 501 },
    { minHumans: 1, fillBots: false },
  ])
    assert.throws(() => configure({ ...dom, ...c }))
})
test('Una desconexión reserva la plaza sin capturar ni reaparecer hasta que se recupera', () => {
  const m = setup()
  const a = m.player
  Object.assign(a, bases[1])
  a.disconnected = true
  ticks(m, 240)
  assert.equal(m.dom!.points[1].progress, 0)
  assert.equal(a.captures, 0)
  hurt(m, a, 1000)
  ticks(m, 190)
  assert.equal(a.hp, 0)
  a.disconnected = false
  ticks(m, 1)
  assert.equal(a.hp, 100)
  assert.equal(a.team, 1)
})
