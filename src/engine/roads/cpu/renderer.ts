import * as T from 'three'
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import axleData from '../../../data/axles.json'
import type { RoadOptions } from '../../../studio/drive'
import { faces, type Project } from '../../../studio/types'
import type { Prints } from '../../print'
import type { Vehicle } from '../../surfaces'
import type { Atmosphere } from '../atmosphere'
import { centre, circuit, naturalRoads, type Dynamics } from '../simulation'
import type { District } from '../world'
import { type Arena, SceneBuffer } from './mesh'
import { Device } from './device'
import type { Batch } from './passes'

export type DriveFrame = {
  world: District
  car: Vehicle
  project: Project
  sky: Atmosphere
  dynamics: Dynamics
  env: RoadOptions
  camera: T.PerspectiveCamera
}

const axles = axleData as Record<string, { front: number[]; rear: number[] }>
const vec3Bytes = 16 // clang's ext_vector_type(3) aligns like a float4
const hitBytes = 20
const maxPixels = 1_152_000

export class CpuRenderer {
  private output?: ImageData
  private readonly memory: Arena
  private world?: SceneBuffer
  private readonly fixedEnd: number
  private staticEnd = 0
  private params = 0
  private probe = 0
  private nextFace = 0
  private edge = 0
  private lastRoute = ''
  private images = ''
  private frameBase = 0
  private readonly frameState = new Float32Array(522 + 64 * 8)

  static async createSyncRenderer() {
    return CpuRenderer.create(true)
  }
  static async create(synchronous = false) {
    const loader = new T.TextureLoader()
    const ready = Device.create(synchronous)
    const [diffuse, normal] = await Promise.all([
      loader.loadAsync('./roads/surface/diff.jpg'),
      loader.loadAsync('./roads/surface/nor_gl.jpg'),
      MeshoptSimplifier.ready,
      ready,
    ]).catch((err) => {
      ready.then(
        (device) => device.dispose(),
        () => {},
      )
      throw err
    })
    const device = await ready
    try {
      return new CpuRenderer(device, diffuse, normal)
    } catch (err) {
      device.dispose()
      throw err
    } finally {
      diffuse.dispose()
      normal.dispose()
    }
  }
  private constructor(
    private readonly device: Device,
    diffuse: T.Texture,
    normal: T.Texture,
  ) {
    const memory = device.memory
    this.memory = memory
    memory.upload(7, diffuse, 1536)
    memory.upload(8, normal, 1024)
    memory.upload(9, diffuse, 256)
    memory.upload(10, normal, 256)
    this.params = memory.allocate(this.frameState.byteLength)
    this.fixedEnd = memory.next
  }

  load(world: District, car: Vehicle) {
    const memory = this.memory
    memory.next = this.fixedEnd
    this.world = new SceneBuffer(memory, world, car, this.device.count)
    this.staticEnd = memory.next
    this.images = ''
    this.edge = 0
  }
  private layers(prints: Prints) {
    const textures = [...faces.map((face) => prints.textures[face]), prints.skin]
    const signature = textures.map((t) => t.version).join(',') + (prints.skin.image ? '+' : '-')
    if (signature === this.images) return
    this.memory.next = this.staticEnd
    textures.forEach((texture, id) => this.memory.upload(id, texture, 4096))
    this.images = signature
    this.frameBase = this.memory.next
    this.edge = 0
  }

  // The first 72 floats describe the camera, atmosphere, vehicle and controls.
  // Eight point lights follow, then a metre-spaced sample of the exact, periodic
  // road centreline. All vectors and lamp colours are linear, in world space.
  private parameters(
    { sky, dynamics: d, car, project, env, camera }: DriveFrame,
    world: SceneBuffer,
    aperture: number,
  ) {
    const f = this.frameState
    const m = camera.matrixWorld.elements,
      projection = camera.projectionMatrix.elements
    const studio = env.route === 'studio',
      night = env.time === 'night'
    const heading = studio ? 0 : d.heading
    f.set([
      m[12],
      m[13],
      m[14],
      m[0],
      m[1],
      m[2],
      m[4],
      m[5],
      m[6],
      -m[8],
      -m[9],
      -m[10],
      1 / projection[0],
      1 / projection[5],
      2 ** env.exposure * (night ? 1.08 : 1),
      env.wetness,
      +(env.weather === 'rain'),
      +night,
      +naturalRoads.has(env.route),
      +studio,
      d.time,
      studio ? 0 : d.speed,
      Math.cos(heading),
      Math.sin(heading),
      studio ? 0 : d.offset,
      d.s % circuit,
      car.car.length,
      car.car.width,
      car.car.height,
      +d.brake,
      +env.lights,
      env.intensity,
      project.skin?.carId === project.carId ? project.skin.opacity : 0,
    ])
    const write = (index: number, c: T.Color, intensity = 1) => {
      f[index] = c.r * intensity
      f[index + 1] = c.g * intensity
      f[index + 2] = c.b * intensity
    }
    sky.u.sunPos.value.toArray(f, 33)
    write(36, sky.sun.color, sky.sun.intensity)
    write(39, sky.fill.color, sky.fill.intensity)
    write(42, sky.fill.groundColor, sky.fill.intensity)
    write(45, sky.u.horizon.value)
    write(48, sky.u.highSky.value)
    write(51, sky.fog.color)
    write(54, sky.u.keyLight.value)
    f[57] = sky.u.cover.value
    f[58] = sky.fog.density
    f[59] = +(env.time === 'dawn')
    const data = axles[car.car.id]
    for (let i = 0; i < 2; i++) {
      const wheel = data?.[i ? 'rear' : 'front']
      f.set(
        [
          wheel?.[0] ?? car.car.length * (i ? 0.3 : -0.32),
          Math.abs(wheel?.[2] ?? car.car.width * 0.42),
          wheel?.[3] ?? car.car.length * 0.071,
        ],
        60 + 3 * i,
      )
    }
    f[66] = +(env.route === 'alps')
    let n = 0
    for (const light of world.lights) {
      if (light.intensity <= 0 || light.distance <= 0 || n >= 8) continue
      const j = 72 + 8 * n++
      const pos = light.matrixWorld.elements
      f[j] = pos[12]
      f[j + 1] = pos[13]
      f[j + 2] = pos[14]
      f[j + 3] = 1 / light.distance ** 2
      write(j + 4, light.color, light.intensity)
    }
    f[68] = n
    f[69] = projection[8]
    f[70] = projection[9]
    f[71] = aperture
    f[521] = env.lights ? Math.min(64, world.lamps.length) : 0
    for (let i = 0; i < f[521]; i++) {
      const lamp = world.lamps[i]
      const matrix = lamp.matrixWorld.elements
      const slot = 522 + 8 * i
      f.set([matrix[12], matrix[13], matrix[14], lamp.scale.x], slot)
      write(slot + 4, lamp.material.color)
      f[slot + 7] = lamp.visible ? lamp.material.opacity : 0
    }
    if (this.lastRoute !== env.route) {
      for (let i = 0; i <= circuit; i++) f[136 + i] = centre(env.route, i)
      this.lastRoute = env.route
    }
    new Float32Array(this.memory.buffer, this.params, f.length).set(f)
  }

  async render(
    ctx: CanvasRenderingContext2D,
    frame: DriveFrame,
    prints: Prints,
    sharp: boolean,
    refresh: boolean,
  ) {
    for (const batches of this.commands(ctx, frame, prints, sharp, refresh)) await this.device.run(batches)
  }
  renderSync(
    ctx: CanvasRenderingContext2D,
    frame: DriveFrame,
    prints: Prints,
    sharp: boolean,
    refresh: boolean,
  ) {
    for (const batches of this.commands(ctx, frame, prints, sharp, refresh)) this.device.runSync(batches)
  }
  private *commands(
    ctx: CanvasRenderingContext2D,
    frame: DriveFrame,
    prints: Prints,
    sharp: boolean,
    refresh: boolean,
  ) {
    const world = this.world
    if (!world) return
    const { width: w, height: h } = ctx.canvas
    if (!w || !h) return
    const memory = this.memory,
      env = frame.env
    this.layers(prints)
    world.sync()
    const blur = env.backgroundBlur ?? 0.32
    const aperture = sharp ? Math.min(14, Math.max(w, h) * 0.0048 * Math.max(0, Math.min(blur, 1))) : 0
    const pad = 1 + Math.ceil(aperture)
    this.parameters(frame, world, aperture)
    memory.next = this.frameBase
    const detail = env.quality === 'high'
    const edge = sharp ? 176 : detail ? 96 : 72
    const updateAll = refresh || edge !== this.edge || sharp
    this.edge = edge
    this.probe = memory.allocate(5 * edge * edge * vec3Bytes)
    const wet = env.route === 'studio' || env.wetness > 0.115
    const scale = Math.min(sharp ? 0.46 : detail ? 0.39 : 0.31, (sharp ? 1024 : 424) / Math.max(w, h))
    const rw = wet ? Math.max(4, Math.round(w * scale)) : 0,
      rh = wet ? Math.max(4, Math.round(h * scale)) : 0
    const mirror = memory.allocate(rw * rh * vec3Bytes)
    const sun = env.route !== 'studio' && env.time !== 'night' && env.weather !== 'rain'
    const shadowSize = sun ? (sharp ? 512 : detail ? 256 : 176) : 0
    const shadow = memory.allocate(shadowSize * shadowSize * 4)
    const count = this.device.count
    const batchRows = Math.min(h, Math.floor(maxPixels / w))
    // The middle strips usually cover the vehicle and both layer buffers.
    // Give those lanes fewer rows during playback. Export strips are uniform.
    const bounds =
      sharp || count === 1
        ? Array.from({ length: count + 1 }, (_, i) => i / count)
        : count === 2
          ? [0, 0.54, 1]
          : count === 3
            ? [0, 0.4, 0.68, 1]
            : [0, 0.29, 0.535, 0.72, 1]
    const batches: Batch[] = world.scratch.map((scratch) => ({
      settings: [
        this.params,
        world.address,
        world.count,
        scratch,
        this.probe,
        edge,
        mirror,
        rw,
        rh,
        +sharp,
        shadow,
        shadowSize,
      ],
      passes: [],
    }))
    const rows = Math.ceil(batchRows * Math.max(...bounds.slice(1).map((v, i) => v - bounds[i]))) + 2 * pad
    // The lowest strip usually contains the road and very little geometry,
    // so start the planar reflection on that lane while other lanes project
    // their eye triangles. No shading reads a partially rendered probe.
    const mirrorLane = count - 1
    const shadowLane = wet ? 0 : count - 1
    const work = batches.map((_, i) => ({
      pixels: memory.allocate(w * rows * 4),
      temp: memory.allocate(w * (aperture ? Math.max(3, rows) : 3) * 4),
      depth: memory.allocate(
        Math.max(
          2 * rows * w,
          i === mirrorLane ? rw * rh : 0,
          edge * edge,
          i === shadowLane ? shadowSize * shadowSize : 0,
        ) * hitBytes,
      ),
    }))

    // Render the plane reflection and local radiance probes concurrently. The
    // mirror pass intentionally uses only direct light, not the probe it races.
    if (wet)
      batches[mirrorLane].passes.push({
        camera: [rw, rh, 0, rh, work[mirrorLane].depth, 1],
        pixels: 0,
        temp: 0,
      })
    if (sun) {
      const lane = shadowLane
      batches[lane].passes.push({
        camera: [shadowSize, shadowSize, 0, shadowSize, work[lane].depth, 7],
        pixels: 0,
        temp: 0,
      })
    }
    const faceCount = updateAll ? 5 : detail ? 3 : 2
    if (updateAll) this.nextFace = 0
    for (let i = 0; i < faceCount; i++) {
      const lane = (i + (sun && wet ? 1 : 0)) % Math.max(1, count - (wet || sun ? 1 : 0))
      batches[lane].passes.push({
        camera: [edge, edge, 0, edge, work[lane].depth, 2 + (this.nextFace++ % 5)],
        pixels: 0,
        temp: 0,
      })
    }
    // ImageData cannot view a shared WebAssembly.Memory directly. Reuse a
    // bounded staging image for all stripes, including a 3840-pixel export.
    if (this.output?.width !== w || this.output.height !== batchRows)
      this.output = ctx.createImageData(w, batchRows)
    for (let top = 0; top < h; top += batchRows) {
      const height = Math.min(batchRows, h - top)
      const interleave = count > 1 && top === 0
      const visible = work.map(({ pixels, temp, depth }, i) => {
        const start = Math.round(height * bounds[i]),
          end = Math.round(height * bounds[i + 1])
        const y = Math.max(0, top + start - pad)
        const lines = Math.min(h, top + end + pad) - y
        if (top > 0) batches[i].passes = []
        if (end > start)
          batches[i].passes.push({
            camera: [w, h, y, lines, depth, 0],
            pixels,
            temp,
            phase: interleave ? 'depth' : undefined,
          })
        return {
          offset: w * 4 * start,
          source: pixels + (top + start - y) * w * 4,
          bytes: (end - start) * w * 4,
        }
      })
      yield batches
      if (interleave) {
        // Barrier between the shared reflection/shadow producers and the
        // consumers. Each lane retains its own depth buffer across this yield.
        for (const batch of batches) {
          const eye = batch.passes.at(-1)
          batch.passes = eye?.phase === 'depth' ? [{ ...eye, phase: 'shade' }] : []
        }
        yield batches
      }
      for (const { offset, source, bytes } of visible) {
        if (bytes) this.output.data.set(new Uint8ClampedArray(memory.buffer, source, bytes), offset)
      }
      ctx.putImageData(this.output, 0, top, 0, 0, w, height)
    }
  }
  dispose() {
    this.device.dispose()
    this.output = undefined
    this.world = undefined
  }
}
