'use strict'
const $ = (id) => document.getElementById(id)
const icons = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  sliders: 'M3 6h5m4 0h9M8 4h4v4H8zM3 18h10m4 0h4M13 16h4v4h-4zM3 12h12m4 0h2M15 10h4v4h-4z',
  terminal: 'm4 5 7 7-7 7m9 0h7',
  users:
    'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7m1 4a5 5 0 0 1 4 5',
  player: 'M19 21v-2a5 5 0 0 0-5-5h-4a5 5 0 0 0-5 5v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  play: 'M6 3v18l14-9z',
  pause: 'M8 4v16M16 4v16',
  stop: 'M4 4h16v16H4z',
  lock: 'M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3 M12 14v3',
  unlock: 'M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0 M12 14v3',
  exit: 'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
  speaker: 'M3 9v6h4l12 5V4L7 9zM7 9v6m-2 0 2 6h3l-2-6',
  send: 'm3 3 18 9-18 9 3-9zM6 12h15',
  flag: 'M5 21V3c5-4 9 5 15 1v11c-6 4-10-5-15-1',
  server: 'M3 3h18v7H3zM3 14h18v7H3zM6 6.5h1m-1 11h1',
  copy: 'M8 8h13v13H8zM15 5V3H3v12h2',
  external: 'M13 4h7v7m0-7L10 14m0-9H4v15h15v-6',
  expand: 'M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5',
  shield: 'M12 2 3 6v5c0 6 5 9 9 11 4-2 9-5 9-11V6zM8 12l3 3 5-6',
  save: 'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-8h8v8',
}
function icon(name) {
  const i = document.createElement('i')
  i.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[name] +
    '"/></svg>'
  return i
}
document.querySelectorAll('[data-icon]').forEach((el) => el.replaceWith(icon(el.dataset.icon)))
const secret = location.hash.slice(1) || sessionStorage.getItem('frontline.control') || ''
if (location.hash) {
  history.replaceState(null, '', '/')
  sessionStorage.setItem('frontline.control', secret)
}
let state,
  editing = 0,
  dirty = false,
  busy = false,
  saving = false,
  expiry,
  lastRoster = '',
  lastLogs = '',
  generation = 0
const localLog = []
const form = $('rules')
const field = (key) => form.elements.namedItem(key)
const value = (id, v) => {
  $(id).textContent = v
}
const time = (n) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
function make(tag, text, cls = '') {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  return e
}
function flash(message, error = false) {
  value('toast', message)
  $('toast').classList.toggle('error', error)
  $('toast').hidden = false
  clearTimeout(expiry)
  expiry = setTimeout(() => ($('toast').hidden = true), error ? 6500 : 3600)
}
function tab(id) {
  $('toast').hidden = true
  document
    .querySelectorAll('nav button')
    .forEach((e) =>
      e.dataset.tab === id ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current'),
    )
  document.querySelectorAll('.view').forEach((e) => (e.hidden = e.id !== id))
  if (id === 'console') {
    $('history').scrollTop = $('history').scrollHeight
    $('line').focus()
  }
  window.scrollTo(0, 0)
}
document.querySelectorAll('[data-tab]').forEach((e) => (e.onclick = () => tab(e.dataset.tab)))
async function api(path, body) {
  const headers = { Authorization: 'Bearer ' + secret }
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch('/api/' + path, {
    headers,
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(4500),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error)
  return data
}
function showLog(target, records) {
  const el = $(target)
  const follow = el.scrollHeight - el.scrollTop - el.clientHeight < 50 || !el.children.length
  el.replaceChildren(
    ...records.map((event) => {
      const row = make('div', '', event.local ? 'local' : '')
      row.append(make('time', new Date(event.time).toTimeString().slice(0, 8)), make('span', event.text))
      return row
    }),
  )
  if (follow || target === 'activity') el.scrollTop = el.scrollHeight
}
function renderLogs() {
  const entries = state.log
  const sig = JSON.stringify([entries.at(-1), localLog.at(-1)])
  if (sig === lastLogs) return
  lastLogs = sig
  showLog('activity', entries.slice(-8))
  showLog(
    'history',
    [...entries, ...localLog].sort((a, b) => a.time - b.time),
  )
}
function extra(text) {
  localLog.push({ time: Date.now(), local: true, text })
  if (localLog.length > 80) localLog.shift()
  renderLogs()
}
function drawPlayers(s, playing) {
  const key = JSON.stringify([s.players, s.active.mode, playing, s.locked])
  if (key === lastRoster) return
  lastRoster = key
  const list = $('roster')
  list.replaceChildren()
  if (!s.players.length) {
    const empty = make('div', '', 'empty')
    empty.append(
      icon('users'),
      make('strong', s.locked ? 'Admisión cerrada' : 'Esperando jugadores'),
      make(
        'span',
        s.locked
          ? 'Abre la admisión para recibir jugadores.'
          : 'Abre el juego para ocupar la primera plaza.',
      ),
    )
    list.append(empty)
  }
  for (const p of s.players) {
    const row = make('div', '', 'player')
    const status = {
      waiting: 'En sala',
      out: 'Fuera',
      offline: 'Sin conexión',
      playing: 'En juego',
      deploy: 'Redespliegue',
    }
    const btn = make('button', '', 'icon')
    btn.append(icon('exit'))
    btn.title = 'Expulsar a ' + p.name
    btn.setAttribute('aria-label', btn.title)
    btn.disabled = p.status === 'out'
    btn.onclick = () => run('expulsar ' + p.slot)
    row.append(
      make('span', '#' + p.slot, 'num'),
      make('strong', p.name, 'team' + p.team),
      make(
        'span',
        !playing
          ? ''
          : p.team
            ? ['', 'Marea', 'Ascua'][p.team] + ' · ' + p.kills + ' bajas · ' + p.captures + ' capt.'
            : p.kills + ' bajas',
        'stat',
      ),
      make('small', status[p.status], ['offline', 'out'].includes(p.status) ? 'inactive' : ''),
      btn,
    )
    list.append(row)
  }
}
function draw(s) {
  const a = s.active,
    dom = a.mode === 'domination',
    playing = s.phase === 'playing'
  const humans = s.players.filter((p) => p.status !== 'out' && p.status !== 'offline').length
  const bots = playing ? s.bots : a.fillBots ? a.capacity - Math.max(humans, a.minHumans) : 0
  value('version', 'v' + s.version)
  value('foot', 'Protocolo ' + s.protocol + '  /  ' + a.host + ' · ' + a.port)
  value(
    'warning',
    [
      s.pending ? 'Reglas guardadas para la siguiente ronda.' : '',
      s.restart ? 'Reinicia el servidor para aplicar el cambio de dirección o puerto.' : '',
    ]
      .filter(Boolean)
      .join(' '),
  )
  $('warning').hidden = !s.pending && !s.restart
  $('banner').classList.toggle('dom', dom)
  value('mode', dom ? 'Dominación' : 'Battle Royale')
  value(
    'phase',
    playing
      ? 'En juego · Ronda ' + s.round
      : s.manual
        ? 'Inicio manual'
        : s.seconds === null
          ? 'En espera'
          : 'Inicio en ' + s.seconds + ' s',
  )
  $('phase').classList.toggle('live', playing || s.seconds !== null)
  value('name', a.name)
  value(
    'detail',
    playing && dom
      ? 'Marea  ' +
          s.scores[0] +
          '  —  ' +
          s.scores[1] +
          '  Ascua   ·   ' +
          s.flags
            .map((t, i) => 'ABC'[i] + ' ' + (t === -1 ? 'en disputa' : ['neutral', 'Marea', 'Ascua'][t]))
            .join('  /  ')
      : [
          (dom ? 'Dársena 09' : 'Isla Bruma') === a.name ? '' : dom ? 'Dársena 09' : 'Isla Bruma',
          dom
            ? a.scoreLimit + ' puntos · ' + a.duration + ' s'
            : a.flight
              ? 'Despliegue aéreo'
              : 'Inicio en tierra',
          a.fillBots ? 'Bots · ' + ['Recluta', 'Normal', 'Veterano', 'Élite'][a.skill] : 'Sin bots',
        ]
          .filter(Boolean)
          .join('  /  '),
  )
  value('humans', humans + ' / ' + a.capacity)
  value('botLabel', playing ? 'Bots' : 'Bots al inicio')
  value('bots', bots)
  value('goalLabel', playing ? (dom ? 'Meta' : 'Con vida') : 'Mínimo')
  value('target', playing ? (dom ? a.scoreLimit : s.alive) : a.minHumans)
  value('clockLabel', playing ? 'Duración' : 'Cuenta atrás')
  value('clock', playing ? time(s.elapsed).slice(3) : (s.seconds ?? a.countdown) + ' s')
  $('start').hidden = playing
  $('start').disabled = humans < a.minHumans
  $('start').title =
    humans < a.minHumans
      ? 'Faltan ' + (a.minHumans - humans) + ' para empezar'
      : 'Saltar la cuenta atrás'
  $('abort').hidden = !playing
  $('manual').hidden = playing
  $('manual').replaceChildren(
    icon(s.manual ? 'play' : 'pause'),
    s.manual ? 'Inicio automático' : 'Esperar',
  )
  $('lock').replaceChildren(
    icon(s.locked ? 'unlock' : 'lock'),
    s.locked ? 'Abrir admisión' : 'Cerrar admisión',
  )
  value('population', humans + ' / ' + a.capacity)
  value('access', s.locked ? 'Admisión cerrada' : playing ? 'Solo reconexiones' : 'Admisión abierta')
  value('uptime', time(s.uptime))
  value('memory', s.memory + ' MB')
  value('hz', a.snapshotHz + ' Hz')
  value('private', s.privateRoom ? 'Activada' : 'Desactivada')
  value(
    'linkLabel',
    s.lan.length
      ? 'Dirección de red local'
      : a.host === '127.0.0.1' || a.host === 'localhost' || a.host === '::1'
        ? 'Juego · Solo este equipo'
        : 'Dirección de juego',
  )
  const address = s.lan[0] || s.game
  if ($('address').value !== address) $('address').value = address
  $('play').href = s.game
  drawPlayers(s, playing)
  renderLogs()
  if (editing !== s.revision) {
    if (!dirty) loadRules(s.settings)
    else value('dirty', 'Perfil modificado en otra sesión. Pulsa Restablecer.')
  }
  $('save').disabled = saving || !dirty || s.revision !== editing
}
async function refresh() {
  const call = ++generation
  try {
    const data = await api('status')
    if (call !== generation) return
    state = data
    draw(data)
    $('offline').hidden = true
    $('app').hidden = false
    $('connection').classList.remove('down')
    $('connection').querySelector('span').textContent = 'En línea'
  } catch (e) {
    if (call !== generation) return
    $('connection').classList.add('down')
    $('connection').querySelector('span').textContent = 'Sin conexión'
    value(
      'offline',
      e.message.startsWith('Abre')
        ? e.message
        : 'Servidor sin respuesta. Comprueba la terminal. Se reintentará la conexión.',
    )
    $('offline').hidden = false
    $('app').hidden = true
  }
}
function ask(title, details) {
  const d = $('confirm')
  value('question', title)
  value('explain', details)
  d.returnValue = ''
  return new Promise((resolve) => {
    d.onclose = () => resolve(d.returnValue === 'yes')
    d.showModal()
  })
}
async function run(line, typed = false) {
  if (busy) return
  busy = true
  try {
    const [op, id] = line.trim().toLowerCase().split(/\s+/)
    if (
      op === 'anular' &&
      !(await ask(
        'Anular ronda ' + id,
        'La partida se interrumpirá para todos. No se otorgará la victoria.',
      ))
    )
      return
    if (
      op === 'expulsar' &&
      !(await ask(
        'Expulsar jugador',
        'Se retirará de la sala a ' +
          (state.players.find((p) => p.slot === Number(id))?.name || 'la plaza ' + id) +
          '.',
      ))
    )
      return
    if (
      ['perfil', 'ajustar'].includes(op) &&
      !(await ask('Guardar configuración', 'Esta orden modifica el perfil guardado en el servidor.'))
    )
      return
    if (typed) extra('> ' + line)
    const { message } = await api('command', { line })
    if (typed) extra(message)
    else flash(message)
    await refresh()
    return true
  } catch (e) {
    if (typed) extra(e.message)
    flash(e.message, true)
  } finally {
    busy = false
  }
}
$('start').onclick = () => run('iniciar')
$('manual').onclick = () => run(state.manual ? 'auto' : 'esperar')
$('lock').onclick = () => run(state.locked ? 'abrir' : 'cerrar')
$('abort').onclick = () => run('anular ' + state.round)
$('broadcast').onsubmit = async (e) => {
  e.preventDefault()
  if (await run('decir ' + $('notice').value.trim())) $('notice').value = ''
}
$('cmd').onsubmit = async (e) => {
  e.preventDefault()
  if (await run($('line').value.trim(), true)) $('line').value = ''
  $('line').focus()
}
$('help').onclick = () => run('ayuda', true)
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('address').value)
    flash('Dirección de juego copiada.')
  } catch {
    $('address').select()
    flash('Selecciona Copiar para guardar la dirección.')
  }
}
function loadRules(data, preset = false) {
  for (const [key, v] of Object.entries(data)) {
    const input = field(key)
    if (!input) continue
    if (input.type === 'checkbox') input.checked = v
    else input.value = Array.isArray(v) ? v.join('\n') : v
  }
  if (!preset) editing = state.revision
  preview(preset)
}
function preview(changed) {
  dirty = changed
  const mode = field('mode').value,
    dom = mode === 'domination'
  for (const el of document.querySelectorAll('[data-mode]')) {
    el.hidden = el.dataset.mode !== mode
    el.querySelector('input').disabled = el.hidden
  }
  const cap = field('capacity'),
    n = field('minHumans'),
    bots = field('fillBots').checked
  cap.min = dom ? 2 : 1
  cap.max = dom ? 24 : 60
  n.max = cap.value
  n.min = dom && !bots ? 2 : 1
  field('maxConnections').min = cap.value
  value(
    'preview',
    !form.querySelector(':invalid')
      ? 'Al alcanzar el mínimo · ' +
          n.value +
          (n.value === '1' ? ' persona y ' : ' personas y ') +
          (bots ? cap.value - n.value : 0) +
          ' bots'
      : 'Revisa los valores de la sala.',
  )
  value('dirty', dirty ? 'Cambios sin guardar' : '')
  $('save').disabled = !dirty || state.revision !== editing
  for (const b of document.querySelectorAll('[data-preset]')) {
    const profile = state.profiles[b.dataset.preset]
    b.dataset.selected = String(
      Object.entries(profile).every(([k, v]) =>
        typeof v === 'boolean' ? field(k).checked === v : field(k).value === String(v),
      ),
    )
  }
}
form.oninput = (e) => {
  if (e.target === field('mode')) {
    const dom = e.target.value === 'domination'
    if (['Dársena 09', 'Isla Bruma'].includes(field('name').value))
      field('name').value = dom ? 'Dársena 09' : 'Isla Bruma'
    if (dom) {
      if (+field('capacity').value > 24 || +field('capacity').value < 2) field('capacity').value = 12
      field('minHumans').value = Math.min(+field('capacity').value, +field('minHumans').value)
      field('flight').checked = false
    }
  }
  preview(true)
}
document
  .querySelectorAll('[data-preset]')
  .forEach((b) => (b.onclick = () => loadRules(state.profiles[b.dataset.preset], true)))
$('reset').onclick = () => loadRules(state.settings)
form.onsubmit = async (e) => {
  e.preventDefault()
  if (saving) return
  const values = {}
  for (const [key, v] of Object.entries(state.settings)) {
    const f = field(key)
    if (!f || f.disabled) continue
    values[key] =
      typeof v === 'boolean'
        ? f.checked
        : typeof v === 'number'
          ? Number(f.value)
          : Array.isArray(v)
            ? f.value.split(/\s+/).filter(Boolean)
            : f.value.trim()
  }
  if (
    (values.host !== state.settings.host || values.port !== state.settings.port) &&
    !(await ask(
      'Cambiar la dirección del juego',
      'El cambio se aplicará al reiniciar el proceso. Si eliges 0.0.0.0, otras máquinas podrán acceder según las reglas de red y del cortafuegos.',
    ))
  )
    return
  saving = true
  $('save').disabled = true
  try {
    const { message } = await api('config', { values, revision: editing })
    dirty = false
    await refresh()
    tab('room')
    flash(message)
  } catch (e) {
    flash(e.message, true)
  } finally {
    saving = false
    $('save').disabled = !dirty || editing !== state.revision
  }
}
async function poll() {
  await refresh()
  setTimeout(poll, document.hidden ? 4000 : 1200)
}
poll()
