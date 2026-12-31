import { gunzipSync } from 'fflate'
const { asset, total, full, digest } = window.frontlinePackage
const byId = (id) => document.getElementById(id)
const root = byId('loading'),
  phase = byId('phase')
const meter = root.querySelector('.meter')
const mb = (n) => (n / 1e6).toFixed(2).replace('.', ',') + ' MB'
function progress(n) {
  const percent = Math.floor((100 * n) / total)
  byId('percent').textContent = percent + '%'
  byId('amount').textContent = mb(n)
  byId('left').textContent = mb(total - n)
  meter.setAttribute('aria-valuenow', String(percent))
  meter.firstElementChild.style.transform = 'scaleX(' + n / total + ')'
}
const build = document.querySelector('meta[name=frontline-build]').content
byId('edition').textContent = (full ? 'Paquete completo' : 'Edición ligera') + '  /  ' + mb(total)
byId('smaller').hidden =
  !full ||
  location.pathname !== '/' ||
  !/(pages.dev|workers.dev|palmeiromed.com)$/.test(location.hostname)
byId('retry').onclick = () => location.reload()
async function launch() {
  progress(0)
  const ctrl = new AbortController()
  let timeout
  const refresh = () => {
    clearTimeout(timeout)
    timeout = setTimeout(() => ctrl.abort(), 30000)
  }
  const bytes = new Uint8Array(total)
  let n = 0
  try {
    refresh()
    const response = await fetch('/' + asset + '?v=' + build, { signal: ctrl.signal })
    if (!response.ok) throw Error('Paquete no disponible')
    const reader = response.body.getReader()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      refresh()
      bytes.set(value, n)
      n += value.byteLength
      progress(n)
    }
  } finally {
    clearTimeout(timeout)
  }
  if (n !== total) throw Error('Descarga incompleta')
  phase.textContent = 'Preparando partida'
  if (window.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    if (Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('') !== digest)
      throw Error('Versión incompleta')
  }
  const bundle = JSON.parse(new TextDecoder().decode(gunzipSync(bytes)))
  // Entrega al instalador la copia ya descargada sin pedir otra vez el paquete.
  if (full && isSecureContext && 'caches' in window && !navigator.serviceWorker?.controller) {
    try {
      const cache = await caches.open('frontline-shell-' + build)
      await cache.put('/' + asset, new Response(bytes))
    } catch {
      /* Sin almacenamiento se puede jugar igualmente. */
    }
  }
  const style = document.createElement('style')
  style.textContent = bundle.css
  document.head.appendChild(style)
  const template = document.createElement('template')
  template.innerHTML = bundle.body
  document.body.appendChild(template.content)
  const code = document.createElement('script')
  code.type = 'module'
  code.textContent = bundle.js
  window.addEventListener('frontline:ready', () => root.remove(), { once: true })
  code.onerror = failed
  document.body.appendChild(code)
}
function failed() {
  phase.textContent = 'No se pudo cargar'
  byId('networkError').hidden = false
}
launch().catch(failed)
