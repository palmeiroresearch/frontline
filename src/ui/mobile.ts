import {
  createElement,
  ChevronsUp,
  Crosshair,
  Hand,
  Syringe,
  Car,
  RotateCw,
  ArrowLeftRight,
  ArrowDownRight,
  Map,
  X,
  RotateCcw,
  Bomb,
  CloudFog,
  Zap,
  Radar,
  Plane,
  Target,
  Scan,
  Wind,
  PackageOpen,
  Send,
  Plus,
  type IconNode,
} from 'lucide'
import { clamp } from '../core/math'
import type { Match } from '../game/match'
import { nearby } from '../game/inventory'
import { gear, guns } from '../game/rules'
import { equipped, shortNames, supportIds, thresholds } from '../game/support'
import { weapons } from '../view/sprites'
import './mobile.css'

export type Positions = Record<string, [number, number]>
export const touchDefaults = {
  sensitivity: 100,
  opacity: 84,
  touchScale: 100,
  dragFire: false,
  secondTrigger: true,
  fixedStick: false,
  landscape: {} as Positions,
  portrait: {} as Positions,
}
export type TouchPrefs = typeof touchDefaults
const icons = [Bomb, Zap, CloudFog, Radar, Target, Plane, Scan, Wind]
const keys = ['KeyG', 'KeyF', 'KeyX', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8']
const ammo =
  '<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><g transform="rotate(29 16 16)"><path d="M6 24V12Q9 1 12 12V24ZM14 24V9Q17 -3 20 9V24ZM22 24V12Q25 1 28 12V24ZM6 26H12V29H6ZM14 26H20V29H14ZM22 26H28V29H22Z"/></g></svg>'
function control(key: string, title: string, icon: IconNode | null, css = '', move = false) {
  const b = document.createElement('button')
  b.type = 'button'
  b.dataset.key = key
  b.ariaLabel = title
  b.title = title
  b.className = css
  if (move) b.dataset.unit = key
  if (icon) b.append(createElement(icon))
  else b.innerHTML = ammo
  return b
}
function text(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value
}
export function orientation() {
  return innerWidth >= innerHeight ? 'landscape' : 'portrait'
}
const layouts = new WeakMap<HTMLElement, string>()
export function layout(root: HTMLElement, prefs: TouchPrefs, force = false) {
  const positions = prefs[orientation()]
  const signature = [
    innerWidth,
    innerHeight,
    prefs.touchScale,
    prefs.opacity,
    prefs.secondTrigger,
    JSON.stringify(positions),
  ].join('/')
  if (!force && layouts.get(root) === signature) return
  layouts.set(root, signature)
  root.style.setProperty('--alpha', String(clamp(prefs.opacity, 35, 100) / 100))
  root.style.setProperty('--scale', String(clamp(prefs.touchScale, 80, 130) / 100))
  root.classList.toggle('singleFire', !prefs.secondTrigger)
  root.querySelectorAll<HTMLElement>('[data-unit]').forEach((el) => {
    const entry = positions?.[el.dataset.unit!]
    if (Array.isArray(entry) && entry.length === 2 && entry.every(Number.isFinite)) {
      el.style.setProperty('--cx', clamp(entry[0], 6, 94) + '%')
      el.style.setProperty('--cy', clamp(entry[1], 9, 91) + '%')
    } else {
      el.style.removeProperty('--cx')
      el.style.removeProperty('--cy')
    }
  })
}
function freeControls(root: HTMLElement) {
  const pad = document.createElement('div')
  pad.className = 'pad move'
  pad.dataset.unit = 'stick'
  pad.append(createElement(ChevronsUp))
  root.append(
    pad,
    control('Fire', 'Disparar y apuntar', null, 'fire mainFire', true),
    control('AltFire', 'Disparo izquierdo', null, 'fire altFire', true),
    control('Aim', 'Afinar puntería', Crosshair, 'round aimButton', true),
    control('KeyR', 'Recargar', RotateCw, 'round reload', true),
    control('KeyH', 'Botiquín', Syringe, 'round med', true),
    control('KeyC', 'Deslizar', ArrowDownRight, 'round slide', true),
  )
  return pad
}
export function editLayout(
  root: HTMLElement,
  source: TouchPrefs,
  save: (next: TouchPrefs) => void,
  cancel: () => void,
) {
  const draft: TouchPrefs = {
    ...source,
    portrait: { ...source.portrait },
    landscape: { ...source.landscape },
  }
  root.className = 'mobileHud ground preview'
  freeControls(root)
  root.insertAdjacentHTML(
    'beforeend',
    '<div class="layoutNote">Arrastra los controles</div><div class="layoutMenu"><button type="button">Cancelar</button><button type="button">Restaurar</button><button type="button">Guardar</button></div>',
  )
  const buttons = root.querySelectorAll<HTMLButtonElement>('.layoutMenu button')
  buttons[0].onclick = cancel
  buttons[1].onclick = () => {
    draft[orientation()] = {}
    layout(root, draft, true)
  }
  buttons[2].onclick = () => save(draft)
  root.querySelectorAll<HTMLElement>('[data-unit]').forEach((b) => {
    b.onpointerdown = (e) => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      const box = b.getBoundingClientRect(),
        dx = box.x + box.width / 2 - e.clientX,
        dy = box.y + box.height / 2 - e.clientY
      b.onpointermove = (ev) => {
        if (!b.hasPointerCapture(ev.pointerId)) return
        draft[orientation()][b.dataset.unit!] = [
          (100 * clamp(ev.clientX + dx, box.width / 2 + 3, innerWidth - box.width / 2 - 3)) / innerWidth,
          (100 * clamp(ev.clientY + dy, box.height / 2 + 3, innerHeight - box.height / 2 - 3)) /
            innerHeight,
        ]
        layout(root, draft, true)
      }
    }
  })
  layout(root, draft)
  const observer = new ResizeObserver(() => {
    if (root.isConnected) layout(root, draft)
    else observer.disconnect()
  })
  observer.observe(root)
  return () => observer.disconnect()
}

export class Mobile {
  root = document.getElementById('touch')!
  move = freeControls(this.root)
  private quick = document.createElement('div')
  private supports = document.createElement('div')
  private utility = document.createElement('div')
  private swap = control('KeyQ', 'Cambiar arma', ArrowLeftRight, 'weapon')
  private map = control('KeyM', 'Mapa táctico', Map, 'mapButton')
  private jump = control('Space', 'Saltar', Send, 'jump')
  private use = control('KeyE', 'Interactuar', Hand, 'interact')
  private vehicle = control('KeyV', 'Subir o bajar', Car, 'interact')
  private rotate = control('KeyT', 'Girar 15 grados', RotateCcw, 'interact')
  private cancel = control('Escape', 'Cancelar lanzamiento', X, 'interact')
  private exchange = control('KeyZ', 'Cambiar racha que se soltará', ArrowLeftRight, 'interact')
  private buttons: HTMLButtonElement[] = []
  private counts: HTMLElement[] = []
  private context = document.createElement('div')
  private med = document.createElement('b')
  private mag = document.createElement('strong')
  private weaponName = document.createElement('span')
  private weaponImage = document.createElement('canvas')
  private lastGun = -1
  private aim = this.root.querySelector<HTMLButtonElement>('.aimButton')!
  private health = this.root.querySelector<HTMLButtonElement>('.med')!
  private fire = this.root.querySelector<HTMLButtonElement>('.mainFire')!
  private lastKit = ''
  private nextInteraction = 0
  resetStick() {
    this.move.classList.remove('held', 'run')
    this.move.style.removeProperty('--dx')
    this.move.style.removeProperty('--dy')
  }
  private dirty = true
  constructor() {
    this.health.append(this.med)
    this.quick.className = 'quick'
    this.supports.className = 'supports'
    this.utility.className = 'utility'
    this.context.className = 'context'
    this.weaponImage.width = 144
    this.weaponImage.height = 46
    this.swap.prepend(this.weaponName, this.mag, this.weaponImage)
    this.quick.append(this.supports, this.utility)
    this.utility.append(this.swap)
    for (let i = 0; i < gear.length; i++) {
      const b = control(keys[i], gear[i].name, icons[i], 'gear')
      const value = document.createElement('b'),
        tag = document.createElement('span')
      tag.textContent = shortNames[i]
      b.append(value, tag)
      this.buttons.push(b)
      this.counts.push(value)
      if (i < 3) this.utility.append(b)
    }
    for (const [b, title] of [
      [this.rotate, 'Girar'],
      [this.cancel, 'Cancelar'],
      [this.exchange, 'Cambiar'],
      [this.use, 'Usar'],
      [this.vehicle, 'Subir'],
    ] as const) {
      b.append(document.createElement('span'))
      text(b.lastElementChild as HTMLElement, title)
      this.context.append(b)
    }
    this.root.append(this.map, this.jump, this.quick, this.context)
    this.root.className = 'mobileHud'
    window.addEventListener('resize', () => this.refresh())
    document.addEventListener('frontline:preferences', () => this.refresh())
  }
  refresh() {
    this.dirty = true
  }
  update(m: Match, map: boolean, enabled: boolean, ads: boolean, prefs: TouchPrefs) {
    const a = m.player,
      mode = a.flight,
      t = this.root
    const state = enabled ? (map ? 'map' : mode + (a.car ? 'Car' : '')) : 'off'
    if (t.dataset.state !== state) {
      t.dataset.state = state
      t.style.display = enabled ? 'block' : 'none'
      t.className =
        'mobileHud ' +
        (!map && mode === 'ground'
          ? 'ground'
          : 'air' + (!map && (mode === 'fall' || mode === 'chute') ? ' drop' : ''))
      this.dirty = true
    }
    if (!enabled) return
    if (this.dirty) {
      this.nextInteraction = 0
      layout(t, prefs, true)
      this.dirty = false
      t.classList.toggle('dockHud', !!m.dom)
      this.map.hidden = !map && mode !== 'ground'
      this.jump.hidden = map || mode === 'ground' || mode === 'chute'
      if (!this.jump.hidden) text(this.jump, mode === 'plane' ? 'Saltar' : 'Abrir paracaídas')
    }
    if (map || mode !== 'ground') return
    const car = !!a.car,
      selected = m.selected
    t.classList.toggle('driving', car)
    this.cancel.toggleAttribute('hidden', selected < 0)
    this.rotate.toggleAttribute('hidden', selected !== 5 && selected !== 7)
    // La proximidad requiere recorrer el botín y consultar la geometría del mapa.
    const now = performance.now()
    if (now >= this.nextInteraction) {
      this.nextInteraction = now + 70
      const near = nearby(m)
      this.vehicle.toggleAttribute('hidden', !car && (!!m.dom || !m.vehicle(a)))
      this.use.toggleAttribute('hidden', car || !near)
      this.exchange.toggleAttribute('hidden', near?.item?.kind !== 'support' || a.belt.length < 2)
      text(this.vehicle.lastElementChild as HTMLElement, car ? 'Salir' : 'Subir')
      if (near)
        text(
          this.use.lastElementChild as HTMLElement,
          near.door
            ? near.door.open
              ? 'Cerrar'
              : 'Abrir'
            : near.item?.kind === 'shop'
              ? 'Tienda'
              : near.item?.kind === 'crate'
                ? 'Abrir'
                : 'Tomar',
        )
    }
    if (this.aim.ariaPressed !== String(ads)) this.aim.ariaPressed = String(ads)
    this.fire.classList.toggle('armed', selected >= 0)
    const fireLabel = selected >= 0 ? 'Lanzar' : 'Disparar y apuntar'
    if (this.fire.ariaLabel !== fireLabel) this.fire.ariaLabel = fireLabel
    text(this.med, String(a.med))
    const gun = a.current
    const wid = car ? (a.car!.boat ? -3 : -2) : gun.id
    if (wid !== this.lastGun) {
      this.lastGun = wid
      const g = this.weaponImage.getContext('2d')!
      g.clearRect(0, 0, 144, 46)
      if (!car) g.drawImage(weapons[wid], 0, 0, 144, 46)
      text(this.weaponName, car ? (a.car!.boat ? 'Lancha' : 'Vehículo') : guns[wid].name)
    }
    text(
      this.mag,
      car ? Math.ceil(a.car!.hp) + ' PV' : gun.reload ? 'Recarga' : gun.ammo + ' / ' + gun.stock,
    )
    this.swap.classList.toggle('emptyMag', !gun.ammo || gun.reload > 0)
    const chosen = equipped(m).slice(3)
    const hash = chosen.join(',')
    if (hash !== this.lastKit) {
      this.lastKit = hash
      this.supports.replaceChildren()
      for (const [slot, id] of chosen.entries()) {
        if (id >= 0 && chosen.indexOf(id) === slot) this.supports.append(this.buttons[id])
        else {
          const empty = document.createElement('div')
          empty.className = 'emptySlot'
          empty.append(createElement(id < 0 ? Plus : PackageOpen), id < 0 ? 'Racha' : '×2')
          this.supports.append(empty)
        }
      }
    }
    for (const [i, b] of this.buttons.entries()) {
      const count = a.inventory[i]
      const need = m.dom && i >= 3 ? thresholds[supportIds.indexOf(i)] : 0
      text(this.counts[i], !count && need ? need + 'B' : String(count))
      b.classList.toggle('active', selected === i)
      b.classList.toggle('spent', !count)
      b.classList.toggle('nextOut', a.belt.length === 2 && i === a.belt[0])
    }
  }
}
