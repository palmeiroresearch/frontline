export interface LobbyRules {
  capacity: number
  minHumans: number
  fillBots: boolean
}
// Compartido con el servidor dedicado. La capacidad incluye a los humanos.
export function planLobby(rules: LobbyRules, humans: number) {
  const { capacity, minHumans, fillBots } = rules
  if (
    ![capacity, minHumans, humans].every(Number.isInteger) ||
    capacity < 1 ||
    capacity > 60 ||
    minHumans < 1 ||
    minHumans > capacity ||
    humans < 0 ||
    humans > capacity
  )
    throw RangeError('Sala no válida')
  const waiting = Math.max(0, minHumans - humans)
  return { ready: waiting === 0, waiting, bots: waiting === 0 && fillBots ? capacity - humans : 0 }
}
export const modes = {
  royale: { family: 'Battle Royale', map: 'Isla Bruma' },
  domination: { family: 'Frente táctico', map: 'Dársena 09' },
}
export type Mode = keyof typeof modes
export type Options = {
  mode?: Mode
  scoreLimit?: number
  duration?: number
  count: number
  skill: number
  pace: number
  flight: boolean
}
export const defaults: Options = { count: 40, skill: 1, pace: 1, flight: true }
export const difficulties = ['Recluta', 'Normal', 'Veterano', 'Élite']
export const guns = [
  {
    name: 'Víbora',
    type: 'Pistola',
    mag: 15,
    stock: 60,
    dmg: 24,
    interval: 0.23,
    spread: 0.036,
    speed: 880,
    reload: 1.1,
    pellets: 1,
    range: 500,
    price: 0,
  },
  {
    name: 'Fénix M4',
    type: 'Fusil de asalto',
    mag: 30,
    stock: 120,
    dmg: 28,
    interval: 0.115,
    spread: 0.033,
    speed: 1050,
    reload: 1.55,
    pellets: 1,
    range: 670,
    price: 1500,
  },
  {
    name: 'Lince',
    type: 'Subfusil',
    mag: 40,
    stock: 160,
    dmg: 18,
    interval: 0.072,
    spread: 0.072,
    speed: 820,
    reload: 1.32,
    pellets: 1,
    range: 410,
    price: 1000,
  },
  {
    name: 'Cóndor',
    type: 'Francotirador',
    mag: 5,
    stock: 25,
    dmg: 104,
    interval: 1.12,
    spread: 0.003,
    speed: 1650,
    reload: 2.4,
    pellets: 1,
    range: 940,
    price: 3000,
  },
  {
    name: 'Martillo',
    type: 'Escopeta',
    mag: 7,
    stock: 35,
    dmg: 19,
    interval: 0.75,
    spread: 0.22,
    speed: 810,
    reload: 1.9,
    pellets: 8,
    range: 265,
    price: 1200,
  },
]
export function weapon(id: number) {
  const g = guns[id]
  return { id, ammo: g.mag, stock: g.stock, cool: 0, reload: 0 }
}
export type Weapon = ReturnType<typeof weapon>
export const gear = [
  { name: 'Fragmentación', key: 'G', price: 600, max: 4, r: 102 },
  { name: 'Flash', key: 'F', price: 800, max: 2, r: 155 },
  { name: 'Humo', key: 'X', price: 500, max: 3, r: 120 },
  { name: 'UAV', key: '4', price: 1500, max: 2, r: 0 },
  { name: 'Mortero', key: '5', price: 2500, max: 1, r: 148 },
  { name: 'Ataque aéreo', key: '6', price: 4500, max: 1, r: 265 },
  { name: 'Enjambre', key: '7', price: 6000, max: 1, r: 300 },
  { name: 'Cortina de humo', key: '8', price: 2000, max: 1, r: 82 },
]
export const curtainId = 10 + guns.length - 1
export const store = [
  ...gear.slice(0, 7).map((g, i) => ({ label: g.name, cost: g.price, id: i })),
  { label: 'Placa de blindaje', cost: 250, id: 7 },
  { label: 'Munición', cost: 400, id: 8 },
  { label: 'Dos botiquines', cost: 500, id: 9 },
  ...guns.slice(1).map((w, i) => ({ label: w.name, cost: w.price, id: i + 10 })),
  { label: gear[7].name, cost: gear[7].price, id: curtainId },
]
export const STEP = 1 / 60
