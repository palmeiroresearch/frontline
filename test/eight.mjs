import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
import { createGame } from '../server/server.ts'
import { configure } from '../server/config.ts'
const game = createGame(configure({ database: ':memory:' }), 'build-server/dist')
const server = game.server.listen(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
const address = 'http://127.0.0.1:' + server.address().port
const errors = []
try {
  for (const offline of [true, false]) {
    const p = await browser.newPage({
      viewport: offline ? { width: 844, height: 390 } : { width: 1024, height: 580 },
      hasTouch: offline,
      offline,
    })
    p.setDefaultTimeout(45000)
    p.on('pageerror', (e) => errors.push(e.message))
    if (offline)
      await p.route(address + '/3d*', (route) =>
        route.fulfill({ contentType: 'text/html', body: readFileSync('portable/3d.html') }),
      )
    await p.addInitScript(() =>
      localStorage.setItem(
        'frontline.stadium.preferences',
        JSON.stringify({ aa: 0, shadows: 0, scale: 1, adaptive: 0 }),
      ),
    )
    const ready = async () => p.waitForSelector('body[data-ready=yes]', { state: 'attached' })
    const click = (id) => (offline ? p.tap(id) : p.click(id))
    await p.goto(address + '/3d' + (offline ? '' : '?modo=dominacion&servidor'))
    await ready()
    if (offline) {
      await click('#swap')
      await p.waitForURL(/modo=dominacion/)
      await ready()
      await click('#kit')
      await p.selectOption('#total', '8')
      await p.selectOption('#primary', '2')
      await click('[data-id="6"]')
      await click('#saveKit')
      await p.waitForURL(/reserva=6/)
      await ready()
      assert.equal(await p.innerText('#gun'), 'LINCE')
    }
    const capture = async (name) => {
      if (process.env.CAPTURE_DIR)
        await p.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.jpg', quality: 93 })
    }
    await capture(offline ? 'movil-previa' : 'remoto-previa')
    await click('#launch')
    await p.waitForSelector('#score')
    await p.waitForSelector('#map')
    await click('#rank')
    const rows = p.locator('#standings section div')
    await rows.first().waitFor()
    assert.equal(await rows.count(), offline ? 10 : 26)
    await capture(offline ? 'movil-tabla' : 'remoto-tabla')
    await click('#rank')
    if (offline) {
      await click('#KeyC')
      await p.waitForSelector('#KeyC.pressed')
      await click('#Space')
      await p.waitForSelector('#KeyC.pressed', { state: 'detached' })
      await click('#KeyF')
      await p.waitForSelector('#KeyF[data-count="0"]', { state: 'attached' })
      assert.equal(await p.locator('#supports [data-code=Digit8]').count(), 1)
      await click('#fire')
      await p.waitForFunction(() => Number(document.querySelector('#stock b')?.textContent) < 40)
    } else {
      await p.keyboard.press('KeyG')
      await p.waitForSelector('#KeyG[data-count="0"]', { state: 'attached' })
      await p.keyboard.press('KeyP')
      await p.waitForFunction(() => document.getElementById('metrics').innerText.includes('FPS'))
      await p.keyboard.press('KeyQ')
      await p.waitForFunction(() => document.getElementById('gun').textContent === 'VÍBORA')
    }
    await capture(offline ? 'movil-darsena' : 'remoto-darsena')
    console.log(
      offline ? 'Dominación móvil sin red' : 'Dominación remota',
      await p.innerText('#gun'),
      await p.textContent('#metrics'),
    )
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  game.close()
}
