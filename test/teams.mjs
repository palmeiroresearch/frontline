import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { createGame } from '../server/server.ts'
import { configure } from '../server/config.ts'
const game = createGame(
  configure({
    mode: 'domination',
    capacity: 12,
    minHumans: 2,
    flight: false,
    countdown: 1,
    scoreLimit: 10,
    duration: 30,
    database: ':memory:',
  }),
  'dist',
)
const listener = game.server.listen(0, '127.0.0.1')
await once(listener, 'listening')
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const errors = []
try {
  async function join(nick, touch = false) {
    const p = await browser.newPage({
      viewport: touch ? { width: 844, height: 390 } : { width: 1200, height: 750 },
      hasTouch: touch,
    })
    p.setDefaultTimeout(18000)
    p.on('pageerror', (e) => errors.push(e.message))
    const frames = []
    p.on('websocket', (ws) =>
      ws.on('framereceived', (e) => {
        const m = JSON.parse(e.payload)
        if (m.type === 'frame') frames.push(m)
      }),
    )
    await p.goto('http://127.0.0.1:' + listener.address().port + '/#sala')
    await p.fill('#nick', nick)
    if (!touch) {
      await p.click('#serverKit')
      await p.click('[data-gun="2"]')
      await p.click('[data-streak="3"]')
      assert.ok(await p.isDisabled('#saveKit'))
      await p.click('[data-streak="7"]')
      await p.click('#saveKit')
    }
    await p.click('#join')
    await p.waitForSelector('#roster')
    assert.match(await p.innerText('#panel'), /Dominación/i)
    return { p, frames }
  }
  const a = await join('Sur'),
    b = await join('Norte', true)
  await Promise.all([a, b].map((c) => c.p.waitForSelector('#game.tactical')))
  assert.equal(a.frames.at(-1).self.guns[0].id, 2)
  assert.ok(a.frames.at(-1).self.kit.supports.includes(7))
  assert.equal(b.frames.at(-1).self.guns[0].id, 1)
  await b.p.tap('#standings')
  await b.p.waitForSelector('#board .self')
  assert.match(await b.p.innerText('#board .team2 .self'), /Norte/)
  await b.p.tap('#standings')
  await a.p.bringToFront()
  await a.p.keyboard.down('Tab')
  await a.p.waitForSelector('#board .self')
  assert.match(await a.p.innerText('#board .team1 .self'), /Sur/)
  assert.equal(await a.p.locator('#board tbody tr').count(), 12)
  await a.p.keyboard.up('Tab')
  // Una granada a los pies permite comprobar el ciclo real sin depender de la IA.
  await a.p.mouse.move(600, 375)
  await a.p.waitForTimeout(400)
  await a.p.keyboard.press('g')
  await a.p.mouse.click(600, 375, { delay: 90 })
  await a.p.waitForSelector('#redeploy', { timeout: 6500 })
  await a.p.keyboard.press('4')
  await a.p.waitForSelector('#site0[aria-pressed=true]')
  await a.p.waitForSelector('#redeploy', { state: 'hidden', timeout: 9500 })
  assert.ok(a.frames.some((f) => !f.self.hp && f.self.preference === 0))
  assert.equal(a.frames.at(-1).self.spawnSector, 0)
  assert.ok(a.frames.at(-1).self.hp)
  await a.p.keyboard.down('d')
  await a.p.waitForTimeout(1850)
  await a.p.keyboard.up('d')
  await a.p.waitForSelector('#again', { timeout: 55000 })
  assert.equal(await a.p.locator('#panel tbody tr').count(), 12)
  if (process.env.CAPTURE_DIR)
    await a.p.screenshot({ path: process.env.CAPTURE_DIR + '/final.jpg', quality: 90 })
  const final = a.frames.at(-1)
  assert.ok(final.finished && b.frames.at(-1).finished)
  assert.deepEqual(final.dom, b.frames.at(-1).dom)
  assert.ok(final.dom.scores[1] + final.dom.scores[2] > 0)
  assert.ok(final.standings.some((r) => r.captures))
  assert.ok(final.standings.some((r) => r.deaths))
  assert.equal(final.self.team, 1)
  assert.equal(b.frames.at(-1).self.team, 2)
  await a.p.click('#leave')
  assert.equal(await a.p.evaluate(() => localStorage.getItem('frontline.7.stats.domination')), null)
  await a.p.click('#stats')
  await a.p.click('#serverStats')
  await a.p.click('#join')
  await a.p.waitForSelector('#statsOrigin')
  const stats = await a.p.locator('#panel .cards article:first-child strong').allTextContents()
  assert.deepEqual(stats, ['0', '1'])
  assert.deepEqual(errors, [])
  console.log(
    'Dos clientes y diez bots · redespliegue, clasificación, resultado compartido, historial por modo OK',
    final.dom.scores,
  )
} finally {
  await browser.close()
  game.close()
}
