import * as T from 'three'
import { clamp, type Car } from '../../studio/types'
import { type Dynamics, centre, enclosed } from './simulation'

export const ceilingLimits: Record<string, number> = { garage: 3.62, showroom: 6, pits: 4.6 }

// Convert a point in the stationary vehicle frame back to its road cross-
// section. Tile offsets are extruded along world Z, not the Frenet normal.
export function laneAt(d: Dynamics, x: number, z: number) {
  const c = Math.cos(d.heading),
    s = Math.sin(d.heading)
  return z * c - x * s + d.offset - centre(d.route, d.s - x * c - z * s)
}
const limit = 6.18

// Clip the boom against the actual bend. Near a kerb, rotate the end of the
// boom along the lane rather than retracting it through the glass or wheels.
export function confine(position: T.Vector3, d: Dynamics, car: Car, aspect: number, soft = false) {
  const ceiling = ceilingLimits[d.route]
  position.y = clamp(position.y, 0.19, ceiling ? ceiling - 0.2 : Infinity)
  if (d.route === 'studio') return
  const x = position.x,
    z = position.z
  if (Math.abs(laneAt(d, x, z)) <= limit) return
  const desired = Math.hypot(x, z)
  const floor = Math.min(desired, car.length * (soft ? 0.68 : clamp(1.52 - aspect, 0.77, 1.25)))
  let lo = floor / desired,
    hi = 1
  if (Math.abs(laneAt(d, x * lo, z * lo)) <= limit) {
    for (let i = 0; i < 13; i++) {
      const f = (lo + hi) * 0.5
      if (Math.abs(laneAt(d, x * f, z * f)) <= limit) lo = f
      else hi = f
    }
    position.x = x * lo
    position.z = z * lo
    return
  }
  const yaw = Math.atan2(z, x)
  const axis = d.yaw + (Math.cos(yaw) < 0 ? Math.PI : 0)
  const diff = Math.atan2(Math.sin(yaw - axis), Math.cos(yaw - axis))
  lo = 0
  for (let i = 0; i < 13; i++) {
    const f = (lo + hi) * 0.5
    const a = axis + diff * f
    if (Math.abs(laneAt(d, Math.cos(a) * floor, Math.sin(a) * floor)) <= limit) lo = f
    else hi = f
  }
  position.x = Math.cos(axis + diff * lo) * floor
  position.z = Math.sin(axis + diff * lo) * floor
}

// With the car next to a wall a full orbit cannot pass through the narrow
// gap. Route the boom along the open arc rather than jumping across a pole.
export function smoothShoulder(
  position: T.Vector3,
  d: Dynamics,
  car: Car,
  aspect: number,
  from: number,
  dt: number,
) {
  const yaw = Math.atan2(position.z, position.x)
  let diff = Math.atan2(Math.sin(yaw - from), Math.cos(yaw - from))
  const step = dt * 3.2
  if (Math.abs(diff) <= step + 1e-8) return
  const radius = Math.hypot(position.x, position.z)
  const minimum = Math.min(radius, car.length * clamp(1.52 - aspect, 0.77, 1.25))
  const mid = from + diff * 0.5
  if (Math.abs(laneAt(d, Math.cos(mid) * minimum, Math.sin(mid) * minimum)) > limit)
    diff -= Math.sign(diff) * 2 * Math.PI
  const current = from + Math.sign(diff) * step
  position.x = Math.cos(current) * radius
  position.z = Math.sin(current) * radius
  confine(position, d, car, aspect, true)
}

// A roadside pan holds one exact physical point until the car goes by.
// A cut advances the tripod and alternates between a low and shoulder-high
// composition. A change of gear or lane must not drive through the tripod.
export class Trackside {
  private direction = 0
  private span = 0
  private station = 0
  private roadside = 0
  private height = 0
  private low = true
  reset() {
    this.direction = 0
    this.low = true
  }
  private choose(d: Dynamics, car: Car, safe = false) {
    if (this.direction) this.low = !this.low
    this.direction = d.speed < -0.12 ? -1 : 1
    const speed = Math.abs(d.speed)
    this.span = clamp(speed * 1.19 + car.length * 0.74, 2.45 * car.length, 5.45 * car.length)
    const shoulder = enclosed(d.route) ? 5.55 : 5.84
    const near = d.lateral > 0 ? 1 : -1
    const side = !safe && !this.low && shoulder - Math.abs(d.lateral) > 0.87 * car.length ? near : -near
    this.station = d.s + this.span * this.direction
    this.roadside = centre(d.route, this.station) + side * shoulder
    this.height = this.low ? clamp(car.height * 0.43, 0.51, 0.85) : 1.53
  }
  update(d: Dynamics, car: Car, eye: T.Vector3, aim: T.Vector3) {
    const notSet = !this.direction
    const passed = this.direction * (d.s - this.station)
    if (
      notSet ||
      passed > this.span * 0.88 ||
      passed < -this.span * 1.08 ||
      d.speed * this.direction < -0.6
    )
      this.choose(d, car)
    const c = Math.cos(d.heading),
      s = Math.sin(d.heading)
    for (let i = 0; i < 2; i++) {
      const dx = d.s - this.station,
        dz = this.roadside - d.offset
      eye.set(dx * c - dz * s, this.height, dx * s + dz * c)
      const gap = Math.hypot(
        Math.max(0, Math.abs(eye.x) - car.length * 0.5),
        Math.max(0, Math.abs(eye.z) - car.width * 0.5),
      )
      if (gap >= Math.max(car.length * 0.61, 2.24)) break
      this.choose(d, car, true)
    }
    // Lead a little down the road during approach, then let the rear pass
    // the centre of the frame as we pan. The tripod itself remains still.
    const progress = ((d.s - this.station) * this.direction) / this.span
    aim.set(car.length * this.direction * clamp(progress * 0.43, -0.45, 0.45), car.height * 0.49, 0)
    const distance = Math.hypot(eye.x, eye.z)
    return clamp(2 * T.MathUtils.radToDeg(Math.atan((0.49 * car.length) / distance)), 7.2, 31)
  }
}

// Use the projected shell, not just a distance scaled by length. A compact
// crossover in a portrait frame needs more headroom than a low sports car.
// During a wheel shot the perspective centre of the box can be far from its
// geometric centre. Bisect the limiting ray angles before choosing the FOV.
export function frameExterior(
  eye: T.PerspectiveCamera,
  car: Car,
  aspect: number,
  fov: number,
  centreShot: boolean,
) {
  let needed = 0
  for (let pass = centreShot ? 1 : 0; pass >= 0; pass--) {
    eye.updateMatrix()
    const m = eye.matrix.elements
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity
    for (let i = 0; i < 8; i++) {
      const x = (i & 1 ? 0.5 : -0.5) * car.length - m[12]
      const y = (i & 2 ? car.height + 0.035 : -0.02) - m[13]
      const z = (i & 4 ? 0.5 : -0.5) * car.width - m[14]
      const depth = Math.max(0.1, -(x * m[8] + y * m[9] + z * m[10]))
      const u = (x * m[0] + y * m[1] + z * m[2]) / depth
      const v = (x * m[4] + y * m[5] + z * m[6]) / depth
      left = Math.min(u, left)
      right = Math.max(u, right)
      bottom = Math.min(v, bottom)
      top = Math.max(v, top)
    }
    if (pass) {
      eye.rotateY(-(Math.atan(left) + Math.atan(right)) * 0.5)
      eye.rotateX((Math.atan(top) + Math.atan(bottom)) * 0.39)
    } else needed = Math.max(right / aspect, -left / aspect, top, -bottom)
  }
  return clamp(Math.max(fov, T.MathUtils.radToDeg(2 * Math.atan(needed / 0.938))), 1, 137)
}

// Match the long edge of a full-frame 36 mm sensor in both orientations.
export function opticalField(mm: number | undefined, aspect: number) {
  if (!mm || !Number.isFinite(mm)) return 0
  return T.MathUtils.radToDeg(2 * Math.atan(18 / (clamp(mm, 18, 135) * Math.max(1, aspect))))
}

// Dolly to keep roughly the same composition when switching lenses. Solve
// the frustum inequalities at all eight corners before limiting the boom
// against real obstacles. The final FOV test also accounts for bank and aim.
export function dolly(
  car: Car,
  yaw: number,
  pitch: number,
  height: number,
  aspect: number,
  distance: number,
  base: number,
  field: number,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch)
  const tangent = Math.tan(T.MathUtils.degToRad(field) * 0.5)
  const ratio = Math.tan(T.MathUtils.degToRad(base) * 0.5) / tangent
  let fitted = 0,
    nearest = 0
  for (let i = 0; i < 8; i++) {
    const x = car.length * (i & 1 ? 0.5 : -0.5),
      z = car.width * (i & 2 ? 0.5 : -0.5)
    const y = (i & 4 ? car.height + 0.035 : -0.02) - height
    const radial = c * x + s * z
    const extent = Math.max(Math.abs(x * s - z * c) / aspect, Math.abs(y * cp - radial * sp))
    const depth = radial * cp + y * sp
    fitted = Math.max(fitted, depth + extent / (tangent * 0.91))
    nearest = Math.max(nearest, depth)
  }
  return Math.max(fitted, nearest + (distance - nearest) * ratio)
}

// A long orbiting lens can touch the shoulder at a very shallow angle.
// Instead of collapsing the rail in one frame, follow that shoulder back
// along the road for a moment. Solve in road coordinates to keep clearance.
export function retreat(position: T.Vector3, d: Dynamics, radius: number) {
  const c = Math.cos(d.heading),
    s = Math.sin(d.heading)
  const x = position.x * c + position.z * s
  const side = laneAt(d, position.x, position.z) - d.offset
  let start = Math.abs(x),
    end = radius
  const sign = x < 0 ? -1 : 1
  for (let i = 0; i < 12; i++) {
    const along = (start + end) * 0.5
    const z = side + centre(d.route, d.s - sign * along)
    if (along * along + z * z < radius * radius) start = along
    else end = along
  }
  const dx = sign * start,
    dz = side + centre(d.route, d.s - dx)
  position.x = dx * c - dz * s
  position.z = dx * s + dz * c
}
