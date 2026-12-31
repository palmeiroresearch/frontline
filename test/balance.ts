// Mismas semillas y tamaño de sala en cada ejecución. Todo el combate se simula
// con la IA del juego, incluido el primer asiento, sin entrada humana.
import { Match } from '../src/game/match'
import { idle } from '../src/game/model'
import { dist } from '../src/core/math'
import { bases, radius } from '../src/game/dock'

const rounds = Number(process.argv[2] ?? 12)
if (!Number.isSafeInteger(rounds) || rounds < 1)
  throw new Error('Indica una cantidad positiva de rondas')
for (const count of [6, 12, 16, 24]) {
  const wins = [0, 0, 0],
    deployments = [0, 0, 0, 0],
    first = [0, 0]
  let danger = 0,
    exposed = 0,
    elapsed = 0
  for (let i = 0; i < rounds; i++) {
    const m = new Match(
      { mode: 'domination', count, flight: false, pace: 1, skill: 1 },
      1601 + i * 7 + count,
    )
    m.player.human = false
    const input = idle()
    const entered = [false, false]
    while (!m.finished) {
      const before = m.actors.map((a) => a.hp)
      m.step(input)
      for (const a of m.actors) {
        if (!a.hp) continue
        const k = a.team - 1
        if (!entered[k] && dist(a, bases[k * 2]) <= radius) {
          entered[k] = true
          first[k] += m.time
        }
        if (before[a.id]) continue
        deployments[a.spawnSector]++
        const opponent = (b: typeof a) => b.hp && b.team !== a.team
        if (m.actors.some((b) => opponent(b) && dist(a, b) < 280)) danger++
        if (m.actors.some((b) => opponent(b) && dist(a, b) < 960 && m.map.ray(b, a) > 1)) exposed++
      }
    }
    if (!entered.every(Boolean)) throw new Error('Un equipo no alcanzó su bandera de inicio')
    wins[m.dom!.winner]++
    elapsed += m.time
  }
  console.log({
    jugadores: count,
    empates: wins[0],
    marea: wins[1],
    ascua: wins[2],
    reapariciones: deployments,
    cercanas: danger,
    expuestas: exposed,
    primeraBandera: first.map((t) => +(t / rounds).toFixed(2)),
    duracion: Math.round(elapsed / rounds),
  })
}
