import * as T from 'three'
import { Batch, shade } from './geometry'
const blk = '#202833',
  boot = '#312f2c',
  kit = '#434338',
  metal = '#41444a'
export class Operator extends T.Group {
  body = new T.Group()
  rig = new T.Group()
  legs = [new T.Group(), new T.Group()]
  feet = [new T.Group(), new T.Group()]
  weapons = [new T.Group(), new T.Group()]
  constructor(foe = false) {
    super()
    const suit = foe ? '#615652' : '#677450',
      pouch = foe ? '#704e45' : '#878252',
      scarf = foe ? '#aa3124' : '#ff620e'
    this.add(this.body, ...this.legs)
    this.body.add(this.rig)
    shade(this, 0, 0, 0, 1.78, 1.44, 1)
    const b = new Batch()
    b.stone(suit, 0, 1.25, 0, 0.816, 0.87, 0.53)
    b.box(kit, 0, 1.28, 0, 0.639, 0.535, 0.535)
    b.box(blk, 0, 1.01, -0.012, 0.657, 0.12, 0.55)
    b.box('#282b23', 0, 1.43, 0.277, 0.53, 0.15, 0.086)
    for (let i = -1; i <= 1; i++) b.box(pouch, 0.159 * i, 1.234, 0.33, 0.142, 0.226, 0.136)
    b.box('#4b4b32', 0, 1.327, -0.373, 0.59, 0.52, 0.31)
    b.box(pouch, 0, 1.326, -0.494, 0.536, 0.416, 0.16)
    for (let i = -1; i <= 1; i += 2) {
      b.box(kit, 0.184 * i, 1.327, -0.576, 0.049, 0.449, 0.032)
      b.box(pouch, 0.358 * i, 1.04, 0.02, 0.145, 0.18, 0.23)
    }
    b.box(blk, -0.206, 1.68, -0.4, 0.028, 0.632, 0.028)
    b.stone(blk, 0, 1.826, 0, 0.534, 0.605, 0.576)
    b.barrel(blk, 0, 1.897, 0, 0.589, 0.207, 0.6)
    b.stone('#343b42', 0, 2.005, -0.018, 0.64, 0.37, 0.626)
    b.box('#121c24', 0, 1.855, 0.244, 0.484, 0.17, 0.133)
    b.box(foe ? '#fc4936' : '#ff9d20', 0, 1.865, 0.3, 0.399, 0.109, 0.051)
    b.barrel(scarf, 0, 1.602, -0.015, 0.664, 0.161, 0.656)
    b.box(scarf, 0.051, 1.586, -0.304, 0.542, 0.145, 0.13, 0, 0, 0.19)
    b.box(scarf, 0.231, 1.427, -0.488, 0.152, 0.506, 0.074, 0.13, 0.86, 0.26)
    for (const [i, j] of [-1, 1].entries()) {
      b.box(metal, 0.258 * j, 1.776, 0.007, 0.11, 0.204, 0.169)
      b.stone(suit, j * 0.366, 1.411, 0.13, 0.297, 0.378, 0.432)
      b.box(scarf, j * 0.392, 1.407, 0.119, 0.245, 0.11, 0.23)
      b.stone(suit, j * 0.291, 1.348, 0.356, 0.284, 0.252, 0.508, -j * 0.591)
      b.stone(blk, j * 0.154, 1.344, 0.516, 0.193, 0.215, 0.207)
      const leg = new Batch(),
        foot = new Batch()
      this.legs[i].position.set(j * 0.179, 1, 0)
      this.legs[i].add(this.feet[i])
      this.feet[i].position.y = -0.445
      leg.stone(suit, 0, -0.224, 0, 0.371, 0.641, 0.4)
      leg.box(kit, 0, -0.314, 0, 0.28, 0.102, 0.286)
      if (i) leg.box(blk, 0.14, -0.204, -0.02, 0.108, 0.31, 0.168)
      leg.mesh(this.legs[i], false)
      foot.stone(suit, 0, -0.145, 0, 0.321, 0.596, 0.38)
      foot.stone(blk, 0, -0.012, 0.136, 0.285, 0.297, 0.174)
      foot.box(boot, 0, -0.401, 0.037, 0.25, 0.292, 0.424)
      foot.box(blk, 0, -0.514, 0.063, 0.259, 0.079, 0.483)
      foot.mesh(this.feet[i], false)
    }
    b.mesh(this.body, false)
    this.rig.position.set(-0.067, 1.444, 0.345)
    for (const [i, gun] of this.weapons.entries()) {
      const g = new Batch()
      this.rig.add(gun)
      g.box(blk, 0, 0, 0.261, 0.149, 0.17, i ? 0.705 : 0.44)
      g.box(metal, 0, 0.057, 0.312, 0.16, 0.068, 0.35)
      g.box(blk, 0, -0.1, 0.167, 0.11, 0.288, 0.111, 0, -0.18)
      if (i) {
        g.box(metal, 0, -0.138, 0.4, 0.128, 0.315, 0.128, 0, -0.17)
        g.barrel(blk, 0, 0, 0.806, 0.065, 0.54, 0.065, 0, Math.PI / 2)
        g.barrel(blk, 0, 0, 1.066, 0.112, 0.32, 0.112, 0, Math.PI / 2)
        g.box(blk, 0, 0.152, 0.23, 0.109, 0.125, 0.176)
        g.box('#ef8c15', 0, 0.152, 0.316, 0.074, 0.081, 0.017)
      }
      g.mesh(gun, false)
    }
    this.pose(0, 0, 1)
  }
  pose(phase: number, motion: number, id: number, aim = 0, kick = 0) {
    this.body.position.y = Math.abs(Math.sin(phase)) * 0.04 * motion
    this.rig.rotation.x = -aim - kick * 0.107
    this.rig.position.z = 0.345 - 0.075 * kick
    this.weapons[0].visible = !id
    this.weapons[1].visible = !!id
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1,
        t = Math.sin(phase) * sign * motion
      this.legs[i].rotation.set(t * 0.57 + sign * 0.18 - 0.18, 0, sign * 0.13)
      this.feet[i].rotation.x = 0.22 + Math.max(0, -Math.cos(phase) * sign) * 0.67 * motion
    }
  }
}
