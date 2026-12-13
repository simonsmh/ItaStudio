import * as T from 'three'
import type { City, CityTile } from './city'
import { architecturalMaterial, glassMaterial, haloMaterial } from './city/geometry'
import { ink, steel, venueAtlas, type VenueID } from './venues/atlas'
import { Bay, type Motion } from './venues/builder'
import { garage } from './venues/garage'
import { showroom } from './venues/showroom'
import { pits } from './venues/pits'

const builders = { garage, showroom, pits }

/**
 * One moving assembly per 48 m bay. Matrix and punctual light are driven
 * by simulation time alone, so a parked exposure or paused drive is stable
 * across projections, reflections, tiles and all accumulated samples.
 */
function luminaire(id: VenueID, b: Bay, material: T.Material): Motion {
  const m = b.moving
  m.side = -1
  const s = b.global(),
    phase = b.index * 1.979
  if (id === 'pits') {
    // Rotating amber marshal light on the concrete separating wall.
    const x = -3.443,
      z = 7.571,
      tint = 0xff8b19
    s.box(x, 1.936, z, 0.106, 2.068, 0.129, steel)
    s.box(x, 3.019, z, 0.365, 0.111, 0.365, ink, 0.092)
    s.rod([x, 3.046, z], [x, 3.339, z], 0.063, 0.063, 0xa15d32, 0.272, 8)
    m.box(0, 0, 0, 0.154, 0.236, 0.216, 0xe4731a, 0.251)
    m.front(0, 0, 0.115, 0.139, 0.214, tint, 5.771)
    const lamp = m.mesh(b.group, material, 'Architecture')!
    lamp.matrixAutoUpdate = true
    lamp.position.set(x, 3.2, z)
    const source = b.light(x, 3.199, z, tint, 11, 10.48)
    const gain = b.night ? 21 : 8
    return (t) => {
      const a = t * 4.53 + phase
      lamp.rotation.y = a
      source.x = x + Math.sin(a) * 0.184
      source.z = z + Math.cos(a) * 0.184
      source.power = gain * (0.079 + 0.921 * Math.pow(Math.max(0, -Math.cos(a)), 3))
    }
  }
  const gallery = id === 'showroom'
  const color = gallery ? 0xffeed8 : 0x7fffe0
  const y = gallery ? 6.139 : 4.465,
    z = gallery ? -0.62 : 0.16
  const travel = gallery ? 3.57 : 3.15
  const x = gallery ? 0 : 8
  b.roof.box(x, y + 0.23, z, travel * 2 + 0.96, 0.123, 0.166, ink, 0.113)
  for (const d of [-1, 1]) {
    const u = x + d * (travel + 0.354)
    b.roof.rod([u, y + 0.259, z], [u, gallery ? 9.52 : 4.892, z], 0.014, 0.014, steel, 0.12, 5)
  }
  if (gallery) {
    m.rod([0, 0.181, 0], [0, -0.118, 0], 0.118, 0.171, ink, 0.152, 12)
    m.horizontal(0, -0.124, 0, 0.228, -0.228, color, 5.736)
  } else {
    // Moving LED strip underneath the low cable tray.
    m.box(0, 0.129, 0, 0.877, 0.074, 0.112, steel, 0.146)
    m.horizontal(0, 0.081, 0, 0.858, -0.087, color, 4.76)
    m.front(0, 0.123, 0.069, 0.837, 0.062, color, 3.322)
  }
  const lamp = m.mesh(b.group, material, 'Architecture')!
  lamp.matrixAutoUpdate = true
  lamp.userData.venueCeiling = true
  lamp.position.set(x, y, z)
  const source = b.light(x, y - 0.162, z, color, gallery ? 66 : 9, gallery ? 14 : 9.5)
  return (t) => {
    // The carriage decelerates near each end. Teleporting a light between
    // the ends of a track causes a sudden reflection jump on glossy paint.
    const u = Math.sin(t * (gallery ? 0.329 : 0.867) + phase)
    lamp.position.x = source.x = x + u * travel
  }
}

/** The central surface, contact shadows and planar reflections belong to
 * the common road pass. These bays add their own markings at y=9..25 mm,
 * aprons from |z|=6.37 m and fixtures outside the clear driving envelope.
 */
export function createVenue(id: string, night: boolean): City {
  if (id !== 'garage' && id !== 'showroom' && id !== 'pits') throw new RangeError('Unknown venue: ' + id)
  const build = builders[id]
  const atlas = venueAtlas(id)
  const architecture = architecturalMaterial(atlas.texture)
  const markings = architecturalMaterial(atlas.texture)
  markings.polygonOffset = true
  markings.polygonOffsetFactor = -1
  markings.polygonOffsetUnits = -1
  markings.specular.setHex(id === 'showroom' ? 0x817368 : 0x333335)
  markings.shininess = id === 'showroom' ? 78 : 26
  const glass = glassMaterial(),
    glow = haloMaterial(night)
  const tiles = new Map<number, CityTile>()
  const motions: Motion[] = []
  let time = 0,
    disposed = false
  return {
    ready: Promise.resolve(),
    tile(index) {
      if (disposed) throw new Error('Venue disposed')
      const cached = tiles.get(index)
      if (cached) return cached
      const b = new Bay(index, night)
      build(b)
      const move = luminaire(id, b, architecture)
      motions.push(move)
      move(time)
      // The CPU path identifies shaded architecture, glazing and light
      // sprites by these shared mesh names, exactly as in city/geometry.
      const { group, lights } = b
      group.name = id + ' / ' + index
      b.solid.mesh(group, architecture, 'Architecture', true, true)
      const roof = b.roof.mesh(group, architecture, 'Architecture', true, true)
      if (roof) roof.userData.venueCeiling = true
      b.decals.mesh(group, markings, 'Architecture', false, true)
      b.glazing.mesh(group, glass, 'Display windows')
      b.glow.mesh(group, glow, 'Light falloff')
      const tile = { group, lights }
      tiles.set(index, tile)
      return tile
    },
    update(seconds) {
      time = seconds
      for (const move of motions) move(time)
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const { group } of tiles.values()) {
        for (const mesh of group.children) if (mesh instanceof T.Mesh) mesh.geometry.dispose()
        group.clear()
      }
      tiles.clear()
      motions.length = 0
      for (const resource of [architecture, markings, glass, glow, atlas]) resource.dispose()
    },
  }
}
