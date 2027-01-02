import { get } from './options'
import { flags, port, cargo } from '../game/arena'
import { shortNames, supportIds, thresholds } from '../game/support'
import { gear } from '../game/rules'
import type { Frame } from '../game/practice'
import { colors } from './port'
import { teams } from '../game/domination'
import { forward, side } from './camera'

type Match = NonNullable<Frame['tactical']>
let last = '',
  stamp = -1,
  next = 0,
  brief = '',
  inventory = ''
function clock(t: number) {
  const n = Math.max(0, Math.ceil(t))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
function scores(d: Match) {
  const [, blue, red] = d.scores
  const now = clock(d.remaining)
  const flags = d.points
    .map(
      (p) =>
        '<b style="--team:' +
        colors[p.owner] +
        ';--progress:' +
        Math.round(p.progress * 100) +
        '%;--claim:' +
        colors[p.claim] +
        '">' +
        (p.contested ? '!' : p.letter) +
        '</b>',
    )
    .join('')
  const line =
    '<span>' +
    blue +
    '</span>' +
    flags +
    '<span>' +
    red +
    '</span><small>' +
    now +
    '  /  ' +
    d.limit +
    ' PTS</small>'
  if (last !== line) {
    get('score').innerHTML = line
    last = line
  }
}
function table(d: Match) {
  const target = get('standings')
  if (target.hidden) return
  target.replaceChildren()
  for (const id of [1, 2]) {
    const section = document.createElement('section')
    section.style.setProperty('--side', colors[id])
    const row = (values: (number | string)[], self = false) => {
      const el = document.createElement('div')
      if (self) el.className = 'self'
      for (const v of values) {
        const span = document.createElement('span')
        span.textContent = String(v)
        el.append(span)
      }
      section.append(el)
    }
    row([teams[id].toUpperCase() + '   /   ' + d.scores[id], 'B', 'M', 'C', 'D', 'PTS'])
    for (const a of d.table)
      if (a.team === id)
        row([a.id ? a.name : 'TÚ', a.kills, a.deaths, a.captures, a.defenses, a.points], !a.id)
    target.append(section)
  }
}
function map(f: Frame, d: Match) {
  const c = get('map') as HTMLCanvasElement
  const g = c.getContext('2d')!,
    k = c.width / port.w
  g.setTransform(k, 0, 0, k, 0, 0)
  g.clearRect(0, 0, port.w, port.d)
  for (const o of cargo) {
    g.fillStyle = o.kind === 'sand' ? '#728280' : '#52636b'
    g.fillRect(o.x, o.z, o.w, o.d)
  }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 5px sans-serif'
  flags.forEach((p, i) => {
    const a = d.points[i]
    g.fillStyle = a.contested ? '#ffab29' : colors[a.owner]
    g.fillRect(p.x - 3.45, p.z - 3.45, 6.9, 6.9)
    g.fillStyle = '#141c20'
    g.fillText(a.letter, p.x, p.z + 0.4)
  })
  for (const r of f.radar) {
    g.strokeStyle = colors[2]
    g.lineWidth = 0.65
    g.beginPath()
    g.arc(r.x, r.z, 2.4, 0, 2 * Math.PI)
    g.stroke()
  }
  for (const p of f.actors)
    if (p.hp) {
      g.fillStyle = colors[p.team]
      g.beginPath()
      g.arc(p.x, p.z, 1.23, 0, 2 * Math.PI)
      g.fill()
    }
  const p = f.player
  g.translate(p.x, p.z)
  g.strokeStyle = '#fbeac0a1'
  g.lineWidth = 0.52
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(-side * 7 - forward * 6, -forward * 7 + side * 6)
  g.moveTo(0, 0)
  g.lineTo(-side * 7 + forward * 6, -forward * 7 - side * 6)
  g.stroke()
  g.rotate(-p.yaw)
  g.fillStyle = '#ff9d2e'
  g.beginPath()
  g.moveTo(0, 4.15)
  g.lineTo(-2.65, -2.56)
  g.lineTo(2.65, -2.56)
  g.fill()
}
function equipment(d: Match, heading: number) {
  const angle = Math.round((heading * 180) / Math.PI)
  const line = d.streak + '-' + d.inventory.join() + '-' + angle
  if (inventory === line) return
  inventory = line
  const items = supportIds.map((i, n) => {
    if (!d.kit.supports.includes(i)) return ''
    const count = d.inventory[i]
    return (
      '<button title="' +
      gear[i].name +
      '" data-code="Digit' +
      gear[i].key +
      '" ' +
      (count ? '' : 'disabled') +
      '><small>' +
      gear[i].key +
      ' ' +
      shortNames[i] +
      '</small>' +
      (count ? '×' + count : d.streak + ' / ' + thresholds[n]) +
      '</button>'
    )
  })
  if (d.inventory[5] || d.inventory[7])
    items.push('<button data-code="KeyT">T · ' + angle + '°</button>')
  get('supports').innerHTML = items.join('')
}
export function tactical(f: Frame, d: Match) {
  const live = f.mode === 'live'
  get('map').hidden = get('supports').hidden = !live
  get('rank').hidden = f.mode === 'free'
  if (f.mode === 'free') get('standings').hidden = true
  get('rank').classList.toggle('pressed', !get('standings').hidden)
  scores(d)
  if (f.clock < stamp) {
    next = 0
    inventory = ''
  }
  stamp = f.clock
  if (f.clock >= next) {
    if (live) map(f, d)
    next = f.clock + 0.1
  }
  if (!get('standings').hidden && get('standings').dataset.at !== String(Math.floor(f.clock * 3))) {
    get('standings').dataset.at = String(Math.floor(f.clock * 3))
    table(d)
  }
  if (live) equipment(d, f.heading)
  const box = get('respawn')
  box.hidden = !live || !!f.player.hp
  if (!box.hidden) {
    box.querySelector('b')!.textContent = 'REDESPLIEGUE   /   ' + d.respawn.toFixed(1) + ' s'
    const html = ['Auto', 'Base', 'A', 'B', 'C']
      .map(
        (s, i) =>
          '<button data-code="Sector' +
          (i - 1) +
          '" ' +
          (d.available.includes(i - 1) ? '' : 'disabled') +
          ' class="' +
          (d.preference === i - 1 ? 'pressed' : '') +
          '">' +
          s +
          '</button>',
      )
      .join('')
    if (brief !== html) {
      box.querySelector('div')!.innerHTML = html
      brief = html
    }
  }
}
