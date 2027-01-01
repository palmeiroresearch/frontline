import type { items } from '../../server/snapshot'
import type { Options, Mode } from '../game/rules'
import type { snapshot } from '../../server/snapshot'

export const protocol = 3
export const commands = [
  'Space',
  'KeyR',
  'KeyE',
  'KeyQ',
  'KeyV',
  'KeyH',
  'KeyG',
  'KeyF',
  'KeyX',
  'KeyC',
  'KeyT',
  'Digit1',
  'Digit2',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Escape',
]
export type Frame = ReturnType<typeof snapshot>
export interface Totals {
  games: number
  wins: number
  kills: number
  damage: number
  best: number
  time: number
}
export interface Room {
  type: 'room'
  name: string
  mode: Mode
  scoreLimit: number
  duration: number
  capacity: number
  minHumans: number
  fillBots: boolean
  count: number
  seconds: number | null
  manual?: boolean
  locked?: boolean
  notice?: string
  flight: boolean
  skill: number
  names: string[]
}
export type Packet =
  | { type: 'items'; from: number; items: ReturnType<typeof items>; used: number[] }
  | Room
  | Frame
  | { type: 'hello'; token: string; stats: Totals; domination: Totals; version: number }
  | {
      type: 'start'
      options: Options
      flight: { from: { x: number; y: number }; to: { x: number; y: number } }
      id: number
    }
  | { type: 'error'; reason: string }
