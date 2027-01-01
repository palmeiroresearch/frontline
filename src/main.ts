import { Redeploy } from './ui/redeploy'
import { rankings } from './ui/scoreboard'
import { lightCover } from './ui/light'
import { online } from './ui/online'
import type { Connection } from './net/client'
import './ui/style.css'
import {
  close,
  el,
  lobby,
  panel,
  gameMenu,
  result,
  recordResult,
  shopping,
  prefs,
  liveStatus,
} from './ui/lobby'
import { Controls } from './ui/input'
import { Match } from './game/match'
import { idle } from './game/model'
import { STEP, type Options } from './game/rules'
import { Renderer } from './view/renderer'
import { Extraction } from './view/extraction'
import { audio } from './view/sound'
import { installApp } from './ui/install'

const field = el('field') as HTMLCanvasElement
let connection: Connection | undefined,
  nextInput = 0
let view: Renderer,
  match: Match | undefined,
  map = false,
  extraction: Extraction | undefined
let last = 0,
  accum = 0,
  fps = 60,
  request = 0,
  nextStatus = 0
const controls = new Controls(
  field,
  action,
  () => map || match?.player.flight === 'plane',
  (p) => view.pin(p),
)
const neutral = idle(),
  redeploy = new Redeploy(() => menu())
const board = el('board'),
  podium = el('standings')
let boardUpdate = 0,
  lastTable = ''
function toggleBoard(open = false) {
  board.hidden = !open
  podium.setAttribute('aria-expanded', String(open))
  if (open) {
    boardUpdate = 0
    board.scrollTop = 0
  }
}
podium.onclick = () => toggleBoard(board.hidden)
window.addEventListener('keydown', (e) => {
  if (match?.dom && !match.finished && !panel.open && e.code === 'Tab') {
    e.preventDefault()
    if (!e.repeat) toggleBoard(true)
  }
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') toggleBoard()
})
window.addEventListener('blur', () => toggleBoard())

function resume() {
  toggleBoard()
  close()
  controls.clear()
  if (match?.shopping) {
    connection?.exitShop()
    match.shopping = false
  }
}
function leave() {
  connection?.close()
  connection = undefined
  cancelAnimationFrame(request)
  redeploy.hide()
  match = undefined
  extraction = undefined
  audio.scene('menu')
  map = false
  resume()
  el('game').hidden = true
  el('lobby').hidden = false
  updates.returned()
}
function menu(options = false) {
  if (!match || match.finished || panel.open || extraction) return
  controls.clear()
  nextStatus = 0
  toggleBoard()
  gameMenu(
    resume,
    leave,
    options,
    match.training && !connection && match.player.flight === 'ground' ? beginRescue : undefined,
  )
}
function action(code: string) {
  if (panel.open) {
    if (code === 'KeyE' && match?.shopping) resume()
    return
  }
  if (extraction) {
    if (code === 'Escape' || code === 'Space') finish()
    return
  }
  if (!match) {
    if (code === 'KeyO') el('settings').click()
    return
  }
  if (code === 'Tab') return
  if (code === 'Escape' && !board.hidden) return toggleBoard()
  if (code === 'KeyO') return menu(true)
  if (code === 'Escape') {
    if (map) {
      map = false
      return
    }
    if (match.selected < 0) return menu()
  }
  if (match.dom && !match.player.hp) return redeploy.key(code)
  if (code === 'KeyM' && match.player.flight === 'ground') {
    map = !map
    controls.clear()
    return
  }
  if (map) return
  if (['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ShiftLeft', 'ShiftRight'].includes(code)) {
    controls.keys.add(code)
    return
  }
  controls.input.actions.push(code)
}
function start(options: Options) {
  enter(new Match(options, Math.floor(Math.random() * 4294967296), 1, false, [prefs.kit]))
}
function enter(session: Match, client?: Connection) {
  cancelAnimationFrame(request)
  connection = client
  nextInput = 0
  redeploy.hide()
  match = session
  podium.hidden = !match.dom
  el('game').classList.toggle('tactical', !!match.dom)
  view = new Renderer(field, match)
  map = false
  resume()
  audio.scene('match')
  el('lobby').hidden = true
  el('game').hidden = false
  controls.update(match.player.flight, false, false)
  el('game').classList.remove('extracting')
  el('skip').hidden = true
  ;(document.activeElement as HTMLElement)?.blur()
  last = performance.now()
  accum = 0
  request = requestAnimationFrame(loop)
}
function beginRescue() {
  if (!match || extraction) return
  resume()
  map = false
  extraction = new Extraction(match, view.floor)
  el('game').classList.add('extracting')
  el('skip').hidden = false
  audio.rescue()
}
function finish() {
  const m = match
  if (!m) return
  cancelAnimationFrame(request)
  extraction = undefined
  el('skip').hidden = true
  resume()
  audio.scene('result')
  redeploy.hide()
  result(
    m,
    () => {
      if (m.online) {
        leave()
        openOnline()
      } else start(m.options)
    },
    leave,
  )
}
function loop(now: number) {
  const m = match
  if (!m) return
  const dt = Math.max(0, Math.min(0.15, (now - last) / 1000))
  last = now
  if (extraction) {
    if (extraction.draw(field, now)) return finish()
  } else {
    if (!connection) accum += dt
    fps += (1 / (dt || STEP) - fps) * 0.07
    // Un panel consume la entrada local. El reloj y los demás actores siguen en marcha.
    const blocked = () => panel.open || m.shopping || map || redeploy.active || (!!m.dom && !m.player.hp)
    if (connection) {
      connection.draw(dt)
      if (now >= nextInput && !m.finished) {
        const input = blocked() ? neutral : controls.frame()
        input.target = view.toWorld(controls.pointer)
        connection.input(input)
        nextInput = now + 30
      }
      view.effects()
      audio.play(m)
      m.events.length = 0
    }
    while (!connection && accum >= STEP && !m.finished) {
      const input = blocked() ? neutral : controls.frame()
      input.target = view.toWorld(controls.pointer)
      m.step(input)
      view.effects()
      audio.play(m)
      accum -= STEP
    }
    if (m.dom && !m.player.hp && !m.finished) {
      if (!redeploy.active) {
        map = false
        controls.clear()
        toggleBoard()
      }
      redeploy.update(m, connection, view.radar, now)
    } else {
      if (redeploy.active) {
        redeploy.hide()
        controls.clear()
        view.recenter()
      }
      controls.update(m.player.flight, map, !!m.player.car)
      view.draw(controls.pointer, map, controls.input.ads, controls.touch, dt, Math.round(fps))
    }
    if (!board.hidden && m.dom && now >= boardUpdate) {
      const html = rankings(m)
      if (html !== lastTable) board.innerHTML = lastTable = html
      boardUpdate = now + 200
    }
    if (m.finished) {
      recordResult(m)
      if (!m.training && !m.dom && m.player.hp > 0) beginRescue()
      else return finish()
    } else if (m.shopping && !panel.open) {
      controls.clear()
      nextStatus = 0
      shopping(m, resume, connection ? (id, slot) => connection?.buy(id, slot) : undefined)
    }
    if (panel.open && now >= nextStatus) {
      liveStatus(m)
      nextStatus = now + 150
    }
  }
  request = requestAnimationFrame(loop)
}
el('pause').onclick = () => menu()
el('skip').onclick = finish
window.addEventListener('blur', () => controls.clear())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) controls.clear()
})
lobby(start, () => openOnline('', true))
const openOnline = online((client, m) => enter(m, client), leave)
if (import.meta.env.MODE === 'lite') lightCover()
audio.bindMenu()
const updates = installApp(() => !match)
window.dispatchEvent(new Event('frontline:ready'))
