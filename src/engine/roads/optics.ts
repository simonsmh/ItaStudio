import type { PerspectiveCamera } from 'three'
import type { Car } from '../../studio/types'

// Layer zero is the environment. The second layer is used only during
// two-pass exposure, so picking, shadow maps and mirror cameras see the car.
export const subjectLayer = 1

// Camera-space Z of the focal plane. Include the actual silhouette in the
// depth of field, including a long wagon shot from behind. The hood camera
// looks down the road rather than focusing on the base of the windscreen.
export function focusDistance(camera: PerspectiveCamera, car: Pick<Car, 'length' | 'width' | 'height'>) {
  const m = camera.matrixWorld.elements
  const depth = m[8] * m[12] + m[9] * (m[13] - 0.5 * car.height) + m[10] * m[14]
  if (depth < 0.55 && Math.abs(m[12]) < car.length / 2 && Math.abs(m[14]) < car.width / 2) return 16
  const span = Math.abs(m[8]) * car.length + Math.abs(m[9]) * car.height + Math.abs(m[10]) * car.width
  return Math.max(1.6, depth + 0.36 * span)
}

// Max circle-of-confusion radius in physical pixels. Scale with the whole
// image (including off-axis photos), never with the active export tile.
export function aperturePixels(width: number, height: number, amount: number) {
  const radius = Math.max(width, height) * 0.006 * Math.max(0, Math.min(1, amount))
  return radius <= 0.35 ? 0 : Math.min(42, radius)
}
