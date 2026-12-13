import * as T from 'three'
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import type { Vehicle } from '../../surfaces'
import type { District } from '../world'

// Byte offsets are pointers in the linear wasm32 address space. A single
// growable arena serves one district/vehicle pair. Never retain a typed view
// across an allocation, because memory.grow detaches the previous buffer.
export type RasterApi = {
  readonly memory: WebAssembly.Memory
  readonly __heap_base: WebAssembly.Global
  texture(slot: number, data: number, width: number, height: number): void
  mesh(
    part: number,
    vertices: number,
    triangles: number,
    count: number,
    lod: number,
    previewCount: number,
    clusters: number,
  ): void
  state(
    params: number,
    parts: number,
    count: number,
    scratch: number,
    probe: number,
    edge: number,
    mirror: number,
    width: number,
    height: number,
    sharp: number,
    shadow: number,
    shadowSize: number,
  ): void
  camera(width: number, height: number, y: number, rows: number, zBuffer: number, pass: number): void
  retain(address: number, reuse: number): void
  capture(samples: number, capacity: number, mask: number, y: number, end: number): void
  animateRain(source: number, target: number, mask: number, time: number): void
  reprint(target: number, faces: number, present: number, dirty: number, width: number): number
  reprintRegion(
    target: number,
    faces: number,
    present: number,
    dirty: number,
    width: number,
    region: number,
  ): number
  settle(target: number): void
  draw(): void
  resolve(target: number): void
  film(target: number, temporary: number): void
  antialias(target: number, scratch: number): void
  triangles(): number
  chunks(): number
}

export class Arena {
  next = 0
  constructor(readonly api: RasterApi) {
    this.reset()
  }
  reset() {
    this.next = this.api.__heap_base.value
  }
  get buffer() {
    return this.api.memory.buffer
  }
  allocate(size: number) {
    const addr = Math.ceil(this.next / 16) * 16
    this.next = addr + size
    if (this.next > this.buffer.byteLength) {
      const extra = Math.max(64, Math.ceil((this.next - this.buffer.byteLength) / 65536))
      this.api.memory.grow(extra)
    }
    return addr
  }
  upload(slot: number, texture: T.Texture, max: number) {
    const image = texture.image as HTMLCanvasElement | HTMLImageElement | ImageBitmap | null
    if (!image?.width || !image.height) {
      this.api.texture(slot, 0, 0, 0)
      return false
    }
    const scale = Math.min(1, max / Math.max(image.width, image.height))
    const width = Math.max(1, Math.round(image.width * scale)),
      height = Math.max(1, Math.round(image.height * scale))
    let source: HTMLCanvasElement
    if (image instanceof HTMLCanvasElement && scale === 1) source = image
    else {
      source = document.createElement('canvas')
      source.width = width
      source.height = height
      const ctx = source.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(image, 0, 0, width, height)
    }
    const ctx = source.getContext('2d')!
    const address = this.allocate(width * height * 4)
    const target = new Uint8Array(this.buffer, address, width * height * 4)
    // Bound the transient canvas readback for 8K vinyl and skin imports.
    const rows = Math.max(1, Math.floor(2_097_152 / width))
    for (let y = 0; y < height; y += rows)
      target.set(ctx.getImageData(0, y, width, Math.min(rows, height - y)).data, y * width * 4)
    this.api.texture(slot, address, width, height)
    if (source !== image) source.width = source.height = 1
    return true
  }
}

const partWords = 44,
  vertexWords = 12,
  clusterSize = 64,
  clusterBytes = 32
// Keep in sync with the flags and size assertions at the top of raster.c.
const CAR = 1,
  BODY = 2,
  GLASS = 4,
  LAMP = 8,
  UNLIT = 16,
  TRANSLUCENT = 32,
  DOUBLE = 64,
  BACK = 128,
  TILE = 256,
  HALO = 512,
  SEA = 1024,
  RIDGE = 2048,
  CUTOUT = 4096,
  ARCH = 8192,
  SKYLINE = 16384,
  WHEEL = 32768,
  RIVER = 65536,
  PROBE_ONLY = 131072,
  CEILING = 262144

type Part = {
  mesh: T.Mesh
  material: T.MeshPhysicalMaterial
  start: number
  count: number
  flags: number
  map: number
}
type PackedMesh = { indices: Uint32Array; lod?: Uint32Array; source: Uint32Array }
const cache = new WeakMap<T.BufferGeometry, PackedMesh>()

// Only simplify the preview index stream. The full mesh and all corresponding
// original normals, UVs and print region IDs remain available for stills.
function pack(part: Part) {
  const g = part.mesh.geometry
  const exclusive = part.start === 0 && part.count === (g.index?.count ?? g.attributes.position.count)
  const known = exclusive ? cache.get(g) : undefined
  if (known) return known
  const position = g.attributes.position
  const seen = new Uint32Array(position.count)
  const order = new Uint32Array(Math.min(position.count, part.count))
  const indices = new Uint32Array(part.count)
  let n = 0
  for (let i = 0; i < part.count; i++) {
    const src = g.index ? g.index.getX(part.start + i) : part.start + i
    if (!seen[src]) {
      order[n] = src
      seen[src] = ++n
    }
    indices[i] = seen[src] - 1
  }
  const result: PackedMesh = { indices, source: order.subarray(0, n) }
  if (part.flags & CAR && !(part.flags & LAMP) && indices.length > 1080 && MeshoptSimplifier.supported) {
    const points = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) {
      const j = order[i]
      points[3 * i] = position.getX(j)
      points[3 * i + 1] = position.getY(j)
      points[3 * i + 2] = position.getZ(j)
    }
    const paint = part.flags & (BODY | GLASS)
    const fraction = paint ? 0.115 : indices.length < 4200 ? 0.21 : part.flags & WHEEL ? 0.047 : 0.041
    const [simplified] = MeshoptSimplifier.simplify(
      indices,
      points,
      3,
      3 * Math.floor((indices.length / 3) * fraction),
      paint ? 0.00155 : 0.0062,
      ['Permissive'],
    )
    if (simplified.length && simplified.length < indices.length * 0.92) result.lod = simplified
  }
  if (exclusive) cache.set(g, result)
  return result
}

function uploadMesh(mem: Arena, partAddress: number, part: Part) {
  const { indices, lod, source } = pack(part)
  const { attributes: a } = part.mesh.geometry
  const count = source.length
  const vertexAddress = mem.allocate(count * vertexWords * 4)
  const vertices = new Float32Array(mem.buffer, vertexAddress, count * vertexWords)
  const color = a.color,
    level = a.lightLevel ?? a.ridge ?? a._region
  const flipY = part.material.map?.flipY
  for (let i = 0; i < count; i++) {
    const j = source[i],
      k = vertexWords * i
    vertices[k] = a.position.getX(j)
    vertices[k + 1] = a.position.getY(j)
    vertices[k + 2] = a.position.getZ(j)
    vertices[k + 3] = a.normal?.getX(j) ?? 0
    vertices[k + 4] = a.normal?.getY(j) ?? 1
    vertices[k + 5] = a.normal?.getZ(j) ?? 0
    vertices[k + 6] = a.uv?.getX(j) ?? 0
    vertices[k + 7] = flipY ? 1 - (a.uv?.getY(j) ?? 0) : (a.uv?.getY(j) ?? 0)
    if (part.flags & CAR && !(part.flags & WHEEL && part.material.vertexColors)) {
      const shadow = 0.4 + 0.6 * (color?.getX(j) ?? 1)
      // The paint's AO is monochrome. Reuse G/B for the artist's UV set,
      // leaving the vertex stride unchanged even for dual-layout projects.
      vertices[k + 8] = shadow
      vertices[k + 9] = part.flags & BODY ? (a._nativeuv?.getX(j) ?? 0) : shadow
      vertices[k + 10] = part.flags & BODY ? (a._nativeuv?.getY(j) ?? 0) : shadow
    } else {
      vertices[k + 8] = color?.getX(j) ?? 1
      vertices[k + 9] = color?.getY(j) ?? 1
      vertices[k + 10] = color?.getZ(j) ?? 1
    }
    vertices[k + 11] = level?.getX(j) ?? 0
  }
  const triangles = mem.allocate(indices.byteLength)
  new Uint32Array(mem.buffer, triangles, indices.length).set(indices)
  let preview = 0
  if (lod) {
    preview = mem.allocate(lod.byteLength)
    new Uint32Array(mem.buffer, preview, lod.length).set(lod)
  }
  const n = indices.length / 3,
    m = (lod?.length ?? 0) / 3
  const clusters = mem.allocate((Math.ceil(n / clusterSize) + Math.ceil(m / clusterSize)) * clusterBytes)
  mem.api.mesh(partAddress, vertexAddress, triangles, n, preview, m, clusters)
  return count
}

export class SceneBuffer {
  private readonly parts: Part[] = []
  readonly lights: T.PointLight[] = []
  readonly lamps: T.Sprite[] = []
  address = 0
  scratch: number[] = []
  private wheelRevision = -1
  private readonly mountedRig?: T.Object3D
  private readonly rebuildWheels: () => void
  private readonly normal = new T.Matrix3()
  constructor(
    private mem: Arena,
    world: District,
    readonly vehicle: Vehicle,
    lanes: number,
  ) {
    this.mountedRig = vehicle.group.children.find((child) => child.name === 'wheel-rig')
    let maps = new Map<T.Texture, number>()
    const wheel = (o: T.Mesh) => {
      // Accessory meshes can be nested below the actual rotating pivot.
      for (let node = o.parent; node && node !== vehicle.group; node = node.parent)
        if (/^(wheel|caliper)-/.test(node.name)) return true
      return false
    }
    const include = (o: T.Object3D, isCar: boolean, rotating = false) => {
      if (isCar && o instanceof T.Sprite) this.lamps.push(o)
      if (o instanceof T.PointLight) this.lights.push(o)
      if (!(o instanceof T.Mesh) || !o.visible) return
      const g = o.geometry as T.BufferGeometry
      if (!g.attributes.position) return
      const range = g.drawRange
      const size = g.index?.count ?? g.attributes.position.count
      const groups = Array.isArray(o.material) ? g.groups : [{ start: 0, count: size, materialIndex: 0 }]
      for (const group of groups) {
        const material = (
          Array.isArray(o.material) ? o.material[group.materialIndex ?? 0] : o.material
        ) as T.MeshPhysicalMaterial
        const start = Math.max(group.start, range.start)
        const end = Math.min(size, group.start + group.count, range.start + range.count)
        const count = 3 * Math.floor((end - start) / 3)
        if (!material || count < 3) continue
        let flags = isCar ? CAR : 0
        if (rotating) flags |= WHEEL
        if (material === vehicle.paint) flags |= BODY
        if (material === vehicle.glass) flags |= GLASS
        if (
          material === vehicle.led ||
          material === vehicle.tail ||
          (isCar && (o.parent === vehicle.beams || material.name === 'itastudio-projector'))
        )
          flags |= LAMP
        if (material instanceof T.MeshBasicMaterial) flags |= UNLIT
        if (material.side === T.DoubleSide) flags |= DOUBLE
        if (material.side === T.BackSide) flags |= BACK
        if (material.transparent && material.opacity < 0.999) flags |= TRANSLUCENT
        if (material.name === 'wind-sea' || o.name === 'wind-sea') flags |= SEA
        if (o.userData.studioLamp === true) flags |= PROBE_ONLY
        if (o.userData.venueCeiling === true) flags |= CEILING
        if (o.name === 'Light falloff') flags |= HALO
        if (o.name === 'Architecture' || o.name === 'Display windows') flags |= ARCH
        if (
          o.name === 'City at infinity' ||
          o.name === 'Financial district' ||
          o.name === 'River · reflected skyline'
        )
          flags |= SKYLINE
        if (o.name === 'Huangpu · water') flags |= RIVER | TRANSLUCENT
        if (material.name.startsWith('far-')) flags |= RIDGE
        const texture = material.map
        let map = 0
        if (texture) {
          if (!maps.has(texture) && maps.size < 500) {
            const slot = maps.size + 11
            const available = mem.upload(slot, texture, isCar ? 1536 : 3072)
            maps.set(texture, available ? slot : 0)
          }
          map = maps.get(texture) ?? 0
          if (map && (material.alphaTest || (material.transparent && material.opacity >= 0.999)))
            flags |= CUTOUT
          if (texture.wrapS === T.RepeatWrapping || texture.wrapT === T.RepeatWrapping) flags |= TILE
        }
        this.parts.push({ mesh: o, material, start, count, flags, map })
      }
    }
    // The nearest opaque bodywork can reject covered foliage alpha tests.
    vehicle.group.traverse((o) => {
      if (!(o instanceof T.Mesh) || !wheel(o)) include(o, true)
    })
    world.root.traverse((o) => include(o, false))
    const fixedCount = this.parts.length
    const fixedWords = fixedCount * partWords
    const fixedAddress = mem.allocate(fixedWords * 4)
    let max = 0
    this.parts.forEach((part, i) => {
      max = Math.max(max, uploadMesh(mem, fixedAddress + i * partWords * 4, part))
    })
    const scratchFor = (n: number) =>
      Array.from({ length: lanes }, () => {
        const ptr = mem.allocate(n * 16)
        new Uint32Array(mem.buffer, ptr, n * 4).fill(0)
        return ptr
      })
    const fixedScratch = scratchFor(max)
    const fixedMaps = maps
    const wheelBase = mem.next
    // The district, rigid car, atlas and projection buffers stay resident.
    // An actual topology change replaces only the wheel tail and copies the
    // small table of stable mesh descriptors to form a contiguous draw list.
    this.rebuildWheels = () => {
      mem.next = wheelBase
      this.parts.length = fixedCount
      maps = new Map(fixedMaps)
      vehicle.group.traverse((o) => {
        if (o instanceof T.Mesh && wheel(o)) include(o, true, true)
      })
      this.address = mem.allocate(this.parts.length * partWords * 4)
      new Uint32Array(mem.buffer, this.address, fixedWords).set(
        new Uint32Array(mem.buffer, fixedAddress, fixedWords),
      )
      let largest = 0
      for (let i = fixedCount; i < this.parts.length; i++)
        largest = Math.max(largest, uploadMesh(mem, this.address + i * partWords * 4, this.parts[i]))
      this.scratch = largest > max ? scratchFor(largest) : fixedScratch
      this.wheelRevision = vehicle.wheelRevision ?? 0
    }
    this.rebuildWheels()
  }
  matches(vehicle: Vehicle) {
    if (vehicle !== this.vehicle) return false
    if (this.wheelRevision === (vehicle.wheelRevision ?? 0)) return true
    // The parked rig splits geometry originally shared between the body and
    // wheels. Mounting OR removing the entire rig changes the fixed meshes.
    return this.mountedRig === vehicle.group.children.find((child) => child.name === 'wheel-rig')
  }
  syncWheels() {
    if (this.wheelRevision === (this.vehicle.wheelRevision ?? 0)) return false
    this.rebuildWheels()
    return true
  }
  get count() {
    return this.parts.length
  }
  sync() {
    const data = new Float32Array(this.mem.buffer, this.address, this.parts.length * partWords)
    const ints = new Uint32Array(this.mem.buffer, this.address, this.parts.length * partWords)
    for (let i = 0; i < this.parts.length; i++) {
      const { mesh, material: m, flags, map } = this.parts[i]
      const k = i * partWords
      let visible = m.visible
      for (let node: T.Object3D | null = mesh; node && visible; node = node.parent) visible = node.visible
      ints[k + 43] = +visible
      if (!visible) continue
      data.set(mesh.matrixWorld.elements, k)
      data.set(this.normal.getNormalMatrix(mesh.matrixWorld).elements, k + 16)
      const c = m.color,
        e = m.emissive,
        a = m.emissiveIntensity ?? 0
      data.set(
        [
          c?.r ?? 1,
          c?.g ?? 1,
          c?.b ?? 1,
          m.metalness ?? 0.1,
          m.roughness ?? 0.55,
          (e?.r ?? 0) * a,
          (e?.g ?? 0) * a,
          (e?.b ?? 0) * a,
          m.opacity,
          m.clearcoat ?? 0,
          m.alphaTest || 0.16,
        ],
        k + 25,
      )
      // Three.js reverses front-face winding on a negative world scale.
      // This matters e.g. for the genuinely mirrored Huangpu skyline.
      ints[k + 36] = mesh.matrixWorld.determinant() < 0 ? flags ^ BACK : flags
      ints[k + 37] = map
    }
  }
}
