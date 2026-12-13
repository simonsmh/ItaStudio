import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three'
import { cars } from '../src/data/library'
import { preparePatches, rasterizeUnderlay } from '../src/engine/uvBake'
import { applyBodyUV, chartPoint } from '../src/engine/bodyUV'

const size = 256
// Two large doors occupy exactly the same source texels. The closer panel
// must win over a smaller, recessed patch even if the latter is drawn last.
function door(z: number, recessed = false) {
  const car = cars[0]
  const g = new BufferGeometry()
  const x = car.length * (recessed ? 0.18 : 0.28)
  const a = car.height * 0.27,
    b = car.height * 0.64
  g.setAttribute('position', new Float32BufferAttribute([-x, a, z, x, a, z, x, b, z, -x, b, z], 3))
  g.setAttribute(
    'uv',
    new Float32BufferAttribute(
      recessed ? [0.9, 0.8, 0.97, 0.8, 0.97, 0.07, 0.9, 0.07] : [0.1, 0.9, 0.9, 0.9, 0.9, 0.1, 0.1, 0.1],
      2,
    ),
  )
  g.setIndex([0, 1, 2, 0, 2, 3])
  return new Mesh(g)
}
const source = (offset: number, native = true) => ({
  native,
  strength: offset / 255,
  sample: (u: number, v: number, output: Uint8ClampedArray, i: number, alpha: number) => {
    output.set([u * 255, v * 255, offset, alpha * 255], i)
  },
})
test('one editable sheet retains the original UV sampling, side strength and nearest exterior surface', () => {
  const car = cars[0],
    z = car.width * 0.45
  const body = { car, nodes: [door(z), door(-z), door(z * 0.9, true)], studioUV: false }
  const bake = () => rasterizeUnderlay(preparePatches(body, size), size, source(200), source(90))
  const read = bake()
  const full = read(0, 0, size, size)
  // Reading tiles independently must include the same edge extension.
  for (const y of [0, 64, 128, 192])
    for (const x of [0, 64, 128, 192]) {
      const tile = read(x, y, 64, 64)
      for (let j = 0; j < 64; j++) {
        const start = ((y + j) * size + x) * 4
        assert.deepEqual(tile.subarray(j * 256, (j + 1) * 256), full.subarray(start, start + 256))
      }
    }
  const at = (face: 'left' | 'right', x: number, texels = full) => {
    const [u, v] = chartPoint(face, x, 0.45, 0)
    const i = (Math.floor(v * size) * size + Math.floor(u * size)) * 4
    return Array.from(texels.subarray(i, i + 4))
  }
  assert.deepEqual(at('left', 0.5).slice(2), [200, 200])
  assert.deepEqual(at('right', 0.5).slice(2), [90, 90])
  assert.ok(Math.abs(at('left', 0.5)[0] - 127) < 3)
  assert.ok(at('left', 0.39)[0] < at('left', 0.61)[0])
  assert.ok(Math.abs(at('left', 0.4)[0] - at('right', 0.4)[0]) < 3)
  applyBodyUV(body)
  body.studioUV = true
  assert.deepEqual(bake()(0, 0, size, size), full)
  const studio = rasterizeUnderlay(preparePatches(body, size), size, undefined, source(174, false))(
    0,
    0,
    size,
    size,
  )
  assert.deepEqual(at('left', 0.5, studio), [0, 0, 0, 0])
  assert.ok(at('right', 0.4, studio)[0] > at('right', 0.6, studio)[0])
  assert.equal(at('right', 0.4, studio)[3], 174)
})

test('a centre-crossing hood triangle uses interpolated car-space Z even if all original UVs match', () => {
  const points = new Float32Array([0, 0, 0.5, 0.5, -1, 1, 10, 0, 0.5, 0.5, 1, 1, 0, 10, 0.5, 0.5, -1, 1])
  const read = rasterizeUnderlay([{ points, index: [0, 1, 2] }], 11, source(212), source(85))
  const result = read(0, 0, 11, 11, 0)
  for (let x = 0; x <= 9; x++) assert.equal(result[(11 + x) * 4 + 3], x >= 5 ? 212 : 85)
})
