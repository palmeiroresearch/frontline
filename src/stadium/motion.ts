import { clamp, mix } from '../core/math'
import { guns } from '../game/rules'
import type { Person } from '../game/practice'

export function ramp(from: number, to: number, t: number) {
  const k = clamp((t - from) / (to - from), 0, 1)
  return k * k * (3 - 2 * k)
}
// Impulso corto y retorno más lento. Solo afecta a la presentación.
export function recoil(age: number, rifle: boolean) {
  const t = age / (rifle ? 0.134 : 0.215)
  return t < 0 || t >= 1 ? 0 : (1 - ramp(0.09, 1, t)) * Math.exp(-2.3 * t)
}

export function reloadPhase(remaining: number, id: number) {
  return remaining > 0 ? clamp(1 - remaining / guns[id].reload, 0, 1) : 0
}

// El desplazamiento real alimenta los pies, incluso contra un muro o entre paquetes de red.
export class Gait {
  private x = 0
  private z = 0
  private at = -1
  private vx = 0
  private vz = 0
  private changed = -10
  private gun = -1
  speed = 0
  stride = 0
  sx = 0
  sz = 0
  running = 0
  lift = 0
  swap = 0
  get busy() {
    return this.swap > 0 || this.stride > 0
  }
  update(p: Person, clock: number, id: number) {
    const dt = clock - this.at
    if (dt < 0 || dt > 0.36 || this.at < 0) {
      this.vx = this.vz = this.speed = this.running = 0
      if (this.at < 0 || dt < 0) {
        this.changed = -10
        this.gun = id
      }
    } else if (dt > 0) {
      const k = 1 - Math.exp(-dt * 21)
      this.vx = mix(this.vx, (p.x - this.x) / dt, k)
      this.vz = mix(this.vz, (p.z - this.z) / dt, k)
      this.speed = Math.hypot(this.vx, this.vz)
      this.running = ramp(5.3, 8.7, this.speed)
    }
    if (this.gun !== id) {
      this.gun = id
      this.changed = clock
    }
    this.swap = 1 - ramp(0.018, 0.29, clock - this.changed)
    this.x = p.x
    this.z = p.z
    this.at = clock
    this.stride = ramp(0.1, 1.8, this.speed)
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw)
    const norm = this.stride / Math.max(0.01, this.speed)
    this.sx = (this.vx * c - this.vz * s) * norm
    this.sz = (this.vx * s + this.vz * c) * norm
    this.lift = this.stride * (0.135 + 0.12 * this.running)
  }
}
