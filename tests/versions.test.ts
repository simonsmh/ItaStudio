import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { projectTemplate } from '../src/studio/layout'
import { parseProject } from '../src/studio/files'
import { maxFileBytes, type CameraState, type Project } from '../src/studio/types'
import {
  cloneVersionProject,
  compareVersions,
  partKeys,
  prepareBranch,
  prepareVersion,
  unpackVersion,
  versionFailure,
  versionFile,
  versionTitle,
  versionTitleLimit,
  VersionError,
  type VersionCapture,
} from '../src/studio/versionData'
import { listVersions } from '../src/studio/versionVault'
import { copySharedVersion, saveDraftVersion } from '../src/studio/versions'

const camera: CameraState = {
  angle: 1.121,
  pitch: 0.301,
  zoom: 1.294,
  panX: -0.4,
  panY: 0.109,
  view: 'free',
}
const meta = { title: '夜航 · @ita-media-0;', note: '第一稿\n保留蓝色前盖' }
function capture(project: Project = projectTemplate()): VersionCapture {
  return { project, camera, vehicle: 'Tesla Model 3' }
}
function imported(size = 2048) {
  const p = projectTemplate(true)
  const bytes = Buffer.alloc(size)
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 139 + Math.floor(i / 577)) & 255
  const base = bytes.toString('base64')
  const image = 'data:image/png;base64,' + base
  p.uploads = [
    {
      id: 'demo',
      name: '原始 @ita-media-0; / 车贴',
      width: 22,
      height: 31,
      type: 'custom',
      game: '导入素材',
      image,
      thumb: image,
    },
  ]
  p.cars = [
    {
      id: 'test-roadster',
      make: 'Studio',
      model: 'Test',
      series: 'R',
      length: 4.6,
      width: 1.87,
      height: 1.42,
      triangles: 92,
      rotation: 0,
      source: 'data:model/gltf-binary;base64,' + base,
      body: ['Panel'],
      credit: { title: 'Original', author: 'Me', source: '', license: 'Test' },
    },
  ]
  p.carId = 'test-roadster'
  return p
}

test('snapshots are detached from later edits and preserve portable framing and source names', async () => {
  const design = projectTemplate()
  const original = structuredClone(design)
  const source = await prepareVersion(capture(design), meta)
  assert.equal(source.entry.note, meta.note)
  assert.equal(source.entry.title, meta.title)
  assert.equal(source.entry.projectName, original.name)
  assert.equal(source.entry.layers, original.layers.length)
  design.paint.base = '#000000'
  design.layers.length = 0
  assert.deepEqual(source.manifest.compact, original)
  const blob = await versionFile(source, source.pool)
  assert.equal(blob.size, source.entry.bytes)
  assert.equal(blob.type, 'application/json')
  const data = JSON.parse(await blob.text())
  assert.deepEqual(data, JSON.parse(JSON.stringify({ ...original, camera })))
  assert.deepEqual(parseProject(data).camera, camera)
})

test('raw image, thumbnail and GLB pages deduplicate by bytes and round-trip through .ita without giant strings', async () => {
  const project = imported(2 * 1024 * 1024 + 13)
  const version = await prepareVersion(capture(project), meta)
  assert.ok([...version.pool.values()].every((blob) => blob.size <= 768 * 1024))
  assert.equal(partKeys(version.manifest).size, version.pool.size)
  if (globalThis.crypto?.subtle) {
    assert.equal(version.pool.size, 3)
    assert.equal(
      [...version.pool.values()].reduce((a, b) => a + b.size, 0),
      2 * 1024 * 1024 + 13,
    )
  }
  assert.equal(Object.keys(version.manifest.files).length, 2)
  assert.ok(JSON.stringify(version.manifest).length < 8192)
  const branch = prepareBranch(version, { title: '后轮修订', note: '不同的版本名' })
  assert.equal(branch.pool.size, 0)
  assert.deepEqual(branch.entry.parent, { id: version.entry.id, title: meta.title })
  assert.equal(branch.manifest.compact.name, '后轮修订')
  assert.equal(version.manifest.compact.name, project.name)
  assert.deepEqual(partKeys(branch.manifest), partKeys(version.manifest))
  const restored = await unpackVersion(branch, version.pool)
  assert.deepEqual(restored.camera, camera)
  assert.deepEqual(restored.project, { ...project, name: branch.entry.title })
  const file = await versionFile(version, version.pool)
  const exported = JSON.parse(await file.text())
  assert.deepEqual(exported, JSON.parse(JSON.stringify({ ...project, camera })))
  assert.equal(parseProject(exported).uploads[0].image, project.uploads[0].image)
})

test('a missing or altered payload cannot silently restore or export a broken design', async () => {
  const v = await prepareVersion(capture(imported()), meta)
  const missing = { name: 'VersionError', code: 'damaged' }
  await assert.rejects(() => unpackVersion(v, new Map()), missing)
  await assert.rejects(() => versionFile(v, new Map()), missing)
  if (globalThis.crypto?.subtle) {
    const broken = new Map(v.pool)
    const key = [...broken.keys()][0]
    broken.set(key, new Blob([new Uint8Array(broken.get(key)!.size)]))
    await assert.rejects(() => unpackVersion(v, broken), missing)
    await assert.rejects(() => versionFile(v, broken), missing)
  }
  const broken = imported()
  broken.uploads[0].image = 'data:image/png;base64,^^!!'
  await assert.rejects(() => prepareVersion(capture(broken), meta), { code: 'media' })
  const damaged = structuredClone(v.manifest)
  damaged.compact.cars[0].source = 'content-missing'
  await assert.rejects(() => unpackVersion({ ...v, manifest: damaged }, v.pool), missing)
})

test('layer comparison distinguishes insertion, movement and face-specific reordering', () => {
  const original = projectTemplate()
  const before = { compact: original, camera }
  const project = structuredClone(original)
  const other = { compact: project, camera: { ...camera } }
  assert.deepEqual(compareVersions(before, other), { layers: [], reordered: [], fields: [] })
  const first = project.layers[0]
  const index = project.layers.findIndex((l, i) => i > 0 && l.face === first.face)
  assert.ok(index > 0)
  project.layers.unshift({ ...first, id: 'new-identity' })
  let delta = compareVersions(before, other)
  assert.deepEqual(
    delta.layers.map((c) => c.type),
    ['added'],
  )
  assert.deepEqual(delta.reordered, [])
  project.layers.shift()
  const second = project.layers[index]
  project.layers[0] = second
  project.layers[index] = first
  first.x += 0.18
  project.paint.primary = '#ee5085'
  project.carId = 'custom'
  other.camera.zoom += 0.25
  delta = compareVersions(before, other)
  assert.deepEqual(delta.reordered, [first.face])
  assert.deepEqual(
    delta.layers.map((c) => [c.type, c.layer.id]),
    [['edited', first.id]],
  )
  assert.deepEqual(delta.fields, ['carId', 'palette', 'camera'])
  project.layers.splice(index, 1)
  assert.deepEqual(
    compareVersions(before, other).layers.map((c) => c.type),
    ['removed'],
  )
  assert.deepEqual(compareVersions(before, other).reordered, [])
})

test('a changed image of the same size counts as an asset revision even when its ID is stable', async () => {
  const p = imported()
  const a = await prepareVersion(capture(p), meta)
  p.uploads[0].image = p.uploads[0].image.replace('base64,A', 'base64,B')
  const b = await prepareVersion(capture(p), meta)
  assert.deepEqual(compareVersions(a.manifest, b.manifest).fields, ['uploads'])
})

test('invalid titles, unavailable storage and cancellations keep distinct errors', async () => {
  assert.equal(versionTitle('  星 光\n练习 '), '星 光 练习')
  assert.equal(versionTitle('雪'.repeat(versionTitleLimit - 1) + '🌸'), '雪'.repeat(versionTitleLimit - 1))
  await assert.rejects(() => prepareVersion(capture(), { title: '   ', note: '' }), { code: 'empty' })
  assert.equal(versionFailure(new DOMException('', 'QuotaExceededError')).code, 'quota')
  assert.equal(versionFailure(new DOMException('', 'SecurityError')).code, 'unavailable')
  assert.equal(versionFailure(new VersionError('blocked')).code, 'blocked')
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(() => prepareVersion(capture(), meta, 'manual', controller.signal), {
    name: 'AbortError',
  })
  if (!globalThis.indexedDB) await assert.rejects(() => listVersions(), { code: 'unavailable' })
})
test('metadata-only comparison omits temporary media Blobs, retaining the same content identities', async () => {
  const project = imported()
  const saved = await prepareVersion(capture(project), meta)
  const local = await prepareVersion(capture(project), meta, 'manual', undefined, false)
  assert.equal(local.pool.size, 0)
  if (globalThis.crypto?.subtle)
    assert.deepEqual(compareVersions(saved.manifest, local.manifest).fields, [])
  assert.equal(local.entry.bytes, saved.entry.bytes)
})

test('valid page hashes cannot conceal page reordering or incomplete metadata', async () => {
  const v = await prepareVersion(capture(imported(768 * 1024 * 2 + 5)), meta)
  const manifest = structuredClone(v.manifest)
  const img = manifest.files[manifest.compact.uploads[0].image]
  const [a, b] = img.parts
  assert.notEqual(a, b)
  img.parts[0] = b
  img.parts[1] = a
  if (globalThis.crypto?.subtle)
    await assert.rejects(() => versionFile({ ...v, manifest }, v.pool), { code: 'damaged' })
  const missing = structuredClone(v.manifest)
  missing.compact.name = 'broken'
  await assert.rejects(() => unpackVersion({ ...v, manifest: missing }, v.pool), { code: 'damaged' })
  await assert.rejects(() => unpackVersion({ ...v, entry: { ...v.entry, colors: [] } }, v.pool), {
    code: 'damaged',
  })
})

test('real local font, transparent PNG and a custom decal retain their exact URLs', async () => {
  const p = projectTemplate(true)
  const font = readFileSync(
    new URL(
      '../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
      import.meta.url,
    ),
  )
  const id = 'font-' + createHash('sha256').update(font).digest('hex').slice(0, 32)
  p.fonts = [{ id, name: 'Inter', data: 'data:font/woff2;base64,' + font.toString('base64') }]
  const image = readFileSync(new URL('../public/ui/icon.png', import.meta.url))
  const url = 'data:image/png;base64,' + image.toString('base64')
  p.uploads = [
    {
      id: 'studio-demo',
      name: 'Studio',
      type: 'custom',
      width: image.readUInt32BE(16),
      height: image.readUInt32BE(20),
      image: url,
      thumb: url,
      game: '导入素材',
    },
  ]
  const layer = projectTemplate().layers[0]
  p.layers.push({ ...layer, kind: 'image', assetId: 'studio-demo', generated: false })
  const v = await prepareVersion(capture(p), meta)
  const raw = JSON.parse(await (await versionFile(v, v.pool)).text())
  const decoded = parseProject(raw)
  assert.equal(decoded.uploads[0].image, url)
  assert.deepEqual(decoded.fonts, p.fonts)
  assert.equal(decoded.layers[0].assetId, 'studio-demo')
})

test('media limit is enforced before decoding or allocating large pages', async () => {
  const p = imported(8)
  const a = p.uploads[0]
  const image = 'data:image/png;base64,' + 'A'.repeat(1 << 20)
  p.uploads = Array.from({ length: maxFileBytes / (1 << 20) }, (_, i) => ({
    ...a,
    id: 'large-' + i,
    image,
  }))
  await assert.rejects(() => prepareVersion(capture(p), meta), /268 MB/)
})

test('switch preconditions and read-only copy failures never mutate callers', async () => {
  const incoming = { project: projectTemplate(true), camera: { ...camera } }
  const outgoing = { project: projectTemplate(), camera: { ...camera, panY: 0.2 } }
  const before = structuredClone([incoming, outgoing])
  await assert.rejects(() => copySharedVersion(incoming, meta, outgoing, { isCurrent: () => false }), {
    code: 'changed',
  })
  await assert.rejects(() => copySharedVersion(incoming, { title: '  ', note: '' }, outgoing), {
    code: 'empty',
  })
  const failed = new AbortController()
  failed.abort()
  await assert.rejects(() => saveDraftVersion(outgoing, failed.signal), { name: 'AbortError' })
  if (!globalThis.indexedDB) {
    await assert.rejects(() => copySharedVersion(incoming, meta, outgoing), { code: 'unavailable' })
    await assert.rejects(() => copySharedVersion(incoming, meta), { code: 'unavailable' })
    await assert.rejects(() => saveDraftVersion(outgoing), { code: 'unavailable' })
  }
  assert.deepEqual([incoming, outgoing], before)
})

test('edits while a media digest is in flight do not alter the saved project, camera or notes', async () => {
  const p = imported(4096)
  const original = structuredClone(p)
  const input = { project: p, vehicle: 'Roadster', camera: { ...camera } }
  const fields = { ...meta }
  const saving = prepareVersion(input, fields)
  input.project.uploads[0].image = 'data:image/png;base64,AA=='
  input.project.paint.base = '#606060'
  input.camera.panY = 0.97
  fields.title = 'Later'
  const saved = await saving
  const restored = await unpackVersion(saved, saved.pool)
  assert.deepEqual(restored.project, original)
  assert.deepEqual(restored.camera, camera)
  assert.equal(saved.entry.title, meta.title)
})
test('local compare clones detach metadata, external URLs cannot enter the timeline', async () => {
  const p = imported()
  const clone = cloneVersionProject(p)
  assert.deepEqual(clone, p)
  clone.uploads[0].name = 'Changed'
  clone.cars[0].credit.title = 'Changed'
  assert.notEqual(p.uploads[0].name, clone.uploads[0].name)
  assert.notEqual(p.cars[0].credit.title, clone.cars[0].credit.title)
  const item = await prepareVersion(
    {
      ...capture(p),
      thumbnail: 'https://example.invalid/preview.png',
      cover: { kind: 'camera', image: 'data:image/svg+xml;base64,Zm9v' },
    },
    meta,
    'shared',
  )
  assert.equal(item.manifest.cover, undefined)
  assert.equal(item.entry.thumbnail, undefined)
  assert.equal(item.entry.kind, 'shared')
  assert.equal(item.entry.parent, undefined)
  assert.deepEqual((await unpackVersion(item, item.pool)).project, p)
})
