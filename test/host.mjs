import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

export async function serve() {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.js': 'text/javascript',
    '.bin': 'application/octet-stream',
  }
  const root = new URL('../dist/', import.meta.url)
  const files = new Map()
  for (const name of [
    'index.html',
    'ligero.html',
    'frontline.bin',
    'ligero.bin',
    'prueba.html',
    'frontline.webmanifest',
    'icon-192.png',
    'icon-512.png',
    'maskable.png',
    'sw.js',
  ]) {
    files.set(name, await readFile(new URL(name, root)))
  }
  const server = createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
    if (!files.has(file)) {
      res.writeHead(404)
      res.end()
      return
    }
    res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-store' })
    res.end(files.get(file))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    files,
    server,
    base: process.env.FRONTLINE_URL || 'http://127.0.0.1:' + server.address().port,
  }
}
