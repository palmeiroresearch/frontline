import { commands, control, type Frame } from '../game/practice'
import { clamp } from '../core/math'
import { get, icon, coarse } from './options'
import { forward, side } from './camera'
import type { View } from './view'
export class Input {
  state = control()
  private ids = new Map<
    number,
    { x: number; y: number; left: boolean; fire: boolean; dragging: boolean }
  >()
  private keys = new Set<string>()
  private queued = false
  private dx = 0
  private dz = 0
  cursor = { x: innerWidth * 0.55, y: innerHeight * 0.46 }
  private fire = false
  private sprint = false
  private mouse = false
  constructor(
    private view: View,
    private dialog: HTMLDialogElement,
  ) {
    const canvas = get('world')
    const run = (k: string) => {
      if (this.state.actions.length < 6 && commands.includes(k) && !this.state.actions.includes(k))
        this.state.actions.push(k)
    }
    const zoom = (v: number) => (view.zoom = clamp(view.zoom + v, 3.2, 21))
    const board = get('touch')
    board.append(
      icon('fire', 'Disparar'),
      icon('focus', 'Apuntar'),
      icon('KeyR', 'Recargar'),
      icon('KeyQ', 'Cambiar arma'),
      icon('KeyH', 'Botiquín'),
      icon('KeyX', 'Humo'),
      icon('KeyG', 'Fragmentación'),
      icon('KeyF', 'Flash'),
      icon('KeyC', 'Agacharse'),
      icon('Space', 'Saltar'),
      icon('KeyE', 'Abrir caja'),
      icon('less', 'Alejar'),
      icon('more', 'Acercar'),
    )
    if (coarse) document.body.classList.add('touch')
    get('launch').onclick = () => run('Enter')
    for (const id of ['supports', 'respawn']) {
      get(id).onclick = (e) => {
        const code = (e.target as HTMLElement).closest('button')?.dataset.code
        if (code) run(code)
      }
    }
    get('rank').onclick = () => {
      get('standings').hidden = !get('standings').hidden
    }
    get('again').onclick = () => run('Enter')
    const clear = () => {
      this.ids.clear()
      this.keys.clear()
      this.mouse = this.queued = this.fire = this.sprint = false
      this.state = control()
      this.dx = this.dz = 0
      get('stick').style.cssText = ''
      get('thumb').style.transform = ''
      for (const el of board.querySelectorAll('.pressed')) el.classList.remove('pressed')
    }
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clear()
    })
    dialog.addEventListener('close', clear)
    get('nav').addEventListener('click', clear)
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || dialog.open) return
      const k = e.code
      if (k === 'Escape') {
        e.preventDefault()
        get('config').click()
        return
      }
      if (k === 'Equal' || k === 'Minus') zoom(k === 'Equal' ? -1 : 1)
      if (['Enter', 'Space', 'Tab'].includes(k)) e.preventDefault()
      if (k === 'KeyP') get('monitor').click()
      if (k === 'Tab' && !get('rank').hidden) get('rank').click()
      this.keys.add(k)
      run(k)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onwheel = (e) => {
      e.preventDefault()
      zoom(Math.sign(e.deltaY) * 0.7)
    }
    const buttons = (e: MouseEvent) => {
      if (!this.mouse) return
      const f = !!(e.buttons & 1)
      if (f && !this.fire) this.queued = true
      this.fire = f
      this.state.ads = !!(e.buttons & 2)
    }
    canvas.onmousedown = buttons
    window.addEventListener('mouseup', buttons)
    const down = (e: PointerEvent) => {
      const x = e.clientX,
        y = e.clientY
      const b = (e.target as HTMLElement).closest('button')
      if (e.pointerType === 'mouse' && !b) {
        this.mouse = true
        this.cursor = { x, y }
        buttons(e)
        canvas.setPointerCapture(e.pointerId)
        return
      }
      e.preventDefault()
      document.body.classList.add('touch')
      if (b) {
        const k = b.id
        if (k === 'focus') {
          this.state.ads = !this.state.ads
          b.classList.toggle('pressed', this.state.ads)
        }
        if (k === 'more' || k === 'less') zoom(k === 'more' ? -1 : 1)
        if (k !== 'fire') {
          run(k)
          return
        }
        this.fire = this.queued = true
        b.classList.add('pressed')
      }
      const left = !b && x < innerWidth * 0.46 && ![...this.ids.values()].some((i) => i.left)

      if (!left && [...this.ids.values()].some((i) => !i.left && i.fire === !!b)) return
      this.ids.set(e.pointerId, { x, y, left, fire: !!b, dragging: false })
      if (left) {
        const stick = get('stick')
        stick.hidden = false
        stick.style.left = x + 'px'
        stick.style.top = y + 'px'
      } else if (!b) this.cursor = { x, y }
      ;(b ?? canvas).setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const start = this.ids.get(e.pointerId)
      if (!start) {
        if (e.pointerType === 'mouse') {
          this.cursor = { x: e.clientX, y: e.clientY }
          buttons(e)
        }
        return
      }
      const x = e.clientX - start.x,
        y = e.clientY - start.y,
        d = Math.max(1, Math.hypot(x, y))
      if (start.left) {
        this.dx = x / Math.max(24, d)
        this.dz = y / Math.max(24, d)
        this.sprint = d > 50
        const k = Math.min(32 / d, 1)
        get('thumb').style.transform = 'translate(' + x * k + 'px,' + y * k + 'px)'
        return
      }
      // Si ya se apunta con otro dedo, el gatillo solo dispara. Actualizar
      // el origen evita recuperar el recorrido acumulado al soltar ese dedo.
      if (start.fire && [...this.ids.values()].some((i) => !i.left && !i.fire)) {
        start.x = e.clientX
        start.y = e.clientY
        start.dragging = false
        return
      }
      const dead = start.dragging ? 0 : start.fire ? 9 : 3
      if (d <= dead) return
      const gain = (1 - dead / d) * (start.fire ? 1.6 : 2.25)
      this.cursor.x = clamp(this.cursor.x + x * gain, 4, innerWidth - 4)
      this.cursor.y = clamp(this.cursor.y + y * gain, 4, innerHeight - 4)
      start.dragging = true
      start.x = e.clientX
      start.y = e.clientY
    }
    const up = (e: PointerEvent) => {
      const start = this.ids.get(e.pointerId)
      if (!start) {
        if (e.pointerType === 'mouse' && this.mouse) {
          this.mouse = this.state.ads = this.fire = false
        }
        return
      }
      if (start.left) {
        this.dx = this.dz = 0
        this.sprint = false
        get('stick').style.left = ''
        get('stick').style.top = ''
        get('thumb').style.transform = ''
      }
      if (start.fire) {
        this.fire = false
        get('fire').classList.remove('pressed')
      }
      this.ids.delete(e.pointerId)
      if (start.fire && e.type !== 'pointerup') this.queued = false
    }
    for (const el of [canvas, board]) {
      el.onpointerdown = down
      el.onpointermove = move
      el.onpointerup = up
      el.onpointercancel = up
      el.onlostpointercapture = up
    }
  }
  sample(f: Frame) {
    const c = this.state
    if (this.dialog.open) return { ...control(), yaw: f.player.yaw, pitch: f.player.pitch }
    const x = +this.keys.has('KeyD') - +this.keys.has('KeyA') + this.dx
    const z = +this.keys.has('KeyS') - +this.keys.has('KeyW') + this.dz
    c.x = clamp(x * forward + z * side, -1, 1)
    c.z = clamp(z * forward - x * side, -1, 1)
    c.run = this.sprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    c.fire = this.fire || this.queued
    const reticle = get('sight')
    this.cursor.x = clamp(this.cursor.x, 4, innerWidth - 4)
    this.cursor.y = clamp(this.cursor.y, 4, innerHeight - 4)
    const { x: mx, y: my } = this.cursor
    const target = this.view.aim(f, c, mx, my)
    reticle.classList.toggle('lock', target)
    reticle.style.transform = 'translate(' + mx + 'px,' + my + 'px)'
    return c
  }
  consume() {
    this.queued = false
    this.state.fire = this.fire
    this.state.actions = []
  }
}
