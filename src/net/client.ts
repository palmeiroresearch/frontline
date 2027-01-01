import type { Kit } from '../game/support'
import { Match } from '../game/match'
import type { Input, Item } from '../game/model'
import { weapon } from '../game/rules'
import { mix } from '../core/math'
import { commands, protocol, type Frame, type Packet, type Room, type Totals } from './protocol'
interface Handlers {
  room: (room: Room) => void
  start: (client: Connection, m: Match) => void
  stats: (stats: Totals, domination: Totals) => void
  failed: (why: string) => void
}

export function address(raw: string) {
  const u = new URL(raw || location.origin)
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    !['/', '/play'].includes(u.pathname) ||
    !['ws:', 'wss:', 'http:', 'https:'].includes(u.protocol)
  )
    throw Error('Introduce la dirección del servidor sin parámetros.')
  u.protocol = ['https:', 'wss:'].includes(u.protocol) ? 'wss:' : 'ws:'
  if (location.protocol === 'https:' && u.protocol === 'ws:')
    throw Error(
      'Desde HTTPS usa un servidor con WSS. Para jugar en una LAN, abre directamente la página del servidor.',
    )
  u.pathname = '/play'
  return u.href
}

export class Connection {
  private ws: WebSocket
  private seq = 0
  private ended = false
  private m?: Match
  private latest?: Frame
  private ready = false
  private ground = new Map<number, Item>()
  private flow = new Map<number, { x: number; y: number }>()
  private closePending = false
  private timer: number
  constructor(
    url: string,
    name: string,
    password: string,
    private handlers: Handlers,
    statsOnly = false,
    kit?: Kit,
  ) {
    const key = 'frontline.7.server.' + url
    const ws = (this.ws = new WebSocket(url))
    this.timer = window.setTimeout(() => this.fail('No hubo respuesta del servidor.'), 10000)
    ws.onopen = () => {
      let token = ''
      try {
        token = localStorage.getItem(key) || ''
      } catch {
        /* Sesión temporal */
      }
      ws.send(JSON.stringify({ type: 'join', version: protocol, name, token, password, statsOnly, kit }))
    }
    ws.onmessage = (e) => {
      if (this.ended) return
      try {
        const msg: Packet = JSON.parse(e.data)
        if (msg.type === 'error') return this.fail(msg.reason)
        if (msg.type === 'hello') {
          if (msg.version !== protocol) return this.fail('Versión incompatible.')
          clearTimeout(this.timer)
          try {
            localStorage.setItem(key, msg.token)
          } catch {
            /* Sesión temporal */
          }
          if (statsOnly) {
            this.ended = true
            ws.close()
            handlers.stats(msg.stats, msg.domination)
          }
        } else if (msg.type === 'room') handlers.room(msg)
        else if (msg.type === 'start') {
          this.m = new Match(msg.options, 1, 1, true)
          Object.assign(this.m.flight, msg.flight)
          this.m.loot.length = 0
          this.ground.clear()
        } else if (msg.type === 'items' && this.m) {
          for (const key of msg.removed) this.ground.delete(key)
          for (const { key, ...o } of msg.added)
            this.ground.set(key, { ...o, gun: o.gun ? weapon(o.gun.id) : undefined })
          this.m.loot.length = 0
          this.m.loot.push(...this.ground.values())
        } else if (msg.type === 'frame' && this.m) {
          this.apply(this.m, msg)
          if (!this.ready) {
            this.ready = true
            handlers.start(this, this.m)
          }
          if (msg.finished) this.ended = true
        }
      } catch {
        this.fail('No se pudo leer la partida. Comprueba la versión.')
      }
    }
    ws.onclose = () =>
      this.fail(
        this.ready
          ? 'Conexión perdida. Vuelve a entrar desde este navegador para recuperar tu plaza.'
          : 'Servidor inaccesible. Revisa dirección, protocolo y permisos de origen.',
      )
  }
  private fail(reason: string) {
    if (this.ended) return
    this.ended = true
    this.close()
    this.handlers.failed(reason)
  }
  close() {
    clearTimeout(this.timer)
    if (!this.ended && this.ws.readyState === WebSocket.OPEN) this.ws.send('{"type":"leave"}')
    this.ended = true
    this.ws.close()
  }
  private send(fields: object) {
    if (!this.ended && this.ws.readyState === WebSocket.OPEN)
      this.ws.send(JSON.stringify({ ...fields, seq: ++this.seq }))
  }
  sector(sector: number, death: number) {
    this.send({ type: 'sector', sector, death })
  }
  buy(item: number, replacement = 0) {
    this.send({ type: 'buy', item, replacement })
  }
  exitShop() {
    this.closePending = true
    this.send({ type: 'close' })
  }
  input(i: Input) {
    if (this.ws.bufferedAmount > 8192) return
    this.send({
      type: 'input',
      x: i.x,
      y: i.y,
      run: i.run,
      ads: i.ads,
      fire: i.fire,
      target: [Math.round(i.target.x), Math.round(i.target.y)],
      actions: i.actions.filter((x) => commands.includes(x)).slice(0, 8),
    })
  }
  private apply(m: Match, f: Frame) {
    const prior = this.latest
    this.latest = f
    m.time = f.time
    m.alive = f.alive
    m.finished = f.finished
    m.dom = f.dom
    if (f.standings) m.standings = f.standings
    Object.assign(m.zone, f.zone)
    Object.assign(m.seat, f.seat, { mission: f.mission ?? undefined })
    if (!f.seat.shopping) this.closePending = false
    if (this.closePending) m.shopping = false
    m.leader = f.leader ? (Object.assign(m.leader ?? {}, f.leader) as Match['leader']) : undefined
    m.feed.splice(0, m.feed.length, ...f.feed)
    m.radar = f.radar
    m.events.push(...f.events)
    if (m.events.length > 160) m.events.splice(0, m.events.length - 160)
    const p = m.player
    const old = { x: p.x, y: p.y }
    Object.assign(p, f.self)
    this.flow.clear()
    if (
      prior &&
      prior.self.hp > 0 &&
      p.hp > 0 &&
      !f.finished &&
      prior.self.flight === p.flight &&
      Math.hypot(old.x - p.x, old.y - p.y) < 110
    ) {
      this.flow.set(0, { x: p.x, y: p.y })
      Object.assign(p, old)
    }
    const live = new Set<number>()
    for (const r of f.actors) {
      const b = m.actors[r.id]
      live.add(r.id)
      const old =
        b.hp && b.flight === r.flight && Math.hypot(r.x - b.x, r.y - b.y) < 110
          ? { x: b.x, y: b.y }
          : null
      Object.assign(b, r, r.air)
      if (b.current.id !== r.gun) b.guns[b.slot] = weapon(r.gun)
      if (old) {
        this.flow.set(r.id, { x: r.x, y: r.y })
        Object.assign(b, old)
      }
    }
    for (const b of m.actors) if (b.id && !live.has(b.id)) b.hp = 0
    for (const [i, d] of m.map.doors.entries()) {
      const open = f.doors.includes(i)
      if (d.open !== open) {
        d.open = open
        m.map.doorVersion++
      }
    }
    m.cars.length = m.shots.length = m.strikes.length = 0
    for (const v of f.cars) m.cars.push({ ...v, driver: v.busy ? p : undefined })
    for (const s of f.shots) m.shots.push({ ...s, owner: p, life: 1, dmg: 0 })
    for (const s of f.strikes)
      m.strikes.push({
        ...s,
        owner: p,
        flight: s.flight
          ? { ...s.flight, locks: new Map(), dives: s.flight.dives.map((d) => ({ ...d, mark: p })) }
          : undefined,
      })
  }
  // Solo se interpola la representación. La simulación y los impactos permanecen en el servidor.
  draw(dt: number) {
    if (!this.m) return
    for (const [i, q] of this.flow) {
      const a = this.m.actors[i],
        f = 1 - Math.exp(-dt * (i ? 22 : 36))
      a.x = mix(a.x, q.x, f)
      a.y = mix(a.y, q.y, f)
    }
  }
}
