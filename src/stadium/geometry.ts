import * as T from 'three'
import { random } from '../core/math'
export const rng = random(420)
const cube = new T.BoxGeometry(),
  post = new T.CylinderGeometry(0.5, 0.5, 1, 10),
  rock = new T.DodecahedronGeometry(0.5),
  pine = new T.ConeGeometry(0.5, 1, 7)
const matrix = new T.Matrix4(),
  col = new T.Color(),
  q = new T.Quaternion(),
  rot = new T.Euler(),
  pos = new T.Vector3(),
  v = new T.Vector3(),
  s = new T.Vector3()
// A single vertex-coloured mesh per independently visible section.
export class Batch {
  p: number[] = []
  c: number[] = []
  part(
    g: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    matrix.compose(pos.set(x, y, z), q.setFromEuler(rot.set(rx, ry, rz, 'YXZ')), s.set(w, h, d))
    col.set(color)
    const attr = g.getAttribute('position'),
      idx = g.index
    for (let i = 0, n = idx?.count ?? attr.count; i < n; i++) {
      v.fromBufferAttribute(attr, idx ? idx.getX(i) : i).applyMatrix4(matrix)
      this.p.push(v.x, v.y, v.z)
      this.c.push(col.r, col.g, col.b)
    }
    return this
  }

  barrel(...a: Parameters<typeof this.box>) {
    return this.part(post, ...a)
  }
  stone(...a: Parameters<typeof this.box>) {
    return this.part(rock, ...a)
  }
  cone(...a: Parameters<typeof this.box>) {
    return this.part(pine, ...a)
  }
  box(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    return this.part(cube, color, x, y, z, w, h, d, ry, rx, rz)
  }
  mesh(parent: T.Object3D, cast = true) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.computeVertexNormals()
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }))
    m.castShadow = cast
    m.receiveShadow = true
    parent.add(m)
    this.p.length = this.c.length = 0
    return m
  }
}
export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function sheet(
  parent: T.Object3D,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rx = 0,
  ry = 0,
  lit = true,
) {
  const attrs = { map, transparent: true, depthWrite: false, side: T.DoubleSide }
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    lit ? new T.MeshLambertMaterial(attrs) : new T.MeshBasicMaterial(attrs),
  )
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, 0, 'YXZ')
  m.receiveShadow = true
  parent.add(m)
  return m
}
export const contact = paint(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#0a101bd6')
  grad.addColorStop(0.5, '#16152480')
  grad.addColorStop(1, '#17223500')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
})
export function shade(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  opacity = 0.75,
) {
  const m = sheet(parent, contact, x, y + 0.023, z, w, h, -Math.PI / 2, 0, false)
  m.material.opacity = opacity
  return m
}
