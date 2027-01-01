import { address, Connection } from '../net/client'
import { difficulties } from '../game/rules'
import type { Match } from '../game/match'
import { el, show, close, statCards, configureKit, prefs } from './lobby'
export function online(start: (client: Connection, match: Match) => void, leave: () => void) {
  let link: Connection | undefined
  let server = '',
    nick = ''
  try {
    server = localStorage.getItem('frontline.7.host') || ''
    nick = localStorage.getItem('frontline.7.nick') || ''
  } catch {
    /* Sesión temporal */
  }
  const staticClient =
    location.hostname === 'frontline.palmeiromed.com' ||
    /\.(workers|pages)\.dev$/.test(location.hostname) ||
    location.protocol === 'file:'
  if (!server && !staticClient) server = location.origin
  function form(error = '', statsOnly = false) {
    const cancel = () => {
      link?.close()
      link = undefined
      close()
    }
    show(
      statsOnly ? 'Estadísticas del servidor' : 'Servidor dedicado',
      '<form id="joinForm"><label>Servidor<input id="host" type="text" placeholder="https://juego.ejemplo.com" required maxlength="180" spellcheck="false"></label>' +
        '<label>Nombre<input id="nick" maxlength="18" required autocomplete="nickname" placeholder="Operador"></label>' +
        '<label>Clave de sala<input id="password" type="password" placeholder="Si es privada" maxlength="96" autocomplete="off"></label>' +
        (statsOnly
          ? ''
          : '<button type="button" class="secondary" id="serverKit">Equipamiento de Dominación</button>') +
        '<p id="notice" role="status"></p><button class="cta" id="join" type="submit">' +
        (statsOnly ? 'Consultar' : 'Unirme a la sala') +
        '</button></form>' +
        '<p>Usa la dirección de un servidor de confianza. Tu perfil se guarda por servidor y navegador. La clave de sala no se guarda.</p>',
      cancel,
      false,
      'Frontline · Multijugador',
    )
    const input = (id: string) => el(id) as HTMLInputElement
    input('nick').value = nick
    input('host').value = server
    if (!statsOnly)
      el('serverKit').onclick = () => {
        server = input('host').value
        nick = input('nick').value
        const password = input('password').value
        configureKit(() => {
          form()
          input('password').value = password
        })
      }
    el('notice').textContent = error
    el('joinForm').onsubmit = (e) => {
      e.preventDefault()
      try {
        server = input('host').value.trim()
        nick = input('nick').value.trim()
        const url = address(server)
        if (!nick) throw Error('Escribe un nombre.')
        try {
          localStorage.setItem('frontline.7.host', server)
          localStorage.setItem('frontline.7.nick', nick)
        } catch {
          /* Perfil temporal */
        }
        ;(el('join') as HTMLButtonElement).disabled = true
        el('notice').textContent = 'Conectando…'
        link = new Connection(
          url,
          nick,
          input('password').value,
          {
            stats(s, d) {
              const values = [
                s.games,
                s.wins,
                s.kills,
                s.best,
                s.damage,
                s.time,
                d.games,
                d.wins,
                d.kills,
                d.best,
                d.damage,
                d.time,
              ]
              if (values.some((n) => !Number.isFinite(n))) return form('Resultados no válidos.', true)
              show(
                'Estadísticas del servidor',
                '<h3>Battle Royale</h3>' +
                  statCards(s) +
                  '<h3>Dominación</h3>' +
                  statCards(d) +
                  '<p id="statsOrigin"></p>',
                close,
                false,
                'Multijugador · Historial independiente',
              )
              el('statsOrigin').textContent =
                'Partidas registradas por ' + new URL(url).host + '. Este perfil no está clasificado.'
            },
            room(r) {
              if (!document.getElementById('roster')) {
                show(
                  'Sala de espera',
                  '<div class="banner"><b id="roomTitle"></b><p id="rules"></p></div><h3 id="ready" role="status"></h3><p id="hostNotice" hidden></p><p id="roster"></p><button id="cancelJoin" class="secondary">Salir de la sala</button>',
                  cancel,
                  false,
                  r.mode === 'domination' ? 'Dominación · Dársena 09' : 'Battle Royale · Isla Bruma',
                )
                el('cancelJoin').onclick = cancel
              }
              el('panel').querySelector('.kicker')!.textContent =
                r.mode === 'domination' ? 'Dominación · Dársena 09' : 'Battle Royale · Isla Bruma'
              el('hostNotice').hidden = !r.notice
              el('hostNotice').textContent = r.notice ? 'Anfitrión · ' + r.notice : ''
              el('roomTitle').textContent = r.name + ' · ' + r.count + ' / ' + r.capacity
              el('rules').textContent =
                (r.mode === 'domination'
                  ? r.scoreLimit + ' puntos · ' + r.duration + ' s'
                  : r.flight
                    ? 'Avión'
                    : 'En tierra') +
                ' · ' +
                (r.fillBots ? 'Bots ' + difficulties[r.skill].toLowerCase() : 'Sin bots') +
                ' · Mínimo ' +
                r.minHumans +
                (r.locked ? ' · Admisión cerrada' : '')
              el('ready').textContent = r.manual
                ? 'Esperando al anfitrión'
                : r.seconds === null
                  ? (r.minHumans - r.count === 1 ? 'Falta ' : 'Faltan ') +
                    (r.minHumans - r.count) +
                    ' para empezar'
                  : 'Inicio en ' + r.seconds + ' s'
              el('roster').textContent = r.names.join('  ·  ')
            },
            start(client, m) {
              link = undefined
              close()
              start(client, m)
            },
            failed(why) {
              link = undefined
              leave()
              form(why, statsOnly)
            },
          },
          statsOnly,
          prefs.kit,
        )
      } catch (e) {
        el('notice').textContent = e instanceof Error ? e.message : 'Dirección inválida.'
      }
    }
  }
  el('server').onclick = () => form()
  if (location.hash === '#sala') form()
  return form
}
