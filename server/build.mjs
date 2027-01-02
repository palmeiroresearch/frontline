import { build } from 'esbuild'
import { mkdir, readFile, copyFile, writeFile, chmod } from 'node:fs/promises'
import { join } from 'node:path'

const output = 'build-server'
const path = (name) => join(output, name)
await mkdir(path('dist'), { recursive: true })
await build({
  entryPoints: ['server/index.ts'],
  outfile: path('frontline.cjs'),
  platform: 'node',
  target: 'node24',
  bundle: true,
  format: 'cjs',
  external: ['bufferutil', 'utf-8-validate'],
})
for (const filename of [
  'index.html',
  '3d.html',
  'frontline.bin',
  'sw.js',
  'frontline.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'maskable.png',
]) {
  await copyFile(join('dist', filename), path('dist/' + filename))
}
const config = JSON.parse(await readFile('server/config.json', 'utf8'))
await copyFile('server/config.json', path('config.ejemplo.json'))
try {
  await copyFile('server/config.json', path('config.json'), 1)
} catch (e) {
  if (e.code !== 'EEXIST') throw e
}
for (const [name, values] of [
  ['dominacion', { mode: 'domination', capacity: 12, flight: false, name: 'Dársena 09' }],
  ['tres-con-bots', { minHumans: 3 }],
  ['cuarenta-sin-bots', { minHumans: 40, fillBots: false }],
]) {
  await writeFile(path(name + '.json'), JSON.stringify({ ...config, ...values }, null, 2) + '\n')
}
await copyFile('docs/servidor.md', path('LEEME.md'))
await copyFile('node_modules/ws/LICENSE', path('LICENSE-ws.txt'))
const sh = '#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec node frontline.cjs "${1:-config.json}"\n'
for (const filename of ['Iniciar.sh', 'Iniciar.command']) {
  await writeFile(path(filename), sh)
  await chmod(path(filename), 0o755)
}
await writeFile(path('Iniciar.cmd'), '@echo off\r\ncd /d "%~dp0"\r\nnode frontline.cjs %*\r\npause\r\n')
console.log('Servidor disponible en ' + output)
const assets = JSON.parse(await readFile('server/panel-assets.json', 'utf8'))
await mkdir(path('panel'), { recursive: true })
for (const [name, file] of Object.entries(assets)) await copyFile(file, path('panel/' + name))
const fonts = ['anton', 'barlow', 'barlow-condensed', 'ibm-plex-mono']
const licenses = await Promise.all(
  fonts.map(
    async (font) =>
      font + '\n' + (await readFile('node_modules/@fontsource/' + font + '/LICENSE', 'utf8')),
  ),
)
await writeFile(path('LICENSE-fuentes.txt'), licenses.join('\n'))
console.log('Panel local disponible en el paquete.')
