import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { serve } from './host.mjs'
const { server, base, files } = await serve()
const context = await chromium.launchPersistentContext('', {
  viewport: { width: 1100, height: 680 },
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const errors = []
try {
  context.on('weberror', (e) => errors.push(e.error().message))
  const page = await context.newPage()
  page.setDefaultTimeout(25000)
  const ready = async (p = page) =>
    p.waitForFunction(
      () =>
        navigator.serviceWorker?.controller &&
        document.querySelector('#offline')?.textContent.match(/Listo sin red|Sin conexión/),
    )
  await page.goto(base)
  await ready()
  const original = await page.getAttribute('meta[name=frontline-build]', 'content')
  assert.ok(files.get('index.html').toString().includes(original))
  const cache = await page.evaluate(async () =>
    Promise.all(
      (
        await (
          await caches.open((await caches.keys()).find((n) => n.startsWith('frontline-shell-')))
        ).keys()
      ).map((r) => new URL(r.url).pathname),
    ),
  )
  assert.equal(cache.length, 6)
  assert.ok(cache.includes('/frontline.bin'))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Page.enable')
  const install = await cdp.send('Page.getInstallabilityErrors')
  assert.deepEqual(install.installabilityErrors, [])
  console.log('Manifiesto, iconos e instalación válidos en Chromium ·', original)
  await page.click('#configure')
  await page.selectOption('#count', '1')
  await page.uncheck('#flight')
  await page.click('#accept')
  await context.setOffline(true)
  const offline = await context.newPage()
  offline.setDefaultTimeout(12000)
  const response = await offline.goto(base + '/?sin-red')
  assert.ok(response.fromServiceWorker())
  await ready(offline)
  await offline.click('#start')
  await offline.waitForFunction(() => document.querySelector('#field').width > 800)
  await offline.keyboard.press('Digit7')
  await offline.mouse.click(710, 310)
  await offline.waitForTimeout(2100)
  if (process.env.CAPTURE_DIR)
    await offline.screenshot({ path: process.env.CAPTURE_DIR + '/enjambre.jpg', quality: 93 })
  await offline.click('#pause')
  await offline.click('#rescue')
  await offline.waitForSelector('#again', { timeout: 17000 })
  await offline.click('#leave')
  await offline.click('#tactical')
  await offline.click('#start')
  await offline.keyboard.down('Tab')
  await offline.waitForSelector('#board .self')
  assert.equal(await offline.locator('#board tbody tr').count(), 12)
  await offline.keyboard.up('Tab')
  await offline.click('#pause')
  await offline.click('#exit')
  await offline.click('#leave')
  await offline.click('#royale')
  await offline.close()
  console.log('Arranque sin red, Dominación, enjambre y extracción completa OK')
  await context.setOffline(false)
  await page.bringToFront()
  await ready()
  if (!process.env.FRONTLINE_URL) {
    const publish = (from, to) => {
      for (const file of ['sw.js', 'index.html'])
        files.set(file, Buffer.from(files.get(file).toString().replaceAll(from, to)))
    }
    const next = 'abcdef0011223344'
    publish(original, next)
    await page.reload()
    await page.waitForFunction(
      (id) => document.querySelector('meta[name=frontline-build]')?.content === id,
      next,
    )
    await ready()
    await page.click('#start')
    const third = 'bbbbccccdddd0000'
    publish(next, third)
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForFunction(
      () => document.querySelector('#offline')?.textContent === 'Actualización lista',
    )
    assert.ok(await page.isVisible('#game'))
    await page.click('#pause')
    await page.click('#exit')
    await page.click('#leave')
    await page.waitForFunction(
      (id) => document.querySelector('meta[name=frontline-build]')?.content === id,
      third,
    )
    await ready()
    assert.match(await page.innerText('#details'), /Entrenamiento/)
    assert.deepEqual(await page.evaluate(() => caches.keys()), ['frontline-shell-' + third])
    console.log(
      'Actualización al abrir, actualización diferida durante la partida y limpieza de versiones OK',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await context.close()
  server.close()
}
