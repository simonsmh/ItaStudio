import type { PerspectiveCamera } from 'three'
import type { Grade } from './grading'
import { resolveGrade } from './grading'

/** Equivalent focal length in millimetres, f-number and shutter denominator.
 * Omitted values retain the existing auto-framing and depth preference. */
export type LensSettings = { focalLength?: number; aperture?: number; shutter?: number }
export type CameraSettings = { grade?: Partial<Grade>; lens?: LensSettings }

export function patchPhotography(previous: CameraSettings, patch: CameraSettings): CameraSettings {
  const result: CameraSettings = {}
  for (const field of ['lens', 'grade'] as const) {
    const set = patch[field]
    if (field in patch) {
      if (!set || Object.keys(set).length === 0) continue
      if (field === 'lens') {
        const next = { ...previous.lens, ...patch.lens }
        if (next.aperture === undefined) delete next.aperture
        if (next.shutter === undefined) delete next.shutter
        if (next.focalLength === undefined) delete next.focalLength
        if (Object.keys(next).length) result.lens = next
      } else result.grade = resolveGrade({ ...previous.grade, ...patch.grade })
    } else if (field === 'lens' && previous.lens) result.lens = previous.lens
    else if (field === 'grade' && previous.grade) result.grade = previous.grade
  }
  return result
}

export function updatePhotography(target: CameraSettings, previous: CameraSettings, patch: CameraSettings) {
  const camera = patchPhotography(previous, patch)
  if (camera.lens) target.lens = camera.lens
  else delete target.lens
  if (camera.grade) target.grade = camera.grade
  else delete target.grade
}

/** Film-gate projection. For a subject fitted to a smaller working rectangle,
 * measure the 36 mm sensor along the long axis of that rectangle. */
export function focalPixels(width: number, height: number, focalLength: number) {
  return (Math.max(width, height) * focalLength) / 36
}

// Use the same 36 mm gate as framing. Three.js's getFocalLength defaults
// to a 35 mm sensor and does not account for the editor's side panels.
// The gate survives off-axis cropCamera and multi-sample camera copies.
export function effectiveFocal(camera: Pick<PerspectiveCamera, 'userData' | 'aspect' | 'fov'>) {
  const gate = camera.userData.itaFilmGate ?? Math.max(1, camera.aspect)
  return 18 / (Math.tan((camera.fov * Math.PI) / 360) * gate)
}

// Thin-lens diameter for a point at infinity, on a 36 mm sensor.
// The compositor varies it by 1 - focus / depth and masks the entire car.
// Limit radius to the kernel's existing 0.6% cap to bound memory and work.
export function opticalBlur(
  legacy: number,
  lens: LensSettings | undefined,
  focusMetres: number,
  focal?: number,
) {
  if (lens?.aperture === undefined) return legacy
  const f = focal ?? lens.focalLength ?? 50
  const depth = Math.max(f + 1, focusMetres * 1000)
  return Math.min(1, Math.max(0, (f * f) / (2 * 36 * lens.aperture * (depth - f) * 0.006)))
}
