import * as T from 'three'
import { ground } from './ground'
import { stadium, trees, perimeter } from './park'
import { Operator } from './operator'
import { props } from './props'
import { quality as q, resolution, coarse } from './options'
import { type Frame, type Command, cloudSize, type Person } from '../game/practice'
import { clamp, random } from '../core/math'
import { mouth, type Vec, eye } from '../game/sector'
import { paint } from './geometry'

const xyz = (p: Vec) => new T.Vector3(p.x, p.y, p.z)
// Una sola textura de densidad para todos los emisores, generada al lanzar el primer humo.
let ash: T.CanvasTexture | undefined
function puff() {
  if (ash) return ash
  const rng = random(270)
  ash = paint(128, 128, (g) => {
    for (let layer = 0; layer < 4; layer++) {
      for (let i = 0; i < 24 * (layer + 1); i++) {
        const a = rng(0, Math.PI * 2),
          r = 42 * Math.sqrt(rng())
        const x = 64 + r * Math.cos(a),
          y = 64 + r * Math.sin(a),
          size = 22 / (layer + 1)
        const light = Math.floor(202 - y * 0.32 + rng(-28, 48))
        const d = g.createRadialGradient(x, y, 0, x, y, size)
        d.addColorStop(0, 'rgba(' + light + ',' + (light + 5) + ',' + (light + 9) + ',.68)')
        d.addColorStop(1, 'rgba(215,220,227,0)')
        g.fillStyle = d
        g.fillRect(x - size, y - size, size * 2, size * 2)
      }
    }
  })
  return ash
}
const basis = 0.445
export const side = Math.sin(basis),
  forward = Math.cos(basis)
export class View {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private objects = new T.Scene()
  private root = new T.Group()
  private park: ReturnType<typeof stadium>
  private loot: T.Group
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 240)
  private pos = new T.Vector3()
  private distance = 12
  private people = [0, 1, 2, 3].map((i) => new Operator(i > 0))
  private dust: T.Sprite[] = []
  private trails: T.Line[] = []
  private sparks = new T.BufferGeometry()
  private dots = new Float32Array(3 * 256)

  private dirty = true
  private scale = resolution()
  private cut = false
  private markers = [0, 1, 2].map(() => {
    const e = document.createElement('div')
    e.className = 'hostile'
    e.hidden = true
    document.getElementById('hud')!.append(e)
    return e
  })
  private previous = ''
  private moving = true
  private reset = true
  get busy() {
    return this.moving
  }
  zoom = coarse ? 13 : 12
  constructor(canvas: HTMLCanvasElement) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: !!q.aa,
      powerPreference: coarse ? 'low-power' : 'default',
    }))
    renderer.autoClear = false
    renderer.setClearColor('#94a57e')
    renderer.shadowMap.enabled = q.shadows > 0
    renderer.shadowMap.type = q.shadows >= 2 ? T.PCFSoftShadowMap : T.BasicShadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = true
    const sun = new T.DirectionalLight('#ffecd0', 2.17)
    sun.position.set(-27, 49, 17)
    sun.castShadow = true
    const size = [256, 512, 1024, 2048, 4096][q.shadows]
    sun.shadow.mapSize.setScalar(Math.min(size, renderer.capabilities.maxTextureSize))
    Object.assign(sun.shadow.camera, { left: -45, right: 45, bottom: -45, top: 45, far: 140 })
    sun.shadow.normalBias = 0.03
    sun.shadow.bias = (-0.00056 * 2048) / size
    this.scene.add(this.root, new T.HemisphereLight('#f3f7ff', '#e5d6c8', 1.64), sun)
    const fill = sun.clone()
    fill.castShadow = false
    this.objects.add(new T.HemisphereLight('#fff', '#dec2ab', 1.46), fill)
    ground(this.root, [128, 256, 512, 1024, 1536][q.textures])
    this.park = stadium(this.root)
    this.park.seating.visible = !!q.seats
    this.park.lights.visible = !!q.lights
    if (q.trees) trees(this.root, [0, 95, 175, 305][q.trees])
    perimeter(this.root)
    this.loot = props(this.root, this.park.deckGroup)
    this.objects.add(this.people[0])
    this.scene.add(...this.people.slice(1))
    if (!q.contact)
      for (const scene of [this.root, this.objects])
        scene.traverse((o) => {
          if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial && o.material.opacity < 1)
            o.visible = false
        })
    this.sparks.setAttribute('position', new T.BufferAttribute(this.dots, 3))
    const points = new T.Points(
      this.sparks,
      new T.PointsMaterial({ size: 3, color: '#ffbf52', sizeAttenuation: false }),
    )
    points.frustumCulled = false
    this.objects.add(points)
    window.addEventListener('resize', () => (this.dirty = true))
  }
  resize(scale = this.scale) {
    this.scale = scale
    this.dirty = false
    this.reset = true
    const pixels = innerWidth * innerHeight
    const factor = Math.min(Math.sqrt(4800000 / pixels), scale)
    this.renderer.setPixelRatio(factor)
    this.renderer.setSize(innerWidth, innerHeight, false)
  }
  tune(fps: number, target: number) {
    if (!q.adaptive || !this.busy) return
    const next = clamp(
      this.scale + (fps < target * 0.74 ? -0.1 : fps >= target * 0.91 ? 0.05 : 0),
      Math.min(0.72, resolution()),
      resolution(),
    )
    if (Math.abs(next - this.scale) > 0.012) {
      this.scale = next
      this.dirty = true
    }
  }
  focus(player: Person, aim: boolean, dt: number, instant = false) {
    if (this.dirty) this.resize()
    const k = instant ? 1 : 1 - Math.exp(-dt * 12)
    this.distance += ((aim ? 0.75 : 1) * this.zoom - this.distance) * k
    const cam = this.camera,
      h = this.distance * Math.max(1, (0.77 * innerHeight) / innerWidth),
      w = (h * innerWidth) / innerHeight
    Object.assign(cam, { left: -w, right: w, top: h, bottom: -h })
    cam.updateProjectionMatrix()
    const target = xyz(player).add(new T.Vector3(0.75, 0.98, -(coarse ? 2.2 : 3.2)))
    this.pos.lerp(target, k)
    this.moving =
      this.pos.distanceToSquared(target) > 0.00005 ||
      Math.abs(this.distance - (aim ? 0.75 : 1) * this.zoom) > 0.004
    cam.position.copy(this.pos).add(new T.Vector3(side * 72, 59, forward * 72))
    cam.lookAt(this.pos)
    cam.updateMatrixWorld()
  }
  project(p: Vec) {
    const v = xyz(p).project(this.camera)
    return { x: ((v.x + 1) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 }
  }
  aim(f: Frame, c: Command, x: number, y: number) {
    const src = eye(f.player),
      p = this.project(src)
    const dx = x - p.x,
      dy = y - p.y
    const meters = (2 * this.camera.top) / innerHeight
    const u = dx * meters,
      v = (dy * meters) / Math.sin(Math.atan2(59, 72))
    let dir = new T.Vector3(u * forward + v * side, 0, v * forward - u * side)
    let closest = Infinity
    for (const a of f.actors) {
      const pos = this.project(eye(a)),
        r = Math.hypot(x - pos.x, (y - pos.y - 0.26 / meters) * 0.68)
      if (r < Math.max(coarse ? 26 : 8, 0.73 / meters) && r < closest) {
        closest = r
        dir = xyz(eye(a)).sub(xyz(src))
      }
    }
    if (dir.lengthSq() > 0.001) {
      c.yaw = Math.atan2(dir.x, dir.z)
      c.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z))
    }
    return closest < Infinity
  }
  private animate(f: Frame) {
    for (const marker of this.markers) marker.hidden = true
    for (const body of this.people) body.visible = false
    for (const a of [f.player, ...f.actors]) {
      if (a.id && f.mode === 'live') {
        const marker = this.markers[a.id - 1],
          center = this.project({ ...a, y: a.y + 2.56 })
        marker.hidden = false
        marker.style.left = center.x + 'px'
        marker.style.top = center.y + 'px'
        marker.style.setProperty('--damage', a.hp + '%')
      }
      const body = this.people[a.id]
      body.visible = true
      body.position.set(a.x, a.y + 0.086, a.z)
      body.rotation.y = a.yaw
      body.pose(a.phase, a.pace, a.id ? 1 : f.gun.id, a.pitch, Math.max(0, 1 - 11 * (f.clock - a.last)))
    }
    let index = 0
    for (let j = 0; j < f.shots.length; j++) {
      const shot = f.shots[j]
      let line = this.trails[j]
      if (!line) {
        const g = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()])
        line = new T.Line(g, new T.LineBasicMaterial({ color: '#ffda8a', transparent: true }))
        line.frustumCulled = false
        this.objects.add(line)
        this.trails.push(line)
      }
      const a = xyz(shot.from),
        b = xyz(shot.to),
        age = f.clock - shot.time
      const vel = b.clone().sub(a).normalize()
      const muzzle = a.clone().addScaledVector(vel, Math.min(1.37, a.distanceTo(b) * 0.7))
      const attr = line.geometry.attributes.position
      attr.setXYZ(0, muzzle.x, muzzle.y, muzzle.z)
      attr.setXYZ(1, b.x, b.y, b.z)
      attr.needsUpdate = true
      line.visible = age < 0.134
      ;(line.material as T.LineBasicMaterial).opacity = 1 - age * 7
      for (let k = 0; k < [0, 4, 9, 15][q.particles] && index < 254; k++) {
        const v = k * Math.PI * 0.764,
          life = 0.06 + (k % 5) * 0.041
        if (age > life) continue
        this.dots.set(
          [
            b.x + age * 4 * Math.cos(v),
            b.y + age * (k % 7) - 8 * age * age,
            b.z + age * 4 * Math.sin(v),
          ],
          index++ * 3,
        )
      }
      if (age < 0.09 && index < 255) this.dots.set(muzzle.toArray(), index++ * 3)
    }
    for (let j = f.shots.length; j < this.trails.length; j++) this.trails[j].visible = false
    this.sparks.attributes.position.needsUpdate = true
    this.sparks.setDrawRange(0, index)
    let n = 0
    for (const fog of f.mist) {
      const r = cloudSize(fog),
        count = [4, 9, 16][q.clouds]
      for (let j = 0; j < count; j++) {
        let s = this.dust[n]
        if (!s) {
          s = new T.Sprite(
            new T.SpriteMaterial({
              map: puff(),
              transparent: true,
              depthWrite: false,
              color: j % 2 ? '#cbd0d3' : '#f3f1e9',
            }),
          )
          this.objects.add(s)
          this.dust.push(s)
        }
        const a = j * 2.41 + fog.age * 0.19,
          d = r * Math.sqrt(j / count) * 0.8
        s.visible = true
        s.position.set(
          fog.x + d * Math.sin(a),
          fog.y + 1.2 + 0.43 * Math.sin(a * 3),
          fog.z + Math.cos(a) * d,
        )
        s.scale.setScalar((j ? 1.26 : 2.14) * r)
        s.material.rotation = a * 0.22
        s.material.opacity = j ? 0.79 : 0.94
        n++
      }
    }
    for (; n < this.dust.length; n++) this.dust[n].visible = false
  }
  draw(f: Frame) {
    const p = f.player
    const key = [p.x, p.y, p.z, p.yaw, p.pitch, p.pace, f.gun.id, f.opened, f.mode].join()
    const busy = this.moving || f.mode === 'live' || !!f.mist.length || !!f.shots.length
    // En exploración, una cámara quieta no vuelve a enviar la escena a la GPU.
    if (!this.reset && !busy && key === this.previous) return
    this.reset = false
    this.previous = busy ? '' : key
    const cut = p.y < 0.18 && p.z < 0.3 && p.z > -13.4 && Math.abs(p.x) < mouth + 0.38
    if (this.cut !== cut) {
      this.cut = cut
      this.park.deckGroup.visible = !cut
      // El corte conserva el perímetro sólido, los dos tramos de escalera y la salida al campo.
      this.park.facade.scale.y = cut ? 0.22 : 1
      this.renderer.shadowMap.needsUpdate = true
    }
    this.loot.visible = !f.opened
    this.animate(f)
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    // El filtro de visibilidad ya ha retirado a quienes ocultan los muros.
    this.renderer.clearDepth()
    this.renderer.render(this.objects, this.camera)
  }
}
