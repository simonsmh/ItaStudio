import * as T from 'three'
import type { RideMotion } from './suspension'

// A separate contact frame preserves every hub, caliper, camber and wheel
// spin. No vertex or per-material uploads are needed when the springs move.
export class Chassis {
  private group?: T.Group
  private wheels?: T.Object3D
  private base = new T.Matrix4()
  private inverseBase = new T.Matrix4()
  private turn = new T.Matrix4()
  private attitude = new T.Euler()
  private pivot = new T.Vector3()
  private shift = new T.Vector3()

  private bind(group: T.Group) {
    this.group = group
    this.wheels = group.children.find((child) => child.name === 'wheel-rig')
    if (!this.wheels) return
    if (group.matrixAutoUpdate) group.updateMatrix()
    this.base.copy(group.matrix)
    this.inverseBase.copy(this.base).invert()
    this.pivot.set(0, 0, 0)
    let count = 0
    for (const hub of this.wheels.children) {
      if (!hub.name.startsWith('wheel-')) continue
      this.pivot.add(hub.position)
      count++
    }
    if (count) this.pivot.multiplyScalar(1 / count)
    this.pivot.applyMatrix4(this.base)
    group.matrixAutoUpdate = this.wheels.matrixAutoUpdate = false
  }

  update(group: T.Group, panelInverse: T.Matrix4, motion: RideMotion) {
    if (this.group !== group) this.bind(group)
    // Imported GLBs with unverified wheels remain a rigid, grounded object.
    if (!this.wheels || this.wheels.parent !== group) {
      if (this.wheels) {
        group.matrix.copy(this.base)
        group.matrixWorldNeedsUpdate = true
        this.wheels = undefined
      }
      panelInverse.identity()
      return
    }
    const { pitch, bank, heave } = motion
    // -X is the nose and +Z is the left flank. Rotate about the centre of
    // the measured axles, not the model origin at the contact plane.
    this.attitude.set(-bank, 0, -pitch, 'ZXY')
    this.turn.makeRotationFromEuler(this.attitude)
    this.shift.copy(this.pivot).applyMatrix4(this.turn).negate().add(this.pivot)
    this.shift.y += heave
    this.turn.setPosition(this.shift)
    group.matrix.multiplyMatrices(this.turn, this.base)
    group.matrixWorldNeedsUpdate = true
    panelInverse.copy(this.turn).invert()
    this.wheels.matrix.multiplyMatrices(this.inverseBase, panelInverse).multiply(this.base)
    this.wheels.matrixWorldNeedsUpdate = true
  }
}
