import { auto, respawnDelay, sectorOpen, selectSector } from '../game/deployment'
import { bases, dock, quay, sectors } from '../game/dock'
import { teams } from '../game/domination'
import type { Match } from '../game/match'
import type { Connection } from '../net/client'
import { circle, line, rect, timer } from '../view/draw'
import { el } from './lobby'
import './redeploy.css'

const colors = ['#ede2ba', '#64d9ff', '#ff846b']
const ids = [1, 2, 3, 0, auto]
const letter = (i: number) => (i === auto ? '◎' : i === 0 ? '⌂' : 'ABC'[i - 1])
const name = (i: number) => (i === auto ? 'Automático' : sectors[i])
const key = (i: number) => (i === auto ? 0 : i === 0 ? 4 : i)

export class Redeploy {
  private m?: Match
  private connection?: Connection
  private next = 0
  private tick = ''
  private root = el('redeploy')
  private g: CanvasRenderingContext2D
  constructor(onMenu: () => void) {
    this.root.innerHTML = `<div class="orders">
  <div class="orderTop"><div><span id="unitName"></span><h2>Redespliegue</h2></div><div id="roundTime"></div><button id="orderMenu" aria-label="Menú de partida">☰</button></div>
  <div class="orderBody">
   <div class="plot"><canvas id="plot" width="1152" height="768"></canvas>
   ${[0, 1, 2, 3].map((i) => `<button data-site="${i}" class="flagPin" aria-label="Elegir ${name(i)}">${letter(i)}</button>`).join('')}
   </div>
   <div class="choices"><h3>Elige sector</h3>
   ${ids.map((i) => `<button data-site="${i}" id="site${i}"><i>${letter(i)}</i><span>${name(i)}<small></small></span><kbd>${key(i)}</kbd></button>`).join('')}
   </div>
  </div>
  <div class="launch"><b id="launchChoice"></b><span id="countdown"></span></div><div class="runway"><i id="runway"></i></div>
  </div>`
    this.g = (el('plot') as HTMLCanvasElement).getContext('2d')!
    el('orderMenu').onclick = onMenu
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-site]')) {
      b.onclick = () => this.pick(Number(b.dataset.site))
    }
  }
  get active() {
    return !!this.m
  }
  hide() {
    if (!this.active) return
    this.m = undefined
    this.connection = undefined
    this.root.hidden = true
    el('game').classList.remove('deploying')
  }
  key(code: string) {
    const i = ids.find((n) => code === 'Digit' + key(n) || code === 'Numpad' + key(n))
    if (i !== undefined) this.pick(i)
  }
  private pick(i: number) {
    const m = this.m
    if (!m || !selectSector(m, m.player, i, m.player.deaths)) return
    this.connection?.sector(i, m.player.deaths)
    this.next = 0
  }
  update(m: Match, client: Connection | undefined, radar: HTMLCanvasElement, now: number) {
    const a = m.player,
      team = a.team,
      d = m.dom!
    if (this.m !== m) {
      this.m = m
      this.connection = client
      this.next = 0
      this.root.hidden = false
      el('game').classList.add('deploying')
      el('unitName').textContent = 'Dársena 09   /   ' + teams[team]
      el('unitName').style.color = colors[team]
      for (const b of this.root.querySelectorAll<HTMLButtonElement>('.flagPin')) {
        const i = Number(b.dataset.site),
          p = i ? bases[i - 1] : quay[team - 1]
        b.style.left = ((p.x - dock.x) * 100) / dock.w + '%'
        b.style.top = ((p.y - dock.y) * 100) / dock.h + '%'
      }
    }
    const remaining = Math.max(0, a.respawnAt - m.time)
    const text = remaining.toFixed(1).replace('.', ',') + ' s'
    if (this.tick !== text) {
      this.tick = text
      el('countdown').textContent = text
      el('runway').style.transform = 'scaleX(' + Math.min(1, remaining / respawnDelay) + ')'
    }
    if (now < this.next) return
    this.next = now + 100
    el('roundTime').textContent =
      d.scores[1] + '   /   ' + timer(Math.ceil(d.remaining)) + '   /   ' + d.scores[2]
    const choice = sectorOpen(m, team, a.preference) ? a.preference : auto
    el('launchChoice').textContent =
      choice === auto ? 'Buscando posición segura' : 'Destino · ' + sectors[choice]
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-site]')) {
      const i = Number(b.dataset.site),
        p = d.points[i - 1]
      const open = sectorOpen(m, team, i),
        locked = p && (p.contested || p.claim)
      b.style.setProperty(
        '--mark',
        i === auto ? '#ff833f' : !p ? colors[team] : locked ? '#ffbc4d' : colors[p.owner],
      )
      b.setAttribute('aria-pressed', String(i === choice))
      b.disabled = !open
      const sub = b.querySelector('small')
      if (sub)
        sub.textContent =
          i === auto
            ? 'Mejor posición'
            : i === 0
              ? 'Retaguardia'
              : locked
                ? 'En disputa'
                : open
                  ? 'Disponible'
                  : p.owner
                    ? 'Enemigo'
                    : 'Neutral'
    }
    const g = this.g
    g.drawImage(radar, 0, 0, 1152, 768)
    rect(g, '#041b2f42', 0, 0, 1152, 768)
    for (let i = 0; i < 12; i++) rect(g, '#ecf5f91c', i * 96, 0, 1, 768)
    for (let j = 0; j < 8; j++) rect(g, '#ecf5f91c', 0, j * 96, 1152, 1)
    const dot = (x: number, y: number) => {
      const u = (x - dock.x) / 2,
        v = (y - dock.y) / 2
      circle(g, '#04131d', u, v, 9)
      circle(g, colors[team], u, v, 6)
    }
    if (m.radar) {
      for (const [x, y, code] of m.radar) if (code === 2) dot(x, y)
    } else for (const b of m.actors) if (b.hp && b.team === team) dot(b.x, b.y)
    const x = (a.x - dock.x) / 2,
      y = (a.y - dock.y) / 2
    for (const k of [-1, 1]) line(g, '#fff5da', 5, x - 9, y - k * 9, x + 9, y + k * 9)
  }
}
