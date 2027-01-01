import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { createGame } from '../server/server'
import { configure } from '../server/config'
import { InputBuffer } from '../server/input'
import { Ledger } from '../server/stats'
import { snapshot } from '../server/snapshot'
import { Match } from '../src/game/match'
import { hurt } from '../src/game/combat'
import { idle } from '../src/game/model'
import { defaults } from '../src/game/rules'
import { protocol } from '../src/net/protocol'
const empty = { ...idle(), target: [2200, 2200], type: 'input', seq: 1 }
test('Entradas limitadas, sin resultados, velocidad ni posiciones del cliente', () => {
  const buffer = new InputBuffer()
  for (const change of [
    { hp: 100 },
    { wins: 15 },
    { type: 'score' },
    { x: 2 },
    { target: [0, Infinity] },
    { target: [1] },
    { seq: 0 },
    { actions: ['admin'] },
    { type: 'buy', item: -1 },
  ])
    assert.equal(buffer.read({ ...empty, ...change }, 10), false)
  assert.ok(buffer.read({ ...empty, x: -1, fire: true, actions: ['KeyR'] }, 1))
  assert.ok(!buffer.read(empty, 2))
  assert.equal(buffer.take(50).i.actions.length, 1)
  assert.equal(buffer.take(55).i.actions.length, 0)
  assert.equal(buffer.take(500).i.fire, false)
  for (const change of [
    { minHumans: 41 },
    { capacity: 0 },
    { pace: -1 },
    { fillBots: 'no' },
    { port: 0 },
    { typo: 1 },
  ]) {
    assert.throws(() => configure(change))
  }
})
test('Controles, descenso, tienda, rachas y resultados son independientes de la plaza cero', () => {
  const m = new Match({ ...defaults, count: 3 }, 24, 3, true)
  const [a, b, c] = m.actors
  m.tick([idle(), { ...idle(), actions: ['Space'] }, idle()])
  assert.equal(a.flight, 'plane')
  assert.equal(b.flight, 'fall')
  m.tick([idle(), { ...idle(), actions: ['Space'] }, idle()])
  assert.equal(b.flight, 'chute')
  for (const p of m.actors) {
    p.flight = 'ground'
    p.altitude = 0
  }
  b.inventory[3] = 1
  m.seats[0].shopping = true
  m.tick([idle(), { ...idle(), actions: ['Digit4'], fire: true }, idle()])
  assert.equal(m.uav, 0)
  assert.ok(m.seats[1].uav)
  assert.equal(b.current.ammo, 14)
  assert.equal(a.current.ammo, 15)
  hurt(m, a, 1000, b)
  m.tick([idle(), idle(), idle()])
  assert.equal(m.finished, false)
  assert.equal(m.rank, 3)
  assert.equal(m.seats[1].shopping, false)
  hurt(m, c, 1000, b)
  m.tick([idle(), idle(), idle()])
  assert.ok(m.finished)
  assert.equal(m.seats[1].rank, 1)
  assert.equal(b.kills, 2)
  const ledger = new Ledger(':memory:')
  const { id, token } = ledger.identify('')
  assert.equal(ledger.identify(token).id, id)
  for (let k = 0; k < 2; k++) ledger.record('r', id, m, 1)
  assert.equal(ledger.read(id).wins, 1)
  assert.equal(ledger.read(id).kills, 2)
  assert.equal(ledger.read(ledger.identify('otro').id).games, 0)
  const local = new Match({ ...defaults, count: 2 }, 12)
  local.finished = true
  local.rank = 1
  ledger.record('local', id, local, 0)
  assert.equal(ledger.read(id).games, 1)
  ledger.db.close()
})
test('Las instantáneas omiten al enemigo oculto, sus datos privados y la semilla', () => {
  const m = new Match({ ...defaults, count: 2, flight: false }, 18, 2, true)
  const [a, b] = m.actors
  Object.assign(a, { x: 4004, y: 4100 })
  Object.assign(b, { x: 4044, y: 4100, cash: 578923, name: 'Privado' })
  const msg = snapshot(m, 0, [], 0)
  assert.equal(msg.actors.length, 1)
  assert.ok(!JSON.stringify(msg).includes('578923'))
  m.strikes.push({
    x: 4024,
    y: 4100,
    kind: 2,
    age: 2,
    owner: a,
    start: { x: a.x, y: a.y },
    angle: 0,
    delay: 0,
    count: 0,
  })
  const hidden = snapshot(m, 0, [], 0)
  assert.deepEqual(hidden.actors, [])
  assert.deepEqual(hidden.radar, [])
  assert.ok(!('seed' in hidden))
})
async function scenario(n: number, fillBots: boolean) {
  const instance = createGame(
    configure({
      capacity: 40,
      minHumans: n,
      fillBots,
      flight: false,
      database: ':memory:',
      countdown: 0,
    }),
    'dist',
    'prueba',
  )
  const server = instance.server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = 'http://127.0.0.1:' + address.port
  const sockets: WebSocket[] = []
  function connect(name: string, token = '', password = 'prueba') {
    const ws = new WebSocket(origin.replace('http', 'ws') + '/play', { origin })
    sockets.push(ws)
    const messages: Record<string, any>[] = []
    ws.on('message', (d) => messages.push(JSON.parse(String(d))))
    ws.on('open', () =>
      ws.send(JSON.stringify({ type: 'join', version: protocol, name, password, token })),
    )
    const wait = async (type: string, condition: (msg: Record<string, any>) => boolean = () => true) => {
      for (let i = 0; i < 400; i++) {
        const msg = messages.find((m) => m.type === type && condition(m))
        if (msg) return msg
        await new Promise((r) => setTimeout(r, 10))
      }
      throw Error('Sin mensaje ' + type)
    }
    return { ws, wait, messages }
  }
  try {
    const bad = connect('Mal', '', 'otra')
    assert.match((await bad.wait('error')).reason, /incorrecta/)
    const first = connect('Uno')
    if (n > 1) {
      assert.equal((await first.wait('room')).seconds, null)
      const temp = connect('Temporal')
      await temp.wait('room')
      temp.ws.close()
      await once(temp.ws, 'close')
    }
    const rest = Array.from({ length: n - 1 }, (_, i) => connect('Jugador ' + (i + 2)))
    const clients = [first, ...rest]
    await Promise.all(clients.map((c) => c.wait('frame')))
    for (const c of clients) assert.equal((await c.wait('start')).options.count, 40)
    const last = clients.at(-1)!
    const initial = await last.wait('frame')
    last.ws.send(JSON.stringify({ ...empty, fire: true, run: true, x: 1 }))
    assert.equal((await last.wait('frame', (m) => m.ack === 1)).self.guns[1].ammo, 14)
    const token = (await first.wait('hello')).token
    first.ws.terminate()
    await once(first.ws, 'close')
    await new Promise((r) => setTimeout(r, 80))
    const reconnected = connect('Uno', token)
    const after = await reconnected.wait('frame')
    assert.ok(after.time > initial.time)
    assert.equal(after.self.name, 'Uno')
  } finally {
    for (const ws of sockets) ws.terminate()
    instance.close()
  }
}
test('Sala real con 3 conexiones, 37 bots y reconexión', () => scenario(3, true))
test('Sala real de 40 conexiones sin bots y reconexión', () => scenario(40, false))
test('Sala de un humano con 39 bots', () => scenario(1, true))
