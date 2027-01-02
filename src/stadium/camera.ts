import { clamp, mix } from '../core/math'
import { recoil } from './motion'
import type { Frame } from '../game/practice'

export const side = Math.sin(0.445),
  forward = Math.cos(0.445)
export const elevations = [28, 39.33, 51]
export type Framing = { elevation: number; tracking: number; shake: number }

// Coordenadas del puntero en unidades de media pantalla vertical.
// La fracción que se pierde al acercar se traslada al centro, conservando el blanco.
export function anchor(x: number, y: number, w: number, h: number, span: number, tilt: number) {
  const u = ((2 * x - w) / h) * span,
    v = (((2 * y - h) / h) * span) / Math.sin(tilt)
  return { x: u * forward + v * side, z: v * forward - u * side }
}
export class Tracking {
  x = 0
  y = 0
  z = 0
  half = 0
  ads = 0
  kick = 0
  moving = true
  private held = false
  private look = { x: 0, z: 0 }
  private age = -1
  step(
    f: Frame,
    aim: boolean,
    pointer: { x: number; y: number },
    dt: number,
    zoom: number,
    width: number,
    height: number,
    options: Framing,
  ) {
    const p = f.player
    const fresh = this.age < 0 || f.clock < this.age
    this.age = f.clock
    const tilt = (elevations[options.elevation] * Math.PI) / 180
    const base = zoom * Math.max(1, (0.77 * height) / width)
    if (aim && (!this.held || fresh)) {
      this.look = anchor(pointer.x, pointer.y, width, height, 1, tilt)
      // En pantallas muy anchas, mantener al jugador dentro de la vista.
      const max = 2.9
      const scale = Math.min(1, max / Math.max(1, Math.hypot(this.look.x, this.look.z)))
      this.look.x *= scale
      this.look.z *= scale
    }
    this.held = aim
    const k = fresh ? 1 : 1 - Math.exp(-dt * [38, 17, 10][options.tracking])
    const z = fresh ? 1 : 1 - Math.exp(-dt * 16)
    this.ads = mix(this.ads, +aim, z)
    this.half = mix(this.half, base, z)
    const bias = clamp(zoom / 12, 0.13, 1)
    const x = p.x + bias * 0.75,
      y = p.y + 1,
      depth = p.z - 3 * bias
    this.x = mix(this.x, x, k)
    this.y = mix(this.y, y, k)
    this.z = mix(this.z, depth, k)
    const shot = recoil(f.clock - p.last, !!f.gun.id)
    const hurt = recoil(f.clock - f.hurt, false)
    this.kick =
      options.shake * (shot * (f.gun.id ? 0.0048 : 0.0066) * (1 - 0.42 * this.ads) - hurt * 0.011)
    const pan = 0.265 * this.ads
    this.moving =
      Math.abs(this.half - base) > 0.002 ||
      Math.abs(this.ads - Number(aim)) > 0.0005 ||
      Math.abs(this.x - x) + Math.abs(this.y - y) + Math.abs(this.z - depth) > 0.002 ||
      !!this.kick
    return {
      x: this.x + this.look.x * this.half * pan,
      y: this.y + this.kick * this.half,
      z: this.z + this.look.z * this.half * pan,
      span: this.half * (1 - pan),
      tilt,
    }
  }
}
