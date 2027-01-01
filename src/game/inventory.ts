import { giveSupport, supportIds, supportAtShop } from './support'
import { dist, inside, offset, type Point } from '../core/math'
import type { Actor, Item } from './model'
import { gear, guns, store, weapon, type Weapon } from './rules'
import type { Match } from './match'
import { scatter, settled } from './loot'
import { maxArmor, plate } from './armor'
function addPlate(m: Match, a: Actor) {
  a.armor = Math.min(maxArmor, a.armor + plate)
  m.event('plate', a, 2)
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
  if (item.used || item.kind !== 'crate') return
  item.used = true
  const w = weapon(item.rare && m.rng() < 0.5 ? 3 : Math.floor(m.rng(1, 5)))
  const extras: Omit<Item, 'x' | 'y'>[] = [{ kind: 'cash', amount: item.rare ? 1250 : 500 }]
  if (item.rare || m.rng() < 0.58) extras.push({ kind: 'med' })
  if (item.rare || m.rng() < 0.56) extras.push({ kind: 'armor' })
  if (extras.length === 1 || m.rng() < 0.35) extras.push({ kind: 'ammo' })
  // Las granadas son equipo normal. Una racha aparece como objeto independiente.
  if (!m.training && m.rng() < (item.rare ? 0.03 : 0.01))
    extras.push({ kind: 'support', support: supportIds[Math.floor(m.rng(0, supportIds.length))] })
  const slot = Math.floor(m.rng(0, 3))
  a.inventory[slot] = Math.min(gear[slot].max, a.inventory[slot] + 1)
  const first = !a.guns[0]
  if (first) equip(a, w, m)
  else
    m.loot.push({
      x: item.x,
      y: item.y,
      kind: 'weapon',
      gun: w,
      drop: { x: item.x, y: item.y, at: m.time },
    })
  scatter(m, item, extras, a)
  if (a.human) m.note(first ? 'Caja · ' + guns[w.id].name + ' equipada' : 'Caja · ' + guns[w.id].name, a)
  m.event('crate', item, Number(item.rare))
  m.event('pickup', a)
}
export function collect(m: Match, a: Actor) {
  for (const item of m.loot) {
    if (
      item.used ||
      !settled(item, m.time) ||
      Math.abs(item.x - a.x) > 28 ||
      dist(a, item) > 28 ||
      item.kind === 'crate' ||
      item.kind === 'support' ||
      item.kind === 'weapon' ||
      item.kind === 'shop' ||
      item.kind === 'contract' ||
      m.map.ray(a, item, 1) <= 1
    )
      continue
    if (item.kind === 'armor' && a.armor >= maxArmor) continue
    item.used = true
    if (item.kind === 'cash') a.cash += item.amount ?? 400
    if (item.kind === 'armor') addPlate(m, a)
    if (item.kind === 'med') a.med++
    if (item.kind === 'ammo') a.current.stock += guns[a.current.id].mag * 2
    if (a.human) {
      m.note(
        { cash: '+$' + (item.amount ?? 400), armor: '+1 placa', med: '+1 botiquín', ammo: 'Munición' }[
          item.kind
        ],
        a,
      )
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
    if (
      o.used ||
      !settled(o, m.time) ||
      Math.abs(o.x - a.x) > 50 ||
      !['shop', 'crate', 'weapon', 'contract', 'support'].includes(o.kind)
    )
      continue
    const n = dist(a, o)
    if (n < d && m.map.ray(a, o, 1) > 1) {
      d = n
      item = o
    }
  }
  if (item) {
    const label =
      item.kind === 'support'
        ? 'Tomar ' +
          gear[item.support!].name +
          (a.belt.length === 2 ? ' · Sale ' + gear[a.belt[0]].name + ' [Z]' : '')
        : item.kind === 'crate'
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
    if (i.kind === 'support' && i.support !== undefined && !m.dom) {
      i.used = true
      giveSupport(m, a, i.support)
      m.event('pickup', a)
    }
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
  if (m.dom || !p.hp || !s || !m.shopping || p.cash < s.cost || m.finished) return false
  const support = supportAtShop(id)
  if (support >= 0)
    return m.training ? p.inventory[support] < gear[support].max : p.inventory[support] < 2
  if (id < 3) return p.inventory[id] < gear[id].max
  if (id === 7) return p.armor < maxArmor
  if (id >= 10) return !p.guns.some((w) => w?.id === id - 9)
  return true
}
export function buy(m: Match, id: number, replacement = 0) {
  if (!canBuy(m, id)) return
  const p = m.player
  p.cash -= store[id].cost
  const support = supportAtShop(id)
  if (support >= 0) {
    if (replacement === 1 && p.belt.length === 2) p.belt.reverse()
    giveSupport(m, p, support)
  }
  if (id < 3) p.inventory[id]++
  if (id === 7) addPlate(m, p)
  if (id === 8) p.current.stock += 3 * guns[p.current.id].mag
  if (id === 9) p.med += 2
  if (id >= 10 && support < 0) equip(p, weapon(id - 9), m)
  m.event('pickup', p)
}
