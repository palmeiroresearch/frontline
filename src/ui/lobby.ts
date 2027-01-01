import { editLayout, touchDefaults } from './mobile'
import { editor } from './kit'
import { validKit, defaultKit } from '../game/support'
import { plateCount } from '../game/armor'
import {
  createElement,
  Settings,
  Keyboard,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Maximize,
  Minimize,
  X,
  Menu,
} from 'lucide'
import { rankings } from './scoreboard'
import { modes } from '../game/rules'
import { random } from '../core/math'
import { defaults, difficulties, guns, type Options } from '../game/rules'
import { surface, timer } from '../view/draw'
import { weapons } from '../view/sprites'
import type { Match } from '../game/match'
import { buy, canBuy } from '../game/inventory'
import { store, gear } from '../game/rules'

export const el = (id: string) => document.getElementById(id)!
export const panel = el('panel') as HTMLDialogElement
const base = {
  ...defaults,
  ...touchDefaults,
  teamSize: 6,
  kit: defaultKit(),
  scoreLimit: 150,
  volume: 60,
  combat: 85,
  steps: 55,
  music: 42,
  buttons: 62,
  musicOn: true,
  engine: 55,
  sound: true,
  detail: 1,
  weather: 'auto',
  shake: true,
  fps: false,
}
const clean = { games: 0, wins: 0, kills: 0, best: 0, damage: 0, time: 0 }
function load<T>(key: string, data: T) {
  try {
    return { ...data, ...JSON.parse(localStorage.getItem('frontline.7.' + key) || '{}') } as T
  } catch {
    return { ...data }
  }
}
function save(key: string, value: object) {
  try {
    localStorage.setItem('frontline.7.' + key, JSON.stringify(value))
  } catch {
    /* almacenamiento privado */
  }
}
export const prefs = load('options', base)
if (!validKit(prefs.kit)) prefs.kit = defaultKit()
const royaleStats = load('stats', clean),
  dominationStats = load('stats.domination', clean)

const button = (id: string, txt: string, css = 'secondary') =>
  '<button class="' + css + '" id="' + id + '">' + txt + '</button>'
const range = (id: string, name: string, v: number, min = 0, max = 100) =>
  '<label>' +
  name +
  ' <output id="' +
  id +
  'Out">' +
  v +
  '%</output><input aria-label="' +
  name +
  '" type="range" min="' +
  min +
  '" max="' +
  max +
  '" id="' +
  id +
  '" value="' +
  v +
  '"></label>'
const toggle = (id: string, name: string, v: boolean) =>
  '<label>' + name + '<input type="checkbox" id="' + id + '" ' + (v ? 'checked' : '') + '></label>'
const select = (
  id: string,
  name: string,
  values: (string | number)[],
  names: string[],
  v: number | string,
) =>
  '<label>' +
  name +
  '<select id="' +
  id +
  '">' +
  values
    .map(
      (q, i) =>
        '<option value="' + q + '" ' + (q === v ? 'selected' : '') + '>' + names[i] + '</option>',
    )
    .join('') +
  '</select></label>'
const input = (id: string) => el(id) as HTMLInputElement
function icon(id: string, node: Parameters<typeof createElement>[0], label?: string) {
  el(id).replaceChildren(createElement(node))
  if (label) {
    el(id).title = label
    el(id).setAttribute('aria-label', label)
  }
}
export function refresh() {
  const dom = prefs.mode === 'domination'
  el('kitButton').hidden = !dom
  if (dom)
    el('kitButton').innerHTML =
      'Equipamiento <span>' + guns[prefs.kit.primary].name + ' · 4 rachas ›</span>'
  el('royale').setAttribute('aria-pressed', String(!dom))
  el('tactical').setAttribute('aria-pressed', String(dom))
  el('menu').classList.toggle('tactical', dom)
  el('location').textContent = dom ? 'Dominación' : modes.royale.map
  el('details').textContent = dom
    ? modes.domination.map + '  ·  ' + prefs.teamSize + ' vs ' + prefs.teamSize
    : prefs.count === 1
      ? 'Entrenamiento libre'
      : 'Individual  ·  ' + (prefs.count - 1) + (prefs.count === 2 ? ' bot' : ' bots')
  icon('sound', prefs.sound ? Volume2 : VolumeX, prefs.sound ? 'Silenciar' : 'Activar sonido')
  icon(
    'full',
    document.fullscreenElement ? Minimize : Maximize,
    document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa',
  )
  save('options', prefs)
  document.dispatchEvent(new Event('frontline:preferences'))
}
function texture() {
  const rand = random(47)
  for (const title of [true, false]) {
    const g = surface(320, 180)
    if (title) {
      g.fillStyle = '#f6f1e3'
      g.fillRect(0, 0, 320, 180)
    }
    for (let i = 0; i < (title ? 6400 : 5000); i++) {
      const r = rand() ** 5
      g.fillStyle = 'rgba(10,17,19,' + rand(0.1, title ? 0.83 : 0.18) + ')'
      g.fillRect(rand(0, 320), rand(0, 180), 0.5 + r * rand(1, 3), rand(0.3, 1.5))
    }
    document.documentElement.style.setProperty(
      title ? '--wear' : '--grit',
      'url(' + g.canvas.toDataURL() + ')',
    )
  }
  for (let i = 0; i < 43; i++) {
    const s = document.createElement('i')
    s.style.cssText =
      'left:' +
      rand(0, 99) +
      '%;bottom:' +
      rand(-17, 38) +
      '%;width:' +
      rand(0.8, 2.5) +
      'px;height:' +
      rand(2, 8) +
      'px;animation-delay:-' +
      rand(0, 14) +
      's;animation-duration:' +
      rand(4, 12) +
      's'
    el('embers').append(s)
  }
}
export function close() {
  panel.close()
  panel.oninput = null
  onBack = close
  panel.innerHTML = ''
}
let onBack = close
export function back() {
  onBack()
}
export function show(
  title: string,
  body: string,
  returnTo = close,
  wide = false,
  sub = 'Frontline',
  closable = true,
) {
  onBack = returnTo
  panel.oninput = null
  panel.className = wide ? 'wide' : ''
  const live = !el('game').hidden && closable
  panel.innerHTML =
    (closable ? '<button class="close" id="dismiss" aria-label="Cerrar"></button>' : '') +
    '<div class="kicker">' +
    sub +
    '</div><h2>' +
    title +
    '</h2>' +
    (live ? '<div class="panelContent">' + body + '</div><div id="live">Partida en curso</div>' : body)
  if (closable) {
    icon('dismiss', X)
    el('dismiss').onclick = back
  }
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
export function configureKit(returnTo = close) {
  show(
    'Equipamiento',
    '<div id="kitEditor"></div>' + button('saveKit', 'Guardar equipo', 'cta'),
    returnTo,
    true,
    'Frente táctico · Dominación',
  )
  editor(prefs.kit, (k) => {
    prefs.kit = k
    refresh()
    returnTo()
  })
}
function configure() {
  if (prefs.mode === 'domination') {
    const sizes = [3, 4, 6, 8, 10, 12]
    show(
      'Dominación',
      '<div class="banner dock"><b>Dársena 09</b><p>Frente táctico · 5 minutos</p></div>' +
        select(
          'teamSize',
          'Equipos',
          sizes,
          sizes.map((n) => n + ' vs ' + n),
          prefs.teamSize,
        ) +
        select('goal', 'Meta de puntos', [75, 150, 200], ['75', '150', '200'], prefs.scoreLimit) +
        select('skill', 'Nivel de los bots', [0, 1, 2, 3], difficulties, prefs.skill) +
        '<p>Entra en los círculos A, B y C para capturarlos. Cada punto controlado suma 1 cada 2 s. Si hay rivales dentro, la disputa detiene la puntuación.</p><p>Al caer, tienes 5 s para elegir un sector aliado o la base. Si hay peligro, el despliegue se redirige automáticamente. Atacar o entrar en un objetivo cancela la protección. Mantén Tab o toca el podio para ver la clasificación.</p>' +
        button('accept', 'Confirmar', 'cta'),
    )
    el('accept').onclick = () => {
      prefs.teamSize = +input('teamSize').value
      prefs.scoreLimit = +input('goal').value
      prefs.skill = +input('skill').value
      refresh()
      close()
    }
    return
  }
  const options = [1, 2, 10, 20, 40, 60]
  show(
    'Configurar partida',
    '<div class="banner"><b>Isla Bruma</b><p>Battle Royale · Individual</p></div>' +
      select(
        'count',
        'Combatientes',
        options,
        options.map((n) =>
          n === 1 ? 'Solo, sin bots' : 'Tú + ' + (n - 1) + (n === 2 ? ' bot' : ' bots'),
        ),
        prefs.count,
      ) +
      select('skill', 'Nivel de los bots', [0, 1, 2, 3], difficulties, prefs.skill) +
      select('pace', 'Cierre de zona', [0.6, 1, 1.5], ['Rápido', 'Normal', 'Lento'], prefs.pace) +
      toggle('flight', 'Iniciar en el avión', prefs.flight) +
      '<p id="hint"></p>' +
      button('accept', 'Confirmar', 'cta'),
  )
  const hint = () => {
    const alone = +input('count').value === 1
    input('pace').disabled = input('skill').disabled = alone
    el('hint').textContent = alone
      ? 'Prueba el equipo con $25 000 y todos los apoyos, sin rivales ni cierre de zona.'
      : 'Sobrevive al cierre de la zona. Gana el último combatiente en pie.'
  }
  hint()
  el('count').onchange = hint
  el('accept').onclick = () => {
    prefs.count = +input('count').value
    prefs.skill = +input('skill').value
    prefs.pace = +input('pace').value
    prefs.flight = input('flight').checked
    refresh()
    close()
  }
}
function settings(ret = close) {
  show(
    'Ajustes',
    '<details class="touchOptions" ' +
      (matchMedia('(pointer:coarse)').matches ? 'open' : '') +
      '><summary>Controles táctiles</summary>' +
      button('layout', 'Distribución de botones') +
      range('sensitivity', 'Sensibilidad de puntería', prefs.sensitivity, 50, 160) +
      range('touchScale', 'Tamaño de botones', prefs.touchScale, 80, 130) +
      range('opacity', 'Opacidad', prefs.opacity, 35, 100) +
      toggle('fixedStick', 'Palanca fija', prefs.fixedStick) +
      toggle('secondTrigger', 'Disparo izquierdo', prefs.secondTrigger) +
      toggle('dragFire', 'Disparar al arrastrar para apuntar', prefs.dragFire) +
      '</details>' +
      toggle('audio', 'Activar sonido', prefs.sound) +
      range('volume', 'Volumen general', prefs.volume) +
      range('music', 'Música del menú', prefs.music) +
      range('buttons', 'Botones', prefs.buttons) +
      range('combat', 'Combate', prefs.combat) +
      range('steps', 'Pasos', prefs.steps) +
      range('engine', 'Motores', prefs.engine) +
      select(
        'detail',
        'Calidad gráfica',
        [0, 1, 2],
        ['Rendimiento', 'Equilibrada', 'Alta'],
        prefs.detail,
      ) +
      select(
        'weather',
        'Clima',
        ['auto', 'clear', 'rain', 'fog'],
        ['Dinámico', 'Despejado', 'Lluvia', 'Niebla'],
        prefs.weather,
      ) +
      toggle('shake', 'Vibración de cámara', prefs.shake) +
      toggle('fps', 'Mostrar FPS', prefs.fps) +
      '<div class="stack">' +
      button('ok', 'Listo', 'cta') +
      button('reset', 'Restaurar ajustes') +
      '</div>',
    ret,
  )
  if (import.meta.env.MODE === 'lite') el('music').closest('label')?.setAttribute('hidden', '')
  el('layout').onclick = () => {
    const cancel = () => {
      dispose()
      settings(ret)
    }
    show('Distribución', '<div id="touchPreview"></div>', cancel, true, '', false)
    panel.classList.add('editing')
    const dispose = editLayout(
      el('touchPreview'),
      prefs,
      (next) => {
        Object.assign(prefs, next)
        refresh()
        cancel()
      },
      cancel,
    )
  }
  panel.oninput = (event) => {
    for (const k of [
      'volume',
      'music',
      'buttons',
      'combat',
      'steps',
      'engine',
      'sensitivity',
      'touchScale',
      'opacity',
    ] as const) {
      prefs[k] = +input(k).value
      el(k + 'Out').textContent = prefs[k] + '%'
    }
    if (event.target === input('music')) prefs.musicOn = prefs.music > 0
    for (const k of ['dragFire', 'fixedStick', 'secondTrigger'] as const) prefs[k] = input(k).checked
    prefs.sound = input('audio').checked
    prefs.detail = +input('detail').value
    prefs.weather = input('weather').value
    prefs.shake = input('shake').checked
    prefs.fps = input('fps').checked
    refresh()
  }
  el('ok').onclick = back
  el('reset').onclick = () => {
    const { count, skill, pace, flight, teamSize, mode, scoreLimit, kit } = prefs
    Object.assign(prefs, base, { count, skill, pace, flight, teamSize, mode, scoreLimit, kit })
    refresh()
    settings(ret)
  }
}
const keys = [
  ['WASD', 'Movimiento'],
  ['Espacio', 'Saltar / paracaídas'],
  ['Ratón', 'Apuntar'],
  ['Clic izquierdo', 'Disparar / lanzar'],
  ['Clic derecho', 'Afinar puntería'],
  ['R', 'Recargar'],
  ['Mayús', 'Correr'],
  ['C', 'Deslizar'],
  ['E', 'Interactuar / comprar'],
  ['V', 'Entrar o salir de vehículo'],
  ['1 · 2 · Q', 'Cambiar arma'],
  ['H', 'Usar botiquín'],
  ['G · F · X', 'Granada / flash / humo'],
  ['4', 'Activar UAV'],
  ['5 · 6 · 7', 'Mortero / avión / drones'],
  ['8', 'Cortina de humo'],
  ['Z', 'Cambiar racha a sustituir'],
  ['T', 'Girar ataque o cortina'],
  ['M', 'Mapa táctico'],
  ['Tab', 'Clasificación de Dominación'],
  ['1 · 2 · 3', 'Sector A, B o C al caer'],
  ['4 · 0', 'Base o despliegue automático'],
  ['Clic en mapa', 'Marcar destino'],
  ['Esc', 'Cancelar / menú'],
  ['O', 'Ajustes'],
]
function controls(ret = close) {
  show(
    'Controles',
    '<div class="grid">' +
      keys.map(([key, txt]) => '<div class="control">' + txt + '<kbd>' + key + '</kbd></div>').join('') +
      '</div><p>Dirige la caída con WASD o con el pulgar izquierdo. Puedes abrir el paracaídas antes de los 245 m. Al aterrizar tienes 3 s de protección contra rivales. Atacar la cancela.</p><p>Mantén el clic derecho para afinar y dispara con el izquierdo. En móvil, mueve la palanca izquierda y arrastra el dedo por la mitad derecha para apuntar. Mantén el botón naranja para disparar y arrástralo para corregir la mira. Toca el mapa para ampliarlo. En Ajustes puedes recolocar los botones. La primera caja te equipa un arma. Pasa sobre los suministros para recogerlos. Empiezas con una de tres placas. El círculo blanco anuncia la próxima zona segura.</p>',
    ret,
    true,
  )
}
function cards(list: (number | string)[][]) {
  return (
    '<div class="cards">' +
    list.map(([n, t]) => '<article><strong>' + n + '</strong><p>' + t + '</p></article>').join('') +
    '</div>'
  )
}
function arsenal() {
  show(
    'Arsenal',
    '<div class="cards weapons">' +
      guns
        .map(
          (g, i) =>
            '<article><h3>' +
            g.name +
            '</h3><p>' +
            g.type +
            '</p><img alt="' +
            g.name +
            '" src="' +
            weapons[i].toDataURL() +
            '"><p>Daño ' +
            g.dmg +
            (g.pellets > 1 ? ' × ' + g.pellets : '') +
            ' · Cargador ' +
            g.mag +
            '</p></article>',
        )
        .join('') +
      '</div><p>Saltas con la Víbora. Busca las demás armas en las cajas y estaciones de compra de Isla Bruma.</p>',
    close,
    true,
  )
}
export function statCards(s: typeof clean) {
  return cards([
    [s.games, 'Partidas'],
    [s.wins, 'Victorias'],
    [s.kills, 'Bajas'],
    [s.best, 'Récord de bajas'],
    [s.damage, 'Daño total'],
    [timer(s.time), 'Tiempo en combate'],
  ])
}
export function lobby(start: (o: Options) => void, serverStats: () => void) {
  texture()
  refresh()
  icon('settings', Settings)
  icon('tune', SlidersHorizontal)
  icon('pause', Menu)
  el('controls').prepend(createElement(Keyboard))
  el('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      show(
        'Pantalla completa',
        '<p>Este navegador no permite ampliar la vista. Abre el juego en una pestaña independiente.</p>',
      )
    }
  }
  document.addEventListener('fullscreenchange', refresh)
  el('sound').onclick = () => {
    prefs.sound = !prefs.sound
    refresh()
  }
  el('royale').onclick = () => {
    prefs.mode = 'royale'
    refresh()
  }
  el('tactical').onclick = () => {
    prefs.mode = 'domination'
    refresh()
  }
  el('kitButton').onclick = () => configureKit()
  el('configure').onclick = configure
  el('play').onclick = () => el('start').focus()
  el('start').onclick = () =>
    start(
      prefs.mode === 'domination'
        ? {
            mode: 'domination',
            count: prefs.teamSize * 2,
            scoreLimit: prefs.scoreLimit,
            skill: prefs.skill,
            pace: 1,
            flight: false,
          }
        : {
            mode: 'royale',
            count: prefs.count,
            skill: prefs.skill,
            pace: prefs.pace,
            flight: prefs.flight,
          },
    )
  el('controls').onclick = () => controls()
  el('settings').onclick = () => settings()
  el('arsenal').onclick = arsenal
  el('stats').onclick = () => {
    show(
      'Estadísticas locales',
      '<h3>Battle Royale</h3>' +
        statCards(royaleStats) +
        '<h3>Dominación</h3>' +
        statCards(dominationStats) +
        '<p>Solo partidas locales de este navegador. El entrenamiento y las partidas en servidores quedan fuera.</p>' +
        button('serverStats', 'Consultar un servidor'),
      close,
      false,
      'Este dispositivo',
    )
    el('serverStats').onclick = serverStats
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    back()
  }
  panel.addEventListener('click', (e) => {
    if (e.target === panel) {
      const b = panel.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) back()
    }
  })
}
export function gameMenu(resume: () => void, leave: () => void, option = false, rescue?: () => void) {
  const draw = () => gameMenu(resume, leave, false, rescue)
  if (option) return settings(draw)
  show(
    'Partida en curso',
    '<div class="stack">' +
      button('resume', 'Volver al combate', 'cta') +
      button('keys', 'Controles') +
      button('options', 'Ajustes') +
      (rescue ? button('rescue', 'Ensayar extracción') : '') +
      button('exit', 'Volver al menú') +
      '</div>',
    resume,
  )
  el('resume').onclick = resume
  if (rescue) el('rescue').onclick = rescue
  el('keys').onclick = () => controls(draw)
  el('options').onclick = () => settings(draw)
  el('exit').onclick = () => {
    show(
      '¿Salir de la partida?',
      '<p>Perderás el progreso de esta partida.</p><div class="stack">' +
        button('leave', 'Salir al menú', 'cta') +
        button('cancel', 'Volver') +
        '</div>',
      draw,
    )
    el('leave').onclick = leave
    el('cancel').onclick = draw
  }
}
export function shopping(
  m: Match,
  resume: () => void,
  request?: (id: number, replacement: number) => void,
) {
  show(
    'Estación de compra',
    '<div id="exchange"></div><div class="shop">' +
      store
        .map(
          (s) =>
            '<button id="buy' +
            s.id +
            '" ' +
            (canBuy(m, s.id) ? '' : 'disabled') +
            '>' +
            s.label +
            ' <em>$' +
            s.cost +
            '</em></button>',
        )
        .join('') +
      '</div>' +
      button('end', 'Volver', 'cta'),
    resume,
    true,
    '<span id="balance">Saldo · $' + Number(m.player.cash) + '</span>',
  )
  el('end').onclick = resume
  for (const s of store)
    el('buy' + s.id).onclick = () => {
      const replacement = Number(el('exchange').dataset.slot || 0)
      if (request) request(s.id, replacement)
      else buy(m, s.id, replacement)
      liveStatus(m)
    }
  liveStatus(m)
}
export function liveStatus(m: Match) {
  const status = el('live')
  if (!status) return
  const p = m.player
  const msg =
    'En juego  ·  ' +
    timer(m.time) +
    '  /  ' +
    Math.ceil(p.hp) +
    ' PV  /  ' +
    plateCount(p.armor) +
    '/3 placas'
  if (status.textContent !== msg) status.textContent = msg
  status.classList.toggle('alert', p.hp < 35 || m.time - p.hitAt < 1.2)
  if (m.shopping) {
    const ex = el('exchange')
    const ids = p.belt.join(',')
    if (ex.dataset.ids !== ids) {
      ex.dataset.ids = ids
      ex.dataset.slot = '0'
      ex.innerHTML =
        p.belt.length < 2
          ? ''
          : '<h3>Al comprar otra racha, soltar</h3><div class="replacement">' +
            p.belt
              .map(
                (id, n) =>
                  '<button aria-pressed="' +
                  (n === 0) +
                  '"><em>Espacio ' +
                  (n + 1) +
                  '</em>' +
                  gear[id].name +
                  '</button>',
              )
              .join('') +
            '</div>'
      const buttons = ex.querySelectorAll('button')
      buttons.forEach(
        (b, i) =>
          (b.onclick = () => {
            ex.dataset.slot = String(i)
            buttons.forEach((v, j) => v.setAttribute('aria-pressed', String(i === j)))
          }),
      )
    }
    const balance = el('balance'),
      txt = 'Saldo · $' + p.cash
    if (balance.textContent !== txt) balance.textContent = txt
    for (const s of store) {
      const b = el('buy' + s.id) as HTMLButtonElement
      const enabled = canBuy(m, s.id)
      if (b.disabled === enabled) b.disabled = !enabled
    }
  }
}
export function recordResult(m: Match) {
  const p = m.player
  if (!m.training && !m.online) {
    const stats = m.dom ? dominationStats : royaleStats
    stats.games++
    stats.wins += Number(m.dom ? m.rank === 1 : p.hp > 0)
    stats.kills += p.kills
    stats.damage += Math.round(p.damage)
    stats.time += m.time
    stats.best = Math.max(stats.best, p.kills)
    save(m.dom ? 'stats.domination' : 'stats', stats)
  }
}
export function result(m: Match, replay: () => void, leave: () => void) {
  const p = m.player
  show(
    m.dom
      ? m.rank === 1
        ? 'Victoria'
        : m.rank === 3
          ? 'Empate'
          : 'Derrota'
      : m.training
        ? 'Fin de práctica'
        : p.hp
          ? 'La isla es tuya'
          : 'Eliminado',
    (m.dom
      ? rankings(m)
      : cards([
          [m.training ? '—' : '#' + Number(m.rank) + ' / ' + Number(m.options.count), 'Posición'],
          [Number(p.kills), 'Bajas'],
          [Math.round(p.damage), 'Daño'],
          [timer(Number(m.time)), 'Supervivencia'],
        ])) +
      '<div class="stack">' +
      button('again', m.online ? 'Volver al servidor' : 'Volver a jugar', 'cta') +
      button('leave', 'Menú principal') +
      '</div>',
    leave,
    !!m.dom,
    (m.online ? 'Servidor · ' : '') +
      (m.dom ? 'Frente táctico' : p.hp ? 'Extracción completa · Isla Bruma' : 'Isla Bruma'),
    false,
  )
  el('again').onclick = replay
  el('leave').onclick = leave
}
