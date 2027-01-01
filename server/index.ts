import { resolve, dirname } from 'node:path'
import { createInterface } from 'node:readline'
import { readConfig } from './config'
import { createGame } from './server'
import { Control } from './control'
import { createPanel } from './admin'

const packaged = process.argv[1].endsWith('.cjs')
const folder = packaged ? dirname(resolve(process.argv[1])) : resolve(dirname(process.argv[1]), '..')
const file = resolve(process.argv[2] || resolve(folder, 'config.json'))
const config = readConfig(file)
if (config.database !== ':memory:') config.database = resolve(dirname(file), config.database)
const game = createGame(
  config,
  resolve(process.argv[3] || resolve(folder, 'dist')),
  process.env.FRONTLINE_PASSWORD,
)
const control = new Control(file, config, game.room, !!process.env.FRONTLINE_PASSWORD)
const port = process.env.FRONTLINE_ADMIN_PORT
const panel = port === 'off' ? undefined : createPanel(control, folder, packaged)
const terminal = createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: 'frontline > ',
})
let stopped = false
function stop() {
  if (stopped) return
  stopped = true
  terminal.close()
  process.stdin.destroy()
  panel?.server.close()
  panel?.server.closeAllConnections()
  game.close()
  console.log('Servidor detenido.')
}
function prompt() {
  if (process.stdin.isTTY && !stopped) terminal.prompt()
}
function panelLink() {
  if (!panel?.server.listening) return 'Panel desactivado o pendiente de inicio.'
  return 'Panel privado · No compartas este enlace\n' + panel.url()
}
let executing = false
game.room.onActivity = (text) => {
  if (stopped || executing) return
  if (process.stdout.isTTY) {
    process.stdout.clearLine(0)
    process.stdout.cursorTo(0)
  }
  console.log('[' + new Date().toTimeString().slice(0, 8) + '] ' + text)
  if (process.stdin.isTTY) terminal.prompt(true)
}
terminal.on('line', (line) => {
  const text = line.trim()
  if (text === 'salir') return stop()
  executing = true
  try {
    if (text === 'panel') console.log(panelLink())
    else if (text)
      console.log(
        control.command(text) +
          (text === 'ayuda'
            ? '\npanel              Enlace privado\nsalir              Detener el servidor'
            : ''),
      )
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'Orden no válida.')
  }
  executing = false
  prompt()
})
terminal.on('SIGINT', stop)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop)
game.server.on('error', (e) => {
  console.error('No se pudo iniciar el juego.', e.message)
  process.exitCode = 1
  stop()
})
game.server.listen(config.port, config.host, () => {
  const s = control.state()
  console.log('FRONTLINE  ' + s.version + '  //  SERVIDOR DEDICADO')
  console.log('Juego · ' + s.game)
  for (const url of s.lan) console.log('Red local · ' + url)
  console.log(control.command('estado'))
  console.log('Escribe ayuda para ver las órdenes o salir para detener el servidor.')
  if (!panel) return prompt()
  const preferred = Number(port ?? 3031)
  if (!Number.isInteger(preferred) || preferred < 0 || preferred > 65535) {
    console.error('FRONTLINE_ADMIN_PORT no válido. El panel está desactivado.')
    return prompt()
  }
  let retry = port === undefined
  panel.server.on('error', (e: NodeJS.ErrnoException) => {
    if (retry && e.code === 'EADDRINUSE') {
      retry = false
      panel.server.listen(0, '127.0.0.1')
      return
    }
    console.error('Panel no disponible.', e.message)
    prompt()
  })
  panel.server.on('listening', () => {
    if (process.stdout.isTTY) console.log(panelLink())
    else console.log('Panel local · escribe panel para consultar el enlace privado.')
    prompt()
  })
  panel.server.listen(preferred, '127.0.0.1')
})
