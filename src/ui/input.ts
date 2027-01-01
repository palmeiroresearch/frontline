import { angle, clamp, dist, offset, xy, type Point } from '../core/math'
import { idle } from '../game/model'
import type { Match } from '../game/match'
import { prefs } from './lobby'
import { Mobile } from './mobile'

export class Controls {
  touch = matchMedia('(pointer:coarse)').matches
  pointer = xy(innerWidth / 2 + 145, innerHeight / 2)
  keys = new Set<string>()
  input = idle()
  private mobile = new Mobile()
  private mouse?: number
  private descending = false
  private targeting = false
  private left?: number
  private right?: number
  private stick = xy(0, 0)
  private aim = xy(0, 0)
  private triggers = new Map<number, { start: Point; button: HTMLElement }>()
  private dragShooting = false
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
    const pad = this.mobile.move
    window.addEventListener('resize', () => {
      this.clear()
      this.pointer = xy(innerWidth / 2 + Math.min(145, innerWidth * 0.28), innerHeight / 2)
    })
    canvas.oncontextmenu = (e) => e.preventDefault()
    // El navegador no emite otro pointerdown al pulsar el segundo botón del ratón.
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
    const pos = (e: PointerEvent) => xy(e.clientX, e.clientY)
    const steer = (p: Point) => {
      const d = dist(p, this.stick),
        a = angle(this.stick, p)
      this.input.x = d < 6 ? 0 : Math.cos(a)
      this.input.y = d < 6 ? 0 : Math.sin(a)
      this.input.run = d > 45
      pad.classList.toggle('run', this.input.run)
      const r = Math.min(d, 32)
      pad.style.setProperty('--dx', r * Math.cos(a) + 'px')
      pad.style.setProperty('--dy', r * Math.sin(a) + 'px')
    }
    const look = (origin: Point, p: Point) => {
      const d = dist(origin, p)
      if (d < 5) return
      const heading = angle(origin, p)
      const max =
        0.46 *
        Math.min(innerWidth / Math.abs(Math.cos(heading)), innerHeight / Math.abs(Math.sin(heading)))
      const length = clamp((d * 3.5 * prefs.sensitivity) / 100, 42, max)
      this.pointer = offset(xy(innerWidth / 2, innerHeight / 2), length, heading)
    }
    canvas.onpointerdown = (e) => {
      const p = pos(e)
      if (e.pointerType === 'touch') {
        e.preventDefault()
        this.touch = true
      }
      if (isMap()) {
        if (e.button === 0) mark(p)
        return
      }
      if (e.pointerType === 'touch') {
        // Un contacto conserva su función aunque cruce el centro de la pantalla.
        const box = pad.getBoundingClientRect()
        const center = xy(box.x + box.width / 2, box.y + box.height / 2)
        if (this.descending || p.x < innerWidth * 0.48 || dist(center, p) < box.width / 2) {
          if (this.left !== undefined) return
          this.left = e.pointerId
          // Una palanca flotante arranca neutra, incluso sobre el borde de su guía.
          this.stick = prefs.fixedStick ? center : p
          pad.style.setProperty('--px', this.stick.x + 'px')
          pad.style.setProperty('--py', this.stick.y + 'px')
          pad.classList.add('held')
          steer(p)
        } else {
          if (this.right !== undefined) return
          this.right = e.pointerId
          this.aim = p
          if (this.targeting) this.pointer = p
        }
      } else {
        if (this.descending) return
        this.mouse = e.pointerId
        buttons(e)
      }
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove = (e) => {
      const p = pos(e)
      if (e.pointerType !== 'touch') {
        this.pointer = p
        if (this.mouse === e.pointerId) buttons(e)
      } else if (e.pointerId === this.left) steer(p)
      else if (e.pointerId === this.right) {
        look(this.aim, p)
        this.dragShooting = prefs.dragFire && !this.targeting && dist(p, this.aim) > 12
        this.input.fire = this.dragShooting || !!this.triggers.size
      }
    }
    const release = (e: PointerEvent) => {
      const id = e.pointerId
      if (this.mouse === id) {
        this.mouse = undefined
        this.input.fire = this.input.ads = false
        if (e.type === 'pointercancel') this.queued = false
      }
      if (id === this.left) {
        this.left = undefined
        this.input.run = false
        this.input.x = this.input.y = 0
        this.mobile.resetStick()
      }
      if (id === this.right) {
        this.right = undefined
        this.dragShooting = false
        this.input.fire = !!this.triggers.size
      }
      const fire = this.triggers.get(id)
      if (fire) {
        fire.button.classList.remove('firing')
        this.triggers.delete(id)
        this.input.fire = this.dragShooting || !!this.triggers.size
        if (e.type !== 'pointerup' && !this.input.fire) this.queued = false
      }
    }
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release
    const t = this.mobile.root
    t.oncontextmenu = (e) => e.preventDefault()
    t.onpointerdown = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-key]')
      if (!b) return
      e.preventDefault()
      const k = b.dataset.key!
      if (k === 'Aim') {
        this.input.ads = !this.input.ads
        return
      }
      if (k === 'Fire' || k === 'AltFire') {
        this.triggers.set(e.pointerId, { start: pos(e), button: b })
        b.classList.add('firing')
        this.queued = this.input.fire = true
        b.setPointerCapture(e.pointerId)
        return
      }
      action(k)
    }
    t.onpointermove = (e) => {
      const drag = this.triggers.get(e.pointerId)
      if (drag) look(drag.start, pos(e))
    }
    t.onpointerup = t.onpointercancel = t.onlostpointercapture = release
  }
  update(m: Match, map: boolean) {
    const mode = m.player.flight
    this.descending = mode === 'fall' || mode === 'chute'
    this.targeting = m.selected >= 0
    this.mobile.update(m, map, this.touch, this.input.ads, prefs)
    const canvas = document.getElementById('field')!
    const cursor = map || mode === 'plane' ? 'crosshair' : 'none'
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor
  }
  clear() {
    this.keys.clear()
    this.input = idle()
    this.queued = this.dragShooting = false
    this.left = this.right = this.mouse = undefined
    this.mobile.resetStick()
    for (const item of this.triggers.values()) item.button.classList.remove('firing')
    this.triggers.clear()
    this.mobile.refresh()
  }
  frame() {
    const fire = this.queued || this.input.fire
    this.queued = false
    const input = { ...this.input, fire, actions: this.input.actions.splice(0) }
    if (this.left === undefined) {
      input.x = +this.keys.has('KeyD') - +this.keys.has('KeyA')
      input.y = +this.keys.has('KeyS') - +this.keys.has('KeyW')
      input.run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    }
    return input
  }
}
