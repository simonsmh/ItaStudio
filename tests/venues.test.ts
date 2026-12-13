import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { createVenue } from '../src/engine/roads/venues'
import { blocks, circuit, segment, tileOrigin } from '../src/engine/roads/simulation'
import type { CityTile } from '../src/engine/roads/city'

type Draw = T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>
const draws = ({ group }: CityTile) => group.children as Draw[]
const ids = ['garage', 'showroom', 'pits'] as const

for (const id of ids) {
  test(id + ' fits every 48 m section, clears the vehicle and stays within the raster budget', async () => {
    const venue = createVenue(id, true)
    await venue.ready
    try {
      assert.equal(circuit, 384)
      const maps = new Set<T.Texture>()
      let bytes = 0
      for (let i = 0; i < blocks; i++) {
        const tile = venue.tile(i)
        assert.equal(tile, venue.tile(i))
        assert.equal(tileOrigin(i, circuit), tileOrigin(i, 0))
        tile.group.updateMatrixWorld(true)
        const meshes = draws(tile)
        assert.ok(meshes.length >= 4 && meshes.length <= 6)
        let triangles = 0
        let zMin = Infinity,
          yMin = Infinity,
          xMax = 0
        const seams = new Set<number>()
        const paint = meshes.find((m) => m.material.polygonOffset)
        assert.ok(paint)
        assert.ok(paint.material.polygonOffsetFactor < 0 && paint.material.polygonOffsetUnits < 0)
        for (const m of meshes) {
          assert.ok(['Architecture', 'Display windows', 'Light falloff'].includes(m.name))
          const g = m.geometry,
            p = g.attributes.position
          assert.ok(g.index)
          assert.ok(g.index.array instanceof Uint16Array)
          triangles += g.index.count / 3
          bytes += g.index.array.byteLength
          for (const attr of Object.values(g.attributes)) bytes += attr.array.byteLength
          for (const name of ['uv', 'lightLevel', 'color']) assert.equal(g.attributes[name].count, p.count)
          if (m.name === 'Light falloff') continue
          if (m.material.map) maps.add(m.material.map)
          let uvMin = 1,
            uvMax = 0
          for (const u of g.attributes.uv.array) {
            uvMin = Math.min(uvMin, u)
            uvMax = Math.max(uvMax, u)
          }
          assert.ok(uvMin >= 0 && uvMax <= 1, 'atlas bounds')
          for (let k = 0; k < p.count; k++) {
            const x = p.getX(k) + m.position.x,
              y = p.getY(k) + m.position.y,
              z = p.getZ(k) + m.position.z
            xMax = Math.max(xMax, Math.abs(x))
            if (y > 0.08 && y < 3.6) zMin = Math.min(zMin, Math.abs(z))
            if (Math.abs(z) <= 6.32 && y > 0.08) yMin = Math.min(yMin, y)
            if (m === paint && Math.abs(x) === segment / 2 && Math.abs(z) > 5.8 && y > 0.006 && y < 0.028)
              seams.add(Math.sign(x) + 2 * Math.sign(z))
          }
        }
        assert.equal(xMax, segment / 2)
        assert.equal(seams.size, 4, 'edge stripe reaches all four lane corners')
        assert.ok(zMin >= 6.9, 'roadside fixture too close: ' + zMin)
        assert.ok(yMin > 3.6, 'insufficient clearance: ' + yMin)
        assert.ok(triangles > 4000 && triangles < 15000, 'triangle budget: ' + triangles)
        // Directional surfaces must enclose the interior when viewed from the car.
        if (id !== 'pits') {
          const sky = new T.Raycaster(new T.Vector3(1.219, 1.25, 0.934), new T.Vector3(0, 1, 0))
          const ceiling = meshes.filter((m) => m.userData.venueCeiling)
          assert.ok(sky.intersectObjects(ceiling, false).length)
          assert.ok(
            !sky.intersectObjects(
              meshes.filter((m) => !m.userData.venueCeiling),
              false,
            ).length,
          )
        }
      }
      assert.equal(maps.size, 1, 'one shared finishes / signs atlas')
      assert.ok(bytes < 12 * 1024 * 1024, 'combined GPU geometry bytes: ' + bytes)
    } finally {
      venue.dispose()
    }
  })
  test(id + ' synchronizes the moving light and luminaire with immutable simulation time', () => {
    for (const night of [false, true]) {
      const venue = createVenue(id, night)
      const tile = venue.tile(0)
      const movers = draws(tile).filter((m) => m.matrixAutoUpdate)
      assert.equal(movers.length, 1)
      const sample = (time: number) => {
        venue.update!(time)
        tile.group.updateMatrixWorld(true)
        return { lights: structuredClone(tile.lights), matrix: movers[0].matrixWorld.elements.slice() }
      }
      const start = sample(0),
        second = sample(1.147)
      assert.notDeepEqual(start.lights, second.lights)
      assert.notDeepEqual(start.matrix, second.matrix)
      assert.deepEqual(sample(1.147), second)
      assert.deepEqual(sample(0), start)
      for (const l of tile.lights) {
        assert.ok(Number.isFinite(l.x + l.y + l.z + l.power + l.radius + l.color))
        assert.ok(l.power > 0 && l.radius > 0)
      }
      for (let x = -24; x <= 24; x += 2) {
        const nearest = tile.lights.some((l) => Math.hypot(l.x - x, l.y - 0.85, l.z + 1.59) < l.radius)
        assert.ok(nearest, 'dark lane at x=' + x)
      }
      const meshes = draws(tile)
      const mat = meshes[0].material
      let freed = 0,
        geometry = 0
      const count = meshes.length
      mat.map!.addEventListener('dispose', () => freed++)
      for (const m of meshes) m.geometry.addEventListener('dispose', () => geometry++)
      venue.dispose()
      venue.dispose()
      assert.equal(freed, 1)
      assert.equal(geometry, count)
      assert.throws(() => venue.tile(0), /disposed/)
    }
  })
}

test('a venue id cannot silently fall back to an unrelated district', () => {
  assert.throws(() => createVenue('unknown', false), RangeError)
})
