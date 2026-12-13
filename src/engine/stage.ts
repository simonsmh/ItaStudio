import { cropCamera, tilesFor } from './tiles'
import { protectedAt } from '../studio/zones'
import { onBody, layerPoint, prepareGuide, loadGuide } from './guides'
import { loadPanorama } from './panorama'
import { SoftwareRenderer } from './software/renderer'
import * as T from 'three'
import { Vehicle, disposeObject, loader, projectPoint } from './surfaces'
import { loadPrintAssets, Prints } from './print'
import { Location, freeEnvironment, loadEnvironment, type EnvironmentMap } from './location'
import {
  clamp,
  type Car,
  type Project,
  type Finish,
  type Panorama,
  type CameraState,
  type View,
  type Decal,
  type SurfacePoint,
} from '../studio/types'
import { focusBox } from '../studio/layout'
import { assetById, carById } from '../data/library'
import type { Parked } from './roads/parked'
import { sceneInfo } from '../data/scenes'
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
  readonly renderer?: T.WebGLRenderer
  readonly cpu?: SoftwareRenderer
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(29, 1, 0.05, 126)
  readonly target = new T.Vector3()
  readonly location = new Location(this.scene)
  readonly raycaster = new T.Raycaster()
  readonly prints: Prints
  readonly software: boolean
  private proj?: Project
  private rendered?: Project
  private car?: Vehicle
  private assets?: Promise<void>
  private mediaRequest?: { id: string; item?: Panorama; job: Promise<EnvironmentMap> }
  private carRequest?: { car: Car; job: Promise<Vehicle> }
  private parked?: Parked
  private parkedKey = ''
  private parkedRequest?: { key: string; job: Promise<Parked> }
  private currentPanorama?: Panorama
  private sceneId = ''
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
  private pending = false
  private capturing = false
  private disposed = false
  private dragging = false
  private tween = 0
  private maxPrint: number
  private size = new T.Vector2()
  private fitted: { fov: number; shiftX: number; shiftY: number } = { fov: 29, shiftX: 0, shiftY: 0 }
  cameraState: CameraState = { ...home }
  constructor(
    readonly canvas: HTMLCanvasElement,
    private hooks: Hooks,
    mode = new URLSearchParams(location.search).get('renderer') || 'auto',
  ) {
    const probe = mode === 'cpu' ? null : document.createElement('canvas').getContext('webgl2')
    const ext = probe?.getExtension('WEBGL_debug_renderer_info')
    const device = ext ? String(probe?.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    this.software =
      mode === 'cpu' ||
      !probe ||
      (mode !== 'webgl' && /SwiftShader|llvmpipe|software|Microsoft Basic/i.test(device))
    probe?.getExtension('WEBGL_lose_context')?.loseContext()
    if (this.software) {
      this.cpu = new SoftwareRenderer(canvas)
      this.maxPrint = 4096
      this.prints = new Prints(this.maxPrint, 8, true)
      return
    }
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    this.renderer.autoClear = false
    this.renderer.toneMapping = T.NeutralToneMapping
    this.renderer.outputColorSpace = T.SRGBColorSpace
    this.maxPrint = Math.min(this.renderer.capabilities.maxTextureSize, 4096)
    this.prints = new Prints(this.maxPrint, this.renderer.capabilities.getMaxAnisotropy())
    this.canvas.addEventListener('webglcontextlost', this.contextLost)
    this.canvas.addEventListener('webglcontextrestored', this.restored)
  }
  private contextLost = (e: Event) => {
    e.preventDefault()
    this.hooks.status('failed', '显存暂时不足，等待恢复')
  }
  private restored = () => {
    this.hooks.status('loading')
    this.invalidate()
  }
  private loadCar(car: Car) {
    if (this.car?.car === car) return Promise.resolve(this.car)
    if (!car.source && this.car?.car.id === car.id) return Promise.resolve(this.car)
    if (this.carRequest?.car === car) return this.carRequest.job
    const job = loader(!!car.source)
      .loadAsync(car.source || './vehicles/' + car.id + '.glb')
      .then((g) => {
        if (this.disposed) {
          disposeObject(g.scene)
          throw Error('已关闭')
        }
        return new Vehicle(g.scene, car, this.prints)
      })
    this.carRequest = { job, car }
    return job
  }
  private environment(id: string, item?: Panorama) {
    if (!this.parked && this.sceneId === id && this.currentPanorama === item && this.location.media)
      return Promise.resolve(this.location.media)
    if (this.mediaRequest?.id === id && this.mediaRequest.item === item) return this.mediaRequest.job
    const job = item ? loadPanorama(item) : loadEnvironment(id)
    this.mediaRequest = { id, item, job }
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
    if (this.disposed) return
    const token = ++this.revision
    const car = carById(p),
      sceneId = p.scene.scene
    const custom = p.worlds?.find((world) => world.id === sceneId)
    const model = p.scene.setting === 'model' && !custom
    const night = (p.scene.time ?? sceneInfo(sceneId).time) === 'night'
    const key = model ? sceneId + (night ? '-night' : '-day') : ''
    const nextCar = this.loadCar(car),
      nextMedia = model ? undefined : this.environment(sceneId, custom)
    const nextRoad = model ? this.road(key, p) : undefined
    const loading =
      this.car?.car !== car ||
      this.sceneId !== sceneId ||
      this.currentPanorama !== custom ||
      key !== this.parkedKey
    if (loading) {
      this.pending = true
      this.hooks.status('loading')
    }
    this.assets = Promise.all([
      nextCar,
      nextMedia,
      nextRoad,
      loadPrintAssets(p),
      document.fonts.ready,
      this.cpu?.ready,
      car.source ? nextCar.then(prepareGuide) : loadGuide(car),
    ])
      .then(([vehicle, media, parked]) => {
        if (this.disposed || token !== this.revision) {
          if (this.disposed || (this.carRequest?.job !== nextCar && vehicle !== this.car)) vehicle.dispose()
          if (
            media &&
            (this.disposed || (this.mediaRequest?.job !== nextMedia && media !== this.location.media))
          )
            freeEnvironment(media)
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
            p.scene.roadLane !== this.proj?.scene.roadLane)
        )
          this.dirtyCamera = true
        this.carRequest = undefined
        this.mediaRequest = undefined
        this.parkedRequest = undefined
        this.sceneId = sceneId
        this.currentPanorama = custom
        if (media && media !== this.location.media) this.location.setMedia(media)
        this.pending = false
        this.proj = p
        if (parked) {
          parked.attach(vehicle, this.prints, p.scene)
        } else {
          if (vehicle.group.parent !== this.scene) this.scene.add(vehicle.group)
          vehicle.setRoadProbe(this.prints)
          this.location.configure(p, vehicle)
        }
        this.prints.update(p, draft, this.textureBudget())
        vehicle.update(p, media?.photo ?? null)
        if (this.renderer) this.renderer.toneMappingExposure = Math.pow(2, p.scene.exposure)
        this.invalidate(draft)
      })
      .catch((error: unknown) => {
        if (!this.disposed && token === this.revision) {
          this.pending = true
          this.mediaRequest = undefined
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
    this.dirtyCamera = true
    this.invalidate()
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
    // Compose the main street view inside the unobstructed lens area. Keep a
    // strip of peripheral bokeh behind the floating inspector on wide screens.
    const openGate = clamp((right / width - 0.045) * 1.1, 0, 0.295)
    this.location.uniforms.frameShift.value.x = openGate
    const w = Math.max(width * 0.38, width - left - right),
      h = Math.max(height * 0.26, height - top - bottom)
    const dist = L * 1.49
    const eye = new T.Vector3(
      -Math.sin(angle) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(angle) * Math.cos(pitch),
    )
    this.target.set(0, Math.min(0.155 * L, car.height * 0.52), 0)
    cam.far = this.parked ? 880 : 126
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
      const f = Math.min(
        (w * (exporting ? 0.883 : 0.982)) / (hx - lx),
        (h * (exporting ? 0.72 : 0.685)) / (hy - ly),
      )
      const fov = (2 * Math.atan(height / (2 * f)) * 180) / Math.PI
      this.fitted = { fov, shiftX: (hx + lx) * f * 0.5, shiftY: (hy + ly) * f * 0.5 }
      this.dirtyCamera = exporting
    }
    const { fov, shiftX, shiftY } = this.fitted
    cam.fov = fov
    cam.zoom = zoom
    cam.updateProjectionMatrix()
    const offsetX = (left - right) * 0.5 + panX * w - shiftX * zoom
    const offsetY = (top - bottom) * 0.5 + panY * h + shiftY * zoom + h * 0.018
    cam.projectionMatrix.elements[8] = (-offsetX * 2) / width
    cam.projectionMatrix.elements[9] = (offsetY * 2) / height
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  private textureBudget() {
    const limit = Math.min(8192, this.renderer?.capabilities.maxTextureSize ?? 8192)
    // At inspection distances an unscaled print would smear a 4K source across
    // a magnified door. Spend the larger texture budget on idle frames only.
    const pixels =
      Math.max(1, this.width - this.left - this.right) *
      this.cameraState.zoom *
      Math.min(2, Math.max(1.45, window.devicePixelRatio))
    return pixels > this.maxPrint * 0.93 ? limit : this.maxPrint
  }
  private render(draft = false, exportWidth?: number, exportHeight?: number, variant?: Project) {
    if (!this.car || !this.proj || this.disposed) return
    const width = exportWidth || this.width,
      height = exportHeight || this.height
    const exporting = !!exportWidth
    const pixelLimit =
      (this.parked ? (draft ? 208000 : 2100000) : draft ? 254000 : 3380000) / (width * height)
    const dpr = exporting
      ? 1
      : this.software
        ? Math.min(Math.sqrt(pixelLimit), draft ? 1 : Math.max(1.6, Math.min(2.5, window.devicePixelRatio)))
        : draft
          ? 1
          : Math.min(
              2,
              Math.max(1.4, window.devicePixelRatio),
              this.parked ? Math.sqrt(4600000 / (width * height)) : 2,
            )
    const rw = Math.max(1, Math.round(width * dpr)),
      rh = Math.max(1, Math.round(height * dpr))
    this.position(width, height, exporting)
    if (!draft && !exporting) this.prints.update(this.proj, false, this.textureBudget())
    const { renderer, location, camera } = this
    if (this.parked) {
      if (renderer && (this.canvas.width !== rw || this.canvas.height !== rh))
        renderer.setSize(rw, rh, false)
      this.parked.draw(variant ?? this.proj, this.prints, camera, rw, rh, draft, exporting)
      if (!draft && !exporting && !this.pending) this.hooks.status('ready')
      return
    }
    if (this.cpu) {
      this.cpu.render(
        this.car,
        variant ?? this.proj,
        camera,
        location,
        this.cameraState,
        this.prints,
        rw,
        rh,
        draft,
      )
      if (!draft && !exporting && !this.pending) this.hooks.status('ready')
      return
    }
    if (!renderer) return
    const size = renderer.getDrawingBufferSize(this.size)
    if (size.x !== rw || size.y !== rh) renderer.setSize(rw, rh, false)
    location.reflect(renderer, camera, this.target, rw, rh)
    renderer.setRenderTarget(null)
    renderer.clear()
    const { pitch, angle, zoom } = this.cameraState
    location.draw(renderer, camera, pitch, angle, zoom)
    renderer.render(this.scene, camera)
    if (!draft && !exporting && !this.pending) this.hooks.status('ready')
  }
  invalidate(draft = false) {
    if (this.disposed) return
    this.dragging = draft
    clearTimeout(this.finishTimer)
    if (!this.frame && !this.capturing)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        try {
          this.render(this.dragging)
          this.rendered = this.dragging ? undefined : this.proj
          this.canvas.dispatchEvent(new Event('framepaint'))
          // Start the refinement clock *after* a draft. A slow frame must never queue
          // a full-quality render in the middle of the next pointer move.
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
  focusLayer(layer: Decal, subject = true) {
    if (!this.car || this.pending || this.capturing || !this.proj)
      throw Error('请等当前车型载入后再查看图层')
    const car = this.car.car
    const a = assetById(layer.assetId, this.proj)
    const region = subject && a && (a.type === 'hero' || a.focus) ? focusBox(a, layer) : layer
    const W = this.width,
      H = this.height
    const w = Math.max(W * 0.38, W - this.left - this.right),
      h = Math.max(H * 0.26, H - this.top - this.bottom)
    this.go(layer.face, false)
    this.setCamera({ panX: 0, panY: 0, zoom: 1 })
    this.position(W, H)
    const at = (u: number, v: number) => onBody(car, layerPoint(region, u, v)).project(this.camera)
    const bounds = new T.Box3().setFromPoints([at(0, 0), at(0, 1), at(1, 0), at(1, 1)])
    const size = bounds.getSize(new T.Vector3())
    const center = at(0.5, 0.5)
    const zoom = clamp(Math.min((1.47 * w) / (size.x * W), (1.41 * h) / (size.y * H)), 1, 5)
    const panX = (zoom * (this.left - this.right - center.x * W) * 0.5) / w
    const panY = (zoom * (this.top - this.bottom + center.y * H) * 0.5) / h + (zoom - 1) * 0.018
    this.setCamera({ panX, panY, zoom })
    return this.cameraState
  }
  async settled(project: Project, signal?: AbortSignal) {
    signal?.throwIfAborted()
    let job
    let until = 0
    do {
      job = this.ready
      await job
      signal?.throwIfAborted()
      // ResizeObserver may schedule another fit after the first frame. Let
      // the projection and hit buffer settle together before reporting a hit.
      if (!until) until = performance.now() + 2600
      if (!document.hidden)
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 800)
          requestAnimationFrame(() => {
            clearTimeout(timer)
            resolve()
          })
        })
      signal?.throwIfAborted()
    } while (
      !this.disposed &&
      (job !== this.ready ||
        (!document.hidden &&
          !this.capturing &&
          this.proj === project &&
          performance.now() < until &&
          (this.frame || this.tween || (this.dragging && this.rendered !== project))))
    )
    if (this.disposed || this.capturing || this.pending || !this.car || this.proj !== project)
      throw Error('画布正在更新，请稍后重试')
    if (this.rendered !== project || this.frame || this.tween) throw Error('请等待视角或设计更新后再试')
  }
  pick(x: number, y: number): SurfacePoint | null {
    const point = this.hitTest(x, y)
    return point && this.proj && protectedAt(this.proj, point) ? null : point
  }
  private hitTest(x: number, y: number): SurfacePoint | null {
    if (!this.car || this.pending || this.capturing) return null
    const rect = this.canvas.getBoundingClientRect()
    if (this.cpu && !this.parked)
      return this.cpu.pick((x - rect.left) / rect.width, (y - rect.top) / rect.height)
    const ndc = new T.Vector2(
      ((x - rect.left) / rect.width) * 2 - 1,
      1 - ((y - rect.top) / rect.height) * 2,
    )
    this.raycaster.setFromCamera(ndc, this.camera)
    const hit = this.raycaster.intersectObjects(this.car.meshes, false)[0]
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
      (!this.location.media && !this.parked)
    )
      throw Error('请等车身更新完成后再试')
    this.stop()
    cancelAnimationFrame(this.frame)
    this.frame = 0
    clearTimeout(this.finishTimer)
    this.capturing = true
    try {
      this.prints.update(original, false, this.textureBudget())
      for (const finish of order) {
        signal.throwIfAborted()
        const variant = { ...original, paint: { ...original.paint, finish } }
        this.car.update(variant, this.parked ? null : this.location.media!.photo)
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
      if (!this.disposed && this.proj && (this.location.media || this.parked)) {
        this.car.update(this.proj, this.parked ? null : this.location.media!.photo)
        this.render()
        this.rendered = this.proj
        this.canvas.dispatchEvent(new Event('framepaint'))
      }
    }
  }
  private async tiledSnapshot(
    width: number,
    height: number,
    maxSize: number,
    format: string,
    progress?: (msg: string) => void,
  ) {
    const renderer = this.renderer!
    const context = renderer.getContext()
    const tiles = tilesFor(width, height, maxSize, this.parked ? 128 : 2)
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
      const { pitch, angle, zoom } = this.cameraState
      const camera = this.camera.clone()
      renderer.setSize(tiles[0].width, tiles[0].height, false)
      if (context.drawingBufferWidth !== tiles[0].width || context.drawingBufferHeight !== tiles[0].height)
        throw Error('显存不足，浏览器缩小了画布，请降低输出尺寸')
      if (!this.parked) this.location.reflect(renderer, camera, this.target, width, height)
      renderer.setRenderTarget(null)
      for (const [i, tile] of tiles.entries()) {
        progress?.('分块渲染 ' + (i + 1) + ' / ' + tiles.length)
        await new Promise<void>((resolve) => window.setTimeout(resolve, 18))
        if (this.disposed || token !== this.revision) throw Error('工程已更改，请重新导出')
        renderer.clear()
        // The urban backplate, panoramas and reflection share one global ray
        // field. The geometry pass uses the matching cropped frustum.
        if (this.parked) {
          this.parked.draw(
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
        } else {
          this.location.draw(renderer, camera, pitch, angle, zoom, tile)
          renderer.render(this.scene, cropCamera(camera, tile))
        }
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
  async snapshot(width: number, height: number, format = 'image/png', progress?: (msg: string) => void) {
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
    this.capturing = true
    const factor = Math.max(width, height) * this.cameraState.zoom
    const printSize =
      factor > this.maxPrint
        ? Math.min(8192, this.renderer?.capabilities.maxTextureSize ?? 8192)
        : this.maxPrint
    try {
      this.prints.update(this.proj, false, printSize)
      if (gl && (width * height > 8800000 || Math.max(width, height) > maxBuffer))
        return await this.tiledSnapshot(width, height, maxBuffer, format, progress)
      this.render(false, width, height)
      if (gl && (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height))
        throw Error('显存不足，请降低输出尺寸')
      if (gl?.isContextLost()) throw Error('可用显存不足，请降低分辨率')
      return await captureBlob(this.canvas, format)
    } finally {
      this.capturing = false
      this.dirtyCamera = true
      if (!this.disposed) {
        this.render()
        this.canvas.dispatchEvent(new Event('framepaint'))
      }
    }
  }
  dispose() {
    this.disposed = true
    this.revision++
    clearTimeout(this.finishTimer)
    cancelAnimationFrame(this.frame)
    this.stop()
    this.canvas.removeEventListener('webglcontextlost', this.contextLost)
    this.canvas.removeEventListener('webglcontextrestored', this.restored)
    this.car?.dispose()
    this.parked?.dispose()
    this.prints.dispose()
    this.location.dispose()
    this.renderer?.dispose()
    this.cpu?.dispose()
  }
}
