import * as T from 'three'
import { Shadow } from './shadow'
import { Batch, shade } from './geometry'
import { Gait, ramp, recoil, reloadPhase } from './motion'
import { clamp } from '../core/math'
import { level } from '../game/sector'
import type { Person } from '../game/practice'

const ink = '#1b2329',
  boot = '#39372f',
  kit = '#444738',
  steel = '#495359',
  sand = '#a59a69'
const vec = () => new T.Vector3()
const axis = new T.Vector3(0, -1, 0),
  delta = vec(),
  pole = vec(),
  joint = vec()
function align(bone: T.Group, from: T.Vector3, to: T.Vector3, len: number) {
  bone.position.copy(from)
  delta.subVectors(to, from)
  bone.scale.y = delta.length() / len
  bone.quaternion.setFromUnitVectors(axis, delta.normalize())
}
// Dos segmentos con articulación guiada. Las manos siguen las empuñaduras y los pies el suelo.
function bend(upper: T.Group, lower: T.Group, from: T.Vector3, to: T.Vector3, len: number) {
  delta.subVectors(to, from)
  const h = Math.sqrt(Math.max(0.001, len * len - delta.lengthSq() * 0.25))
  delta.normalize()
  pole.addScaledVector(delta, -pole.dot(delta)).normalize()
  joint.lerpVectors(from, to, 0.5).addScaledVector(pole, h)
  align(upper, from, joint, len)
  align(lower, joint, to, len)
}
const start = vec(),
  end = vec(),
  grip = vec()
function mesh(b: Batch, parent: T.Object3D) {
  const group = new T.Group()
  parent.add(group)
  b.mesh(group, false)
  return group
}
export class Operator extends T.Group {
  private torso = new T.Group()
  private ground = new T.Group()
  private head = new T.Group()
  private scarf = new T.Group()
  private rig = new T.Group()
  private weapons: T.Group[] = []
  private magazines: T.Group[] = []
  private limbs: { upper: T.Group; fore: T.Group; thigh: T.Group; calf: T.Group; foot: T.Group }[] = []
  private gait = new Gait()
  private shadow?: Shadow
  gunPoint(d: number) {
    return this.rig.localToWorld(
      new T.Vector3(0, 0, d * (this.weapons[1].visible ? this.weapons[1].scale.z : 1)),
    )
  }
  get busy() {
    return this.gait.busy
  }
  constructor(
    foe = false,
    shadow = false,
    ally = false,
    private harbor = false,
  ) {
    super()
    const suit = ally ? '#3f6875' : foe ? '#685751' : '#738052',
      trim = foe ? '#433837' : '#4c563a',
      pouch = foe ? '#81594a' : '#888750',
      orange = ally ? '#43daef' : foe ? '#be3224' : '#ff650e'
    this.add(this.torso)
    this.torso.add(this.head, this.scarf, this.rig)
    this.add(this.ground)
    if (shadow) this.shadow = new Shadow(this.ground)
    shade(this.ground, 0, 0, 0, 1.81, 1.38, 0.97)
    const b = new Batch()
    // Chaleco y correaje
    b.stone(suit, 0, 0.31, 0, 0.764, 0.881, 0.514)
    b.box(kit, 0, 0.32, 0, 0.586, 0.55, 0.482)
    b.box(ink, 0, 0.057, 0, 0.63, 0.105, 0.52)
    b.box(steel, 0, 0.055, 0.27, 0.146, 0.084, 0.023)
    b.box(trim, 0, 0.41, 0.254, 0.53, 0.255, 0.077)
    for (let j = -1; j <= 1; j++) {
      b.box(pouch, 0.152 * j, 0.235, 0.304, 0.133, 0.212, 0.096)
      b.box(trim, 0.152 * j, 0.284, 0.355, 0.135, 0.059, 0.034)
    }
    b.box(trim, 0, 0.34, -0.354, 0.533, 0.524, 0.245)
    b.box(pouch, 0, 0.33, -0.459, 0.454, 0.405, 0.125)
    for (const j of [-1, 1]) {
      b.box(ink, 0.165 * j, 0.33, -0.521, 0.049, 0.422, 0.035)
      b.box(sand, 0.165 * j, 0.294, -0.546, 0.053, 0.057, 0.021)
      b.box(trim, 0.242 * j, 0.47, 0.22, 0.09, 0.34, 0.148, 0, 0, -0.1 * j)
      b.box(pouch, 0.326 * j, 0.09, 0, 0.106, 0.195, 0.211)
    }
    b.box(ink, -0.212, 0.653, -0.37, 0.022, 0.471, 0.022)
    b.barrel(orange, 0, 0.625, 0.008, 0.632, 0.151, 0.577)
    b.box(orange, 0.018, 0.595, -0.302, 0.485, 0.132, 0.114, 0, 0, 0.18)
    b.mesh(this.torso, false)
    this.scarf.position.set(0.087, 0.64, -0.32)
    b.box(orange, 0.044, -0.09, -0.102, 0.168, 0.336, 0.072, 0, 0.67, 0.13)
    b.box(orange, 0.09, -0.283, -0.27, 0.136, 0.242, 0.053, 0, 0.74, 0.33)
    b.box(foe ? '#901c16' : '#ce480e', -0.04, -0.136, -0.137, 0.139, 0.266, 0.069, 0, 0.81, -0.26)
    b.mesh(this.scarf, false)
    // Casco, visor de dos tonos, auriculares y montura frontal.
    this.head.position.set(0, 0.63, 0.046)
    b.stone(ink, 0, 0.192, 0.034, 0.483, 0.546, 0.485)
    b.barrel('#2b3338', 0, 0.282, 0, 0.523, 0.221, 0.566)
    b.stone('#40484b', 0, 0.369, -0.021, 0.613, 0.342, 0.65)
    b.barrel('#30393f', 0, 0.305, -0.012, 0.59, 0.068, 0.627)
    b.box('#485155', 0, 0.357, 0.25, 0.133, 0.113, 0.084)
    b.box(ink, 0, 0.368, 0.296, 0.083, 0.059, 0.042)
    b.box('#111820', 0, 0.213, 0.233, 0.449, 0.15, 0.126)
    b.box(foe ? '#ff4625' : '#ff8611', 0, 0.21, 0.296, 0.404, 0.095, 0.04)
    b.box(foe ? '#ff8a51' : '#ffcc52', -0.063, 0.235, 0.318, 0.229, 0.025, 0.015)
    b.box('#333b3e', 0, 0.106, 0.25, 0.166, 0.095, 0.064)
    for (const j of [-1, 1]) {
      b.box(ink, 0.246 * j, 0.184, -0.01, 0.115, 0.181, 0.154)
      b.box(steel, 0.294 * j, 0.201, -0.01, 0.052, 0.134, 0.094)
      b.box('#20262a', j * 0.179, 0.412, -0.031, 0.052, 0.124, 0.339, 0, 0, -j * 0.55)
    }
    b.mesh(this.head, false)
    for (const j of [-1, 1]) {
      b.stone(suit, 0, -0.158, 0, 0.285, 0.46, 0.297)
      b.barrel(orange, 0, -0.137, 0, 0.258, 0.066, 0.259)
      b.box(trim, j * 0.1, -0.224, 0, 0.062, 0.137, 0.166)
      const upper = mesh(b, this.torso)
      b.stone(trim, 0, -0.131, 0, 0.24, 0.379, 0.242)
      b.box(ink, 0, -0.327, 0, 0.157, 0.174, 0.181)
      b.barrel(boot, 0, -0.244, 0, 0.18, 0.048, 0.19)
      const fore = mesh(b, this.torso)
      b.stone(suit, 0, -0.203, 0, 0.339, 0.606, 0.398)
      b.box(trim, 0, -0.262, 0, 0.282, 0.092, 0.31)
      b.box(j < 0 ? ink : pouch, j * 0.151, -0.185, 0, 0.107, 0.27, 0.172)
      const thigh = mesh(b, this)
      b.stone(trim, 0, -0.166, 0, 0.277, 0.506, 0.31)
      b.stone(ink, 0, -0.007, 0.108, 0.237, 0.256, 0.177)
      b.box(boot, 0, -0.316, 0, 0.214, 0.19, 0.245)
      const calf = mesh(b, this)
      b.box(boot, 0, -0.063, 0.063, 0.227, 0.158, 0.364)
      b.box(ink, 0, -0.154, 0.059, 0.237, 0.056, 0.402)
      const foot = mesh(b, this)
      this.limbs.push({ upper, fore, thigh, calf, foot })
    }
    for (const rifle of [false, true]) {
      const g = new Batch()
      g.box(ink, 0, 0, 0.543, 0.131, 0.133, rifle ? 0.545 : 0.379)
      g.box(steel, 0, 0.054, 0.543, 0.14, 0.041, rifle ? 0.48 : 0.395)
      g.box(ink, 0, -0.099, 0.426, 0.109, 0.191, 0.122, 0, -0.17)
      if (rifle) {
        g.box(ink, 0, 0, 0.195, 0.135, 0.12, 0.291)
        g.box(boot, 0, -0.02, 0.074, 0.136, 0.215, 0.074)
        g.box('#323a40', 0, 0, 0.95, 0.128, 0.127, 0.4)
        for (let i = 0; i < 5; i++) g.box(ink, 0, 0.015, 0.803 + i * 0.069, 0.136, 0.125, 0.033)
        g.barrel(steel, 0, 0, 1.253, 0.066, 0.238, 0.066, 0, Math.PI / 2)
        g.barrel(ink, 0, 0, 1.428, 0.102, 0.238, 0.102, 0, Math.PI / 2)
        g.box(ink, 0, 0.12, 0.535, 0.115, 0.123, 0.18)
        g.box('#fc8711', 0, 0.132, 0.627, 0.082, 0.063, 0.012)
        g.box(steel, 0, 0.106, 1.083, 0.049, 0.095, 0.07)
      } else g.box(ink, 0, 0.091, 0.406, 0.115, 0.062, 0.054)
      const weapon = mesh(g, this.rig)
      this.weapons.push(weapon)
      g.box(ink, 0, -0.108, 0, 0.104, rifle ? 0.289 : 0.134, 0.124)
      g.box(steel, 0, rifle ? -0.243 : -0.164, 0, 0.114, 0.041, 0.134)
      this.magazines.push(mesh(g, weapon))
    }
  }
  pose(p: Person, time: number, id: number, ads: number, reload: number) {
    const fall = p.hp ? 0 : ramp(0.08, 0.68, time - p.down)
    const flinch = Math.max(0, 1 - (time - p.hit) * 5)
    this.position.set(p.x, p.y + (1 - fall) * p.lift + 0.35 * fall, p.z)
    this.ground.visible = fall < 0.03
    this.ground.position.y = -p.lift
    this.rotation.set(-fall * 1.49, p.yaw, flinch * 0.15 + (p.id % 2 ? 1 : -1) * fall * 0.22, 'YXZ')
    const gait = this.gait
    gait.update(p, time, id)
    const { stride, running, sz, sx, swap } = gait
    const step = Math.sin(p.phase),
      swing = Math.cos(p.phase)
    const age = time - p.last
    const kick = recoil(age, !!id)
    const r = reloadPhase(reload, id)
    const loading = ramp(0, 0.18, r) * (1 - ramp(0.75, 1, r))
    const reach = ramp(0.22, 0.47, r) * (1 - ramp(0.52, 0.74, r))
    const drop = ramp(0.19, 0.33, r) * (1 - ramp(0.6, 0.74, r))
    const aiming = ads * (1 - loading)
    const bounce = (Math.abs(swing) - 0.5) * stride
    const hips =
      0.96 -
      0.59 * p.duck -
      0.26 * fall -
      0.09 * Math.min(p.lift, 1) +
      bounce * (0.073 + 0.063 * running) -
      0.045 * aiming -
      0.066 * running
    const lean =
      0.077 +
      0.36 * p.duck -
      0.24 * flinch +
      0.27 * fall +
      0.13 * running +
      0.086 * aiming -
      0.087 * kick
    this.torso.position.set(0, hips, 0)
    this.torso.rotation.set(lean, 0.061 * step * stride, 0.068 * sx + 0.028 * swing * stride)
    this.head.rotation.set(
      -lean - p.pitch * 0.56 + 0.29 * loading,
      -0.063 * step * stride,
      -0.08 * aiming,
    )
    this.scarf.rotation.set(-0.58 * running + 0.17 * step * stride, -0.18 * sx, 0.18 * swing * stride)
    const lower = (running * 0.58 + swap * 0.99) * ramp(0.05, 0.17, age)
    this.rig.rotation.set(
      -p.pitch - lean + lower - 0.35 * loading - (id ? 0.113 : 0.224) * kick,
      -0.061 * step * stride + 0.27 * loading,
      -0.77 * loading + 0.14 * swap,
      'YXZ',
    )
    this.rig.position.set(
      -0.137 + 0.087 * aiming,
      0.502 + 0.089 * aiming - 0.12 * loading - 0.047 * swap - 0.056 * running,
      0.055 - (id ? 0.105 : 0.075) * kick - 0.097 * loading,
    )
    this.weapons[0].visible = !id
    this.weapons[1].visible = !!id
    const length = [1, 1, 0.8, 1.17, 1.05][id] ?? 1
    this.weapons[1].scale.z = length
    const mag = this.magazines[Number(!!id)]
    mag.position.set(
      0.081 * reach,
      (id ? -0.052 : -0.159) - 0.265 * drop,
      (id ? 0.664 : 0.418) - 0.314 * reach,
    )
    mag.rotation.x = -0.17 + 0.43 * reach
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw)
    for (const [i, limb] of this.limbs.entries()) {
      const sign = i ? 1 : -1
      start.set(sign * 0.303, 0.496, 0.043)
      end.set(0, -0.113, i ? (id ? length * 0.919 : 0.548) : 0.422)
      if (i)
        end.lerp(
          grip.set(mag.position.x + 0.046, mag.position.y - 0.113, mag.position.z),
          ramp(0.02, 0.2, r) * (1 - ramp(0.75, 0.94, r)),
        )
      end.applyQuaternion(this.rig.quaternion).add(this.rig.position)
      pole.set(0.66 * sign, -1, -0.28)
      bend(limb.upper, limb.fore, start, end, 0.374)
      const swingFoot = Math.max(0, sign * swing)
      const travel = step * sign * (0.415 + 0.139 * running)
      const x = sign * 0.2 + sx * travel * 0.73
      const z = sign * 0.131 * (1 - stride * 0.83) + sz * travel
      const floor =
        this.harbor || p.lift > 0.01
          ? p.y
          : level({ x: p.x + c * x + s * z, y: p.y, z: p.z + c * z - s * x })
      const foot = limb.foot
      foot.position.set(x, 0.182 + gait.lift * swingFoot + clamp(floor - p.y, -0.24, 0.29), z)
      foot.rotation.set(swingFoot * 0.34 * stride, sign * 0.126 + sx * 0.4, 0)
      start.set(sign * 0.155, hips, 0)
      pole.set(sign * 0.23 + sx * 0.72, 0, 1)
      bend(limb.thigh, limb.calf, start, foot.position, 0.44)
    }
    const sh = this.shadow
    if (sh?.begin(p, p.yaw)) {
      sh.stroke(this.torso, 0.61, 0.57)
      sh.stroke(this.head, 0.52, 0.31, 0, this.torso)
      sh.stroke(this.rig, 0.115, 0, id ? 1.54 : 0.76, this.torso)
      for (const l of this.limbs) {
        sh.stroke(l.thigh, 0.32, -0.44 * l.thigh.scale.y)
        sh.stroke(l.calf, 0.24, -0.44 * l.calf.scale.y)
        sh.stroke(l.foot, 0.22, -0.13, 0.16)
        sh.stroke(l.upper, 0.25, -0.374 * l.upper.scale.y, 0, this.torso)
        sh.stroke(l.fore, 0.19, -0.374 * l.fore.scale.y, 0, this.torso)
      }
    }
  }
}
