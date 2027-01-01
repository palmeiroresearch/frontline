import { clamp, dist, mix, offset, random, type Point } from '../core/math'
import { mid, water } from './island'

export class Zone {
  x = mid
  y = mid
  r = mid
  stage = 0
  left = 0
  closing = false
  from = { x: mid, y: mid, r: mid }
  next = { x: mid, y: mid, r: mid }
  private duration = 0
  private rng
  constructor(
    seed: number,
    private pace: number,
  ) {
    this.rng = random(seed)
    this.plan()
  }
  private plan() {
    this.from = { x: this.x, y: this.y, r: this.r }
    const r = [2770, 1660, 910, 448, 204, 72, 0][this.stage]
    for (let i = 0; i < 20; i++) {
      const p = offset(this, this.rng(0.22, 0.88) * (this.r - r), this.rng(0, 6.28))
      if (!water(p) && dist(p, { x: mid, y: mid }) < 3130) {
        this.next = { ...p, r }
        break
      }
    }
    if (this.next.r !== r) this.next = { ...this.from, r }
    this.duration = this.left = [54, 34, 26, 21, 16, 10, 8][this.stage] * this.pace
  }
  step(dt: number) {
    if (!this.r) return
    this.left = Math.max(0, this.left - dt)
    if (this.closing) {
      const f = clamp(1 - this.left / this.duration, 0, 1)
      this.r = mix(this.from.r, this.next.r, f)
      this.x = mix(this.from.x, this.next.x, f)
      this.y = mix(this.from.y, this.next.y, f)
    }
    if (this.left <= 0 && this.r > 0) {
      this.closing = !this.closing
      if (this.closing) this.left = this.duration = [41, 31, 24, 22, 19, 16, 18][this.stage] * this.pace
      else {
        this.stage++
        this.plan()
      }
    }
  }
  outside(p: Point) {
    return dist(p, this) > this.r || this.r === 0
  }
}
