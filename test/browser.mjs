import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
const html = await readFile(new URL('../dist/index.html', import.meta.url))
const server = createServer((_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.end(html)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:' + server.address().port
const errors = []
const requests = []
let browser
try {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  })
  const capture = async (page, key) => {
    if (process.env.CAPTURE_DIR)
      await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + key + '.jpg', quality: 92 })
  }
  async function pageFor(width, height, hasTouch = false) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (!r.url().startsWith(base) && !r.url().startsWith('data:')) requests.push(r.url().slice(0, 80))
    })
    await page.goto(base)
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  const page = await pageFor(1440, 900)
  page.setDefaultTimeout(6000)
  await capture(page, 'principal')
  for (const id of ['arsenal', 'stats', 'controls', 'settings']) {
    await page.click('#' + id)
    assert.ok(await page.locator('#panel').isVisible())
    await page.keyboard.press('Escape')
  }
  await page.click('#configure')
  await page.selectOption('#count', '1')
  await page.uncheck('#flight')
  await page.click('#accept')
  await page.reload()
  assert.match(await page.innerText('#details'), /Entrenamiento/)
  await page.click('#start')
  await page.waitForFunction(() => document.querySelector('#field').width > 1100)
  await page.keyboard.down('d')
  await page.waitForTimeout(300)
  await page.keyboard.up('d')
  await page.mouse.move(800, 350)
  await page.mouse.down()
  await page.waitForTimeout(320)
  await page.mouse.up()
  for (const key of ['r', 'g', 'Escape', 'm']) await page.keyboard.press(key)
  await page.waitForTimeout(170)
  await page.mouse.click(600, 320)
  await page.keyboard.press('m')
  await page.keyboard.press('Escape')
  await page.click('#options')
  await page.selectOption('#weather', 'rain')
  await page.click('#ok')
  await page.click('#resume')
  await page.waitForTimeout(260)
  assert.ok(!(await page.isVisible('#panel')))
  await capture(page, 'combate')
  await page.click('#pause')
  await page.click('#exit')
  await page.click('#leave')
  await page.click('#configure')
  await page.selectOption('#count', '40')
  await page.check('#flight')
  await page.click('#accept')
  await page.click('#start')
  await page.waitForTimeout(480)
  await capture(page, 'vuelo')
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  await page.close()
  const phone = await pageFor(390, 844, true)
  await phone.tap('#configure')
  await phone.selectOption('#count', '1')
  await phone.uncheck('#flight')
  await phone.tap('#accept')
  await phone.tap('#start')
  await phone.waitForSelector('#touch.ground', { state: 'attached' })
  await phone.waitForTimeout(220)
  await capture(phone, 'phoneGround')
  await phone.setViewportSize({ width: 844, height: 390 })
  await phone.waitForTimeout(220)
  await capture(phone, 'touch')
  await phone.tap('[data-key=KeyM]')
  await phone.waitForSelector('#touch.air', { state: 'attached' })
  await phone.tap('[data-key=KeyM]')
  await phone.tap('#pause')
  assert.ok(await phone.isVisible('#resume'))
  await phone.close()
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log('Chromium · teclado, ratón, táctil, ajustes, pausa, vuelo, mapa y recursos integrados OK')
} finally {
  await browser?.close()
  server.close()
}
