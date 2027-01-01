import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { serve } from './host.mjs'
const { server, base } = await serve()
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
  for (const [width, height, touch] of [
    [1280, 720, false],
    [844, 390, true],
    [390, 844, true],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      serviceWorkers: 'block',
    })
    p.setDefaultTimeout(10000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    if (!touch) {
      await p.route('**/frontline.bin?*', (route) => route.fulfill({ body: 'partial', status: 200 }), {
        times: 1,
      })
      await p.goto(base)
      await p.click('#retry')
    } else await p.goto(base)
    await p.waitForSelector('#tactical')
    await p.evaluate(() => document.fonts.ready)
    // Probar los bordes tras alternar modos detecta solapamientos con el título.
    for (const [id, u, v] of [
      ['tactical', 0.5, 0.9],
      ['royale', 0.98, 0.5],
      ['tactical', 0.02, 0.5],
      ['royale', 0.5, 0.9],
      ['tactical', 0.5, 0.1],
    ]) {
      const el = p.locator('#' + id)
      const b = await el.boundingBox()
      const x = b.x + b.width * u,
        y = b.y + b.height * v
      assert.ok(
        await el.evaluate(
          (e, { x, y }) =>
            document.elementFromPoint(x, y) === e && getComputedStyle(e).cursor === 'pointer',
          { x, y },
        ),
      )
      if (touch) await p.touchscreen.tap(x, y)
      else await p.mouse.click(x, y)
      assert.equal(await el.getAttribute('aria-pressed'), 'true')
    }
    assert.match(await p.innerText('#location'), /Dominación/i)
    await capture(p, 'selector' + width)
    await p.click('#kitButton')
    await p.click('[data-gun="3"]')
    await p.click('[data-streak="4"]')
    assert.ok(await p.isDisabled('#saveKit'))
    await p.click('[data-streak="7"]')
    await capture(p, 'kit' + width)
    await p.click('#saveKit')
    await p.click('#configure')
    await p.selectOption('#teamSize', '6')
    await p.selectOption('#goal', '75')
    await p.click('#accept')
    await p.reload()
    await p.waitForSelector('#tactical[aria-pressed=true]')
    assert.match(await p.innerText('#kitButton'), /Cóndor/i)
    await p.click('#start')
    await p.waitForSelector('#game.tactical')
    if (!touch) await p.mouse.move(918, 350)
    await p.waitForTimeout(410)
    await capture(p, 'match' + width)
    if (touch) await p.tap('#standings')
    else await p.keyboard.down('Tab')
    await p.waitForSelector('#board tr.self')
    assert.equal(await p.locator('#board tbody tr').count(), 12)
    assert.match(await p.innerText('#board'), /Meta 75/i)
    await capture(p, 'board' + width)
    if (touch) await p.tap('#standings')
    else await p.keyboard.up('Tab')
    await p.waitForSelector('#board', { state: 'hidden' })
    await p.keyboard.press('m')
    await p.waitForTimeout(150)
    await capture(p, 'dock' + width)
    await p.keyboard.press('m')
    await p.click('#pause')
    await p.click('#exit')
    await p.click('#leave')
    await p.click('#royale')
    assert.match(await p.innerText('#location'), /Isla Bruma/i)
    await p.close()
    console.log('Dominación · ' + width + ' x ' + height + ' OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
