import { MathUtils, Vector3 } from 'three'
import { projectPoint } from './projection'
import type { Face } from '../studio/types'

export type Part = { role: string; v: Float32Array; index: Uint32Array }
export function raster(parts: Part[], face: Face, model: string, w: number, h: number) {
  const out = new Uint8Array(w * h),
    depth = new Float32Array(w * h)
  const pt = new Vector3(),
    normal = new Vector3()
  for (const { role, v, index } of parts) {
    const points = new Float32Array((v.length / 7) * 3)
    for (let i = 0, j = 0; i < v.length; i += 7, j += 3) {
      const x = v[i],
        y = v[i + 1],
        z = v[i + 2]
      const u = x + 0.5
      let sx, sy, d
      if (face === 'left' || face === 'right') {
        const edge =
          u -
          MathUtils.smoothstep(0.316 - Math.abs(z), 0.126, 0.2) *
            0.039 *
            (1 - MathUtils.smoothstep(u, 0.03, 0.15))
        sx = face === 'left' ? edge : 1 - edge
        sy = 1 - y * 4
        d = face === 'left' ? z : -z
      } else if (face === 'hood' || face === 'roof') {
        sx = 0.5 + z / (face === 'hood' ? 0.408 : 0.33)
        sy = face === 'hood' ? 1 - u / 0.306 : 1 - (u - 0.355) / 0.495
        d = y
      } else {
        sx = 0.5 + (z / 0.426) * (face === 'front' ? 1 : -1)
        sy = 1 - y / 0.213
        d = face === 'front' ? -x : x
      }
      points[j] = sx * w - 0.5
      points[j + 1] = sy * h - 0.5
      points[j + 2] = d
    }
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3,
        b = index[i + 1] * 3,
        c = index[i + 2] * 3
      if (Math.max(points[a + 2], points[b + 2], points[c + 2]) <= 0.015) continue
      const x = points[a],
        y = points[a + 1]
      const abx = points[b] - x,
        aby = points[b + 1] - y,
        acx = points[c] - x,
        acy = points[c + 1] - y
      const area = abx * acy - aby * acx
      if (Math.abs(area) < 1e-5) continue
      const x0 = Math.max(0, Math.ceil(Math.min(x, points[b], points[c])))
      const x1 = Math.min(w - 1, Math.floor(Math.max(x, points[b], points[c])))
      if (x0 > x1) continue
      const y0 = Math.max(0, Math.ceil(Math.min(y, points[b + 1], points[c + 1])))
      const y1 = Math.min(h - 1, Math.floor(Math.max(y, points[b + 1], points[c + 1])))
      if (y0 > y1) continue
      const A = index[i] * 7,
        B = index[i + 1] * 7,
        C = index[i + 2] * 7
      for (let row = y0; row <= y1; row++)
        for (let column = x0; column <= x1; column++) {
          const wb = (acy * (column - x) - acx * (row - y)) / area
          const wc = (-aby * (column - x) + abx * (row - y)) / area
          const wa = 1 - wb - wc
          if (wb < -0.000001 || wc < -0.000001 || wa < -0.000001) continue
          const d = wa * points[a + 2] + wb * points[b + 2] + wc * points[c + 2]
          const pos = row * w + column
          if (d < depth[pos]) continue
          depth[pos] = d
          out[pos] = 0
          if (role !== 'paint') continue
          const at = (k: number) => v[A + k] * wa + v[B + k] * wb + v[C + k] * wc
          pt.set(at(0), at(1), at(2))
          normal.set(at(3), at(4), at(5)).normalize()
          if (projectPoint(pt, normal, 1, v[A + 6])?.face !== face) continue
          if (
            face === 'rear' &&
            model === 'model3' &&
            Math.abs(pt.z) < 0.052 &&
            pt.y > 0.136 &&
            pt.y < 0.17
          )
            continue
          out[pos] = Math.min(255, Math.round(d * 500))
        }
    }
  }
  return out
}
