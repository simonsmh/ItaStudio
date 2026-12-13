import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { inflateSync } from 'fflate'
import { defaultTeslaTemplate, renderTeslaWrap, teslaTemplates } from '../src/engine/tesla'
import { atlasWidth, registerPanels, type Sample } from '../src/engine/teslaProjection'
import { bleedEdges } from '../src/engine/teslaRenderer'
import { projectTemplate } from '../src/studio/layout'
import { faces, type Face } from '../src/studio/types'

function atlas(id: string) {
  const mask = inflateSync(readFileSync('public/tesla/' + id + '.deflate'))
  const panels = registerPanels(id, mask)
  const read = (x: number, y: number) => {
    const point: Sample = { face: null, x: 0, y: 0 }
    const part = mask[Math.floor(x) + Math.floor(y) * atlasWidth]
    assert.ok(part, id + ' blank panel at ' + x + ', ' + y)
    panels[part](x, y, point)
    return point
  }
  return { mask, panels, read }
}

test('Tesla catalogue matches the published vehicle directories and permits explicit variants', async () => {
  assert.equal(teslaTemplates.length, 12)
  assert.equal(new Set(teslaTemplates.map((t) => t.id)).size, 12)
  for (const { id } of teslaTemplates) assert.equal(defaultTeslaTemplate(id), id)
  assert.equal(defaultTeslaTemplate('model3'), 'model3')
  assert.equal(defaultTeslaTemplate('models'), 'models-2021')
  assert.equal(defaultTeslaTemplate('model3-highland'), 'model3-2024-base')
  assert.equal(defaultTeslaTemplate('models-plaid'), 'models-2021')
  assert.equal(defaultTeslaTemplate('modelx'), 'modelx-2021')
  assert.equal(defaultTeslaTemplate('other'), 'model3')
  await assert.rejects(renderTeslaWrap(projectTemplate(true), '../../custom'), /未知/)
  await assert.rejects(renderTeslaWrap(projectTemplate(true), 'model3', AbortSignal.abort()), {
    name: 'AbortError',
  })
})

test('All 208 Tesla islands register at native resolution and cover all six editable faces', () => {
  let parts = 0,
    coverage = 0
  const sample: Sample = { x: 0, y: 0, face: null }
  for (const { id } of teslaTemplates) {
    const { mask, panels } = atlas(id)
    assert.equal(mask.length, 1024 * (id === 'cybertruck' ? 768 : 1024))
    const seen = new Set<Face>()
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue
      coverage++
      panels[mask[i]]((i % 1024) + 0.5, Math.floor(i / 1024) + 0.5, sample)
      if (!sample.face) continue
      seen.add(sample.face)
      if (!(sample.x >= 0 && sample.x <= 1 && sample.y >= 0 && sample.y <= 1))
        assert.fail('Unmapped ' + id + ' pixel ' + i + ' on ' + sample.face)
    }
    assert.deepEqual(seen, new Set(faces))
    parts += panels.length - 1
  }
  assert.equal(parts, 208)
  assert.equal(coverage, 4319469)
})

test('Model 3 Sketch anchors register to measured door handles and repeaters on the matching GLB', () => {
  const { read } = atlas('model3')
  // Template anchors are centroids of the dark shapes in example/Sketch.png.
  // Compare to the actual unpaintable openings in the project's mesh masks.
  const guide = inflateSync(readFileSync('public/vehicles/guides/model3.deflate'))
  const anchors = [
    [187.107, 569.915, 528, 593, 84, 102],
    [178.354, 778.694, 778, 844, 73, 97],
    [843.14, 569.155, 559, 624, 84, 102],
    [851.355, 777.017, 305, 373, 73, 97],
    [172.013, 337.57, 261, 307, 110, 132],
    [855.51, 336.48, 844, 891, 110, 132],
  ]
  for (const [x, y, x0, x1, y0, y1] of anchors) {
    const right = x > 512,
      point = read(x, y)
    let u = 0,
      v = 0,
      n = 0
    assert.equal(point.face, right ? 'right' : 'left')
    for (let r = y0; r <= y1; r++)
      for (let c = x0; c <= x1; c++) {
        if (guide[(r + (right ? 288 : 0)) * 1152 + c]) continue
        u += c + 0.5
        v += r + 0.5
        n++
      }
    assert.ok(n > 100)
    assert.ok(Math.abs(point.x * 1152 - u / n) < 0.5)
    assert.ok(Math.abs(point.y * 288 - v / n) < 0.5)
  }
  assert.equal(read(512, 865).face, null, 'plate')
  assert.equal(read(254, 450).face, null, 'mirror')
})

test('Model 3 and Cybertruck read upright on both doors and rotate the front independently of the tail', () => {
  // Directions in which a screen-right or screen-down stroke travels on the
  // packed texture. Reversing either individual axis would mirror the label.
  const charts: [string, Face, number, number, number, number][] = [
    ['model3', 'left', 143, 478, 0, 1],
    ['model3', 'right', 882, 478, 0, -1],
    ['model3', 'front', 511, 119, -1, 0],
    ['model3', 'hood', 490, 263, -1, 0],
    ['model3', 'rear', 500, 947, 1, 0],
    ['model3', 'roof', 332, 356, -1, 0],
    ['cybertruck', 'left', 336, 688, 1, 0],
    ['cybertruck', 'right', 336, 76, -1, 0],
    ['cybertruck', 'front', 52, 380, 0, 1],
    ['cybertruck', 'hood', 170, 380, 0, 1],
    ['cybertruck', 'rear', 966, 370, 0, -1],
  ]
  const passenger = atlas('model3'),
    truck = atlas('cybertruck')
  for (const [id, face, x, y, dx, dy] of charts) {
    const { read } = id === 'model3' ? passenger : truck
    const a = read(x, y),
      b = read(x + dx, y + dy),
      c = read(x - dy, y + dx)
    assert.deepEqual([a.face, b.face, c.face], [face, face, face])
    assert.ok(b.x > a.x && c.y > a.y, id + ' ' + face)
    assert.ok((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y) > 0, id + ' ' + face + ' mirror')
  }
})

test('Three-pixel UV padding retains adjacent colors and never wraps across a row', () => {
  const w = 24,
    h = 12
  const rgba = new Uint8ClampedArray(w * h * 4)
  const pixels = new Uint32Array(rgba.buffer)
  const red = 0xff0000ff,
    green = 0xff00ff00
  pixels[w * 4] = red
  pixels[w * 4 + 3] = green
  bleedEdges(rgba, w, h)
  assert.equal(pixels[w * 4], red)
  assert.equal(pixels[w * 4 + 3], green)
  assert.equal(pixels[w * 4 + 6], green)
  assert.equal(pixels[w * 4 + 7], 0)
  assert.equal(pixels[w * 4 - 1], 0)
  assert.equal(pixels[w * 7], red)
  assert.equal(pixels[w * 8], 0)
})
