import { offset, type Point } from '../core/math'

// El apuntado, el vuelo y el daño comparten la misma línea y el mismo reloj.
export const run = {
  warning: 1.8,
  count: 7,
  spacing: 76,
  interval: 0.16,
  radius: 106,
  damage: 135,
  fall: 0.52,
}
export const halfRun = ((run.count - 1) * run.spacing) / 2
export const jetSpeed = run.spacing / run.interval
export const alongRun = (index: number) => index * run.spacing - halfRun
export const impactAt = (p: Point, heading: number, index: number) => offset(p, alongRun(index), heading)
