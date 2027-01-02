import { Session } from './practice'
import { validKit } from '../src/game/support'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { WebSocketServer } from 'ws'
import { Room, send } from './room'
import { Ledger } from './stats'
import { protocol } from '../src/net/protocol'
import type { Config } from './config'

export function createGame(config: Config, root: string, password = '') {
  const ledger = new Ledger(config.database)
  const room = new Room(config, ledger)
  const allowed = new Map<string, string>([
    ['/', 'text/html; charset=utf-8'],
    ['/3d', 'text/html; charset=utf-8'],
    ['/frontline.bin', 'application/octet-stream'],
    ['/sw.js', 'text/javascript'],
    ['/frontline.webmanifest', 'application/manifest+json'],
    ['/icon-192.png', 'image/png'],
    ['/icon-512.png', 'image/png'],
    ['/maskable.png', 'image/png'],
  ])
  const files = new Map<string, Buffer>()
  const server = createServer((req, res) => {
    const path = (req.url || '').split('?')[0]
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end()
      return
    }
    if (path === '/health') {
      res
        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(JSON.stringify({ ok: true, protocol }))
      return
    }
    if (!allowed.has(path)) {
      res.writeHead(404).end()
      return
    }
    let body = files.get(path)
    if (!body) {
      try {
        body = readFileSync(
          join(root, path === '/' ? 'index.html' : path === '/3d' ? '3d.html' : path.slice(1)),
        )
        files.set(path, body)
      } catch {
        res.writeHead(503).end('Falta compilar el cliente.')
        return
      }
    }
    res.writeHead(200, {
      'Content-Type': allowed.get(path)!,
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    res.end(body)
  })
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false })
  server.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin || ''
    const local = origin === 'http://' + req.headers.host || origin === 'https://' + req.headers.host
    if (
      req.url !== '/play' ||
      wss.clients.size >= config.maxConnections ||
      (!local && !config.allowedOrigins.includes(origin))
    ) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
  })
  const drills = new Set<Session>()
  wss.on('connection', (ws) => {
    let drill: Session | undefined
    let joined = false,
      credit = 70,
      last = performance.now(),
      violations = 0,
      alive = true
    const timeout = setTimeout(() => ws.close(1008), 8000)
    const heartbeat = setInterval(() => {
      if (!alive) return ws.terminate()
      alive = false
      ws.ping()
    }, 15000)
    ws.on('pong', () => {
      alive = true
    })
    const reject = (reason: string) => {
      send(ws, { type: 'error', reason })
      ws.close(1008)
    }
    ws.on('message', (raw, binary) => {
      if (ws.readyState !== 1) return
      const now = performance.now()
      credit = Math.min(70, credit + (now - last) * 0.055) - 1
      last = now
      if (binary || credit < 0) return reject('Límite de tráfico excedido.')
      let v
      try {
        v = JSON.parse(raw.toString())
      } catch {
        return reject('Formato no válido.')
      }
      if (!v || typeof v !== 'object' || Array.isArray(v)) return reject('Mensaje no válido.')
      if (!joined) {
        if (v.version !== protocol) return reject('Actualiza el juego para entrar.')
        if (v.type === 'training') {
          if (password && v.password !== password) return reject('Clave de sala incorrecta.')
          if (drills.size >= config.capacity) return reject('Entrenamiento completo.')
          if (
            v.mode !== undefined &&
            (v.mode !== 'domination' || !validKit(v.kit) || ![8, 16, 24].includes(v.count))
          )
            return reject('Equipo de práctica no válido.')
          drill = new Session(
            ws,
            config.snapshotHz,
            v.mode
              ? { kit: { primary: v.kit.primary, supports: v.kit.supports }, count: v.count }
              : undefined,
          )
          drills.add(drill)
          joined = true
          clearTimeout(timeout)
          return
        }
        if (
          v.type !== 'join' ||
          typeof v.name !== 'string' ||
          !/^[-\p{L}\p{N} _]{1,18}$/u.test(v.name.trim()) ||
          typeof v.token !== 'string'
        )
          return reject('Revisa tu nombre de jugador.')
        if (password && v.password !== password) return reject('Clave de sala incorrecta.')
        const { id, token } = ledger.identify(v.token)
        send(ws, {
          type: 'hello',
          token,
          stats: ledger.read(id),
          domination: ledger.read(id, 'domination'),
          version: protocol,
        })
        if (v.statsOnly) {
          ws.close(1000)
          return
        }
        if (v.kit !== undefined && !validKit(v.kit))
          return reject('Elige un arma principal y cuatro rachas distintas.')
        const error = room.join(id, ws, v.name.trim(), now, v.kit)
        if (error) return reject(error)
        clearTimeout(timeout)
        joined = true
      } else if (v.type === 'leave') {
        room.detach(ws, now, true)
        ws.close(1000)
      } else if (drill) {
        if (!drill.read(v, now) && ++violations >= 5) reject('Entrada de práctica no válida.')
      } else if (!room.input(ws, v, now) && ++violations >= 5) reject('Entradas no válidas o repetidas.')
    })
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      clearTimeout(timeout)
      clearInterval(heartbeat)
      if (drill) drills.delete(drill)
      room.detach(ws, performance.now())
    })
  })
  // El reloj pertenece al servidor. Un cliente más rápido no obtiene pasos extra.
  let due = performance.now()
  const timer = setInterval(() => {
    const now = performance.now()
    due = Math.max(due, now - 100)
    while (due <= now) {
      room.step(now)
      for (const drill of drills) drill.step(now)
      due += 1000 / 60
    }
  }, 8)
  return {
    server,
    room,
    close: () => {
      clearInterval(timer)
      for (const ws of wss.clients) ws.terminate()
      wss.close()
      server.close()
      ledger.db.close()
    },
  }
}
