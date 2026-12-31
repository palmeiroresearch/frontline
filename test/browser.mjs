import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { serve } from './host.mjs'
const { base, server } = await serve()
const errors = []
const requests = []
let browser
try {
  browser = await chromium.launch({
    args: ['--autoplay-policy=document-user-activation-required'],
    executablePath:
      process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  })
  const capture = async (page, key) => {
    if (process.env.CAPTURE_DIR)
      await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + key + '.jpg', quality: 92 })
  }
  async function pageFor(width, height, hasTouch = false) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch })
    await page.addInitScript(() => {
      window.played = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.played.push({
          duration: Math.round(this.buffer.duration * 10) / 10,
          loop: this.loop,
          offset: args[1] || 0,
        })
        return start.apply(this, args)
      }
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (!r.url().startsWith(base) && !r.url().startsWith('data:')) requests.push(r.url().slice(0, 80))
    })
    await page.goto(base)
    await page.waitForSelector('#loading', { state: 'detached' })
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  const page = await pageFor(1440, 900)
  page.setDefaultTimeout(15000)
  await capture(page, 'principal')
  for (const id of ['arsenal', 'stats', 'controls', 'settings']) {
    await page.click('#' + id)
    assert.ok(await page.locator('#panel').isVisible())
    if (id === 'settings') {
      await page.fill('#music', '30')
      await page.fill('#buttons', '52')
      await page.fill('#steps', '63')
    }
    await page.keyboard.press('Escape')
  }
  await page.waitForSelector('#theme[aria-pressed=true]')
  await page.click('#theme')
  await page.waitForSelector('#theme[aria-pressed=false]')
  await page.click('#theme')
  await page.waitForSelector('#theme[aria-pressed=true]')
  await page.click('#sound')
  await page.waitForSelector('#theme[aria-pressed=false]')
  await page.click('#sound')
  await page.waitForSelector('#theme[aria-pressed=true]')
  assert.ok(await page.evaluate(() => played.some((s) => s.loop && s.duration === 48)))
  assert.ok(await page.evaluate(() => played.some((s) => s.duration === 9.5 && s.offset === 8)))
  await page.click('#configure')
  await page.selectOption('#count', '1')
  await page.uncheck('#flight')
  await page.click('#accept')
  await page.reload()
  assert.match(await page.innerText('#details'), /Entrenamiento/)
  await page.click('#settings')
  assert.equal(await page.inputValue('#music'), '30')
  assert.equal(await page.inputValue('#buttons'), '52')
  assert.equal(await page.inputValue('#steps'), '63')
  await capture(page, 'sonido')
  await page.click('#ok')
  await page.click('#start')
  assert.equal(await page.getAttribute('#theme', 'aria-pressed'), 'false')
  await page.waitForFunction(() => document.querySelector('#field').width > 1100)
  await page.keyboard.down('d')
  await page.waitForFunction(() => played.some((s) => !s.loop && s.duration === 9.5 && s.offset < 7.5))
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
  await page.waitForFunction(() => document.querySelector('#live')?.textContent.includes('PV'))
  const status = await page.innerText('#live')
  await page.waitForFunction((text) => document.querySelector('#live').textContent !== text, status)
  await page.click('#options')
  await page.selectOption('#weather', 'rain')
  await page.click('#ok')
  await page.click('#resume')
  await page.waitForTimeout(260)
  assert.ok(!(await page.isVisible('#panel')))
  await capture(page, 'combate')
  await page.mouse.move(760, 190)
  await page.keyboard.press('Digit6')
  await page.keyboard.press('KeyT')
  await page.waitForTimeout(150)
  await page.mouse.click(760, 190)
  await page.waitForFunction(() => played.filter((s) => s.duration === 3.1).length >= 7, null, {
    timeout: 15000,
  })
  assert.equal(await page.evaluate(() => played.filter((s) => s.duration === 5).length), 1)
  assert.equal(await page.evaluate(() => played.filter((s) => s.duration === 3.1).length), 7)
  await page.click('#pause')
  await page.click('#rescue')
  await page.waitForSelector('#skip')
  await page.waitForTimeout(3500)
  await capture(page, 'rescate')
  await page.click('#skip')
  assert.match(await page.innerText('#panel'), /práctica/i)
  await page.click('#leave')
  await page.click('#start')
  await page.click('#pause')
  await page.click('#exit')
  await page.click('#leave')
  await page.waitForSelector('#theme[aria-pressed=true]')
  await page.click('#configure')
  await page.selectOption('#count', '40')
  await page.check('#flight')
  await page.click('#accept')
  await page.click('#start')
  await page.waitForTimeout(480)
  await capture(page, 'vuelo')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => played.some((s) => s.loop && s.duration === 9.5))
  await page.keyboard.press('Space')
  await page.waitForFunction(() => played.some((s) => !s.loop && s.duration === 2.2))
  await page.waitForTimeout(800)
  assert.equal(await page.evaluate(() => played.filter((s) => s.duration === 2.2).length), 1)
  await page.close()
  const phone = await pageFor(390, 844, true)
  assert.equal(await phone.getAttribute('#theme', 'aria-pressed'), 'false')
  await phone.tap('#theme')
  await phone.waitForSelector('#theme[aria-pressed=true]', { timeout: 5000 })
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
  console.log(
    'Chromium · menú, música, pasos, ataque aéreo, teclado, ratón, táctil, ajustes, menús en vivo, extracción, vuelo, viento, paracaídas, mapa y recursos integrados OK',
  )
} finally {
  await browser?.close()
  server.close()
}
