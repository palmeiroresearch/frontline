import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type WebSocket from 'ws'
import { Control } from '../server/control'
import { configure } from '../server/config'
import { Room } from '../server/room'
import { Ledger } from '../server/stats'

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'frontline-'))
  const file = join(dir, 'profile.json')
  const active = configure({
    database: ':memory:',
    minHumans: 2,
    countdown: 3,
    capacity: 4,
    mode: 'domination',
    duration: 30,
  })
  writeFileSync(file, JSON.stringify(active))
  const ledger = new Ledger(':memory:')
  const room = new Room(active, ledger)
  const control = new Control(file, active, room, true)
  function connect(name: string) {
    const messages: { type: string; notice: string; reason: string }[] = []
    const socket = {
      send(data: string) {
        messages.push(JSON.parse(data))
      },
      close() {},
      readyState: 1,
      bufferedAmount: 0,
    } as unknown as WebSocket
    const { id, token } = ledger.identify('')
    const error = room.join(id, socket, name, performance.now())
    return { error, socket, messages, id, token }
  }
  function clean() {
    ledger.db.close()
    rmSync(dir, { recursive: true, force: true })
  }
  return { file, ledger, room, control, connect, clean }
}
test('Configuración persistente, sin escrituras obsoletas ni cambios de base de datos', () => {
  const { control, file, clean } = setup()
  try {
    const before = readFileSync(file, 'utf8')
    for (const values of [
      { database: 'otra.sqlite' },
      { foo: true },
      { capacity: 45 },
      { host: 'file:///tmp' },
      { name: 'x\n' },
      { minHumans: 5 },
      { skill: 5 },
      { fillBots: 'true' },
    ]) {
      assert.throws(() => control.save(values, 1))
      assert.equal(readFileSync(file, 'utf8'), before)
    }
    control.save({ name: 'Puerto', port: 4578 }, 1)
    assert.equal(control.state().restart, true)
    assert.equal(control.state().active.port, 3030)
    assert.equal(control.state().active.name, 'Puerto')
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).port, 4578)
    assert.throws(() => control.save({ name: 'Viejo' }, 1))
    writeFileSync(file, before)
    assert.throws(() => control.save({ name: 'Viejo' }, 2))
    assert.equal(readFileSync(file, 'utf8'), before)
  } finally {
    clean()
  }
})
test('La espera suspende la cuenta atrás, respeta el mínimo y mantiene privados los identificadores', () => {
  const { control, room, connect, clean } = setup()
  try {
    const a = connect('Norte')
    assert.throws(() => control.command('iniciar'))
    const b = connect('Sur')
    assert.equal(control.state().phase, 'countdown')
    control.command('esperar')
    room.step(performance.now() + 20000)
    assert.equal(control.state().phase, 'lobby')
    assert.throws(() => control.save({ capacity: 2, minHumans: 3 }, 1))
    control.command('decir Estamos listos')
    assert.equal(a.messages.at(-1)?.notice, 'Estamos listos')
    control.command('cerrar')
    assert.match(connect('Este').error!, /cerró/)
    const state = JSON.stringify(control.state())
    for (const value of [a.token, b.id, ':memory:', 'database', 'deadline'])
      assert.ok(!state.includes(value))
    control.command('iniciar')
    assert.equal(control.state().phase, 'playing')
    room.detach(a.socket, performance.now())
    assert.equal(room.join(a.id, a.socket, 'Norte', performance.now()), undefined)
    assert.throws(() => control.command('anular 2'))
    control.command('anular 1')
    assert.equal(control.state().players.length, 0)
    assert.match(b.messages.at(-1)!.reason, /anuló/)
  } finally {
    clean()
  }
})
test('Una ronda normal aplica al terminar las nuevas reglas y conserva el historial del modo anterior', () => {
  const { control, room, connect, ledger, clean } = setup()
  try {
    const a = connect('Sol')
    connect('Luna')
    control.command('iniciar')
    control.command('perfil completa')
    assert.ok(control.state().pending)
    assert.equal(control.state().active.capacity, 4)
    for (let step = 0; step < 1810; step++) room.step((step * 1000) / 60)
    assert.equal(ledger.read(a.id, 'domination').games, 1)
    assert.equal(ledger.read(a.id, 'royale').games, 0)
    assert.equal(control.state().active.capacity, 40)
    assert.equal(control.state().active.minHumans, 40)
    assert.equal(control.state().active.fillBots, false)
    assert.ok(!control.state().pending)
    assert.equal(control.state().phase, 'lobby')
  } finally {
    clean()
  }
})
test('Una plaza expulsada no se reutiliza y no hay órdenes arbitrarias', () => {
  const { control, connect, clean } = setup()
  try {
    connect('Uno')
    connect('Dos')
    connect('Tres')
    assert.throws(() => control.save({ capacity: 2 }, 1))
    control.command('expulsar 2')
    assert.throws(() => control.command('expulsar 2'))
    assert.deepEqual(
      control.state().players.map((p) => p.slot),
      [1, 3],
    )
    control.command('ajustar countdown 15')
    assert.equal(control.state().active.countdown, 15)
    for (const bad of [
      'salir',
      'panel',
      'ajustar database otra',
      'auto ahora',
      'decir dos\nlíneas',
      'estado && algo',
      'expulsar -1',
      'perfil constructor',
    ]) {
      assert.throws(() => control.command(bad))
    }
  } finally {
    clean()
  }
})
