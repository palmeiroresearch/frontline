import * as T from 'three'
import { paint, sheet } from './geometry'
import { height, mouth, type Vec } from '../game/sector'

const local = new T.Vector3()
// Silueta plana del operador. Se reutiliza una textura pequeña sin regenerar el mapa de sombras del estadio.
export class Shadow {
  private map = paint(128, 128, () => {})
  private pen = (this.map.image as HTMLCanvasElement).getContext('2d')!
  private x = 0
  private z = 0
  private plane: T.Mesh
  constructor(parent: T.Object3D) {
    this.map.generateMipmaps = false
    this.map.minFilter = T.LinearFilter
    this.plane = sheet(parent, this.map, 0, 0.018, 0, 5.5, 5.5, -Math.PI / 2, 0, false)
    const m = this.plane.material as T.MeshBasicMaterial
    m.opacity = 0.41
    m.color.set('#101528')
    this.plane.receiveShadow = false
  }
  begin(p: Vec, yaw: number) {
    const inside = p.y === 0 && p.z < 0 && p.z > -10 && Math.abs(p.x) < mouth + 0.45
    this.plane.visible = !inside && (p.y === 0 || p.y >= height)
    if (!this.plane.visible) return false

    this.x = (27 * Math.cos(yaw) + 17 * Math.sin(yaw)) / 49
    this.z = (27 * Math.sin(yaw) - 17 * Math.cos(yaw)) / 49
    const g = this.pen
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, 128, 128)
    g.setTransform(128 / 5.5, 0, 0, 128 / 5.5, 64, 64)
    g.strokeStyle = '#fff'
    g.lineCap = 'round'
    this.map.needsUpdate = true
    return true
  }
  stroke(bone: T.Object3D, diameter: number, y: number, z = 0, parent?: T.Object3D) {
    const g = this.pen
    g.lineWidth = diameter
    g.beginPath()
    for (let i = 0; i < 2; i++) {
      local
        .set(0, i * y, i * z)
        .applyQuaternion(bone.quaternion)
        .add(bone.position)
      if (parent) local.applyQuaternion(parent.quaternion).add(parent.position)
      const u = local.x + this.x * local.y,
        v = local.z + this.z * local.y
      if (i) g.lineTo(u, v)
      else g.moveTo(u, v)
    }
    g.stroke()
  }
}
