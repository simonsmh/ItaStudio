import { clamp } from '../../studio/types'
import { Suspension } from './suspension'

export const segment = 48,
  blocks = 8,
  circuit = segment * blocks
export const naturalRoads = new Set(['coast', 'hills', 'alps', 'beach', 'pass'])
const wave = (2 * Math.PI) / circuit
const amplitudes: Record<string, number> = { alps: 15.5, hills: 12.4, coast: 9.3, beach: 5.6, pass: 17.8 }
export function enclosed(route: string) {
  return route === 'garage' || route === 'showroom' || route === 'pits'
}

export const tileOrigin = (index: number, s: number) => {
  const x = s - index * segment
  return x - circuit * Math.floor(x / circuit + 0.5)
}
// A periodic, twice differentiable centreline. Markings, terrain and the
// bicycle model all use the very same curve, including over the tile join.
export function centre(id: string, s: number) {
  return (amplitudes[id] || 0) * (Math.sin(wave * s) + 0.205 * Math.sin(2 * wave * s + 0.73))
}
export function slope(id: string, s: number) {
  return (amplitudes[id] || 0) * wave * (Math.cos(wave * s) + 0.41 * Math.cos(2 * wave * s + 0.73))
}
function curvature(id: string, s: number) {
  return (
    (-(amplitudes[id] || 0) * wave * wave * (Math.sin(wave * s) + 0.82 * Math.sin(2 * wave * s + 0.73))) /
    Math.pow(1 + slope(id, s) ** 2, 1.5)
  )
}
export type DriveKeys = { throttle: number; brake: number; steer: number; reverse: number }
export const coastKeys = (): DriveKeys => ({ throttle: 0, brake: 0, steer: 0, reverse: 0 })
export type DriveMode = 'cruise' | 'manual'
export const cruiseLanes = ['hold', 'inner', 'outer'] as const
export type CruiseLane = (typeof cruiseLanes)[number]
export const cruiseSpeeds = [30, 50, 80, 110]
export const speeds = { forward: 150 / 3.6, reverse: -20 / 3.6 }
export const speedKmh = (v: number) => Math.round(Math.abs(v) * 3.6)

export class Dynamics {
  time = 0
  // s progresses down -X. roll is signed metres measured along tyre tracks.
  s = 0
  roll = 0
  travelled = 0
  speed = 50 / 3.6
  lateral = -1.59
  targetLane = -1.59
  yaw = 0
  steer = 0
  acceleration = 0
  lateralG = 0
  brake = false
  edge = false
  wheelbase = 2.82
  halfWidth = 0.96
  readonly ride = new Suspension()
  private input = 0
  private road: string
  constructor(route: string) {
    this.road = route
  }
  get route() {
    return this.road
  }
  set route(route: string) {
    this.road = route
    this.resetLoads()
  }
  // A route change may arrive on a paused frame. Discard suspension energy
  // immediately without moving the saved station, lane or odometer.
  resetLoads() {
    this.ride.clear()
    this.yaw = this.steer = this.input = this.acceleration = this.lateralG = 0
    this.brake = this.edge = false
  }
  get heading() {
    return this.yaw + Math.atan(slope(this.route, this.s))
  }
  get offset() {
    return centre(this.route, this.s) + this.lateral
  }
  get limit() {
    return Math.max(0.6, 6.32 - this.halfWidth)
  }
  // Applied only to a new cruise instruction, never during manual control.
  // A 'hold' command retains the actual position, even midway through a change.
  selectLane(lane: CruiseLane = 'hold') {
    const centre = lane === 'inner' ? -1.59 : lane === 'outer' ? -4.58 : this.lateral
    this.targetLane = clamp(centre, -this.limit, this.limit)
  }
  step(seconds: number, input: DriveKeys, mode: DriveMode, targetKmh: number) {
    if (this.route === 'studio' || !Number.isFinite(seconds) || seconds <= 0) return
    // Integrate with bounded steps. A suspended tab never teleports the car.
    const dt = Math.min(0.4, seconds)
    const n = Math.ceil(dt * 120)
    for (let i = 0; i < n; i++) this.update(dt / n, input, mode, targetKmh)
  }
  private update(dt: number, keys: DriveKeys, mode: DriveMode, targetKmh: number) {
    this.time += dt
    const auto = mode === 'cruise'
    const v = this.speed,
      abs = Math.abs(v)
    const drive = clamp(keys.throttle) - clamp(keys.reverse)
    const resist = Math.sign(v) * (0.19 + 0.00093 * v * v)
    const brake = clamp(keys.brake)
    let a = auto
      ? clamp((clamp(targetKmh, 10, 150) / 3.6 - v) * 1.35, -5, 4.95)
      : drive * (drive * v < 0 ? 8.3 : 6 / (1 + abs * 0.027)) - resist
    if (brake > 0) a = -Math.sign(v) * (brake * 10.3 + 0.8)
    let next = clamp(v + a * dt, speeds.reverse, speeds.forward)
    if (v * next < 0 && (brake > 0 || (!drive && !auto))) next = 0
    this.brake = brake > 0.01 || (Math.abs(v) > 0.6 && Math.sign(v) * a < -1.5)
    const longitudinal = clamp((next - v) / dt, -11, 8)
    this.acceleration += (longitudinal - this.acceleration) * (1 - Math.exp(-dt * 5))
    this.speed = next
    const ds = (v + next) * 0.5 * dt
    const hand = clamp(keys.steer, -1, 1)
    // Separate the driver's command from the road feed-forward term. The
    // faster rack at low speeds stays manoeuvrable. At speed, reduce gain,
    // limit the steering rate and ease through a sudden key reversal.
    const pace = clamp(abs / 36)
    this.input += (hand - this.input) * (1 - Math.exp(-dt * (17 - 7 * pace)))
    const road = curvature(this.route, this.s)
    const wb = Math.max(1, this.wheelbase)
    const curveSteer = Math.atan(road * wb)
    const steerLimit = Math.min(0.56, Math.atan((7.3 * wb) / (37 + v * v)))
    if (!auto || hand) this.targetLane = this.lateral
    const laneError = clamp(this.targetLane - this.lateral, -4, 4)
    const direction = v < 0 ? -1 : 1
    // Target lateral velocity, not a fixed heading per metre of error.
    // A long lookahead at speed damps lane changes before the rack and
    // driver filters have time to carry the car through the centre line.
    const guidance = 1.08 / Math.max(5.4, abs)
    const wantedYaw =
      direction *
      (this.input * Math.min(0.46, 5.6 / Math.max(1, abs)) +
        (auto ? clamp(laneError * guidance, -0.28, 0.28) : 0))
    const centering = (((wantedYaw - this.yaw) * wb * 3.6) / (abs + 2)) * direction
    // Steering reaches the road curvature a short time after the rack input.
    // Sample along the actual direction of travel to cancel that lag on bends.
    const response = 12.6 - 3.5 * pace
    const ahead = this.s + (v * Math.cos(this.heading)) / response
    const guided = Math.atan(curvature(this.route, ahead) * wb) + clamp(centering, -steerLimit, steerLimit)
    const rolling = clamp(abs * 0.58)
    const command = rolling * guided + (1 - rolling) * this.input * steerLimit
    const rate = (1.95 - 1.44 * pace) * dt
    this.steer += clamp((command - this.steer) * (1 - Math.exp(-dt * response)), -rate, rate)
    const turning = Math.tan(this.steer) / wb
    const y0 = this.yaw
    this.yaw = clamp(y0 + ds * (turning - road), -0.54, 0.54)
    const c = Math.atan(slope(this.route, this.s)),
      mid = c + (this.yaw + y0) * 0.5
    this.lateral += ds * (Math.sin(mid) - Math.tan(c) * Math.cos(mid))
    // Include overhang beyond the axle centres and the projected width
    // of the car on a sloping centreline (the tile extrusion is along Z).
    const swept =
      (Math.abs(Math.sin(this.yaw)) * wb * 0.84 + this.halfWidth * Math.cos(this.yaw)) / Math.cos(c)
    const boundary = Math.max(0.12, this.limit - Math.max(0, swept - this.halfWidth))
    this.edge = Math.abs(this.lateral) > boundary - 0.14
    if (Math.abs(this.lateral) > boundary) {
      this.lateral = Math.sign(this.lateral) * boundary
      if (this.lateral * this.yaw * ds > 0) {
        this.yaw *= Math.exp(-dt * 17)
        this.speed *= Math.exp(-dt * 0.82)
        this.steer = curveSteer
      }
    }
    const lateral = clamp((v * v * turning) / 9.81, -1, 1)
    this.lateralG += (lateral - this.lateralG) * (1 - Math.exp(-dt * 5))
    const texture = enclosed(this.route) ? 0.22 : naturalRoads.has(this.route) ? 1 : 0.61
    this.ride.update(dt, this.roll + ds, next, longitudinal, lateral, wb, this.halfWidth, texture)
    this.s += ds * Math.cos(mid)
    this.roll += ds
    this.travelled += Math.abs(ds)
  }
}
