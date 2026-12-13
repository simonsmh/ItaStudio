import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { createScenery } from '../src/engine/roads/scenery'
import { ground, revetmentHeight } from '../src/engine/roads/scenery/land'

function vertices(group: T.Group, name: string) {
  const mesh = group.getObjectByName(name)
  assert.ok(mesh instanceof T.Mesh, 'Missing ' + name)
  return mesh.geometry as T.BufferGeometry
}

test('pass closes its world-space cut, valley and forest at the 384 m loop', () => {
  for (const x of [-360, -312, -264, -216, -192, -168, -120, -100, -72, -24, 8, 24]) {
    assert.ok(Math.abs(revetmentHeight(x) - revetmentHeight(x + 384)) < 1e-6)
    for (const side of [-1, 1]) {
      for (const r of [6.56, 7.17, 8.45, 10.3, 12.5, 15.2, 24, 31, 66, 87, 104]) {
        const y = ground('pass', x, side * r)
        assert.ok(Number.isFinite(y))
        assert.ok(Math.abs(y - ground('pass', x + 384, side * r)) < 1e-6)
      }
    }
    assert.ok(ground('pass', x, 22) > ground('pass', x, -22) + 3)
  }
})

test('pass models use bounded indexed material batches and keep the carriageway clear', async () => {
  const scene = createScenery('pass', false)
  try {
    await scene.ready
    assert.equal(scene.horizon.children.length, 16)
    const first = scene.horizon.children[0] as T.Mesh
    const field = first.geometry.getAttribute('position')
    let peak = 0
    for (let j = 0; j < field.count; j++) peak = Math.max(peak, field.getY(j))
    assert.ok(peak > 135, 'Snow line should be visible above lower ridges')
    let total = 0
    const lengths: number[] = []
    for (let i = 0; i < 8; i++) {
      const { group, lights } = scene.tile(i)
      assert.equal(group.name, 'landscape-pass-' + i)
      assert.ok(lights.some((l) => l.power >= 45 && l.y > 6 && Math.abs(l.z) < 6.6))
      if ([0, 2, 4].includes(i)) assert.ok(lights.some((l) => l.y < 3 && l.z < -8))
      assert.ok(group.children.length <= 9)
      for (const mesh of group.children as T.Mesh[]) {
        const g = mesh.geometry
        assert.ok(g.index)
        total += g.index.count / 3
        const pos = g.getAttribute('position'),
          normal = g.getAttribute('normal')
        assert.equal(normal.count, pos.count)
        for (let j = 0; j < pos.count; j++) {
          const y = pos.getY(j),
            z = pos.getZ(j)
          if (!Number.isFinite(y + z + pos.getX(j) + normal.getX(j) + normal.getY(j) + normal.getZ(j)))
            assert.fail('Non-finite vertex in ' + mesh.name)
          if (y > 0.015 && y < 2.65 && Math.abs(z) < 6.6)
            assert.fail('Obstructed lane on ' + i + ' / ' + mesh.name + ' at ' + z)
        }
      }
      lengths.push(vertices(group, 'scenery-detail').index!.count)
    }
    assert.ok(total < 285000, 'Triangle budget exceeded: ' + total)
    assert.ok(new Set(lengths).size >= 6)
    assert.equal(vertices(scene.tile(-1).group, 'scenery-detail').index!.count, lengths[7])
    assert.equal(vertices(scene.tile(8).group, 'scenery-detail').index!.count, lengths[0])
  } finally {
    scene.dispose()
  }
  assert.equal(scene.horizon.children.length, 0)
})

test('coast maps shoal depth and exposure into one connected water surface', async () => {
  const scene = createScenery('coast', true)
  try {
    await scene.ready
    const water: T.BufferGeometry[] = []
    let total = 0
    for (let i = 0; i < 8; i++) {
      const { group } = scene.tile(i)
      assert.ok(group.children.length <= 10)
      for (const mesh of group.children as T.Mesh[]) total += mesh.geometry.index!.count / 3
      const g = vertices(group, 'wind-sea'),
        uv = g.getAttribute('uv')
      const v = g.getAttribute('shoal'),
        region = g.getAttribute('_region')
      assert.equal(v.count, uv.count)
      assert.equal(v.itemSize, 2)
      assert.equal(region.count, uv.count)
      let crest = 0,
        reef = 5
      for (let j = 0; j < v.count; j++) {
        const value = region.getX(j)
        if (!(value >= 0 && value <= 1)) assert.fail('Invalid shore exposure')
        if (uv.getY(j) > 40) assert.equal(value, 0)
        if (uv.getY(j) > 10) crest = Math.max(crest, value)
        reef = Math.min(reef, v.getY(j))
      }
      assert.ok(crest > 0.73 && reef < 1.55)
      water.push(g)
      if (i === 0) {
        const mesh = group.getObjectByName('wind-sea') as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
        scene.update(7.55)
        assert.equal(mesh.material.uniforms.uClock.value, 7.55)
      }
    }
    assert.ok(total < 245000, 'Triangle budget exceeded: ' + total)
    for (let i = 0; i < 8; i++) {
      const a = water[i].getAttribute('shoal')
      const b = water[(i + 1) % 8].getAttribute('shoal')
      for (let j = 0; j < a.count; j += 49) {
        assert.ok(Math.abs(a.getX(j) - b.getX(j + 48)) < 1e-5)
        assert.equal(a.getY(j), b.getY(j + 48))
      }
    }
  } finally {
    scene.dispose()
  }
})

test('the beach retains its independent warm water profile', () => {
  const scene = createScenery('beach', false)
  try {
    const g = vertices(scene.tile(1).group, 'wind-sea')
    assert.ok(!g.getAttribute('shoal'))
    assert.ok(!g.getAttribute('_region'))
    assert.ok(Math.abs(g.getAttribute('position').getY(0) + 1.18) < 1e-6)
  } finally {
    scene.dispose()
  }
})
