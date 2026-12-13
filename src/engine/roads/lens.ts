import * as T from 'three'
import { clamp, type Car } from '../../studio/types'
import { type Angle, type RoadOptions } from '../../studio/drive'
import { type Dynamics, centre } from './simulation'
import {
  ceilingLimits,
  confine,
  dolly,
  opticalField,
  frameExterior,
  retreat,
  smoothShoulder,
  Trackside,
} from './roadShots'

export { ceilingLimits }

const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const horizontalFov = (fov: number, scale: number) =>
  2 * T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(fov) * 0.5) * scale))

export class Lens {
  eye = new T.PerspectiveCamera(32, 1, 0.047, 880)
  private aim = new T.Vector3()
  private tripod = new Trackside()
  private view?: Angle
  private route = ''
  private car = ''
  private yaw = 2.22
  private pitch = 0.093
  private dilation = 1
  private trackTime = 0
  private orbitTime = 0
  private orbiting = false
  private cross = 0
  private pan = 0
  private side = 1
  private height = 0
  private fov = 32
  private distance = 7.7
  private fixed = true
  private hand = false
  private lastAngle = 0
  private gripRoll = 0
  private gripAspect = 1
  private gripField = 0
  private lastField = 0
  private previousYaw = 0
  private previousRadius = 0
  reset() {
    this.view = undefined
    this.hand = false
    this.orbiting = false
    this.dilation = 1
    this.tripod.reset()
  }
  private takeOver() {
    if (this.hand || !this.view) return
    // A drag takes over the actual lens including a clipped boom or fixed
    // trackside position. Do not jump back to a generic orbit on the first pixel.
    if (this.view !== 'hood') {
      const { x, y, z } = this.eye.position
      const distance = Math.hypot(x, y - this.height, z)
      const aim = this.eye.getWorldDirection(this.aim).multiplyScalar(distance).add(this.eye.position)
      this.height = aim.y
      this.pan = aim.z
      this.cross = aim.x
      this.gripRoll = new T.Euler().setFromQuaternion(this.eye.quaternion, 'YXZ').z
      this.yaw = Math.atan2(z, x)
      this.pitch = Math.atan2(y - this.height, Math.hypot(x, z))
      this.distance = Math.hypot(x, y - this.height, z)
      this.fov = this.eye.fov
    } else this.gripRoll = 0
    this.gripAspect = this.eye.aspect
    this.gripField = this.lastField
    this.dilation = 1
    this.hand = true
    this.orbiting = false
  }
  drag(dx: number, dy: number) {
    if (!dx && !dy) return
    this.takeOver()
    this.yaw -= dx * 0.0066
    this.pitch = clamp(this.pitch + dy * 0.005, -0.52, 1.36)
  }
  zoom(factor: number) {
    if (factor === 1 || !Number.isFinite(factor) || factor <= 0) return
    this.takeOver()
    this.dilation = clamp(this.dilation * factor, 0.48, 2.4)
  }
  get free() {
    return this.hand
  }
  update(d: Dynamics, env: RoadOptions, car: Car, dt: number, aspect: number) {
    const eye = this.eye
    const angle = env.camera
    const studio = env.route === 'studio'
    const fresh = !this.view || env.route !== this.route || car.id !== this.car
    const changed = fresh || angle !== this.view
    const snap =
      fresh ||
      this.view === 'hood' ||
      angle === 'hood' ||
      this.view === 'trackside' ||
      angle === 'trackside' ||
      (changed && dt <= 0)
    const size = car.length / 4.694
    const elapsed = Number.isFinite(dt) ? clamp(dt, 0, 0.4) : 0
    const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
    const field = opticalField(env.lens?.focalLength, ratio)
    const refocus = field !== this.lastField || ratio !== eye.aspect
    this.lastField = field
    if (changed) {
      this.route = env.route
      this.car = car.id
      this.view = angle
      this.hand = false
      this.dilation = 1
      this.trackTime = this.orbitTime = 0
      this.fixed = snap
      this.side = !studio && d.lateral > 1.25 ? -1 : 1
      // Orbit can continue from another preset. Explicit reset, route
      // changes and new models always get a deterministic starting frame.
      if (fresh) this.yaw = 2.22 * this.side
      this.lastAngle = this.yaw
      this.tripod.reset()
    }
    this.trackTime += elapsed
    this.orbiting = angle === 'orbit' && !this.hand && (!env.paused || studio)
    if (this.orbiting) this.orbitTime += elapsed
    const drive = studio ? 0 : Math.min(Math.abs(d.speed) / 38, 1)
    const y = car.height * 0.53
    const chase = angle === 'chase' && !this.hand
    const wheel = angle === 'wheel' && !this.hand
    const driver = angle === 'hood' && !this.hand
    const track = angle === 'trackside' && !this.hand && !studio
    const active = studio ? 0 : 1
    const bank = active * d.ride.bank
    const nod = active * d.ride.pitch
    const heave = active * d.ride.heave
    let fov: number
    if (driver) {
      eye.position.set(-car.length * 0.224, car.height * 0.849 + heave + car.length * 0.224 * nod, 0)
      this.aim.set(-15, car.height * 0.34 + nod * 10, d.lateralG * 0.31)
      eye.lookAt(this.aim)
      eye.rotateZ(bank * 0.85 + d.lateralG * 0.015)
      this.yaw = 0
      this.pitch = 0.14
      this.height = y + 0.37
      this.distance = 7.56 * size
      this.fov = 43
      this.cross = this.pan = 0
      fov = field || (ratio < 1 ? 80 : 62) + drive * 6
      this.fixed = true
    } else if (track) {
      const base = this.tripod.update(d, car, eye.position, this.aim)
      this.height = this.aim.y
      this.cross = this.aim.x
      this.pan = 0
      eye.lookAt(this.aim)
      fov = frameExterior(eye, car, ratio, field || horizontalFov(base, Math.max(1, 1.47 / ratio)), false)
      this.fixed = true
    } else {
      if (this.trackTime > 1.4 || this.hand) this.fixed = true
      const still = this.fixed && env.paused && !this.orbiting
      const ease = snap ? 1 : still ? 0 : 1 - Math.exp(-elapsed * 7.6)
      const response = snap ? 1 : still ? 0 : 1 - Math.exp(-elapsed * (chase ? 5.4 : 7.6))
      if (!this.hand) {
        // Switch shoulders through the front or tail instead of cutting
        // across the cabin when the driver crosses the opposite lane.
        if (!studio && this.side * d.lateral > 2.3) this.side *= -1
        const side = this.side
        let yaw = side * 2.235,
          pitch = 0.092
        let zoom = 7.37 * size,
          base = 30.7 + drive * 1.3
        let look = 0,
          pan = 0,
          height = y + 0.043
        if (chase) {
          // Anticipate the next bend in the moving road frame. The boom
          // retains a little inertia through a rapid change of direction.
          const lead = 4 + drive * 11
          const dz = centre(d.route, d.s + lead) - centre(d.route, d.s)
          pan = clamp((dz * Math.cos(d.heading) - lead * Math.sin(d.heading)) * 0.27, -0.68, 0.68)
          yaw = 0.53 * d.yaw + 0.105 * d.lateralG
          pitch = 0.17 + nod * 0.29
          look = -2.15 * size
          height = y + 0.37
          zoom = (7.56 + 0.31 * drive + 0.017 * d.acceleration) * size
          base = 43 + drive * 4
        } else if (angle === 'orbit') {
          yaw = this.lastAngle + this.orbitTime * 0.235
          pitch = 0.149 + Math.sin(this.orbitTime * 0.39) * 0.087
        } else if (angle === 'high') {
          yaw = side * 0.69
          pitch = 0.64
          zoom = 12.2 * size
          base = 42
        } else if (wheel) {
          // The front wheel carries the turn; keep the camera close to hub
          // height and let the wheel, fender and door recede in perspective.
          const pass = studio ? 0 : Math.sin(d.roll * 0.046)
          yaw = side * (2.34 + 0.074 * pass)
          zoom = (4.74 + 0.25 * drive - 0.19 * pass) * size
          height = 0.435 * car.height
          pitch = Math.atan2(clamp(0.235 * car.height, 0.29, 0.46) - height, zoom)
          look = -0.073 * car.length
          base = 31.6 + 1.55 * drive
        } else if (angle === 'side') {
          yaw = side * Math.PI * 0.5
          pitch = 0.07
        }
        if (!chase && angle !== 'orbit') yaw += active * d.lateralG * (wheel ? 0.047 : 0.087)
        this.yaw += wrapAngle(yaw - this.yaw) * ease
        this.pitch += (pitch - this.pitch) * ease
        this.height += (height - this.height) * ease
        this.distance += (zoom - this.distance) * ease
        this.fov += (base - this.fov) * ease
        this.cross += (look - this.cross) * ease
        this.pan += (pan - this.pan) * response
      }
      const portrait = this.hand
        ? Math.max(1, 1.48 / ratio) / Math.max(1, 1.48 / this.gripAspect)
        : Math.max(1, (chase ? 1.06 : 1.48) / ratio)
      const base = horizontalFov(this.fov, portrait)
      const adjust = field > 0 && (!this.hand || field !== this.gripField)
      const distance = adjust
        ? dolly(car, this.yaw, this.pitch, this.height, ratio, this.distance, base, field)
        : this.distance
      const minimum = this.hand || field ? Math.hypot(car.length, car.width) * 0.54 : 0
      const boom = clamp(
        distance * this.dilation,
        minimum,
        studio ? 9.7 : field ? 7.2 * car.length : Infinity,
      )
      const radius = boom * Math.cos(this.pitch)
      const bob = this.hand ? 0 : heave * (wheel ? 0.42 : 0.75)
      if (!still || snap || this.hand || refocus) {
        const p = eye.position
        const elevation = this.height + Math.sin(this.pitch) * (wheel ? this.distance : boom) + bob
        let reach = radius
        if (this.hand && this.dilation >= 0.995) {
          // Preserve enough lateral distance if a low ceiling shortens the
          // vertical arm during an upward drag. Pinch zoom remains explicit.
          const clearance = Math.max(
            0,
            Math.min(elevation, (ceilingLimits[d.route] ?? Infinity) - 0.2) - car.height,
          )
          const near = car.length * clamp(1.32 - ratio, 0.69, 0.87)
          reach = Math.max(radius, Math.sqrt(Math.max(0, near * near - clearance * clearance)))
        }
        p.set(Math.cos(this.yaw) * reach, elevation, Math.sin(this.yaw) * reach)
        confine(p, d, car, ratio)
        if (!snap && !studio && !this.hand && !refocus) {
          smoothShoulder(p, d, car, ratio, this.previousYaw, elapsed)
          // Pay out the boom progressively after leaving the narrow side.
          const h = Math.hypot(p.x, p.z)
          const change = h - this.previousRadius
          if (field && angle === 'orbit' && change < -elapsed * 8 && h < radius - 0.1) {
            retreat(p, d, this.previousRadius - elapsed * 8)
          } else if (change > 0) {
            const release =
              (this.previousRadius + Math.min(elapsed * 5, change * (1 - Math.exp(-elapsed * 8)))) / h
            p.x *= release
            p.z *= release
          }
        }
        this.previousYaw = Math.atan2(p.z, p.x)
        this.previousRadius = Math.hypot(p.x, p.z)
      }
      this.aim.set(this.cross, this.height + (this.hand ? 0 : nod * 0.46 + heave * 0.49), this.pan)
      eye.lookAt(this.aim)
      eye.rotateZ(this.hand ? this.gripRoll : bank * (chase ? 0.58 : 0.31))
      if (this.hand) {
        this.yaw = this.previousYaw
        const near = radius / Math.max(0.01, Math.hypot(eye.position.x, eye.position.z))
        const manualField = field || clamp(horizontalFov(base, near), 1, 137)
        fov = this.dilation < 0.995 ? manualField : frameExterior(eye, car, ratio, manualField, false)
      } else {
        fov = frameExterior(eye, car, ratio, field || base, wheel)
      }
    }
    eye.filmGauge = 36
    eye.fov = fov
    eye.aspect = ratio
    eye.updateProjectionMatrix()
    eye.updateMatrixWorld()
  }
  get transitioning() {
    return !this.fixed || this.orbiting
  }
}
