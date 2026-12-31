import { TAU, type Point } from '../core/math'
export type Ctx = CanvasRenderingContext2D
export function surface(w: number, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export function rect(g: Ctx, col: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = col
  g.fillRect(x, y, w, h)
}
export function circle(g: Ctx, col: string, x: number, y: number, r: number) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fillStyle = col
  g.fill()
}
export function ring(g: Ctx, col: string, x: number, y: number, r: number, w = 1) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.strokeStyle = col
  g.lineWidth = w
  g.stroke()
}
export function line(g: Ctx, col: string, w: number, ...pts: number[]) {
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.strokeStyle = col
  g.lineWidth = w
  g.stroke()
}
export function poly(g: Ctx, col: string, ...pts: number[]) {
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.fillStyle = col
  g.closePath()
  g.fill()
}
export function label(
  g: Ctx,
  text: string,
  x: number,
  y: number,
  size = 14,
  c = '#fff8e7',
  align: CanvasTextAlign = 'center',
  font = '700 "Barlow Condensed"',
  stroke = 0,
) {
  g.font = font.split(' ').slice(0, 1) + ' ' + size + 'px ' + font.slice(font.indexOf(' ') + 1)
  g.textAlign = align
  g.textBaseline = 'middle'
  if (stroke) {
    g.lineJoin = 'round'
    g.lineWidth = stroke
    g.strokeStyle = '#111c21cc'
    g.strokeText(text, x, y)
  }
  g.fillStyle = c
  g.fillText(text, x, y)
}
export function place(g: Ctx, p: Point, angle: number) {
  g.save()
  g.translate(p.x, p.y)
  g.rotate(angle)
}
export function glow(g: Ctx, c: string, x: number, y: number, r: number) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, c)
  grad.addColorStop(1, 'transparent')
  g.fillStyle = grad
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
}
export const orange = '#ff712c'
export const ink = '#10191edc'
export const mono = '400 "IBM Plex Mono"'
export const stamp = '400 Anton'
export const timer = (s: number) =>
  String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0')
