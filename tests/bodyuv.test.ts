import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  Uint8BufferAttribute,
} from 'three'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'fflate'
import {
  atlasSide,
  buildTeslaLookup,
  lookupSize,
  projectedUV,
  projectedTexel,
} from '../src/engine/teslaLookup'
import { registerPanels, type Sample } from '../src/engine/teslaProjection'
import { cars, layoutsFor, supportsSkin, usesStudioUV } from '../src/data/library'
import { matchVehicle } from '../src/data/brands'
import { applyBodyUV, chartPoint, charts, unwrapPaint } from '../src/engine/bodyUV'
import { teslaTemplates, teslaHeight, defaultTeslaTemplate } from '../src/engine/tesla'
import { parseProject } from '../src/studio/files'
import { Studio } from '../src/studio/store'
import {
  halfAt,
  nativeUVSide,
  skinOpacityOn,
  skinLayoutOn,
  skinChannel,
  skinOn,
  type Asset,
  type UVLayout,
} from '../src/studio/types'

test('side drops follow the physical half under the cursor from every camera', () => {
  for (const x of [0.1, 0.49, 0.5, 0.51, 0.9]) {
    for (const face of ['left', 'right'] as const) assert.equal(halfAt({ face, x, y: 0.6 }), face)
    for (const face of ['front', 'hood', 'roof'] as const)
      assert.equal(halfAt({ face, x, y: 0.6 }), x >= 0.5 ? 'left' : 'right')
    assert.equal(halfAt({ face: 'rear', x, y: 0.6 }), x <= 0.5 ? 'left' : 'right')
  }
})

test('charts have gutters and keep lettering upright on each half and both bumpers', () => {
  const left = chartPoint('left', 0.1, 0.7, 0.45)
  const right = chartPoint('right', 0.1, 0.7, -0.45)
  assert.ok(left[0] < 0.2 && right[0] > 0.8 && left[1] < right[1])
  assert.ok(chartPoint('front', 0, 0.6, 0.4)[0] > 0.4)
  assert.ok(chartPoint('rear', 1, 0.6, 0.4)[0] < 0.6)
  for (const face of charts) {
    for (const c of [-1, 0, 0.5, 1, 2]) {
      const [u, v] = chartPoint(face, c, c, c)
      assert.ok(u > 0.009 && u < 0.991 && v > 0.009 && v < 0.991)
    }
  }
})

test('a shared indexed corner splits at a boundary, retaining winding, normalized AO and source UVs', () => {
  const car = cars[0]
  const g = new BufferGeometry()
  g.setAttribute(
    'position',
    new Float32BufferAttribute([-0.5, 1, 0.75, 0.5, 1, 0.75, -0.5, 0.1, 0.75, -0.5, 1, 0], 3),
  )
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
  g.setAttribute('color', new Uint8BufferAttribute([12, 76, 120, 231], 1, true))
  g.setAttribute('_region', new Uint8BufferAttribute([0, 0, 0, 0], 1))
  g.setIndex([0, 2, 1, 0, 1, 3])
  const matrix = new Matrix4().makeTranslation(0.2, 0, 0)
  const { uv, index, source } = unwrapPaint(g, matrix, car)
  assert.equal(source.length, 6)
  assert.deepEqual(
    Array.from(index, (i) => source[i]),
    [0, 2, 1, 0, 1, 3],
  )
  assert.ok(uv[1] < 0.228 && uv[index[3] * 2 + 1] > 0.478)
  assert.equal(
    uv[0],
    Math.fround(chartPoint('left', 0.5 - 0.3 / car.length, 1 / car.height, 0.75 / car.width)[0]),
  )
  const mesh = new Mesh(g)
  mesh.matrixWorld.copy(matrix)
  applyBodyUV({ car, nodes: [mesh] })
  assert.notEqual(mesh.geometry, g)
  const attrs = mesh.geometry.attributes
  assert.deepEqual((attrs.uv as BufferAttribute).array, uv)
  for (let i = 0; i < source.length; i++) {
    assert.equal(attrs.color.getX(i), Math.fround(g.attributes.color.getX(source[i])))
    assert.equal(attrs._nativeuv.getX(i), g.attributes.uv.getX(source[i]))
    assert.equal(attrs.position.getY(i), g.attributes.position.getY(source[i]))
  }
  assert.equal(g.attributes.position.count, 4)
  const flat = g.toNonIndexed()
  const atlas = unwrapPaint(flat, matrix, car)
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 2; k++) assert.equal(atlas.uv[i * 2 + k], uv[index[i] * 2 + k])
})

const img = 'data:image/png;base64,AA=='
function asset(id: string, uvCarId: string, uvLayout: UVLayout = 'native'): Asset {
  return {
    id,
    name: id,
    uvCarId,
    uvLayout,
    game: '原车 UV',
    width: 256,
    height: 256,
    type: 'skin',
    image: img,
    thumb: img,
  }
}
test('a split keeps both full-resolution assets independent through replacement, deletion, undo and loading', () => {
  const s = new Studio()
  s.vehicle('civic')
  s.upload([asset('first', 'civic')], undefined, true)
  const original = s.project
  assert.equal(skinChannel(original.skin), 0)
  s.skinOpacity(0.63)
  s.splitSkin()
  assert.equal(s.project.uploads.length, 1)
  assert.equal(skinChannel(s.project.skin), 0)
  s.upload([asset('second', 'civic')], undefined, true, 'right')
  const split = s.project
  assert.equal(skinOn(split.skin, 'right'), 'second')
  assert.equal(skinOn(split.skin, 'left'), 'first')
  assert.equal(split.skin?.opacity, 0.63)
  assert.equal(skinChannel(split.skin), -2)
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(split))).skin, split.skin)
  assert.throws(() => s.removeAsset('first'))
  s.upload([asset('mixed', 'civic', 'studio')], undefined, true, 'left')
  assert.equal(nativeUVSide(s.project.skin), -1)
  assert.equal(skinLayoutOn(s.project.skin!, 'right'), 'native')
  assert.equal(skinLayoutOn(s.project.skin!, 'left'), 'studio')
  assert.equal(usesStudioUV(s.project), true)
  s.skinOpacity(0.14, 'right')
  assert.equal(nativeUVSide(s.project.skin), -1)
  assert.equal(skinOpacityOn(s.project.skin, 'left'), 0.63)
  assert.equal(skinOpacityOn(s.project.skin, 'right'), 0.14)
  assert.deepEqual(parseProject(s.project).skin, s.project.skin)
  s.setSkin(undefined, undefined, 'left')
  assert.equal(s.project.skin?.layout, 'native')
  assert.equal(usesStudioUV(s.project), false)
  assert.equal(skinOpacityOn(s.project.skin, 'right'), 0.14)
  s.undo()
  s.undo()
  s.undo()
  assert.throws(() => parseProject({ ...split, skin: { ...split.skin, oppositeId: 'missing' } }))
  assert.throws(() => parseProject({ ...split, skin: { ...split.skin, side: undefined } }))
  assert.throws(() =>
    parseProject({ ...split, uploads: [asset('first', 'model3'), asset('second', 'civic')] }),
  )
  assert.deepEqual(s.project, split)
  s.setSkin(undefined, undefined, 'left')
  assert.equal(skinOn(s.project.skin, 'left'), undefined)
  assert.equal(skinChannel(s.project.skin), -1)
  assert.equal(skinOn(s.project.skin, 'right'), 'second')
  s.undo()
  assert.deepEqual(s.project, split)
  s.setSkin('first', 0.51, 'right')
  assert.equal(skinChannel(s.project.skin), 0)
  s.setSkin(undefined, undefined, 'right')
  assert.equal(skinChannel(s.project.skin), 1)
  s.setSkin(undefined, undefined, 'left')
  assert.equal(s.project.skin, undefined)
  assert.throws(() => s.splitSkin())
})
test('studio UVs work across the fleet, bound to their vehicle. Legacy skin files keep their original layout', () => {
  const s = new Studio()
  const old = asset('legacy', 'model3')
  delete old.uvCarId
  delete old.uvLayout
  s.upload([old], undefined, true)
  assert.equal(usesStudioUV(parseProject(s.project)), false)
  s.vehicle('r8')
  assert.throws(() => s.setSkin('legacy'))
  s.upload([asset('race', 'r8', 'studio')], undefined, true)
  assert.equal(usesStudioUV(s.project), true)
  s.vehicle('model3')
  assert.equal(usesStudioUV(s.project), false)
  assert.throws(() => s.setSkin('race'))
  s.vehicle('r8')
  assert.equal(usesStudioUV(parseProject(s.project)), true)
  assert.ok(cars.filter(supportsSkin).length >= 20)
  for (const car of cars.filter((c) => c.derivedFrom)) {
    const base = cars.find((c) => c.id === car.derivedFrom)!
    assert.equal(supportsSkin(car), supportsSkin(base), car.id + ' should preserve the base UV capability')
  }
})

test('every Tesla variant resolves the correct Tesla Paint Shop export while old mesh IDs still work', () => {
  for (const c of cars.filter((c) => c.derivedFrom)) {
    assert.ok(cars.find((b) => b.id === c.derivedFrom))
    assert.equal(defaultTeslaTemplate(c.id), c.id)
    assert.ok(matchVehicle(c, '特斯拉 新款'))
    if (c.derivedFrom === 'model3') assert.ok(matchVehicle(c, 'Highland'))
    if (c.derivedFrom === 'modely') assert.ok(matchVehicle(c, 'Juniper'))
  }
  assert.equal(cars.find((c) => matchVehicle(c, '老款 毛豆三'))?.id, 'model3')
  assert.equal(cars.find((c) => matchVehicle(c, '赛博皮卡'))?.id, 'cybertruck')
})

test('all Paint Shop templates map to distinct left and right doors with the correct orientation', () => {
  const n = lookupSize
  for (const { id } of teslaTemplates) {
    const car = cars.find((c) => c.id === id)
    assert.ok(car && layoutsFor(car).includes('tesla'), id)
    const mask = inflateSync(readFileSync('public/tesla/' + id + '.deflate'))
    assert.equal(mask.length, 1024 * teslaHeight(id))
    const lookup = buildTeslaLookup(car, mask)
    for (const face of ['left', 'right'] as const) {
      let prev = 0
      for (const x of [0.397, 0.513, 0.622]) {
        const [u, v]: [number, number] = projectedUV(car, { face, x, y: 0.47 })!
        const original: number = lookup[Math.floor(v * n) * n + Math.floor(u * n)] - 1
        const col = original % 1024,
          row = Math.floor(original / 1024)
        assert.ok(mask[original] > 0, id + ' used a transparent gutter')
        assert.equal(atlasSide(id, col, row), face, id + ' wrong side')
        const ordered =
          id === 'cybertruck' ? (face === 'left' ? col : 1024 - col) : face === 'left' ? row : 1024 - row
        assert.ok(ordered > prev, id + ' reversed door lettering')
        prev = ordered
      }
    }
    for (const face of ['front', 'rear', 'hood'] as const) {
      const [u, v]: [number, number] = projectedUV(car, { face, x: 0.42, y: 0.5 })!
      assert.ok(lookup[Math.floor(v * n) * n + Math.floor(u * n)] > 0, id + ' missing ' + face)
    }
  }
  for (const other of ['models', 'modelx', 'amg', 'roadster'])
    assert.ok(!layoutsFor(cars.find((c) => c.id === other)!).includes('tesla'))
})

test('all registered Tesla texels stay on their own half at the bumper and roof centrelines', () => {
  const n = lookupSize
  let checked = 0
  for (const { id } of teslaTemplates) {
    const car = cars.find((c) => c.id === id)!
    const mask = inflateSync(readFileSync('public/tesla/' + id + '.deflate'))
    const panels = registerPanels(id, mask)
    const p: Sample = { x: 0, y: 0, face: null }
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue
      const x = i % 1024,
        y = i >> 10
      panels[mask[i]](x + 0.5, y + 0.5, p)
      const side = atlasSide(id, x, y)
      const at = projectedTexel(car, p, side, n, n)
      if (!p.face) {
        assert.equal(at, -1)
        continue
      }
      const u = ((at % n) + 0.5) / n,
        v = (Math.floor(at / n) + 0.5) / n
      const left =
        v < 0.2355 ? true : v < 0.4695 ? false : v < 0.7525 ? v > 0.611 : u < 0.5 ? u > 0.251 : u < 0.749
      if (at < 0 || at >= n * n || left !== (side === 'left'))
        assert.fail(id + ' wrong half at ' + x + ',' + y)
      checked++
    }
  }
  assert.ok(checked > 4_200_000)
})

test('a mixed Tesla/studio/native assignment keeps original files and validates sizes', () => {
  const s = new Studio()
  const m = asset('raw', 'model3', 'tesla')
  assert.throws(() => s.upload([m], undefined, true), /1024/)
  m.width = m.height = 1024
  s.upload([m], undefined, true)
  s.splitSkin()
  s.skinOpacity(0.42, 'left')
  assert.equal(skinOpacityOn(s.project.skin, 'right'), 1)
  assert.equal(skinChannel(s.project.skin), 0)
  s.upload([asset('studio', 'model3', 'studio')], undefined, true, 'right')
  assert.equal(nativeUVSide(s.project.skin), 0)
  s.upload([asset('model', 'model3')], undefined, true, 'left')
  assert.equal(nativeUVSide(s.project.skin), 1)
  assert.equal(skinOpacityOn(s.project.skin, 'left'), 0.42)
  s.setSkin('raw', 0.7, 'right')
  assert.equal(skinOpacityOn(s.project.skin, 'left'), 0.42)
  assert.equal(skinOpacityOn(s.project.skin, 'right'), 0.7)
  const p = parseProject(s.project)
  assert.equal(skinLayoutOn(p.skin!, 'right'), 'tesla')
  assert.equal(skinLayoutOn(p.skin!, 'left'), 'native')
  assert.throws(() =>
    parseProject({ ...p, uploads: p.uploads.map((a) => (a.id === m.id ? { ...m, height: 768 } : a)) }),
  )
  s.vehicle('r8')
  s.setSkin(undefined, undefined, 'right')
  assert.deepEqual(s.project.skin, p.skin)
  assert.throws(() => s.upload([{ ...m, uvCarId: 'r8' }], undefined, true), /Tesla/)
})
