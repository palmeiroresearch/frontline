import { random, TAU, xy } from '../core/math'
import { land, river, size } from '../game/island'
import { line, ring, rect, surface, place } from '../view/draw'
import { plane } from '../view/sprites'

// Cartografía generada localmente para la variante de bajo consumo.
export function lightCover() {
  const g = surface(1440, 900),
    r = random(96)
  rect(g, '#102634', 0, 0, 1440, 900)
  for (let y = 0; y < 900; y += 4)
    for (let x = 0; x < 1440; x += 4) {
      const p = xy(((x - 1000) * size) / 1000 + size / 2, ((y - 455) * size) / 1000 + size / 2)
      if (land(p) && Math.abs(p.x - river(p.y)) > 66)
        rect(g, r() < 0.48 ? '#234044' : '#274449', x, y, 4, 4)
    }
  for (let x = 0; x < 1440; x += 60) line(g, '#d3f5da16', 1, x, 0, x, 900)
  for (let y = 0; y < 900; y += 60) line(g, '#d3f5da16', 1, 0, y, 1440, y)
  for (const radius of [80, 160, 240, 320, 400]) ring(g, '#9adaad50', 990, 445, radius, 1.6)
  for (let i = 0; i < 48; i++) {
    const a = (i * TAU) / 48,
      rad = i % 4 === 0 ? 372 : 388
    line(
      g,
      '#91dbc5b8',
      2,
      990 + Math.cos(a) * rad,
      445 + Math.sin(a) * rad,
      990 + Math.cos(a) * 400,
      445 + Math.sin(a) * 400,
    )
  }
  g.setLineDash([13, 12])
  line(g, '#f8eacb', 3, 508, 811, 1450, 96)
  g.setLineDash([])
  for (const [x, y] of [
    [737, 359],
    [1206, 273],
    [1022, 658],
    [880, 513],
    [1203, 577],
  ]) {
    ring(g, '#ff8938', x, y, 12, 2)
    rect(g, '#ff8938', x - 4, y - 4, 8, 8)
  }
  place(g, xy(990, 445), -0.65)
  g.scale(2.6, 2.6)
  plane(g)
  g.restore()
  const cover = 'url(' + g.canvas.toDataURL('image/webp', 0.87) + ')'
  document.documentElement.style.setProperty('--cover', cover)
  document.documentElement.style.setProperty('--bruma', cover)
  document.getElementById('theme')!.hidden = true
  document.getElementById('offline')!.textContent = 'Edición ligera'
}
