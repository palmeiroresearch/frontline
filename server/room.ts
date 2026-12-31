import { randomUUID, randomInt } from 'node:crypto'
import type WebSocket from 'ws'
import { selectSector } from '../src/game/deployment'
import { Match } from '../src/game/match'
import { planLobby } from '../src/game/rules'
import { buy, nearby } from '../src/game/inventory'
import type { Event } from '../src/game/model'
import { hurt } from '../src/game/combat'
import { InputBuffer } from './input'
import { items, snapshot } from './snapshot'
import type { Ledger } from './stats'
import type { Config } from './config'

type Client = {
  key: string
  name: string
  socket?: WebSocket
  input: InputBuffer
  deadline: number
  done: boolean
}
export function send(ws: WebSocket | undefined, data: unknown) {
  if (!ws || ws.readyState !== 1) return
  if (ws.bufferedAmount > 524288) {
    ws.terminate()
    return
  }
  ws.send(JSON.stringify(data))
}
export class Room {
  private clients: Client[] = []
  private match?: Match
  private starts?: number
  private announced = -1
  private round = ''
  private events: Event[] = []
  private tickNumber = 0
  private known = 0
  private used = new Set<number>()
  constructor(
    private config: Config,
    private ledger: Ledger,
  ) {}
  private notify(now: number) {
    const c = this.config,
      n = this.clients.length
    if (n < c.minHumans) this.starts = undefined
    else this.starts ??= now + c.countdown * 1000
    const seconds = this.starts === undefined ? null : Math.max(0, Math.ceil((this.starts - now) / 1000))
    this.announced = seconds ?? -1
    for (const cl of this.clients)
      send(cl.socket, {
        type: 'room',
        count: n,
        mode: c.mode,
        scoreLimit: c.scoreLimit,
        duration: c.duration,
        name: c.name,
        capacity: c.capacity,
        minHumans: c.minHumans,
        fillBots: c.fillBots,
        flight: c.flight,
        skill: c.skill,
        seconds,
        names: this.clients.map((x) => x.name),
      })
  }
  join(key: string, ws: WebSocket, name: string, now: number) {
    const found = this.clients.find((c) => c.key === key)
    if (found) {
      if (found.socket || found.done || now > found.deadline)
        return 'Esa plaza ya se utilizó en esta ronda.'
      found.socket = ws
      this.match!.actors[this.clients.indexOf(found)].disconnected = false
      found.input = new InputBuffer()
      this.sync(found, this.clients.indexOf(found))
      return
    }
    if (this.match) return 'La ronda ya empezó. Vuelve al terminar.'
    if (this.clients.length >= this.config.capacity) return 'Sala completa.'
    if (this.clients.some((c) => c.name.toLowerCase() === name.toLowerCase()))
      return 'Ese nombre está en uso.'
    this.clients.push({ socket: ws, name, key, input: new InputBuffer(), deadline: 0, done: false })
    this.notify(now)
  }
  detach(ws: WebSocket, now: number, leave = false) {
    const cl = this.clients.find((c) => c.socket === ws)
    if (!cl) return
    if (!this.match) {
      this.clients.splice(this.clients.indexOf(cl), 1)
      this.notify(now)
    } else {
      cl.socket = undefined
      this.match.actors[this.clients.indexOf(cl)].disconnected = true
      cl.input = new InputBuffer()
      cl.deadline = now + (leave ? 0 : this.config.reconnectSeconds * 1000)
    }
  }
  input(ws: WebSocket, value: Record<string, unknown>, now: number) {
    const cl = this.clients.find((c) => c.socket === ws)
    return !!cl && !cl.done && !!this.match && cl.input.read(value, now)
  }
  private sync(cl: Client, id: number) {
    const m = this.match!
    send(cl.socket, { type: 'start', options: m.options, flight: m.flight, id })
    send(cl.socket, { type: 'items', from: 0, items: items(m), used: [] })
    send(cl.socket, snapshot(m, id, [], 0))
  }
  private start() {
    const c = this.config,
      n = this.clients.length
    const plan = planLobby(c, n)
    if (!plan.ready) return
    this.starts = undefined
    this.round = randomUUID()
    this.events = []
    this.tickNumber = 0
    const m = (this.match = new Match(
      {
        mode: c.mode,
        duration: c.duration,
        scoreLimit: c.scoreLimit,
        count: n + plan.bots,
        flight: c.flight,
        skill: c.skill,
        pace: c.pace,
      },
      randomInt(1, 4294967296),
      n,
      true,
    ))
    this.used.clear()
    this.known = m.loot.length
    this.clients.forEach((cl, id) => (m.actors[id].name = cl.name))
    this.clients.forEach((cl, id) => this.sync(cl, id))
  }
  private loot(m: Match) {
    const used: number[] = []
    m.loot.forEach((o, i) => {
      if (o.used && !this.used.has(i)) {
        used.push(i)
        this.used.add(i)
      }
    })
    if (!used.length && this.known === m.loot.length) return
    const msg = { type: 'items', from: this.known, items: items(m, this.known), used }
    this.known = m.loot.length
    for (const cl of this.clients) if (!cl.done) send(cl.socket, msg)
  }
  step(now: number) {
    if (!this.match) {
      if (this.starts === undefined) return
      if (now >= this.starts) this.start()
      else if (Math.ceil((this.starts - now) / 1000) !== this.announced) this.notify(now)
      return
    }
    const m = this.match
    const inputs = this.clients.map((c, id) => {
      const a = m.actors[id],
        seat = m.seats[id]
      if (!c.socket && now >= c.deadline && !c.done) {
        if (m.dom) {
          a.left = true
          seat.rank = 2
        }
        a.flight = 'ground'
        hurt(m, a, 1000, undefined, false)
      }
      const { i, use, choice } = c.input.take(now)
      if (choice) selectSector(m, a, choice.sector, choice.death)
      if (a.hp && seat.shopping && use !== -1)
        m.forPlayer(id, () => {
          if (use === -2 || nearby(m)?.item?.kind !== 'shop') seat.shopping = false
          else buy(m, use)
        })
      return i
    })
    m.tick(inputs)
    this.events.push(...m.events)
    if (++this.tickNumber % (60 / this.config.snapshotHz) !== 0 && !m.finished) return
    this.loot(m)
    this.clients.forEach((cl, id) => {
      if (cl.done) return
      if (m.finished || (m.dom ? m.actors[id].left : !m.actors[id].hp)) {
        cl.done = true
        this.ledger.record(this.round, cl.key, m, id)
      }
      if (cl.socket && (cl.done || cl.socket.bufferedAmount < 131072)) {
        send(
          cl.socket,
          snapshot(m, id, this.events, cl.input.seq, cl.done || this.tickNumber % 30 === 0),
        )
        if (cl.done) cl.socket.close(1000)
      }
    })
    this.events = []
    if (m.finished) {
      this.match = undefined
      this.clients = []
      this.announced = -1
    }
  }
}
