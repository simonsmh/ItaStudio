import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { assetById, heroes, cars } from '../src/data/library'
import {
  editions,
  editionForHero,
  editionFromURL,
  editionLink,
  editionPatterns,
  readablePatterns,
} from '../src/editions'
import { colorways, makeColorway } from '../src/studio/colorways'
import { loadGuide, planningGuide } from '../src/engine/guides'
import { trimOpenings } from '../src/engine/openings'
import { parseProject } from '../src/studio/files'
import { Studio } from '../src/studio/store'
import { inspectArtwork, inspectLayer } from '../src/studio/inspection'
import {
  applyEdition,
  character,
  fitCharacter,
  projectTemplate,
  refitVehicle,
  transfer,
} from '../src/studio/layout'

test('six distinct featured sets are local, editable and keep the former sixth portrait', () => {
  assert.deepEqual(
    heroes.slice(0, 7).map((a) => a.name),
    ['莉莉', '八重神子', '黄泉', '艾莲', '流萤', '祀', '吟霖'],
  )
  assert.equal(new Set(heroes.map((a) => a.id)).size, heroes.length)
  assert.equal(editionPatterns.length, 66)
  assert.equal(new Set(editionPatterns.map((a) => a.id)).size, editionPatterns.length)
  const seen = new Set<string>()
  const base = projectTemplate(true)
  let layers = 0
  for (const [index, e] of editions.entries()) {
    assert.equal(heroes[index].id, e.hero)
    assert.equal(editionForHero(e.hero), e)
    const art = assetById(e.artId)!
    assert.ok(readFileSync('public/' + art.image).byteLength > 10000)
    for (const suffix of ['', '-side', '-right', '-front', '-rear', '-hood', '-roof', '-solid', '-night'])
      for (const folder of ['', 'full/']) {
        const image = readFileSync('public/presets/' + folder + e.id + suffix + '.webp')
        assert.equal(image.toString('ascii', 8, 12), 'WEBP')
        assert.ok(image.length > 16000)
        const hash = createHash('sha256').update(image).digest('hex')
        assert.ok(!seen.has(hash))
        seen.add(hash)
      }
    const p = applyEdition(base, e)
    assert.equal(p.settings.edition, e.id)
    layers += p.layers.length
    assert.deepEqual(p.wheels, e.wheels)
    assert.ok(
      p.layers.every((l) => l.generated && !l.locked && (l.kind === 'text' || assetById(l.assetId))),
    )
    for (const panel of ['hood', 'roof', 'front', 'rear'])
      assert.ok(
        p.layers.some((l) => l.face === panel),
        e.id + ' ' + panel,
      )
    for (const face of ['left', 'right']) {
      const side = p.layers.filter((l) => l.face === face)
      assert.equal(side.filter((l) => l.slot === 'main' && l.assetId === e.artId).length, 1)
      assert.equal(side.filter((l) => l.slot === 'title' && l.kind === 'text').length, 1)
    }
    for (const l of p.layers.filter((l) => l.face === 'left')) {
      const flipped = transfer(l, 'right')
      assert.equal(flipped.flipX, l.kind === 'text' || readablePatterns.has(l.assetId) ? l.flipX : !l.flipX)
      assert.equal(transfer(l, 'right', true, false).flipX, !l.flipX)
    }
    const variants = colorways.map((variant) => makeColorway(base, e.hero, variant, 'design'))
    assert.equal(new Set(variants.map((v) => v.paint.primary)).size, 3)
    for (const v of variants) {
      const saved = parseProject(JSON.parse(JSON.stringify(v)))
      assert.equal(saved.settings.edition, e.id)
      assert.deepEqual(saved.layers, JSON.parse(JSON.stringify(v.layers)))
      assert.deepEqual(saved.wheels, p.wheels)
    }
  }
  assert.equal(seen.size, 108)
  assert.equal(layers, 134)
})

test('switching cards preserves local edits and locks, supports undo and clears old branding', () => {
  const studio = new Studio()
  const custom = studio.addText('Custom')
  const pinned = studio.project.layers.find((l) => l.slot === 'accent-0')!
  studio.update(pinned.id, { locked: true })
  studio.change(
    { name: '保存这个名字', scene: { ...studio.project.scene, scene: 'neon', exposure: 1.13 } },
    null,
  )
  const prior = studio.project
  for (const e of [...editions.slice(1), editions[0]]) {
    const before = studio.project
    studio.choose(e.hero)
    assert.equal(studio.project.settings.edition, e.id)
    assert.equal(studio.project.name, prior.name)
    assert.equal(studio.project.hero, e.artId)
    assert.deepEqual(studio.project.scene, prior.scene)
    assert.deepEqual(studio.layer(custom.id), custom)
    assert.equal(studio.layer(pinned.id).locked, true)
    assert.equal(studio.project.layers.filter((l) => l.id === pinned.id).length, 1)
    assert.ok(studio.undo())
    assert.deepEqual(studio.project, before)
    assert.ok(studio.redo())
  }
  studio.choose('yinlin')
  assert.equal(studio.project.hero, 'yinlin')
  assert.equal(studio.project.settings.edition, undefined)
  assert.ok(studio.project.layers.every((l) => l.locked || !l.assetId.startsWith('ed-')))
  assert.deepEqual(studio.layer(custom.id), custom)
})

test('explicit theme sets its finish, and repeating the active design keeps custom finishes', () => {
  const studio = new Studio()
  const next = editions.at(-1)!
  studio.layout({ ...studio.project.settings, edition: next.id }, next.hero)
  assert.deepEqual(studio.project.paint, next.paint)
  assert.deepEqual(studio.project.wheels, next.wheels)
  const paint = { ...next.paint, base: '#232425' }
  const wheels = { ...next.wheels, color: '#cccdee' }
  studio.change({ paint, wheels }, null)
  studio.layout(studio.project.settings)
  assert.deepEqual(studio.project.paint, paint)
  assert.deepEqual(studio.project.wheels, wheels)
})

test('shared gallery links only carry a catalog key and cannot embed private draft details', () => {
  assert.equal(
    editionLink('https://tester:secret@studio.example/demo/index.html?token=private#drive', 'ed-si'),
    'https://studio.example/demo/?edition=si',
  )
  assert.throws(() => editionLink('https://studio.example', 'user-only'))
  assert.equal(editionFromURL('?edition=si'), editions.at(-1))
  assert.equal(editionFromURL('?edition=ed-si'), editions.at(-1))
  assert.equal(editionFromURL('?edition=user-only'), undefined)
})

test('high coverage alone does not guarantee that the door handle misses the eyes', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async (path) => new Response(readFileSync('public/' + String(path)))
  try {
    const car = cars.find((c) => c.id === 'model3')!
    await loadGuide(car)
    assert.ok(trimOpenings(planningGuide(car.id, 'left')!).length >= 2)
    const asset = assetById('ellen-full')!
    const l = {
      ...character(asset, 'sprint', 'left'),
      x: 0.6697203014184397,
      y: 0.99,
      width: 0.39279698581560285,
      rotation: 0,
    }
    const p = projectTemplate(true)
    const issue = inspectLayer(p, l)
    assert.ok(issue.covered! > 0.86)
    assert.equal(issue.obstruction, true)
    assert.ok(issue.issues.some((s) => s.includes('门把手')))
    const solved = fitCharacter(asset, l, car.id)
    assert.deepEqual(inspectLayer(p, solved).issues, [])
    const ppi = inspectLayer(p, solved).ppiExact!
    assert.equal(inspectLayer(p, solved, ppi).resolutionAdvice, undefined)
    assert.ok(inspectLayer(p, solved, ppi + 0.00001).resolutionAdvice)
    assert.equal(inspectArtwork({ ...p, layers: [{ ...l, opacity: 0 }] }).layers.length, 0)
  } finally {
    globalThis.fetch = original
  }
})

test('all featured designs keep readable titles and facial focus clear on the full vehicle fleet', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async (path) => new Response(readFileSync('public/' + String(path)))
  try {
    const designs = editions.map((e) => applyEdition(projectTemplate(true), e))
    for (const car of cars) {
      assert.ok(await loadGuide(car), car.id)
      for (const p of designs) {
        const design = { ...p, carId: car.id, layers: refitVehicle(p, car.id) }
        const report = inspectArtwork(design)
        assert.deepEqual(
          report.layers.filter((l) => l.issues.length > 0),
          [],
          p.name + ' / ' + car.id,
        )
        assert.equal(
          design.layers.filter(
            (l) => l.slot === 'title' && l.visible && !l.flipX && l.width > (l.text === '祀' ? 0.04 : 0.06),
          ).length,
          2,
        )
        assert.equal(design.layers.length, p.layers.length)
      }
    }
  } finally {
    globalThis.fetch = original
  }
})
