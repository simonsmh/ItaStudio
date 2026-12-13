import type { PerspectiveCamera } from 'three'
import type { PhotoSamples } from '../photoFrame'
import type { RoadOptions } from '../../studio/drive'
import { clamp } from '../../studio/types'
import type { Dynamics } from './simulation'

// Camera-space displacement, pixel radius, camera-space rotation, sample pairs.
// Keep the layout identical in shutterShader.ts and cpu/shutter.h.
export const shutterFloats = 8
export const shutterOffset = 1110
const defaultShutter = 125

/** Freeze time across tiles without losing motion in a moving exposure.
 * A paused trip without an explicit shutter still produces a sharp still. */
export function freezeExposure(env: RoadOptions): RoadOptions {
  return env.paused
    ? env
    : { ...env, paused: true, lens: { ...env.lens, shutter: env.lens?.shutter ?? defaultShutter } }
}

type Exposure = Pick<RoadOptions, 'quality' | 'route' | 'paused' | 'clarity' | 'lens' | 'camera'>
type Travel = Pick<Dynamics, 'speed' | 'steer' | 'wheelbase'>

// One deterministic, symmetric time per spatial sample. Irregular spacing
// avoids locking spokes to equal angular steps. The same sequence starts
// afresh for every tile. Never touch the odometer or advance the simulation.
const instants = {
  1: [0],
  4: [-0.382, 0.094, -0.094, 0.382],
  8: [-0.079, 0.079, 0.457, -0.321, 0.321, -0.457, 0.173, -0.173],
}
export function wheelDistance(
  env: Exposure,
  d: Pick<Dynamics, 'roll' | 'speed'>,
  samples: PhotoSamples,
  sample: number,
) {
  if (
    samples === 1 ||
    env.clarity ||
    env.route === 'studio' ||
    (env.paused && env.lens?.shutter === undefined) ||
    Math.abs(d.speed) < 0.12
  )
    return d.roll
  const time = instants[samples][sample] / clamp(env.lens?.shutter ?? defaultShutter, 15, 2000)
  return d.roll + d.speed * time
}

// In the tracking frame the car is stationary and +X is the motion of the
// background. Rotating the road about the car, not about the shooting eye,
// adds a small translation dependent on the camera's offset. No previous
// frame is required, even when the first exposure is a paused photograph.
export function writeShutter(
  out: Float32Array,
  offset: number,
  env: Exposure,
  d: Travel,
  camera: Pick<PerspectiveCamera, 'matrixWorld'>,
  longSide: number,
  economical: boolean,
  softwarePad?: number,
) {
  out.fill(0, offset, offset + shutterFloats)
  const value = env.lens?.shutter
  const explicit = typeof value === 'number' && Number.isFinite(value)
  const cpu = softwarePad !== undefined
  if (
    env.clarity ||
    env.route === 'studio' ||
    !Number.isFinite(d.speed) ||
    Math.abs(d.speed) < 0.12 ||
    (!explicit && env.paused) ||
    (cpu && env.quality === 'low' && economical)
  )
    return 0

  const seconds = 1 / (explicit ? clamp(value, 15, 2000) : defaultShutter)
  const distance = d.speed * seconds
  const m = camera.matrixWorld.elements
  // A tripod pans toward the subject without translating. Use the bearing
  // to the car centre to avoid velocity spikes at a trackside camera cut.
  const tripod = env.camera === 'trackside'
  const rate = tripod
    ? m[14] / Math.max(1, m[12] ** 2 + m[14] ** 2)
    : Math.tan(d.steer) / Math.max(1, d.wheelbase)
  const yaw = clamp(distance * rate, -0.12, 0.12)
  const dx = tripod ? 0 : distance - yaw * m[14],
    dz = tripod ? 0 : yaw * m[12]
  for (let k = 0; k < 3; k++) {
    out[offset + k] = dx * m[4 * k] + dz * m[4 * k + 2]
    out[offset + 4 + k] = -yaw * m[4 * k + 1]
  }

  // Work in full-photo pixels, including when rendering a cropped tile.
  // Software has a 24px tile overlap shared with defocus and antialiasing.
  const span = Math.max(2, Math.ceil(longSide * (explicit ? 0.021 : 0.012)))
  const radius = cpu
    ? Math.min(span, economical ? 5 : 16, 24 - softwarePad)
    : Math.min(span, economical ? 12 : 56)
  if (radius < 1) return 0
  out[offset + 3] = radius
  out[offset + 7] = cpu ? (economical ? 2 : 5) : economical ? 3 : 8
  return radius
}
