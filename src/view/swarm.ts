import { clamp, type Point } from '../core/math'
import { swarm, diving, patrol } from '../game/swarm'
import { gear } from '../game/rules'
import type { Strike } from '../game/model'
import { circle, glow, label, line, place, poly, rect, ring, surface, type Ctx } from './draw'

function airframe() {
  const g = surface(48)
  g.translate(24, 24)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const x = i * 11,
        y = j * 11
      line(g, '#101a24', 6, 0, 0, x, y)
      line(g, '#798897', 2, 0, 0, x, y)
      circle(g, '#142632c2', x, y, 8)
      ring(g, '#273642', x, y, 8, 2)
      ring(g, '#eaf8ff85', x, y, 6.5, 1)
      circle(g, '#bccacf', x, y, 2.5)
    }
  poly(g, '#0d1720', -12, -6, 6, -8, 12, -4, 12, 4, 6, 8, -12, 6)
  poly(g, '#96a6a8', -10, -4, 5, -6, 9, -3, 9, 3, 5, 6, -10, 4)
  rect(g, '#24343e', -5, -4, 8, 8)
  rect(g, '#ff7925', -9, -4, 3, 8)
  circle(g, '#0d1421', 9, 0, 4)
  circle(g, '#6bffff', 10, 0, 2)
  return g.canvas
}
const body = airframe()
export function drone(g: Ctx, p: Point, a: number, t: number, f = 0) {
  circle(g, '#0c171953', p.x + 14 * (1 - f), p.y + 25 * (1 - f), 13 - 6 * f)
  place(g, p, a)
  g.scale(1 - f * 0.52, 1 - f * 0.52)
  g.drawImage(body, -24, -24)
  const x = Math.cos(t * 41) * 6,
    y = Math.sin(t * 41) * 6
  for (const i of [-11, 11])
    for (const j of [-11, 11]) line(g, '#eefaff9f', 1.7, i - x, j - y, i + x, j + y)
  if (f || Math.sin(t * 9) > 0.36) glow(g, f ? '#ff4d23' : '#73fbff', -7, 0, 10)
  g.restore()
}
export function drawSwarm(g: Ctx, p: Point, t: number, s?: Strike) {
  const age = s?.age ?? t,
    r = gear[6].r,
    ink = s ? '#80ece0' : '#ffcf70'
  circle(g, s ? '#54dac614' : '#ffc2561a', p.x, p.y, r)
  g.save()
  g.setLineDash([18, 9])
  g.lineDashOffset = -t * 28
  ring(g, ink, p.x, p.y, r, 2)
  g.restore()
  place(g, p, t * 0.82)
  const scan = g.createLinearGradient(0, 0, r, 0)
  scan.addColorStop(0, '#71eac300')
  scan.addColorStop(1, '#71eac339')
  g.fillStyle = scan
  g.beginPath()
  g.moveTo(0, 0)
  g.arc(0, 0, r, -0.45, 0)
  g.fill()
  line(g, '#c0ffee73', 1.5, 0, 0, r, 0)
  g.restore()
  if (!s) {
    label(g, swarm.count + ' DRONES   /   FIJAR ZONA', p.x, p.y + 39, 15, ink, 'center', undefined, 3)
    return
  }
  const flight = s.flight!
  for (const d of flight.dummies) {
    if (!d.hp) continue
    circle(g, '#1b242b', d.x, d.y, 18)
    for (const k of [14, 8, 2]) ring(g, '#ff7146', d.x, d.y, k, 3)
    rect(g, '#172229', d.x - 20, d.y + 23, 40, 5)
    rect(g, '#ff7846', d.x - 20, d.y + 23, d.hp / 2, 5)
  }
  g.save()
  g.globalAlpha = clamp((swarm.life - age) * 2, 0, 1)
  for (let id = s.count; id < swarm.count; id++) {
    const pos = patrol(s, id, age)
    drone(g, pos, pos.a, t + id)
  }
  g.restore()
  for (const dive of flight.dives) {
    const pos = diving(s, dive, age),
      q = dive.point
    line(g, '#ff68379a', 1.6, pos.x, pos.y, q.x, q.y)
    ring(g, '#ff672c', q.x, q.y, 12 + 26 * (1 - pos.f), 2)
    drone(g, pos, pos.a, t, pos.f)
  }
}
