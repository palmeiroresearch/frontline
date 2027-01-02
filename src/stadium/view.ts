import * as T from 'three'
import { portArt } from './port'
import { officesArt } from './interiors'
import { Ordnance } from './ordnance'
import { ground } from './ground'
import { stadium, trees, perimeter } from './park'
import { Occlusion } from './occlusion'
import { Fire } from './fire'
import { Operator } from './operator'
import { props } from './props'
import { quality as q, resolution, coarse } from './options'
import { type Frame, type Command, cloudSize } from '../game/practice'
import { clamp, random } from '../core/math'
import { mouth, type Vec, eye } from '../game/sector'
import { paint } from './geometry'
import { Tracking, side, forward } from './camera'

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
export class View {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private objects = new T.Scene()
  private root = new T.Group()
  private port?: ReturnType<typeof portArt>
  private offices?: ReturnType<typeof officesArt>
  private park?: ReturnType<typeof stadium>
  private loot?: T.Group
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 240)
  private pos = new T.Vector3()
  private tracking = new Tracking()
  private slope = 1
  private people: Operator[]
  private fx = new Ordnance(this.objects)
  private dust: T.Sprite[] = []
  private fire = new Fire(this.objects)
  private occlusion: Occlusion
  private dirty = true
  private scale = resolution()
  private cut = false
  private markers: HTMLDivElement[]
  private previous = ''
  private moving = true
  private reset = true
  get busy() {
    return this.moving
  }
  zoom = coarse ? 13 : 12
  constructor(canvas: HTMLCanvasElement, count = 4) {
    const harbor = count > 4
    this.people = Array.from(
      { length: count },
      (_, i) =>
        new Operator(
          i > 0 && (!harbor || !!(i % 2)),
          !i && q.shadows >= 2 && !!q.contact,
          harbor && !!i && i % 2 === 0,
          harbor,
        ),
    )
    this.markers = Array.from({ length: count - 1 }, (_, index) => {
      const e = document.createElement('div')
      e.className = harbor && index % 2 ? 'hostile friendly' : 'hostile'
      e.hidden = true
      document.getElementById('hud')!.append(e)
      return e
    })

    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: !!q.aa,
      powerPreference: coarse ? 'low-power' : 'default',
    }))
    renderer.info.autoReset = false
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
    if (harbor) {
      sun.target.position.set(57, 0, 38)
      sun.position.set(2, 103, 74)
      this.scene.add(sun.target)
      Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, far: 220 })
      this.port = portArt(this.root)
    } else {
      this.offices = officesArt(this.root)
      ground(this.root, [128, 256, 512, 1024, 1536][q.textures])
      this.park = stadium(this.root)
      this.park.seating.visible = !!q.seats
      this.park.lights.visible = !!q.lights
      if (q.trees) trees(this.root, [0, 95, 175, 305][q.trees])
      perimeter(this.root)
      this.loot = props(this.root, this.park.deckGroup)
    }
    this.occlusion = new Occlusion(this.root, this.people[0])
    this.objects.add(this.people[0])
    this.scene.add(...this.people.slice(1))
    if (!q.contact)
      for (const scene of [this.root, this.objects])
        scene.traverse((o) => {
          if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial && o.material.opacity < 1)
            o.visible = false
        })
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
  focus(f: Frame, aim: boolean, cursor: { x: number; y: number }, dt: number) {
    if (this.dirty) this.resize()
    const t = this.tracking.step(f, aim, cursor, dt, this.zoom, innerWidth, innerHeight, q)
    const cam = this.camera,
      h = t.span,
      w = (h * innerWidth) / innerHeight
    if (cam.top !== h || cam.right !== w) {
      Object.assign(cam, { left: -w, right: w, top: h, bottom: -h })
      cam.updateProjectionMatrix()
    }
    this.pos.set(t.x, t.y, t.z)
    this.moving = this.tracking.moving || f.mode === 'live'
    const depth = 92 * Math.cos(t.tilt)
    this.slope = Math.sin(t.tilt)
    cam.position.set(side * depth, 92 * this.slope, forward * depth).add(this.pos)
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
      v = (dy * meters) / this.slope
    let dir = new T.Vector3(u * forward + v * side, 0, v * forward - u * side)
    let closest = Infinity
    for (const a of f.actors) {
      if (!a.hp || a.team === f.player.team) continue
      const pos = this.project(eye(a)),
        r = Math.hypot(x - pos.x, (y - pos.y - 0.26 / meters) * 0.68)
      if (r < Math.max(coarse ? 26 : 8, 0.73 / meters) && r < closest) {
        closest = r
        dir = xyz(eye(a)).sub(xyz(src))
      }
    }
    if (dir.lengthSq() > 0.001) {
      c.range = clamp(Math.hypot(dir.x, dir.z), 1, 80)
      c.yaw = Math.atan2(dir.x, dir.z)
      c.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z))
    }
    return closest < Infinity
  }
  private animate(f: Frame) {
    for (const marker of this.markers) marker.hidden = true
    for (const body of this.people) body.visible = false
    for (const a of [f.player, ...f.actors]) {
      const point = this.project(a)
      if (
        a.id &&
        (point.x < -90 || point.x > innerWidth + 90 || point.y < -30 || point.y > innerHeight + 130)
      )
        continue
      if (a.id && a.hp && f.mode === 'live') {
        const marker = this.markers[a.id - 1],
          center = this.project({ ...a, y: a.y + a.lift - a.duck * 0.58 + 2.56 })
        marker.hidden = false
        marker.style.left = center.x + 'px'
        marker.style.top = center.y + 'px'
        marker.style.setProperty('--damage', a.hp + '%')
      }
      const body = this.people[a.id]
      body.visible = true
      body.pose(
        a,
        f.clock,
        a.id ? a.gun : f.gun.id,
        a.id ? 0 : this.tracking.ads,
        a.id ? 0 : f.gun.reload,
      )
    }
    this.fire.update(f, this.people)
    this.fx.update(f)
    let n = 0
    for (const fog of f.mist) {
      const r = cloudSize(fog),
        count = Math.ceil([5, 12, 21][q.clouds] / Math.max(1, f.mist.length * 0.36))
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
          fog.y + 0.86 + Math.min(1.86, fog.age * 0.76) * ((j % 4) / 3) + 0.36 * Math.sin(a * 3),
          fog.z + Math.cos(a) * d,
        )
        s.scale.setScalar((j ? 1.26 : 2.14) * r)
        s.material.rotation = a * 0.22
        s.material.opacity = (j ? 0.78 : 0.95) * Math.min(1, (14 - fog.age) * 2)
        n++
      }
    }
    for (; n < this.dust.length; n++) this.dust[n].visible = false
  }
  metrics() {
    const { render, memory } = this.renderer.info
    const { width, height } = this.renderer.domElement
    return (
      width +
      '×' +
      height +
      ' · ' +
      render.calls +
      ' llamadas · ' +
      Math.round(render.triangles / 1000) +
      'k tri · ' +
      memory.textures +
      ' texturas'
    )
  }
  draw(f: Frame) {
    const p = f.player
    const key = [
      p.x,
      p.y,
      p.z,
      p.yaw,
      p.duck,
      p.lift,
      p.pitch,
      p.pace,
      f.gun.id,
      f.opened,
      f.mode,
      q.elevation,
      q.cover,
    ].join()
    const ended = f.mode === 'won' || f.mode === 'lost'
    const busy =
      [f.player, ...f.actors].some((a) => !a.hp && f.clock - a.down < 1.46) ||
      (!ended &&
        (this.moving ||
          f.mode === 'live' ||
          !!f.mist.length ||
          !!f.charges.length ||
          !!f.bursts.length ||
          !!f.shots.length ||
          this.occlusion.moving ||
          this.fire.active ||
          this.people[0].busy ||
          !!f.gun.reload))
    // En exploración, una cámara quieta no vuelve a enviar la escena a la GPU.
    if (!this.reset && !busy && key === this.previous) return
    this.reset = false
    this.previous = busy ? '' : key
    const cut = p.y < 0.18 && p.z < 0.3 && p.z > -13.4 && Math.abs(p.x) < mouth + 0.38
    if (this.park && this.cut !== cut) {
      this.cut = cut
      this.park.deckGroup.visible = !cut
      // El corte conserva el perímetro sólido, los dos tramos de escalera y la salida al campo.
      this.park.facade.scale.y = cut ? 0.22 : 1
      this.renderer.shadowMap.needsUpdate = true
    }
    if (this.offices?.(p) || this.port?.(f)) this.renderer.shadowMap.needsUpdate = true
    if (this.loot) this.loot.visible = !f.opened
    this.occlusion.update(
      q.cover,
      { ...p, y: p.y + p.lift - p.duck * 0.55 },
      f.clock,
      this.slope,
      !this.port && cut,
      !!this.port,
    )
    this.animate(f)
    this.renderer.info.reset()
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    this.occlusion.render(this.renderer, this.objects, this.camera)
  }
}
