import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Vector3 } from 'three'
import { heroes, cars, assetById, patterns, stickers, gameLabels, supportsSkin } from '../src/data/library'
import { scenes } from '../src/data/scenes'
import {
  createLayout,
  defaults,
  applyLayout,
  projectTemplate,
  transfer,
  textDecal,
  placeFree,
  makeLayer,
} from '../src/studio/layout'
import { Studio } from '../src/studio/store'
import { parseProject } from '../src/studio/files'
import { projectPoint } from '../src/engine/surfaces'
import { extractColors, recommendations, toHsl, labelContrast } from '../src/studio/colors'
import { toolsFor } from '../src/studio/webmcp'
import { decodeDds, decodeTga } from '../src/studio/texture'
import { layouts, type Decal } from '../src/studio/types'

test('first launch is the requested Model 3 and Lily, respecting both sides and letter direction', () => {
  const p = projectTemplate()
  assert.equal(p.carId, 'model3')
  assert.equal(p.hero, 'lily')
  assert.equal(p.name, '莉莉 · 蝶影鎏金')
  assert.equal(p.scene.scene, 'studio')
  assert.equal(p.scene.setting, 'model')
  assert.equal(p.scene.time, 'day')
  assert.equal(p.scene.weather, 'cloud')
  assert.equal(p.scene.wetness, 0)
  assert.equal(p.scene.lights, false)
  assert.deepEqual(p.scene, projectTemplate(true).scene)
  assert.equal(heroes[0].name, '莉莉')
  const logo = p.layers.filter((d) => d.text === 'LILY')
  assert.equal(logo.length, 2)
  assert.ok(logo.every((d) => !d.flipX))
  const a = p.layers.filter((d) => d.assetId === 'lily')
  assert.equal(a.length, 2)
  assert.notEqual(a[0].flipX, a[1].flipX)
  assert.equal(a[0].x + a[1].x, 1)
  assert.equal(a[0].y, a[1].y)
})
test('all library paths resolve locally or in the R2 manifest and cars have credits', () => {
  const media: Record<string, [string, number, string]> = JSON.parse(
    readFileSync('cloudflare/media.json', 'utf-8'),
  )
  const used = new Set<string>()
  function check(path: string) {
    const key = path.replace(/^\.\//, '/')
    const entry = media[key]
    const file = 'public' + key
    if (entry) {
      used.add(key)
      assert.match(entry[0], /^[0-9a-f]{64}$/)
      assert.match(entry[2], /^[0-9a-f]{32}$/)
      assert.ok(entry[1] > 0)
    }
    if (!existsSync(file)) {
      assert.ok(entry, 'File or R2 reference missing: ' + file)
      return
    }
    if (!entry && !file.endsWith('.glb')) return
    const bytes = readFileSync(file)
    if (file.endsWith('.glb')) assert.equal(bytes.subarray(0, 4).toString(), 'glTF', file)
    if (entry) {
      assert.equal(bytes.length, entry[1], file)
      assert.equal(createHash('sha256').update(bytes).digest('hex'), entry[0], file)
    }
  }
  const seen = new Set<string>()
  for (const a of [...heroes, ...stickers, ...patterns]) {
    assert.ok(!seen.has(a.id))
    seen.add(a.id)
    assert.equal(assetById(a.id), a)
    if (a.image) for (const path of [a.image, a.thumb]) check(path)
    if (a.motif) assert.equal(assetById(a.motif)?.type, 'sticker', a.id)
  }
  assert.deepEqual(new Set(heroes.map((h) => h.game)), new Set(Object.keys(gameLabels)))
  for (const c of cars) {
    assert.match(c.credit.license, /CC-BY-4\.0/)
    check('/vehicles/' + c.id + '.glb')
    assert.ok(existsSync('public/vehicles/thumbs/' + c.id + '.webp'))
  }
  assert.equal(used.size, Object.keys(media).length, 'R2 manifest exposes an unreferenced media path')
  for (const s of scenes) assert.ok(existsSync('public/roads/previews/' + s.id + '.webp'))
  assert.ok(supportsSkin(cars[0]))
  assert.ok(!supportsSkin(cars.find((c) => c.id === 'r8')!))
})
test('all characters and layouts serialize, round trip and stay within the panel', () => {
  for (const a of heroes)
    for (const mode of layouts) {
      const p = projectTemplate(true)
      p.layers = createLayout(a, { ...defaults, mode })
      const restored = parseProject(JSON.parse(JSON.stringify(p)))
      const layer = restored.layers.find((l) => l.assetId === a.id && l.face === 'left')!
      assert.ok(layer.x > 0 && layer.x < 1 && layer.y > 0 && layer.y < 1 && layer.width > 0, a.name)
      assert.ok(restored.layers.every((l) => l.face !== 'right' || l.kind !== 'text' || !l.flipX))
    }
})
test('manual and locked layers survive automatic layout, single side leaves opposite intact', () => {
  const p = projectTemplate(),
    t = textDecal('OFF LIMIT', 'left')
  const locked = p.layers.find((l) => l.kind === 'pattern' && l.slot === 'title-flower')!
  locked.locked = true
  p.layers.push(t)
  const original = p.layers.filter((l) => l.face === 'right')
  const q = applyLayout(p, heroes[1], { ...defaults, mirror: false }, 'left', ['#b51871'])
  assert.ok(q.layers.includes(t))
  assert.ok(q.layers.includes(locked))
  assert.deepEqual(
    q.layers.filter((l) => l.face === 'right'),
    original,
  )
  assert.notEqual(q.paint.primary, p.paint.primary)
})
test('collision scoring favors an empty spot', () => {
  const area = makeLayer({ width: 0.1, ratio: 2 })
  const free = placeFree(
    area,
    [{ ...area, x: 0.4 }],
    [
      [0.4, 0.5],
      [0.7, 0.5],
    ],
  )
  assert.equal(free.x, 0.7)
})
test('mirroring twice is an involution including rotation, text can be opt-in reversed', () => {
  const d = textDecal('TEST', 'left', { x: 0.31, rotation: -26 })
  const m = transfer(d, 'right')
  assert.equal(m.flipX, false)
  assert.equal(m.rotation, 26)
  assert.equal(transfer(d, 'right', true, false).flipX, true)
  const back = transfer(m, 'left')
  assert.ok(Math.abs(d.x - back.x) < 1e-10)
  assert.equal(back.rotation, d.rotation)
})
test('a gesture has exactly one undo and redo and cancel restores original document', () => {
  const s = new Studio(),
    p = s.project
  s.begin()
  for (let i = 0; i < 20; i++) s.paint({ metal: i / 20 })
  s.finish()
  assert.equal(s.project.paint.metal, 0.95)
  assert.ok(s.undo())
  assert.equal(s.project, p)
  assert.ok(!s.undo())
  assert.ok(s.redo())
  const post = s.project
  s.begin()
  s.paint({ metal: 0.01 })
  s.finish(true)
  assert.equal(s.project, post)
})
test('layers can be locked, hidden, copied and transferred safely', () => {
  const s = new Studio()
  const a = s.place('lily-chibi', { face: 'left', x: 0.44, y: 0.68 })
  s.update(a.id, { locked: true })
  assert.throws(() => s.update(a.id, { x: 0.6 }), /锁定/)
  assert.throws(() => s.remove(a.id), /锁定/)
  s.update(a.id, { visible: false })
  assert.equal(s.layer(a.id).visible, false)
  const b = s.duplicate(a.id)
  assert.equal(b.locked, false)
  const [copy] = s.copySide('left', true, false, b.id)
  assert.equal(copy.face, 'right')
  assert.equal(copy.flipX, true)
  assert.ok(s.undo())
  assert.ok(!s.project.layers.find((l) => l.id === copy.id))
})
test('shared shader projection rejects mirror casings and maps all six surfaces correctly', () => {
  const up = new Vector3(0, 1, 0)
  const inspect = (p: number[], n: number[], zone = 0) =>
    projectPoint(new Vector3(...p), new Vector3(...n), 4, zone)
  assert.equal(inspect([0, 0.54, 0.86], [0, 0, 1])?.face, 'left')
  assert.equal(inspect([0, 0.54, -0.86], [0, 0, -1])?.face, 'right')
  assert.equal(inspect([-2, 0.39, 0.1], [-1, 0, 0])?.face, 'front')
  assert.equal(inspect([1.99, 0.56, 0.18], [1, 0, 0])?.face, 'rear')
  assert.equal(inspect([-1.68, 0.62, 0], up.toArray(), 1)?.face, 'hood')
  assert.equal(inspect([0, 1.26, 0], up.toArray())?.face, 'roof')
  assert.equal(inspect([0, 0.86, 0.86], [0, 0, 1], 2), null)
  assert.equal(inspect([0, 1.25, 0.86], [0, 0, 1]), null)
})
test('weighted hue extraction ignores transparent background, white margins and black outlines', () => {
  const colors = extractColors([255, 0, 0, 255, 0, 200, 0, 0, 0, 0, 0, 255, 253, 253, 253, 255])
  assert.deepEqual(colors, ['#ff0000'])
  const near = recommendations(colors[0], 'analogous')[0],
    opposite = recommendations(colors[0], 'contrast')[0]
  assert.ok(toHsl(near.accent)[0] < 40)
  assert.ok(Math.abs(toHsl(opposite.accent)[0] - 180) < 3)
  for (const theme of recommendations(colors[0], 'analogous')) {
    const h = toHsl(theme.line)[0]
    assert.ok(Math.min(h, 360 - h) < 35)
  }
})
test('generated titles respond to the art below them and thicken outlines across stripes', () => {
  const p = projectTemplate().paint
  const dark = [27, 10, 75],
    light = [255, 245, 251]
  const white = labelContrast(p, [dark, dark])
  assert.equal(white.color, '#ffffff')
  assert.equal(white.outline, 2)
  const deep = labelContrast({ ...p, base: '#000000' }, [light, light])
  assert.equal(deep.stroke, '#ffffff')
  assert.ok(toHsl(deep.color)[2] < 0.2)
  assert.equal(labelContrast(p, [dark, light, dark, light]).outline, 7)
  assert.deepEqual(labelContrast(p, []), deep)
})
test('unsafe project content is rejected and data URLs stay local', () => {
  const p = projectTemplate()
  assert.throws(() => parseProject({ ...p, carId: 'https://example.com/bad.glb' }))
  assert.throws(() => parseProject({ ...p, layers: [...p.layers, p.layers[0]] }))
  assert.throws(() =>
    parseProject({
      ...p,
      uploads: [
        {
          id: 'foo',
          name: 'x',
          type: 'custom',
          game: 'x',
          image: 'https://example.com/x',
          thumb: 'data:image/png;base64,AA',
          width: 2,
          height: 2,
        },
      ],
    }),
  )
  assert.throws(() => parseProject({ ...p, paint: { ...p.paint, base: 'url(https://example.com)' } }))
  assert.throws(() => parseProject({ ...p, version: 2 }))
})
test('TGA RLE, top/bottom row ordering and alpha', () => {
  const tg = new Uint8Array(18 + 8)
  tg[2] = 2
  tg[12] = 1
  tg[14] = 2
  tg[16] = 32
  tg.set([0, 0, 255, 23, 255, 0, 0, 93], 18)
  assert.deepEqual([...decodeTga(tg.buffer).data], [0, 0, 255, 93, 255, 0, 0, 23])
  tg[2] = 10
  tg[17] = 32
  tg.set([129, 0, 255, 0, 76], 18)
  assert.deepEqual([...decodeTga(tg.buffer).data], [0, 255, 0, 76, 0, 255, 0, 76])
  tg[18] = 255
  assert.throws(() => decodeTga(tg.buffer), /损坏/)
})
test('DDS BC1, BC2, BC3 and RGBA, bounded for invalid dimensions', () => {
  const dds = new Uint8Array(144),
    u = new DataView(dds.buffer)
  dds.set([68, 68, 83, 32])
  dds[4] = 124
  dds[12] = dds[16] = 4
  for (const key of ['DXT1', 'DXT3', 'DXT5']) {
    dds.fill(0, 128)
    dds.set([...Buffer.from(key)], 84)
    const i = key === 'DXT1' ? 128 : 136
    u.setUint16(i, 0xf800, true)
    if (key === 'DXT3') dds[128] = 8
    if (key === 'DXT5') dds[128] = 45
    const color = decodeDds(dds.buffer).data.slice(0, 4)
    assert.deepEqual([...color], [255, 0, 0, key === 'DXT1' ? 255 : key === 'DXT3' ? 136 : 45])
  }
  dds[12] = dds[16] = 1
  dds[80] = 64
  dds[88] = 32
  dds.fill(0, 84, 88)
  for (let i = 0; i < 4; i++) u.setUint32(92 + 4 * i, 255 << (8 * i), true)
  dds.set([8, 123, 231, 53], 128)
  assert.deepEqual([...decodeDds(dds.buffer).data], [8, 123, 231, 53])
  u.setUint32(12, 0xffffffff, true)
  assert.throws(() => decodeDds(dds.buffer))
})
test('WebMCP edit batch rollback, permissions for locks, range checking and shared undo', async () => {
  const s = new Studio(),
    tools = toolsFor(s, () => undefined)
  const invoke = async (name: string, params: object) =>
    (await tools.find((t) => t.name === 'itasha_' + name)!.execute(params)) as {
      ok: boolean
      data: Decal
      error?: string
    }
  const place = await invoke('place_asset', { assetId: 'flower', face: 'left', x: 0.44, y: 0.55 })
  const { id } = place.data
  assert.ok(place.ok)
  assert.equal(s.selected?.id, id)
  assert.equal(
    (
      await invoke('edit_layout', {
        changes: [
          { id, x: 0.25 },
          { id: 'invalid', x: 0.7 },
        ],
      })
    ).ok,
    false,
  )
  assert.equal(s.layer(id).x, 0.44)
  assert.ok(
    (
      await invoke('edit_layout', {
        changes: [
          { id, x: 0.37 },
          { id, opacity: 0.76 },
        ],
      })
    ).ok,
  )
  assert.equal(s.layer(id).opacity, 0.76)
  assert.ok(s.undo())
  assert.equal(s.layer(id).x, 0.44)
  assert.equal(s.layer(id).opacity, 1)
  assert.ok(!(await invoke('edit_layer', { id, opacity: 10 })).ok)
  assert.ok(!(await invoke('set_paint', { base: '#000000', script: 'no' })).ok)
  assert.ok(!(await invoke('place_asset', { face: 'hood', x: 0.5, y: 0.5, assetId: 'missing' })).ok)
})

test('auto layout anchors the manually positioned main image and never duplicates a locked slot', () => {
  const s = new Studio()
  const placed = s.place('yae', { face: 'left', x: 0.387, y: 0.43 }, 0.21)
  const locked = s.project.layers.filter(
    (l) => l.generated && ['background', 'title'].includes(l.slot!) && l.face === 'left',
  )
  assert.equal(locked.length, 2)
  for (const l of locked) s.update(l.id, { locked: true })
  s.layout({ ...defaults, mirror: true, recolor: false }, 'yae', 'left')
  const anchors = s.project.layers.filter((l) => l.assetId === 'yae')
  assert.equal(anchors.length, 2)
  assert.ok(anchors.includes(placed))
  assert.ok(Math.abs(anchors.find((l) => l.face === 'right')!.x - 0.613) < 0.00001)
  for (const l of locked) {
    assert.equal(s.project.layers.filter((q) => q.slot === l.slot && q.face === l.face).length, 1)
    assert.ok(s.layer(l.id).locked)
  }
  assert.equal(s.project.layers[0].slot, 'background')
  s.layout({ ...defaults, mirror: true, recolor: false }, 'yae', 'left')
  assert.equal(s.project.layers.filter((l) => l.assetId === 'yae').length, 2)
  assert.equal(parseProject(s.project).layers.find((l) => l.id === placed.id)?.x, 0.387)
})
test('changing active side targets that main image, locked anchors and explicit copies remain', () => {
  const s = new Studio()
  s.face('right')
  s.choose('lily')
  assert.equal(s.selected?.face, 'right')
  const id = s.selected!.id
  s.update(id, { locked: true })
  assert.throws(() => s.choose('yae'), /锁定/)
  s.layout({ ...defaults, recolor: false }, 'lily', 'right')
  assert.equal(s.project.layers.filter((l) => l.assetId === 'lily' && l.face === 'right').length, 1)
  const [copy] = s.copySide('right', true, false, id)
  assert.equal(copy.generated, false)
  s.layout({ ...defaults, recolor: false }, 'lily', 'left')
  assert.ok(s.layer(id).locked)
  assert.equal(s.layer(copy.id).id, copy.id)
  assert.throws(() => s.copySide('right', true, true, id), /整侧/)
})
test('switching off mirror allows independent characters and editing text recalculates proportions', () => {
  const s = new Studio()
  s.layout({ ...defaults, mirror: false, recolor: false }, 'yae', 'right')
  const right = s.project.layers.filter((l) => l.face === 'right')
  s.face('left')
  s.choose('ellen')
  assert.deepEqual(
    s.project.layers.filter((l) => l.face === 'right'),
    right,
  )
  assert.equal(s.project.layers.filter((l) => l.face === 'left' && l.assetId === 'ellen').length, 1)
  const t = s.addText('A')
  s.update(t.id, { text: 'WUTHERING WAVES' })
  assert.ok(s.layer(t.id).ratio > t.ratio)
  assert.equal(s.layer(t.id).name, 'WUTHERING WAVES')
})

test('removing a local vehicle removes only its masks and UV assignment and supports undo', () => {
  const s = new Studio()
  const builtin = s.protect({ face: 'left', x: 0.6, y: 0.57, width: 0.09, height: 0.08, shape: 'ellipse' })
  const local = {
    ...cars[0],
    id: 'local-model',
    model: '导入车型',
    body: ['Paint'],
    rotation: 0,
    source: 'data:model/gltf-binary;base64,AA==',
    credit: { ...cars[0].credit, source: '' },
  }
  s.addCar(local)
  const onlyLocal = s.protect({ face: 'left', x: 0.42, y: 0.62, width: 0.05, height: 0.025, shape: 'rect' })
  const img = 'data:image/png;base64,AA=='
  s.upload(
    [
      {
        id: 'uv-local',
        name: 'UV',
        game: '原车 UV',
        width: 256,
        height: 256,
        type: 'skin',
        image: img,
        thumb: img,
      },
    ],
    undefined,
    true,
  )
  const snapshot = s.project
  assert.ok(snapshot.skin)
  assert.equal(snapshot.zones?.length, 2)
  s.removeCar(local.id)
  assert.equal(s.project.carId, 'model3')
  assert.equal(s.project.skin, undefined)
  assert.deepEqual(s.project.zones, [builtin])
  assert.equal(s.project.cars.length, 0)
  assert.equal(parseProject(s.project).uploads.length, 1)
  assert.throws(() => s.removeCar('model3'))
  assert.ok(s.undo())
  assert.deepEqual(s.project, snapshot)
  assert.equal(s.project.zones?.[1].id, onlyLocal.id)
  assert.equal(parseProject(s.project).carId, local.id)
})
