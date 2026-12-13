import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { assetById, cars } from '../src/data/library'
import { titleInk } from '../src/engine/print'
import {
  colorwayFile,
  colorways,
  colorwayNames,
  describeColorway,
  makeColorway,
  prepareColorway,
  prepareColorwaySet,
} from '../src/studio/colorways'
import { inspectArtwork } from '../src/studio/inspection'
import { focusBox, makeLayer, projectTemplate } from '../src/studio/layout'
import type { Project } from '../src/studio/types'
import { protectedAt } from '../src/studio/zones'

function localProject(): Project {
  const custom = { ...cars[0], id: 'user-car', source: 'data:model/gltf-binary;base64,AA==' }
  const project = projectTemplate(true)
  return {
    ...project,
    name: '保留我的作品',
    carId: custom.id,
    cars: [custom],
    paint: { ...project.paint, coat: 0.25, metal: 0.91, finish: 'matte' },
    scene: { ...project.scene, scene: 'coast', exposure: 1.14 },
    settings: { ...project.settings, mirror: false, avoid: false, scheme: 'contrast' },
    uploads: [{ ...assetById('lily')!, id: 'imported', type: 'custom' }],
    worlds: [
      {
        id: 'sky',
        name: '本地天空',
        src: 'x',
        thumb: 'x',
        hdr: false,
        time: 'night',
        width: 20,
        height: 10,
      },
    ],
    zones: [
      {
        id: 'mask',
        carId: custom.id,
        face: 'left',
        x: 0.5,
        y: 0.5,
        width: 0.1,
        height: 0.2,
        shape: 'ellipse',
      },
    ],
    focuses: [{ assetId: 'lily', x: 0.45, y: 0.5, width: 0.14 }],
    skin: { assetId: 'imported', carId: custom.id, opacity: 0.7 },
    layers: [
      makeLayer({ assetId: 'imported', x: 0.18 }),
      makeLayer({
        generated: true,
        slot: 'title',
        kind: 'text',
        text: '保留',
        color: '#123456',
        stroke: '#fedcba',
        locked: true,
      }),
      makeLayer({ generated: true, face: 'right', assetId: 'lily-chibi' }),
      makeLayer({ generated: true, assetId: 'ita-wave' }),
    ],
  }
}

test('a sample download excludes unrelated local media without changing the library', () => {
  const p = localProject()
  const full = makeColorway(p, 'lily', 'theme', 'design')
  const file = colorwayFile(full)
  assert.deepEqual([file.uploads, file.cars, file.worlds, file.zones], [[], [], [], []])
  assert.equal(file.skin, undefined)
  assert.equal(full.uploads.length, 1)
  assert.equal(full.cars.length, 1)
  const used = colorwayFile(p)
  assert.deepEqual(used.cars, p.cars)
  assert.deepEqual(used.uploads, p.uploads)
  assert.deepEqual(used.skin, p.skin)
  assert.deepEqual(used.zones, p.zones)
  assert.deepEqual(used.worlds, [])
})

test('Lily reproduces the three exported paint samples and flow layout', () => {
  const lily = assetById('lily')!
  const desc = describeColorway(lily)
  assert.equal(desc.mode, 'flow')
  assert.equal(desc.tone, '#bf99cd')
  assert.deepEqual(desc.paints, {
    theme: { base: '#f8f6fd', primary: '#6529ce', accent: '#ec48be', line: '#ffdc94' },
    contrast: { base: '#f9f6fa', primary: '#962fbc', accent: '#71f740', line: '#97f79d' },
    analogous: { base: '#ecacea', primary: '#682183', accent: '#da2bd4', line: '#d9bfee' },
  })
  const dark = describeColorway(assetById('raiden')!)
  assert.equal(dark.mode, 'sprint')
  assert.equal(dark.paints.theme.base, '#161134')
  assert.equal(describeColorway({ ...lily, colors: ['#dddada', '#e9b6a2', '#1133ff'] }).tone, '#1133ff')
  assert.equal(describeColorway({ ...lily, colors: ['#fafafa', '#000000'] }).tone, '#fafafa')
  assert.throws(() => describeColorway({ ...lily, colors: [] }), /取色/)
})

test('design starts a fresh Model 3 scene and carries local media and zones forward', () => {
  const source = localProject()
  const previous = structuredClone(source)
  for (const variant of colorways) {
    const result = makeColorway(source, 'lily', variant, 'design')
    assert.equal(result.name, '莉莉 · 白夜花信 · ' + colorwayNames[variant])
    assert.equal(result.carId, 'model3')
    assert.equal(result.scene.scene, 'neon')
    assert.equal(result.scene.setting, 'model')
    assert.equal(result.paint.finish, 'gloss')
    assert.equal(result.settings.mode, 'flow')
    assert.equal(result.settings.kit, 'auto')
    assert.equal(result.settings.kitColors, variant === 'theme')
    assert.equal(result.settings.recolor, variant !== 'theme')
    assert.equal(result.settings.scheme, variant === 'contrast' ? 'contrast' : 'analogous')
    assert.ok(result.settings.mirror && result.settings.avoid && result.settings.decoration)
    assert.equal(result.skin, undefined)
    assert.equal(result.focuses, undefined)
    assert.ok(!result.layers.some((l) => source.layers.some((old) => old.id === l.id)))
    for (const key of ['uploads', 'worlds', 'zones', 'cars'] as const)
      assert.deepEqual(result[key], source[key])
  }
  assert.deepEqual(source, previous)
  for (const id of ['missing', 'imported', 'ita-lily', 'shards'])
    assert.throws(() => makeColorway(source, id, 'theme', 'wrap'), /内置角色/)
})

test('wrap respects custom vehicles, local paint finishes, manual layers, locks and independent right side', async () => {
  const current = localProject()
  const before = structuredClone(current)
  const next = await prepareColorway(current, 'lily', 'theme', 'wrap')
  assert.equal(next.hero, 'lily')
  for (const key of [
    'carId',
    'name',
    'scene',
    'skin',
    'zones',
    'focuses',
    'cars',
    'uploads',
    'worlds',
  ] as const)
    assert.deepEqual(next[key], current[key])
  for (const key of ['metal', 'coat', 'finish'] as const) assert.equal(next.paint[key], current.paint[key])
  for (const key of ['avoid', 'decoration', 'mirror', 'scheme'] as const)
    assert.equal(next.settings[key], current.settings[key])
  for (const kept of current.layers.slice(0, 3))
    assert.deepEqual(
      next.layers.find((l) => l.id === kept.id),
      kept,
    )
  assert.ok(!next.layers.some((l) => l.id === current.layers[3].id))
  assert.equal(next.layers.filter((l) => l.slot === 'title').length, 1)
  assert.deepEqual(current, before)
})

test('three previews share one fitted, exclusion-aware layout but have their own title inks', async () => {
  const fetch = globalThis.fetch
  globalThis.fetch = async (url) => new Response(readFileSync('public/' + String(url)))
  try {
    const source = projectTemplate(true)
    const samples = await prepareColorwaySet(source, 'lily', 'design')
    const base = samples.theme
    const position = (p: Project) =>
      p.layers.map(({ id, x, y, width, rotation, face, assetId }) => ({
        id,
        x,
        y,
        width,
        rotation,
        face,
        assetId,
      }))
    for (const variant of colorways) {
      const current = samples[variant]
      assert.deepEqual(position(current), position(base))
      const check = inspectArtwork(current)
      assert.ok(check.measured)
      assert.equal(check.needReview, 0)
      const title = current.layers.find((l) => l.slot === 'title')!
      const ink = titleInk(current, title)
      assert.deepEqual({ color: title.color, stroke: title.stroke, outline: title.outline }, ink)
    }
    const focus = (p: Project) =>
      focusBox(
        assetById(p.hero)!,
        p.layers.find((l) => l.slot === 'main' && l.face === 'left')!,
      )
    const first = focus(base)
    const masked = {
      ...source,
      zones: [
        {
          id: 'avoid',
          carId: 'model3',
          face: 'left' as const,
          x: first.x,
          y: first.y,
          width: 0.065,
          height: 0.16,
          shape: 'rect' as const,
        },
      ],
    }
    const after = makeColorway(masked, 'lily', 'theme', 'design')
    assert.ok(protectedAt(after, first))
    assert.ok(!protectedAt(after, focus(after)))
  } finally {
    globalThis.fetch = fetch
  }
})

test('preview cancellation rejects both before work and while waiting for shared vehicle data', async () => {
  const p = projectTemplate(true)
  const stop = new AbortController()
  stop.abort()
  await assert.rejects(prepareColorwaySet(p, 'lily', 'design', stop.signal), { name: 'AbortError' })
  const original = globalThis.fetch
  const car = cars.find((c) => c.id !== 'model3' && !c.source)!
  let resume!: (response: Response) => void
  globalThis.fetch = () =>
    new Promise((resolve) => {
      resume = resolve
    })
  try {
    const controller = new AbortController()
    const pending = prepareColorway({ ...p, carId: car.id }, 'lily', 'contrast', 'wrap', controller.signal)
    controller.abort()
    await assert.rejects(pending, { name: 'AbortError' })
  } finally {
    globalThis.fetch = original
    resume(new Response(readFileSync('public/vehicles/guides/' + car.id + '.deflate')))
  }
})
