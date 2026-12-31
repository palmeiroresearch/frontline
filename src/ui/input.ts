import { angle, dist, offset, xy, type Point } from '../core/math'
import { idle } from '../game/model'
import { el } from './lobby'
export class Controls {
  touch = matchMedia('(pointer:coarse)').matches
  pointer = xy(innerWidth / 2 + 145, innerHeight / 2)
  keys = new Set<string>()
  input = idle()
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
    canvas.onpointermove = (e) => {
      const pos = xy(e.clientX, e.clientY)
      if (e.pointerType !== 'touch') {
        this.pointer = pos
        return
      }
      if (e.pointerId === this.left) {
        const d = dist(pos, this.stick),
          a = angle(this.stick, pos)
        this.input.x = d < 7 ? 0 : Math.cos(a)
        this.input.y = d < 7 ? 0 : Math.sin(a)
        this.input.run = d > 50
      }
      if (e.pointerId === this.right) {
        const d = dist(pos, this.trigger),
          a = angle(this.trigger, pos)
        this.pointer = offset(xy(innerWidth / 2, innerHeight / 2), Math.min(d * 4, innerWidth * 0.43), a)
        this.input.fire = d > 12
      }
    }
    canvas.onpointerdown = (e) => {
      const p = xy(e.clientX, e.clientY)
      if (
        isMap() &&
        (e.pointerType !== 'touch' ||
          el('touch').dataset.state === 'plane' ||
          el('touch').dataset.state === 'map')
      ) {
        mark(p)
        return
      }
      canvas.setPointerCapture(e.pointerId)
      if (e.pointerType === 'touch') {
        this.touch = true
        if (p.x < innerWidth * 0.5) {
          this.left = e.pointerId
          this.stick = p
        } else {
          this.right = e.pointerId
          this.trigger = p
        }
      } else {
        this.pointer = p
        if (e.button === 0) this.input.fire = this.queued = true
        if (e.button === 2) this.input.ads = true
      }
    }
    canvas.onpointerup = canvas.onpointercancel = (e) => {
      if (e.pointerType !== 'touch') {
        if (e.button === 0) this.input.fire = false
        if (e.button === 2) this.input.ads = false
      }
      if (this.left === e.pointerId) {
        this.left = undefined
        this.input.run = false
        this.input.x = this.input.y = 0
      }
      if (this.right === e.pointerId) {
        this.right = undefined
        this.input.fire = false
      }
    }
    const touch = el('touch')
    touch.innerHTML =
      '<div class="pad move">Mover</div><div class="pad aim">Disparar</div><div class="touchRow"></div>'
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
  update(mode: string, map: boolean, car: boolean) {
    const t = el('touch')
    const state = this.touch ? (map ? 'map' : mode + (car ? 'Car' : '')) : 'off'
    this.canvasStyle(mode, map)
    if (t.dataset.state === state) return
    t.dataset.state = state
    t.style.display = this.touch ? 'block' : 'none'
    t.className = mode === 'ground' && !map ? 'ground' : 'air'
    for (const b of t.querySelectorAll('button')) {
      const k = b.dataset.key
      b.hidden = map ? k !== 'KeyM' : mode === 'ground' ? k === 'Space' : k !== 'Space'
      if (k === 'Space')
        b.innerText =
          mode === 'plane' ? 'Saltar' : mode === 'fall' ? 'Paracaídas' : 'Desliza para dirigir'
      if (k === 'KeyV') b.innerText = car ? 'Salir' : 'Subir'
    }
  }
  private canvasStyle(mode: string, map: boolean) {
    const canvas = el('field')
    const cursor = map || mode !== 'ground' ? 'crosshair' : 'none'
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor
  }
  clear() {
    this.keys.clear()
    this.input = idle()
    this.queued = false
    this.left = this.right = undefined
  }
  frame() {
    if (!this.touch || this.keys.size) {
      this.input.x = +this.keys.has('KeyD') - +this.keys.has('KeyA')
      this.input.y = +this.keys.has('KeyS') - +this.keys.has('KeyW')
      this.input.run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    }
    const fire = this.queued || this.input.fire
    this.queued = false
    return { ...this.input, fire, actions: this.input.actions.splice(0) }
  }
}
