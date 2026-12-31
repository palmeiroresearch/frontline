// Comprueba los puntos de entrada públicos y evita que la PWA enmascare un fallo de red.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
const origin = process.env.FRONTLINE_URL || 'https://frontline.palmeiromed.com'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 844, height: 390 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  const conditions = { offline: false, latency: 180, downloadThroughput: 64000, uploadThroughput: 32000 }
  await cdp.send('Network.emulateNetworkConditions', conditions)
  await page.goto(origin + '/ligero')
  await page.waitForFunction(() => document.getElementById('offline').textContent === 'Edición ligera')
  const metrics = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0]
    return { bytes: n.encodedBodySize, ms: Math.round(n.responseEnd) }
  })
  assert.ok(metrics.bytes > 0 && metrics.bytes < 500000)
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null)
  await page.tap('#start')
  await page.tap('[data-key=Space]')
  await page.waitForSelector('#touch[data-state=fall]', { state: 'attached' })
  await page.tap('[data-key=Space]')
  await page.waitForSelector('#touch[data-state=chute]', { state: 'attached' })
  console.log('Cliente ligero · 512 kbit/s, 180 ms de latencia ·', metrics)
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  })
  await page.goto(origin + '/')
  await page.waitForFunction(
    () =>
      navigator.serviceWorker.controller &&
      document.getElementById('offline').textContent === 'Listo sin red',
  )
  await page.goto(origin + '/prueba')
  await page.waitForFunction(() =>
    ['workers', 'pages', 'palmeiromed'].every((id) =>
      document.getElementById(id).innerText.includes('OK'),
    ),
  )
  const networkResponse = page.waitForResponse((r) => r.url().includes('/?prueba='))
  await page.tap('#check')
  assert.equal((await networkResponse).fromServiceWorker(), false)
  await page.waitForFunction(() => document.getElementById('full').innerText.includes('completo'))
  console.log(await page.innerText('ul'))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
