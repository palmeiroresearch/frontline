import { createServer } from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, extname } from 'node:path'
import type { Control } from './control'
import assets from './panel-assets.json'

// El puerto del juego nunca sirve esta interfaz. La clave vive en el fragmento
// del enlace privado y se presenta en la cabecera Authorization de cada consulta.
export function createPanel(control: Control, folder: string, packaged = false) {
  const key = randomBytes(32).toString('base64url')
  const auth = Buffer.from('Bearer ' + key)
  const files = new Map(
    Object.entries(assets).map(([name, path]) => [
      '/' + name,
      join(folder, packaged ? 'panel/' + name : path),
    ]),
  )
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.woff2': 'font/woff2',
    '.webp': 'image/webp',
  }
  const server = createServer({ requestTimeout: 10000, headersTimeout: 8000 }, async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort
    const origin = req.headers.origin
    const path = req.url || '/'
    const reply = (status: number, data: unknown) => {
      res
        .writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(JSON.stringify(data))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    )
    if (req.headers.host !== host || (origin !== undefined && origin !== 'http://' + host))
      return reply(403, { error: 'Origen no admitido.' })
    if (!path.startsWith('/api/')) {
      const file = files.get(path === '/' ? '/index.html' : path)
      if (!file || req.method !== 'GET') return reply(404, { error: 'Recurso desconocido.' })
      try {
        const data = readFileSync(file)
        res.writeHead(200, { 'Content-Type': types[extname(file)] }).end(data)
      } catch {
        reply(503, { error: 'Faltan archivos del panel.' })
      }
      return
    }
    const header = Buffer.from(req.headers.authorization || '')
    if (header.length !== auth.length || !timingSafeEqual(header, auth))
      return reply(401, { error: 'Abre el enlace privado de la terminal.' })
    if (req.method === 'GET' && path === '/api/status') return reply(200, control.state())
    if (req.method !== 'POST' || !['/api/command', '/api/config'].includes(path))
      return reply(404, { error: 'Operación desconocida.' })
    if (!origin || req.headers['content-type'] !== 'application/json')
      return reply(403, { error: 'Solicitud no permitida.' })
    let body = ''
    try {
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 16384) return reply(413, { error: 'Solicitud demasiado larga.' })
      }
      const input = JSON.parse(body)
      const message =
        path === '/api/config'
          ? control.save(input?.values, input?.revision)
          : control.command(input?.line)
      reply(200, { message })
    } catch (e) {
      const error =
        e instanceof Error && !(e instanceof SyntaxError) && !(e instanceof TypeError) && !('code' in e)
          ? e.message
          : 'Solicitud o archivo de configuración no válido.'
      reply(400, { error })
    }
  })
  server.maxConnections = 24
  return {
    server,
    url: () => {
      const address = server.address()
      if (!address || typeof address === 'string') throw Error('Panel sin iniciar.')
      return 'http://127.0.0.1:' + address.port + '/#' + key
    },
  }
}
