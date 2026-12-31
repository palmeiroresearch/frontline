import { Match } from '../src/game/match'
import { idle } from '../src/game/model'
import { defaults, STEP } from '../src/game/rules'

for (const count of [20, 40, 60]) {
  const samples: number[] = []
  const counts = []
  for (let r = 0; r < 4; r++) {
    const m = new Match({ ...defaults, count }, (r + 3) * 912373)
    const i = idle()
    for (let k = 0; k < 30 / STEP; k++) {
      // Mantener vivo al observador asegura la misma duración de cada muestra.
      m.player.hp = 10000
      i.actions = k === 240 ? ['Space'] : []
      const start = performance.now()
      m.step(i)
      samples.push(performance.now() - start)
    }
    counts.push(m.alive)
  }
  samples.sort((a, b) => a - b)
  console.log({
    combatientes: count,
    pasos: samples.length,
    msPorPaso: +(samples.reduce((s, n) => s + n) / samples.length).toFixed(3),
    p95ms: +samples[Math.floor(samples.length * 0.95)].toFixed(3),
    vivosA30s: counts,
  })
}
