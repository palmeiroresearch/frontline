import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = [
  'lucide',
  '@fontsource/anton',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  '@fontsource/ibm-plex-mono',
]
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n')
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'licenses',
      closeBundle() {
        const dir = 'dist/'
        const sw = readFileSync('src/sw.js', 'utf8')
        const hash = createHash('sha256').update(sw)
        for (const filename of readdirSync(dir).sort()) hash.update(readFileSync(dir + filename))
        const id = hash.digest('hex').slice(0, 16)
        const html = readFileSync(dir + 'index.html', 'utf8')
        writeFileSync(dir + 'index.html', html.replace('__FRONTLINE_BUILD__', id))
        writeFileSync(dir + 'sw.js', sw.replace('__FRONTLINE_BUILD__', id))
      },
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace('</body>', '<!--\n' + notices.replaceAll('--', '–') + '\n-->\n</body>')
      },
    },
  ],
  base: './',
})
