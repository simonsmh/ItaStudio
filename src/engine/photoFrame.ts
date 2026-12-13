import type { PerspectiveCamera } from 'three'
import { cropCamera, type Tile } from './tiles'

export type PhotoSamples = 1 | 4 | 8
type Offset = readonly [number, number]

// Standard rotated subpixel patterns, expressed in sixteenths of a pixel.
// Every row and column is sampled once, with a zero first moment on each axis.
const offsets: Record<PhotoSamples, readonly Offset[]> = {
  1: [[0, 0]],
  4: [
    [-2, -6],
    [6, -2],
    [-6, 2],
    [2, 6],
  ],
  8: [
    [1, -3],
    [-1, 3],
    [5, 1],
    [-3, -5],
    [-5, 5],
    [-7, -1],
    [3, 7],
    [7, -7],
  ],
}

export function photoOffsets(samples: PhotoSamples) {
  if (samples !== 1 && samples !== 4 && samples !== 8) throw new RangeError('Invalid photo sample count')
  return offsets[samples]
}

// A given exposure has a single, immutable off-axis lens. The CPU mirror and
// shadow cache use its identity, never a rounded reconstruction of that lens.
const originals = new WeakMap<PerspectiveCamera, PerspectiveCamera>()
const shifted = new WeakSet<PerspectiveCamera>()
export function photoSource(camera: PerspectiveCamera) {
  return originals.get(camera)
}
export function isMultiSample(camera: PerspectiveCamera) {
  return shifted.has(camera)
}

// Explicitly clear the full-frame lens when the next live frame resumes.
export function writePhotoLens(f: Float32Array, camera: PerspectiveCamera) {
  const source = photoSource(camera)
  if (!source || !camera.view) {
    f.fill(0, 1038, 1046)
    return
  }
  const { fullWidth, fullHeight, offsetX, offsetY } = camera.view
  const m = source.projectionMatrix.elements
  f.set([fullWidth, fullHeight, offsetX, offsetY, 1 / m[0], 1 / m[5], m[8], m[9]], 1038)
}

export function photoCamera(source: PerspectiveCamera, tile: Tile, [dx, dy]: Offset) {
  const x = tile.x + dx / 16,
    y = tile.y + dy / 16
  const camera = cropCamera(source, { ...tile, x, y })
  // setViewOffset() would rebuild the projection matrix and discard pan and
  // auto-framing. Supply just the metadata needed by the CPU film and lens.
  camera.view = {
    enabled: true,
    fullWidth: tile.fullWidth,
    fullHeight: tile.fullHeight,
    offsetX: x,
    offsetY: y,
    width: tile.width,
    height: tile.height,
  }
  originals.set(camera, source)
  if (dx || dy) shifted.add(camera)
  return camera
}
