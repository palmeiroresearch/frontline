import { Download, createElement } from 'lucide'
import { el, show } from './lobby'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
export function installApp(inLobby: () => boolean) {
  const button = el('install'),
    label = el('offline')
  const id = document.querySelector<HTMLMetaElement>('meta[name="frontline-build"]')?.content
  let pending = false,
    reloading = false,
    prompt: InstallPrompt | undefined
  const returned = () => {
    if (!pending || !inLobby() || reloading) return
    reloading = true
    location.reload()
  }
  if (
    import.meta.env.MODE === 'lite' ||
    !import.meta.env.PROD ||
    !isSecureContext ||
    location.protocol === 'file:' ||
    !('serviceWorker' in navigator)
  )
    return { returned }
  let installedHere = false
  const installed = () =>
    installedHere ||
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  button.prepend(createElement(Download))
  const sw = navigator.serviceWorker
  let ready = false
  const status = () => {
    label.textContent = pending
      ? 'Actualización lista'
      : ready
        ? navigator.onLine
          ? 'Listo sin red'
          : 'Sin conexión'
        : 'Modo local'
    button.hidden = !!installed() || !ready
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    prompt = e as InstallPrompt
    status()
  })
  window.addEventListener('appinstalled', () => {
    installedHere = true
    button.hidden = true
    prompt = undefined
  })
  button.onclick = async () => {
    if (prompt) {
      const current = prompt
      prompt = undefined
      await current.prompt()
      await current.userChoice
      return
    }
    show(
      'Instalar Frontline',
      '<p>El juego ya está guardado para jugar sin conexión en este navegador.</p><p><b>iPhone o iPad</b> · En Safari, pulsa Compartir y elige «Añadir a pantalla de inicio».</p><p><b>Android y escritorio</b> · Abre el menú de Chrome o Edge y elige «Instalar aplicación» o «Añadir a pantalla de inicio». Si usas un navegador dentro de otra app, abre el enlace en el navegador del dispositivo.</p>',
    )
  }
  const version = () => sw.controller?.postMessage('version')
  sw.addEventListener('controllerchange', version)
  sw.addEventListener('message', (e) => {
    if (e.source !== sw.controller || !e.data?.build) return
    ready = true
    pending = e.data.build !== id
    status()
    returned()
  })
  // Cada apertura consulta el script de servicio directamente en el servidor.
  // Un cambio durante la partida se carga al volver al menú.
  const check = async () => {
    try {
      const reg = await sw.register('/sw.js', { updateViaCache: 'none' })
      if (reg.active && !reg.installing && navigator.onLine) await reg.update()
      await sw.ready
      version()
    } catch {
      version()
    }
  }
  window.addEventListener('online', () => {
    status()
    void check()
  })
  window.addEventListener('offline', status)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) void check()
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void check()
  })
  void check()
  return { returned }
}
