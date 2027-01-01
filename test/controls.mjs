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
async function open(hasTouch, flight = false, shop = false) {
  const page = await browser.newPage({
    viewport: hasTouch ? { width: 844, height: 390 } : { width: 1100, height: 680 },
    hasTouch,
  })
  page.on('pageerror', (e) => failed.push(e.message))
  await page.addInitScript(
    ({ flight, shop }) =>
      localStorage.setItem(
        'frontline.7.options',
        JSON.stringify({ flight, count: shop ? 10 : 1, sound: false }),
      ),
    { flight, shop },
  )
  page.setDefaultTimeout(20000)
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(async (shop) => {
    const { Match } = await import('/src/game/match.ts')
    const original = Match.prototype.step
    Match.prototype.step = function (i) {
      if (shop && !window.room) {
        window.room = this
        Object.assign(this.player, { x: 5560, y: 4784, cash: 20000, safeUntil: 360 })
      }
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
        angle: a.angle,
        rotation: this.rotation,
        selected: this.selected,
        screen: this.strikes.some((s) => s.kind === 7),
        reload: a.current.reload,
        ammo: a.current.ammo,
        flight: a.flight,
        t: this.time,
      }
    }
  }, shop)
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
const left = { id: 1, x: 110, y: 240 },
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
  const capture = async (name) => {
    if (process.env.CAPTURE_DIR)
      await phone.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.jpg', quality: 93 })
  }
  const finger = async (key, id) => {
    const r = await phone.locator('#touch [data-key=' + key + ']').boundingBox()
    assert.ok(r, key)
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }
  }
  await capture('mandos')
  const y = (await read(phone)).y
  await send('touchStart', left)
  const still = await read(phone)
  check(!still.dx && !still.dy && still.y === y, 'La palanca flotante empieza en reposo')
  await send('touchMove', move)
  check((await read(phone)).y > y, 'Movimiento desde el primer gesto')
  await send('touchStart', move, right)
  await send('touchMove', move, aim)
  const look = await read(phone)
  check(
    look.dy > 0.9 && !look.fire && look.ammo === 15,
    'Movimiento y puntería sin disparo involuntario',
  )
  const trigger = await finger('AltFire', 4)
  await send('touchStart', move, aim, trigger)
  const both = await read(phone)
  check(both.dy > 0.9 && both.fire && both.ammo < 15, 'Mover, apuntar y disparar con tres contactos')
  await send('touchEnd', trigger)
  await send('touchEnd', aim)
  const fire = await finger('Fire', 5)
  await send('touchStart', move, fire)
  await send('touchMove', move, { ...fire, y: fire.y - 65 })
  const shoot = await read(phone)
  check(
    shoot.dy > 0.9 && shoot.fire && shoot.angle < -1.4,
    'Dos pulgares y corrección durante el disparo',
  )
  await send('touchEnd', fire)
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
  await phone.tap('[data-key=Escape]')
  await phone.tap('[data-key=Aim]')
  await phone.waitForFunction(() => frameData.ads)
  await send('touchStart', fire)
  check((await read(phone)).ads && (await read(phone)).fire, 'Mira y disparo simultáneos')
  await send('touchCancel')
  check(!(await read(phone)).fire, 'Cancelar libera el gatillo')
  await phone.tap('[data-key=Aim]')
  await phone.tap('[data-key=Digit8]')
  await phone.waitForFunction(() => frameData.selected === 7)
  await phone.tap('[data-key=KeyT]')
  await phone.waitForFunction(() => frameData.rotation > 0)
  await send('touchStart', right)
  await send('touchMove', { ...right, y: 154, x: 623 })
  await send('touchEnd')
  check(!(await read(phone)).screen, 'Apuntar la cortina no la gasta')
  await capture('girar')
  await phone.tap('[data-key=Fire]')
  await phone.waitForFunction(() => frameData.screen && frameData.selected === -1)
  await phone.waitForTimeout(2500)
  await capture('velo')
  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [667, 375],
    [568, 320],
    [844, 390],
  ]) {
    await phone.setViewportSize({ width, height })
    await phone.waitForTimeout(240)
    await capture('tactil' + width)
    const overlaps = await phone.evaluate(() =>
      Array.from(document.querySelectorAll('#touch button,#pause'))
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.width > 0 && !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
        })
        .map((el) => el.dataset.key || el.id),
    )
    check(!overlaps.length, 'Acceso a todos los controles ' + width + ' / ' + overlaps)
  }
  await phone.tap('#pause')
  await phone.tap('#options')
  await phone.tap('#dragFire')
  await phone.tap('#secondTrigger')
  await phone.tap('#layout')
  await capture('layout')
  const pad = await phone.locator('#touchPreview .mainFire').boundingBox()
  const finger6 = { id: 6, x: pad.x + pad.width / 2, y: pad.y + pad.height / 2 }
  await send('touchStart', finger6)
  await send('touchMove', { ...finger6, x: 611, y: 166 })
  await send('touchEnd')
  await phone.tap('.layoutMenu button:last-child')
  await phone.tap('#ok')
  await phone.tap('#resume')
  await phone.waitForTimeout(320)
  const changed = await finger('Fire', 6)
  check(Math.abs(changed.x - 611) < 3 && Math.abs(changed.y - 166) < 3, 'Recolocar y guardar un botón')
  check(!(await phone.isVisible('#touch .altFire')), 'Desactivar el segundo gatillo')
  await send('touchStart', right)
  await send('touchMove', aim)
  check((await read(phone)).fire, 'Disparo al arrastrar opcional')
  await send('touchEnd')
  check(!(await read(phone)).fire, 'Soltar el gesto de disparo opcional')
  await phone.setViewportSize({ width: 390, height: 844 })
  await phone.waitForTimeout(240)
  check((await finger('Fire', 6)).y > 490, 'El perfil vertical sigue independiente')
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
  const br = await open(true, false, true)
  await br.tap('#touch [data-key=KeyE]')
  await br.tap('#buy3')
  await br.tap('#buy5')
  await br.tap('#exchange button:nth-child(2)')
  await br.tap('#buy14')
  await br.waitForFunction(() => room.player.belt.join(',') === '3,7')
  await br.tap('#end')
  // Los bots también abren cofres. Buscar el ataque descartado por su tipo y origen.
  await br.waitForFunction(() => {
    const drop = room.loot.find((o) => o.support === 5 && o.drop?.x === 5560 && o.drop.y === 4784)
    if (!drop || room.time - drop.drop.at < 0.5) return false
    Object.assign(room.player, { x: drop.x, y: drop.y })
    return true
  })
  await br.tap('#touch [data-key=KeyZ]')
  await br.waitForFunction(() => room.player.belt.join(',') === '7,3')
  if (process.env.CAPTURE_DIR)
    await br.screenshot({ path: process.env.CAPTURE_DIR + '/recoger.jpg', quality: 94 })
  await br.tap('#touch [data-key=KeyE]')
  await br.waitForFunction(() => room.player.belt.join(',') === '3,5')
  check(
    await br.evaluate(() => room.loot.some((o) => o.support === 7 && Math.abs(o.drop?.x - 5560) < 50)),
    'Cambiar de ranura y recuperar el ataque aéreo desde el suelo',
  )
  await br.close()
  assert.deepEqual(failed, [])
} finally {
  await browser.close()
  await server.close()
}
