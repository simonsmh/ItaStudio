import * as T from 'three'
import { freezeExposure, wheelDistance } from './shutter'
import { carById } from '../../data/library'
import { vehicleUVMode } from '../../data/sourceUV'
import axleData from '../../data/axles.json'
import { drive, type RoadOptions } from '../../studio/drive'
import { clamp, type Project } from '../../studio/types'
import { loadPrintAssets, Prints } from '../print'
import { loader, Vehicle, disposeObject } from '../surfaces'
import { rigWheels, type WheelRig } from '../wheels'
import { Atmosphere, noiseField } from './atmosphere'
import { CpuRenderer } from './cpu/renderer'
import { batchPixels, driveSide, maxAdaptiveSide, printWidth } from './cpu/quality'
import { Chassis } from './chassis'
import { Lens } from './lens'
import { Dynamics } from './simulation'
import { Traffic } from './traffic'
import { District } from './world'
import type { DrivePhotoOptions } from '../photo'

function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!ctx) throw Error('无法在此画布上启用软件渲染')
  return ctx
}

// Mirrors TestDrive's control and lifecycle contract. Three.js still supplies
// the real district geometry, vehicle, transforms and camera. Only the final
// rasterization, lighting and film passes run in a WebAssembly software device.
export class CpuDrive {
  readonly lens = new Lens()
  private readonly chassis = new Chassis()
  private readonly ctx: CanvasRenderingContext2D
  private staging?: CanvasRenderingContext2D
  private readonly noise = noiseField()
  private readonly sky = new Atmosphere(new T.Scene(), this.noise, false)
  private readonly prints = new Prints(2048, 1, true)
  private readonly dynamics = new Dynamics('neon')
  private readonly traffic = new Traffic()
  private readonly resizeObserver: ResizeObserver
  private preparing?: Promise<CpuRenderer>
  private renderer?: CpuRenderer
  private district?: District
  private vehicle?: Vehicle
  private wheels?: WheelRig
  private project?: Project
  private env?: RoadOptions
  private revision = 0
  private stopped = false
  private loading = false
  private refresh = true
  private frame = 0
  private last = 0
  private sampleTime = 0
  private samples = 0
  private mirrors = 0
  private probes = 0
  private workMs = 0
  private longSide = globalThis.crossOriginIsolated && navigator.hardwareConcurrency >= 4 ? 512 : 448
  private active?: Promise<void>
  private still?: Promise<Blob>
  private repeat = false

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = context(canvas)
    this.resizeObserver = new ResizeObserver(() => this.invalidate())
    this.resizeObserver.observe(canvas)
    document.addEventListener('visibilitychange', this.visibility)
  }
  private visibility = () => {
    this.last = this.sampleTime = 0
    drive.clear()
    if (!document.hidden) this.invalidate()
  }
  private async getVehicle(p: Project) {
    const car = carById(p)
    const gltf = await loader(!!car.source).loadAsync(car.source || './vehicles/' + car.id + '.glb')
    if (this.stopped) {
      disposeObject(gltf.scene)
      return
    }
    const vehicle = new Vehicle(gltf.scene, car, this.prints)
    try {
      await vehicle.prepareUV(vehicleUVMode(p))
      const wheels = await rigWheels(vehicle)
      return { vehicle, wheels }
    } catch (err) {
      vehicle.dispose()
      throw err
    }
  }

  async update(p: Project, env: RoadOptions) {
    if (this.stopped) return
    const old = this.env,
      revision = ++this.revision
    const rebuild =
      !this.district || env.route !== old?.route || (env.time === 'night') !== (old?.time === 'night')
    const swap = carById(p) !== this.vehicle?.car || this.vehicle.uvMode !== vehicleUVMode(p)
    const next = rebuild ? new District(env, this.sky, 5) : undefined
    const pending = swap ? this.getVehicle(p) : undefined
    this.loading = true
    try {
      const [renderer, result] = await Promise.all([
        (this.preparing ??= CpuRenderer.create()),
        pending,
        next?.ready,
        this.traffic.preload(env),
        this.project === p ? null : loadPrintAssets(p),
        document.fonts.ready,
        this.active,
        this.still?.catch(() => {}),
      ])
      if (this.stopped || revision !== this.revision) {
        next?.dispose()
        result?.wheels.dispose()
        result?.vehicle.dispose()
        return
      }
      if (result) {
        this.wheels?.dispose()
        this.vehicle?.dispose()
        this.vehicle = result.vehicle
        this.wheels = result.wheels
        const car = result.vehicle.car
        const data = (axleData as Record<string, { front: number[]; rear: number[] }>)[car.id]
        this.dynamics.wheelbase = data ? data.rear[0] - data.front[0] : car.length * 0.612
        this.dynamics.halfWidth = car.width * 0.5
        this.dynamics.resetLoads()
      }
      if (next) {
        this.district?.dispose()
        this.district = next
        this.dynamics.route = env.route
        if (!old && env.route === p.scene.scene && p.scene.setting === 'model') {
          this.dynamics.s = this.dynamics.roll = p.scene.roadPosition ?? 0
          this.dynamics.lateral = this.dynamics.targetLane = clamp(
            p.scene.roadLane ?? -1.59,
            -this.dynamics.limit,
            this.dynamics.limit,
          )
        }
        if (!old || old.route === 'studio')
          this.dynamics.speed = env.mode === 'manual' ? 0 : env.speed / 3.6
        this.dynamics.yaw = this.dynamics.steer = 0
        this.lens.reset()
      }
      if (env.mode === 'cruise' && (old?.mode !== env.mode || old?.lane !== env.lane))
        this.dynamics.selectLane(env.lane)
      this.dynamics.lateral = clamp(this.dynamics.lateral, -this.dynamics.limit, this.dynamics.limit)
      if (this.project !== p || old?.quality !== env.quality)
        this.prints.update(p, false, printWidth(env.quality))
      this.sky.set(env)
      this.vehicle!.update(
        {
          ...p,
          scene: {
            ...p.scene,
            scene: env.route,
            weather: env.weather,
            lights: env.lights,
            wetness: env.wetness,
            intensity: env.intensity,
          },
        },
        null,
      )
      const mounted = this.traffic.mount(this.district!.root, env)
      if (next || result || !this.renderer || mounted) renderer.load(this.district!, this.vehicle!)
      this.renderer = renderer
      this.env = env
      this.project = p
      this.loading = false
      this.refresh = true
      if (
        next ||
        result ||
        old?.paused !== env.paused ||
        old?.quality !== env.quality ||
        old?.clarity !== env.clarity
      ) {
        this.last = this.samples = this.sampleTime = 0
        Object.assign(drive.telemetry, { fps: 0, frameMs: 0, reflectionFps: 0, probeFps: 0 })
      }
      this.invalidate()
    } catch (err) {
      if (next && next !== this.district) next.dispose()
      pending
        ?.then((result) => {
          if (result && result.vehicle !== this.vehicle) {
            result.wheels.dispose()
            result.vehicle.dispose()
          }
        })
        .catch(() => {})
      if (this.stopped || revision !== this.revision) return
      if (!this.renderer) {
        this.preparing?.then(
          (renderer) => renderer.dispose(),
          () => {},
        )
        this.preparing = undefined
      }
      this.loading = false
      console.error('加载三维路试', err)
      drive.fail('未能加载三维场景或软件渲染器，请检查网络及可用内存后重试。')
    }
  }
  private prepareFrame(dt: number, exporting: boolean, aspect: number) {
    const env = this.env!,
      car = this.vehicle!,
      world = this.district!,
      d = this.dynamics
    if (!exporting) {
      // Publish the simulation step atomically. A pause received while workers
      // are shading this frame must freeze the already-reported odometer.
      if (!env.paused && !drive.state.paused) d.step(dt, drive.keys, env.mode, env.speed)
      Object.assign(drive.telemetry, {
        speed: env.route === 'studio' ? 0 : d.speed,
        position: d.s,
        travelled: d.travelled,
        lane: d.lateral,
        steering: d.steer,
        braking: d.brake,
        edge: d.edge,
      })
    }
    this.wheels?.update(d.roll, d.steer)
    this.chassis.update(car.group, car.panelInverse, d.ride)
    world.step(d, env)
    car.tail.emissiveIntensity = d.brake ? 5.45 : env.lights ? 1.68 : 0.084
    this.lens.update(d, env, car.car, dt, aspect)
    this.traffic.step(d, env, this.lens.eye, env.traffic, exporting)
    world.root.updateMatrixWorld(true)
    car.group.updateMatrixWorld(true)
    return { world, car, project: this.project!, sky: this.sky, dynamics: d, env }
  }
  private async render(dt: number, ctx: CanvasRenderingContext2D, exporting = false) {
    const aspect = Math.max(1, this.canvas.clientWidth) / Math.max(1, this.canvas.clientHeight)
    const frame = this.prepareFrame(dt, exporting, aspect)
    const { env } = frame
    const sharp = exporting || (env.paused && !this.lens.transitioning)
    const size = Math.max(this.canvas.clientWidth, this.canvas.clientHeight)
    const side = exporting
      ? 3840
      : driveSide(env.quality, sharp, size, window.devicePixelRatio, this.longSide)
    const w = Math.max(1, Math.round(side * Math.min(1, aspect))),
      h = Math.max(1, Math.round(side / Math.max(1, aspect)))
    // Resizing the live canvas clears its backing store. Keep the previous
    // complete frame visible until *all* worker strips at the new size land.
    const resize = ctx.canvas.width !== w || ctx.canvas.height !== h
    const multiple = w * h > batchPixels
    const target =
      !exporting && (resize || multiple)
        ? (this.staging ??= context(document.createElement('canvas')))
        : ctx
    if (target.canvas.width !== w || target.canvas.height !== h) {
      target.canvas.width = w
      target.canvas.height = h
    }
    try {
      await this.renderer!.render(
        target,
        { ...frame, camera: this.lens.eye },
        this.prints,
        sharp,
        this.refresh,
      )
      if (target !== ctx && !this.stopped) {
        if (resize) {
          ctx.canvas.width = w
          ctx.canvas.height = h
        }
        ctx.drawImage(target.canvas, 0, 0)
      }
    } finally {
      if (target !== ctx && !multiple) target.canvas.width = target.canvas.height = 1
    }
    if (this.stopped) return
    this.refresh = false
    if (!exporting)
      Object.assign(drive.telemetry, {
        frames: drive.telemetry.frames + 1,
        quality: side / Math.max(1, size),
        width: w,
        height: h,
        frameScale:
          !sharp && env.quality === 'adaptive'
            ? +(side / Math.min(maxAdaptiveSide, Math.max(320, size * window.devicePixelRatio))).toFixed(3)
            : 1,
      })
  }
  private recordFrame(start: number, env: RoadOptions) {
    // Count frames only once their completed pixels have reached the canvas.
    const now = performance.now()
    if (!this.sampleTime) {
      this.sampleTime = now
      this.samples = this.probes = this.mirrors = this.workMs = 0
      return
    }
    this.samples++
    this.workMs += now - start
    if (this.renderer?.reflected) this.mirrors++
    if (this.renderer?.probeFaces) this.probes++
    const elapsed = now - this.sampleTime
    if (elapsed < 1000) return
    const rate = (this.samples * 1000) / elapsed
    Object.assign(drive.telemetry, {
      fps: Math.round(rate),
      frameMs: +(elapsed / this.samples).toFixed(2),
      reflectionFps: Math.round((this.mirrors * 1000) / elapsed),
      probeFps: Math.round((this.probes * 1000) / elapsed),
    })
    if (env.quality === 'adaptive') {
      // Reserve time for compositing, avoid resolution oscillation on a
      // 60 Hz display, and preserve a minimum legible livery at low rates.
      const busy = this.workMs / this.samples
      if (rate < 56 && busy > 14)
        this.longSide = Math.max(448, Math.round(this.longSide * Math.min(0.93, Math.sqrt(14 / busy))))
      else if (rate >= 57 && busy < 11)
        this.longSide = Math.min(maxAdaptiveSide, Math.round(this.longSide * 1.08))
    }
    this.sampleTime = now
    this.samples = this.probes = this.mirrors = this.workMs = 0
  }
  private tick = async () => {
    this.frame = 0
    const env = this.env
    if (this.stopped || this.loading || !env || document.hidden || drive.state.status === 'failed') return
    if (this.active || this.still) {
      this.repeat = true
      return
    }
    this.repeat = false
    const now = performance.now()
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.22) : 0
    this.last = now
    // Request the next display opportunity before asynchronous workers begin.
    // A missed vsync queues one render, never another in-flight simulation.
    if (!env.paused) this.invalidate()
    try {
      this.active = this.render(dt, this.ctx)
      await this.active
      if (this.stopped || this.loading) return
      if (drive.state.status === 'loading') drive.ready()
      if (!env.paused) this.recordFrame(now, env)
      if (!env.paused && this.repeat && !this.frame) queueMicrotask(this.tick)
      else if (!env.paused || this.lens.transitioning || this.repeat) this.invalidate()
      else this.last = 0
    } catch (err) {
      if (this.stopped) return
      console.error('软件三维路试', err)
      drive.fail('软件渲染器无法绘制当前视图，请检查可用内存后重试。')
    } finally {
      this.active = undefined
    }
  }
  invalidate() {
    if (!this.stopped && !this.frame) this.frame = requestAnimationFrame(this.tick)
  }
  photo(options: DrivePhotoOptions = {}): Promise<Blob> {
    return (this.still ??= this.exportStill(options).finally(() => {
      this.still = undefined
      this.invalidate()
    }))
  }
  private async exportStill({
    samples = 1,
    signal,
    progress,
    longSide = 3840,
  }: DrivePhotoOptions): Promise<Blob> {
    const revision = this.revision
    const validate = () => {
      signal?.throwIfAborted()
      if (this.stopped || this.loading || revision !== this.revision) throw Error('工程已更改，请重新导出')
    }
    await this.active
    if (!this.env || !this.project || this.loading || this.stopped) throw Error('正在载入路试')
    validate()
    const target = document.createElement('canvas')
    try {
      this.prints.update(this.project, false, 4096)
      if (samples !== 1 || longSide !== 3840) {
        const { renderPhoto, photoDimensions } = await import('../photo')
        validate()
        const { width, height } = photoDimensions(this.canvas, longSide)
        const frame = this.prepareFrame(0, true, width / height)
        const env = freezeExposure(frame.env)
        const ctx = context(target)
        let first = true
        return await renderPhoto({
          canvas: target,
          camera: this.lens.eye,
          width,
          height,
          format: 'image/png',
          samples,
          signal,
          progress,
          validate,
          draw: async (camera, _tile, _fullCamera, sample) => {
            this.wheels?.update(wheelDistance(env, frame.dynamics, samples, sample), frame.dynamics.steer)
            frame.car.group.updateMatrixWorld(true)
            await this.renderer!.render(ctx, { ...frame, env, camera }, this.prints, true, first)
            first = false
          },
        })
      }
      await this.render(0, context(target), true)
      progress?.(1, 1, true)
      validate()
      const blob = await new Promise<Blob>((resolve, reject) =>
        target.toBlob(
          (blob) => (blob ? resolve(blob) : reject(Error('导出失败，请检查设备内存'))),
          'image/png',
        ),
      )
      validate()
      return blob
    } finally {
      target.width = target.height = 1
      if (!this.stopped) this.wheels?.update(this.dynamics.roll, this.dynamics.steer)
      if (!this.stopped) this.prints.update(this.project, false, printWidth(this.env.quality))
      this.last = this.sampleTime = 0
      this.invalidate()
    }
  }
  dispose() {
    if (this.stopped) return
    this.stopped = true
    this.revision++
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    document.removeEventListener('visibilitychange', this.visibility)
    this.traffic.dispose()
    this.district?.dispose()
    this.wheels?.dispose()
    this.vehicle?.dispose()
    this.prints.dispose()
    this.sky.dispose()
    this.noise.dispose()
    if (this.staging) this.staging.canvas.width = this.staging.canvas.height = 1
    this.staging = undefined
    if (this.renderer) this.renderer.dispose()
    else
      this.preparing?.then(
        (renderer) => renderer.dispose(),
        () => {},
      )
    this.renderer = this.preparing = undefined
  }
}
