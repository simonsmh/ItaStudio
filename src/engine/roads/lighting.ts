import * as T from 'three'
import type { RoadOptions } from '../../studio/drive'
import type { Vehicle } from '../surfaces'
import type { Tile } from '../tiles'
import { Atmosphere, noiseField } from './atmosphere'
import { Film, Showers } from './film'
import { Pavement } from './pavement'
import type { Dynamics } from './simulation'
import type { District } from './world'

export interface RenderOptions {
  dirty: boolean
  exporting: boolean
  frames: number
  tile?: Tile
  fullCamera?: T.PerspectiveCamera
}

export function isSlowGPU(gl: WebGL2RenderingContext) {
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : ''
  return /swiftshader|llvmpipe|software raster|lavapipe|Microsoft Basic/i.test(gpu)
}

// One physical lighting pipeline serves both the standing editor and the
// moving camera. It borrows the host renderer and never owns the vehicle.
export class RoadLighting {
  readonly scene = new T.Scene()
  readonly sky: Atmosphere
  readonly probe: T.WebGLCubeRenderTarget
  readonly pavement: Pavement
  private camera: T.CubeCamera
  private lightMap?: T.WebGLRenderTarget
  private showers = new Showers()
  private film: Film
  private noise = noiseField()
  private lastProbe = -Infinity
  private lastProbeTime = -Infinity
  private previous?: RoadOptions
  private car?: Vehicle
  constructor(
    private renderer: T.WebGLRenderer,
    readonly lowPower: boolean,
  ) {
    const gl = renderer.getContext() as WebGL2RenderingContext
    const float = !!gl.getExtension('EXT_color_buffer_float')
    const mobile = matchMedia('(max-width: 760px)').matches
    const size = lowPower ? 64 : mobile ? 128 : 256
    this.probe = new T.WebGLCubeRenderTarget(size, {
      type: float ? T.HalfFloatType : T.UnsignedByteType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    this.camera = new T.CubeCamera(0.18, 856, this.probe)
    this.camera.position.y = 1.06
    this.sky = new Atmosphere(this.scene, this.noise, !lowPower && !mobile)
    this.pavement = new Pavement(this.noise, renderer.capabilities.getMaxAnisotropy())
    this.pavement.ready.catch(() => {})
    const samples = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      float ? gl.RGBA16F : gl.RGBA8,
      gl.SAMPLES,
    )
    this.film = new Film(float, !lowPower && !mobile && !!samples?.includes(4))
    this.scene.add(this.showers.root)
    this.scene.background = new T.Color(0x141527)
  }
  attach(district: District) {
    district.attachPavement(this.pavement.surface)
    this.scene.add(district.root)
    this.previous = undefined
  }
  configure(v: Vehicle, env: RoadOptions) {
    if (this.car !== v) {
      this.car?.group.removeFromParent()
      this.car = v
      this.scene.add(v.group)
      this.pavement.car(v.car)
    }
    const old = this.previous
    if (
      !old ||
      env.route !== old.route ||
      env.time !== old.time ||
      env.weather !== old.weather ||
      env.intensity !== old.intensity
    ) {
      this.sky.set(env)
      this.scene.environment = null
      this.lightMap?.dispose()
      this.lightMap = undefined
      this.lastProbe = -Infinity
    }
    this.pavement.configure(env)
    this.previous = env
  }
  refresh() {
    this.lastProbe = -Infinity
  }
  private captureEnvironment(d: Dynamics, p: RoadOptions, exporting: boolean) {
    const r = this.renderer,
      v = this.car!
    const renderHigh = exporting || p.quality === 'high'
    const minimum = renderHigh ? 0.37 : this.lowPower ? 2.74 : p.quality === 'low' ? 1.85 : 0.86
    if (
      !exporting &&
      Math.abs(this.lastProbe - d.roll) < minimum &&
      Math.abs(d.time - this.lastProbeTime) < 0.64
    )
      return
    this.lastProbe = d.roll
    this.lastProbeTime = d.time
    v.group.visible = false
    this.pavement.visible = false
    const rain = this.showers.root.visible
    this.showers.root.visible = false
    try {
      this.camera.update(r, this.scene)
      if (!this.lightMap && !this.lowPower && r.extensions.has('EXT_color_buffer_float')) {
        const pmrem = new T.PMREMGenerator(r)
        try {
          this.lightMap = pmrem.fromCubemap(this.probe.texture)
          this.scene.environment = this.lightMap.texture
        } finally {
          pmrem.dispose()
        }
      }
    } finally {
      v.group.visible = true
      this.pavement.visible = true
      this.showers.root.visible = rain
    }
  }
  draw(
    d: Dynamics,
    p: RoadOptions,
    eye: T.PerspectiveCamera,
    { dirty, exporting, frames, tile, fullCamera }: RenderOptions,
  ) {
    const r = this.renderer
    const low = !exporting && (this.lowPower || p.quality === 'low') && p.quality !== 'high'
    const first = !tile || (tile.x <= 0 && tile.y <= 0)
    const clear = r.autoClear,
      shadow = r.shadowMap.enabled,
      automatic = r.shadowMap.autoUpdate
    const exposure = r.toneMappingExposure,
      type = r.shadowMap.type
    r.autoClear = true
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    r.shadowMap.autoUpdate = false
    const a = p.time === 'night' ? 1.08 : p.time === 'dawn' ? 1.01 : 1
    r.toneMappingExposure = Math.pow(2, p.exposure) * a
    try {
      this.pavement.step(d)
      this.showers.step(d, p)
      // All tiles share the same probe and a single reflection of the
      // uncropped camera. Adjacent tile boundaries cannot change the view.
      if (first) {
        if (!this.sky.sun.shadow.map) r.shadowMap.needsUpdate = true
        this.captureEnvironment(d, p, exporting)
        this.pavement.reflect(
          r,
          this.scene,
          fullCamera ?? eye,
          tile ? 1.1 : exporting ? 0.88 : low ? 0.38 : p.quality === 'high' ? 0.79 : 0.56,
        )
        if (!low || dirty || frames % 4 === 0) r.shadowMap.needsUpdate = true
      }
      this.film.render(r, this.scene, eye, p, d, this.car!.car.length, tile)
    } finally {
      r.autoClear = clear
      r.shadowMap.enabled = shadow
      r.shadowMap.autoUpdate = automatic
      r.shadowMap.type = type
      r.toneMappingExposure = exposure
      r.setRenderTarget(null)
    }
  }
  dispose() {
    this.car = undefined
    this.pavement.dispose()
    this.sky.dispose()
    this.film.dispose()
    this.showers.dispose()
    this.noise.dispose()
    this.probe.dispose()
    this.lightMap?.dispose()
    this.scene.clear()
  }
}
