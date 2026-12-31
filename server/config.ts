import { readFileSync } from 'node:fs'
import { planLobby, type Mode } from '../src/game/rules'
import defaults from './config.json'
export type Config = Omit<typeof defaults, 'allowedOrigins' | 'mode'> & {
  mode: Mode
  allowedOrigins: string[]
}
export function configure(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Configuración inválida')
  for (const key of Object.keys(value))
    if (!Object.hasOwn(defaults, key)) throw Error('Opción desconocida · ' + key)
  const c = { ...defaults, ...value } as Config
  const range = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
  if (c.mode === 'domination') {
    if (!Object.hasOwn(value, 'capacity')) c.capacity = 12
    if (!Object.hasOwn(value, 'name')) c.name = 'Dársena 09'
    if (!c.fillBots && !Object.hasOwn(value, 'minHumans')) c.minHumans = 2
    c.flight = false
  }
  planLobby(c, 0)
  if (
    !['royale', 'domination'].includes(c.mode) ||
    !range(c.scoreLimit, 10, 500) ||
    !range(c.duration, 30, 900) ||
    (c.mode === 'domination' && (!range(c.capacity, 2, 24) || (!c.fillBots && c.minHumans < 2))) ||
    !range(c.port, 1, 65535) ||
    !range(c.capacity, 1, 60) ||
    !range(c.skill, 0, 3) ||
    !range(c.countdown, 0, 300) ||
    !range(c.reconnectSeconds, 0, 180) ||
    !range(c.maxConnections, c.capacity, 300) ||
    ![10, 12, 15, 20, 30].includes(c.snapshotHz) ||
    !Number.isFinite(c.pace) ||
    c.pace < 0.25 ||
    c.pace > 4 ||
    typeof c.flight !== 'boolean' ||
    typeof c.fillBots !== 'boolean' ||
    ![c.host, c.database, c.name].every((s) => typeof s === 'string' && s.trim()) ||
    c.name.length > 48 ||
    !Array.isArray(c.allowedOrigins) ||
    !c.allowedOrigins.every((u: string) => /^https?:\/\//.test(u) && new URL(u).origin === u)
  )
    throw Error('Revisa los valores de configuración en docs/servidor.md')
  return c
}
export function readConfig(path: string) {
  return configure(JSON.parse(readFileSync(path, 'utf8')))
}
