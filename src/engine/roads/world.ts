import * as T from 'three'
import { subjectLayer } from './optics'
import { ceilingLimits } from './roadShots'
import type { Atmosphere } from './atmosphere'
import {
  blocks,
  enclosed,
  centre,
  circuit,
  type Dynamics,
  naturalRoads,
  segment,
  slope,
  tileOrigin,
} from './simulation'
import type { RoadOptions } from '../../studio/drive'

type Source = { x: number; y: number; z: number; color: number; power: number; radius: number }
type Tile = { group: T.Group; lights: Source[] }
type Model = {
  tile: (index: number) => Tile
  ready?: Promise<void>
  horizon?: T.Group
  update?: (seconds: number, env: RoadOptions) => void
  setAtmosphere?: (a: Atmosphere) => void
  dispose: () => void
}

function bend(route: string, index: number, tile: Tile) {
  tile.group.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const g: T.BufferGeometry = mesh.geometry
    const positions = g.getAttribute('position')
    const normals = g.getAttribute('normal')
    for (let i = 0; i < positions.count; i++) {
      const s = index * segment - positions.getX(i)
      positions.setZ(i, positions.getZ(i) + centre(route, s))
      if (normals) {
        // Transform by the inverse-transpose of the centreline shear.
        const z = normals.getZ(i)
        const x = normals.getX(i) + slope(route, s) * z
        const y = normals.getY(i)
        const inv = 1 / (Math.hypot(x, y, z) || 1)
        normals.setXYZ(i, x * inv, y * inv, z * inv)
      }
    }
    positions.needsUpdate = true
    if (normals) normals.needsUpdate = true
    g.computeBoundingSphere()
    if (g.boundingBox) g.computeBoundingBox()
  })
  for (const l of tile.lights) l.z += centre(route, index * segment - l.x)
}
export class District {
  private tiles: Tile[] = []
  private ceilings: T.Object3D[] = []
  private openCeiling = false
  cutawayAt(height: number) {
    if (!this.ceilings.length) return
    const open = height >= (ceilingLimits[this.env.route] ?? Infinity)
    if (open === this.openCeiling) return
    this.openCeiling = open
    for (const part of this.ceilings) part.visible = !open
  }
  readonly root = new T.Group()
  private scenery = new T.Group()
  private model?: Model
  private disposed = false
  private street: T.PointLight[] = []
  private lights: { source: Source; weight: number; x: number }[] = []
  readonly ready: Promise<void>
  constructor(
    private env: RoadOptions,
    private sky: Atmosphere,
    private lightBudget: number,
  ) {
    this.root.add(this.scenery)
    this.ready = this.load()
  }
  private async load() {
    const { route, time } = this.env
    const night = time === 'night'
    const studio = route === 'studio'
    const nature = naturalRoads.has(route)
    const model: Model = studio
      ? (await import('./studio')).createStudio(night)
      : enclosed(route)
        ? (await import('./venues')).createVenue(route, night)
        : nature
          ? (await import('./scenery')).createScenery(route, night)
          : (await import('./city')).createCity(route, night)
    if (this.disposed) {
      model.ready?.catch(() => {})
      model.dispose()
      return
    }
    this.model = model
    model.setAtmosphere?.(this.sky)
    if (model.horizon) this.scenery.add(model.horizon)
    for (let i = 0; i < (studio ? 1 : blocks); i++) {
      const tile = model.tile(i)
      if (nature) bend(route, i, tile)
      if (enclosed(route))
        tile.group.traverse((obj) => {
          if (obj.userData.venueCeiling === true) this.ceilings.push(obj)
        })
      this.tiles.push(tile)
      this.scenery.add(tile.group)
      for (const source of tile.lights) this.lights.push({ source, weight: 0, x: 0 })
    }
    if (this.lights.length) {
      for (let i = 0; i < Math.min(this.lightBudget, this.lights.length); i++) {
        const light = new T.PointLight(0xffffff, 0, 12, 2)
        light.layers.enable(subjectLayer)
        this.street.push(light)
        this.scenery.add(light)
      }
    }
    await model.ready
  }
  step(d: Dynamics, env: RoadOptions) {
    const studio = env.route === 'studio'
    const heading = studio ? 0 : d.heading
    this.root.rotation.y = -heading
    this.scenery.position.z = studio ? 0 : -d.offset
    if (this.model?.horizon) this.model.horizon.position.x = 10 * Math.sin((d.s / (circuit * 2)) * Math.PI)
    this.model?.update?.(d.time, env)
    let l = 0
    for (let i = 0; i < this.tiles.length; i++) {
      const { group, lights } = this.tiles[i]
      const x = studio ? 0 : tileOrigin(i, d.s)
      group.position.x = x
      for (const source of lights) {
        const slot = this.lights[l++]
        slot.x = x + source.x
        const z = source.z + this.scenery.position.z
        const dist = slot.x * slot.x + (source.y - 0.8) ** 2 + z * z
        const f = Math.max(0, 1 - (dist * dist) / source.radius ** 4)
        slot.weight = (f * f * source.power) / (dist + 0.32)
      }
    }
    if (this.street.length) {
      const best = this.lights.filter((l) => l.weight > 0).sort((a, b) => b.weight - a.weight)
      const cutoff = best[this.street.length]?.weight ?? 0
      for (const [i, point] of this.street.entries()) {
        const bright = best[i]
        if (!bright) {
          point.intensity = 0
          continue
        }
        const led = bright.source
        point.position.set(bright.x, led.y, led.z)
        point.color.set(led.color)
        point.intensity =
          env.intensity *
          led.power *
          Math.min(1, (3 * (bright.weight - cutoff)) / Math.max(0.0001, bright.weight))
        point.distance = led.radius
      }
    }
    this.sky.turn(heading, d.time)
  }
  // A glossy panel cannot resolve minor distant details. The horizon and
  // skyline stay visible, while fogged blocks are culled from auxiliary views.
  range(metres = Infinity) {
    if (this.env.route === 'studio') return
    for (const { group } of this.tiles) group.visible = Math.abs(group.position.x) < metres + segment * 0.5
  }
  attachPavement(mesh: T.Mesh) {
    this.scenery.add(mesh)
  }
  dispose() {
    this.disposed = true
    this.model?.dispose()
    this.tiles.length = 0
    this.ceilings.length = 0
    this.lights.length = 0
    this.street.length = 0
    this.root.removeFromParent()
    this.root.clear()
    this.scenery.clear()
  }
}
