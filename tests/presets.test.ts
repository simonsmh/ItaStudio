import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { presets, makePreset } from '../src/studio/presets'
import { projectTemplate } from '../src/studio/layout'
import { Studio } from '../src/studio/store'
import { parseProject } from '../src/studio/files'
import { loadGuide } from '../src/engine/guides'
import { inspectArtwork } from '../src/studio/inspection'
import { assetById, carById } from '../src/data/library'

test('the editable showroom covers seven works, matching real vehicles, previews and palettes', async () => {
  const request = globalThis.fetch
  globalThis.fetch = async (path) => new Response(readFileSync('public/' + String(path)))
  try {
    assert.equal(new Set(presets.map((p) => p.game)).size, 7)
    assert.equal(new Set(presets.map((p) => p.id)).size, presets.length)
    const original = presets.filter((p) => !p.id.startsWith('ed-'))
    assert.equal(original.length, 14)
    assert.equal(presets.length, 20)
    assert.equal(new Set(original.map((p) => p.carId)).size, original.length)
    for (const look of presets) {
      const p = projectTemplate()
      const asset = assetById(look.assetId)!
      assert.equal(asset.game, look.game)
      assert.equal(original.filter((item) => item.game === look.game).length, 2)
      assert.ok(await loadGuide(carById({ ...p, carId: look.carId })))
      assert.ok(readFileSync('public/' + look.thumb).byteLength > 10000)
      const design = makePreset(p, look.id, 'design')
      assert.equal(design.scene.setting, 'model')
      assert.equal(design.carId, look.carId)
      assert.equal(design.hero, look.assetId)
      assert.equal(design.paint.finish, look.finish)
      assert.deepEqual([design.paint.primary, design.paint.accent, design.paint.line], look.palette)
      assert.equal(design.layers.filter((l) => l.slot === 'main' && l.assetId === look.assetId).length, 2)
      assert.equal(inspectArtwork(design).needReview, 0, look.id)
      const restored = parseProject(JSON.parse(JSON.stringify(design)))
      assert.deepEqual(restored.layers, JSON.parse(JSON.stringify(design.layers)))
      assert.equal(restored.scene.roadPosition, look.roadPosition)
    }
  } finally {
    globalThis.fetch = request
  }
})
test('applying just a wrap preserves camera location, car, hand-drawn objects, and locked layers', () => {
  const studio = new Studio()
  const text = studio.addText('handmade')
  const sticker = studio.project.layers.find((l) => l.slot === 'accent-0')!
  studio.update(sticker.id, { locked: true })
  const before = studio.project
  const change = makePreset(before, 'tide', 'wrap')
  assert.equal(change.carId, before.carId)
  assert.equal(change.hero, 'furina')
  assert.deepEqual(change.scene, before.scene)
  assert.ok(change.layers.some((l) => l.id === text.id))
  assert.deepEqual(
    change.layers.find((l) => l.id === sticker.id),
    studio.layer(sticker.id),
  )
  studio.change(change, null)
  assert.ok(studio.undo())
  assert.deepEqual(studio.project, before)
  assert.throws(() => makePreset(before, 'unknown', 'wrap'))
})
