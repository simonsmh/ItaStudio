import * as T from 'three'
import { freezeExposure, wheelDistance } from './shutter'
import { carById } from '../../data/library'
import { vehicleUVMode } from '../../data/sourceUV'
import { drive, type RoadOptions } from '../../studio/drive'
import { clamp, type Project } from '../../studio/types'
import axleData from '../../data/axles.json'
import { loadPrintAssets, Prints } from '../print'
import { loader, Vehicle, disposeObject } from '../surfaces'
import { rigWheels, type WheelRig } from '../wheels'
import { RoadLighting, isSlowGPU } from './lighting'
import { Chassis } from './chassis'
import { Lens } from './lens'
import { Dynamics } from './simulation'
import { District } from './world'
import { Traffic } from './traffic'
import { detailed, graphics } from '../../studio/graphics'
import { mobileGraphics, paintResolution, resolution } from '../resolution'
import { FrameBudget, GpuClock } from './budget'
import type { DrivePhotoOptions } from '../photo'

export class TestDrive {
  private auto = false
  private renderer: T.WebGLRenderer
  private lighting: RoadLighting
  private traffic: Traffic
  private district?: District
  private prints: Prints
  private vehicle?: Vehicle
  private wheels?: WheelRig
  private revision = 0
  private frame = 0
  private dirty = true
  private rendering = false
  private exporting = false
  private lost = false
  private loading = false
  private stopped = false
  private project?: Project
  private env?: RoadOptions
  private dynamics = new Dynamics('neon')
  readonly lens = new Lens()
  private readonly chassis = new Chassis()
  private lowPower = false
  private budget = new FrameBudget()
  private timer: GpuClock
  private last = 0
  private resizeObserver: ResizeObserver
  private maxSide: number
  private mobile: boolean
  private programmerError?: string
  constructor(
    readonly canvas: HTMLCanvasElement,
    fullPipeline = false,
  ) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    })
    if (!gl)
      throw Error(
        '三维路试需要 WebGL 2。请开启浏览器的图形加速，或更换支持 WebGL 2 的设备。设计已保存在本机。',
      )
    this.timer = new GpuClock(gl)
    this.lowPower = !fullPipeline && isSlowGPU(gl)
    this.maxSide = Math.min(
      gl.getParameter(gl.MAX_TEXTURE_SIZE),
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
    )
    const mobile = (this.mobile = mobileGraphics())
    const r = (this.renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: false, antialias: false }))
    r.toneMapping = T.NeutralToneMapping
    r.outputColorSpace = T.SRGBColorSpace
    r.debug.onShaderError = (gl, program, vs, fs) => {
      console.error(
        '路试着色器错误',
        gl.getProgramInfoLog(program),
        gl.getShaderInfoLog(vs),
        gl.getShaderInfoLog(fs),
      )
      this.programmerError = '图形驱动未能编译路试着色器，请更新浏览器后重试。'
    }
    this.lighting = new RoadLighting(r, this.lowPower)
    this.traffic = new Traffic(this.lighting.scene, () => this.invalidate())
    this.prints = new Prints(
      Math.min(r.capabilities.maxTextureSize, mobile || this.lowPower ? 2048 : 4096),
      r.capabilities.getMaxAnisotropy(),
    )
    this.resizeObserver = new ResizeObserver(() => this.invalidate())
    this.resizeObserver.observe(this.canvas)
    this.canvas.addEventListener('webglcontextlost', this.onLost)
    document.addEventListener('visibilitychange', this.visibility)
  }
  private visibility = () => {
    this.last = 0
    this.budget.reset()
    drive.clear()
    if (!document.hidden) this.invalidate()
  }
  private onLost = (e: Event) => {
    e.preventDefault()
    if (this.stopped) return
    this.lost = true
    drive.fail('显存不足或图形设备已断开。可关闭其他占用显存的页面后重试。')
  }
  private async getVehicle(p: Project) {
    const car = carById(p)
    const gltf = await loader(!!car.source).loadAsync(car.source || './vehicles/' + car.id + '.glb')
    if (this.stopped) {
      disposeObject(gltf.scene)
      return
    }
    const vehicle = new Vehicle(gltf.scene, car, this.prints, this.lighting.probe.texture)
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
    if (this.stopped || this.lost) return
    const old = this.env
    const auto = env.quality === 'adaptive'
    if (auto && !this.lowPower && graphics.recommended !== 'adaptive')
      env = { ...env, quality: graphics.recommended }
    const rebuild =
      env.route !== old?.route || (env.time === 'night') !== (old.time === 'night') || !this.district
    const swap = carById(p) !== this.vehicle?.car || this.vehicle.uvMode !== vehicleUVMode(p)
    const generation = ++this.revision
    const fresh = rebuild ? new District(env, this.lighting.sky, this.lowPower ? 4 : 7) : undefined
    let result: Awaited<ReturnType<TestDrive['getVehicle']>>
    const pending = swap
      ? this.getVehicle(p).then((v) => {
          result = v
        })
      : undefined
    this.loading = true
    try {
      await Promise.all([
        fresh?.ready,
        pending,
        this.lighting.pavement.ready,
        this.project === p ? null : loadPrintAssets(p),
        document.fonts.ready,
      ])
      if (this.stopped || generation !== this.revision) {
        fresh?.dispose()
        result?.wheels.dispose()
        result?.vehicle.dispose()
        return
      }
      if (result) {
        this.wheels?.dispose()
        this.vehicle?.group.removeFromParent()
        this.vehicle?.dispose()
        this.vehicle = result.vehicle
        this.wheels = result.wheels
        const { car } = this.vehicle
        const axles = (axleData as Record<string, { front: number[]; rear: number[] }>)[car.id]
        this.dynamics.wheelbase = axles ? axles.rear[0] - axles.front[0] : car.length * 0.612
        this.dynamics.halfWidth = car.width * 0.5
        this.dynamics.resetLoads()
      }
      if (fresh) {
        this.district?.dispose()
        this.district = fresh
        this.lighting.attach(fresh)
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
        this.dynamics.yaw = 0
        this.dynamics.steer = 0
        this.lens.reset()
        this.last = 0
      }
      if (env.mode === 'cruise' && (old?.mode !== env.mode || old?.lane !== env.lane))
        this.dynamics.selectLane(env.lane)
      if (old?.paused !== env.paused || old?.quality !== env.quality || rebuild || auto !== this.auto) {
        this.last = 0
        this.budget.reset(rebuild || old?.quality !== env.quality || auto !== this.auto)
        Object.assign(drive.telemetry, {
          fps: 0,
          frameMs: undefined,
          reflectionFps: undefined,
          probeFps: undefined,
        })
      }
      this.dynamics.lateral = clamp(this.dynamics.lateral, -this.dynamics.limit, this.dynamics.limit)
      if (this.project !== p || old?.quality !== env.quality) {
        this.prints.detail(detailed(env.quality))
        this.prints.update(p, false, this.printEdge(env))
      }
      if (this.vehicle) this.lighting.configure(this.vehicle, env)
      this.auto = auto
      this.env = env
      this.project = p
      this.vehicle?.update(
        {
          ...p,
          scene: {
            ...p.scene,
            scene: env.route,
            time: env.time,
            weather: env.weather,
            lights: env.lights,
            wetness: env.wetness,
            intensity: env.intensity,
          },
        },
        null,
      )
      this.loading = false
      this.invalidate()
    } catch (e) {
      if (fresh && fresh !== this.district) fresh.dispose()
      if (pending)
        pending
          .then(() => {
            if (result && result.vehicle !== this.vehicle) {
              result.wheels.dispose()
              result.vehicle.dispose()
            }
          })
          .catch(() => {})
      if (this.stopped || generation !== this.revision) return
      this.loading = false
      console.error('加载路试', e)
      drive.fail('三维资源没有加载完整。请检查网络后重新载入。')
    }
  }

  private setSize(width: number, height: number) {
    const r = this.renderer
    if (width !== r.domElement.width || height !== r.domElement.height) r.setSize(width, height, false)
  }
  private printEdge(env: RoadOptions) {
    const limited = this.lowPower || this.mobile
    const max = limited ? (detailed(env.quality) ? 4096 : 2048) : 8192
    return paintResolution(env.quality, 0, Math.min(max, this.renderer.capabilities.maxTextureSize), true)
  }
  private viewport() {
    const width = Math.max(this.canvas.clientWidth, 2),
      height = Math.max(this.canvas.clientHeight, 2)
    const settings = this.env!
    const factor = this.auto && !settings.paused ? this.budget.scale : 1
    const size = resolution(
      {
        width,
        height,
        quality: settings.quality,
        device: this.lowPower ? 'emulated' : this.mobile ? 'mobile' : 'webgl',
        dpr: window.devicePixelRatio,
        maxSide: this.maxSide,
      },
      settings.paused ? 'paused' : 'drive',
      factor,
      this.auto,
    )
    this.setSize(size.width, size.height)
    Object.assign(drive.telemetry, {
      quality: size.ratio,
      frameScale: factor,
      width: size.width,
      height: size.height,
    })
  }
  private prepareFrame(dt: number, exporting: boolean, aspect: number) {
    const p = this.env!,
      v = this.vehicle!,
      d = this.dynamics
    if (!exporting && !p.paused && !drive.state.paused) d.step(dt, drive.keys, p.mode, p.speed)
    this.wheels?.update(d.roll, d.steer)
    this.chassis.update(v.group, v.panelInverse, d.ride)
    this.district!.step(d, p)
    v.tail.emissiveIntensity = d.brake ? 5.45 : p.lights ? 1.68 : 0.084
    this.lens.update(d, p, v.car, dt, aspect)
    this.traffic.step(d, p, this.lens.eye, p.traffic, exporting)
  }
  private render(dt: number, exporting = false) {
    if (!this.district || !this.vehicle || !this.env) return
    const p = this.env,
      d = this.dynamics
    this.prepareFrame(dt, exporting, this.canvas.width / this.canvas.height)
    this.lighting.draw(d, p, this.lens.eye, {
      dirty: this.dirty,
      exporting,
      frames: drive.telemetry.frames,
      scale: p.paused ? 1 : this.budget.scale,
    })
    if (this.programmerError) throw new Error(this.programmerError)
    if (!exporting)
      Object.assign(drive.telemetry, {
        speed: p.route === 'studio' ? 0 : d.speed,
        travelled: d.travelled,
        lane: d.lateral,
        position: d.s,
        steering: d.steer,
        braking: d.brake,
        edge: d.edge,
        frames: drive.telemetry.frames + 1,
      })
    this.dirty = false
  }
  private tick = (now: number) => {
    this.frame = 0
    if (
      this.stopped ||
      !this.env ||
      this.loading ||
      this.lost ||
      this.exporting ||
      document.hidden ||
      drive.state.status === 'failed'
    )
      return
    if (!this.dirty && !this.env.paused && !this.budget.due(now)) {
      this.frame = requestAnimationFrame(this.tick)
      return
    }
    const dt = this.last ? clamp((now - this.last) / 1000, 0, 0.22) : 0
    this.last = now
    const p = this.env
    if (this.rendering) return
    this.rendering = true
    try {
      this.viewport()
      const gpu = p.paused ? undefined : this.timer.begin(drive.telemetry.frames)
      try {
        this.render(dt)
      } finally {
        this.timer.end()
      }
      if (drive.state.status === 'loading') drive.ready()
      if (!p.paused) {
        const { mirror, probe } = this.lighting.measured
        const result = this.budget.record(now, this.auto ? 'adaptive' : p.quality, mirror, probe, gpu)
        if (result) Object.assign(drive.telemetry, result)
      }
      if (!p.paused || this.lens.transitioning) this.frame = requestAnimationFrame(this.tick)
      else this.last = 0
    } catch (err) {
      console.error('三维路试', err)
      drive.fail(this.programmerError || '当前设备未能渲染此视图，请切换到图形加速环境后重试。')
    } finally {
      this.rendering = false
    }
  }
  invalidate() {
    this.dirty = true
    if (!this.frame && !this.stopped) this.frame = requestAnimationFrame(this.tick)
  }
  async photo(options: DrivePhotoOptions = {}) {
    if (
      !this.env ||
      !this.project ||
      !this.district ||
      !this.vehicle ||
      this.loading ||
      this.exporting ||
      this.stopped
    )
      throw Error('正在载入路试')
    const gl = this.renderer.getContext()
    const limit = Math.min(
      3840,
      this.renderer.capabilities.maxTextureSize,
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
    )
    const { samples = 1, signal, progress, longSide = limit } = options
    const revision = this.revision
    const validate = () => {
      signal?.throwIfAborted()
      if (this.stopped || revision !== this.revision || this.loading) throw Error('工程已更改，请重新导出')
      if (this.lost || gl.isContextLost()) throw Error('可用显存不足，请降低分辨率')
    }
    validate()
    this.exporting = true
    try {
      const { renderPhoto, photoDimensions } = await import('../photo')
      validate()
      const { width, height } = photoDimensions(this.canvas, longSide)
      const detail = longSide > 4096 && !this.mobile && !this.lowPower ? 8192 : 4096
      this.prints.update(
        this.project,
        false,
        Math.min(Math.max(detail, this.printEdge(this.env)), this.renderer.capabilities.maxTextureSize),
      )
      if (samples !== 1 || longSide > limit) {
        // Hold the simulation, rain clock, camera transition and traffic fixed
        // for the whole exposure, including any asynchronous GPU readbacks.
        this.prepareFrame(0, true, width / height)
        const env = freezeExposure(this.env)
        if (env.traffic) {
          // A just-enabled fleet can finish loading mid-exposure. Position
          // every new mesh before the first sample, using the frozen clock.
          const ready = this.traffic.ready
          await new Promise<void>((resolve, reject) => {
            const cancel = () => reject(signal?.reason)
            signal?.addEventListener('abort', cancel, { once: true })
            ready.then(resolve, reject).finally(() => signal?.removeEventListener('abort', cancel))
          })
          validate()
          this.traffic.step(this.dynamics, env, this.lens.eye, true, true)
        }
        let first = true
        return await renderPhoto({
          canvas: this.canvas,
          renderer: this.renderer,
          camera: this.lens.eye,
          width,
          height,
          format: 'image/png',
          samples,
          signal,
          progress,
          validate,
          draw: (eye, tile, fullCamera, sample) => {
            this.wheels?.update(wheelDistance(env, this.dynamics, samples, sample), this.dynamics.steer)
            this.lighting.draw(this.dynamics, env, eye, {
              dirty: this.dirty,
              exporting: true,
              frames: drive.telemetry.frames,
              tile,
              fullCamera,
              atmosphereOnly: !first,
            })
            if (this.programmerError) throw Error(this.programmerError)
            first = false
          },
        })
      }
      this.setSize(width, height)
      this.render(0, true)
      progress?.(1, 1, true)
      validate()
      const blob = await new Promise<Blob>((resolve, reject) =>
        this.canvas.toBlob(
          (v) => (v ? resolve(v) : reject(Error('导出失败，请检查设备内存'))),
          'image/png',
        ),
      )
      validate()
      return blob
    } finally {
      this.exporting = false
      if (!this.stopped) this.wheels?.update(this.dynamics.roll, this.dynamics.steer)
      if (!this.stopped) this.prints.update(this.project, false, this.printEdge(this.env))
      this.last = 0
      this.budget.reset()
      this.invalidate()
    }
  }
  dispose() {
    this.stopped = true
    this.revision++
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.onLost)
    document.removeEventListener('visibilitychange', this.visibility)
    cancelAnimationFrame(this.frame)
    this.district?.dispose()
    this.traffic.dispose()
    this.wheels?.dispose()
    this.vehicle?.dispose()
    this.prints.dispose()
    this.lighting.dispose()
    this.timer.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
