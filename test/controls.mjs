import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'

// Inspecciona entradas y resultados reales sin añadir una consola de pruebas al juego.
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const failed = []
async function open(hasTouch, flight = false) {
  const page = await browser.newPage({
    viewport: hasTouch ? { width: 844, height: 390 } : { width: 1100, height: 680 },
    hasTouch,
  })
  page.on('pageerror', (e) => failed.push(e.message))
  await page.addInitScript(
    (flight) =>
      localStorage.setItem('frontline.7.options', JSON.stringify({ flight, count: 1, sound: false })),
    flight,
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(async () => {
    const { Match } = await import('/src/game/match.ts')
    const original = Match.prototype.step
    Match.prototype.step = function (i) {
      original.call(this, i)
      const a = this.player
      window.frameData = {
        x: a.x,
        y: a.y,
        dx: i.x,
        dy: i.y,
        run: i.run,
        fire: i.fire,
        ads: i.ads,
        reload: a.current.reload,
        ammo: a.current.ammo,
        flight: a.flight,
        t: this.time,
      }
    }
  })
  if (hasTouch) await page.tap('#start')
  else await page.click('#start')
  await page.waitForFunction(() => window.frameData)
  return page
}
const read = (p) => p.evaluate(() => frameData)
function check(ok, reason) {
  console.log(ok ? 'OK' : 'FALLO', reason)
  if (!ok) failed.push(reason)
}
async function fingers(p) {
  const cdp = await p.context().newCDPSession(p)
  return async (type, ...touchPoints) => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await p.waitForTimeout(125)
  }
}
const left = { id: 1, x: 120, y: 240 },
  move = { ...left, y: 304 },
  right = { id: 2, x: 630, y: 217 },
  aim = { ...right, x: 705 }
try {
  const pc = await open(false)
  await pc.mouse.move(792, 332)
  const mouse = pc.mouse
  await mouse.down({ button: 'right' })
  await pc.waitForTimeout(130)
  check((await read(pc)).ads, 'Afinar con el derecho')
  await mouse.down({ button: 'left' })
  await pc.waitForTimeout(185)
  let state = await read(pc)
  check(state.ads && state.ammo < 15 && state.fire, 'Disparar manteniendo puntería')
  await mouse.up({ button: 'left' })
  await pc.waitForTimeout(330)
  state = await read(pc)
  check(state.ads && !state.fire, 'Soltar el izquierdo conserva puntería')
  await mouse.down({ button: 'left' })
  await pc.waitForTimeout(140)
  await mouse.up({ button: 'right' })
  await pc.waitForTimeout(130)
  const hip = await read(pc)
  check(!hip.ads && hip.fire && hip.ammo < state.ammo, 'Soltar el derecho mantiene disparo')
  await mouse.up({ button: 'left' })
  await pc.waitForTimeout(160)
  state = await read(pc)
  check(!state.ads && !state.fire, 'Soltar ambos detiene disparo y puntería')
  await mouse.down({ button: 'left' })
  await mouse.down({ button: 'right' })
  await pc.waitForTimeout(130)
  state = await read(pc)
  check(state.ads && state.fire, 'Afinar después de empezar a disparar')
  await mouse.up({ button: 'left' })
  await mouse.up({ button: 'right' })
  await pc.close()

  const phone = await open(true),
    send = await fingers(phone)
  const y = (await read(phone)).y
  await send('touchStart', left)
  await send('touchMove', move)
  check((await read(phone)).y > y, 'Movimiento desde el primer gesto')
  await send('touchStart', move, right)
  await send('touchMove', move, aim)
  const both = await read(phone)
  check(both.dy > 0.9 && both.fire && both.ammo < 15, 'Dos pulgares simultáneos')
  await send('touchEnd', aim)
  const pos = await phone.locator('[data-key=KeyR]').boundingBox()
  const reload = { id: 3, x: pos.x + 12, y: pos.y + 10 }
  await send('touchStart', move, reload)
  await send('touchEnd', reload)
  const after = await read(phone)
  check(
    after.dy > 0.9 && !after.fire && after.y >= both.y && after.reload > 0,
    'Recargar sin soltar movimiento',
  )
  await send('touchEnd')
  await phone.tap('[data-key=KeyG]')
  await send('touchStart', left)
  await send('touchMove', { ...left, y: 170 })
  check((await read(phone)).dy < -0.9, 'Recuperar el stick tras usar otro botón')
  await send('touchCancel')
  const end = await read(phone)
  check(!end.fire && !end.dx && !end.dy && !end.run, 'Cancelar gesto despeja los controles')
  await phone.tap('[data-key=KeyM]')
  await phone.waitForSelector('#touch.air', { state: 'attached' })
  await phone.tap('[data-key=KeyM]')
  await phone.waitForSelector('#touch.ground', { state: 'attached' })
  await send('touchStart', left)
  await send('touchMove', move)
  check((await read(phone)).dy > 0.9, 'Moverse al volver del mapa')
  await send('touchEnd')
  await phone.close()

  const air = await open(true, true),
    fly = await fingers(air)
  await air.tap('[data-key=Space]')
  await air.waitForFunction(() => frameData.flight === 'fall')
  await fly('touchStart', left)
  await fly('touchMove', move)
  check((await read(air)).dy > 0.9, 'Dirigir caída inmediatamente después de saltar')
  await fly('touchEnd')
  await air.tap('[data-key=Space]')
  await air.waitForFunction(() => frameData.flight === 'chute')
  await fly('touchStart', left)
  await fly('touchMove', move)
  check((await read(air)).dy > 0.9, 'Dirigir paracaídas al abrirlo')
  await air.waitForFunction(() => frameData.flight === 'ground', null, { timeout: 32000 })
  check((await read(air)).dy > 0.9, 'Conservar el gesto hasta tocar tierra')
  await fly('touchEnd')
  await fly('touchStart', left)
  await fly('touchMove', move)
  check((await read(air)).dy > 0.9, 'Movimiento al aterrizar sin abrir el menú')
  await fly('touchEnd')
  await air.close()
  assert.deepEqual(failed, [])
} finally {
  await browser.close()
  await server.close()
}
