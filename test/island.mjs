// Visita las zonas de Bruma en la aplicación de desarrollo sin modificar el cliente distribuido.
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
  const p = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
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
    const { open } = await import('/src/game/inventory.ts')
    const { fire } = await import('/src/game/combat.ts')
    const { weapon } = await import('/src/game/rules.ts')
    Match.prototype.step = function () {
      this.events.length = 0
      if (!window.m) {
        window.m = this
        window.testEffects = () => {
          const a = this.player
          a.guns[0] = weapon(1)
          a.slot = 0
          this.event('blast', { x: a.x + 239, y: a.y - 61 }, 113)
          this.event('spark', { x: a.x + 101, y: a.y - 33 })
          fire(this, a)
        }
        window.testBox = () => {
          const a = this.player
          const box = this.loot.find(
            (o) =>
              o.kind === 'crate' &&
              o.rare &&
              !this.map.room(o) &&
              !this.map.block({ x: o.x - 37, y: o.y }, 13),
          )
          a.x = box.x - 37
          a.y = box.y
          open(this, a, box)
        }
      }
      if (window.job) {
        window.job()
        window.job = null
      }
    }
  })
  await p.waitForSelector('#configure')
  await p.evaluate(() => document.fonts.ready)
  await capture('inicio')
  await p.click('#configure')
  await p.selectOption('#count', '1')
  await p.uncheck('#flight')
  await p.click('#accept')
  await p.click('#start')
  await p.waitForFunction(() => window.m)
  await p.mouse.move(1020, 444)
  for (const [name, x, y] of [
    ['terminal', 1536, 4142],
    ['hospital', 3584, 5030],
    ['estadio', 6080, 4784],
    ['pista', 1120, 2670],
    ['vestuario', 5598, 4405],
    ['acceso', 1910, 4096],
  ]) {
    const blocked = await p.evaluate(
      ({ x, y }) => {
        const a = m.player
        Object.assign(a, { x, y, angle: -0.25 })
        m.time += 2
        return m.map.block(a)
      },
      { x, y },
    )
    assert.ok(!blocked, name)
    await p.waitForTimeout(215)
    await capture(name)
  }
  await p.keyboard.press('m')
  await p.waitForTimeout(280)
  await capture('isla')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(250)
  await capture('isla390')
  await p.setViewportSize({ width: 1600, height: 1000 })
  await p.keyboard.press('m')
  for (const [name, offset] of [
    ['testEffects', 0.056],
    ['testBox', 0.26],
  ]) {
    await p.evaluate((name) => {
      window.job = window[name]
    }, name)
    await p.waitForFunction(() => !window.job)
    await p.evaluate((offset) => {
      m.time += offset
    }, offset)
    await p.waitForTimeout(210)
    await capture(name)
  }
  assert.ok(await p.evaluate(() => m.loot.some((o) => o.drop) && m.player.guns[0].id > 0))
  await p.evaluate(async () => {
    const { launch } = await import('/src/game/combat.ts')
    Object.assign(m.player, { x: 6080, y: 4864 })
    m.selected = 2
    launch(m, { x: 5860, y: 4970 })
    m.selected = 7
    m.rotation = -Math.PI / 12
    launch(m, { x: 6130, y: 4765 })
    m.strikes[0].age = 4
    m.strikes[1].age = 1.04
    m.time += 4
  })
  await p.waitForTimeout(550)
  await capture('cortina')
  assert.deepEqual(errors, [])
  console.log('Terminal, hospital, estadio, aeródromo, mapa, partículas y botín OK')
} finally {
  await browser.close()
  await server.close()
}
