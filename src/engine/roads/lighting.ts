import * as T from 'three'
import { mobileGraphics } from '../resolution'
import { detailed, type Quality } from '../../studio/graphics'
import type { RoadOptions } from '../../studio/drive'
import type { Vehicle } from '../surfaces'
import type { Tile } from '../tiles'
import { Atmosphere, noiseField } from './atmosphere'
import { ProbeCycle } from './budget'
import { Film } from './film'
import { Showers } from './showers'
import { Pavement } from './pavement'
import { studioFloor, studioKey } from './studioRig'
import { studioProbeLayer } from './studioPhotometry'
import type { Dynamics } from './simulation'
import type { District } from './world'

export interface RenderOptions {
  dirty: boolean
  exporting: boolean
  frames: number
  tile?: Tile
  fullCamera?: T.PerspectiveCamera
  atmosphereOnly?: boolean
  interactive?: boolean
  scale?: number
  editingDecal?: boolean
}

export function isSlowGPU(gl: WebGL2RenderingContext) {
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : ''
  return /swiftshader|llvmpipe|software raster|lavapipe|Microsoft Basic/i.test(gpu)
}

// Use one set of illumination, reflections and materials for the parked
// editor, the driving camera, paint comparisons and tiled print captures.
export class RoadLighting {
  readonly scene = new T.Scene()
  readonly sky: Atmosphere
  readonly probe: T.WebGLCubeRenderTarget
  readonly pavement: Pavement
  readonly measured = { mirror: false, probe: false, faces: 0, shadow: false }
  private camera: T.CubeCamera
  private cycle = new ProbeCycle()
  private poses = Array.from({ length: 6 }, () => ({ roll: 0, offset: 0, heading: 0 }))
  private lightMap?: T.WebGLRenderTarget
  private lightMapHeading = 0
  private film: Film
  private noise = noiseField()
  private showers = new Showers(this.noise)
  private lastProbe = -Infinity
  private lastProbeTime = -Infinity
  private lastHeading = 0
  private previous?: RoadOptions
  private studioLights = ''
  private district?: District
  private car?: Vehicle
  private lastShadow = -Infinity
  private lastWheelRevision = -1
  private lastShadeTime = -Infinity
  private previousHeading = 0
  private mirrorValid = false
  private readonly plate = new T.Mesh(new T.PlaneGeometry(128, 128), new T.MeshBasicMaterial())
  private readonly mobile = mobileGraphics()
  constructor(
    private renderer: T.WebGLRenderer,
    readonly lowPower: boolean,
    private editing = false,
  ) {
    const gl = renderer.getContext() as WebGL2RenderingContext
    const float = !!gl.getExtension('EXT_color_buffer_float')
    const size = lowPower ? 128 : editing ? (this.mobile ? 256 : 512) : this.mobile ? 128 : 256
    this.probe = new T.WebGLCubeRenderTarget(size, {
      type: float ? T.HalfFloatType : T.UnsignedByteType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    this.camera = new T.CubeCamera(0.18, 856, this.probe)
    this.camera.layers.enable(studioProbeLayer)
    this.camera.position.y = 1.06
    this.sky = new Atmosphere(this.scene, this.noise, !lowPower && !this.mobile)
    this.pavement = new Pavement(this.noise, renderer.capabilities.getMaxAnisotropy())
    this.pavement.ready.catch(() => {})
    const samples = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      float ? gl.RGBA16F : gl.RGBA8,
      gl.SAMPLES,
    )
    this.film = new Film(float, !lowPower && !this.mobile && !!samples?.includes(4))
    // Capture a dark ground bounce, never recursively sample the mirror.
    this.plate.rotation.x = -Math.PI / 2
    this.plate.visible = false
    this.scene.add(this.showers.root, this.plate)
    this.scene.background = new T.Color(0x141527)
    // All views in a frame share a single pose. Traversing the whole model
    // again for every face, mirror and shadow is unnecessary.
    this.scene.matrixWorldAutoUpdate = false
  }
  attach(district: District) {
    this.district = district
    district.attachPavement(this.pavement.surface)
    this.scene.add(district.root)
    this.previous = undefined
    this.refresh()
  }
  private detail(quality: Quality) {
    const small = this.lowPower || this.mobile
    const ultra = quality === 'ultra',
      high = detailed(quality),
      low = quality === 'low'
    const base = this.lowPower ? 128 : this.mobile ? (this.editing ? 256 : 128) : this.editing ? 512 : 256
    const size = low
      ? Math.min(base, 256)
      : high
        ? small
          ? ultra
            ? 512
            : 256
          : this.editing
            ? ultra
              ? 1024
              : 768
            : ultra
              ? 512
              : 384
        : base
    const edge = Math.min(size, this.renderer.capabilities.maxCubemapSize)
    if (this.probe.width !== edge) {
      this.probe.setSize(edge, edge)
      // WebGLCubeRenderTarget stores the face dimensions separately from
      // RenderTarget.width. PMREM reads them from the first image.
      for (const face of this.probe.texture.image as { width: number; height: number }[])
        face.width = face.height = edge
    }
    const shadow = this.sky.sun.shadow
    const target = Math.min(
      this.renderer.capabilities.maxTextureSize,
      low ? 1024 : small ? (high ? 2048 : 1024) : ultra ? 4096 : high ? 3072 : 2048,
    )
    if (shadow.mapSize.x !== target) {
      shadow.map?.dispose()
      shadow.map = null
      shadow.mapSize.setScalar(target)
    }
    this.refresh()
  }
  configure(v: Vehicle, env: RoadOptions) {
    if (this.car !== v) {
      this.car?.group.removeFromParent()
      this.car = v
      this.scene.add(v.group)
      this.pavement.car(v.car)
      this.lastShadow = -Infinity
      this.mirrorValid = false
    }
    const old = this.previous
    // Floor polish changes only the planar reflection. The paint probe sees
    // the backing pigment, so avoid a six-face recapture for that slider.
    const rig = env.route === 'studio' ? studioKey({ ...env.studio, floor: 0 }) : ''
    if (!old || env.quality !== old.quality) this.detail(env.quality)
    v.refreshProbeBias()
    if (
      !old ||
      env.route !== old.route ||
      env.time !== old.time ||
      env.weather !== old.weather ||
      env.intensity !== old.intensity ||
      rig !== this.studioLights
    ) {
      this.studioLights = rig
      this.sky.set(env)
      if (env.route === 'studio')
        this.plate.material.color.fromArray(studioFloor(env.studio, env.time === 'night').base)
      else this.plate.material.color.set(env.time === 'night' ? 0x151327 : 0x414448)
      this.refresh()
    }
    this.pavement.configure(env)
    this.previous = env
  }
  refresh() {
    this.scene.environment = null
    this.lightMap?.dispose()
    this.lightMap = undefined
    this.lastProbe = this.lastShadow = -Infinity
    this.mirrorValid = false
  }
  // The road test has a different context. Reclaim the hidden editor's
  // large targets while retaining the visible frame and all scene geometry.
  releaseTargets() {
    this.refresh()
    this.film.releaseTarget()
    this.pavement.releaseTarget()
    this.probe.dispose()
    this.sky.sun.shadow.map?.dispose()
    this.sky.sun.shadow.map = null
  }
  private captureEnvironment(
    d: Dynamics,
    p: RoadOptions,
    eye: T.PerspectiveCamera,
    exporting: boolean,
    low: boolean,
  ) {
    const r = this.renderer,
      v = this.car!
    const heading = p.route === 'studio' ? 0 : d.heading,
      offset = d.offset
    // The cached diffuse probe was captured in a vehicle-relative frame.
    // Rotate it with the district even on frames without a new capture.
    if (this.lightMap) this.scene.environmentRotation.y = this.lightMapHeading - heading
    const roll = Math.abs(this.lastProbe - d.roll)
    const fresh = !Number.isFinite(this.lastProbe) || roll > 6 || exporting || (p.paused && roll > 0.001)
    if (
      !fresh &&
      (p.paused ||
        (roll < 0.025 &&
          Math.abs(heading - this.lastHeading) < 0.004 &&
          Math.abs(d.time - this.lastProbeTime) < 0.115))
    )
      return
    const pos = eye.position
    const dominant =
      pos.y > Math.max(Math.abs(pos.x), Math.abs(pos.z))
        ? 2
        : Math.abs(pos.z) > Math.abs(pos.x)
          ? pos.z >= 0
            ? 4
            : 5
          : pos.x >= 0
            ? 0
            : 1
    const count = low ? 1 : p.quality === 'ultra' ? 5 : p.quality === 'high' ? 3 : 2
    const faces = this.cycle.next(fresh, count, dominant)
    this.measured.probe = true
    this.measured.faces = faces.length
    this.lastProbe = d.roll
    this.lastProbeTime = d.time
    this.lastHeading = heading
    const before = r.getRenderTarget()
    v.group.visible = false
    this.pavement.visible = false
    this.plate.visible = true
    this.district?.range(
      exporting || (p.paused && detailed(p.quality))
        ? Infinity
        : low
          ? 40
          : p.quality === 'ultra'
            ? 112
            : p.quality === 'high'
              ? 84
              : 65,
    )
    const xr = r.xr.enabled
    r.xr.enabled = false
    try {
      // CubeCamera sets up Three's render-target coordinate convention and
      // initializes every face on the first frame. Subsequent updates rotate
      // through directions, generating the mip chain once per submitted set.
      if (fresh) this.camera.update(r, this.scene)
      else {
        for (let i = 0; i < faces.length; i++) {
          const face = faces[i]
          this.probe.texture.generateMipmaps = i === faces.length - 1
          r.setRenderTarget(this.probe, face)
          r.render(this.scene, this.camera.children[face] as T.PerspectiveCamera)
        }
        r.setRenderTarget(before)
      }
      for (const face of faces) {
        const pose = this.poses[face]
        pose.roll = d.roll
        pose.offset = offset
        pose.heading = heading
      }
      for (let i = 0; i < 6; i++) {
        const pose = this.poses[i]
        // The downward face is a uniform patch, with no travelling features.
        if (i === 3) v.setProbeDrift(i, 0, 0, 0, 0)
        else v.setProbeDrift(i, d.roll - pose.roll, offset - pose.offset, heading, pose.heading)
      }
      // Diffuse IBL for the trim is low frequency. Only rebuild it after an
      // actual lighting change. Glossy surfaces use the live cube directly.
      if (!this.lightMap && !this.lowPower && r.extensions.has('EXT_color_buffer_float')) {
        const pmrem = new T.PMREMGenerator(r)
        try {
          this.lightMap = pmrem.fromCubemap(this.probe.texture)
          this.scene.environment = this.lightMap.texture
          this.lightMapHeading = heading
          this.scene.environmentRotation.y = 0
        } finally {
          pmrem.dispose()
        }
      }
    } finally {
      r.xr.enabled = xr
      this.probe.texture.generateMipmaps = true
      r.setRenderTarget(before)
      this.district?.range()
      v.group.visible = true
      this.plate.visible = false
      this.pavement.visible = true
    }
  }
  draw(d: Dynamics, p: RoadOptions, eye: T.PerspectiveCamera, options: RenderOptions) {
    const {
      dirty,
      exporting,
      tile,
      fullCamera,
      atmosphereOnly,
      interactive,
      scale = 1,
      editingDecal,
    } = options
    const r = this.renderer
    const low = !exporting && !detailed(p.quality) && (this.lowPower || p.quality === 'low' || scale < 0.78)
    const first = !tile || (tile.x <= 0 && tile.y <= 0)
    const clear = r.autoClear,
      shadow = r.shadowMap.enabled,
      automatic = r.shadowMap.autoUpdate
    const exposure = r.toneMappingExposure,
      type = r.shadowMap.type
    const update = r.shadowMap.needsUpdate
    r.autoClear = true
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    r.shadowMap.autoUpdate = false
    r.shadowMap.needsUpdate = false
    this.measured.mirror = this.measured.probe = this.measured.shadow = false
    this.measured.faces = 0
    const a = p.time === 'night' ? 1.08 : p.time === 'dawn' ? 1.01 : 1
    r.toneMappingExposure = Math.pow(2, p.exposure) * a
    try {
      this.pavement.step(d, low)
      this.car!.setPaintQuality(exporting ? 'ultra' : low ? 'low' : p.quality)
      this.car!.setWeatherFrame(d.time, p.route === 'studio' ? 0 : d.speed)
      this.showers.step(d, p, this.car?.car, low)
      const wetFX = this.showers.root.visible
      this.showers.root.visible = false
      this.scene.updateMatrixWorld()
      if (first && !atmosphereOnly) {
        if (!this.sky.sun.shadow.map) r.shadowMap.needsUpdate = true
        this.captureEnvironment(d, p, fullCamera ?? eye, exporting, low)
        const shadowMove = Math.abs(d.roll - this.lastShadow)
        const updateShadow =
          !Number.isFinite(this.lastShadow) ||
          this.lastWheelRevision !== this.car!.wheelRevision ||
          dirty ||
          exporting ||
          (!p.paused &&
            (detailed(p.quality) ||
              shadowMove > (low ? 0.89 : 0.19) ||
              Math.abs(d.heading - this.previousHeading) > 0.009 ||
              d.time - this.lastShadeTime > 0.16))
        if (updateShadow) {
          r.shadowMap.needsUpdate = true
          this.measured.shadow = true
          this.lastWheelRevision = this.car!.wheelRevision
          this.lastShadow = d.roll
          this.lastShadeTime = d.time
          this.previousHeading = d.heading
        }
        // Do not update a stationary mirror while only the decal under the
        // pointer changes. The committed release is reflected at full detail.
        if (this.pavement.reflective && (!editingDecal || !this.mirrorValid || exporting)) {
          this.district?.range(exporting || p.quality === 'ultra' ? Infinity : low ? 54 : 92)
          const desired = tile
            ? 1.25
            : exporting
              ? 0.96
              : interactive
                ? detailed(p.quality)
                  ? 0.64
                  : 0.43
                : low
                  ? 0.385
                  : p.quality === 'ultra'
                    ? 1
                    : p.quality === 'high'
                      ? 0.9
                      : p.paused
                        ? 0.82
                        : 0.62
          const { width, height } = r.domElement
          // A mirror needs its own HDR mip chain and depth buffer. On very
          // large displays, keep enough memory for the primary film pass.
          const ratio = Math.min(desired, Math.sqrt(9437184 / (width * height)))
          this.pavement.reflect(r, this.scene, fullCamera ?? eye, ratio)
          this.mirrorValid = true
          this.measured.mirror = true
          this.district?.range()
        }
      }
      this.showers.root.visible = wetFX
      // Raise the roof only for the main optic. Paint and floor reflections
      // have already captured the complete fixtures.
      this.district?.cutawayAt(eye.position.y)
      this.film.render(
        r,
        this.scene,
        eye,
        p,
        d,
        this.car!,
        this.showers.root,
        tile,
        low || !!interactive || scale < 0.91,
        !!editingDecal && !!interactive && !exporting,
      )
    } finally {
      this.district?.cutawayAt(-Infinity)
      this.district?.range()
      r.autoClear = clear
      r.shadowMap.enabled = shadow
      r.shadowMap.autoUpdate = automatic
      r.shadowMap.needsUpdate = update
      r.shadowMap.type = type
      r.toneMappingExposure = exposure
      r.setRenderTarget(null)
    }
  }
  dispose() {
    this.car = undefined
    this.district = undefined
    this.pavement.dispose()
    this.sky.dispose()
    this.film.dispose()
    this.showers.dispose()
    this.noise.dispose()
    this.probe.dispose()
    this.lightMap?.dispose()
    this.plate.geometry.dispose()
    this.plate.material.dispose()
    this.scene.clear()
  }
}
