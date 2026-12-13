import * as T from 'three'
import { clamp, type Car } from '../../studio/types'
import { type Angle, type RoadOptions } from '../../studio/drive'
import { type Dynamics, centre } from './simulation'

export class Lens {
  eye = new T.PerspectiveCamera(32, 1, 0.047, 880)
  private aim = new T.Vector3()
  private position = new T.Vector3()
  private view?: Angle
  private yaw = 2.22
  private pitch = 0.093
  private dilation = 1
  private trackTime = 0
  private orbitTime = 0
  private orbiting = false
  private cross = 0
  private fov = 32
  private distance = 7.7
  private fixed = true
  private hand = false
  private lastAngle = 0
  reset() {
    this.view = undefined
    this.hand = false
    this.dilation = 1
  }
  drag(dx: number, dy: number) {
    this.hand = true
    this.yaw -= dx * 0.0066
    this.pitch = clamp(this.pitch + dy * 0.005, -0.051, 1.36)
  }
  zoom(factor: number) {
    this.hand = true
    this.dilation = clamp(this.dilation * factor, 0.48, 2.4)
  }
  get free() {
    return this.hand
  }
  update(d: Dynamics, env: RoadOptions, car: Car, dt: number, aspect: number) {
    const eye = this.eye
    const angle = env.camera
    const size = car.length / 4.694
    const studio = env.route === 'studio'
    const snap = !this.view || this.view === 'hood' || angle === 'hood'
    const changed = angle !== this.view
    if (changed) {
      this.view = angle
      this.hand = false
      this.dilation = 1
      this.trackTime = 0
      this.orbitTime = 0
      this.lastAngle = this.yaw
      this.fixed = false
    }
    this.trackTime += dt
    this.orbiting = angle === 'orbit' && !this.hand && (!env.paused || studio)
    if (this.orbiting) this.orbitTime += dt
    const easing = snap ? 1 : 1 - Math.exp(-dt * 7.6)
    const drive = studio ? 0 : Math.min(Math.abs(d.speed) / 38, 1)
    const y = car.height * 0.53
    const closing = angle === 'chase' && !this.hand
    const driver = angle === 'hood' && !this.hand
    if (!this.hand) {
      const [azimuth, elevation] = {
        quarter: [2.235, 0.092],
        chase: [0, 0.17],
        side: [Math.PI * 0.5, 0.07],
        hood: [0, 0.09],
        high: [0.69, 0.64],
        orbit: [this.lastAngle + this.orbitTime * 0.235, 0.149 + Math.sin(this.orbitTime * 0.39) * 0.087],
      }[angle]
      const diff = azimuth - this.yaw
      this.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * easing
      this.pitch += (elevation - this.pitch) * easing
    }
    if (driver) {
      eye.position.set(-car.length * 0.224, car.height * 0.849, 0)
      eye.lookAt(-15, car.height * 0.34, 0)
      eye.fov = (aspect < 1 ? 80 : 62) + drive * 6
      this.yaw = 0
      this.pitch = 0.14
      this.fixed = true
    } else {
      if (snap || this.trackTime > 1.4 || this.hand) this.fixed = true
      const follow = closing ? -2.15 * size : 0
      this.cross += (follow - this.cross) * easing
      const tumble = (studio ? 0 : d.lateralG) * 0.095
      const offset = this.yaw + tumble
      const zoom = angle === 'high' ? 12.2 : closing ? 7.56 : 7.37
      const targetDistance = zoom * size
      this.distance += (targetDistance - this.distance) * easing
      const speedDelta = drive * (closing ? 4 : 1.3)
      const lens = angle === 'high' ? 42 : closing ? 43 : 30.7
      this.fov += (lens + speedDelta - this.fov) * easing
      const height = closing ? y + 0.37 : y + 0.043
      const bob = studio ? 0 : (Math.sin(d.roll * 1.17) * 0.004 + Math.sin(d.roll * 3.607) * 0.0018) * drive
      this.aim.set(this.cross, height + d.acceleration * 0.003, 0)
      this.position.set(
        Math.cos(offset) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        Math.sin(offset) * Math.cos(this.pitch),
      )
      let dist = this.distance * this.dilation
      if (studio) dist = Math.min(dist, 9.7)
      if (!studio && this.pitch < 0.69) {
        const z = this.position.z * Math.cos(d.heading) - this.position.x * Math.sin(d.heading)
        const rx = this.position.x * Math.cos(d.heading) + this.position.z * Math.sin(d.heading)
        const curb = d.offset - centre(d.route, d.s - rx * dist)
        const limit = (6.55 - Math.sign(z) * curb) / Math.max(Math.abs(z), 0.001)
        // Move a low camera in front of roadside geometry where possible.
        dist = Math.min(dist, Math.max(size * 3.62, limit))
      }
      eye.position.copy(this.position).multiplyScalar(dist)
      eye.position.y = Math.max(0.215, eye.position.y + height + bob)
      eye.lookAt(this.aim)
      const portrait = Math.max(1, (closing ? 1.06 : 1.48) / aspect)
      const ratio = (portrait * this.distance * this.dilation) / Math.max(dist, 0.1)
      eye.fov = clamp(
        2 * T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(this.fov) * 0.5) * ratio)),
        18,
        91,
      )
    }
    eye.rotateZ(studio ? 0 : d.lateralG * (driver ? 0.046 : 0.018))
    eye.aspect = aspect
    eye.updateProjectionMatrix()
    eye.updateMatrixWorld()
  }
  get transitioning() {
    return !this.fixed || this.orbiting
  }
}
