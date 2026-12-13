import { graphics, detailed, type Quality } from '../studio/graphics'
import { EditorPerformance } from './performance'
import type { PhotoSamples } from './photo'
import { t } from '../i18n'
import { SceneBenchmark, sceneKey } from './benchmark'
import { mobileGraphics, paintResolution, resolution } from './resolution'
import { cropCamera, tilesFor } from './tiles'
import { protectedAt } from '../studio/zones'
import { onBody, layerPoint, prepareGuide, loadGuide } from './guides'
import { indexVehicle } from './picking'
import * as T from 'three'
import { focusDistance } from './roads/optics'
import { effectiveFocal, focalPixels, opticalBlur } from './roads/exposure'
import { Vehicle, disposeObject, loader, projectPoint } from './surfaces'
import { loadPrintAssets, Prints } from './print'
import {
  clamp,
  type Car,
  type Project,
  type Finish,
  type CameraState,
  type View,
  type Decal,
  type SurfacePoint,
  type UVLayout,
} from '../studio/types'
import { focusBox } from '../studio/layout'
import { assetById, carById } from '../data/library'
import { vehicleUVMode, type UVMode } from '../data/sourceUV'
import type { Parked } from './roads/parked'
import { FrameBudget, GpuClock, nextDeadline } from './roads/budget'
import { sceneInfo } from '../data/scenes'
import axleData from '../data/axles.json'
export const shots: Record<View, [number, number, number]> = {
  free: [0.674, 0.084, 1],
  left: [0, 0.03, 1],
  right: [Math.PI, 0.03, 1],
  front: [Math.PI * 0.5, 0.072, 1],
  rear: [-Math.PI * 0.5, 0.08, 1],
  hood: [Math.PI * 0.5, 1.1, 1.36],
  roof: [0.0001, 1.5705, 1],
  backCorner: [-0.63, 0.16, 1],
}
type Hooks = {
  status: (state: 'loading' | 'ready' | 'failed', message?: string) => void
  camera: (state: CameraState) => void
}
export const home: CameraState = {
  view: 'free',
  angle: shots.free[0],
  pitch: shots.free[1],
  zoom: 1,
  panX: 0,
  panY: 0,
}
export function captureBlob(canvas: HTMLCanvasElement, format = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('当前设备无法导出这个分辨率，请降低尺寸再试'))),
      format,
      0.98,
    ),
  )
}
export class Stage {
  readonly perf = new EditorPerformance()
  readonly renderer?: T.WebGLRenderer
  readonly camera = new T.PerspectiveCamera(29, 1, 0.05, 126)
  readonly target = new T.Vector3()
  readonly raycaster = new T.Raycaster()
  readonly prints: Prints
  readonly software: boolean
  private proj?: Project
  private rendered?: Project
  private car?: Vehicle
  private assets?: Promise<void>
  private indexing?: AbortController
  private carRequest?: { car: Car; uvMode: UVMode; job: Promise<Vehicle> }
  private parked?: Parked
  private parkedKey = ''
  private parkedRequest?: { key: string; job: Promise<Parked> }
  private revision = 0
  private width = 1
  private height = 1
  private left = 0
  private right = 0
  private top = 0
  private bottom = 0
  private frame = 0
  private finishTimer = 0
  private dirtyCamera = true
  private lensDistance = 0
  private pending = false
  private capturing = false
  private disposed = false
  private dragging = false
  private tween = 0
  private maxPrint: number
  private maxBuffer = 8192
  private requested = graphics.snapshot()
  private preferences = this.requested
  private benchmark?: SceneBenchmark
  private device: 'cpu' | 'emulated' | 'webgl' | 'mobile' = 'cpu'
  private capped = false
  private suspended = false
  private readonly unsubscribe: () => void
  private readonly pointer = new T.Vector2()
  private readonly intersections: T.Intersection[] = []
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private animation = 0
  private previousRain = 0
  private rainTime = 0
  private rainBudget = new FrameBudget()
  private rainGpu?: GpuClock
  private rainWidth = 0
  private rainHeight = 0
  private rainFrames = 0
  private hold = new Set<string>()
  private previewLayer?: Decal
  private previewGroup?: readonly Decal[]
  private draftStart = 0
  private draftScale = 1
  private fitted: { fov: number; shiftX: number; shiftY: number } = { fov: 29, shiftX: 0, shiftY: 0 }
  cameraState: CameraState = { ...home }
  constructor(
    readonly canvas: HTMLCanvasElement,
    private hooks: Hooks,
    mode = new URLSearchParams(location.search).get('renderer') || 'auto',
  ) {
    this.raycaster.firstHitOnly = true
    document.addEventListener('visibilitychange', this.syncWeather)
    this.reduceMotion.addEventListener('change', this.syncWeather)
    const probe = mode === 'cpu' ? null : document.createElement('canvas').getContext('webgl2')
    const ext = probe?.getExtension('WEBGL_debug_renderer_info')
    const device = ext ? String(probe?.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    this.software =
      mode === 'cpu' ||
      !probe ||
      (mode !== 'webgl' && /SwiftShader|llvmpipe|software|Microsoft Basic/i.test(device))
    probe?.getExtension('WEBGL_lose_context')?.loseContext()
    this.unsubscribe = graphics.subscribe(this.onGraphics)
    if (this.software) {
      this.maxPrint = 4096
      this.prints = new Prints(this.maxPrint, 8, true)
      return
    }
    this.renderer = new T.WebGLRenderer({
      canvas,
      // The HDR scene target owns MSAA. A second multisampled fullscreen
      // framebuffer only increases the cost of resolving the final quad.
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    const gl = this.renderer.getContext()
    this.maxBuffer = Math.min(
      this.renderer.capabilities.maxTextureSize,
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
    )
    this.device = /SwiftShader|llvmpipe|software|Microsoft Basic/i.test(device)
      ? 'emulated'
      : mobileGraphics()
        ? 'mobile'
        : 'webgl'
    this.renderer.autoClear = false
    this.rainGpu = new GpuClock(this.renderer.getContext() as WebGL2RenderingContext)
    this.perf.attach(gl as WebGL2RenderingContext, this.device === 'emulated')
    this.benchmark = new SceneBenchmark(gl as WebGL2RenderingContext, this.device !== 'emulated', {
      ready: () =>
        !this.disposed &&
        !document.hidden &&
        !this.suspended &&
        !this.hold.size &&
        !this.pending &&
        !this.capturing &&
        !this.frame &&
        !this.tween &&
        !this.interactive &&
        !!this.proj &&
        this.rendered === this.proj &&
        !!this.parked &&
        this.width > 1 &&
        this.height > 1,
      apply: (quality) => this.applyTier(quality),
      draw: () => this.render(),
      finish: () => {
        if (this.disposed) return
        graphics.recommended =
          this.requested.quality === 'adaptive' ? (this.benchmark?.tier ?? 'adaptive') : 'adaptive'
        this.invalidate()
      },
    })
    this.renderer.toneMapping = T.NeutralToneMapping
    this.renderer.outputColorSpace = T.SRGBColorSpace
    this.maxPrint = Math.min(this.renderer.capabilities.maxTextureSize, 4096)
    this.prints = new Prints(this.maxPrint, this.renderer.capabilities.getMaxAnisotropy())
    this.canvas.addEventListener('webglcontextlost', this.contextLost)
    this.canvas.addEventListener('webglcontextrestored', this.restored)
  }
  private applyTier(quality: Quality) {
    const changed =
      this.preferences.quality !== quality || this.preferences.clarity !== this.requested.clarity
    this.preferences = { ...this.requested, quality }
    if (changed && !this.disposed && !this.capturing && !this.suspended && !this.hold.has('context'))
      this.refreshGraphics()
  }
  private matchScene() {
    const m = this.benchmark,
      scene = this.proj?.scene
    if (m && scene)
      m.setScope(
        sceneKey(
          this.width,
          this.height,
          window.devicePixelRatio,
          this.device,
          this.parkedKey || scene.scene,
          scene.weather,
          this.requested.clarity,
        ),
        this.requested.quality,
      )
    this.applyTier(m && scene ? m.tier : this.requested.quality)
    graphics.recommended = this.requested.quality === 'adaptive' ? this.preferences.quality : 'adaptive'
  }
  runBenchmark(action: 'start' | 'stop' = this.benchmark?.running ? 'stop' : 'start') {
    if (action === 'stop') {
      this.benchmark?.stop()
      return true
    }
    if (this.benchmark?.running) return true
    return this.benchmark?.start() ?? false
  }
  private onGraphics = () => {
    const before = this.requested
    this.requested = graphics.snapshot()
    if (
      this.disposed ||
      (this.requested.quality === before.quality && this.requested.clarity === before.clarity)
    )
      return
    this.perf.reset()
    this.benchmark?.interrupt()
    this.matchScene()
    if (this.capturing || this.hold.has('context') || this.suspended) return
    this.invalidate()
  }
  private refreshGraphics() {
    this.rainBudget.reset(true)
    this.parked?.setGraphics(this.preferences)
    this.prints.detail(detailed(this.preferences.quality))
  }
  graphicsInfo() {
    const width = this.canvas.width,
      height = this.canvas.height
    const { quality, clarity, road } = this.requested
    const scene = this.proj?.scene
    const depth = this.car ? focusDistance(this.camera, this.car.car) : 0
    const focal = effectiveFocal(this.camera)
    return {
      quality,
      effectiveQuality: this.preferences.quality,
      performance: this.perf.snapshot(),
      benchmark: this.benchmark?.status ?? { state: 'unavailable' as const },
      clarity,
      road,
      renderer: this.software ? ('cpu' as const) : ('webgl' as const),
      device: this.device,
      width,
      height,
      displayWidth: this.width,
      displayHeight: this.height,
      pixelRatio: +(width / this.width).toFixed(2),
      screenRatio: window.devicePixelRatio,
      capped: this.capped,
      draft: this.interactive,
      printWidth: Math.max(...Object.values(this.prints.textures).map((texture) => texture.image.width)),
      backgroundBlur: clarity
        ? 0
        : scene && depth
          ? opticalBlur(scene.backgroundBlur ?? 0.32, scene.lens, depth, focal)
          : scene?.backgroundBlur,
      ...(scene && depth
        ? {
            lens: {
              ...scene.lens,
              effectiveFocalLength: +focal.toFixed(2),
              focusMetres: +depth.toFixed(3),
            },
            grade: scene.grade,
          }
        : {}),
    }
  }
  private contextLost = (e: Event) => {
    e.preventDefault()
    this.holdMotion('context', true)
    const reduce = detailed(this.preferences.quality) || this.benchmark?.status.state === 'running'
    this.benchmark?.onContextLoss()
    if (reduce) graphics.set({ quality: 'adaptive' }, false)
    this.applyTier(this.requested.quality)
    graphics.recommended = 'adaptive'
    this.hooks.status(
      'failed',
      reduce ? '显存暂时不足，恢复后本次会话将切回自适应画质' : '显存暂时不足，等待恢复',
    )
  }
  private restored = () => {
    this.holdMotion('context', false)
    if (this.renderer) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext
      this.rainGpu = new GpuClock(gl)
      this.perf.attach(gl, this.device === 'emulated')
    }
    this.refreshGraphics()
    this.parked?.refresh()
    this.hooks.status('loading')
    this.invalidate()
  }
  private loadCar(car: Car, uvMode: UVMode) {
    if (
      this.car &&
      this.car.uvMode === uvMode &&
      (this.car.car === car || (!car.source && this.car.car.id === car.id))
    )
      return Promise.resolve(this.car)
    if (this.carRequest?.car === car && this.carRequest.uvMode === uvMode) return this.carRequest.job
    this.indexing?.abort()
    const indexing = (this.indexing = new AbortController())
    const job = loader(!!car.source)
      .loadAsync(car.source || './vehicles/' + car.id + '.glb')
      .then(async (g) => {
        if (this.disposed) {
          disposeObject(g.scene)
          throw Error('已关闭')
        }
        const loaded = new Vehicle(g.scene, car, this.prints)
        try {
          await loaded.prepareUV(uvMode)
          await indexVehicle(loaded.meshes, indexing.signal)
          return loaded
        } catch (err) {
          loaded.dispose()
          throw err
        }
      })
    this.carRequest = { job, car, uvMode }
    return job
  }
  private road(key: string, p: Project) {
    if (this.parked && this.parkedKey === key) return Promise.resolve(this.parked)
    if (this.parkedRequest?.key === key) return this.parkedRequest.job
    const job = import('./roads/parked').then(async ({ Parked }) => {
      if (this.disposed || this.parkedRequest?.key !== key) throw Error('三维场景已更换')
      const parked = new Parked(this.canvas, this.renderer, p.scene)
      try {
        await parked.ready
        return parked
      } catch (e) {
        parked.dispose()
        throw e
      }
    })
    this.parkedRequest = { key, job }
    return job
  }
  update(p: Project, draft = false) {
    if (this.disposed || (draft && this.hold.has('transform') && p === this.proj)) return
    this.benchmark?.interrupt()
    const token = ++this.revision
    const car = carById(p),
      sceneId = p.scene.scene
    const night = (p.scene.time ?? sceneInfo(sceneId).time) === 'night'
    const key = sceneId + (night ? '-night' : '-day')
    const uvMode = vehicleUVMode(p)
    const nextCar = this.loadCar(car, uvMode)
    const nextRoad = this.road(key, p)
    const loading = this.car?.car !== car || this.car.uvMode !== uvMode || key !== this.parkedKey
    if (loading) {
      this.perf.reset()
      this.pending = true
      this.hooks.status('loading')
    }
    this.assets = Promise.all([
      nextCar,
      nextRoad,
      loadPrintAssets(p),
      document.fonts.ready,
      car.source ? nextCar.then(prepareGuide) : loadGuide(car),
      nextCar.then((vehicle) => vehicle.prepareWheels(p.wheels)),
    ])
      .then(([vehicle, parked]) => {
        if (this.disposed || token !== this.revision) {
          if (this.disposed || (this.carRequest?.job !== nextCar && vehicle !== this.car)) vehicle.dispose()
          if (parked && (this.disposed || (this.parkedRequest?.job !== nextRoad && parked !== this.parked)))
            parked.dispose()
          return
        }
        const vehicleChanged = vehicle !== this.car
        if (vehicleChanged) {
          if (this.car) {
            this.car.group.removeFromParent()
            this.car.dispose()
          }
          this.car = vehicle
          this.dirtyCamera = true
        }
        if (this.parked !== parked) {
          this.parked?.dispose()
          this.parked = parked
          this.parkedKey = key
          this.dirtyCamera = true
        }
        if (
          parked &&
          (p.scene.roadPosition !== this.proj?.scene.roadPosition ||
            p.scene.roadLane !== this.proj?.scene.roadLane ||
            p.scene.lens?.focalLength !== this.proj?.scene.lens?.focalLength)
        )
          this.dirtyCamera = true
        this.carRequest = undefined
        this.parkedRequest = undefined
        this.pending = false
        this.proj = p
        this.previewLayer = undefined
        this.previewGroup = undefined
        parked.attach(vehicle, this.prints, p.scene)
        this.matchScene()
        parked.setGraphics(this.preferences)
        this.prints.detail(detailed(this.preferences.quality))
        this.prints.update(p, draft, this.textureBudget())
        vehicle.update(p)
        if (this.renderer) this.renderer.toneMappingExposure = Math.pow(2, p.scene.exposure)
        this.invalidate(draft)
      })
      .catch((error: unknown) => {
        if (!this.disposed && token === this.revision) {
          this.pending = true
          this.carRequest = undefined
          this.parkedRequest = undefined
          nextRoad
            ?.then((r) => {
              if (r !== this.parked) r.dispose()
            })
            .catch(() => {})
          console.error('Resource load', error)
          this.hooks.status('failed', error instanceof Error ? error.message : '资源加载失败')
        }
      })
  }
  resize(width: number, height: number, left: number, right: number, top = 0, bottom = 0) {
    if (width < 2 || height < 2) return
    if (
      this.width === width &&
      this.height === height &&
      this.left === left &&
      this.right === right &&
      this.top === top &&
      this.bottom === bottom
    )
      return
    this.width = width
    this.height = height
    this.left = left
    this.right = right
    this.top = top
    this.bottom = bottom
    this.benchmark?.interrupt()
    this.matchScene()
    this.dirtyCamera = true
    this.invalidate()
  }
  get editBounds() {
    // Measured by the editor's ResizeObserver. No layout reads in a pointermove.
    const verticalMargin = Math.min(this.height * 0.14, 86)
    const top = Math.max(this.top, Math.min(66, this.height * 0.1))
    const bottom = this.height - Math.max(this.bottom, verticalMargin)
    // In the compact layout the selection bar floats above the camera strip.
    const selection = this.bottom ? clamp(bottom - top - 112, 0, 43) : 0
    return {
      left: Math.max(0, this.left),
      right: this.width - Math.max(0, this.right),
      top,
      bottom: bottom - selection,
    }
  }
  private position(width: number, height: number, exporting = false) {
    if (!this.car) return
    const cam = this.camera
    const { angle, pitch, zoom, panX, panY } = this.cameraState
    const car = this.car.car,
      L = car.length
    const left = exporting ? 0 : this.left,
      right = exporting ? 0 : this.right,
      top = exporting ? 0 : this.top,
      bottom = exporting ? 0 : this.bottom
    const w = Math.max(width * 0.38, width - left - right),
      h = Math.max(height * 0.26, height - top - bottom)
    const focal = this.proj?.scene.lens?.focalLength
    const gateW = w * (exporting ? 0.883 : 0.982)
    const gateH = h * (exporting ? 0.72 : bottom > height * 0.3 && top > 0 ? 0.81 : 0.685)
    const requested = focal ? focalPixels(w, h, focal) : 0
    let dist = L * 1.49
    const eye = new T.Vector3(
      -Math.sin(angle) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(angle) * Math.cos(pitch),
    )
    this.target.set(0, Math.min(0.155 * L, car.height * 0.52), 0)
    // A longer lens is paired with a real dolly move. Bound the distance
    // from the support points of the actual shell, including asymmetrical
    // bumpers and mirrors. The district can shorten the boom near a wall.
    if (requested) {
      if (this.dirtyCamera || exporting || !this.lensDistance) {
        cam.position.copy(this.target).add(eye)
        cam.lookAt(this.target)
        cam.updateMatrixWorld()
        const sample = new T.Vector3()
        let back = 0
        for (const point of this.car.points) {
          sample.copy(point).applyMatrix4(cam.matrixWorldInverse)
          back = Math.max(
            back,
            1 +
              sample.z +
              Math.max(
                0.38,
                (2 * requested * Math.abs(sample.x)) / gateW,
                (2 * requested * Math.abs(sample.y)) / gateH,
              ),
          )
        }
        this.lensDistance = back
      }
      dist = this.lensDistance
    }
    cam.far = this.proj?.scene.scene === 'studio' ? 48 : 880
    cam.position
      .copy(eye)
      .multiplyScalar(this.parked?.distance(eye, dist) ?? dist)
      .add(this.target)
    cam.lookAt(this.target)
    cam.aspect = width / height
    cam.updateMatrixWorld()
    // Fit actual vertex samples, not a loose box. Keep the wheel contact patches in frame.
    if (this.dirtyCamera || exporting) {
      let lx = 1,
        hx = -1,
        ly = 1,
        hy = -1
      const v = new T.Vector3()
      for (const point of this.car.points) {
        v.copy(point).applyMatrix4(cam.matrixWorldInverse)
        const x = v.x / -v.z,
          y = v.y / -v.z
        if (x < lx) lx = x
        if (x > hx) hx = x
        if (y < ly) ly = y
        if (y > hy) hy = y
      }
      const f = Math.min(gateW / (hx - lx), gateH / (hy - ly), requested || Infinity)
      const fov = (2 * Math.atan(height / (2 * f)) * 180) / Math.PI
      this.fitted = { fov, shiftX: (hx + lx) * f * 0.5, shiftY: (hy + ly) * f * 0.5 }
      this.dirtyCamera = exporting
    }
    const { fov, shiftX, shiftY } = this.fitted
    cam.fov = fov
    cam.userData.itaFilmGate = Math.max(w, h) / height
    cam.zoom = zoom
    cam.updateProjectionMatrix()
    const offsetX = (left - right) * 0.5 + panX * w - shiftX * zoom
    const offsetY = (top - bottom) * 0.5 + panY * h + shiftY * zoom + h * 0.018
    cam.projectionMatrix.elements[8] = (-offsetX * 2) / width
    cam.projectionMatrix.elements[9] = (offsetY * 2) / height
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  private textureBudget() {
    const limit =
      this.device === 'webgl' || this.software
        ? Math.min(8192, this.renderer?.capabilities.maxTextureSize ?? 8192)
        : this.maxPrint
    // At inspection distances an unscaled print would smear a 4K source across
    // a magnified door. Spend the larger texture budget on idle frames only.
    const pixels =
      Math.max(1, this.width - this.left - this.right) *
      this.cameraState.zoom *
      Math.min(2, Math.max(1.45, window.devicePixelRatio))
    return paintResolution(this.preferences.quality, pixels, limit)
  }
  private render(draft = false, exportWidth?: number, exportHeight?: number, variant?: Project) {
    if (!this.car || !this.proj || this.disposed) return
    const width = exportWidth || this.width,
      height = exportHeight || this.height
    const exporting = !!exportWidth
    const output = exporting
      ? { width, height, capped: false }
      : resolution(
          {
            width,
            height,
            quality: this.preferences.quality,
            device: this.device,
            dpr: window.devicePixelRatio,
            maxSide: this.maxBuffer,
          },
          draft ? 'draft' : 'edit',
          this.draftScale,
          this.requested.quality === 'adaptive',
        )
    const { width: rw, height: rh } = output
    if (!exporting) this.capped = output.capped
    this.position(width, height, exporting)
    if (!draft && !exporting) this.prints.update(this.proj, false, this.textureBudget())
    const { renderer, camera, parked } = this
    if (!parked) return
    if (renderer && (this.canvas.width !== rw || this.canvas.height !== rh)) renderer.setSize(rw, rh, false)
    parked.draw(
      variant ?? this.proj,
      this.prints,
      camera,
      rw,
      rh,
      draft,
      exporting,
      undefined,
      undefined,
      !!this.previewLayer,
    )
    if (!draft && !exporting && !this.pending && !this.benchmark?.running) {
      if (this.renderer) {
        if (rw !== this.rainWidth || rh !== this.rainHeight) this.rainBudget.reset(true)
        this.rainWidth = rw
        this.rainHeight = rh
      }
      this.hooks.status('ready')
    }
  }
  // A stationary scene is rendered once. In wet scenes keep motion separate
  // from edits, hit tests, autosave, camera settling and tiled exports.
  private prepareWeatherFrame() {
    if (
      this.disposed ||
      document.hidden ||
      this.benchmark?.running ||
      this.hold.size ||
      this.capturing ||
      this.dragging ||
      this.pending ||
      this.frame ||
      this.previewLayer ||
      this.proj?.scene.weather !== 'rain' ||
      this.proj.scene.scene === 'studio' ||
      this.rendered !== this.proj ||
      !this.parked
    )
      return false
    if (!this.reduceMotion.matches) return true
    // A frame can observe reduced motion before a media-query notification.
    // Restore the inspection buffer whichever path stops the rain first.
    if (
      this.rainWidth &&
      this.rainHeight &&
      (this.canvas.width !== this.rainWidth || this.canvas.height !== this.rainHeight)
    )
      this.invalidate()
    return false
  }
  private weatherTick = (now: number) => {
    this.animation = 0
    if (!this.prepareWeatherFrame()) return
    const dt = this.previousRain ? Math.min(0.1, (now - this.previousRain) / 1000) : 1 / 60
    // Skip surplus refresh slots on 120/144 Hz displays, without halving
    // the rate on panels that report 16.6 instead of 16.7 ms.
    if (now >= this.rainTime - 0.8) {
      this.rainTime = nextDeadline(this.rainTime, now)
      this.previousRain = now
      try {
        this.perf.begin('rain')
        if (this.renderer && this.rainGpu && this.rainWidth && this.rainHeight) {
          // Keep the full static mirror. Reduce only the live pass if the
          // current GPU cannot sustain this view's inspection resolution.
          const scale = this.requested.quality === 'adaptive' ? this.rainBudget.scale : 1
          const w = Math.max(1, Math.round(this.rainWidth * scale))
          const h = Math.max(1, Math.round(this.rainHeight * scale))
          if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false)
          const gpu = this.rainGpu.begin(this.rainFrames++)
          try {
            const painted = this.parked!.animate(this.camera, dt, scale)
            this.perf.end(!!painted, gpu)
          } finally {
            this.rainGpu.end()
          }
          this.rainBudget.record(now, this.requested.quality, false, false, gpu)
        } else this.perf.end(!!this.parked!.animate(this.camera, dt))
      } catch (error) {
        this.perf.cancel()
        console.warn('雨景动画已暂停', error)
        this.hold.add('rain-error')
        return
      }
    }
    this.animation = requestAnimationFrame(this.weatherTick)
  }
  private syncWeather = () => {
    if (document.hidden) this.perf.reset()
    if (document.hidden && this.benchmark?.running) {
      this.benchmark.interrupt()
      this.invalidate()
    }
    if (!document.hidden) this.benchmark?.schedule()
    if (this.animation) cancelAnimationFrame(this.animation)
    this.animation = this.previousRain = this.rainTime = 0
    this.rainBudget.reset()
    if (this.prepareWeatherFrame()) this.animation = requestAnimationFrame(this.weatherTick)
  }
  holdMotion(reason: string, hold: boolean) {
    if (hold === this.hold.has(reason)) return
    if (hold) {
      if (reason === 'context' || reason === 'road') this.perf.reset()
      const running = this.benchmark?.running
      this.benchmark?.interrupt()
      if (running && reason !== 'context') this.invalidate()
      this.hold.add(reason)
    } else this.hold.delete(reason)
    if (reason === 'road') {
      if (
        hold &&
        !this.capturing &&
        !this.previewLayer &&
        this.renderer &&
        (detailed(this.preferences.quality) ||
          this.canvas.width * this.canvas.height > 4000000 ||
          this.textureBudget() > 4096)
      ) {
        this.suspended = true
        cancelAnimationFrame(this.frame)
        this.frame = 0
        clearTimeout(this.finishTimer)
        this.stop()
        this.parked?.releaseTargets()
        // CanvasTexture.dispose releases GL storage, not the source canvas.
        this.prints.dispose()
      } else if (!hold && this.suspended) {
        this.suspended = false
        this.refreshGraphics()
        this.invalidate()
      }
    }
    this.syncWeather()
  }
  // A transform gesture produces a transient render only. The store and its
  // subscribers receive one final change on pointerup, with a single undo.
  get interactive() {
    return this.dragging || !!this.previewLayer
  }
  get transient() {
    return this.previewLayer
  }
  get transients() {
    return this.previewGroup
  }
  preview(project: Project, layer: Decal, group?: readonly Decal[]) {
    if (this.disposed || this.pending || this.capturing || this.proj !== project || !this.car) return
    if (this.frame) cancelAnimationFrame(this.frame)
    this.frame = 0
    clearTimeout(this.finishTimer)
    this.dragging = false
    this.benchmark?.interrupt()
    this.previewLayer = layer
    this.previewGroup = group
    this.rendered = undefined
    this.perf.begin('layer')
    try {
      if (group && group.length > 1) this.prints.previewBatch(project, layer.face, group)
      else this.prints.preview(project, layer, this.renderer)
      this.render(true)
      this.perf.end()
    } finally {
      this.perf.cancel()
    }
    this.canvas.dispatchEvent(new Event('framepaint'))
  }
  clearPreview() {
    if (!this.previewLayer) return
    this.previewLayer = undefined
    this.previewGroup = undefined
    this.invalidate()
  }
  invalidate(draft = false) {
    if (this.disposed || this.suspended) return
    this.benchmark?.interrupt()
    this.dragging = draft
    clearTimeout(this.finishTimer)
    if (!this.frame && !this.capturing)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        try {
          const now = performance.now()
          if (this.dragging && !this.software && this.draftStart) {
            const elapsed = now - this.draftStart
            if (elapsed > 55 && elapsed < 350) this.draftScale = Math.max(0.64, this.draftScale - 0.12)
          } else if (!this.dragging) this.draftScale = 1
          this.draftStart = this.dragging ? now : 0
          this.perf.begin(this.dragging ? 'camera' : 'edit')
          try {
            this.render(this.dragging)
            this.perf.end()
          } finally {
            this.perf.cancel()
          }
          this.rendered = this.dragging ? undefined : this.proj
          this.canvas.dispatchEvent(new Event('framepaint'))
          // Start the refinement clock *after* a draft. A slow frame must never queue
          // a full-quality render in the middle of the next pointer move.
          if (!this.dragging) this.syncWeather()
          if (this.dragging)
            this.finishTimer = window.setTimeout(() => {
              this.invalidate()
            }, 165)
        } catch (e) {
          console.error('Render', e)
          this.hooks.status('failed', '三维渲染失败，请检查浏览器的图形加速')
        }
      })
  }
  setCamera(next: Partial<CameraState>, draft = false) {
    const state = { ...this.cameraState, ...next }
    state.pitch = clamp(state.pitch, -0.068, 1.5705)
    state.zoom = clamp(state.zoom, 0.42, 5)
    state.panX = clamp(state.panX, -2.5, 2.5)
    state.panY = clamp(state.panY, -2.5, 2.5)
    if (state.angle !== this.cameraState.angle || state.pitch !== this.cameraState.pitch)
      this.dirtyCamera = true
    this.cameraState = state
    this.hooks.camera(state)
    this.invalidate(draft)
  }
  stop() {
    cancelAnimationFrame(this.tween)
    this.tween = 0
  }
  go(view: View, animate = true) {
    this.stop()
    const [angle, pitch, zoom] = shots[view]
    const start = this.cameraState,
      end = { angle, pitch, zoom, view, panX: 0, panY: view === 'hood' ? -0.265 : 0 }
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.setCamera(end)
      return
    }
    const delta = Math.atan2(Math.sin(angle - start.angle), Math.cos(angle - start.angle))
    const started = performance.now()
    const tick = (time: number) => {
      const t = clamp((time - started) / 480)
      if (t >= 1) {
        this.setCamera(end)
        this.tween = 0
        return
      }
      const f = t * t * (3 - 2 * t)
      this.setCamera(
        {
          angle: start.angle + delta * f,
          pitch: T.MathUtils.lerp(start.pitch, pitch, f),
          zoom: T.MathUtils.lerp(start.zoom, zoom, f),
          view,
          panX: start.panX * (1 - f),
          panY: T.MathUtils.lerp(start.panY, end.panY, f),
        },
        true,
      )
      this.tween = requestAnimationFrame(tick)
    }
    this.tween = requestAnimationFrame(tick)
  }
  zoom(next: number, x?: number, y?: number) {
    this.stop()
    const { zoom, panX, panY } = this.cameraState,
      newZ = clamp(next, 0.42, 5)
    const offset: Partial<CameraState> = { zoom: newZ }
    if (x != null && y != null) {
      const rect = this.canvas.getBoundingClientRect()
      const rx =
        (x - rect.left - (this.width + this.left - this.right) / 2) / (this.width - this.left - this.right)
      const ry =
        (y - rect.top - (this.height + this.top - this.bottom) / 2) / (this.height - this.top - this.bottom)
      offset.panX = rx + ((panX - rx) * newZ) / zoom
      offset.panY = ry + ((panY - ry) * newZ) / zoom
    } else if (newZ <= 1) {
      offset.panX = offset.panY = 0
    }
    this.setCamera(offset, true)
  }
  focusWheel() {
    const car = this.car?.car
    const imported = car?.wheelCalibration
    const front = imported && imported.mode !== 'locked' && imported.hubs[0]
    const axle = car?.source
      ? front && [front.x, front.y, front.z, front.radius]
      : car && (axleData as Record<string, { front: number[] }>)[car.id]?.front
    if (!axle || this.pending || this.capturing) throw Error('请等待车辆加载完成')
    const [x, y, z, radius] = axle
    this.go('left', false)
    this.setCamera({ panX: 0, panY: 0, zoom: 1, angle: 0.17, pitch: 0.046 })
    this.position(this.width, this.height)
    const center = new T.Vector3(x, y, z).project(this.camera)
    const top = new T.Vector3(x, y + radius, z).project(this.camera)
    const right = new T.Vector3(x + radius, y, z).project(this.camera)
    return this.frameDetail(center, 2 * Math.abs(right.x - center.x), 2 * Math.abs(top.y - center.y))
  }
  focusLayer(layer: Decal, subject = true) {
    if (!this.car || this.pending || this.capturing || !this.proj)
      throw Error('请等当前车型载入后再查看图层')
    const car = this.car.car
    const a = assetById(layer.assetId, this.proj)
    const region = subject && a && (a.type === 'hero' || a.focus) ? focusBox(a, layer) : layer
    const W = this.width,
      H = this.height
    this.go(layer.face, false)
    this.setCamera({ panX: 0, panY: 0, zoom: 1 })
    this.position(W, H)
    const at = (u: number, v: number) => onBody(car, layerPoint(region, u, v)).project(this.camera)
    const bounds = new T.Box3().setFromPoints([at(0, 0), at(0, 1), at(1, 0), at(1, 1)])
    const size = bounds.getSize(new T.Vector3())
    const center = at(0.5, 0.5)
    return this.frameDetail(center, size.x, size.y)
  }
  private frameDetail(center: T.Vector3, width: number, height: number) {
    const W = this.width,
      H = this.height
    const w = Math.max(W * 0.38, W - this.left - this.right),
      h = Math.max(H * 0.26, H - this.top - this.bottom)
    const zoom = clamp(Math.min((1.47 * w) / (width * W), (1.41 * h) / (height * H)), 1, 5)
    const panX = (zoom * (this.left - this.right - center.x * W) * 0.5) / w
    const panY = (zoom * (this.top - this.bottom + center.y * H) * 0.5) / h + (zoom - 1) * 0.018
    this.setCamera({ panX, panY, zoom })
    return this.cameraState
  }
  // The next RAF alone does not guarantee that a pending edit has reached
  // the canvas. In particular, a slow WebGL queue can take multiple seconds
  // before presenting the first rear view. Wait on the renderer itself.
  private waitForFrame(painting: boolean, remaining: number, signal?: AbortSignal) {
    return new Promise<void>((resolve) => {
      let raf = 0
      const done = () => {
        clearTimeout(timer)
        if (raf) cancelAnimationFrame(raf)
        this.canvas.removeEventListener('framepaint', done)
        document.removeEventListener('visibilitychange', done)
        signal?.removeEventListener('abort', done)
        resolve()
      }
      // A cancelled tween or superseded project may never emit framepaint.
      const timer = window.setTimeout(done, Math.min(1000, remaining))
      if (painting) this.canvas.addEventListener('framepaint', done)
      else raf = requestAnimationFrame(done)
      document.addEventListener('visibilitychange', done)
      signal?.addEventListener('abort', done)
    })
  }
  async settled(project: Project, signal?: AbortSignal) {
    signal?.throwIfAborted()
    const painting = () => !!(this.frame || this.tween || (this.dragging && this.rendered !== project))
    let until = 0,
      hardStop = 0
    while (!this.disposed && !this.capturing && !this.previewLayer) {
      const job = this.ready
      await job
      signal?.throwIfAborted()
      if (this.disposed || this.capturing || this.previewLayer || document.hidden) break
      // Always allow a layout turn for React and ResizeObserver. Start the
      // time budget after the vehicle and the first set of images are ready.
      if (!until) {
        until = performance.now() + 15_000
        hardStop = until + 30_000
      }
      const frame = this.frame,
        tween = this.tween
      const remaining = until - performance.now()
      if (remaining <= 0) break
      await this.waitForFrame(painting(), remaining, signal)
      signal?.throwIfAborted()
      if (job === this.ready && (this.proj !== project || !painting())) break
      // A slow GPU can still be making progress (a queued camera frame
      // followed by a full paint). Only extend on a *new* frame or job,
      // never on timer ticks or unrelated framepaint notifications.
      if (job !== this.ready || frame !== this.frame || tween !== this.tween)
        until = Math.min(hardStop, performance.now() + 15_000)
    }
    if (
      this.disposed ||
      this.capturing ||
      this.pending ||
      this.previewLayer ||
      !this.car ||
      this.proj !== project
    )
      throw Error('画布正在更新，请稍后重试')
    if (this.rendered !== project || this.frame || this.tween) throw Error('请等待视角或设计更新后再试')
  }
  async uvTemplate(project: Project, layout: UVLayout, size: number, wire: boolean, signal?: AbortSignal) {
    const { drawUVTemplate } = await import('./uvTemplate')
    await this.settled(project, signal)
    return drawUVTemplate(this.car!, layout, size, wire, signal)
  }
  async uvUnderlay(project: Project, size: number, signal?: AbortSignal, progress?: (n: number) => void) {
    const skin = project.skin
    if (!skin || skin.carId !== project.carId) throw Error('请先应用一张 UV 贴图')
    const { downloadUnderlay } = await import('./uvBake')
    await this.settled(project, signal)
    return downloadUnderlay(this.car!, this.prints, skin, size, signal, progress)
  }
  async projectedUnderlay(project: Project, signal?: AbortSignal) {
    const skin = project.skin
    if (!skin || skin.carId !== project.carId) throw Error('请先应用一张 UV 贴图')
    const { reprojectForTesla } = await import('./uvBake')
    await this.settled(project, signal)
    return reprojectForTesla(this.car!, this.prints, skin, signal)
  }
  pick(x: number, y: number): SurfacePoint | null {
    const point = this.hitTest(x, y)
    return point && this.proj && protectedAt(this.proj, point) ? null : point
  }
  private hitTest(x: number, y: number): SurfacePoint | null {
    if (!this.car || this.pending || this.capturing) return null
    const rect = this.canvas.getBoundingClientRect()
    if (x < rect.left || y < rect.top || x >= rect.right || y >= rect.bottom) return null
    const ndc = this.pointer.set(
      ((x - rect.left) / rect.width) * 2 - 1,
      1 - ((y - rect.top) / rect.height) * 2,
    )
    this.raycaster.setFromCamera(ndc, this.camera)
    const hit = this.raycaster.intersectObjects(this.car.meshes, false, this.intersections)[0]
    this.intersections.length = 0
    if (!hit || !(hit.object instanceof T.Mesh) || hit.object.material !== this.car.paint) return null
    const n = hit.normal || hit.face?.normal
    if (!n) return null
    return projectPoint(
      hit.point,
      n.clone().transformDirection(hit.object.matrixWorld),
      this.car.car.length,
      hit.object.geometry.getAttribute('_region')?.getX(hit.face!.a) ?? 0,
    )
  }
  poster(project: Project) {
    if (
      !this.car ||
      this.disposed ||
      this.pending ||
      this.capturing ||
      this.dragging ||
      this.previewLayer ||
      project !== this.rendered ||
      this.width < 2
    )
      return
    const c = document.createElement('canvas')
    c.width = Math.min(this.canvas.width, 1180)
    c.height = Math.round((c.width * this.canvas.height) / this.canvas.width)
    const ctx = c.getContext('2d', { alpha: false })
    if (!ctx) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.canvas, 0, 0, c.width, c.height)
    const url = c.toDataURL('image/webp', 0.82)
    const aspect = c.width / c.height
    c.width = c.height = 1
    return { image: url, aspect }
  }
  get ready() {
    return this.assets
  }
  get isExporting() {
    return this.capturing
  }
  // Keep the exact camera, lighting, UV and decals for each swatch. Only the
  // physical finish changes. Intermediate swatches never enter edit history.
  async compareFinishes(
    original: Project,
    order: Finish[],
    ready: (finish: Finish, frame: Blob) => void,
    signal: AbortSignal,
  ) {
    await this.assets
    signal.throwIfAborted()
    if (
      this.disposed ||
      this.capturing ||
      this.pending ||
      !this.car ||
      this.proj !== original ||
      !this.parked
    )
      throw Error('请等车身更新完成后再试')
    this.stop()
    cancelAnimationFrame(this.frame)
    this.frame = 0
    clearTimeout(this.finishTimer)
    this.benchmark?.interrupt()
    this.capturing = true
    try {
      this.prints.update(original, false, this.textureBudget())
      for (const finish of order) {
        signal.throwIfAborted()
        const variant = { ...original, paint: { ...original.paint, finish } }
        this.car.update(variant)
        this.render(false, 1920, 1080, variant)
        const frame = await captureBlob(this.canvas)
        signal.throwIfAborted()
        if (this.disposed || this.proj !== original || this.renderer?.getContext().isContextLost())
          throw Error('视图已变化，请重新对比')
        ready(finish, frame)
      }
    } finally {
      this.capturing = false
      this.dirtyCamera = true
      if (!this.disposed && this.proj && this.parked) {
        this.car.update(this.proj)
        this.restoreFrame()
      }
    }
  }
  private async tiledSnapshot(
    width: number,
    height: number,
    maxSize: number,
    format: string,
    progress?: (msg: string) => void,
    signal?: AbortSignal,
  ) {
    const renderer = this.renderer!
    const context = renderer.getContext()
    const tiles = tilesFor(width, height, maxSize, 128)
    const photo = document.createElement('canvas')
    photo.width = width
    photo.height = height
    const ctx = photo.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!ctx || photo.width !== width || photo.height !== height)
      throw Error('当前浏览器不支持该画布尺寸，请降低导出尺寸')
    const freeze = document.createElement('canvas')
    freeze.width = this.canvas.width
    freeze.height = this.canvas.height
    freeze.setAttribute('aria-hidden', 'true')
    freeze.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
    freeze.getContext('2d', { alpha: false })?.drawImage(this.canvas, 0, 0)
    this.canvas.after(freeze)
    try {
      const token = this.revision
      this.position(width, height, true)
      const camera = this.camera.clone()
      renderer.setSize(tiles[0].width, tiles[0].height, false)
      if (context.drawingBufferWidth !== tiles[0].width || context.drawingBufferHeight !== tiles[0].height)
        throw Error('显存不足，浏览器缩小了画布，请降低输出尺寸')
      renderer.setRenderTarget(null)
      for (const [i, tile] of tiles.entries()) {
        progress?.('分块渲染 ' + (i + 1) + ' / ' + tiles.length)
        await new Promise<void>((resolve) => window.setTimeout(resolve, 18))
        signal?.throwIfAborted()
        if (this.disposed || token !== this.revision) throw Error('工程已更改，请重新导出')
        renderer.clear()
        // Reuse the complete camera's probe, mirror and weather across tiles.
        this.parked!.draw(
          this.proj!,
          this.prints,
          cropCamera(camera, tile),
          tile.width,
          tile.height,
          false,
          true,
          tile,
          camera,
        )
        const b = tile.bleed,
          w = tile.width - 2 * b,
          h = tile.height - 2 * b
        ctx.drawImage(this.canvas, b, b, w, h, tile.x + b, tile.y + b, w, h)
        if (context.isContextLost()) throw Error('可用显存不足，请降低分辨率')
      }
      progress?.('正在编码 ' + width + ' × ' + height + '…')
      return await captureBlob(photo, format)
    } finally {
      freeze.remove()
      freeze.width = freeze.height = photo.width = photo.height = 1
    }
  }
  async snapshot(
    width: number,
    height: number,
    format = 'image/png',
    progress?: (msg: string) => void,
    samples: PhotoSamples = 1,
    signal?: AbortSignal,
  ) {
    signal?.throwIfAborted()
    let assets
    do {
      assets = this.assets
      await assets
    } while (assets !== this.assets)
    if (this.capturing) throw Error('正在生成上一张照片')
    this.stop()
    if (!this.car || !this.proj || this.pending) throw Error('还没有可导出的模型')
    const gl = this.renderer?.getContext()
    const maxBuffer = gl
      ? Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS))
      : 0
    cancelAnimationFrame(this.frame)
    this.frame = 0
    clearTimeout(this.finishTimer)
    this.benchmark?.interrupt()
    this.capturing = true
    const factor = Math.max(width, height) * this.cameraState.zoom
    const printSize =
      factor > this.maxPrint || this.textureBudget() > this.maxPrint
        ? Math.min(8192, this.renderer?.capabilities.maxTextureSize ?? 8192)
        : this.maxPrint
    try {
      this.prints.update(this.proj, false, printSize)
      signal?.throwIfAborted()
      if (samples > 1 || Math.max(width, height) > 8192) {
        const token = this.revision
        const { renderPhoto } = await import('./photo')
        const validate = () => {
          signal?.throwIfAborted()
          if (this.disposed || token !== this.revision || this.suspended || !this.parked)
            throw Error('工程已更改，请重新导出')
          if (gl?.isContextLost()) throw Error('可用显存不足，请降低分辨率')
        }
        validate()
        this.position(width, height, true)
        return await renderPhoto({
          canvas: this.canvas,
          renderer: this.renderer,
          camera: this.camera.clone(),
          width,
          height,
          format,
          samples,
          signal,
          validate,
          progress: (done, total, encoding) =>
            progress?.(
              encoding ? t('正在编码 {0} × {1}…', width, height) : t('采样渲染 {0} / {1}', done, total),
            ),
          draw: (camera, tile, fullCamera) =>
            this.parked!.draw(
              this.proj!,
              this.prints,
              camera,
              tile.width,
              tile.height,
              false,
              true,
              tile,
              fullCamera,
            ),
        })
      }
      if (gl && (width * height > 8800000 || Math.max(width, height) > maxBuffer))
        return await this.tiledSnapshot(width, height, maxBuffer, format, progress, signal)
      this.render(false, width, height)
      if (gl && (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height))
        throw Error('显存不足，请降低输出尺寸')
      if (gl?.isContextLost()) throw Error('可用显存不足，请降低分辨率')
      return await captureBlob(this.canvas, format)
    } finally {
      this.capturing = false
      this.dirtyCamera = true
      if (!this.disposed) this.restoreFrame()
    }
  }
  private restoreFrame() {
    // Export cancels draft refinement. The restored editor frame is the
    // authoritative frame for hit tests, autosave and stationary weather.
    this.dragging = false
    this.refreshGraphics()
    this.render()
    this.rendered = this.proj
    this.canvas.dispatchEvent(new Event('framepaint'))
    this.syncWeather()
  }
  dispose() {
    this.disposed = true
    this.benchmark?.interrupt()
    graphics.recommended = 'adaptive'
    this.unsubscribe()
    this.revision++
    clearTimeout(this.finishTimer)
    cancelAnimationFrame(this.frame)
    this.stop()
    this.canvas.removeEventListener('webglcontextlost', this.contextLost)
    this.canvas.removeEventListener('webglcontextrestored', this.restored)
    this.car?.dispose()
    this.parked?.dispose()
    this.prints.dispose()
    this.indexing?.abort()
    cancelAnimationFrame(this.animation)
    document.removeEventListener('visibilitychange', this.syncWeather)
    this.reduceMotion.removeEventListener('change', this.syncWeather)
    this.perf.dispose()
    this.rainGpu?.dispose()
    this.renderer?.dispose()
  }
}
