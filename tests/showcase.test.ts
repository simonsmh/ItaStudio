import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { assetById, carById } from '../src/data/library'
import { loadGuide } from '../src/engine/guides'
import { parseProject } from '../src/studio/files'
import { inspectArtwork } from '../src/studio/inspection'
import { showcases, getShowcase } from '../src/studio/showcase'
import { Studio } from '../src/studio/store'
import { faces } from '../src/studio/types'

test('gallery metadata points to distinct, self-contained studio projects', async () => {
  const ids = new Set<string>(),
    vehicles = new Set<string>(),
    styles = new Set<string>()
  for (const entry of showcases) {
    const { id, carId, hero, name, style, cover, description, colors, tips } = entry
    assert.match(id, /^[a-z][a-z0-9-]*$/)
    assert.equal(cover, './showcase/' + id + '.webp')
    assert.ok(name && style && description)
    assert.ok(tips.length >= 2 && tips.length <= 4)
    assert.equal(new Set(tips.map((t) => t.layerId)).size, tips.length)
    ids.add(id)
    vehicles.add(carId)
    styles.add(style)
    const p = await getShowcase(id)
    assert.equal(carById(p).id, carId)
    assert.equal(p.name, name)
    assert.equal(p.hero, hero ?? '')
    if (hero) assert.equal(assetById(hero)?.type, 'hero')
    assert.deepEqual([p.paint.base, p.paint.primary, p.paint.accent, p.paint.line], colors)
    assert.equal(p.scene.scene, 'studio')
    assert.deepEqual(p.uploads, [])
    assert.deepEqual(p.cars, [])
    assert.ok(p.layers.length <= 240)
    assert.deepEqual(new Set(p.layers.map((l) => l.face)), new Set(faces))
    for (const l of p.layers) {
      assert.ok(!l.locked && !l.generated && l.visible && l.opacity > 0, l.id)
      if (l.kind === 'image') assert.equal(l.assetId, hero)
      if (l.kind === 'pattern') {
        assert.ok(l.vector)
        assert.ok(!['钢笔路径', '矩形', '椭圆'].includes(l.name), l.id)
        const ns = l.vector.nodes
        if (ns && l.vector.closed) {
          assert.ok(ns.length >= 3)
          assert.ok(ns[0].x !== ns.at(-1)!.x || ns[0].y !== ns.at(-1)!.y, l.id)
        }
      }
    }
    const json = JSON.parse(JSON.stringify(p))
    const restored = parseProject(json)
    assert.deepEqual(restored.layers, json.layers)
    assert.deepEqual(restored.paint, json.paint)
    assert.deepEqual(restored.wheels, json.wheels)
    assert.deepEqual(restored.scene.studio, json.scene.studio)
  }
  assert.equal(ids.size, showcases.length)
  const covers = readdirSync('public/showcase').filter((s) => s.endsWith('.webp'))
  assert.deepEqual(covers.sort(), Array.from(ids, (id) => id + '.webp').sort())
  assert.ok(vehicles.size >= 8 && styles.size >= 8)
  assert.ok(showcases.filter((e) => !!e.hero).length >= 4 && showcases.filter((e) => !e.hero).length >= 4)
  for (const key of ['__proto__', '../private', '', 'APEX72'])
    await assert.rejects(getShowcase(key), RangeError)
})

test('each tip selects one editable layer, survives export, and supports an independent undo', async () => {
  const studio = new Studio()
  for (const card of showcases) {
    const p = await getShowcase(card.id)
    const fresh = await getShowcase(card.id)
    assert.deepEqual(fresh, p)
    assert.notEqual(p.layers, fresh.layers)
    studio.replace(parseProject(JSON.parse(JSON.stringify(p))))
    for (const tip of card.tips) {
      const { layerId, face, title, text } = tip
      assert.ok(title && text)
      studio.select(layerId)
      assert.deepEqual(studio.selectedIds, [layerId])
      assert.equal(studio.state.face, face)
      assert.equal(studio.selected?.name, title)
      const old = studio.layer(layerId)
      assert.ok(old)
      assert.notEqual(
        p.layers.find((l) => l.id === layerId),
        fresh.layers.find((l) => l.id === layerId),
      )
      studio.update(layerId, { opacity: 0.417 })
      assert.equal(studio.selected?.opacity, 0.417)
      assert.equal(studio.undo(), true)
      assert.deepEqual(studio.layer(layerId), old)
    }
    p.paint.base = '#010203'
    const path = p.layers.find((l) => l.vector?.nodes)
    assert.ok(path?.vector?.nodes)
    path.vector.nodes[0].x += 0.17
    assert.deepEqual(fresh, await getShowcase(card.id))
  }
})

test('left and right geometry mirrors while text remains readable and paths remain independent', async () => {
  for (const { id } of showcases) {
    const { layers } = await getShowcase(id)
    const left = layers.filter((l) => l.face === 'left'),
      right = layers.filter((l) => l.face === 'right')
    assert.equal(left.length, right.length)
    assert.ok(left.some((l) => l.kind === 'text'))
    for (const l of left) {
      const r = right.find((layer) => layer.id === l.id.replace('-left-', '-right-'))
      assert.ok(r, l.id)
      assert.equal(r.kind, l.kind)
      assert.equal(r.x, 1 - l.x)
      assert.equal(r.y, l.y)
      assert.equal(r.rotation, -l.rotation)
      if (l.group) assert.notEqual(r.group, l.group)
      if (l.vector) {
        assert.notEqual(r.vector, l.vector)
        assert.deepEqual(r.vector, l.vector)
        assert.equal(r.flipX, !l.flipX)
      } else if (l.kind === 'text') {
        assert.equal(l.text, r.text)
        assert.ok(!l.flipX && !r.flipX && !l.flipY && !r.flipY)
      }
    }
  }
})

test('real vehicle guides keep titles and both eye lines clear of apertures, relief and seams', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async (path) => new Response(readFileSync('public/' + String(path)))
  try {
    for (const card of showcases) {
      const p = await getShowcase(card.id)
      assert.ok(await loadGuide(carById(p)), card.id)
      const report = inspectArtwork(p)
      assert.ok(report.measured)
      assert.deepEqual(
        report.layers.filter((l) => l.issues.length),
        [],
        card.name,
      )
      const portraits = report.layers.filter((l) => l.subject)
      assert.equal(portraits.length, card.hero ? 2 : 0)
      if (card.hero) {
        const [a, b] = portraits
        assert.ok(a.focusCenter && b.focusCenter)
        assert.ok(Math.abs(a.focusCenter[0] + b.focusCenter[0] - 1) < 1e-8)
        assert.ok(Math.abs(a.focusCenter[1] - b.focusCenter[1]) < 1e-8)
      }
    }
  } finally {
    globalThis.fetch = original
  }
})
