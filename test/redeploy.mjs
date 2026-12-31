// Fuerza bajas reproducibles en la aplicación de desarrollo sin modificar el cliente distribuido.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  const capture = async (name) => {
    if (process.env.CAPTURE_DIR)
      await p.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.jpg', quality: 94 })
  }
  await p.goto(server.resolvedUrls.local[0])
  await p.evaluate(async () => {
    const { Match } = await import('/src/game/match.ts')
    const { hurt } = await import('/src/game/combat.ts')
    const { at } = await import('/src/game/dock.ts')
    const step = Match.prototype.step
    Match.prototype.step = function (i) {
      if (!window.m) {
        window.m = this
        for (const b of this.actors)
          if (b.id) {
            b.think = 1000
            b.pace = 0
            b.path = []
          }
        window.fall = () => {
          this.dom.points[0].owner = this.dom.points[1].owner = 1
          this.dom.points[2].owner = 2
          this.player.safeUntil = 0
          Object.assign(this.player, at(1125, 916))
          hurt(this, this.player, 1000, this.actors[1])
        }
      }
      if (window.freeze) return
      step.call(this, i)
    }
  })
  await p.tap('#tactical')
  await p.tap('#start')
  await p.waitForFunction(() => window.m)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(300)
  await capture('quay')
  await p.keyboard.press('m')
  await p.waitForTimeout(240)
  await capture('map')
  await p.keyboard.press('m')
  await p.evaluate(() => {
    window.fall()
    window.freeze = true
  })
  await p.waitForSelector('#redeploy')
  assert.ok(await p.isDisabled('#site3'))
  await p.keyboard.press('1')
  await p.waitForSelector('#site1[aria-pressed=true]')
  await capture('desktop')
  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [667, 375],
    [360, 640],
  ]) {
    await p.setViewportSize({ width, height })
    await p.tap('.flagPin[data-site="2"]')
    await p.waitForSelector('#site2[aria-pressed=true]')
    await capture('redeploy' + width)
    assert.ok(
      await p.evaluate(() => {
        const r = document.querySelector('#redeploy')
        return r.scrollHeight <= innerHeight + 1 && r.scrollWidth <= innerWidth + 1
      }),
    )
  }
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.tap('#site1')
  await p.evaluate(() => {
    window.freeze = false
  })
  await p.waitForSelector('#redeploy', { state: 'hidden' })
  assert.equal(await p.evaluate(() => m.player.spawnSector), 1)
  await capture('forward')
  await p.evaluate(() => {
    window.fall()
    window.freeze = true
  })
  await p.waitForSelector('#redeploy')
  await p.tap('#site1')
  await p.evaluate(() => {
    m.dom.points[0].owner = 2
    m.player.respawnAt = m.time + 0.5
    window.freeze = false
  })
  await p.waitForSelector('#site-1[aria-pressed=true]')
  await p.waitForSelector('#redeploy', { state: 'hidden' })
  assert.notEqual(await p.evaluate(() => m.player.spawnSector), 1)
  assert.deepEqual(errors, [])
  console.log(
    'Mapa, elección de sector, cuatro resoluciones móviles, reaparición y pérdida del sector OK',
  )
} finally {
  await browser.close()
  await server.close()
}
