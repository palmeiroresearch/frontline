import {
  createElement,
  Settings2,
  Volume2,
  VolumeX,
  Crosshair,
  Expand,
  HelpCircle,
  X,
  RefreshCcw,
  PersonStanding,
  ArrowLeftRight,
  Hand,
  CloudFog,
  Syringe,
  LocateFixed,
  RotateCw,
  Minus,
  Plus,
  Bomb,
  Sun,
  ArrowUpFromLine,
  ChevronsDown,
  Activity,
  Trophy,
} from 'lucide'
export const get = (id: string) => document.getElementById(id)!
const icons = {
  config: Settings2,
  audio: Volume2,
  muted: VolumeX,
  focus: Crosshair,
  full: Expand,
  help: HelpCircle,
  close: X,
  restart: RefreshCcw,
  sprint: PersonStanding,
  KeyQ: ArrowLeftRight,
  KeyE: Hand,
  KeyX: CloudFog,
  KeyH: Syringe,
  fire: LocateFixed,
  KeyR: RotateCw,
  less: Minus,
  more: Plus,
  KeyG: Bomb,
  KeyF: Sun,
  Space: ArrowUpFromLine,
  KeyC: ChevronsDown,
  monitor: Activity,
  rank: Trophy,
}
export function icon(id: keyof typeof icons, label: string) {
  const b = document.createElement('button')
  b.id = id
  b.title = label
  b.setAttribute('aria-label', label)
  b.append(createElement(icons[id]))
  return b
}
export const coarse = matchMedia('(pointer:coarse)').matches
const profiles = ['Mínimo', 'Bajo', 'Medio', 'Alto', 'Ultra']
const definitions = {
  elevation: ['Ángulo de cámara', ['Bajo · 28°', 'Clásico · 39°', 'Táctico · 51°'], [1, 1, 1, 1, 1]],
  cover: ['Tras obstáculos', ['Natural', 'Silueta ámbar', 'Apertura local'], [1, 1, 1, 1, 1]],
  tracking: ['Seguimiento', ['Rápido', 'Suave', 'Fluido'], [1, 1, 1, 1, 1]],
  shake: ['Sacudida de cámara', ['Desactivada', 'Leve', 'Normal'], [0, 0, 1, 1, 1]],
  scale: ['Escala de resolución', ['50 %', '65 %', '80 %', '100 %', '125 %', '150 %'], [1, 2, 3, 3, 4]],
  fps: ['Límite de FPS', ['24', '30', '45', '60', '90', '120', 'Sin límite'], [1, 1, 3, 3, 6]],
  adaptive: ['Resolución dinámica', ['No', 'Sí'], [1, 1, 1, 0, 0]],
  aa: ['Suavizado de bordes', ['No', 'MSAA'], [0, 0, 0, 1, 1]],
  shadows: ['Sombras del escenario', ['No', '512', '1024', '2048', '4096'], [0, 1, 2, 3, 4]],
  contact: ['Sombras de contacto', ['No', 'Sí'], [1, 1, 1, 1, 1]],
  textures: ['Textura del asfalto', ['128', '256', '512', '1024', '1536'], [0, 1, 2, 3, 4]],
  trees: ['Vegetación exterior', ['No', 'Escasa', 'Normal', 'Densa'], [0, 1, 2, 3, 3]],
  seats: ['Detalle de gradas', ['Simple', 'Asientos 3D'], [0, 0, 1, 1, 1]],
  lights: ['Iluminación del túnel', ['Básica', 'Suave'], [0, 0, 1, 1, 1]],
  particles: ['Chispas de impacto', ['No', 'Pocas', 'Normales', 'Muchas'], [0, 1, 2, 3, 3]],
  clouds: ['Detalle del humo', ['Simple', 'Medio', 'Alto'], [0, 0, 1, 2, 2]],
}
type Key = keyof typeof definitions
export type Options = Record<Key, number>
const keys = Object.keys(definitions) as Key[]
const key = 'frontline.stadium.preferences'
function preset(n: number) {
  return Object.fromEntries(keys.map((k) => [k, definitions[k][2][n]])) as Options
}
function read() {
  const low = coarse || navigator.hardwareConcurrency <= 4
  const ram = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const q = preset(ram && ram <= 2 ? 0 : low ? 1 : 2)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) q.shake = 0
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    for (const k of keys)
      if (Number.isInteger(saved[k]) && definitions[k][1][saved[k]] !== undefined) q[k] = saved[k]
  } catch {}
  return q
}
export const quality = read()
export const resolution = () => [0.5, 0.65, 0.8, 1, 1.25, 1.5][quality.scale]
export const fps = () => [24, 30, 45, 60, 90, 120, Infinity][quality.fps]
export function soundIcon(on: boolean) {
  get('audio').replaceChildren(createElement(on ? Volume2 : VolumeX))
  get('audio').title = on ? 'Silenciar' : 'Activar audio'
  get('audio').setAttribute('aria-label', get('audio').title)
}
export function settings() {
  const nav = get('nav'),
    dialog = get('panel') as HTMLDialogElement
  nav.append(
    icon('rank', 'Clasificación · Tab'),
    icon('monitor', 'Rendimiento · P'),
    icon('help', 'Controles'),
    icon('audio', 'Sonido'),
    icon('full', 'Pantalla completa'),
    icon('config', 'Cámara y gráficos'),
  )
  get('rank').hidden = true
  get('monitor').onclick = () => {
    const meter = get('metrics')
    meter.hidden = !meter.hidden
    get('monitor').classList.toggle('pressed', !meter.hidden)
  }
  get('full').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }
  if (!document.fullscreenEnabled) get('full').hidden = true
  const show = (title: string) => {
    dialog.innerHTML = '<span class="eyebrow">FRONTLINE 8.2  /  2.5D</span><h2>' + title + '</h2>'
    const close = icon('close', 'Cerrar')
    close.onclick = () => dialog.close()
    dialog.append(close)
    dialog.showModal()
  }
  get('help').onclick = () => {
    show('Controles')
    dialog.insertAdjacentHTML(
      'beforeend',
      (document.body.classList.contains('dock')
        ? '<p>Entra en los círculos de A, B y C y defiéndelos. Cada punto sin disputar suma 1 cada dos segundos. Marea viste de azul y Ascua de rojo. Al caer elige un sector seguro. Tu equipo conserva las rachas pendientes.</p>'
        : '<p>El primer disparo activa a los guardias. Explora las oficinas de dos plantas a los lados del estadio y el túnel bajo la terraza. Salta vallas bajas mientras avanzas.</p>') +
        (coarse
          ? '<p>Muévete con el pulgar izquierdo. Arrastra a la derecha para apuntar. Mantén pulsado el gatillo para disparar o tócalo mientras arrastras. Toca un rival para apuntarle. Los botones + y − cambian el zoom.</p>'
          : '') +
        '<section>' +
        [
          ['Moverse y correr', 'WASD · Mayús'],
          ['Disparar y afinar', 'Clic izq. · der.'],
          ['Recargar y cambiar arma', 'R · Q'],
          ['Recoger suministros', 'E'],
          ['Humo y botiquín', 'X · H'],
          ['Agacharse y saltar', 'C · Espacio'],
          ['Fragmentación y flash', 'G · F'],
          ['Marcador y rendimiento', 'Tab · P'],
          ['Rachas y giro de cortina o ataque', '4–8 · T'],
          ['Acercar o alejar', 'Rueda · + / −'],
          ['Iniciar o repetir', 'Intro'],
          ['Ajustes', 'Esc'],
        ]
          .map(([name, k]) => '<label>' + name + '<b>' + k + '</b></label>')
          .join('') +
        '</section><p>Práctica sin clasificación. El tiempo sigue corriendo mientras consultas este panel.</p><button id="leave">Cambiar de mapa</button>',
    )
  }
  get('config').onclick = () => {
    show('Cámara y gráficos')
    const form = document.createElement('form')
    function select(id: string, title: string, labels: readonly (string | number)[]) {
      const row = document.createElement('label')
      row.textContent = title
      const sel = document.createElement('select')
      sel.id = id
      labels.forEach((s, i) => sel.add(new Option(String(s), String(i))))
      row.append(sel)
      form.append(row)
      return sel
    }
    const profile = select('profile', 'Perfil', [...profiles, 'Personalizado'])
    const camera = ['elevation', 'tracking', 'shake', 'cover']
    const inputs = keys.map((k) => select(k, definitions[k][0] as string, definitions[k][1] as string[]))
    const load = (q: Options) => inputs.forEach((s, i) => (s.selectedIndex = q[keys[i]]))
    const resetNeeded = () =>
      inputs.some((s, i) => !camera.includes(keys[i]) && s.selectedIndex !== quality[keys[i]])
    const match = () => {
      const n = profiles.findIndex((_, i) =>
        inputs.every((s, j) => camera.includes(keys[j]) || s.selectedIndex === preset(i)[keys[j]]),
      )
      profile.selectedIndex = n < 0 ? 5 : n
    }
    load(quality)
    match()
    for (const s of inputs) s.onchange = match
    profile.onchange = () => {
      if (profile.selectedIndex < 5) {
        const data = preset(profile.selectedIndex)
        keys.forEach((k, i) => {
          if (camera.includes(k)) data[k] = inputs[i].selectedIndex
        })
        load(data)
      }
    }
    form.insertAdjacentHTML(
      'beforeend',
      '<p>Puedes ajustar la cámara sin reiniciar. Cambiar la calidad gráfica reinicia el ejercicio.</p><button id="apply" class="cta">Aplicar</button>',
    )
    form.addEventListener('change', () => {
      get('apply').textContent = resetNeeded() ? 'Aplicar y reiniciar' : 'Aplicar'
    })
    form.onsubmit = (e) => {
      e.preventDefault()
      const restart = resetNeeded()
      const next = { ...quality }
      inputs.forEach((s, i) => (next[keys[i]] = s.selectedIndex))
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        if (restart) {
          get('apply').textContent = 'Almacenamiento bloqueado'
          return
        }
      }
      if (restart) location.reload()
      else {
        Object.assign(quality, next)
        dialog.close()
      }
    }
    dialog.append(form)
  }
  return dialog
}
