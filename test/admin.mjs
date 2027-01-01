// Ejecuta el binario distribuido con un perfil temporal y sin modificar las salas del anfitrión.
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'node:net'
import { chromium } from 'playwright'
import { WebSocket } from 'ws'

const tmp = mkdtempSync(join(tmpdir(), 'frontline-admin-'))
const file = join(tmp, 'test.json')
const free = createServer().listen(0, '127.0.0.1')
await once(free, 'listening')
const port = free.address().port
await new Promise((resolve) => free.close(resolve))
writeFileSync(file, JSON.stringify({ port, database: ':memory:', countdown: 12 }))
const child = spawn(
  process.execPath,
  [resolve(process.env.FRONTLINE_BUNDLE || 'build-server', 'frontline.cjs'), file],
  { cwd: tmp, env: { ...process.env, FRONTLINE_ADMIN_PORT: '0', FRONTLINE_PASSWORD: '' } },
)
const done = once(child, 'exit')
const game = 'http://127.0.0.1:' + port
let output = ''
child.stdout.on('data', (chunk) => (output += chunk))
child.stderr.on('data', (chunk) => console.error(chunk.toString().trim()))
const cli = (cmd) => child.stdin.write(cmd + '\n')
async function until(fn, what) {
  for (let n = 0; n < 180; n++) {
    const v = await fn()
    if (v) return v
    await new Promise((resolve) => setTimeout(resolve, 60))
  }
  throw Error('Tiempo agotado · ' + what)
}
let browser
const clients = []
try {
  await until(() => output.includes('Panel local'), 'arranque')
  cli('panel')
  const link = await until(
    () => output.match(/http:\/\/127\.0\.0\.1:\d+\/#[-_A-Za-z0-9]{43}/)?.[0],
    'enlace',
  )
  const { origin, hash } = new URL(link)
  const headers = { authorization: 'Bearer ' + hash.slice(1) }
  const status = async () => await (await fetch(origin + '/api/status', { headers })).json()
  assert.equal((await fetch(origin + '/api/status')).status, 401)
  assert.equal((await fetch(game + '/api/status', { headers })).status, 404)
  assert.equal((await fetch(game + '/panel.js')).status, 404)
  assert.equal(
    (
      await fetch(origin + '/api/command', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json', origin: game },
        body: '{"line":"cerrar"}',
      })
    ).status,
    403,
  )
  assert.equal((await status()).locked, false)
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  })
  const errors = []
  const p = await browser.newPage({ viewport: { width: 1380, height: 1030 } })
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.setDefaultTimeout(15000)
  const capture = async (name) => {
    await p.evaluate(() => document.fonts.ready)
    if (process.env.CAPTURE_DIR) await p.waitForSelector('#toast', { state: 'hidden' })
    if (process.env.CAPTURE_DIR)
      await p.screenshot({
        path: join(process.env.CAPTURE_DIR, name + '.jpg'),
        quality: 94,
        animations: 'disabled',
        fullPage: true,
      })
  }
  await p.goto(link)
  await p.waitForSelector('#app')
  assert.equal(p.url(), origin + '/')
  await p.reload()
  await p.waitForSelector('#app')
  await capture('home')
  await p.click('#manual')
  await p.waitForSelector('#phase:text("Inicio manual")')
  const protocol = (await status()).protocol
  const connect = async (name) => {
    const w = new WebSocket(game.replace('http:', 'ws:') + '/play', { origin: game })
    clients.push(w)
    const messages = []
    w.on('message', (d) => {
      const m = JSON.parse(d.toString())
      if (m.type !== 'frame') messages.push(m)
    })
    await once(w, 'open')
    w.send(JSON.stringify({ type: 'join', version: protocol, name, token: '' }))
    await until(() => messages.some((x) => x.type === 'room'), 'entrada')
    return messages
  }
  const first = await connect('Sierra')
  await connect('Valle')
  const player = await browser.newPage({ viewport: { width: 1080, height: 720 } })
  player.setDefaultTimeout(20000)
  player.on('pageerror', (e) => errors.push(e.message))
  await player.goto(game + '/#sala')
  await player.fill('#nick', 'Lince')
  await player.click('#join')
  await player.waitForSelector('#ready:has-text("Esperando al anfitrión")')
  await p.bringToFront()
  await p.waitForSelector('.player:nth-child(3)')
  await capture('panel')
  await p.click('nav [data-tab=settings]')
  await p.click('[data-preset=dominacion]')
  assert.equal(await p.getAttribute('[data-preset=dominacion]', 'data-selected'), 'true')
  await capture('settings')
  await p.click('#save')
  await p.waitForSelector('#mode:text("Dominación")')
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).capacity, 12)
  await until(() => first.some((x) => x.manual && x.mode === 'domination'), 'nuevo modo')
  await p.fill('#notice', 'Preparados para el despliegue')
  await p.press('#notice', 'Enter')
  await until(() => first.some((x) => x.notice === 'Preparados para el despliegue'), 'aviso')
  await player.waitForSelector('#hostNotice:has-text("Preparados para el despliegue")')
  assert.match(await player.innerText('#panel'), /dominación/i)
  await p.click('#lock')
  await p.waitForSelector('#lock:text("Abrir admisión")')
  await p.click('#start')
  await p.waitForSelector('#abort')
  await until(() => first.some((x) => x.type === 'start' && x.options.count === 12), 'ronda')
  await player.waitForSelector('#game.tactical')
  await p.waitForTimeout(1350)
  await capture('active')
  await p.setViewportSize({ width: 390, height: 844 })
  for (const id of ['room', 'settings', 'console']) {
    await p.click('nav [data-tab=' + id + ']')
    await capture('mobile-' + id)
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'ancho ' + id,
    )
  }
  await p.setViewportSize({ width: 1380, height: 1030 })
  await p.fill('#line', 'estado')
  await p.press('#line', 'Enter')
  await p.waitForSelector('#history:has-text("En juego")')
  await p.click('#help')
  await p.waitForSelector('#history:has-text("ajustar")')
  await capture('console')
  cli('perfil amigos')
  await until(async () => (await status()).pending, 'reglas en cola')
  assert.equal((await status()).active.mode, 'domination')
  await p.click('nav [data-tab=room]')
  await p.click('.player:nth-child(2) button')
  await p.click('dialog [value=yes]')
  await until(async () => (await status()).players[1].status === 'out', 'expulsión')
  await p.click('#abort')
  await p.click('dialog [value=yes]')
  await until(async () => (await status()).active.mode === 'royale', 'anulación')
  await player.waitForSelector('#notice:has-text("anuló la ronda")')
  const last = await status()
  assert.equal(last.active.minHumans, 3)
  assert.equal(last.players.length, 0)
  assert.equal(last.pending, false)
  assert.equal(last.locked, true)
  assert.deepEqual(errors, [])
  console.log(
    'Paquete desde otra carpeta, terminal y panel, privacidad, perfiles, tres clientes, avisos, inicio, expulsión y anulación OK',
  )
} finally {
  for (const w of clients) w.terminate()
  await browser?.close()
  if (child.exitCode === null) cli('salir')
  const timer = setTimeout(() => child.kill('SIGKILL'), 5000)
  const [code] = await done
  clearTimeout(timer)
  rmSync(tmp, { recursive: true, force: true })
  assert.equal(code, 0)
}
