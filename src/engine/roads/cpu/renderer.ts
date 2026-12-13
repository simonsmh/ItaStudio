import { skinChannel, nativeUVSide, skinOpacityOn } from '../../../studio/types'
import * as T from 'three'
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import axleData from '../../../data/axles.json'
import type { RoadOptions } from '../../../studio/drive'
import { faces, type Project } from '../../../studio/types'
import type { Prints } from '../../print'
import { isMultiSample, photoSource, writePhotoLens } from '../../photoFrame'
import type { Vehicle } from '../../surfaces'
import type { Atmosphere } from '../atmosphere'
import { writeGrade } from '../grading'
import { shutterOffset, writeShutter } from '../shutter'
import { aperturePixels, focusDistance } from '../optics'
import { opticalBlur, effectiveFocal } from '../exposure'
import { ceilingLimits } from '../roadShots'
import { surfaceId } from '../venueFloor'
import { centre, circuit, naturalRoads, type Dynamics } from '../simulation'
import { studioFloor, studioKey } from '../studioRig'
import type { District } from '../world'
import { type Arena, SceneBuffer } from './mesh'
import { Device } from './device'
import { ParkedCache } from './parkedCache'
import {
  batchPixels,
  batchRowsFor,
  frameFloats,
  gradeOffset,
  lightingBudget,
  mapLimit,
  memoryLimit,
  MiB,
} from './quality'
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
// Bound lens drift at the actual car, including the compensation from the
// tracking eye aiming at the same point as its suspension moves vertically.
function projected(f: Float32Array, x: number, y: number, z: number) {
  // The cache key must follow the sprung shell as well as the lens.
  // Transform a rest-pose corner by the inverse of the rigid panel frame.
  if (f[1105]) {
    const u = x - f[1102],
      v = y - f[1103],
      w = z - f[1104]
    x = f[1090] * u + f[1091] * v + f[1092] * w
    y = f[1094] * u + f[1095] * v + f[1096] * w
    z = f[1098] * u + f[1099] * v + f[1100] * w
  }
  const dx = x - f[0],
    dy = y - f[1],
    dz = z - f[2]
  const depth = dx * f[9] + dy * f[10] + dz * f[11]
  if (depth < 0.5) return
  return [
    (dx * f[3] + dy * f[4] + dz * f[5]) / (depth * f[12]),
    (dx * f[6] + dy * f[7] + dz * f[8]) / (depth * f[13]),
  ]
}

export class CpuRenderer {
  private output?: ImageData
  private readonly memory: Arena
  private world?: SceneBuffer
  private parked?: ParkedCache
  private readonly fixedEnd: number
  private staticEnd = 0
  private params = 0
  private probe = 0
  private nextFace = 0
  private edge = 0
  private lastRoute = ''
  private images = ''
  private frameBase = 0
  private readonly frameState = new Float32Array(frameFloats)
  private readonly retainedView = new Float32Array(frameFloats)
  private retainedKey = ''
  private lightingKey = ''
  private photoLens?: T.PerspectiveCamera
  reflected = false
  probeFaces = 0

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
      return new CpuRenderer(device, diffuse, normal, synchronous)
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
    private readonly editing: boolean,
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
    this.parked = undefined
    memory.next = this.fixedEnd
    this.world = new SceneBuffer(memory, world, car, this.device.count)
    this.resetGeometry()
  }
  private resetGeometry(wheelsOnly = false) {
    // Preserve the existing panel textures whenever the replacement wheels
    // fit before them. In particular, recolouring a rim never reads a canvas.
    if (!wheelsOnly || this.memory.next > this.staticEnd) {
      this.staticEnd = Math.ceil(this.memory.next / MiB) * MiB
      this.images = ''
    }
    this.edge = 0
    this.retainedKey = ''
    this.photoLens = undefined
    this.lightingKey = ''
  }
  private layers(prints: Prints) {
    const textures = [...faces.map((face) => prints.textures[face]), prints.skin, prints.oppositeSkin]
    const signature = textures.map((t) => (t.image ? t.version : '-')).join(',')
    if (signature === this.images) return
    this.memory.next = this.staticEnd
    const limit = mapLimit(
      textures.map((texture) => texture.image as HTMLCanvasElement | HTMLImageElement | null),
      this.staticEnd,
      this.editing ? 8192 : 4096,
    )
    // Slots 7–10 belong to the road. Scene materials occupy 11–510.
    textures.forEach((texture, id) => this.memory.upload(id === 7 ? 511 : id, texture, limit))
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
      project.skin?.carId === project.carId ? skinOpacityOn(project.skin, 'left') : 0,
    ])
    const write = (index: number, c: T.Color, intensity = 1) => {
      f[index] = c.r * intensity
      f[index + 1] = c.g * intensity
      f[index + 2] = c.b * intensity
    }
    sky.sunDirection.toArray(f, 33)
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
    f[66] = env.route === 'pass' ? 2 : +(env.route === 'alps')
    const quality = env.quality
    // The low two bits control mesh and material detail. A separate clarity
    // bit bypasses midpoint reconstruction without changing the selected LOD.
    const detail = this.editing ? 0 : quality === 'ultra' ? 2 : quality === 'high' ? 1 : 0
    f[67] = detail | (env.clarity ? 4 : 0)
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
    f[1034] = focusDistance(camera, car.car)
    const skin = project.skin?.carId === project.carId ? project.skin : undefined
    f[1035] = skinChannel(skin)
    f[1036] = nativeUVSide(skin)
    f[1037] = skinOpacityOn(skin, 'right')
    car.panelInverse.toArray(f, 1090)
    f[1106] = surfaceId(env.route)
    f[1107] = +(m[13] >= (ceilingLimits[env.route] ?? Infinity))
    f.set(car.pigment, 1046)
    f[1049] = quality === 'low' ? 0 : quality === 'adaptive' ? 1 : 2
    if (studio) {
      const floor = studioFloor(env.studio, night)
      f[1056] = floor.reflect
      f[1057] = floor.roughness
      f.set(floor.cove, 1058)
      f.set(floor.base, 1061)
      sky.rim.position.clone().normalize().toArray(f, 1064)
      write(1067, sky.rim.color, sky.rim.intensity)
    }
    writeGrade(f, env.grade, gradeOffset)
    writePhotoLens(f, camera)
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

  // Wheel rotation and road travel do not move the rigid shell relative to
  // this camera. Bound accumulated camera drift against the last *drawn*
  // shell, not against the previous tick. Never reuse a close-up or a still.
  private reuseView(key: string, width: number, height: number) {
    const f = this.frameState,
      v = this.retainedView
    if (key && this.retainedKey === key) {
      let reuse = true
      for (let i = 0; i < 8 && reuse; i++) {
        const x = f[26] * (i & 1 ? 0.5 : -0.5),
          y = i & 2 ? f[28] : 0,
          z = f[27] * (i & 4 ? 0.53 : -0.53)
        const a = projected(f, x, y, z),
          b = projected(v, x, y, z)
        reuse = !!a && !!b && Math.hypot((a[0] - b[0]) * width, (a[1] - b[1]) * height) < 0.72
      }
      if (reuse) return true
    }
    this.retainedView.set(f.subarray(0, 14))
    this.retainedView.set(f.subarray(1090, 1106), 1090)
    this.retainedKey = key
    return false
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
  animateRain(ctx: CanvasRenderingContext2D, time: number) {
    return this.parked?.animateRain(ctx, time) ?? false
  }
  redrawPrints(ctx: CanvasRenderingContext2D, frame: DriveFrame, prints: Prints) {
    if (!this.parked) return false
    const redrawn = this.parked.redrawPrints(ctx, frame, prints)
    if (redrawn) this.images = ''
    return redrawn
  }
  private *commands(
    ctx: CanvasRenderingContext2D,
    frame: DriveFrame,
    prints: Prints,
    sharp: boolean,
    refresh: boolean,
  ) {
    // Lazy first-time wheel binding splits faces out of the original GLB.
    // Later style changes leave the static geometry and all atlas data alone.
    if (this.world && !this.world.matches(frame.car)) this.load(frame.world, frame.car)
    const world = this.world
    if (!world) return
    const { width: w, height: h } = ctx.canvas
    if (!w || !h) return
    const memory = this.memory,
      env = frame.env
    this.parked = undefined
    if (world.syncWheels()) this.resetGeometry(true)
    this.layers(prints)
    world.sync()
    const blur = env.clarity
      ? 0
      : opticalBlur(
          env.backgroundBlur ?? 0.32,
          env.lens,
          focusDistance(frame.camera, frame.car.car),
          effectiveFocal(frame.camera),
        )
    // Keep the expensive disc bounded on moving software frames. The larger
    // source prefilter needs a two-pixel margin in addition to the AA row.
    const movingLens = !this.editing && (env.quality === 'high' || env.quality === 'ultra')
    const view = frame.camera.view
    const radius = aperturePixels(
      view?.enabled ? view.fullWidth : w,
      view?.enabled ? view.fullHeight : h,
      blur,
    )
    const aperture = sharp ? Math.min(16, radius) : movingLens ? Math.min(2, radius) : 0
    const margin = aperture ? 4 + Math.ceil(aperture) : 1
    const motion = writeShutter(
      this.frameState,
      shutterOffset,
      env,
      frame.dynamics,
      frame.camera,
      view?.enabled ? Math.max(view.fullWidth, view.fullHeight) : Math.max(w, h),
      !sharp && !movingLens,
      margin,
    )
    const pad = margin + motion
    this.parameters(frame, world, aperture)
    memory.next = this.frameBase
    const budget = lightingBudget(env.quality, sharp, memoryLimit() - this.frameBase)
    const detail = (this.frameState[67] & 3) > 0
    const edge = budget.edge
    const updateAll = refresh || edge !== this.edge || sharp
    this.edge = edge
    this.probe = memory.allocate(5 * edge * edge * vec3Bytes)
    const wet =
      env.route === 'studio'
        ? this.frameState[1056] > 0
        : env.wetness > 0.115 || env.route === 'garage' || env.route === 'showroom'
    // A cropped exposure samples the same complete reflection and the same
    // illumination in every tile, including wet normal displacements at seams.
    const photo = photoSource(frame.camera)
    const frameWidth = photo && view ? view.fullWidth : w
    const frameHeight = photo && view ? view.fullHeight : h
    const samePhoto = !!photo && photo === this.photoLens && !refresh
    this.photoLens = undefined
    const scale = Math.min(budget.scale, budget.limit / Math.max(frameWidth, frameHeight))
    const rw = wet ? Math.max(4, Math.round(frameWidth * scale)) : 0,
      rh = wet ? Math.max(4, Math.round(frameHeight * scale)) : 0
    const mirror = memory.allocate(rw * rh * vec3Bytes)
    const sun =
      env.route !== 'studio' &&
      env.route !== 'showroom' &&
      env.route !== 'garage' &&
      env.time !== 'night' &&
      env.weather !== 'rain'
    const shadowSize = sun ? budget.shadow : 0
    const shadow = memory.allocate(shadowSize * shadowSize * 4)
    const count = this.device.count
    const batchRows = batchRowsFor(w, h, detail && !sharp, memoryLimit() - memory.next)
    const retain = !sharp && w * h <= batchPixels && !frame.camera.view?.enabled
    // Only the part below the main camera horizon can be sampled by y=0.
    // Allow headroom for the wet normal displacement, filtering and roll.
    const f = this.frameState
    // An editor orbit changes the reflected eye but cannot move the sky,
    // light probe or sun occluders. Include the actual memory addresses so
    // a texture resize can never reuse overwritten indirect lighting.
    const lightingKey = this.editing
      ? JSON.stringify([
          env.route,
          env.route === 'studio' ? studioKey(env.studio) : '',
          this.probe,
          edge,
          shadow,
          shadowSize,
          ...f.subarray(14, 20),
          ...f.subarray(22, 60),
          ...f.subarray(68, 69),
          ...f.subarray(72, 136),
        ])
      : ''
    const fixedLighting = samePhoto || (this.editing && !refresh && this.lightingKey === lightingKey)
    this.lightingKey = ''
    const horizon = f[7] > 0.2 ? (1 + f[70] + (f[10] - Math.abs(f[4] * f[12])) / (f[7] * f[13])) / 2 : 0
    const mirrorStart = sharp
      ? 0
      : Math.max(0, Math.min(rh - 2, 8 * Math.floor((rh * (horizon - 0.14) - 2) / 8)))
    if (updateAll) this.retainedKey = ''
    const reuse = this.reuseView(
      retain ? [w, h, rw, rh, mirrorStart, shadowSize, this.frameBase, edge, f[69], f[70]].join(',') : '',
      w,
      h,
    )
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
      temp: memory.allocate(w * (aperture || motion ? Math.max(3, rows) : 3) * 4),
      depth: memory.allocate(
        Math.max(
          2 * rows * w,
          i === mirrorLane ? rw * rh : 0,
          edge * edge,
          i === shadowLane ? shadowSize * shadowSize : 0,
        ) * hitBytes,
      ),
      rigid: retain ? memory.allocate(2 * rows * w * hitBytes) : 0,
    }))

    // Render the plane reflection and local radiance probes concurrently. The
    // mirror pass intentionally uses only direct light, not the probe it races.
    this.reflected = wet && !samePhoto
    if (this.reflected)
      batches[mirrorLane].passes.push({
        camera: [rw, rh, mirrorStart, rh - mirrorStart, work[mirrorLane].depth, 1],
        rigid: retain ? [memory.allocate(rw * rh * hitBytes), +reuse] : undefined,
        pixels: 0,
        temp: 0,
      })
    if (sun && !fixedLighting) {
      const lane = shadowLane
      batches[lane].passes.push({
        camera: [shadowSize, shadowSize, 0, shadowSize, work[lane].depth, 7],
        pixels: 0,
        temp: 0,
      })
    }
    const faceCount = fixedLighting ? 0 : updateAll ? 5 : detail ? 3 : 2
    this.probeFaces = faceCount
    if (updateAll) this.nextFace = 0
    for (let i = 0; i < faceCount; i++) {
      // The two horizontal street views can contain 90k+ triangles. Use
      // the centre strips, whose retained vehicle geometry makes them the
      // first lanes to otherwise stall at the lighting barrier.
      const middle = retain && reuse && count === 4 && !detail
      const lane = middle ? 1 + i : (i + (sun && wet ? 1 : 0)) % Math.max(1, count - (wet || sun ? 1 : 0))
      batches[lane].passes.push({
        camera: [edge, edge, 0, edge, work[lane].depth, 2 + (this.nextFace++ % 5)],
        pixels: 0,
        temp: 0,
      })
    }
    if (count > 1) {
      const address = memory.allocate(4)
      const pending = new Int32Array(memory.buffer, address, 1)
      Atomics.store(pending, 0, batches.filter((b) => b.passes.length).length)
      for (const batch of batches) batch.barrier = address
    }
    const parked = this.editing ? ParkedCache.create(memory, ctx.canvas, frame, prints) : undefined
    // ImageData cannot view a shared WebAssembly.Memory directly. Reuse a
    // bounded staging image for all stripes, including a 3840-pixel export.
    if (!parked && (this.output?.width !== w || this.output.height !== batchRows))
      this.output = ctx.createImageData(w, batchRows)
    for (let top = 0; top < h; top += batchRows) {
      const height = Math.min(batchRows, h - top)
      const visible = work.map(({ pixels, temp, depth, rigid }, i) => {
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
            rigid: rigid ? [rigid, +reuse] : undefined,
            capture: parked?.capture(top + start, top + end),
            accumulated: isMultiSample(frame.camera),
          })
        return {
          offset: w * 4 * start,
          source: pixels + (top + start - y) * w * 4,
          bytes: (end - start) * w * 4,
        }
      })
      yield batches
      for (const { offset, source, bytes } of visible) {
        if (!bytes) continue
        if (parked) parked.store(top * w * 4 + offset, source, bytes)
        else this.output!.data.set(new Uint8ClampedArray(memory.buffer, source, bytes), offset)
      }
      if (!parked) ctx.putImageData(this.output!, 0, top, 0, 0, w, height)
    }
    this.parked = parked
    this.photoLens = photo
    this.lightingKey = lightingKey
    parked?.show(ctx, frame.dynamics.time)
  }
  dispose() {
    this.device.dispose()
    this.output = undefined
    this.world = undefined
    this.parked = undefined
  }
}
