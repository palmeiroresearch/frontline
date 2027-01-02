import * as T from 'three'
import type { Frame } from '../game/practice'
import { quality } from './options'
const core = new T.Color('#ffe798'),
  flame = new T.Color('#ff7a22'),
  ash = new T.Color('#65605b'),
  bright = new T.Color('#fffeed'),
  black = new T.Color('#252e32'),
  smoke = new T.Color('#9bcbdc')
const dummy = new T.Object3D()
// Volúmenes, restos y balizas comparten dos lotes, incluso con varias rachas activas.
export class Ordnance {
  private debris = new T.InstancedMesh(new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), 400)
  private rings = new T.InstancedMesh(
    new T.RingGeometry(0.967, 1, 42),
    new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false }),
    64,
  )
  constructor(parent: T.Scene) {
    for (const m of [this.debris, this.rings]) {
      m.frustumCulled = false
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      parent.add(m)
    }
  }
  update(f: Frame) {
    const { debris, rings } = this
    debris.count = rings.count = 0
    function put(
      m: typeof debris | typeof rings,
      color: T.Color,
      x: number,
      y: number,
      z: number,
      r: number,
      h = r,
      d = r,
    ) {
      if (m.count >= m.instanceMatrix.count) return
      dummy.position.set(x, y, z)
      dummy.scale.set(r, h, d)
      dummy.rotation.set(m === rings ? -Math.PI / 2 : 0, 0, 0)
      dummy.updateMatrix()
      m.setMatrixAt(m.count, dummy.matrix)
      m.setColorAt(m.count++, color)
    }
    for (const c of f.charges) {
      put(debris, black, c.x, c.y, c.z, 0.157, 0.21, 0.157)
      put(debris, [flame, bright, smoke][c.kind], c.x, c.y + 0.09, c.z, 0.159, 0.073, 0.159)
      put(rings, core, c.x, c.y, c.z, 0.31)
    }
    for (const o of f.warnings) {
      const t = o.time - f.clock
      if (t > 1.6) continue
      const y = 2 + t * 5,
        z = o.z - t * 3
      const tint = o.kind === 7 ? smoke : flame
      put(rings, tint, o.x, 0.12, o.z, 0.54 + Math.min(t, 1) * 1.26)
      if (o.kind === 6 || o.kind === 7) {
        put(debris, black, o.x, y, z, 0.59, 0.22, 0.31)
        for (const k of [-1, 1]) {
          put(debris, black, o.x + k * 0.51, y + 0.16, z, 0.38, 0.037, 0.36)
          put(debris, tint, o.x + k * 0.47, y - 0.04, z + 0.05, 0.071)
        }
      } else if (t < 0.52) put(debris, core, o.x, 18 * t, o.z, 0.11, 1, 0.11)
    }
    for (const o of f.bursts) {
      const age = f.clock - o.time,
        k = Math.min(1, age / 0.85),
        r = o.r * 0.6
      if (k < 0.62)
        put(rings, o.kind === 1 ? bright : core, o.x, o.y + 0.06, o.z, r * Math.sqrt(k * 1.58))
      const n = [5, 10, 17, 25][quality.particles]
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + o.time,
          dist = (i % 3 ? 0.48 : 0.96) * r * Math.sqrt(k)
        const size = (1 - k) * r * (i % 3 ? 0.29 : 0.052)
        put(
          debris,
          o.kind === 1 ? bright : k > 0.46 ? ash : k > 0.19 ? flame : core,
          o.x + Math.sin(a) * dist,
          o.y + k * (2 + (i % 5)),
          o.z + Math.cos(a) * dist,
          size,
        )
      }
    }
    for (const m of [debris, rings]) {
      m.visible = !!m.count
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor!.needsUpdate = true
      }
    }
  }
}
