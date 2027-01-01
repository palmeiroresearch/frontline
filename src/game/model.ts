import { defaultKit } from './support'
import { plate } from './armor'
import { xy, type Point } from '../core/math'
import { weapon, type Weapon } from './rules'

export interface Input {
  x: number
  y: number
  target: Point
  run: boolean
  fire: boolean
  ads: boolean
  actions: string[]
}
export const idle = (): Input => ({
  x: 0,
  y: 0,
  target: xy(0, 0),
  run: false,
  fire: false,
  ads: false,
  actions: [],
})
export type Car = Point & { a: number; boat: boolean; hp: number; driver?: Actor }
export type Item = Point & {
  kind: 'crate' | 'cash' | 'med' | 'ammo' | 'armor' | 'weapon' | 'shop' | 'contract' | 'support'
  support?: number
  gun?: Weapon
  rare?: boolean
  amount?: number
  drop?: Point & { at: number }
  used?: boolean
}
export type Projectile = Point & { vx: number; vy: number; life: number; owner: Actor; dmg: number }
export type Strike = Point & {
  kind: number
  angle: number
  owner: Actor
  age: number
  start: Point
  flight?: import('./swarm').Flight
  delay: number
  count: number
}
export type Event = Point & {
  kind:
    | 'shot'
    | 'hit'
    | 'spark'
    | 'blast'
    | 'flyby'
    | 'airHit'
    | 'swarm'
    | 'droneHit'
    | 'step'
    | 'pickup'
    | 'plate'
    | 'crate'
    | 'kill'
    | 'reload'
    | 'flash'
    | 'scan'
    | 'smoke'
    | 'track'
  value: number
  angle: number
  source: number
}
export class Actor {
  human = false
  team = 0
  deaths = 0
  streak = 0
  captures = 0
  defenses = 0
  respawnAt = 0
  preference = -1
  spawnSector = 0
  objective = -1
  orderUntil = 0
  left = false
  disconnected = false
  hp = 100
  armor = plate
  cash = 0
  med = 1
  kills = 0
  damage = 0
  angle = 0
  speed = 0
  walk = 0
  stride = 0.75
  heal = 0
  blind = 0
  slide = 0
  slideCd = 0
  slideDir = 0
  stamina = 100
  shotAt = -10
  hitAt = -10
  hitFrom = 0
  belt: number[] = []
  kit = defaultKit()
  inventory = [1, 0, 1, 0, 0, 0, 0, 0]
  guns: (Weapon | null)[] = [null, weapon(0)]
  slot = 1
  get current() {
    return this.guns[this.slot]!
  }
  car?: Car
  landedAt = 0
  reaction = 0
  rest = 0
  think = 0
  strafe = 1
  target?: Actor
  seen?: Point
  memory = 0
  goal?: Point
  path: Point[] = []
  dir = 0
  pace = 0
  skill = 1
  stuck = 0
  altitude = 0
  flight: 'plane' | 'fall' | 'chute' | 'ground' = 'ground'
  jumpTime = 0
  jumpHeading = 0
  jumpedAt = 0
  openedAt = 0
  openingTurn = 0
  airX = 0
  airY = 0
  sink = 0
  finalApproach = false
  safeUntil = 0
  landing = xy(0, 0)
  constructor(
    public id: number,
    public name: string,
    public x: number,
    public y: number,
  ) {}
}
