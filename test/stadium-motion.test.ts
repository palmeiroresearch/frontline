import { coversChest } from '../src/stadium/occlusion'
import { obstructed, position } from '../src/game/sector'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Practice, control } from '../src/game/practice'
import { guns } from '../src/game/rules'
import { Tracking, anchor } from '../src/stadium/camera'
import { Gait, recoil, reloadPhase } from '../src/stadium/motion'

test('El zoom de la mira mantiene el punto bajo el cursor durante la transición', () => {
  for (const [w, h] of [
    [1440, 900],
    [844, 390],
    [360, 780],
  ]) {
    for (const elevation of [0, 1, 2]) {
      const view = new Tracking(),
        f = new Practice().frame()
      const cursor = { x: 0.78 * w, y: 0.25 * h }
      const step = (aim: boolean) =>
        view.step(f, aim, cursor, 1 / 60, 12, w, h, { elevation, tracking: 1, shake: 0 })
      function point(t: ReturnType<typeof step>) {
        const p = anchor(cursor.x, cursor.y, w, h, t.span, t.tilt)
        return { x: p.x + t.x, z: p.z + t.z }
      }
      const before = step(false),
        a = point(before)
      for (let k = 0; k < 108; k++) {
        const b = point(step(k < 54))
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-8)
      }
      assert.equal(view.moving, false)
    }
  }
})

test('Mover la rueda mientras se afina no deja al jugador fuera del encuadre', () => {
  const view = new Tracking(),
    f = new Practice().frame()
  const step = (zoom: number) =>
    view.step(f, true, { x: 1270, y: 72 }, 0.05, zoom, 1280, 720, {
      elevation: 1,
      tracking: 1,
      shake: 0,
    })
  step(21)
  for (let i = 0; i < 20; i++) step(3.2)
  const cam = step(3.2)
  assert.ok(Math.hypot(cam.x - f.player.x, cam.z - f.player.z) < cam.span * 1.65)
})

test('La marcha sigue la dirección relativa, se detiene y permite cambiar de arma en reposo', () => {
  const m = new Practice(),
    g = new Gait()
  const c = { ...control(), yaw: 0, x: 1, run: true }
  const tick = () => {
    m.step(c)
    g.update(m.player, m.clock, m.equipped)
  }
  for (let i = 0; i < 17; i++) tick()
  assert.ok(g.sx > 0.9 && g.running > 0.9)
  c.x = 0
  c.z = -1
  for (let i = 0; i < 10; i++) tick()
  assert.ok(g.sz < -0.9)
  c.z = 0
  for (let i = 0; i < 24; i++) tick()
  assert.equal(g.busy, false)
  g.update(m.player, m.clock + 4, 0)
  assert.equal(g.swap, 1)
  g.update(m.player, 0, 1)
  assert.equal(g.busy, false)
})

test('El arma, la baja y el impacto proceden de la simulación, sin alterar la cadencia', () => {
  const m = new Practice(),
    c = { ...control(), ads: true, fire: true }
  for (let k = 0; k < 24; k++) {
    const p = m.player,
      a = m.guards[0]
    c.yaw = Math.atan2(a.x - p.x, a.z - p.z)
    c.pitch = Math.atan2(a.y - p.y, Math.hypot(a.x - p.x, a.z - p.z))
    m.step(c)
  }
  const shots = m.frame().shots
  assert.equal(m.frame().gun.ammo, 26)
  assert.equal(shots.filter((s) => s.kill).length, 1)
  assert.ok(shots.every((s) => s.gun === 1 && s.impact && s.hit))
  m.step({ ...control(), actions: ['KeyQ'] })
  assert.equal(m.frame().gun.id, 0)
  assert.ok(m.frame().shots.every((s) => s.gun === 1))
  m.step({ ...control(), fire: true })
  assert.equal(m.frame().shots.at(-1)?.gun, 0)
})

test('La sacudida puede desactivarse y la recarga usa el tiempo de cada arma', () => {
  const game = new Practice(),
    camera = new Tracking()
  game.step({ ...control(), fire: true })
  const frame = game.frame()
  const kick = (shake: number) =>
    camera.step(frame, false, { x: 10, y: 10 }, 0.05, 10, 900, 600, { elevation: 1, tracking: 0, shake })
  const p = kick(0)
  assert.ok(kick(1).y > p.y)
  assert.ok(Math.abs(kick(0).y - p.y) < 1e-10)
  assert.ok(recoil(0.14, false) > recoil(0.14, true))
  for (const id of [0, 1]) assert.equal(reloadPhase(guns[id].reload / 2, id), 0.5)
})

test('La traza no localiza a un guardia oculto por el humo', () => {
  const m = new Practice()
  Object.assign(m.player, { x: 0, z: -17 })
  Object.assign(m.guards[1], { x: 0, z: -24 })
  m.mist = [{ x: 0, y: 0, z: -20, age: 3 }]
  m.step({ ...control(), fire: true, yaw: Math.PI, ads: true })
  const f = m.frame(),
    s = f.shots[0]
  assert.ok(!f.actors.some((a) => a.id === 2))
  assert.ok(m.guards[1].hp < 100)
  assert.ok(!s.hit && !s.kill && !s.impact)
  assert.ok(s.to.z < -30)
})

test('La ayuda visual distingue un tejado de un capó sin cambiar las colisiones', () => {
  const slope = Math.sin((39.33 * Math.PI) / 180)
  for (const [x, y, z, expected] of [
    [-5.04, 4.4, -8.16, true],
    [11.23, 0, -5.25, true],
    [5.52, 0, 3.32, false],
    [5.52, 0, 1.6, true],
    [-7.12, 0, 3.75, false],
    [5.3, 0, 8.63, false],
    [5.4, 0, 10.24, false],
    [7.05, 2.2, 4, false],
  ] as const)
    assert.equal(coversChest(position(x, y, z), slope), expected)
  assert.ok(obstructed(position(-7.12, 1.4, 3.75), position(-7.12, 1.4, 7.1)) <= 1)
})
