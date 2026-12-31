import { readFileSync } from 'node:fs'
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
      transformIndexHtml(html) {
        return html.replace('</body>', '<!--\n' + notices.replaceAll('--', '–') + '\n-->\n</body>')
      },
    },
  ],
  base: './',
})
