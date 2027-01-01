import type { Match } from './match'
import type { Actor } from './model'
import { scatter } from './loot'
import { gear, guns, curtainId } from './rules'

export const supportIds = [3, 7, 4, 5, 6]
export const thresholds = [3, 4, 5, 8, 12]
export const shortNames = ['FRAG', 'FLASH', 'HUMO', 'UAV', 'MORT.', 'AIRE', 'ENJ.', 'CORT.']
export const defaultKit = () => ({ primary: 1, supports: [3, 4, 5, 6] })
export type Kit = ReturnType<typeof defaultKit>
export function validKit(data: unknown): data is Kit {
  const k = data as Kit
  return (
    !!k &&
    Number.isInteger(k.primary) &&
    k.primary >= 1 &&
    k.primary < guns.length &&
    Array.isArray(k.supports) &&
    k.supports.length === 4 &&
    new Set(k.supports).size === 4 &&
    k.supports.every((v) => supportIds.includes(v))
  )
}
export const isSupport = (id: number) => supportIds.includes(id)
export const supportAtShop = (id: number) => (id === curtainId ? 7 : id >= 3 && id <= 6 ? id : -1)
export function reward(m: Match, a: Actor) {
  if (!m.dom || !a.human) return
  const id = supportIds[thresholds.indexOf(a.streak)]
  if (!a.kit.supports.includes(id)) return
  a.inventory[id] = Math.min(gear[id].max, a.inventory[id] + 1)
  m.note('Racha · ' + gear[id].name, a)
}
// Orden de adquisición. Al sustituir se expulsa la más antigua por defecto.
export function giveSupport(m: Match, a: Actor, id: number) {
  if (m.dom || !isSupport(id)) return
  if (!m.training) {
    if (a.belt.length === 2) {
      const old = a.belt.shift()!
      a.inventory[old]--
      scatter(m, a, [{ kind: 'support', support: old }])
      if (m.selected === old) m.selected = -1
    }
    a.belt.push(id)
  }
  a.inventory[id]++
  m.note('Racha · ' + gear[id].name, a)
}
export function spend(a: Actor, id: number) {
  a.inventory[id]--
  const index = a.belt.indexOf(id)
  if (index !== -1) a.belt.splice(index, 1)
}
export function equipped(m: Match) {
  const a = m.player
  return m.dom
    ? [0, 1, 2, ...supportIds.filter((i) => a.kit.supports.includes(i))]
    : m.training
      ? [0, 1, 2, ...supportIds]
      : [0, 1, 2, a.belt[0] ?? -1, a.belt[1] ?? -1]
}
