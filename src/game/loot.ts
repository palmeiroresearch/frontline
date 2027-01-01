import { runway, pitch, stadium } from './landmarks'
import { angle, dist2, inside, offset, TAU, type Point } from '../core/math'
import { asphalt, districts, river, water } from './island'
import type { Item } from './model'
import type { Match } from './match'

// Los objetos ya tienen destino al crearse. Los clientes solo representan la trayectoria.
export const tossTime = 0.42
export const settled = (item: Item, time: number) => !item.drop || time - item.drop.at >= tossTime
export function scatter(m: Match, start: Point, list: Omit<Item, 'x' | 'y'>[], away?: Point) {
  const room = m.map.room(start),
    heading = away ? angle(away, start) : m.rng(0, TAU)
  const taken: Point[] = []
  for (const [j, item] of list.entries()) {
    let best = -Infinity,
      dest: Point = start
    const aim = heading + (TAU * j) / list.length
    for (const d of [47, 63, 34, 79, 23]) {
      for (let i = 0; i < 24; i++) {
        const a = aim + (Math.ceil(i / 2) * (i % 2 ? -1 : 1) * TAU) / 24
        const q = offset(start, d, a)
        if (
          m.map.block(q, 13) ||
          m.map.room(q) !== room ||
          (!room && water(q) && !water(start)) ||
          m.map.ray(start, q, 3) <= 1
        )
          continue
        const clearance = taken.reduce((n, p) => Math.min(n, dist2(q, p)), 1600)
        const score =
          clearance - Math.abs(d - 47) * 3 - i * 8 - (away && dist2(away, q) < 31 ** 2 ? 350 : 0)
        if (score > best) {
          best = score
          dest = q
        }
        if (best >= 1599) break
      }
      if (best >= 1520) break
    }
    taken.push(dest)
    m.loot.push({ ...item, x: dest.x, y: dest.y, drop: { x: start.x, y: start.y, at: m.time } })
  }
}
export function populate(m: Match) {
  const rng = m.rng
  for (const h of m.map.houses) {
    const spots = h.loot ?? [{ x: h.x + 43, y: h.y + 36 }]
    for (const p of spots) {
      if (m.map.block(p, 15)) throw Error('Caja bloqueada en ' + p.x + ', ' + p.y)
      m.loot.push({ ...p, kind: 'crate', rare: rng() < 0.24 })
    }
  }
  for (const [i, [, x, y]] of districts.entries()) {
    if (districts[i][0] === 'Estadio') {
      // Los dos túneles quedan libres y los coches se aparcan fuera del recinto.
      m.loot.push(
        { x: 5560, y: 4784, kind: 'shop' },
        { x: 6598, y: 4784, kind: 'contract' },
        { x: 5775, y: 4444, kind: 'crate', rare: true },
        { x: 6384, y: 5134, kind: 'crate' },
        { x: 5775, y: 5134, kind: 'ammo' },
      )
      m.cars.push({ ...m.map.free({ x: 6040, y: 5318 }, 40), hp: 220, a: 0, boat: false })
      continue
    }
    const anchor = { x, y }
    const find = (distance: number, dir: number, car = false) => {
      for (let k = 0; k < 144; k++) {
        const p = offset(anchor, k < 12 ? distance : 65 + (k % 7) * 32, dir + k * 2.4)
        if (
          inside(p, runway, 40) ||
          inside(p, pitch, car ? 62 : 52) ||
          (car && inside(p, stadium, 40)) ||
          m.map.block(p, car ? 39 : 22) ||
          m.map.room(p) ||
          water(p) ||
          (!car && asphalt(p)) ||
          m.loot.some((b) => dist2(b, p) < 68 ** 2) ||
          m.cars.some((b) => dist2(b, p) < 84 ** 2)
        )
          continue
        return p
      }
      throw Error('Sin posición de botín en ' + districts[i][0])
    }
    m.loot.push({ ...find(102, -0.78), kind: 'shop' })
    m.cars.push({ ...find(112, 3, true), hp: 220, a: rng(0, TAU), boat: false })
    for (let n = 0; n < 2; n++)
      m.loot.push({ ...find(n ? 177 : 90, rng(0, TAU)), kind: 'crate', rare: n === 0 })
    m.loot.push({ ...find(182, 2.5), kind: 'contract', rare: i % 4 === 1 })
    m.loot.push({ ...find(201, rng(0, TAU)), kind: (['ammo', 'med', 'cash', 'armor'] as const)[i % 4] })
  }
  for (const y of [1120, 2200, 2780, 3630, 4720, 5210, 5920, 6930]) {
    const x = river(y)
    if (water({ x, y })) m.cars.push({ x, y, a: Math.PI / 2, hp: 180, boat: true })
  }
}
