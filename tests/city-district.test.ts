import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { cabinWindow, carriageWindow, districtPanel, fascia, product } from '../src/engine/roads/city/atlas'
import { embankment, entranceHall, heritageFront } from '../src/engine/roads/city/bund'
import { facade } from '../src/engine/roads/city/facades'
import { Block, haloMaterial } from '../src/engine/roads/city/geometry'
import { elevatedRail, metroX } from '../src/engine/roads/city/links'
import { buildRiver } from '../src/engine/roads/city/river'
import { panels } from '../src/engine/roads/city/signworks'
import { vendor } from '../src/engine/roads/city/street'
import { getStyle } from '../src/engine/roads/city/style'
import { arcade, taxiRank } from '../src/engine/roads/city/tokyo'

type Rect = readonly [number, number, number, number]
function separate(rects: Rect[]) {
  for (let i = 0; i < rects.length; i++) {
    const [x, y, u, v] = rects[i]
    assert.ok(0 <= x && x < u && u <= 1 && 0 <= y && y < v && v <= 1)
    for (const [a, b, c, d] of rects.slice(0, i))
      assert.ok(a >= u || x >= c || b >= v || y >= d, 'occupied atlas cells overlap')
  }
}
function validate(group: T.Group) {
  let count = 0
  group.updateMatrixWorld(true)
  group.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const g = mesh.geometry as T.BufferGeometry
    const positions = g.getAttribute('position')
    assert.ok(positions.array.every(Number.isFinite))
    assert.ok(mesh.matrixWorld.elements.every(Number.isFinite))
    assert.ok(g.index)
    assert.ok(g.index.array.every((i) => i >= 0 && i < positions.count))
    count += g.index.count / 3
    if (mesh.name === 'Huangpu · water') return
    for (const key of ['color', 'uv', 'lightLevel']) {
      assert.equal(g.getAttribute(key).count, positions.count)
      assert.ok(g.getAttribute(key).array.every(Number.isFinite))
    }
  })
  return count
}

test('route-specific light boxes and cabins keep the tenant atlas and signage intact', () => {
  const ids = Object.keys(panels) as (keyof typeof panels)[]
  const menu = ids.indexOf('bund')
  const neon = getStyle('neon', true).signs
  const bund = getStyle('city', true).signs
  assert.ok(neon.every((s) => s.shop !== 6))
  separate([
    ...ids.slice(0, menu).map(districtPanel),
    ...neon.map((_, i) => fascia(i)),
    ...[...new Set(neon.map((s) => s.shop))].map(product),
  ])
  separate([
    ...ids.slice(menu).map(districtPanel),
    ...bund.map((_, i) => fascia(i)),
    ...[...new Set(bund.map((s) => s.shop))].map(product),
  ])
  for (const window of [carriageWindow, cabinWindow]) separate([0, 1, 2, 3].map(window))
})

test('crossing consists of one train and at most one glow batch, with a leading light in both directions', () => {
  for (const night of [true, false])
    for (const index of [2, 6]) {
      const b = new Block(getStyle('neon', night), index, 918)
      const material = new T.MeshPhongMaterial()
      const halo = haloMaterial(night)
      const step = elevatedRail(b, material, halo)
      b.masonry.mesh(b.group, material, 'Architecture')
      const train = b.group.getObjectByName('Elevated electric train')!
      const local = train.parent!
      const source = b.lights.find((l) => l.y > 7)!
      const sign = index === 2 ? 1 : -1
      assert.equal(source.x, metroX)
      assert.ok(local.children.length === (night ? 2 : 1))
      assert.ok(sign * (source.z - local.position.z) > 16)
      const z = source.z
      step(0.5)
      assert.ok(Math.abs((source.z - z) * sign - 6.25) < 1e-6)
      assert.ok(Math.abs(sign * (source.z - local.position.z) - 17.462) < 1e-6)
      assert.ok(validate(b.group) < 5100)
      step(10.08)
      assert.ok(Math.abs(z - source.z) < 1e-6)
    }
})

test('Shanghai reflects the actual cruise in motion, leaving the heritage daytime route independent', () => {
  for (const route of ['city', 'bund']) {
    const land = buildRiver(getStyle(route, true), 918, new T.MeshPhongMaterial())
    const ship = land.group.getObjectByName('Huangpu · river cruise') as T.Mesh | undefined
    assert.ok(validate(land.group) < 41300)
    assert.equal(!!ship, route === 'city')
    if (ship) {
      const reflection = land.group.getObjectByName('Huangpu · reflected cruise') as T.Mesh
      const water = land.group.getObjectByName('Huangpu · water') as T.Mesh
      assert.equal(ship.geometry, reflection.geometry)
      const start = ship.parent!.position.x
      for (const t of [0, 0.1, 1.3, 2.7]) {
        land.update(t)
        land.group.updateMatrixWorld(true)
        const sample = new T.Vector3(0.21, 1.38, 0.682)
        const actual = sample.clone().applyMatrix4(ship.matrixWorld)
        const mirror = sample.clone().applyMatrix4(reflection.matrixWorld)
        assert.ok(Math.abs(actual.x - mirror.x) < 1e-6)
        assert.ok(Math.abs(actual.z - mirror.z) < 1e-6)
        assert.ok(Math.abs(actual.y + mirror.y - 2 * water.position.y) < 1e-6)
        assert.ok(Math.abs(ship.parent!.position.x - (start - t * 2.696)) < 1e-6)
      }
    }
    land.dispose()
  }
})

test('upper floors, taxi bay, marquees and riverfront details remain in the existing street batches', () => {
  const material = new T.MeshPhongMaterial()
  for (const route of ['neon', 'city']) {
    const b = new Block(getStyle(route, true), 0, 918)
    for (let i = 0; i < 4; i++) {
      b.at(-16 + i * 10, route === 'neon' ? -1 : 1, 10.8)
      facade(b, 9.91, 4.78, [8, 1, 2, 3][i])
      if (route === 'city') {
        if (i === 1 || i === 2) entranceHall(b, 9.91, 4.78, i === 1)
        heritageFront(b, 9.91, 4.78, i)
      }
    }
    if (route === 'neon') {
      arcade(b, 1)
      taxiRank(b, -8.94, -1)
      b.at(-7, -1, 9.4)
      vendor(b, 1)
    } else embankment(b)
    assert.equal(b.group.children.length, 0)
    b.masonry.mesh(b.group, material, 'Architecture')
    b.halos.mesh(b.group, haloMaterial(true), 'Light falloff')
    b.panes.mesh(b.group, material, 'Display windows')
    assert.equal(b.group.children.length, 3)
    assert.ok(validate(b.group) > 700)
    assert.ok(b.lights.every((l) => Math.abs(l.z) > 6.59 && l.y > 0))
  }
})
