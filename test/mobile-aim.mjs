import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 844, height: 390 },
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() =>
    localStorage.setItem(
      'frontline.stadium.preferences',
      JSON.stringify({ scale: 0, shadows: 0, adaptive: 0, shake: 0 }),
    ),
  )
  const url = process.env.GAME_URL || 'http://127.0.0.1:5173/3d'
  if (!process.env.GAME_URL)
    await p.route(url, (r) =>
      r.fulfill({ body: readFileSync('portable/3d.html'), contentType: 'text/html' }),
    )
  await p.goto(url)
  await p.waitForSelector('[data-ready="yes"]', { state: 'attached' })
  if (await p.locator('body.dock').count()) await p.tap('#launch')
  const c = await p.context().newCDPSession(p)
  const send = async (type, ...touchPoints) => {
    await c.send('Input.dispatchTouchEvent', { type, touchPoints })
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
  }
  const aim = () =>
    p.locator('#sight').evaluate((e) => {
      const t = new DOMMatrix(e.style.transform)
      return [t.e, t.f]
    })
  const bounds = await p.locator('#fire').boundingBox()
  const fire = {
    x: Math.round(bounds.x + bounds.width / 2),
    y: Math.round(bounds.y + bounds.height / 2),
    id: 3,
  }
  const right = { x: 575, y: 106, id: 2 },
    left = { x: 164, y: 226, id: 1 }
  const move = { ...left, y: 168 }
  await send('touchStart', left)
  await send('touchMove', move)
  await send('touchStart', move, right)
  const start = await aim()
  await send('touchEnd', right)
  await send('touchStart', move, fire)
  await send('touchMove', move, { ...fire, x: fire.x + 7 })
  const held = await aim()
  console.log('Objetivo inicial', start, 'al pulsar y deslizar 7px', held)
  assert.deepEqual(held, start)
  await send('touchMove', move, { ...fire, x: fire.x + 19 })
  const slide = await aim()
  assert.ok(slide[0] > start[0] && slide[0] < start[0] + 44 && slide[1] === start[1])
  await send('touchEnd', fire)
  assert.deepEqual(await aim(), slide)
  await send('touchStart', move, right)
  await send('touchStart', move, right, fire)
  await send('touchMove', move, right, { ...fire, y: fire.y - 18 })
  assert.deepEqual(await aim(), start)
  await send('touchMove', move, { ...right, x: right.x - 15 }, { ...fire, y: fire.y - 18 })
  const changed = await aim()
  assert.ok(changed[0] < start[0])
  await send('touchEnd', right)
  await send('touchMove', move, { ...fire, y: fire.y - 20 })
  assert.deepEqual(await aim(), changed)
  await send('touchCancel')
  assert.deepEqual(await aim(), changed)
  assert.ok(await p.locator('#fire').evaluate((e) => !e.classList.contains('pressed')))
  assert.ok(Number(await p.locator('#stock b').textContent()) < 30)
  assert.deepEqual(errors, [])
  console.log('Gatillo, arrastre, palanca, tres contactos y cancelación OK')
} finally {
  await browser.close()
}
