import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { unzlibSync, zlibSync } from 'fflate'
import { assetById, cars, heroes, patterns, stickers } from '../src/data/library'
import { newScene, scenes } from '../src/data/scenes'
import { editions } from '../src/editions'
import { conceptIds, makeConcept } from '../src/studio/concepts'
import {
  applyEdition,
  imageDecal,
  makeLayer,
  projectTemplate,
  refitVehicle,
  textDecal,
} from '../src/studio/layout'
import { parseProject } from '../src/studio/projectCodec'
import { savedLocation } from '../src/studio/sceneMigration'
import { shareDictionary } from '../src/studio/sharePacket'
import {
  createShareFile,
  createShareLink,
  decodeShareLink,
  isShareHash,
  shareLimits,
  type ShareMeta,
} from '../src/studio/shareLink'
import {
  type Asset,
  type CameraState,
  type Car,
  type Decal,
  type Project,
  type Zone,
} from '../src/studio/types'
import { vectorDecal } from '../src/studio/vector'

const root = 'https://studio.example/ita/'
const page = 'https://agent:secret@studio.example/ita/index.html?drive=1&apiKey=secret#private'
const camera: CameraState = {
  view: 'free',
  angle: -2.1845163142,
  pitch: 0.0731,
  zoom: 1.23456,
  panX: -0.153,
  panY: 0.062,
}
const blank = () => projectTemplate(true)
const meta: ShareMeta = {
  title: '月の庭 🌸',
  author: '아이작',
  description: '一扇 · 車衣\nZürich 2026',
  camera,
}

function link(p: Project, m: ShareMeta = {}) {
  const r = createShareLink(p, m, page)
  assert.ok(r.url && r.hash, r.reason)
  assert.equal(r.url, root + r.hash)
  assert.equal(r.chars, r.url.length)
  assert.match(r.hash, /^#ita=1\.[-a-zA-Z0-9_]+$/)
  assert.ok(isShareHash(r.hash))
  return { ...r, url: r.url, hash: r.hash }
}
function roundTrip(p: Project, m: ShareMeta = {}) {
  const r = link(p, m)
  const d = decodeShareLink(r.url)
  assert.ok(d)
  assert.deepEqual(d, decodeShareLink(r.hash))
  assert.equal(link(d.project, d).hash, r.hash)
  return d
}
function blocked(p: Project, reason: string) {
  const r = createShareLink(p, {}, page)
  assert.equal(r.reason, reason)
  assert.equal(r.url, undefined)
  assert.equal(r.hash, undefined)
  assert.match(r.message!, /\.ita/)
  return r
}
function printable(layers: Decal[]) {
  return JSON.parse(JSON.stringify(layers.map(({ id, name, group, fitOrigin, ...rest }) => rest)))
}
const point = { face: 'left' as const, x: 0.38, y: 0.44 }
const shield: Zone = {
  id: 'private-zone',
  carId: 'model3',
  ...point,
  width: 0.25,
  height: 0.16,
  shape: 'ellipse',
}

test('the v1 decoder keeps a fixed compression contract across upgrades', () => {
  const sample = '#ita=1.ePm5MBNfA4Ygcl0IqvOARqLVSKmmJgbJScg1kkWaGSk1UnKSGSgaUGskRMVjlmhkmGI8RCueWgDs8mPd'
  const design = decodeShareLink(sample)!
  assert.equal(design.project.carId, 'model3')
  assert.equal(design.project.scene.scene, 'studio')
  assert.equal(design.project.layers.length, 0)
  assert.equal(link(design.project, design).hash, sample)
})

test('featured wraps preserve each printable field and refit anchors with no quantization', () => {
  for (const edition of editions) {
    const p = applyEdition(blank(), edition)
    const r = link(p, meta)
    assert.ok(r.chars < 2048, edition.id)
    const d = roundTrip(p, meta)
    assert.deepEqual(d.camera, camera)
    assert.equal(d.project.settings.edition, edition.id)
    assert.equal(d.project.hero, p.hero)
    assert.deepEqual(d.project.paint, p.paint)
    assert.deepEqual(d.project.wheels, p.wheels)
    assert.deepEqual(printable(d.project.layers), printable(p.layers))
    assert.deepEqual(printable(refitVehicle(d.project, 'ae86')), printable(refitVehicle(p, 'ae86')))
  }
})
test('all concept designs keep custom vector paths, ink and masks when tried on another car', () => {
  for (const id of conceptIds) {
    const p = makeConcept(blank(), heroes[0], id)
    const d = roundTrip(p, meta)
    assert.deepEqual(printable(d.project.layers), printable(p.layers))
    assert.deepEqual(printable(refitVehicle(d.project, 'ae86')), printable(refitVehicle(p, 'ae86')))
  }
})
test('every registered vehicle, scene, illustration, decal and local SVG is addressable by ID', () => {
  for (const car of cars) {
    const p = { ...blank(), carId: car.id }
    assert.equal(decodeShareLink(link(p).hash)?.project.carId, car.id)
  }
  for (const scene of scenes) {
    const p = { ...blank(), scene: newScene(scene.id) }
    assert.deepEqual(roundTrip(p).project.scene, p.scene)
  }
  // Split batches by the same pixel budget as a lightweight viewer. No image
  // is requested for this test, so CI does not require the R2 media files.
  const p = blank()
  let pixels = 0
  function flush() {
    assert.deepEqual(printable(decodeShareLink(link(p).hash)!.project.layers), printable(p.layers))
    p.layers = []
    pixels = 0
  }
  for (const a of [...heroes, ...stickers, ...patterns]) {
    const area = a.image ? a.width * a.height : 0
    if (p.layers.length >= 20 || pixels + area > 64 * 1024 * 1024) flush()
    pixels += area
    p.layers.push(imageDecal(a, point))
  }
  if (p.layers.length) flush()
  // A legacy ID can resolve to a different, but still local, registry entry.
  assert.equal(
    roundTrip({ ...blank(), layers: [makeLayer({ assetId: 'chixia' })] }).project.layers[0].assetId,
    'chixia',
  )
})

test('both artwork and thumbnails must resolve to an approved local registry path', () => {
  const a = heroes[0]
  const p = { ...blank(), layers: [imageDecal(a, point)] }
  const good = link(p)
  for (const key of ['image', 'thumb'] as const) {
    const original = a[key]
    try {
      for (const path of [
        'https://example.invalid/a.webp',
        './stickers/../../a.svg',
        './art/a.webp?user=1',
        './art/a.webp#fragment',
        './art/%2e%2e/x.webp',
        './art/fallback.png',
        './vehicles/unsafe.svg',
      ]) {
        a[key] = path
        assert.throws(() => createShareLink(p, {}, page))
        rejects(good.hash)
      }
    } finally {
      a[key] = original
    }
  }
  assert.equal(link(p).hash, good.hash)
})

test('localized labels, signed camera and lens settings are validated and copied, never aliased', () => {
  const p = blank()
  p.paint.paintEffect = 'chameleon'
  p.wheels = { style: 'aero', color: '#ffbb22', finish: 'matte' }
  p.scene.studio = { preset: 'noir', fill: 0.065, angle: 178, floor: 0.9, width: 0.111 }
  if ('lens' in savedLocation.shape.scene.shape)
    Object.assign(p.scene, {
      lens: { focalLength: 135, aperture: 1.2, shutter: 15 },
      grade: { temperature: 4200, tint: -0.12 },
    })
  const input = { ...camera, localPath: 'private' }
  const d = roundTrip(p, { ...meta, camera: input })
  assert.deepEqual(d.camera, camera)
  assert.equal(d.title, meta.title)
  assert.equal(d.author, meta.author)
  assert.equal(d.description, meta.description)
  assert.equal(d.project.name, meta.title)
  assert.deepEqual(d.project.scene, p.scene)
  assert.deepEqual(d.project.paint, p.paint)
  assert.deepEqual(d.project.wheels, p.wheels)
  assert.equal('camera' in d.project, false)
  d.camera!.zoom = 5
  d.project.paint.base = '#abcdef'
  assert.notEqual(d.camera!.zoom, input.zoom)
  assert.notEqual(d.project.paint.base, p.paint.base)
  const bare = roundTrip(blank(), { title: '  ', author: '', description: '\n' })
  assert.equal(bare.title, 'ItaStudio')
  assert.equal(roundTrip(p, { title: '\u200b', description: 'One\r\nTwo' }).title, 'ItaStudio')
  assert.equal(roundTrip(p, { description: 'One\r\nTwo' }).description, 'One\nTwo')
  assert.equal('author' in bare || 'description' in bare || 'camera' in bare, false)
})

test('wordmarks, groups, coordinates and editable decorations keep their exact appearance', () => {
  const p = blank()
  p.hero = 'yae'
  p.settings.avoid = false
  p.focuses = [{ assetId: 'yae', x: 0.41, y: 0.325, width: 0.21 }]
  p.zones = [shield]
  const art = imageDecal(assetById('yae')!, point)
  const text = textDecal('  雷 🌙 ترحيب 👩🏽‍🎨 각 ゆき  ', 'left', {
    curve: 82,
    spacing: -2.35,
    outline: 6.9,
    subtitle: 'SP 02',
    font: 'narrow',
    locked: true,
    flipX: true,
    flipY: true,
    rotation: 308.191615,
    opacity: 0.23,
    color: '#00aacc',
    stroke: '#aacc33',
    effects: {
      blend: 'screen',
      outline: { color: '#0088FF', width: 0.025 },
      shadow: { x: -0.034, y: 0.074, blur: 0.01, color: '#102030' },
      mask: {
        shape: 'brush',
        strokes: [
          {
            mode: 'erase',
            radius: 0.03,
            points: [
              { x: 0.1, y: 0.3 },
              { x: 0.2, y: 0.8 },
            ],
          },
        ],
      },
    },
  })
  const ink = vectorDecal('hood', {
    shape: 'path',
    closed: true,
    strokeWidth: 0.01,
    dash: 'dots',
    fill: '#231abc',
    stroke: '#fbfcff',
    nodes: [
      { x: 0, y: 0, out: { x: 0.41, y: 0.2 } },
      { x: 0.4, y: 1, in: { x: 0.35, y: 0.5 } },
      { x: 1, y: 0.9 },
    ],
    gradient: { kind: 'radial', to: '#fae991' },
    erasers: [{ width: 0.02, points: [{ x: 0.2, y: 0.3 }] }],
  })
  art.group = text.group = 'private-group'
  art.generated = true
  art.edited = true
  p.layers = [art, ink, text]
  const d = roundTrip(p).project
  assert.deepEqual(printable(d.layers), printable(p.layers))
  assert.equal(d.settings.avoid, false)
  assert.deepEqual(d.focuses, p.focuses)
  assert.deepEqual(d.zones, [{ ...shield, id: 'z1' }])
  assert.deepEqual(
    d.layers.map((l) => l.group),
    ['g1', undefined, 'g1'],
  )
  assert.deepEqual(
    d.layers.map((l) => l.id),
    ['l1', 'l2', 'l3'],
  )
})

const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT9kAAAAASUVORK5CYII='
function picture(id: string): Asset {
  return {
    id,
    type: 'custom',
    name: 'private-drawing.png',
    game: 'private-game',
    image: pixel,
    thumb: pixel,
    width: 1,
    height: 1,
    colors: ['#00bbaa'],
    src: 'https://private.example/',
    label: 'private',
  }
}
function font() {
  const bytes = readFileSync('public/ui/type/noto-serif-sc-yae.ttf')
  const id = 'font-' + createHash('sha256').update(bytes).digest('hex').slice(0, 32)
  return { id, name: 'private-font.ttf', data: 'data:font/ttf;base64,' + bytes.toString('base64') }
}
function localCar(): Car {
  const path = 'public/vehicles/ae86.glb'
  const data = existsSync(path) ? readFileSync(path).toString('base64') : 'Z2xURgIAAAAMAAAA'
  return {
    id: 'private-car',
    make: 'private',
    model: 'private-car.glb',
    series: 'private',
    nativeUV: true,
    source: 'data:model/gltf-binary;base64,' + data,
    length: 4.2,
    width: 1.62,
    height: 1.2,
    triangles: 400,
    rotation: 90,
    body: ['paint', 'base'],
    credit: { author: 'private', title: 'private', source: '', license: 'private' },
    wheelCalibration: { mode: 'locked', reason: 'legacy', confidence: 0, hubs: [], tyres: [], rims: [] },
  }
}
test('the same visible design has one hash regardless of private history, hidden layers or library', async () => {
  const p = blank()
  p.layers = [imageDecal(heroes[2], point)]
  p.zones = [shield]
  const original = link(p)
  const upload = picture('private-img')
  const f = font(),
    car = localCar()
  p.hero = upload.id
  p.name = 'private-project'
  p.layers[0] = {
    ...p.layers[0],
    name: 'private-layer',
    id: 'private-id',
    slot: 'private-slot',
    text: 'private-unused',
    fitOrigin: { carId: 'private-origin', x: 0.35, y: 0.22, width: 0.2 },
  }
  p.layers.push(
    { ...imageDecal(upload, point), visible: false },
    textDecal('private-font-text', 'left', { fontId: f.id, opacity: 0 }),
    textDecal('  ', 'left', { subtitle: 'private-not-rendered' }),
  )
  p.settings.kit = 'private-kit'
  p.settings.edition = 'private-edition'
  p.cars = [car]
  p.fonts = [f]
  p.uploads = [upload]
  p.focuses = [{ assetId: upload.id, x: 0.22, y: 0.23, width: 0.12 }]
  p.zones.push(
    { ...shield, carId: car.id, id: 'private-other' },
    { ...shield, face: 'roof', id: 'private-unused' },
  )
  p.skin = { carId: car.id, assetId: 'private-uv', opacity: 1 }
  Object.assign(p, { camera, notes: 'private-notes', poster: 'private-poster' })
  const before = JSON.stringify(p)
  const result = link(p)
  assert.equal(result.hash, original.hash)
  assert.deepEqual(
    [result.hidden, result.layers, result.uploads, result.fonts, result.cars],
    [3, 1, 0, 0, 0],
  )
  const file = await createShareFile(p).text()
  assert.doesNotMatch(file, /private|data:|camera|poster|notes/)
  assert.doesNotMatch(raw(result.hash), /private|data:|camera|poster|notes/)
  const copy = parseProject(JSON.parse(file))
  assert.equal(copy.hero, '')
  assert.equal(copy.zones?.length, 1)
  assert.equal(copy.focuses, undefined)
  assert.equal(copy.layers.length, 1)
  assert.equal(copy.name, 'ItaStudio')
  assert.equal(JSON.stringify(p), before)
})

test('local art and custom type require a file and keep only the original bytes in use', async () => {
  const p = blank()
  const a = picture('private-art'),
    f = font()
  p.uploads = [picture('private-other'), a]
  p.fonts = [f]
  p.layers = [textDecal('八重神子', 'front', { fontId: f.id }), textDecal('神子', 'hood', { fontId: f.id })]
  assert.equal(blocked(p, 'font').fonts, 1)
  p.layers.push(imageDecal(a, point), imageDecal(a, { ...point, face: 'right' }))
  p.focuses = [{ assetId: a.id, x: 0.351, y: 0.24, width: 0.164 }]
  p.hero = a.id
  const report = blocked(p, 'image')
  assert.deepEqual([report.uploads, report.fonts, report.cars], [1, 1, 0])
  const blob = createShareFile(p, meta)
  assert.equal(blob.type, 'application/json')
  const text = await blob.text()
  assert.doesNotMatch(text, /private/)
  const file = JSON.parse(text)
  assert.deepEqual(file.share, { author: meta.author, description: meta.description })
  const copy = parseProject(file)
  assert.equal(copy.name, meta.title)
  assert.deepEqual(copy.camera, camera)
  assert.equal(copy.uploads.length, 1)
  assert.equal(copy.uploads[0].image, a.image)
  assert.equal(copy.uploads[0].thumb, a.thumb)
  assert.equal(copy.hero, copy.uploads[0].id)
  assert.equal(copy.focuses![0].assetId, copy.hero)
  assert.equal(copy.fonts?.length, 1)
  assert.equal(copy.fonts![0].data, f.data)
  assert.equal(copy.fonts![0].id, f.id)
  assert.deepEqual(
    copy.layers.map((l) => l.fontId),
    [f.id, f.id, undefined, undefined],
  )
  assert.deepEqual(
    copy.layers.map((l) => l.assetId),
    ['', '', copy.hero, copy.hero],
  )
})
function skin(id: string, carId: string, uvLayout: 'studio' | 'native' = 'native'): Asset {
  return { ...picture(id), type: 'skin', uvCarId: carId, uvLayout }
}
test('an imported image named vector never rewrites the vector primitive sentinel', async () => {
  const a = picture('vector')
  const p = blank()
  p.uploads = [a]
  p.hero = a.id
  p.layers = [imageDecal(a, point), vectorDecal('front', { shape: 'ellipse' })]
  const d = parseProject(JSON.parse(await createShareFile(p).text()))
  assert.notEqual(d.hero, 'vector')
  assert.equal(d.layers[0].assetId, d.hero)
  assert.equal(d.layers[1].assetId, 'vector')
  assert.deepEqual(d.layers[1].vector, p.layers[1].vector)
})
test('a custom car and independently mapped split UV textures survive the slim .ita', async () => {
  const p = blank()
  const car = localCar()
  p.carId = car.id
  p.cars = [car, { ...car, id: 'private-other' }]
  p.zones = [{ ...shield, carId: car.id }, shield]
  p.uploads = [
    skin('private-left', p.carId),
    skin('private-right', p.carId, 'studio'),
    picture('private-unused'),
  ]
  p.skin = {
    carId: p.carId,
    assetId: p.uploads[0].id,
    layout: 'native',
    side: 'left',
    opacity: 0.9,
    oppositeId: p.uploads[1].id,
    oppositeLayout: 'studio',
    oppositeOpacity: 0.32,
  }
  const report = blocked(p, 'model')
  assert.equal(report.cars, 1)
  assert.equal(report.uploads, 2)
  const text = await createShareFile(p, meta).text()
  const copy = parseProject(JSON.parse(text))
  assert.equal(copy.cars.length, 1)
  assert.equal(copy.carId, copy.cars[0].id)
  assert.notEqual(copy.carId, car.id)
  assert.equal(copy.cars[0].source, car.source)
  assert.deepEqual(copy.cars[0].wheelCalibration, car.wheelCalibration)
  assert.deepEqual(copy.cars[0].body, car.body)
  assert.equal(copy.cars[0].rotation, car.rotation)
  assert.equal(copy.zones?.length, 1)
  assert.equal(copy.zones![0].carId, copy.carId)
  assert.deepEqual(
    copy.uploads.map((a) => a.uvCarId),
    [copy.carId, copy.carId],
  )
  assert.deepEqual(copy.skin, {
    ...p.skin,
    carId: copy.carId,
    assetId: copy.uploads[0].id,
    oppositeId: copy.uploads[1].id,
  })
  assert.doesNotMatch(text, /private-/)
})
test('split UV omits either zero-opacity half and deduplicates shared image references', async () => {
  const p = blank()
  p.uploads = [skin('private-left', p.carId), skin('private-right', p.carId, 'studio')]
  const s: NonNullable<Project['skin']> = {
    carId: p.carId,
    assetId: p.uploads[0].id,
    layout: 'native',
    side: 'left',
    opacity: 1,
    oppositeId: p.uploads[1].id,
    oppositeLayout: 'studio',
    oppositeOpacity: 0.31,
  }
  p.skin = { ...s, opacity: 0 }
  async function one() {
    assert.equal(blocked(p, 'image').uploads, 1)
    const copy = parseProject(JSON.parse(await createShareFile(p).text()))
    assert.equal(copy.uploads.length, 1)
    assert.equal(copy.skin?.assetId, copy.uploads[0].id)
    return copy.skin!
  }
  const right = await one()
  assert.equal(right.side, 'right')
  assert.equal(right.layout, 'studio')
  assert.equal(right.opacity, 0.31)
  assert.equal(right.oppositeId, undefined)
  p.skin = { ...s, oppositeOpacity: 0 }
  const left = await one()
  assert.equal(left.side, 'left')
  assert.equal(left.layout, 'native')
  assert.equal(left.opacity, 1)
  assert.equal(left.oppositeId, undefined)
  p.skin = { ...s, oppositeId: s.assetId, oppositeLayout: undefined }
  const pair = await one()
  assert.equal(pair.oppositeId, pair.assetId)
  assert.equal(pair.oppositeOpacity, 0.31)
  p.skin = { ...s, opacity: 0, oppositeOpacity: 0 }
  assert.equal(link(p).hash, link(blank()).hash)
})

test('a link report never reads local file contents, even when dependency counts are needed', () => {
  const p = blank()
  const car = localCar(),
    a = picture('private-1'),
    f = font()
  p.carId = car.id
  p.cars = [car]
  p.uploads = [a]
  p.fonts = [f]
  p.layers = [textDecal('A', 'hood', { fontId: f.id }), imageDecal(a, point)]
  for (const [item, key] of [
    [car, 'source'],
    [a, 'image'],
    [a, 'thumb'],
    [f, 'data'],
  ] as const)
    Object.defineProperty(item, key, {
      get() {
        throw Error('read a local file')
      },
    })
  const r = blocked(p, 'model')
  assert.deepEqual([r.cars, r.uploads, r.fonts], [1, 1, 1])
})
test('missing files, invalid dependencies or remote sources fail rather than opening an incomplete .ita', () => {
  const p = blank()
  const a = picture('private-a')
  p.layers = [imageDecal(a, point)]
  assert.throws(() => link(p))
  assert.throws(() => createShareFile(p))
  p.uploads = [{ ...a, image: 'https://example.invalid/secret.webp' }]
  assert.throws(() => createShareFile(p))
  p.uploads = [{ ...a, thumb: 'data:image/svg+xml;base64,PHN2Zy8+' }]
  assert.throws(() => createShareFile(p))
  p.uploads = [{ ...a, width: 16385 }]
  assert.throws(() => createShareFile(p))
  p.layers = [textDecal('x', 'front', { fontId: font().id })]
  assert.throws(() => createShareFile(p))
  p.layers = []
  p.skin = { carId: p.carId, assetId: 'missing', opacity: 1 }
  assert.throws(() => createShareFile(p))
  p.skin = undefined
  p.carId = 'missing'
  assert.throws(() => createShareFile(p))
})

const prefix = '#ita=1.'
function encoded(data: Uint8Array) {
  return (
    prefix + Buffer.from(zlibSync(data, { level: 9, dictionary: shareDictionary })).toString('base64url')
  )
}
function raw(hash: string) {
  return new TextDecoder().decode(
    unzlibSync(Buffer.from(hash.slice(prefix.length), 'base64url'), { dictionary: shareDictionary }),
  )
}
function forged(hash: string, mutate: (packet: Record<string, any>) => void) {
  const data = JSON.parse(raw(hash))
  mutate(data)
  return encoded(Buffer.from(JSON.stringify(data)))
}
function rejects(hash: string) {
  assert.throws(() => decodeShareLink(hash), /分享链接/)
}

test('only clean HTTP(S) page URLs or exact hash fragments are accepted', () => {
  assert.equal(isShareHash('#ita='), true)
  assert.equal(isShareHash('#ita=999'), true)
  assert.equal(isShareHash('#editor'), false)
  for (const s of ['', root, '#editor', '?edition=yae', 'https://example.com/#about'])
    assert.equal(decodeShareLink(s), undefined)
  const p = blank()
  for (const origin of [
    'not a URL',
    'file:///self/index.html',
    'javascript:alert(1)',
    'ftp://example.invalid/a',
    'data:text/html,abc',
  ]) {
    const r = createShareLink(p, {}, origin)
    assert.equal(r.reason, 'origin')
    assert.equal(r.hash, undefined)
  }
  assert.match(
    createShareLink(p, {}, 'http://localhost:3000/ita/')!.url!,
    /^http:\/\/localhost:3000\/ita\/#ita=/,
  )
  const r = link(p)
  for (const bad of [
    '#ita=',
    '#ita=1.',
    '#ita=2.abc',
    r.hash.slice(0, -1),
    r.hash + '.',
    r.hash + '=',
    r.hash + '?x',
    r.hash + '#cmd',
    prefix + '='.repeat(3),
    prefix + 'a'.repeat(4096),
    prefix + 'x'.repeat(80),
    'https://user:pwd@example.invalid/' + r.hash,
    root + '?open=file' + r.hash,
    'javascript:void(0)' + r.hash,
    'file:///somewhere/' + r.hash,
    'relative/' + r.hash,
  ])
    rejects(bad)
})
test('title, author, description and camera enforce explicit limits even before download', () => {
  const p = blank()
  const exact = {
    title: '图'.repeat(shareLimits.title),
    author: '車'.repeat(shareLimits.author),
    description: '心'.repeat(shareLimits.description),
  }
  assert.equal(roundTrip(p, exact).description, exact.description)
  for (const field of ['title', 'author', 'description'] as const) {
    const invalid = { [field]: exact[field] + '!' }
    assert.throws(() => createShareLink(p, invalid, page))
    assert.throws(() => createShareFile(p, invalid))
  }
  for (const s of ['\x01', '\u202e', '\u2069', '\ud834', '</script>', 'a\nb'])
    assert.throws(() => createShareLink(p, { author: s }, page))
  for (const c of [
    { zoom: 0 },
    { panX: 2.51 },
    { panY: -2.51 },
    { pitch: Math.PI },
    { angle: Infinity },
    { angle: NaN },
  ]) {
    assert.throws(() => createShareLink(p, { camera: { ...camera, ...c } }, page))
    assert.throws(() => createShareFile(p, { camera: { ...camera, ...c } }))
  }
  const edge = { ...camera, pitch: Math.PI / 2, zoom: 0.42, angle: 1e7, panX: -2.5, panY: 2.5 }
  assert.deepEqual(roundTrip(p, { camera: edge }).camera, edge)
})

test('tampering, malformed UTF-8, ambiguous encodings and compressed amplification fail closed', () => {
  const good = link(projectTemplate()).hash
  const data = Buffer.from(good.slice(prefix.length), 'base64url')
  const rawData = raw(good)
  for (const index of [0, 1, 8, data.length >> 1, data.length - 5, data.length - 1]) {
    const bad = Buffer.from(data)
    bad[index] ^= 1
    rejects(prefix + bad.toString('base64url'))
  }
  rejects(
    prefix +
      Buffer.concat([data.subarray(0, -4), Buffer.from('hidden'), data.subarray(-4)]).toString('base64url'),
  )
  rejects(encoded(Buffer.from([0x7b, 0xc3, 0x28, 0x7d])))
  rejects(encoded(Buffer.from('\ufeff' + rawData)))
  rejects(encoded(Buffer.from(rawData + ' ')))
  rejects(encoded(Buffer.from('{"c":"unknown",' + rawData.slice(1))))
  rejects(encoded(Buffer.from('{"__proto__":{"injected":true},' + rawData.slice(1))))
  rejects(encoded(Buffer.from('{"x":1e999,' + rawData.slice(1))))
  rejects(encoded(Buffer.from(JSON.stringify(Array(10).fill(Array(1300).fill(0))))))
  rejects(encoded(Buffer.from('['.repeat(18000) + '0' + ']'.repeat(18000))))
  const large = encoded(Buffer.alloc(1024 * 1024, 65))
  assert.ok(large.length < shareLimits.url)
  rejects(large)
  assert.equal(Object.hasOwn(Object.prototype, 'injected'), false)
})

test('validated camera and metadata reject forged paths, programs, hidden fields and prototype keys', () => {
  const p = blank()
  p.scene = newScene('neon')
  p.hero = 'yae'
  p.zones = [shield]
  p.focuses = [{ assetId: p.hero, x: 0.3, y: 0.6, width: 0.4 }]
  p.layers = [
    imageDecal(assetById(p.hero)!, point),
    textDecal('TEST', 'front'),
    vectorDecal('roof', { shape: 'wing' }),
  ]
  const hash = link(p, meta).hash
  const url = 'https://attacker.invalid/private'
  const bad: ((w: Record<string, any>) => void)[] = [
    (w) => (w.uploads = [{ id: 'yae', image: url }]),
    (w) => (w.cars = [{ id: 'model3', source: url }]),
    (w) => (w.worlds = [{ id: 'neon', image: url }]),
    (w) => (w.fonts = [{ name: 'x', data: url }]),
    (w) => (w.cmd = 'open'),
    (w) => (w.webmcp = { tool: 'edit' }),
    (w) => (w.action = 'save'),
    (w) => (w.share = { html: url }),
    (w) => (w.prototype = { polluted: true }),
    (w) => (w.s.constructor = { prototype: {} }),
    (w) => (w.l[0][9].toString = {}),
    (w) => (w.t = '<img src=x>'),
    (w) => (w.a = 'x\u202e'),
    (w) => (w.d = '😀'.repeat(121)),
    (w) => (w.m.angle = 2e8),
    (w) => (w.m.zoom = 11),
    (w) => (w.m.view = 'url'),
    (w) => (w.m.panX = -3),
    (w) => (w.m.url = url),
    (w) => (w.m.pitch = -0.071),
    (w) => (w.m.panY = 3),
    (w) => delete w.m.zoom,
    (w) => (w.s.scene = url),
    (w) => (w.s.setting = 'photo'),
    (w) => (w.s.weather = 'storm'),
    (w) => (w.s.roadPosition = 385),
    (w) => (w.s.lens = { aperture: 0 }),
    (w) => (w.s.grade = { temperature: 14000 }),
    (w) => (w.s.grade = { look: 'external' }),
    (w) => (w.p.base = 'url(' + url + ')'),
    (w) => (w.p.base = '#fff'),
    (w) => (w.p.metal = 1.00001),
    (w) => (w.w = { style: 'external', finish: 'chrome' }),
    (w) => (w.e = 'private-edition'),
    (w) => (w.h = 'lily'),
    (w) => (w.f[0].assetId = 'sakura'),
    (w) => (w.f[0].width = 0.001),
    (w) => w.f.push(w.f[0]),
    (w) => (w.z[0][0] = 6),
    (w) => (w.z[0][1] = 1),
    (w) => w.z[0].push('extra'),
    (w) => (w.z = Array(81).fill(w.z[0])),
    (w) => (w.l[0][0] = -1),
    (w) => (w.l[0][2] = 4.01),
    (w) => (w.l[0][4] = 3.1),
    (w) => (w.l[0][5] = 0),
    (w) => (w.l[0][5] = 1e-100),
    (w) => (w.l[0][6] = 3600.1),
    (w) => (w.l[0][7] = 0),
    (w) => (w.l[0][8] = 65536),
    (w) => (w.l[0][8] = -1),
    (w) => (w.l[0][8] = 1.1),
    (w) => (w.l[0][9].s = 'private'),
    (w) => (w.l[0][9].name = url),
    (w) => (w.l[0][9].f = { blend: 'src-over' }),
    (w) => (w.l[0][9].f = { mask: { shape: 'brush', strokes: [] }, extra: true }),
    (w) => (w.l[0][9].text = 'hidden message'),
    (w) => (w.l[1][9].fontId = 'font-' + 'a'.repeat(32)),
    (w) => (w.l[1][9].font = 'url(' + url + ')'),
    (w) => (w.l[1][9].text = 'a'.repeat(97)),
    (w) => (w.l[2][9].v.nodes = []),
    (w) => (w.l[2][9].v.stroke = 'url(' + url + ')'),
    (w) => (w.l[2][9].v = { shape: 'rect', stroke: '#ffffff', strokeWidth: 0.00001, dash: 'dots' }),
    (w) => (w.l[2][9].v = { shape: 'brush', nodes: Array(1537).fill({ x: 0, y: 0 }) }),
    (w) => (w.l[1][8] = w.l[0][8] = 32),
    (w) => (w.l = Array(97).fill(w.l[0])),
  ]
  for (const id of [
    'unknown',
    'constructor',
    'toString',
    '__proto__',
    '../../x',
    '..%2Fx',
    './art/lily.webp',
    'data:image/png;base64,AA==',
    'blob:local',
    '//example.invalid/p',
    '/car',
    'img?url',
    'hero#key',
    url,
  ]) {
    bad.push(
      (w) => (w.c = id),
      (w) => (w.s.scene = id),
      (w) => (w.l[0][1] = id),
    )
  }
  for (const mutate of bad) {
    const payload = forged(hash, mutate)
    assert.ok(payload.length < shareLimits.url, String(mutate))
    assert.throws(() => decodeShareLink(payload), /分享链接不完整/, String(mutate))
  }
})

test('invalid embedded media is rejected by the download path without becoming an active URL', () => {
  const a = picture('private')
  const p = blank()
  p.layers = [imageDecal(a, point)]
  for (const suffix of ['', 'AA', '====', '<script>', 'http://example.invalid']) {
    p.uploads = [{ ...a, image: 'data:image/png;base64,' + suffix }]
    assert.throws(() => createShareFile(p))
  }
})
test('an oversize URL is never exposed and the .ita remains complete and editable', async () => {
  const p = blank()
  const msg = (index: number) =>
    createHash('sha512')
      .update('ItaStudio' + index)
      .digest('base64url')
  p.layers = Array.from({ length: 72 }, (_, i) => textDecal(msg(i), 'left'))
  assert.ok(blocked(p, 'size').chars > shareLimits.url)
  const copy = parseProject(JSON.parse(await createShareFile(p).text()))
  assert.deepEqual(printable(copy.layers), printable(p.layers))
  p.layers = Array.from({ length: 96 }, () =>
    textDecal('雨'.repeat(96), 'left', { subtitle: '霧'.repeat(60) }),
  )
  assert.equal(blocked(p, 'size').chars, 0)
  const r = link(blank())
  const base = root + 'x'.repeat(shareLimits.url - r.chars - 1) + '/'
  const edge = createShareLink(blank(), {}, base)
  assert.equal(edge.chars, shareLimits.url)
  assert.ok(decodeShareLink(edge.url!))
  const tooLong = createShareLink(blank(), {}, base + 'x/')
  assert.equal(tooLong.reason, 'size')
  assert.equal(tooLong.url, undefined)
})
test('predictable render budgets apply to the sender and the receiver, with local fallback', async () => {
  const p = blank()
  p.layers = Array.from({ length: 96 }, () => imageDecal(heroes[0], point))
  assert.equal(roundTrip(p).project.layers.length, 96)
  p.layers.push(imageDecal(heroes[0], point))
  blocked(p, 'complexity')
  p.layers = stickers.slice(0, 25).map((a) => imageDecal(a, point))
  blocked(p, 'complexity')
  p.layers = [...heroes, ...stickers]
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .slice(0, 9)
    .map((a) => imageDecal(a, point))
  blocked(p, 'complexity')
  p.layers = [textDecal('a', 'front', { width: 0.9, ratio: 0.001 })]
  blocked(p, 'complexity')
  p.layers = [imageDecal(heroes[0], point)]
  p.zones = Array.from({ length: 81 }, (_, i) => ({ ...shield, id: 'z' + i }))
  blocked(p, 'complexity')
  p.zones = []
  p.layers = Array.from({ length: 17 }, () =>
    textDecal('a', 'front', { effects: { mask: { shape: 'ellipse' } } }),
  )
  blocked(p, 'complexity')
  p.layers = Array.from({ length: 2 }, () =>
    vectorDecal('left', { shape: 'path', nodes: Array(1025).fill({ x: 0.4, y: 0.68 }) }),
  )
  blocked(p, 'complexity')
  p.layers = [
    vectorDecal('left', {
      shape: 'path',
      stroke: '#112233',
      strokeWidth: 0.00001,
      dash: 'dashed',
      nodes: [
        { x: 0, y: 0, out: { x: 8, y: 9 } },
        { x: 0.01, y: 0, in: { x: -8, y: -8 } },
      ],
    }),
  ]
  blocked(p, 'complexity')
  assert.deepEqual(
    printable(parseProject(JSON.parse(await createShareFile(p).text())).layers),
    printable(p.layers),
  )
})
test('oversize brush projects do not traverse every point while preparing the share dialog', () => {
  const brush = vectorDecal('left', { shape: 'brush', nodes: [{ x: 0, y: 0 }] })
  const nodes = Array(1400).fill({
    get x() {
      throw Error('read a rejected point')
    },
    y: 0.5,
  })
  const p = blank()
  p.layers = Array.from({ length: 70 }, (_, i) => ({
    ...brush,
    id: 'b' + i,
    vector: { ...brush.vector!, nodes },
  }))
  blocked(p, 'complexity')
})

test('making, opening or rejecting a link never touches storage, network, the DOM, clipboard or tools', (t) => {
  const p = projectTemplate()
  let accesses = 0
  for (const key of [
    'indexedDB',
    'localStorage',
    'sessionStorage',
    'fetch',
    'navigator',
    'document',
    'Image',
    'Worker',
    'XMLHttpRequest',
    'WebSocket',
  ]) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key)
    if (prior && !prior.configurable) continue
    Object.defineProperty(globalThis, key, {
      configurable: true,
      get() {
        // Zod may read the user agent once to detect Cloudflare's runtime.
        if (key === 'navigator')
          return new Proxy(
            {},
            {
              get(_target, property) {
                if (property === 'userAgent') return 'node-test'
                accesses++
                throw Error('unexpected use of navigator.' + String(property))
              },
            },
          )
        accesses++
        throw Error('unexpected use of ' + key)
      },
    })
    t.after(() => {
      if (prior) Object.defineProperty(globalThis, key, prior)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const d = roundTrip(p, meta)
  rejects(forged(link(p).hash, (w) => (w.open = 'https://example.invalid')))
  assert.ok(createShareFile(d.project, d).size)
  assert.equal(accesses, 0)
})
