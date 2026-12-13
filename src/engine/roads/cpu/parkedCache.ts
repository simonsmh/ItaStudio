import { faces } from '../../../studio/types'
import type { InkRegion, Prints } from '../../print'
import type { Arena, RasterApi } from './mesh'
import type { DriveFrame } from './renderer'
import { memoryLimit, MiB } from './quality'

// Keep print and weather editing off the geometry path. A full redraw remains
// authoritative for a changed lens, lighting, paint, skin or vehicle and at
// the end of a gesture. The cached UVs never replace the export renderer.
function fingerprint(frame: DriveFrame, prints: Prints) {
  const { camera, dynamics: d, env, project } = frame
  return JSON.stringify([
    camera.matrixWorld.elements,
    camera.projectionMatrix.elements,
    d.s,
    d.lateral,
    d.steer,
    env,
    project.carId,
    project.paint,
    project.skin,
    project.wheels,
    frame.car.wheelRevision,
    frame.car.wheelFinishRevision,
    prints.skin.version,
    prints.oppositeSkin.version,
  ])
}

const printBytes = 56 // PrintPixel in retouch.h
const maxPixels = 8_500_000 // 3840x2160 plus fractional DPR rounding

export class ParkedCache {
  readonly pixels: number
  private readonly motion: number
  private readonly mask: number
  private readonly samples: number
  private readonly dirty: number
  private readonly capacity: number
  private readonly key: string
  private readonly versions: number[]
  private readonly width: number
  private readonly height: number
  private readonly car: DriveFrame['car']
  private readonly geometryRevision: number
  private readonly finishRevision: number
  private lastTime = Number.NaN

  static create(memory: Arena, canvas: HTMLCanvasElement, frame: DriveFrame, prints: Prints) {
    const count = canvas.width * canvas.height
    if (!count || count > maxPixels || frame.camera.view?.enabled) return
    const rain = frame.env.weather === 'rain' && frame.env.route !== 'studio'
    const remaining = memoryLimit() - memory.next - count * (rain ? 10 : 4) - 16 * MiB
    if (remaining <= 0) return
    // Keep a bounded cache. Do not jeopardize the full still on a device
    // near its wasm32 linear memory limit.
    const before = memory.next
    try {
      return new ParkedCache(memory, canvas, frame, prints, rain, remaining)
    } catch (error) {
      memory.next = before
      if (!(error instanceof RangeError)) throw error
    }
  }
  private constructor(
    private readonly memory: Arena,
    private readonly canvas: HTMLCanvasElement,
    frame: DriveFrame,
    prints: Prints,
    rain: boolean,
    remaining: number,
  ) {
    this.car = frame.car
    this.geometryRevision = frame.car.wheelRevision
    this.finishRevision = frame.car.wheelFinishRevision
    this.width = canvas.width
    this.height = canvas.height
    const count = this.width * this.height
    this.pixels = memory.allocate(count * 4)
    this.motion = rain ? memory.allocate(count * 4) : 0
    this.mask = rain ? memory.allocate(count * 2) : 0
    this.dirty = memory.allocate(4 * Int32Array.BYTES_PER_ELEMENT)
    // Keep the weather plate viable even if a magnified panel would exceed
    // the available UV cache. Overflow only disables the fast decal path.
    const samples = count > 4_194_304 ? 1_800_000 : 900_000
    this.capacity = Math.min(count, samples, Math.floor(remaining / printBytes))
    this.samples = memory.allocate(this.capacity * printBytes)
    this.key = fingerprint(frame, prints)
    this.versions = faces.map((face) => prints.textures[face].version)
  }
  capture(first: number, end: number): Parameters<RasterApi['capture']> {
    return [this.samples, this.capacity, this.mask, first, end]
  }
  store(offset: number, source: number, bytes: number) {
    new Uint8Array(this.memory.buffer).copyWithin(this.pixels + offset, source, source + bytes)
    if (offset + bytes === this.width * this.height * 4) this.memory.api.settle(this.pixels)
  }
  private matches(ctx: CanvasRenderingContext2D) {
    return (
      this.canvas === ctx.canvas &&
      this.width === this.canvas.width &&
      this.height === this.canvas.height &&
      this.car.wheelRevision === this.geometryRevision &&
      this.car.wheelFinishRevision === this.finishRevision
    )
  }
  private display(ctx: CanvasRenderingContext2D, address: number, bounds?: Int32Array) {
    // The editor runs on the unshared synchronous device. Recreate the view
    // here, as a subsequent decal upload may have grown WebAssembly.Memory.
    const data = new Uint8ClampedArray(this.memory.buffer, address, this.width * this.height * 4)
    const image = new ImageData(data, this.width, this.height)
    if (!bounds) ctx.putImageData(image, 0, 0)
    else if (bounds[2] && bounds[3])
      ctx.putImageData(image, 0, 0, bounds[0], bounds[1], bounds[2], bounds[3])
  }
  animateRain(ctx: CanvasRenderingContext2D, time: number) {
    if (!this.mask || !this.matches(ctx) || !Number.isFinite(time) || time === this.lastTime) return false
    this.memory.api.animateRain(this.pixels, this.motion, this.mask, time)
    this.lastTime = time
    this.display(ctx, this.motion)
    return true
  }
  show(ctx: CanvasRenderingContext2D, time: number) {
    this.lastTime = Number.NaN
    if (!this.animateRain(ctx, time)) this.display(ctx, this.pixels)
  }
  // Match the native bilinear lookup, including its one-texel edge taps.
  // Only these rows are read back from the canvas, and only the matching
  // projected pixels are evaluated by the software shader.
  private uploadRegion(index: number, canvas: HTMLCanvasElement, rect: InkRegion) {
    const { width, height } = canvas
    const [u, v, um, vm] = rect.union
    const x = Math.max(0, Math.floor(u * width) - 3)
    const y = Math.max(0, Math.floor(v * height) - 3)
    const w = Math.min(width, Math.ceil(um * width) + 3) - x
    const h = Math.min(height, Math.ceil(vm * height) + 3) - y
    if (w <= 0 || h <= 0) return 0
    const texels = canvas.getContext('2d')!.getImageData(x, y, w, h).data
    const stride = width * 4,
      row = w * 4
    const address = this.memory.allocate(stride * height)
    const region = this.memory.allocate(12 * 4)
    const out = new Uint8Array(this.memory.buffer, address, stride * height)
    if (row === stride) out.set(texels, y * stride)
    else
      for (let j = 0; j < h; j++) out.set(texels.subarray(j * row, (j + 1) * row), (y + j) * stride + x * 4)
    this.memory.api.texture(index, address, width, height)
    const data = new Float32Array(this.memory.buffer, region, 12)
    data.set(rect.union)
    data.set(rect.original, 4)
    data.set(rect.current, 8)
    return region
  }
  redrawPrints(ctx: CanvasRenderingContext2D, frame: DriveFrame, prints: Prints) {
    if (!this.matches(ctx) || this.key !== fingerprint(frame, prints)) return false
    const end = this.memory.next
    try {
      const { api } = this.memory
      let changed = 0
      faces.forEach((face, i) => {
        if (prints.textures[face].version !== this.versions[i]) changed |= 1 << i
      })
      if (!changed) return false
      const rect = prints.region
      const index = rect ? faces.indexOf(rect.face) : -1
      if (rect && changed === 1 << index && api.reprintRegion) {
        const region = this.uploadRegion(index, prints.textures[rect.face].image, rect)
        if (!region) {
          this.versions[index] = prints.textures[rect.face].version
          return true
        }
        if (!api.reprintRegion(this.pixels, changed, this.motion, this.dirty, this.width, region))
          return false
      } else {
        faces.forEach((face, i) => {
          if (changed & (1 << i)) this.memory.upload(i, prints.textures[face], 4096)
        })
        if (!api.reprint(this.pixels, changed, this.motion, this.dirty, this.width)) return false
      }
      faces.forEach((face, i) => (this.versions[i] = prints.textures[face].version))
      // Include the old and new decal footprints. A new weather sample starts
      // from the corrected clean image, never from the previous rain layer.
      this.display(ctx, this.motion || this.pixels, new Int32Array(this.memory.buffer, this.dirty, 4))
      return true
    } finally {
      // Draft maps are disposable. Each upload is read synchronously and the
      // next full render restores the authoritative texture table.
      this.memory.next = end
    }
  }
}
