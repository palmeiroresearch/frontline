import { angle, dist, offset, xy, type Point } from '../core/math'
import { idle } from '../game/model'
import { el } from './lobby'
export class Controls {
  touch = matchMedia('(pointer:coarse)').matches
  pointer = xy(innerWidth / 2 + 145, innerHeight / 2)
  keys = new Set<string>()
  input = idle()
  private mouse?: number
  private descending = false
  private movePad!: HTMLElement
  private aimPad!: HTMLElement
  private left?: number
  private right?: number
  private stick = xy(0, 0)
  private trigger = xy(0, 0)
  private queued = false
  constructor(
    canvas: HTMLCanvasElement,
    action: (code: string) => void,
    isMap: () => boolean,
    mark: (p: Point) => void,
  ) {
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      if (event.code === 'Escape' && !document.querySelector('dialog[open]')) event.preventDefault()
      action(event.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    canvas.oncontextmenu = (e) => e.preventDefault()
    // El navegador no emite un segundo pointerdown al añadir un botón.
    // Leer la máscara completa también al soltar uno permite mantener el otro.
    const buttons = (e: MouseEvent) => {
      if (this.mouse === undefined) return
      this.pointer = xy(e.clientX, e.clientY)
      const fire = !!(e.buttons & 1)
      if (fire && !this.input.fire) this.queued = true
      this.input.fire = fire
      this.input.ads = !!(e.buttons & 2)
    }
    canvas.addEventListener('mousedown', buttons)
    window.addEventListener('mouseup', buttons)
    canvas.onpointermove = (e) => {
      const pos = xy(e.clientX, e.clientY)
      if (e.pointerType !== 'touch') {
        this.pointer = pos
        if (this.mouse === e.pointerId) buttons(e)
        return
      }
      if (e.pointerId === this.left) {
        const d = dist(pos, this.stick),
          a = angle(this.stick, pos)
        this.input.x = d < 7 ? 0 : Math.cos(a)
        this.input.y = d < 7 ? 0 : Math.sin(a)
        this.input.run = d > 50
        this.moveThumb(this.movePad, d, a)
      } else if (e.pointerId === this.right) {
        const d = dist(pos, this.trigger),
          a = angle(this.trigger, pos)
        this.pointer = offset(xy(innerWidth / 2, innerHeight / 2), Math.min(d * 4, innerWidth * 0.43), a)
        this.input.fire = d > 12
        this.moveThumb(this.aimPad, d, a)
      }
    }
    canvas.onpointerdown = (e) => {
      const p = xy(e.clientX, e.clientY)
      if (e.pointerType === 'touch') {
        e.preventDefault()
        this.touch = true
      }
      if (isMap()) {
        if (e.button === 0) mark(p)
        return
      }
      if (e.pointerType === 'touch') {
        if (p.x < innerWidth * 0.5 || this.descending) {
          if (this.left !== undefined) return
          this.left = e.pointerId
          this.stick = p
          this.startThumb(this.movePad, p)
        } else {
          if (this.right !== undefined) return
          this.right = e.pointerId
          this.trigger = p
          this.startThumb(this.aimPad, p)
        }
      } else {
        if (this.descending) return
        this.mouse = e.pointerId
        buttons(e)
      }
      canvas.setPointerCapture(e.pointerId)
    }
    const release = (e: PointerEvent) => {
      if (this.mouse === e.pointerId) {
        this.mouse = undefined
        this.input.fire = this.input.ads = false
        if (e.type === 'pointercancel') this.queued = false
      }
      if (this.left === e.pointerId) {
        this.left = undefined
        this.input.run = false
        this.input.x = this.input.y = 0
        this.movePad.classList.remove('held')
      }
      if (this.right === e.pointerId) {
        this.right = undefined
        this.input.fire = false
        this.aimPad.classList.remove('held')
      }
    }
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release
    const touch = el('touch')
    touch.innerHTML =
      '<div class="pad move">Mover</div><div class="pad aim">Disparar</div><div class="touchRow"></div>'
    this.movePad = touch.querySelector('.move')!
    this.aimPad = touch.querySelector('.aim')!
    const row = touch.lastElementChild!
    for (const [key, name] of [
      ['Space', 'Saltar'],
      ['KeyM', 'Mapa'],
      ['KeyE', 'Usar'],
      ['KeyQ', 'Arma'],
      ['KeyR', 'Recarga'],
      ['KeyH', 'Curar'],
      ['KeyV', 'Subir'],
      ['KeyG', 'Frag'],
      ['KeyX', 'Humo'],
      ['KeyF', 'Flash'],
      ['Digit4', 'UAV'],
      ['Digit5', 'Mort.'],
      ['Digit6', 'Aire'],
      ['Digit7', 'Dron'],
      ['Digit8', 'Cortina'],
      ['KeyC', 'Desliz.'],
      ['KeyT', 'Girar'],
    ]) {
      const b = document.createElement('button')
      b.innerText = name
      b.dataset.key = key
      b.onpointerdown = (e) => {
        e.preventDefault()
        action(key)
      }
      row.append(b)
    }
  }
  private startThumb(pad: HTMLElement, p: Point) {
    pad.style.setProperty('--px', p.x + 'px')
    pad.style.setProperty('--py', p.y + 'px')
    pad.classList.add('held')
    this.moveThumb(pad, 0, 0)
  }
  private moveThumb(pad: HTMLElement, d: number, a: number) {
    const r = Math.min(d, 31)
    pad.style.setProperty('--dx', r * Math.cos(a) + 'px')
    pad.style.setProperty('--dy', r * Math.sin(a) + 'px')
  }
  update(mode: string, map: boolean, car: boolean) {
    this.descending = mode === 'fall' || mode === 'chute'
    const t = el('touch')
    const state = this.touch ? (map ? 'map' : mode + (car ? 'Car' : '')) : 'off'
    this.canvasStyle(mode, map)
    if (t.dataset.state === state) return
    t.dataset.state = state
    t.style.display = this.touch ? 'block' : 'none'
    t.className = mode === 'ground' && !map ? 'ground' : this.descending ? 'air drop' : 'air'
    this.movePad.textContent = this.descending ? 'Dirigir' : 'Mover'
    for (const b of t.querySelectorAll('button')) {
      const k = b.dataset.key
      b.hidden = map ? k !== 'KeyM' : mode === 'ground' ? k === 'Space' : k !== 'Space'
      if (k === 'Space') {
        b.hidden = mode === 'chute' || mode === 'ground' || map
        b.innerText = mode === 'plane' ? 'Saltar' : 'Abrir paracaídas'
      }
      if (k === 'KeyV') b.innerText = car ? 'Salir' : 'Subir'
    }
  }
  private canvasStyle(mode: string, map: boolean) {
    const canvas = el('field')
    const cursor = map || mode === 'plane' ? 'crosshair' : 'none'
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor
  }
  clear() {
    this.keys.clear()
    this.input = idle()
    this.queued = false
    this.left = this.right = this.mouse = undefined
    this.movePad.classList.remove('held')
    this.aimPad.classList.remove('held')
  }
  frame() {
    const fire = this.queued || this.input.fire
    this.queued = false
    const input = { ...this.input, fire, actions: this.input.actions.splice(0) }
    // El stick posee el eje hasta que termina ese contacto, aunque se pulse otro botón.
    if (this.left === undefined) {
      input.x = +this.keys.has('KeyD') - +this.keys.has('KeyA')
      input.y = +this.keys.has('KeyS') - +this.keys.has('KeyW')
      input.run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    }
    return input
  }
}
