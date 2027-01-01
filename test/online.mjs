import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { createGame } from '../server/server.ts'
import { configure } from '../server/config.ts'
const game = createGame(
  configure({ capacity: 2, minHumans: 2, countdown: 2, database: ':memory:', flight: false }),
  'dist',
)
const listener = game.server.listen(0, '127.0.0.1')
await once(listener, 'listening')
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const errors = []
const capture = async (p, name) => {
  if (process.env.CAPTURE_DIR)
    await p.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.jpg', quality: 90 })
}
try {
  async function enter(nick, touch = false) {
    const p = await browser.newPage({
      viewport: touch ? { width: 844, height: 390 } : { width: 1200, height: 750 },
      hasTouch: touch,
    })
    p.setDefaultTimeout(20000)
    p.on('pageerror', (e) => errors.push(e.message))
    const frames = [],
      loot = []
    p.on('websocket', (ws) =>
      ws.on('framereceived', (e) => {
        const m = JSON.parse(e.payload)
        if (m.type === 'frame') frames.push(m)
        if (m.type === 'items') loot.push(m)
      }),
    )
    await p.goto('http://127.0.0.1:' + listener.address().port)
    await p.waitForSelector('#loading', { state: 'detached' })
    await p.evaluate(() => document.fonts.ready)
    await capture(p, touch ? 'menu-phone' : 'menu')
    await p.click('#server')
    await p.fill('#nick', nick)
    await capture(p, touch ? 'join-phone' : 'join')
    await p.click('#join')
    await p.waitForSelector('#roster')
    return { p, frames, loot }
  }
  const a = await enter('Nube')
  assert.match(await a.p.innerText('#ready'), /Faltan? 1/i)
  await capture(a.p, 'sala')
  const b = await enter('Sol', true)
  await Promise.all([a.p, b.p].map((p) => p.waitForSelector('#game')))
  await a.p.bringToFront()
  await a.p.mouse.move(820, 315)
  await a.p.mouse.down({ button: 'right' })
  await a.p.mouse.down({ button: 'left' })
  await a.p.waitForTimeout(600)
  await a.p.mouse.up({ button: 'left' })
  await a.p.mouse.up({ button: 'right' })
  assert.ok(a.frames.some((f) => f.self.guns[1].ammo < 15))
  assert.ok(b.frames.every((f) => f.self.guns[1].ammo === 15))
  // Solo en este proceso de pruebas se colocan los operadores a ambos lados de la isla.
  const match = game.room.match,
    box = match.loot.find((o) => o.kind === 'crate' && o.rare && o.x === 5775)
  const player = match.actors[0]
  Object.assign(match.actors[1], { x: 968, y: 4200 })
  Object.assign(player, { x: box.x - 30, y: box.y })
  const waitUntil = async (test) => {
    for (let i = 0; i < 60; i++) {
      if (test()) return
      await a.p.waitForTimeout(80)
    }
    assert.fail('Faltó la actualización de botín del servidor')
  }
  await waitUntil(() => a.loot.some((msg) => msg.added.some((o) => o.x === box.x && o.y === box.y)))
  await a.p.keyboard.press('e')
  await waitUntil(() => a.loot.some((msg) => msg.added.some((o) => o.kind === 'armor' && o.drop)))
  const armor = match.loot.find((o) => o.kind === 'armor' && o.drop)
  assert.ok(box.used && player.guns[0])
  Object.assign(player, { x: armor.x, y: armor.y })
  await waitUntil(() => a.frames.some((f) => f.self.armor > 66))
  assert.ok(!b.loot.some((msg) => msg.added.some((o) => o.drop)))
  assert.ok(b.frames.every((f) => f.self.armor < 34))
  await a.p.click('#pause')
  const when = a.frames.at(-1).time
  await a.p.waitForTimeout(320)
  assert.ok(a.frames.at(-1).time > when)
  await a.p.click('#resume')
  await b.p.bringToFront()
  await b.p.tap('#pause')
  await b.p.tap('#exit')
  await b.p.tap('#leave')
  await a.p.bringToFront()
  await a.p.waitForSelector('#skip')
  await a.p.click('#skip')
  await a.p.waitForSelector('#leave')
  assert.match(await a.p.innerText('#panel'), /isla es tuya/i)
  await a.p.click('#leave')
  await a.p.click('#stats')
  assert.equal(await a.p.evaluate(() => localStorage.getItem('frontline.7.stats')), null)
  await a.p.click('#serverStats')
  await a.p.click('#join')
  await a.p.waitForSelector('#statsOrigin')
  await capture(a.p, 'stats')
  assert.match(await a.p.innerText('#panel'), /1\s*Victorias/i)
  assert.deepEqual(errors, [])
  console.log(
    'Dos clientes · entrada, disparo independiente, caja y placa privadas, menú en vivo, abandono, victoria y estadísticas del servidor OK',
  )
} finally {
  await browser.close()
  game.close()
}
