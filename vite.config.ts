import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = [
  'lucide',
  'fflate',
  '@fontsource/anton',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  '@fontsource/ibm-plex-mono',
]
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n')
export default defineConfig(({ mode }) => ({
  optimizeDeps: { entries: ['index.html'] },
  build: { outDir: mode === 'lite' ? 'dist-light' : 'dist' },
  plugins: [
    viteSingleFile(),
    {
      name: 'low-bandwidth',
      enforce: 'pre',
      transform(code, id) {
        if (mode === 'lite' && id.endsWith('/ui/style.css'))
          return code.replace(/url\('..\/art\/[^']+\.webp'\)/g, 'none')
      },
    },
    {
      name: 'licenses',
      closeBundle() {
        const dir = mode === 'lite' ? 'dist-light/' : 'dist/'
        const sw = readFileSync('src/sw.js', 'utf8')
        const hash = createHash('sha256').update(sw)
        for (const src of ['src/loading.html', 'src/loading.js', 'scripts/package.mjs'])
          hash.update(readFileSync(src))
        for (const filename of readdirSync(dir).sort()) hash.update(readFileSync(dir + filename))
        const id = hash.digest('hex').slice(0, 16)
        const html = readFileSync(dir + 'index.html', 'utf8')
        writeFileSync(dir + 'index.html', html.replace('__FRONTLINE_BUILD__', id))
        if (mode === 'lite') writeFileSync('dist/ligero.html', readFileSync(dir + 'index.html'))
        else writeFileSync(dir + 'sw.js', sw.replace('__FRONTLINE_BUILD__', id))
      },
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace('</body>', '<!--\n' + notices.replaceAll('--', '–') + '\n-->\n</body>')
      },
    },
  ],
  base: './',
}))
