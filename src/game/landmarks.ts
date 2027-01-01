import { xy } from '../core/math'
import type { House, Solid } from './island'

export const runway = { x: 832, y: 2464, w: 272, h: 3264 }
export const stadium = { x: 5504, y: 4320, w: 1152, h: 928 }
export const pitch = { x: 5664, y: 4512, w: 832, h: 544 }
export const terminal: House = {
  x: 1216,
  y: 3536,
  w: 640,
  h: 1120,
  style: 4,
  loot: [
    [62, 70],
    [575, 336],
    [60, 683],
    [560, 1055],
    [316, 455],
    [310, 890],
  ].map(([x, y]) => xy(1216 + x, 3536 + y)),
}
export const hospital: House = {
  x: 3232,
  y: 4672,
  w: 704,
  h: 640,
  style: 5,
  loot: [
    [50, 118],
    [250, 52],
    [409, 150],
    [643, 50],
    [51, 530],
    [240, 580],
    [404, 490],
    [650, 566],
  ].map(([x, y]) => xy(3232 + x, 4672 + y)),
}
export const lockerRooms: House[] = Array.from({ length: 4 }, (_, i) => {
  const x = stadium.x + (i % 2 ? 960 : 0),
    y = stadium.y + (i > 1 ? 768 : 0)
  return { x, y, w: 192, h: 160, style: 6 + i, loot: [xy(x + (i % 2 ? 144 : 48), y + 82)] }
})
export const lighthouse = xy(1240, 6040)
type Add = (type: Solid['type'], x: number, y: number, w: number, h: number) => void
// Todas las aperturas se recortan en los muros físicos. Los huecos interiores
// quedan libres y los accesos exteriores alternan puertas y pasillos abiertos.
function partition(
  add: Add,
  x: number,
  y: number,
  length: number,
  vertical: boolean,
  gaps: number[],
  door = false,
  span = 80,
) {
  const part = (type: Solid['type'], from: number, n: number) => {
    if (n > 0)
      add(
        type,
        x + (vertical ? 0 : from),
        y + (vertical ? from : 0),
        vertical ? 12 : n,
        vertical ? n : 12,
      )
  }
  let prev = 0
  for (const gap of gaps) {
    part('wall', prev, gap - span / 2 - prev)
    if (door) part('door', gap - span / 2, span)
    prev = gap + span / 2
  }
  part('wall', prev, length - prev)
}
export function complexes(add: Add) {
  for (const h of [terminal, hospital]) {
    const { x, y, w, h: height } = h
    const air = h === terminal
    for (const side of [0, 1]) {
      partition(add, x, y + side * (height - 12), w, false, air ? [320] : [80, 636], true)
      partition(add, x + side * (w - 12), y, height, true, air ? [150, 630, 970] : [320], !!side, 96)
    }
    if (air) {
      // Cuatro salas laterales por lado y un vestíbulo longitudinal de doble acceso.
      for (const side of [0, 1]) {
        const u = x + (side ? 448 : 0)
        for (const k of [280, 560, 840]) partition(add, u, y + k - 6, 192, false, [92], false, 72)
        partition(add, x + (side ? 448 : 180), y, 1120, true, [141, 408, 712, 977])
        for (const k of [216, 487, 771, 878]) add('seat', u + 48, y + k, 88, 25)
      }
      for (const k of [212, 636]) {
        for (const dx of [250, 355]) add('desk', x + dx, y + k, 40, 78)
      }
      add('desk', x + 257, y + 515, 126, 32)
      for (const k of [360, 797]) add('seat', x + 272, y + k, 95, 26)
    } else {
      // Ocho salas comunicadas en parejas. El pasillo central tiene dos rutas.
      for (const side of [0, 1]) {
        const v = y + (side ? 436 : 0)
        for (const dx of [176, 528]) partition(add, x + dx - 6, v, 204, true, [105], false, 72)
        add('wall', x + 346, v, 12, 204)
        partition(add, x, y + (side ? 424 : 204), 704, false, [93, 263, 440, 610])
        for (const [i, dx] of [109, 292, 477, 570].entries()) {
          add('bed', x + dx, v + (side ? 82 : i % 2 ? 105 : 41), 39, 76)
        }
      }
      for (const dx of [138, 432]) add('desk', x + dx, y + 300, 134, 40)
      for (const dx of [32, 605]) for (const dy of [234, 382]) add('seat', x + dx, y + dy, 65, 22)
    }
  }
  // Cuatro vestuarios con salidas independientes al anillo y a las gradas.
  for (const [i, b] of lockerRooms.entries()) {
    partition(add, b.x, b.y + (i > 1 ? 0 : b.h - 12), b.w, false, [96], true, 72)
    partition(add, b.x + (i % 2 ? 0 : b.w - 12), b.y, b.h, true, [80], false, 68)
    add('seat', b.x + 60, b.y + (i > 1 ? 111 : 24), 72, 21)
  }
  const { x, y, w, h } = stadium
  for (const side of [0, 1]) {
    const v = y + side * (h - 12),
      u = x + side * (w - 12)
    partition(add, x, v, w, false, [260, 576, 892], false, 92)
    partition(add, u, y, h, true, [210, 464, 718], false, 88)
    for (const dx of [316, 426, 630, 740]) add('stand', x + dx, y + (side ? 795 : 62), 96, 71)
    for (const dy of [261, 348, 506, 593]) add('stand', x + (side ? 1046 : 56), y + dy, 50, 74)

    // Banquillos y protectores a los lados del túnel.
    for (const dx of [391, 667]) add('seat', x + dx, y + (side ? 761 : 150), 94, 22)
  }
}
