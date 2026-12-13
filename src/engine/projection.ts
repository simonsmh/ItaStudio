import * as T from 'three'
import type { SurfacePoint } from '../studio/types'

// Keep this test in sync with the material's projected coordinates in surfaces.ts. A ray must first hit a paint mesh.
export function projectPoint(
  pos: T.Vector3,
  n: T.Vector3,
  length: number,
  region = 0,
): SurfacePoint | null {
  const { x, y, z } = pos.clone().divideScalar(length),
    u = x + 0.5,
    az = Math.abs(z)
  let pt: SurfacePoint | null = null
  if (region === 2) return null
  if (region === 1 || (region === 0 && u < 0.355 && y > 0.1 && n.y > 0.52 && az < 0.199)) {
    pt = { face: 'hood', x: 0.5 + z / 0.408, y: 1 - u / 0.306 }
  } else if (u >= 0.355 && y > 0.218 && n.y > 0.53 && az < 0.165) {
    pt = { face: 'roof', x: 0.5 + z / 0.33, y: 1 - (u - 0.355) / 0.495 }
  } else if (!region && u < 0.1 && az < 0.128) {
    pt = { face: 'front', x: z / 0.426 + 0.5, y: 1 - y / 0.213 }
  } else if ((u > 0.917 && n.x > 0.64) || (u > 0.955 && az < 0.135)) {
    pt = { face: 'rear', x: 0.5 - z / 0.426, y: 1 - y / 0.213 }
  } else if (y < 0.25 && y > 0 && az > 0.11) {
    const edgeU =
      u -
      T.MathUtils.smoothstep(0.316 - az, 0.126, 0.2) * 0.039 * (1 - T.MathUtils.smoothstep(u, 0.03, 0.15))
    pt = { face: z > 0 ? 'left' : 'right', x: z > 0 ? edgeU : 1 - edgeU, y: 1 - y * 4 }
  }
  return pt && pt.y >= 0 && pt.y <= 1 && pt.x >= 0 && pt.x <= 1 ? pt : null
}
