import './ui/style.css'
import { close, el, lobby, panel, pause, result, shopping } from './ui/lobby'
import { Controls } from './ui/input'
import { Match } from './game/match'
import { STEP, type Options } from './game/rules'
import { Renderer } from './view/renderer'
import { audio } from './view/sound'

const field = el('field') as HTMLCanvasElement
let view: Renderer,
  match: Match | undefined,
  map = false
let last = 0,
  accum = 0,
  fps = 60,
  request = 0
const controls = new Controls(
  field,
  action,
  () => map || match?.player.flight !== 'ground',
  (p) => view.pin(p),
)
function resume() {
  close()
  controls.clear()
  last = performance.now()
  accum = 0
  if (match) {
    match.shopping = false
    audio.scene('match')
  }
}
function leave() {
  cancelAnimationFrame(request)
  match = undefined
  audio.scene('menu')
  map = false
  resume()
  el('game').hidden = true
  el('lobby').hidden = false
}
function stop(options = false) {
  if (!match || match.finished || panel.open) return
  controls.clear()
  audio.scene('pause')
  pause(resume, leave, options)
}
function action(code: string) {
  if (panel.open) {
    if (code === 'KeyE' && match?.shopping) resume()
    return
  }
  if (!match) {
    if (code === 'KeyO') el('settings').click()
    return
  }
  if (code === 'KeyO') return stop(true)
  if (code === 'Escape') {
    if (map) {
      map = false
      return
    }
    if (match.selected < 0) return stop()
  }
  if (code === 'KeyM' && match.player.flight === 'ground') {
    map = !map
    controls.clear()
    return
  }
  if (map) return
  controls.keys.add(code)
  controls.input.actions.push(code)
}
function start(options: Options) {
  cancelAnimationFrame(request)
  match = new Match(options, Math.floor(Math.random() * 4294967296))
  view = new Renderer(field, match)
  map = false
  resume()
  el('lobby').hidden = true
  el('game').hidden = false
  ;(document.activeElement as HTMLElement)?.blur()
  request = requestAnimationFrame(loop)
}
function loop(now: number) {
  const m = match
  if (!m) return
  const dt = Math.max(0, Math.min(0.15, (now - last) / 1000))
  last = now
  if (!panel.open) {
    accum += dt
    fps += (1 / (dt || STEP) - fps) * 0.07
    while (accum >= STEP && !m.finished && !m.shopping) {
      const input = controls.frame()
      input.target = view.toWorld(controls.pointer)
      m.step(input)
      view.effects()
      audio.play(m)
      accum -= STEP
    }
    controls.update(m.player.flight, map, !!m.player.car)
    view.draw(controls.pointer, map, controls.input.ads, controls.touch, dt, Math.round(fps))
    if (m.shopping) {
      audio.scene('pause')
      shopping(m, resume)
    }
    if (m.finished) {
      audio.scene('pause')
      result(m, () => start(m.options), leave)
      return
    }
  }
  request = requestAnimationFrame(loop)
}
el('pause').onclick = () => stop()
window.addEventListener('blur', () => stop())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})
lobby(start)
audio.bindMenu()
