import * as T from 'three'
import { clamp, type Environment, type Project } from '../../studio/types'
import { parkedOptions, type RoadOptions } from '../../studio/drive'
import type { Vehicle } from '../surfaces'
import type { Prints } from '../print'
import type { Tile } from '../tiles'
import { Atmosphere, noiseField } from './atmosphere'
import { CpuRenderer } from './cpu/renderer'
import { RoadLighting, isSlowGPU } from './lighting'
import { Dynamics, centre } from './simulation'
import { District } from './world'

// Static editing in a real district reuses the editor's exact camera, vehicle
// and print textures. Dragging a decal doesn't reload the district or GLB.
export class Parked {
  private sky: Atmosphere
  private noise?: T.DataTexture
  private lighting?: RoadLighting
  private cpu?: CpuRenderer
  private world: District
  private dynamics: Dynamics
  private env: RoadOptions
  private car?: Vehicle
  private dirty = true
  private frames = 0
  private disposed = false
  readonly ready: Promise<void>
  constructor(
    private canvas: HTMLCanvasElement,
    renderer: T.WebGLRenderer | undefined,
    env: Environment,
  ) {
    this.env = parkedOptions(env)
    this.dynamics = new Dynamics(this.env.route)
    this.dynamics.speed = 0
    if (renderer) {
      this.lighting = new RoadLighting(renderer, isSlowGPU(renderer.getContext() as WebGL2RenderingContext))
      this.sky = this.lighting.sky
    } else {
      this.noise = noiseField()
      this.sky = new Atmosphere(new T.Scene(), this.noise, false)
    }
    this.world = new District(this.env, this.sky, this.lighting?.lowPower ? 4 : renderer ? 7 : 5)
    this.ready = Promise.all([
      this.world.ready,
      this.lighting?.pavement.ready,
      renderer
        ? null
        : CpuRenderer.createSyncRenderer().then((cpu) => {
            if (this.disposed) cpu.dispose()
            else this.cpu = cpu
          }),
    ]).then(() => {
      if (!this.disposed) this.lighting?.attach(this.world)
    })
  }
  attach(car: Vehicle, prints: Prints, scene: Environment) {
    if (this.disposed) throw Error('场景已关闭')
    car.setRoadProbe(prints, this.lighting?.probe.texture)
    const p = parkedOptions(scene),
      d = this.dynamics
    const position = p.route === 'studio' ? 0 : (scene.roadPosition ?? 0)
    d.halfWidth = car.car.width * 0.49
    const lane = p.route === 'studio' ? 0 : clamp(scene.roadLane ?? -1.59, -d.limit, d.limit)
    if (d.s !== position || d.lateral !== lane || car !== this.car) {
      d.s = d.roll = position
      d.lateral = d.targetLane = lane
      this.dirty = true
      this.lighting?.refresh()
    }
    d.time = position / 14
    if (this.lighting) this.lighting.configure(car, p)
    else {
      this.sky.set(p)
      if (car !== this.car) this.cpu!.load(this.world, car)
    }
    this.car = car
    this.env = p
    this.world.step(d, p)
    this.world.root.updateMatrixWorld(true)
    car.group.updateMatrixWorld(true)
  }
  // Stay in front of lamps and shop windows even on the inside of a bend.
  distance(eye: T.Vector3, desired: number) {
    if (this.env.route === 'studio' || eye.y > 0.71) return desired
    const d = this.dynamics,
      cs = Math.cos(d.heading),
      sn = Math.sin(d.heading)
    const z = eye.z * cs - eye.x * sn
    const x = eye.x * cs + eye.z * sn
    const delta = d.offset - centre(d.route, d.s - x * desired)
    const limit = (6.49 - Math.sign(z) * delta) / Math.max(0.001, Math.abs(z))
    return Math.min(desired, Math.max(this.car!.car.width * 0.74 + 0.46, limit))
  }
  draw(
    project: Project,
    prints: Prints,
    camera: T.PerspectiveCamera,
    w: number,
    h: number,
    draft: boolean,
    exporting: boolean,
    tile?: Tile,
    fullCamera?: T.PerspectiveCamera,
  ) {
    if (!this.car || this.disposed) return
    camera.updateMatrixWorld()
    const d = this.dynamics
    const env = this.env
    if (this.lighting) {
      this.lighting.draw(d, env, camera, {
        exporting,
        dirty: this.dirty,
        frames: this.frames++,
        tile,
        fullCamera,
      })
    } else if (this.cpu) {
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w
        this.canvas.height = h
      }
      const ctx = this.canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
      this.cpu.renderSync(
        ctx,
        { world: this.world, car: this.car, project, sky: this.sky, dynamics: d, env, camera },
        prints,
        !draft,
        this.dirty,
      )
    }
    this.dirty = false
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.world.dispose()
    this.cpu?.dispose()
    if (this.lighting) this.lighting.dispose()
    else this.sky.dispose()
    this.noise?.dispose()
    this.car = undefined
  }
}
