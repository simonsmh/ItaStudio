import { raster, type Part } from './sampler'
import { faces, type Face } from '../studio/types'
import type { MeshGuide } from './guides'

// The worker receives a copy of the geometry, never a model URL or an external file handle.
self.onmessage = (event: MessageEvent<{ parts: Part[]; shape: Record<Face, [number, number]> }>) => {
  const { parts, shape } = event.data
  const guide = {} as MeshGuide
  for (const face of faces) {
    const [w, h] = shape[face]
    guide[face] = { w, h, data: raster(parts, face, '', w, h) }
  }
  self.postMessage(guide)
}
