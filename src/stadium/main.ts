import './style.css'
import { Effects } from './sound'
import { Sandbox } from './session'
import { View } from './view'
import { Input } from './input'
import { get, settings, fps } from './options'
import { hud } from './hud'
async function main() {
  const dialog = settings()
  const effects = new Effects()
  const game = new Sandbox()
  try {
    await game.connect()
  } catch {
    return
  }
  const view = new View(get('world') as HTMLCanvasElement)
  const input = new Input(view, dialog)
  let last = 0,
    frames = 0,
    start = 0
  view.focus(game.frame, false, input.cursor, 0)
  function tick(now: number) {
    requestAnimationFrame(tick)
    const target = fps()
    if (last && now - last < 1000 / target - 0.8) return
    const dt = last ? Math.min(0.18, (now - last) / 1000) : 0
    last = now
    game.update(now, dt, input)
    const f = game.frame
    view.focus(f, input.state.ads, input.cursor, dt)
    view.draw(f)
    hud(f, input.state.ads)
    effects.update(f)
    frames++
    if (now - start > 2400) {
      if (start) view.tune((frames * 1000) / (now - start), Math.min(target, 55))
      start = now
      frames = 0
    }
    if (!document.body.dataset.ready) {
      get('loading').hidden = true
      document.body.dataset.ready = 'yes'
    }
  }
  requestAnimationFrame(tick)
}
main().catch((e) => {
  console.error(e)
  get('status').innerHTML = 'Este prototipo necesita WebGL 2. <a href="/">Abrir Frontline 7.11</a>'
})
