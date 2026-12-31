// La compilación incorpora el identificador del paquete. Solo se activa tras
// guardar todos los recursos, para no sustituir una copia útil por una incompleta.
const build = '__FRONTLINE_BUILD__'
const prefix = 'frontline-shell-'
const key = prefix + build
const payload = '/frontline.bin'
const digest = '__PAYLOAD_HASH__'
const files = ['/', '/frontline.webmanifest', '/icon-192.png', '/icon-512.png', '/maskable.png']
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(key)
      try {
        await cache.addAll(files.map((path) => new Request(path, { cache: 'reload' })))
        let data = await cache.match(payload)
        if (!data) {
          data = await fetch(payload + '?v=' + build, { cache: 'reload' })
          if (!data.ok) throw Error('Paquete no disponible')
          await cache.put(payload, data.clone())
        }
        const hash = await crypto.subtle.digest('SHA-256', await data.arrayBuffer())
        if (Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('') !== digest)
          throw Error('Paquete incompleto')
        const html = await cache.match('/')
        if (!html || !(await html.text()).includes('name="frontline-build" content="' + build + '"'))
          throw Error('Actualización incompleta')
      } catch (error) {
        await caches.delete(key)
        throw error
      }
      await self.skipWaiting()
    })(),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim()
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== key) await caches.delete(name)
    })(),
  )
})
self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source?.postMessage({ build })
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  if (url.searchParams.has('prueba') || url.searchParams.has('red')) return
  const path = url.pathname === '/index.html' ? '/' : url.pathname
  if (path === payload && url.searchParams.get('v') !== build) return
  if (path !== payload && !files.includes(path)) return
  event.respondWith(caches.match(path, { cacheName: key }).then((cached) => cached || fetch(req)))
})
