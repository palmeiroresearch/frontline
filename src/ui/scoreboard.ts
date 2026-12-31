import { scoreboard, teams } from '../game/domination'
import type { Match } from '../game/match'
import { timer } from '../view/draw'

// Los nombres de una sala externa se tratan siempre como texto.
function nameOf(name: string) {
  const span = document.createElement('span')
  span.textContent = String(name).slice(0, 24)
  return span.innerHTML
}
export function rankings(m: Match) {
  const d = m.dom!,
    rows = m.standings ?? scoreboard(m)
  const side = (
    team: number,
  ) => `<section class="team team${team}"><div class="teamBar"><b>${teams[team]} ${team === m.player.team ? '<small>Tu equipo</small>' : ''}</b><strong>${Number(d.scores[team])}</strong></div>
 <table><thead><tr><th>Operador</th><th>Bajas</th><th>Muertes</th><th>Capt.</th><th>Def.</th><th>Pts.</th></tr></thead><tbody>${rows
   .filter((r) => r.team === team)
   .map(
     (r, i) =>
       `<tr class="${r.id === 0 ? 'self' : r.left ? 'gone' : ''}"><td>${i + 1} · ${nameOf(r.name)}${r.left ? ' (salió)' : ''}</td><td>${Number(r.kills)}</td><td>${Number(r.deaths)}</td><td>${Number(r.captures)}</td><td>${Number(r.defenses)}</td><td>${Number(r.points)}</td></tr>`,
   )
   .join('')}</tbody></table></section>`
  return `<div class="ranking"><div class="boardTitle">Dominación &nbsp; / &nbsp; Dársena 09 <b>${timer(Math.ceil(Number(d.remaining)))} &nbsp; · &nbsp; Meta ${Number(d.limit)}</b></div><div class="sides">${side(1)}${side(2)}</div><div class="boardFoot">Captura +200 &nbsp; · &nbsp; Baja +100 &nbsp; · &nbsp; Defensa +50</div></div>`
}
