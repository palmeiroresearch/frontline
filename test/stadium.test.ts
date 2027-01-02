import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { Practice, control, validControl } from '../src/game/practice'
import { move, position, height, obstructed, eye, cache } from '../src/game/sector'
import { maxArmor } from '../src/game/armor'
import { protocol } from '../src/net/protocol'
import { createGame } from '../server/server'
import { configure } from '../server/config'

test('La calle, las dos escaleras y la cancha están conectadas sin cruzar la losa', () => {
  const p = position(8, 0, 14)
  function walk(dx: number, dz: number, n: number) {
    for (let i = 0; i < n; i++) move(p, dx * 0.1, dz * 0.1)
  }
  walk(0, -1, 153)
  assert.equal(Number(p.y), height)
  walk(-1, 0, 80)
  assert.ok(obstructed(eye(p), position(0, 1.49, -1.3)) < 1)
  walk(1, 0, 42)
  walk(0, -1, 70)
  walk(-1, 0, 94)
  walk(0, -1, 107)
  assert.ok(p.z < -18 && p.y === 0)
  Object.assign(p, position(0, 0, 6))
  walk(0, -1, 230)
  assert.ok(p.z < -16 && p.y === 0)
  Object.assign(p, position(0, 0, -3))
  walk(1, 0, 70)
  assert.ok(p.x < 3.3 && p.y === 0)
})
test('El fusil puede alcanzar la terraza, con la misma munición y recarga que en Bruma', () => {
  const m = new Practice()
  const input = control()
  for (let i = 0; i < 30; i++) {
    const a = m.guards[0],
      p = m.player
    input.yaw = Math.atan2(a.x - p.x, a.z - p.z)
    input.pitch = Math.atan2(a.y - p.y, Math.hypot(a.x - p.x, a.z - p.z))
    m.step({ ...input, ads: true, fire: true })
  }
  assert.equal(m.guards[0].hp, 0)
  assert.equal(m.frame().kills, 1)
  assert.equal(m.frame().gun.ammo, 25)
  m.step({ ...input, actions: ['KeyR'] })
  for (let n = 0; n < 95; n++) m.step(input)
  assert.equal(m.frame().gun.ammo, 30)
  assert.equal(m.frame().gun.stock, 115)
})
test('La caja solo funciona una vez y la nube oculta a los guardias en la instantánea', () => {
  const m = new Practice()
  Object.assign(m.player, position(cache.x, 0, cache.z))
  const c = control()
  m.step({ ...c, actions: ['KeyE'] })
  m.step({ ...c, actions: ['KeyE'] })
  assert.equal(m.armor, maxArmor)
  assert.equal(m.med, 2)
  Object.assign(m.player, position(0, 0, -16))
  assert.ok(m.frame().actors.some((o) => o.id === 3))
  m.step({ ...c, yaw: Math.PI, actions: ['KeyX'] })
  for (let k = 0; k < 90; k++) m.step(c)
  assert.equal(m.smoke, 2)
  assert.ok(!m.frame().actors.some((o) => o.id === 3))
  assert.ok(!validControl({ ...c, pitch: Infinity }))
  assert.ok(!validControl({ ...c, actions: ['KeyE', 'KeyE'] }))
})
test(
  'La práctica remota respeta la clave, calcula el movimiento y no entrega una identidad competitiva',
  { timeout: 10000 },
  async () => {
    const game = createGame(configure({ database: ':memory:' }), 'dist', 'test')
    const server = game.server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const origin = 'http://127.0.0.1:' + (server.address() as { port: number }).port
    const connect = async (password: string) => {
      const socket = new WebSocket(origin.replace('http', 'ws') + '/play', { origin })
      await once(socket, 'open')
      socket.send(JSON.stringify({ type: 'training', version: protocol, password }))
      return socket
    }
    try {
      const wrong = await connect('no')
      assert.equal(JSON.parse((await once(wrong, 'message'))[0]).type, 'error')
      const client = await connect('test')
      const start = JSON.parse((await once(client, 'message'))[0])
      assert.equal(start.type, 'training')
      assert.ok(!start.token && !start.stats)
      client.send(
        JSON.stringify({ seq: 1, input: { ...control(), x: 1, hp: 999, kills: 20, actions: ['KeyQ'] } }),
      )
      let f = start.frame
      for (let k = 0; k < 6 && f.gun.id !== 0; k++)
        f = JSON.parse((await once(client, 'message'))[0]).frame
      assert.ok(f.player.x > start.frame.player.x && f.player.x < 1)
      assert.equal(f.gun.id, 0)
      assert.equal(f.kills, 0)
      assert.equal(f.player.hp, 100)
      client.close()
    } finally {
      game.close()
    }
  },
)
