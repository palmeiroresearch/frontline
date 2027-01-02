import * as T from 'three'
import { paint } from './geometry'
import type { Frame, Shot } from '../game/practice'
import type { Operator } from './operator'
import { quality } from './options'
import { clamp } from '../core/math'

const a = new T.Vector3(),
  b = new T.Vector3(),
  ray = new T.Vector3(),
  spin = new T.Object3D()
const dust = {
  cemento: new T.Color('#d1cabe'),
  hierba: new T.Color('#9fa754'),
  madera: new T.Color('#dc9f58'),
  metal: new T.Color('#ffe26f'),
  arena: new T.Color('#f8d190'),
}
const amber = new T.Color('#ffb23a'),
  hot = new T.Color('#fff7bf'),
  red = new T.Color('#ff5927'),
  brass = new T.Color('#deaa51')
function flare() {
  return paint(128, 128, (g) => {
    const glow = g.createRadialGradient(64, 64, 1, 64, 64, 64)
    glow.addColorStop(0, '#fffdf0')
    glow.addColorStop(0.22, '#ffdd65eb')
    glow.addColorStop(0.48, '#ff7c125e')
    glow.addColorStop(1, '#ff430000')
    g.fillStyle = glow
    g.fillRect(0, 0, 128, 128)
    g.translate(64, 64)
    for (let i = 0; i < 7; i++) {
      g.rotate((Math.PI * 2) / 7)
      g.beginPath()
      g.moveTo(-8, 0)
      g.lineTo(0, i % 2 ? 57 : 32)
      g.lineTo(6, 0)
      g.fillStyle = i % 2 ? '#ffce61dc' : '#fff7b3e6'
      g.fill()
    }
    g.beginPath()
    g.arc(0, 0, 13, 0, 2 * Math.PI)
    g.fillStyle = '#fff'
    g.fill()
  })
}

type Round = { shot: Shot; tip: T.Vector3; port: T.Vector3; at: number }
// Todas las trazadoras, partículas de impacto y vainas usan la misma llamada de dibujo.
export class Fire {
  private parts = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ depthWrite: false }),
    192,
  )
  private flashes: T.Sprite[] = []
  private events: Round[] = []
  private marks = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.5),
    new T.MeshBasicMaterial({ color: '#362d28' }),
    72,
  )
  private index = 0
  private last = -1
  private total = 0
  get active() {
    return this.events.length > 0
  }
  constructor(parent: T.Scene) {
    const tex = flare()
    this.parts.frustumCulled = false
    this.parts.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.marks.frustumCulled = false
    this.marks.count = 0
    parent.add(this.parts, this.marks)
    for (let i = 0; i < 24; i++) {
      const flash = new T.Sprite(
        new T.SpriteMaterial({
          map: tex,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      this.flashes.push(flash)
      parent.add(flash)
    }
  }
  private piece(tint: T.Color) {
    if (this.total >= this.parts.instanceMatrix.count) return
    spin.updateMatrix()
    this.parts.setMatrixAt(this.total, spin.matrix)
    this.parts.setColorAt(this.total++, tint)
  }
  private streak(start: T.Vector3, end: T.Vector3, r: number, tint: T.Color) {
    const len = start.distanceTo(end)
    if (len < 0.002) return
    spin.position.lerpVectors(start, end, 0.5)
    spin.lookAt(end)
    spin.scale.set(r, r, len)
    this.piece(tint)
  }
  update(f: Frame, people: Operator[]) {
    if (this.last > f.clock) {
      this.events = []
      this.marks.count = this.index = 0
    }
    this.total = 0
    for (const flash of this.flashes) flash.visible = false
    for (const shot of f.shots) {
      const body = people[shot.id]
      if (this.last >= shot.time || shot.time > f.clock || !body.visible) continue
      if (shot.impact && !shot.hit && quality.particles) {
        const end = shot.to
        spin.position.set(end.x, end.y, end.z)
        spin.scale.setScalar(shot.surface === 'metal' ? 0.087 : 0.133)
        spin.updateMatrix()
        this.marks.setMatrixAt(this.index++ % 72, spin.matrix)
        this.marks.count = Math.min(72, this.index)
        this.marks.instanceMatrix.needsUpdate = true
      }
      const tip = body.gunPoint(shot.gun ? 1.53 : 0.74)
      const port = body.gunPoint(0.52)
      const at = Math.max(shot.time, f.clock - 0.016)
      this.events.push({ shot, tip, port, at })
    }
    this.last = f.clock
    const strength = quality.particles
    let retained = 0
    for (const e of this.events) {
      const { shot, tip, port } = e
      const age = f.clock - e.at
      if (age > (strength > 1 ? 0.54 : 0.236) || !people[shot.id].visible) continue
      this.events[retained++] = e
      const end = shot.to
      ray.set(end.x - shot.from.x, end.y - shot.from.y, end.z - shot.from.z)
      const length = ray.length()
      ray.normalize()
      if (age < 0.078 && length > (shot.gun ? 1.53 : 0.74)) {
        const flash = this.flashes[shot.id]
        flash.visible = true
        flash.position.copy(tip).addScaledVector(ray, 0.105)
        flash.material.rotation = shot.time * 55
        flash.material.opacity = 1 - age / 0.079
        flash.scale.setScalar((shot.gun ? 1.14 : 0.84) * (1 - age * 7))
        a.copy(tip).addScaledVector(ray, 0.46 * (1 - age * 9))
        this.streak(tip, a, 0.067, hot)
      }
      if (age < 0.114 && length > 1.6) {
        b.set(end.x, end.y, end.z)
        a.copy(tip).lerp(b, clamp(age * 9 - 0.08, 0, 1))
        this.streak(a, b, (shot.id ? 0.026 : 0.034) * (1 - age * 8), shot.id ? amber : hot)
      }
      if (age < 0.235 && shot.impact) {
        for (let n = 0; n < [0, 4, 8, 13][strength]; n++) {
          const life = 0.074 + (n % 5) * 0.039
          if (age >= life) continue
          const theta = n * 2.4 + shot.time * 177,
            velocity = 1.8 + (n % 4) * 1.45
          a.set(velocity * Math.cos(theta), (n % 6) - 0.6, velocity * Math.sin(theta)).addScaledVector(
            ray,
            -1.7,
          )
          b.set(end.x, end.y - 8 * age * age, end.z).addScaledVector(a, age + 0.007)
          a.multiplyScalar(-0.026).add(b)
          this.streak(
            a,
            b,
            0.041 * (1 - age / life),
            shot.hit
              ? n % 2
                ? red
                : hot
              : shot.surface === 'metal' && n % 3
                ? n % 2
                  ? amber
                  : hot
                : dust[shot.surface],
          )
        }
      }
      if (strength > 1 && age < 0.54) {
        const u = age * (shot.gun ? 2.96 : 2.3)
        spin.position.set(port.x - u * ray.z, port.y + 2.32 * age - 9.55 * age * age, port.z + u * ray.x)
        spin.rotation.set(age * 23, shot.time * 25, age * 14)
        spin.scale.set(0.043, 0.11, 0.043)
        this.piece(brass)
      }
    }
    this.events.length = retained
    this.parts.visible = !!this.total
    this.parts.count = this.total
    if (this.total) {
      this.parts.instanceMatrix.needsUpdate = true
      this.parts.instanceColor!.needsUpdate = true
    }
  }
}
