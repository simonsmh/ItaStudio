import * as T from 'three'
import type { Vehicle } from './surfaces'
import type { WheelAdjustment, WheelCalibration, WheelHub, WheelReason } from '../studio/wheelCalibration'
import { reference, measureWheels, type WheelSource, type Measured, type WheelBinding } from './wheelScan'
export { scanWheels, type WheelSource } from './wheelScan'

export function sourceReversed(source: WheelSource, rotation: number) {
  return (rotation - source.rotation) % 360 !== 0
}
const mm = (n: number) => Math.round(n * 100000) / 100000
function place(h: Measured, length: number, flip: boolean, edit: WheelAdjustment['front']): WheelHub {
  const scale = length / reference
  const side = flip ? -1 : 1
  const z = h.z * side
  const shift = (key: keyof NonNullable<typeof edit>) => (edit?.[key] ?? 0) / 1000
  return {
    x: mm(h.x * scale * side + shift('x')),
    y: mm(h.y * scale + shift('y')),
    z: mm(z * scale + Math.sign(z) * shift('z')),
    radius: mm(h.radius * scale + shift('radius')),
    width: mm(h.width * scale),
    yaw: mm(h.yaw),
    camber: mm(h.camber * side),
    bead: mm(Math.max(0, h.bead * scale + (h.bead ? shift('bead') : 0))),
    depth: mm(h.depth * scale + (h.depth ? shift('depth') : 0)),
  }
}

function pairPenalty(a: WheelHub, b: WheelHub) {
  return (
    (Math.abs(a.x - b.x) +
      Math.abs(a.y - b.y) +
      Math.abs(a.radius - b.radius) +
      Math.abs(a.width - b.width) * 0.35 +
      Math.abs(a.z + b.z) * 0.3) /
    Math.max(a.radius, b.radius)
  )
}
function stableSeat(a: WheelHub, b: WheelHub) {
  const R = a.radius
  return Math.abs(a.bead - b.bead) < R * 0.044 && Math.abs(a.depth - b.depth) < R * 0.085
}
function unique(names: string[]) {
  return [...new Set(names)].slice(0, 12).map((n) => n.slice(0, 128))
}

/** Re-evaluated synchronously when rotating the import, adjusting dimensions,
 * or selecting body panels. Does not rescan triangles or retain GLB buffers. */
export function assessWheels(
  source: WheelSource,
  rotation: number,
  length: number,
  body: string[],
  adjustment?: WheelAdjustment,
): WheelCalibration {
  const base: WheelCalibration = {
    mode: 'locked',
    reason: 'incomplete',
    confidence: 0,
    hubs: [],
    tyres: [],
    rims: [],
    ...(adjustment ? { adjustment } : {}),
  }
  const lock = (reason: WheelReason): WheelCalibration => ({ ...base, reason })
  if (!Number.isFinite(rotation) || (rotation - source.rotation) % 180 !== 0) return lock('alignment')
  if (!Number.isFinite(length) || length < 1 || length > 20) return lock('dimensions')
  if (source.issue || source.hubs.length !== 4) return lock(source.issue ?? 'incomplete')
  const flip = sourceReversed(source, rotation)
  const measured = flip ? source.hubs.slice().reverse() : source.hubs
  const tyres = measured.flatMap((m) => m.tyreNames),
    rims = measured.flatMap((m) => m.rimNames)
  const hubs = measured.map((h, i) => place(h, length, flip, i < 2 ? adjustment?.front : adjustment?.rear))
  if (
    hubs.some(
      (h) =>
        h.radius < 0.1 ||
        h.radius > 1.2 ||
        h.width < 0.19 * h.radius ||
        h.width > 1.4 * h.radius ||
        h.y < 0 ||
        Math.abs(h.y - h.radius) > 0.32 * h.radius ||
        Math.abs(h.z) < h.width ||
        h.bead > h.radius * 0.96,
    )
  )
    return lock('dimensions')
  base.hubs = hubs
  base.tyres = unique(tyres)
  base.rims = unique(rims)
  const front = hubs[0],
    rear = hubs[2],
    span = (rear.x - front.x) / length
  const penalty = Math.max(pairPenalty(hubs[0], hubs[1]), pairPenalty(hubs[2], hubs[3]))
  const raw = Math.min(...measured.map((h) => h.confidence)) - Math.max(0, penalty - 0.035) * 0.85
  base.confidence = Math.round(Math.min(0.99, Math.max(0, raw)) * 100) / 100
  if (
    span < 0.36 ||
    span > 0.83 ||
    Math.abs(front.radius - rear.radius) > 0.29 * front.radius ||
    Math.abs(front.z - rear.z) > 0.34 * front.z ||
    base.confidence < 0.78
  )
    return lock('geometry')
  if (body.some((label) => tyres.includes(label) || rims.includes(label))) return lock('body')
  if (adjustment?.disabled) return lock('off')
  if (!measured.every((h) => h.color)) return { ...base, mode: 'spin', reason: 'merged' }
  // Never bridge a gap using a guessed diameter or let manual tweaks unlock
  // a wheel whose original bead interface was ambiguous.
  if (
    base.confidence < 0.85 ||
    !stableSeat(hubs[0], hubs[1]) ||
    !stableSeat(hubs[2], hubs[3]) ||
    measured.some(
      (m, i) =>
        !m.reversible ||
        (m.inner * length) / reference > hubs[i].bead * 1.045 ||
        hubs[i].bead > hubs[i].radius * 0.92 ||
        hubs[i].bead < hubs[i].radius * 0.45 ||
        hubs[i].depth < 0.125 * hubs[i].width ||
        hubs[i].depth > hubs[i].width * 0.5 + 0.17 * hubs[i].radius,
    )
  )
    return { ...base, mode: 'color', reason: 'bead' }
  return { ...base, mode: 'styles', reason: 'approved' }
}

/** Re-derive all geometry assignments from the real model in Vehicle space.
 * Project JSON cannot move arbitrary meshes, set triangle IDs or override a
 * poor match. A stale calibration is ignored and the OEM scene stays intact. */
export function importedBindings(vehicle: Vehicle, local: T.Matrix4) {
  const { car } = vehicle,
    stored = car.wheelCalibration
  if (!stored || stored.mode === 'locked') return
  const matches: WheelBinding[] = []
  const scale = reference / car.length
  const frame = new T.Matrix4().makeScale(scale, scale, scale).multiply(local)
  const source = measureWheels(
    vehicle.meshes,
    frame,
    0,
    car.width * scale,
    car.height * scale,
    matches,
    vehicle.importedMaterials,
  )
  const fresh = assessWheels(source, 0, car.length, car.body ?? [], stored.adjustment)
  if (
    !matches.length ||
    fresh.mode === 'locked' ||
    fresh.mode !== stored.mode ||
    fresh.hubs.some((h, i) =>
      (Object.keys(h) as (keyof WheelHub)[]).some(
        (field) => Math.abs(h[field] - stored.hubs[i][field]) > 0.002,
      ),
    )
  )
    return
  // A user-selected paint mesh is never touched, even if its bolts happen
  // to fall inside the tyre's swept volume.
  const body = new Set(vehicle.nodes)
  const safe = matches.filter(({ mesh }) => !body.has(mesh) && mesh.material !== vehicle.glass)
  if (!safe.length) return
  const hubs = fresh.hubs.map(
    (h) =>
      [h.x, h.y, h.z, h.radius, h.yaw, h.camber, h.width] as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ],
  )
  return { hubs, matches: safe, fit: fresh.hubs }
}
