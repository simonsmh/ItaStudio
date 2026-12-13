import { clamp } from '../../studio/types'
import { centre, circuit, naturalRoads, slope, type Dynamics } from './simulation'

const cityRoutes = new Set(['city', 'neon', 'towers', 'alley', 'square', 'bund'])
export function supportsTraffic(route: string) {
  return cityRoutes.has(route) || naturalRoads.has(route) || route === 'pass'
}

export type Triple = [number, number, number]
export type TrafficCar = {
  id: string
  count: number
  indexCount: number
  hubs: [number, number, number, number][]
  bounds: Triple
  front: Triple
  rear: Triple
}

const mod = (x: number, n: number) => x - Math.floor(x / n) * n
export function smooth(x: number, a: number, b: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Distance along the route is not the same as the longitudinal tile coordinate.
export class TrafficRoute {
  readonly arc = new Float64Array(circuit + 1)
  readonly speed: number
  constructor(readonly id: string) {
    for (let i = 1; i <= circuit; ++i) this.arc[i] = this.arc[i - 1] + Math.hypot(1, slope(id, i - 0.5))
    this.speed = naturalRoads.has(id) || id === 'pass' ? 16.6 : 11.2
  }
  station(distance: number) {
    const m = mod(distance, this.arc[circuit])
    let lo = 0,
      hi = circuit
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (this.arc[mid] <= m) lo = mid
      else hi = mid
    }
    return lo + (m - this.arc[lo]) / (this.arc[hi] - this.arc[lo])
  }
}

// Bounded timetable deviations preserve the separation across the loop seam.
// A full lane change takes 4.4 seconds. Signal before crossing the lane line.
const stations = [43, 142, 256, 338]
const laneTime = 4.4
const lanePeriod = 15
function plan(index: number, time: number) {
  const phase = mod(time + index * 8.2 - 3.6, 2 * lanePeriod)
  const u = phase < lanePeriod ? phase : phase - lanePeriod
  const changingOut = phase < lanePeriod !== (index % 2 === 1)
  const t = clamp(u / laneTime)
  const slide = t * t * t * (10 + t * (-15 + 6 * t))
  return 1.59 + 2.99 * (changingOut ? slide : 1 - slide) + 0.051 * Math.sin(0.63 * time + 1.7 * index)
}

export class TrafficDriver {
  x = 0
  z = 0
  lane = 0
  yaw = 0
  steer = 0
  roll = 0
  speed = 0
  brake = 0
  signal = 0
  clearance = 0
  private velocity = 0
  private lag = 0
  private slowing = 0
  private evade = 0
  private last = -Infinity
  private route?: TrafficRoute
  constructor(
    readonly car: TrafficCar,
    readonly index: number,
  ) {}

  update(d: Dynamics, route: TrafficRoute, cruise: boolean) {
    const now = d.time,
      i = this.index
    const elapsed = now - this.last
    const reset = this.route !== route || elapsed < 0 || elapsed > 0.5
    const dt = reset ? 0 : elapsed
    const baseline = now * route.speed + 5.6 * (Math.sin(0.215 * now + i) - Math.sin(i))
    const pace = route.speed + 1.204 * Math.cos(0.215 * now + i)
    const preferred = plan(i, now)
    if (reset) {
      this.route = route
      this.lane = preferred
      this.velocity = (plan(i, now + 0.01) - plan(i, now - 0.01)) * 50
      this.lag = this.slowing = this.evade = this.steer = this.brake = 0
    }
    this.last = now

    // Predict the encounter in metres along the road. Cruise announces its
    // destination lane; for a driver steering by hand project lateral velocity
    // only briefly, so a reversal of the steering rack does not cause a swerve.
    const here = route.station(stations[i] - baseline + this.lag)
    const dx = mod(d.s - here + circuit * 0.5, circuit) - circuit * 0.5
    const closing = Math.max(4, pace + d.speed - this.slowing)
    const t = clamp(-dx / closing, 0, 3.3)
    const lateralRate = d.speed * Math.sin(d.yaw)
    const future = clamp(
      d.lateral +
        (cruise && Math.abs(d.targetLane - d.lateral) > 0.008
          ? (d.targetLane - d.lateral) * smooth(t, 0, 1.75)
          : lateralRate * Math.min(1.1, t)),
      -d.limit,
      d.limit,
    )
    const [length, , width] = this.car.bounds
    const halfLength = d.wheelbase * 0.6 + 0.84
    const extra = Math.abs(Math.sin(d.yaw)) * halfLength
    const margin = d.halfWidth + width + 0.85 + extra * 0.75
    const right = 6.22 - width
    const wish = plan(i, now + t)
    const soon = dx < 3 && dx > -Math.min(127, closing * 3.3 + 10)
    if (dt || reset) {
      if (dx > 10 || dx < -140) this.evade = 0
      // Commit to passing on one side. Latching this decision stops a car
      // hunting back and forth when the player moves between the two lanes.
      if (
        !this.evade &&
        soon &&
        (Math.abs(wish - future) < margin || Math.abs(this.lane - future) < margin)
      ) {
        this.evade =
          (cruise && d.targetLane <= 0 && d.lateral <= 0.25) || (future <= 1.93 && d.lateral < 3.6) ? 1 : -1
      }
    }
    const projected = cruise && Math.abs(d.targetLane - d.lateral) > 0.008 ? d.targetLane : future
    const escape =
      this.evade > 0
        ? Math.max(future, Math.min(1.64, projected))
        : Math.min(future, Math.max(1.64, projected))
    const goal =
      this.evade > 0
        ? Math.max(preferred, Math.min(right, escape + margin))
        : this.evade < 0
          ? Math.min(preferred, Math.max(-2.48, escape - margin))
          : preferred
    if (reset && this.evade && t < 2.6) {
      this.lane = goal
      this.velocity = 0
    }
    const demand = Math.abs(goal - this.lane)
    const urgent = !!this.evade && soon && demand > 0.28
    const lastSpeed = this.speed
    const lastYaw = this.yaw
    if (dt) {
      // Separate longitudinal and lateral acceleration limits. Rejoin the
      // timetable gradually after yielding instead of teleporting a car.
      const deficit = urgent
        ? Math.min(pace * 0.27, 3.7) * (1 - smooth(this.lag, 8, 14))
        : -Math.min(1.85, this.lag * 0.36)
      const steps = Math.ceil(dt * 40)
      const h = dt / steps
      for (let k = 0; k < steps; k++) {
        this.slowing += clamp((deficit - this.slowing) * 1.9, -2.5, 4.4) * h
        this.lag += this.slowing * h
        const limit = urgent ? 4.15 : 2.25
        const acceleration = clamp((goal - this.lane) * 8.4 - this.velocity * 5.8, -limit, limit)
        this.velocity = clamp(this.velocity + acceleration * h, -2.85, 2.85)
        this.lane += this.velocity * h
      }
      this.lane = clamp(this.lane, -2.48, right)
    }
    this.roll = baseline - this.lag
    this.speed = pace - this.slowing
    const at = route.station(stations[i] - this.roll)
    this.x = mod(d.s - at + circuit * 0.5, circuit) - circuit * 0.5
    this.z = centre(route.id, at) + this.lane - d.offset
    const tangent = Math.atan(slope(route.id, at))
    const slip = Math.asin(clamp((this.velocity * Math.cos(tangent)) / this.speed, -0.4, 0.4))
    this.yaw = tangent - slip
    if (dt) {
      const base = this.car.hubs[2][0] - this.car.hubs[0][0]
      const delta = clamp(Math.atan(((this.yaw - lastYaw) * base) / (this.speed * dt)), -0.19, 0.19)
      this.steer += (delta - this.steer) * (1 - Math.exp(-dt * 10))
      const braking = smooth((lastSpeed - this.speed) / dt, 0.83, 2.75)
      this.brake += (braking - this.brake) * (1 - Math.exp(-dt * 13))
    }
    // The same physical instant can be sampled repeatedly by a tiled still.
    // Never recompute a blink on the already advanced trajectory.
    if (dt || reset) {
      const turn = this.evade ? goal - this.lane : plan(i, now + 1.82) - this.lane
      this.signal =
        Math.abs(turn) > 0.28 || Math.abs(this.velocity) > 0.61
          ? Math.sign(Math.abs(turn) > 0.18 ? turn : this.velocity) *
            (mod(now + 0.42 * i, 0.72) < 0.36 ? 1 : 0)
          : 0
    }
    // Last-resort envelope for an instantaneous steering reversal, a newly
    // loaded fleet, or a custom car wider than both available escape lanes.
    // Project both oriented boxes onto both chassis axes. A positive
    // separation on any axis is sufficient; do not fade cars merely
    // because their lane coordinates overlap on a bend.
    this.clearance = 1
    if (Math.abs(this.x) < halfLength + length + 13) {
      const h = d.heading
      const c = Math.cos(h),
        s = Math.sin(h)
      const ca = Math.cos(this.yaw),
        sa = Math.sin(this.yaw)
      const dot = Math.abs(c * ca + s * sa),
        cross = Math.abs(c * sa - s * ca)
      const side = Math.max(
        Math.abs(this.x * s + this.z * c) - d.halfWidth - width * dot - length * cross,
        Math.abs(this.x * sa + this.z * ca) - width - d.halfWidth * dot - halfLength * cross,
      )
      const end = Math.max(
        Math.abs(this.x * c - this.z * s) - halfLength - length * dot - width * cross,
        Math.abs(this.x * ca - this.z * sa) - length - halfLength * dot - d.halfWidth * cross,
      )
      this.clearance = Math.max(smooth(side, 0.105, 0.68), smooth(end, 0.43, 7.7))
    }
    return this
  }
}
