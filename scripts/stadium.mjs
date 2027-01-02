import { build } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync, copyFileSync, mkdirSync } from 'node:fs'
const licenses = [
  'three',
  'lucide',
  '@fontsource/anton',
  '@fontsource/barlow-condensed',
  '@fontsource/ibm-plex-mono',
]
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n')
await build({
  configFile: false,
  publicDir: false,
  base: './',
  build: { outDir: 'dist', emptyOutDir: false, rollupOptions: { input: '3d.html' } },
  plugins: [
    viteSingleFile(),
    {
      name: 'stadium-notices',
      transformIndexHtml(html) {
        return html.replace('</body>', '<!--\n' + licenses.replaceAll('--', '–') + '\n-->\n</body>')
      },
    },
  ],
})
mkdirSync('portable', { recursive: true })
copyFileSync('dist/3d.html', 'portable/3d.html')
