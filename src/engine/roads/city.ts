import * as T from 'three'
import { buildRiver, promenade } from './city/river'
import { elevatedRail, hasMetro, skybridge, workshop } from './city/links'
import { skyline } from './city/skyline'
import { gardenWalk, lobby, plaza, terrace } from './city/places'
import { serviceLane } from './city/corners'
import { embankment, entranceHall, heritageFront } from './city/bund'
import { arcade, taxiRank } from './city/tokyo'
import { getStyle } from './city/style'
import { createAtlas } from './city/atlas'
import { Block, type Side, architecturalMaterial, glassMaterial, haloMaterial } from './city/geometry'
import { branchTexture, tree } from './city/trees'
import { facade, tower } from './city/facades'
import { storefront } from './city/shops'
import { bollard, pavement, streetlight, trafficPole, vendor, wires } from './city/street'

export interface CityLight {
  x: number
  y: number
  z: number
  color: number
  power: number
  radius: number
}
export interface CityTile {
  group: T.Group
  lights: CityLight[]
}
export interface City {
  tile(index: number): CityTile
  dispose(): void
  update?(seconds: number): void
  horizon?: T.Group
  ready: Promise<void>
}

function frontage(b: Block, side: Side) {
  const {
    r,
    style: { neon, garden, office, european, water, garage, signs },
    index,
  } = b
  const square = european && index % 4 === (side === -1 ? 0 : 2)
  const n = office ? 3 : garage || european || water || garden ? 4 : 5
  const lane = !square && (index + (side > 0 ? 1 : 0)) % 3 === 1
  const metro = neon && hasMetro(index)
  const total = metro ? 39 : lane ? 41 : 48
  let x = -24
  const rotation = Math.abs(index * 7 + (side > 0 ? 13 : 0))
  for (let i = 0; i < n; i++) {
    const limit = i === n - 1 ? total - 24 : (total * (i + 1)) / n - 24 + r() * 2.34 - 1.17
    const w = limit - x,
      cx = (limit + x) * 0.5
    const depth =
      (square ? 25.82 : garden ? 14.262 : office ? 12.79 : garage ? 11.64 : 10.61) +
      r() * (european || water ? 0.44 : 1.03)
    const base = office ? 5.46 : garage ? 5.04 : european || water ? 4.89 : 4.27 + r() * 0.48
    b.at(cx, side, depth)
    const feature = neon && side === -1 && index === 0 && i === 3
    const style = feature
      ? 0
      : garage
        ? [0, 2, 6, 7, 1, 11, 9, 5, 3, 8][(rotation + i) % 10]
        : european || garden
          ? [0, 4, 7, 3, 5, 9, 1, 11, 2, 8][(rotation + i) % 10]
          : (rotation + i * 3 + Math.floor(r() * 3)) % signs.length
    const blade = feature ? 21 : neon && i % 4 !== 1 ? (rotation + 4 * i + 2) % signs.length : null
    if (b.style.id === 'city' && index === 0 && (i === 1 || i === 2))
      entranceHall(b, w - 0.046, base, i === 1)
    else if (office) lobby(b, w - 0.046, base, style)
    else if (garden && (rotation + i) % 4 !== 1) terrace(b, w - 0.046, base, style)
    else storefront(b, w - 0.046, base, style, blade)
    facade(b, w - 0.073, base, feature ? 0 : style)
    if (b.style.id === 'city') heritageFront(b, w - 0.073, base, i)
    if (neon && i === 1 && (index + (side > 0 ? 1 : 0)) % 3 !== 1) {
      b.at(cx, side, depth - 0.93)
      vendor(b, style)
    }
    x = limit
  }
  if (total < 48) serviceLane(b, side, 48 - total)
  if (b.style.id === 'neon' && lane && !metro) arcade(b, side)
  if (square) plaza(b, side)
  if (garden) gardenWalk(b, side)
  const rows = office ? 3 : neon ? 2 : 1
  if (!garage && !garden && !european)
    for (let i = 0; i < rows; i++) {
      const cx = -24 + ((i + 0.5) * (metro ? 39 : 48)) / rows
      b.at(cx, side, 26 + r() * 6)
      tower(
        b,
        Math.min((metro ? 39 : 48) / rows - 0.84, 14 + r() * 10),
        31 + r() * 53,
        10 + r() * 7,
        0xa1bddc,
      )
    }
}

function furniture(b: Block, side: Side) {
  const {
    index,
    style: { neon, office, garden, garage, european, water },
  } = b
  if (garage && index !== 2 && index !== 6) return
  // Keep trunks, bridge piers and signposts apart even in the more
  // densely planted districts. Coordinates are local to a 48 m block.
  const occupied: number[] = []
  function reserve(x: number, clearance: number) {
    for (let k = 0; k < 8; k++) {
      const candidate = x + Math.ceil(k * 0.5) * (k % 2 === 0 ? 1 : -1) * 2.42
      if (Math.abs(candidate) > 22.82 || occupied.some((p) => Math.abs(p - candidate) < clearance)) continue
      occupied.push(candidate)
      return candidate
    }
    return null
  }
  if (neon && hasMetro(index)) occupied.push(19.46)
  if (
    b.style.id === 'neon' &&
    ((side === -1 && (index === 0 || index === 5)) || (side === 1 && (index === 3 || index === 7)))
  ) {
    const x = side === 1 ? 3.51 : index === 0 ? -17.37 : -7.98
    taxiRank(b, x, side)
    occupied.push(x - 1.748, x, x + 1.748)
  }
  if (neon && side === 1) {
    wires(b, side)
    occupied.push(-12, 12)
  }
  if (
    !european &&
    !garden &&
    !garage &&
    ((side === 1 && index % 2 === 0) || (side === -1 && index % 2 !== 0))
  ) {
    const position = reserve(b.style.id === 'city' && index === 0 ? -12.8 : side === 1 ? -7.51 : 9.69, 1.74)
    if (position !== null) {
      b.at(position, side, 7.729)
      trafficPole(b, side, side === -1)
    }
  }
  const frameLandmark = side === -1 && (water || ((neon || european) && index === 0))
  for (let i = 0; i < 2; i++) {
    const x = reserve((frameLandmark ? -5.61 : side === 1 ? -15.46 : -19.64) + i * 24, 2.14)
    if (x === null) continue
    b.at(x, side, 7.089)
    streetlight(b, european || water || garden || (neon && i === 0))
  }
  if (!garage) {
    const n = garden ? 5 : water && side === -1 ? 1 : office || european || water ? 3 : 2
    for (let i = 0; i < n; i++) {
      const shift = (b.r() - 0.5) * 3
      const preferred =
        b.style.id === 'city' && index === 0 && side === 1
          ? [-20, -4.091, 15.06][i]
          : frameLandmark && water
            ? -9.73
            : frameLandmark && i === 1
              ? 11.95
              : -24 + ((i + 0.45) * 48) / n + side * 1.015 + shift
      const x = reserve(preferred, garden ? 3.6 : 3.12)
      if (x === null) continue
      b.at(x, side, 8.04)
      tree(b, garden ? 7.5 + b.r() * 1.53 : 4.4 + b.r() * 1.01)
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = -21.73 + i * 7.12
    if (occupied.some((p) => Math.abs(p - x) < 0.798)) continue
    b.at(x, side, 6.964)
    bollard(b)
  }
}

export function createCity(id: string, night: boolean, seed = 918): City {
  const style = getStyle(id, night)
  const atlas = createAtlas(style)
  const branches = branchTexture(style)
  const stone = architecturalMaterial(atlas.texture)
  const leaf = architecturalMaterial(branches, true)
  const glass = glassMaterial()
  const halo = haloMaterial(night)
  const distantHalo = haloMaterial(night, 0.465)
  const distant = architecturalMaterial(atlas.texture, false, night ? 0.375 : 0.48)
  const horizon = new T.Group()
  horizon.add(skyline(style, seed, distant, distantHalo))
  const river = style.water ? buildRiver(style, seed, distant) : null
  if (river) horizon.add(river.group)
  const groups: T.Group[] = [horizon]
  const motions: ((time: number) => void)[] = []
  if (river) motions.push(river.update)
  return {
    ready: atlas.ready,
    horizon,
    update(seconds) {
      for (const step of motions) step(seconds)
    },
    tile(index) {
      const b = new Block(style, index, seed)
      for (const side of [-1, 1] as const) {
        pavement(b, side)
        if (style.water && side === -1) {
          promenade(b)
          if (style.id === 'city') embankment(b)
        } else frontage(b, side)
        furniture(b, side)
      }
      if (style.neon && hasMetro(index)) motions.push(elevatedRail(b, stone, halo))
      if (style.office && index % 3 === 1) skybridge(b)
      if (style.garage) workshop(b)
      b.masonry.mesh(b.group, stone, 'Architecture', true, true)
      b.leaves.mesh(b.group, leaf, 'Tree canopy', true, true)
      b.panes.mesh(b.group, glass, 'Display windows')
      b.halos.mesh(b.group, halo, 'Light falloff')
      groups.push(b.group)
      return { group: b.group, lights: b.lights }
    },
    dispose() {
      const geometry = new Set<T.BufferGeometry>()
      groups.forEach((group) =>
        group.traverse((o) => {
          if (o instanceof T.Mesh) geometry.add(o.geometry)
        }),
      )
      geometry.forEach((g) => g.dispose())
      river?.dispose()
      groups.length = 0
      motions.length = 0
      for (const asset of [stone, leaf, glass, halo, distant, distantHalo, branches, atlas]) asset.dispose()
      branches.image.width = branches.image.height = 1
    },
  }
}
