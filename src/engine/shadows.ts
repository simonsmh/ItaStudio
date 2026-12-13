import * as T from 'three'
import type { Vehicle } from './surfaces'

// The shadow catcher is part of the photographed road, never a gray plane in
// front of it. Project the vehicle's triangles along the same direction as the
// key light. Both rendering back ends sample this world-space visibility map.
const size = 896
export class SunShadow {
  readonly texture: T.CanvasTexture
  readonly transform = new T.Vector4()
  private ctx: CanvasRenderingContext2D
  private bits = new Uint8Array(size * size)
  private work = new Uint8Array(size * size)
  private caster?: Vehicle
  private last = new T.Vector3()
  constructor() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    this.texture = new T.CanvasTexture(canvas)
    this.texture.flipY = false
    this.texture.generateMipmaps = false
    this.texture.minFilter = T.LinearFilter
  }
  update(vehicle: Vehicle, sun: T.Vector3) {
    if (vehicle === this.caster && this.last.distanceToSquared(sun) < 1e-7) return
    this.caster = vehicle
    this.last.copy(sun)
    const { height, width, length } = vehicle.car
    // Avoid an unbounded footprint from HDR sources just above the horizon.
    const ly = Math.max(sun.y, sun.length() * 0.125)
    const dx = -sun.x / ly,
      dz = -sun.z / ly
    const sx = length * 1.14 + height * Math.abs(dx),
      sz = width * 1.24 + height * Math.abs(dz)
    this.transform.set(1 / sx, 1 / sz, 0.5 - (0.5 * height * dx) / sx, 0.5 - (0.5 * height * dz) / sz)
    this.bits.fill(0)
    const P = new T.Matrix4().set(
      size / sx,
      (dx * size) / sx,
      0,
      size * this.transform.z - 0.5,
      0,
      (dz * size) / sz,
      size / sz,
      size * this.transform.w - 0.5,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    )
    const matrix = new T.Matrix4(),
      v = new T.Vector3()
    for (const mesh of vehicle.meshes) {
      if (!mesh.visible || !mesh.castShadow || mesh.material === vehicle.glass) continue
      const g = mesh.geometry,
        pos = g.getAttribute('position'),
        index = g.getIndex()
      if (!pos) continue
      matrix.multiplyMatrices(P, mesh.matrixWorld)
      const projected = new Float32Array(pos.count * 2)
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(matrix)
        projected[i * 2] = v.x
        projected[i * 2 + 1] = v.y
      }
      fillTriangles(projected, index, this.bits)
    }
    const blur = 0.013 + 0.012 * Math.hypot(dx, dz)
    const rx = Math.max(1, Math.round((size * blur) / sx)),
      ry = Math.max(1, Math.round((size * blur) / sz))
    for (let i = 0; i < 3; i++) {
      filterRows(this.bits, this.work, rx)
      filterRows(this.work, this.bits, ry)
    }
    const pixels = this.ctx.createImageData(size, size)
    for (let i = 0; i < this.bits.length; i++) {
      const at = i * 4
      pixels.data[at] = this.bits[i]
      pixels.data[at + 3] = 255
    }
    this.ctx.putImageData(pixels, 0, 0)
    this.texture.needsUpdate = true
  }
  dispose() {
    this.caster = undefined
    this.texture.dispose()
  }
}

function fillTriangles(xy: Float32Array, index: T.BufferAttribute | null, out: Uint8Array) {
  const m = index?.array,
    n = m ? m.length : xy.length / 2
  for (let i = 0; i + 2 < n; i += 3) {
    const a = (m ? m[i] : i) * 2,
      b = (m ? m[i + 1] : i + 1) * 2,
      c = (m ? m[i + 2] : i + 2) * 2
    const x = xy[a],
      y = xy[a + 1],
      bx = xy[b],
      by = xy[b + 1],
      cx = xy[c],
      cy = xy[c + 1]
    const x0 = Math.max(0, Math.ceil(Math.min(x, bx, cx))),
      x1 = Math.min(size - 1, Math.floor(Math.max(x, bx, cx)))
    if (x0 > x1) continue
    const y0 = Math.max(0, Math.ceil(Math.min(y, by, cy))),
      y1 = Math.min(size - 1, Math.floor(Math.max(y, by, cy)))
    if (y0 > y1) continue
    const u = bx - x,
      v = by - y,
      r = cx - x,
      s = cy - y
    const area = u * s - v * r
    if (Math.abs(area) < 1e-6) continue
    const inv = 1 / area
    for (let j = y0; j <= y1; j++) {
      const row = size * j
      for (let k = x0; k <= x1; k++) {
        if (out[row + k]) continue
        const t = (s * (k - x) - r * (j - y)) * inv
        if (t < 0 || t > 1) continue
        const w = (u * (j - y) - v * (k - x)) * inv
        if (w >= 0 && w + t <= 1) out[row + k] = 255
      }
    }
  }
}
// A separable box filter, transposing on each pass. Three repetitions
// approximate a soft Gaussian penumbra without relying on Canvas filters.
function filterRows(input: Uint8Array, output: Uint8Array, r: number) {
  const factor = 1 / (r * 2 + 1)
  for (let y = 0; y < size; y++) {
    const start = y * size
    let sum = 0
    for (let i = 0; i < r; i++) sum += input[start + i]
    for (let x = 0; x < size; x++) {
      if (x + r < size) sum += input[start + x + r]
      if (x > r) sum -= input[start + x - r - 1]
      output[x * size + y] = Math.round(sum * factor)
    }
  }
}
