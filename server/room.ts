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
  slot: number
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
  private serial = 0
  private number = 0
  private manual = false
  private locked = false
  private pending?: Config
  private notice = ''
  readonly log: { time: number; text: string }[] = []
  onActivity?: (text: string) => void
  record(text: string) {
    this.log.push({ time: Date.now(), text })
    this.onActivity?.(text)
    if (this.log.length > 100) this.log.shift()
  }
  inspect(now = performance.now()) {
    const m = this.match
    return {
      phase: m ? 'playing' : this.starts === undefined ? 'lobby' : 'countdown',
      seconds: this.starts === undefined ? null : Math.max(0, Math.ceil((this.starts - now) / 1000)),
      round: this.number,
      manual: this.manual,
      locked: this.locked,
      pending: !!this.pending,
      elapsed: Math.floor(m?.time ?? 0),
      alive: m?.alive ?? 0,
      bots: m ? m.options.count - m.humans : 0,
      scores: m?.dom?.scores.slice(1),
      flags: m?.dom?.points.map((p) => (p.contested ? -1 : p.owner)),
      players: this.clients.map((c, i) => {
        const a = m?.actors[i]
        return {
          slot: c.slot,
          name: c.name,
          status: (c.done
            ? 'out'
            : !c.socket
              ? 'offline'
              : a
                ? !a.hp
                  ? 'deploy'
                  : 'playing'
                : 'waiting') as 'out' | 'offline' | 'deploy' | 'playing' | 'waiting',
          team: a?.team ?? 0,
          kills: a?.kills ?? 0,
          deaths: a?.deaths ?? 0,
          captures: a?.captures ?? 0,
        }
      }),
    }
  }
  // La configuración se valida y se escribe antes de aplicarse. En una ronda
  // activa las reglas y el reloj se conservan hasta el regreso a la sala.
  checkCapacity(c: Config) {
    if (!this.match && c.capacity < this.clients.length)
      throw Error('Hay más personas conectadas que plazas.')
  }
  schedule(c: Config) {
    this.checkCapacity(c)
    if (this.match) {
      this.pending = c
      return
    }
    Object.assign(this.config, c)
    this.starts = undefined
    this.notify(performance.now())
  }
  setAutomatic(enabled: boolean) {
    if (this.match) throw Error('Ya hay una ronda en curso.')
    this.manual = !enabled
    this.notify(performance.now())
    return enabled ? 'Inicio automático activado.' : 'Inicio manual activado.'
  }
  setAccess(open: boolean) {
    this.locked = !open
    if (!this.match) this.notify(performance.now())
    return open ? 'Admisión abierta.' : 'Admisión cerrada. Se permiten reconexiones.'
  }
  startNow() {
    if (this.match) throw Error('Ya hay una ronda en curso.')
    if (this.clients.length < this.config.minHumans)
      throw Error('Faltan jugadores para alcanzar el mínimo.')
    this.start()
    return 'Orden de inicio aceptada.'
  }
  abort(number: number) {
    if (!this.match || this.number !== number) throw Error('La ronda indicada ya no está activa.')
    for (const c of this.clients)
      if (c.socket && !c.done) {
        send(c.socket, { type: 'error', reason: 'El anfitrión anuló la ronda.' })
        c.socket.close(1000)
      }
    this.reset()
    return 'Ronda ' + number + ' anulada por el anfitrión.'
  }
  kick(slot: number) {
    const cl = this.clients.find((c) => c.slot === slot)
    if (!cl || cl.done) throw Error('Plaza no disponible.')
    if (cl.socket) {
      const socket = cl.socket
      send(socket, { type: 'error', reason: 'El anfitrión te retiró de la sala.' })
      this.detach(socket, performance.now(), true)
      socket.close(1000)
    }
    cl.deadline = -Infinity
    return cl.name + ' expulsado de la sala.'
  }
  broadcast(text: string) {
    if (!text || text.length > 60) throw Error('El aviso debe tener entre 1 y 60 caracteres.')
    if (this.match) {
      for (const [i, seat] of this.match.seats.entries()) {
        this.match.note('Sala · ' + text, this.match.actors[i])
        seat.until = this.match.time + 5
      }
    } else {
      this.notice = text
      this.notify(performance.now())
    }
    return 'Aviso · ' + text
  }
  private reset() {
    this.match = undefined
    this.clients = []
    this.events = []
    this.announced = -1
    this.starts = undefined
    this.notice = ''
    if (this.pending) {
      this.schedule(this.pending)
      this.pending = undefined
      this.record('Configuración de la siguiente ronda aplicada.')
    }
  }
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
    if (this.manual || n < c.minHumans) this.starts = undefined
    else this.starts ??= now + c.countdown * 1000
    const seconds = this.starts === undefined ? null : Math.max(0, Math.ceil((this.starts - now) / 1000))
    this.announced = seconds ?? -1
    for (const cl of this.clients)
      send(cl.socket, {
        type: 'room',
        manual: this.manual,
        locked: this.locked,
        notice: this.notice,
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
      this.record(found.name + ' recuperó su plaza.')
      this.match!.actors[this.clients.indexOf(found)].disconnected = false
      found.input = new InputBuffer()
      this.sync(found, this.clients.indexOf(found))
      return
    }
    if (this.locked) return 'El anfitrión cerró la admisión.'
    if (this.match) return 'La ronda ya empezó. Vuelve al terminar.'
    if (this.clients.length >= this.config.capacity) return 'Sala completa.'
    if (this.clients.some((c) => c.name.toLowerCase() === name.toLowerCase()))
      return 'Ese nombre está en uso.'
    this.record(name + ' entró en la sala.')
    this.clients.push({
      slot: ++this.serial,
      socket: ws,
      name,
      key,
      input: new InputBuffer(),
      deadline: 0,
      done: false,
    })
    this.notify(now)
  }
  detach(ws: WebSocket, now: number, leave = false) {
    const cl = this.clients.find((c) => c.socket === ws)
    if (!cl) return
    if (!cl.done)
      this.record(cl.name + (this.match && !leave ? ' perdió la conexión.' : ' salió de la sala.'))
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
    this.number++
    this.notice = ''
    this.record('Ronda ' + this.number + ' iniciada · ' + n + ' personas y ' + plan.bots + ' bots.')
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
      this.record(
        'Ronda ' +
          this.number +
          ' terminada' +
          (m.dom ? ' · ' + m.dom.scores.slice(1).join(' – ') : '') +
          '.',
      )
      this.reset()
    }
  }
}
