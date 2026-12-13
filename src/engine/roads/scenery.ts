import * as T from 'three'
import { landmarks } from './scenery/landmarks'
import { shoreline } from './scenery/shore'
import type { Atmosphere } from './atmosphere'
import { materials, Segment } from './scenery/materials'
import { terrain } from './scenery/land'
import { grove } from './scenery/grove'
import { relief } from './scenery/massif'
import { ocean } from './scenery/sea'
import { mountainPass } from './scenery/pass'
import { maritime } from './scenery/maritime'
import { verge } from './scenery/verge'

export interface SceneryLight {
  x: number
  y: number
  z: number
  color: number
  power: number
  radius: number
}

export interface Scenery {
  tile(index: number): { group: T.Group; lights: SceneryLight[] }
  horizon: T.Group
  update(time: number): void
  setAtmosphere(atmosphere: Atmosphere): void
  ready: Promise<void>
  dispose(): void
}

export function createScenery(id: string, night: boolean, seed = 173): Scenery {
  const district = id === 'coast' || id === 'beach' || id === 'hills' || id === 'pass' ? id : 'alps'
  const controller = new AbortController()
  const palette = materials(district, night)
  const mountains = relief(palette, controller.signal)
  const sea = ocean(palette, mountains.group)
  const groups = [mountains.group]
  let sky: Atmosphere | undefined
  return {
    tile(index) {
      const segment = new Segment(palette, T.MathUtils.euclideanModulo(index, 8), seed)
      terrain(segment)
      grove(segment)
      verge(segment)
      if (segment.id === 'pass') mountainPass(segment)
      else {
        shoreline(segment)
        landmarks(segment)
        if (segment.id === 'coast') maritime(segment)
      }
      sea?.tile(segment)
      groups.push(segment.group)
      return segment.finish()
    },
    horizon: mountains.group,
    setAtmosphere(atmosphere) {
      sky = atmosphere
      mountains.haze.value = atmosphere.fog.color
      if (sea) {
        Object.assign(sea.material.uniforms, {
          uSky: atmosphere.u.horizon,
          uLight: atmosphere.u.sunPos,
          uLightColor: atmosphere.u.keyLight,
          uCloud: atmosphere.u.cover,
        })
      }
    },
    update(time) {
      palette.clock.value = time
      if (sky) {
        palette.wind.value = sky.u.cover.value
        mountains.light.value = sky.u.dusk.value - sky.u.night.value
      }
    },
    ready: Promise.all([palette.ready, mountains.ready]).then(() => {}),
    dispose() {
      controller.abort()
      sky = undefined
      for (const group of groups) {
        group.traverse((node) => {
          if (node instanceof T.Mesh) node.geometry.dispose()
        })
        group.clear()
      }
      groups.length = 0
      palette.dispose()
      mountains.material.dispose()
      sea?.material.dispose()
    },
  }
}
