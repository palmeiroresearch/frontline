import { dist, inside, offset, type Point } from '../core/math'
import type { Actor, Item } from './model'
import { gear, guns, store, weapon, type Weapon } from './rules'
import type { Match } from './match'
import { districts, water, river } from './island'

export function populate(m: Match) {
  const rng = m.rng
  for (const h of m.map.houses) {
    m.loot.push({ x: h.x + 43, y: h.y + 36, kind: 'crate', rare: rng() < 0.24 })
    m.loot.push({ x: h.x + h.w - 38, y: h.y + h.h - 32, kind: 'cash' })
    if (h.w >= 210) m.loot.push({ x: h.x + 48, y: h.y + h.h / 2, kind: 'armor' })
  }
  for (let i = 0; i < 195; i++) {
    const q = m.spawn()
    const kind = (
      ['crate', 'ammo', 'cash', 'med', 'armor', 'contract', 'crate', 'cash', 'ammo', 'crate'] as const
    )[i % 10]
    m.loot.push({ ...q, kind, rare: rng() < 0.22 })
  }
  for (const [, x, y] of districts) {
    const q = m.map.free({ x: x + 72, y: y - 72 }, 25)
    m.loot.push({ ...q, kind: 'shop' })
    const car = m.map.free({ x: x - 96, y: y + 14 }, 29)
    m.cars.push({ ...car, hp: 220, a: rng(0, 6), boat: false })
    const crate = m.map.free({ x: x + 25, y: y + 55 })
    m.loot.push({ ...crate, kind: 'crate', rare: true })
  }
  for (const y of [750, 1320, 1820, 2480, 2990, 3630]) {
    const x = river(y)
    if (water({ x, y })) m.cars.push({ x, y, a: Math.PI / 2, hp: 180, boat: true })
  }
}
export function equip(a: Actor, w: Weapon, m: Match, p: Point = a) {
  const slot = !a.guns[0] ? 0 : a.guns[1]?.id === 0 ? 1 : a.slot
  const prev = a.guns[slot]
  if (prev) {
    prev.reload = 0
    m.loot.push({ x: p.x, y: p.y, kind: 'weapon', gun: prev })
  }
  a.guns[slot] = w
  a.slot = slot
}
export function open(m: Match, a: Actor, item: Item) {
  item.used = true
  const w = weapon(item.rare && m.rng() < 0.5 ? 3 : Math.floor(m.rng(1, 5)))
  a.cash += item.rare ? 1250 : 500
  a.armor = Math.min(100, a.armor + (item.rare ? 55 : 25))
  a.inventory[Math.floor(m.rng(0, item.rare ? 5 : 3))]++
  if (!a.guns[0]) {
    equip(a, w, m)
    if (a.human) m.note('Caja · ' + guns[w.id].name + ' equipada', a)
  } else {
    m.loot.push({ x: item.x, y: item.y, kind: 'weapon', gun: w })
    if (a.human) m.note('Caja · blindaje y créditos', a)
  }
  m.event('pickup', a)
}
export function collect(m: Match, a: Actor) {
  for (const item of m.loot) {
    if (
      item.used ||
      Math.abs(item.x - a.x) > 28 ||
      dist(a, item) > 28 ||
      item.kind === 'crate' ||
      item.kind === 'weapon' ||
      item.kind === 'shop' ||
      item.kind === 'contract' ||
      m.map.ray(a, item, 1) <= 1
    )
      continue
    if (item.kind === 'armor' && a.armor >= 100) continue
    item.used = true
    if (item.kind === 'cash') a.cash += 400
    if (item.kind === 'armor') a.armor = Math.min(100, a.armor + 40)
    if (item.kind === 'med') a.med++
    if (item.kind === 'ammo') a.current.stock += guns[a.current.id].mag * 2
    if (a.human) {
      m.note({ cash: '+$400', armor: 'Blindaje', med: '+1 botiquín', ammo: 'Munición' }[item.kind], a)
      m.event('pickup', a)
    }
  }
}
export function nearby(m: Match) {
  const a = m.player
  if (a.car) return
  let item: Item | undefined,
    d = 49
  for (const o of m.loot) {
    if (o.used || Math.abs(o.x - a.x) > 50 || !['shop', 'crate', 'weapon', 'contract'].includes(o.kind))
      continue
    const n = dist(a, o)
    if (n < d && m.map.ray(a, o, 1) > 1) {
      d = n
      item = o
    }
  }
  if (item) {
    const label =
      item.kind === 'crate'
        ? 'Abrir caja' + (item.rare ? ' de élite' : '')
        : item.kind === 'weapon'
          ? 'Recoger ' + guns[item.gun!.id].name
          : item.kind === 'shop'
            ? 'Estación de compra'
            : item.rare
              ? 'Cazar al líder'
              : 'Aceptar contrato'
    return { label, item }
  }
  const door = m.map.nearDoor(a)
  if (door) return { label: door.open ? 'Cerrar puerta' : 'Abrir puerta', door }
}
export function interact(m: Match) {
  const o = nearby(m),
    a = m.player
  if (!o) return
  if (o.door) {
    const door = o.door
    if (door.open && m.actors.some((b) => b.hp > 0 && inside(b, door, 11))) return
    door.open = !door.open
    m.map.doorVersion++
    m.event('pickup', a)
  } else if (o.item) {
    const i = o.item
    if (i.kind === 'crate') open(m, a, i)
    if (i.kind === 'weapon') {
      i.used = true
      equip(a, i.gun!, m, i)
      m.event('pickup', a)
    }
    if (i.kind === 'shop') m.shopping = true
    if (i.kind === 'contract') {
      if (m.mission) return m.note('Ya tienes un contrato')
      const live = m.actors.filter((b) => b !== a && b.hp > 0).sort((a, b) => b.kills - a.kills)
      if (!live.length) return m.note('Sin objetivos')
      const target = live[i.rare ? 0 : Math.floor(m.rng(0, live.length))]
      i.used = true
      m.mission = {
        target,
        left: i.rare ? 120 : 95,
        pay: i.rare ? 5500 : 3000,
        point: offset(target, 55, m.rng(0, 6)),
        update: 8,
      }
      m.note('Objetivo · ' + target.name)
    }
  }
}
export function canBuy(m: Match, id: number) {
  const p = m.player,
    s = store[id]
  if (!s || !m.shopping || p.cash < s.cost || m.finished) return false
  if (id < 7) return p.inventory[id] < gear[id].max
  if (id === 7) return p.armor < 100
  if (id >= 10) return !p.guns.some((w) => w?.id === id - 9)
  return true
}
export function buy(m: Match, id: number) {
  if (!canBuy(m, id)) return
  const p = m.player
  p.cash -= store[id].cost
  if (id < 7) p.inventory[id]++
  if (id === 7) p.armor = 100
  if (id === 8) p.current.stock += 3 * guns[p.current.id].mag
  if (id === 9) p.med += 2
  if (id >= 10) equip(p, weapon(id - 9), m)
  m.event('pickup', p)
}
