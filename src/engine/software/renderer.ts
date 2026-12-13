import * as T from 'three'
import { faces, type Project, type SurfacePoint, type CameraState } from '../../studio/types'
import { sceneInfo } from '../../data/scenes'
import type { Location } from '../location'
import type { Prints } from '../print'
import type { Vehicle } from '../surfaces'

interface Backend {
  memory: WebAssembly.Memory
  __heap_base: WebAssembly.Global
  texture(i: number, ptr: number, w: number, h: number): void
  probe(i: number, ptr: number, w: number): void
  state(params: number, mat: number): void
  frame(w: number, h: number, y: number, count: number, hits: number, mirror: number, fast: number): void
  project(vertices: number, count: number, matrix: number): void
  clear(): void
  draw(triangles: number, count: number): void
  pick(x: number, y: number, out: number): number
  render(rgba: number): void
  antialias(rgba: number, work: number): void
}
type Range = { offset: number; size: number }
const vertexSize = 56
class Memory {
  private area = new Map<string, Range>()
  private start: number
  constructor(private api: Backend) {
    this.start = Number(api.__heap_base.value)
  }
  get buffer() {
    return this.api.memory.buffer
  }
  offset(name: string) {
    return this.area.get(name)!.offset
  }
  allocate(name: string, bytes: number) {
    const old = this.area.get(name)
    if (old && old.size >= bytes) return old.offset
    this.area.delete(name)
    const size = Math.ceil(bytes / 64) * 64
    let offset = Math.ceil(this.start / 64) * 64
    for (const range of [...this.area.values()].sort((a, b) => a.offset - b.offset)) {
      if (offset + size <= range.offset) break
      offset = range.offset + range.size
    }
    const extra = offset + size - this.buffer.byteLength
    if (extra > 0) this.api.memory.grow(Math.ceil(extra / 65536))
    this.area.set(name, { offset, size })
    return offset
  }
  free(name: string) {
    this.area.delete(name)
  }
  floats(addr: number, count: number) {
    return new Float32Array(this.buffer, addr, count)
  }
}

function pixels(source: CanvasImageSource, width: number, height: number, max = 8192) {
  const factor = Math.min(1, max / Math.max(width, height))
  const w = Math.max(1, Math.round(width * factor)),
    h = Math.max(1, Math.round(height * factor))
  if (source instanceof HTMLCanvasElement && factor === 1)
    return source.getContext('2d')!.getImageData(0, 0, w, h)
  const copy = document.createElement('canvas')
  copy.width = w
  copy.height = h
  const ctx = copy.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, w, h)
  const result = ctx.getImageData(0, 0, w, h)
  copy.width = 1
  return result
}
const positiveHalf = Float32Array.from({ length: 65536 }, (_, n) =>
  n < 31744 ? T.DataUtils.fromHalfFloat(n) : 0,
)
type DrawPart = {
  mesh: T.Mesh
  mat: T.MeshStandardMaterial
  category: number
  start: number
  count: number
}
type Geometry = {
  vehicle: Vehicle
  vertices: number
  triangles: number
  vertexCount: number
  indexCount: number
  parts: DrawPart[]
  materials: number
  signature: string
}
type Light = { light: T.Sprite; texture: HTMLCanvasElement; color: string }

/** CPU rasterization of the Three scene. Uses tiled scan conversion for high-resolution stills. */
export class SoftwareRenderer {
  private ctx: CanvasRenderingContext2D
  private api!: Backend
  private mem!: Memory
  private textures = new Map<number, { texture: T.Texture; version: number }>()
  private probe?: T.Texture
  private mesh?: Geometry
  private current?: { w: number; h: number; key: string }
  private vp = new T.Matrix4()
  private lightTextures: Light[] = []
  readonly ready: Promise<void>
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    this.ready = fetch('./renderer.wasm').then(async (response) => {
      if (!response.ok) throw Error('无法读取本地渲染模块')
      const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
      this.api = instance.exports as unknown as Backend
      this.mem = new Memory(this.api)
      this.mem.allocate('params', 64 * 4)
      this.mem.allocate('matrix', 16 * 4)
      this.mem.allocate('pick', 8)
    })
  }
  private geometry(vehicle: Vehicle) {
    if (this.mesh?.vehicle === vehicle) return this.mesh
    this.current = undefined
    this.lightTextures = []
    for (const id of this.textures.keys())
      if (id >= 10) {
        this.textures.delete(id)
        this.mem.free('map' + id)
      }
    const parts: DrawPart[] = []
    let vertexCount = 0,
      indexCount = 0
    vehicle.group.updateMatrixWorld(true)
    vehicle.group.traverse((o) => {
      if (o instanceof T.Sprite) {
        const color = '#' + o.material.color.getHexString()
        const texture =
          this.lightTextures.find((v) => v.color === color)?.texture ?? document.createElement('canvas')
        if (texture.width !== 128) {
          texture.width = texture.height = 128
          const ctx = texture.getContext('2d')!
          ctx.drawImage(o.material.map!.image as HTMLCanvasElement, 0, 0)
          ctx.globalCompositeOperation = 'source-in'
          ctx.fillStyle = color
          ctx.fillRect(0, 0, 128, 128)
        }
        this.lightTextures.push({ light: o, color, texture })
      }
      if (!(o instanceof T.Mesh) || !o.geometry.attributes.position) return
      const g = o.geometry as T.BufferGeometry
      const pos = g.attributes.position
      const group = Array.isArray(o.material)
        ? g.groups
        : [{ materialIndex: 0, start: 0, count: g.index?.count ?? pos.count }]
      for (const slice of group) {
        const mat = Array.isArray(o.material) ? o.material[slice.materialIndex ?? 0] : o.material
        const category =
          mat === vehicle.paint
            ? 1
            : mat === vehicle.glass
              ? 2
              : mat === vehicle.led
                ? 3
                : mat === vehicle.tail
                  ? 4
                  : o.parent === vehicle.beams
                    ? 5
                    : 0
        parts.push({ mesh: o, mat, category, start: slice.start, count: slice.count })
        vertexCount += pos.count
        indexCount += slice.count - (slice.count % 3)
      }
    })
    const materials = this.mem.allocate('materials', parts.length * 48)
    const vertices = this.mem.allocate('vertices', vertexCount * vertexSize)
    const triangles = this.mem.allocate('triangles', indexCount * 4)
    const floats = this.mem.floats(vertices, vertexCount * 14)
    const words = new Uint32Array(this.mem.buffer, vertices, vertexCount * 14)
    const index = new Uint32Array(this.mem.buffer, triangles, indexCount)
    let v = 0,
      base = 0
    const p = new T.Vector3(),
      n = new T.Vector3()
    parts.forEach(({ mesh, start, count }, mat) => {
      const { attributes: a, index: idx } = mesh.geometry
      const normal = new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
      const addr = vertices + v * vertexSize
      for (let i = 0; i < a.position.count; i++, v++) {
        p.fromBufferAttribute(a.position, i).applyMatrix4(mesh.matrixWorld)
        if (a.normal) n.fromBufferAttribute(a.normal, i).applyNormalMatrix(normal)
        else n.set(0, 1, 0)
        const at = v * 14
        p.toArray(floats, at)
        n.toArray(floats, at + 3)
        floats[at + 6] = a.uv?.getX(i) ?? 0
        floats[at + 7] = parts[mat].mat.map?.flipY ? 1 - (a.uv?.getY(i) ?? 0) : (a.uv?.getY(i) ?? 0)
        floats[at + 8] = a.color?.getX(i) ?? 1
        floats[at + 9] = a._region?.getX(i) ?? 0
        words[at + 13] = mat
      }
      for (let i = 0; i < count - (count % 3); i++)
        index[base++] = addr + (idx ? idx.getX(start + i) : start + i) * vertexSize
    })
    this.mesh = { vehicle, vertexCount, vertices, triangles, indexCount, parts, materials, signature: '' }
    return this.mesh
  }
  private materials(g: Geometry) {
    g.parts.forEach(({ mat: m }, i) => {
      if (m.map && i < 500) this.texture(i + 10, m.map, 2048)
    })
    const data = this.mem.floats(g.materials, g.parts.length * 12)
    g.parts.forEach(({ mat: m, category }, i) => {
      const col = m.color || new T.Color(0xcac8cf)
      const amount = m.emissiveIntensity ?? 0
      const emit = m.emissive ?? new T.Color(0)
      data.set(
        [
          col.r,
          col.g,
          col.b,
          m.metalness ?? 0.12,
          m.roughness ?? 0.42,
          m.transparent ? m.opacity : 1,
          category,
          m.side === T.DoubleSide ? 1 : 0,
          emit.r * amount,
          emit.g * amount,
          emit.b * amount,
          m.map && i < 500 ? i + 10 : 0,
        ],
        i * 12,
      )
    })
  }
  private texture(id: number, texture: T.Texture, max: number) {
    const last = this.textures.get(id)
    if (last && last.texture === texture && last.version === texture.version) return
    const source = texture.image as HTMLCanvasElement | HTMLImageElement
    if (!source) return
    const { data, width, height } = pixels(source, source.width, source.height, max)
    const offset = this.mem.allocate('map' + id, width * height * 4)
    new Uint8ClampedArray(this.mem.buffer, offset, data.length).set(data)
    this.api.texture(id, offset, width, height)
    this.textures.set(id, { texture, version: texture.version })
  }
  private environment(t: T.Texture) {
    if (this.probe === t) return
    const { data, width } = t.image as { data: Uint16Array; width: number; height: number }
    const total = width * (width / 2)
    const offset = this.mem.allocate('probe', Math.ceil((total * 4) / 3) * 16)
    const space = this.mem.floats(offset, Math.ceil((total * 4) / 3) * 4)
    // Match the row order after WebGL uploads. RGBE and imported image probes
    // start at the sky, whereas the generated neon probe is already bottom-up.
    const stride = width * 4
    for (let y = 0; y < width / 2; y++) {
      const from = (t.flipY ? width / 2 - 1 - y : y) * stride
      const to = y * stride
      for (let i = 0; i < stride; i++) space[to + i] = Math.min(positiveHalf[data[from + i]], 16)
    }
    let start = 0,
      w = width
    this.api.probe(0, offset, w)
    for (let i = 1; i <= 4; i++) {
      const next = start + w * w * 2,
        n = w >> 1
      for (let y = 0; y < n / 2; y++)
        for (let x = 0; x < n; x++) {
          const idx = start + (y * w + x) * 8,
            to = next + (y * n + x) * 4
          for (let c = 0; c < 3; c++)
            space[to + c] =
              (space[idx + c] + space[idx + 4 + c] + space[idx + w * 4 + c] + space[idx + w * 4 + 4 + c]) *
              0.25
        }
      w = n
      start = next
      this.api.probe(i, offset + start * 4, w)
    }
    this.probe = t
  }
  private bind(
    camera: T.PerspectiveCamera,
    location: Location,
    p: Project,
    state: CameraState,
    g: Geometry,
  ) {
    const cfg = this.mem.offset('params')
    const a = this.mem.floats(cfg, 64)
    const s = sceneInfo(p.scene.scene, p)
    const u = location.uniforms
    const lights = (l: T.Light) => l.color.clone().multiplyScalar(l.intensity).toArray()
    a.set(camera.position.toArray())
    a.set(location.primary.position.clone().normalize().toArray(), 3)
    a.set(location.primary.color.toArray(), 6)
    a.set(
      [
        g.vehicle.car.length,
        Math.pow(2, p.scene.exposure),
        p.scene.wetness,
        u.yaw.value,
        u.urban.value,
        state.pitch,
        Math.sin(state.angle - 0.704),
        state.zoom,
        u.panoLift.value,
        u.climate.value,
        u.autoExposure.value,
        +p.scene.lights,
        u.dims.value.y,
      ],
      9,
    )
    a.set(u.shadows.value.toArray(), 22)
    a.set(u.tires.value.toArray(), 25)
    a.set(
      [
        p.scene.intensity,
        camera.parent instanceof T.Scene
          ? camera.parent.environmentIntensity
          : location.primary.parent instanceof T.Scene
            ? location.primary.parent.environmentIntensity
            : 1,
        p.paint.finish === 'gloss' ? 0 : p.paint.finish === 'satin' ? 1 : 2,
        p.paint.coat,
        g.vehicle.params.skinStrength.value,
        +(s.time === 'night'),
        +(p.scene.weather === 'sun'),
      ],
      28,
    )
    a[35] = u.horizon.value
    a.set(lights(location.fill), 36)
    a.set(lights(location.rim), 39)
    a.set(lights(location.hemi), 42)
    a.set(location.hemi.groundColor.clone().multiplyScalar(location.hemi.intensity).toArray(), 45)
    const fromClip = new T.Matrix4().multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    const ray = (x: number, y: number) =>
      new T.Vector3(x, y, 0.95).applyMatrix4(fromClip).sub(camera.position)
    const origin = ray(-1, 1)
    a.set(origin.toArray(), 48)
    a.set(ray(1, 1).sub(origin).toArray(), 51)
    a.set(ray(-1, -1).sub(origin).toArray(), 54)
    a[57] = location.primary.intensity
    a[58] = p.scene.backgroundBlur ?? 0
    a.set(location.sunMask.transform.toArray(), 59)
    a[63] = location.uniforms.frameShift.value.x
    this.api.state(cfg, g.materials)
    const matrix = this.mem.offset('matrix')
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.vp.toArray(this.mem.floats(matrix, 16))
  }
  private draw(g: Geometry, w: number, h: number, mirror: boolean, fast: boolean, dirty: boolean) {
    const api = this.api,
      heap = this.mem
    const rows = Math.min(h, Math.floor(3700000 / w))
    const output = heap.allocate(mirror ? 'mirror' : 'image', w * rows * 4)
    const hits = heap.allocate('hits', w * rows * 32)
    const work = heap.allocate('antialias', w * 4 * 3)
    const matrix = heap.offset('matrix')
    for (let y = 0; y < h; y += rows) {
      const count = Math.min(rows, h - y)
      api.frame(w, h, y, count, hits, +mirror, +fast)
      if (dirty || h !== rows) {
        api.clear()
        if (!y) api.project(g.vertices, g.vertexCount, matrix)
        api.draw(g.triangles, g.indexCount / 3)
      }
      api.render(output)
      if (!mirror && !fast) api.antialias(output, work)
      if (mirror) api.texture(8, output, w, h)
      else {
        const pixels = new Uint8ClampedArray(heap.buffer, output, w * count * 4)
        this.ctx.putImageData(new ImageData(pixels, w, count), 0, y)
      }
    }
  }
  render(
    vehicle: Vehicle,
    p: Project,
    camera: T.PerspectiveCamera,
    location: Location,
    state: CameraState,
    prints: Prints,
    w: number,
    h: number,
    fast: boolean,
  ) {
    if (!location.media) return
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    const g = this.geometry(vehicle)
    this.materials(g)
    faces.forEach((face, i) => this.texture(i, prints.textures[face], 8192))
    if (p.skin?.carId === p.carId) this.texture(6, prints.skin, 8192)
    this.texture(7, location.media.photo, 6144)
    if (p.scene.scene === 'neon') this.texture(9, location.media.photo, 890)
    if (p.scene.backgroundBlur || p.scene.scene === 'neon') {
      const neon = p.scene.scene === 'neon'
      this.texture(510, location.media.photo, neon ? 690 : 1600)
      this.texture(511, location.media.photo, neon ? 112 : 216)
    }
    if (location.uniforms.shadows.value.z > 0) this.texture(512, location.sunMask.texture, 1024)
    this.environment(location.media.probe)
    this.bind(camera, location, p, state, g)
    const key = w + ':' + h + ':' + this.vp.elements.join(',')
    let dirty = this.current?.key !== key || w * h > 3700000
    if (!fast && p.scene.wetness > 0.005 && state.pitch < 1.1) {
      const mw = Math.min(880, Math.round(w * 0.61))
      const mh = Math.min(1450, Math.round((mw * h) / w))
      this.draw(g, mw, mh, true, true, true)
      dirty = true
    } else this.api.texture(8, 0, 1, 1)
    this.draw(g, w, h, false, fast, dirty)
    this.current = w * h > 3700000 ? undefined : { w, h, key }
    if (p.scene.lights && this.lightTextures.length) {
      const ctx = this.ctx
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      for (const { light, texture } of this.lightTextures) {
        const pos = light.getWorldPosition(new T.Vector3())
        const vec = camera.position.clone().sub(pos)
        if (vec.x > -0.05 || vec.z * pos.z < -2.4) continue
        const radius = (light.scale.x * h * camera.projectionMatrix.elements[5]) / (4 * vec.length())
        const screen = pos.project(camera)
        ctx.globalAlpha = light.material.opacity
        ctx.drawImage(
          texture,
          (0.5 + 0.5 * screen.x) * w - radius,
          (0.5 - 0.5 * screen.y) * h - radius,
          radius * 2,
          radius * 2,
        )
      }
      ctx.restore()
    }
  }
  pick(x: number, y: number): SurfacePoint | null {
    if (!this.current) return null
    const point = this.mem.offset('pick')
    const face = this.api.pick(Math.floor(x * this.current.w), Math.floor(y * this.current.h), point)
    if (face < 0) return null
    const uv = this.mem.floats(point, 2)
    return { face: faces[face], x: uv[0], y: uv[1] }
  }
  dispose() {
    this.mesh = undefined
    this.probe = undefined
    this.lightTextures = []
    this.textures.clear()
  }
}
