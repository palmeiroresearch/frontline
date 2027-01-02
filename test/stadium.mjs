// Comprobar la edición portátil sin red y la simulación remota desde el mismo cliente.
import { chromium } from 'playwright'
import { existsSync, readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { once } from 'node:events'
import { createGame } from '../server/server.ts'
import { configure } from '../server/config.ts'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
const game = createGame(configure({ database: ':memory:' }), 'build-server/dist')
const listener = game.server.listen(0, '127.0.0.1')
await once(listener, 'listening')
const errors = []
const base = 'http://127.0.0.1:' + listener.address().port
const capture = async (p, n) => {
  if (process.env.CAPTURE_DIR)
    await p.screenshot({ path: process.env.CAPTURE_DIR + '/' + n + '.jpg', quality: 94 })
}
try {
  for (const mode of ['offline', 'remote']) {
    const offline = mode === 'offline'
    const page = await browser.newPage({
      viewport: { width: offline ? 844 : 974, height: offline ? 390 : 578 },
      hasTouch: offline,
      offline,
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(45000)
    if (offline) await page.setContent(readFileSync('portable/3d.html', 'utf8'))
    else {
      await page.addInitScript(() =>
        localStorage.setItem('frontline.stadium.preferences', JSON.stringify({ shadows: 0, shake: 0 })),
      )
      await page.goto(base + '/3d?servidor')
    }
    await page.waitForSelector('[data-ready="yes"]', { state: 'attached' })
    await page.waitForTimeout(620)
    await capture(page, mode)
    if (offline) {
      await page.tap('#KeyQ')
      await page.waitForFunction(() => document.getElementById('gun').textContent === 'VÍBORA')
      await page.tap('#focus')
      assert.ok(await page.locator('#focus').evaluate((b) => b.classList.contains('pressed')))
      await page.tap('#fire')
      await page.waitForFunction(() => parseInt(document.querySelector('#stock b')?.textContent) < 15)
      await page.tap('#KeyR')
      await page.waitForSelector('#reloading')
      await page.tap('#config')
      await page.selectOption('#profile', '0')
      assert.equal(await page.inputValue('#shadows'), '0')
      await page.selectOption('#textures', '3')
      assert.equal(await page.inputValue('#profile'), '5')
    } else {
      await page.keyboard.press('q')
      await page.waitForFunction(() => document.getElementById('gun').textContent === 'VÍBORA')
      await page.keyboard.press('x')
      await page.waitForFunction(() => document.getElementById('bag').textContent.includes('HUMO ×1'))
      await page.click('#config')
      await page.selectOption('#elevation', '0')
      await page.selectOption('#tracking', '2')
      await page.selectOption('#cover', '2')
      await page.click('#apply')
      await page.waitForSelector('#panel', { state: 'hidden' })
      assert.equal(
        await page.evaluate(
          () => JSON.parse(localStorage.getItem('frontline.stadium.preferences')).cover,
        ),
        2,
      )
      assert.match(await page.innerText('#bag'), /HUMO ×1/)
      assert.equal(await page.innerText('#gun'), 'VÍBORA')
      await page.mouse.move(651, 254)
      await page.mouse.down({ button: 'right' })
      await page.mouse.down({ button: 'left' })
      await page.waitForFunction(() => parseInt(document.querySelector('#stock b')?.textContent) < 15)
      await page.mouse.up({ button: 'left' })
      await page.waitForFunction(
        () => document.querySelector('#sight').style.getPropertyValue('--gap') === '3px',
      )
      await page.mouse.up({ button: 'right' })
      // El servidor puede completar la recarga entre dos imágenes en una GPU lenta.
      const stock = await page.evaluate(() => document.querySelector('#stock').textContent)
      await page.keyboard.press('r')
      await page.waitForFunction(() => document.querySelector('#stock b')?.textContent === '15')
      assert.notEqual(await page.innerText('#stock'), stock)
      await page.waitForSelector('#score')
      await capture(page, 'smoke')
    }
    await page.close()
    console.log(mode + ' OK')
  }
  assert.deepEqual(errors, [])
} finally {
  game.close()
  await browser.close()
}
