// La web usa una entrada pequeña y un paquete de longitud conocida. La edición
// portátil conserva el HTML único, incluidos los avisos y las licencias.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { buildSync } from 'esbuild'
const shell = readFileSync('src/loading.html', 'utf8')
const loader = buildSync({
  entryPoints: ['src/loading.js'],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  target: 'es2020',
}).outputFiles[0].text
mkdirSync('portable', { recursive: true })
for (const edition of ['index', 'ligero']) {
  const path = 'dist/' + edition + '.html',
    html = readFileSync(path, 'utf8')
  writeFileSync('portable/' + edition + '.html', html)
  const extract = (pattern) => {
    const result = html.match(pattern)
    if (!result) throw Error('Falta una sección del cliente')
    return result[1]
  }
  const data = gzipSync(
    JSON.stringify({
      css: extract(/<style[^>]*>([\s\S]*?)<\/style>/),
      js: extract(/<script type="module"[^>]*>([\s\S]*?)<\/script>/),
      body: extract(/<body>([\s\S]*)<\/body>/),
    }),
    { level: 9 },
  )
  const full = edition === 'index'
  const asset = full ? 'frontline.bin' : 'ligero.bin'
  const digest = createHash('sha256').update(data).digest('hex')
  const head = html.slice(0, html.indexOf('<script type="module"'))
  writeFileSync('dist/' + asset, data)
  writeFileSync(
    path,
    head +
      shell
        .replace('__PAYLOAD__', JSON.stringify({ asset, total: data.length, full, digest }))
        .replace('__LOADER__', () => loader),
  )
  if (full) {
    const check = 'dist/prueba.html'
    writeFileSync(
      check,
      readFileSync(check, 'utf8')
        .replace('__DOWNLOAD_MB__', (data.length / 1e6).toFixed(2).replace('.', ','))
        .replace('__DOWNLOAD_BYTES__', String(data.length)),
    )
    const worker = 'dist/sw.js'
    writeFileSync(worker, readFileSync(worker, 'utf8').replace('__PAYLOAD_HASH__', digest))
  }
  console.log(asset, data.length, 'bytes')
}
