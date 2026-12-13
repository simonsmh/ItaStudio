import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { inflateSync } from 'fflate'
import sharp from 'sharp'
import { assetById } from '../src/data/library'
import { matchMotifs, motifKits } from '../src/data/motifs'
import { atelier } from '../src/data/motifs/atelier'
import {
  atelierKits,
  atelierPanel,
  atelierPanels,
  atelierStickers,
  atelierWraps,
  numberPlate,
} from '../src/data/motifs/atelier/catalog'
import { badgeId, pageHeight, parts, seriesKeys } from '../src/data/motifs/atelier/series'
import { pattern } from '../src/engine/graphics'
import { shape } from '../src/engine/guides'
import {
  applyLayout,
  createLayout,
  defaults,
  imageDecal,
  initialPaint,
  projectTemplate,
  transfer,
} from '../src/studio/layout'
import { parseProject } from '../src/studio/files'
import { faces, printRatios } from '../src/studio/types'
import { engraving, svg } from '../tools/engraving'

const art = assetById('lily')!
const panels = [...atelierWraps, ...atelierPanels]
const stock = process.env.ITA_ATELIER_ROOT || 'public/stickers'

test('each Atelier kit has its own six-surface layout and four separately placeable stickers', () => {
  assert.equal(atelierKits.length, 8)
  assert.equal(new Set([...atelierStickers, ...panels].map((a) => a.id)).size, 72)
  for (const kit of atelierKits) {
    assert.ok(motifKits.includes(kit))
    assert.equal(atelierPanel(kit.id, 'left'), kit.pattern)
    assert.equal(atelierPanel(kit.id, 'right'), kit.pattern)
    assert.equal(new Set(kit.stickers).size, 4)
    for (const id of kit.stickers) {
      const a = assetById(id)!
      assert.equal(a.type, 'sticker')
      assert.equal(a.game, kit.name)
      assert.equal(imageDecal(a, { face: 'front', x: 0.3, y: 0.4 }).kind, 'image')
    }
    const settings = { ...defaults, kit: kit.id, kitColors: true }
    const p = applyLayout(projectTemplate(true), art, settings)
    assert.deepEqual([p.paint.primary, p.paint.accent, p.paint.line], kit.palette)
    const restored = parseProject(JSON.parse(JSON.stringify(p)))
    assert.equal(restored.settings.kit, kit.id)
    assert.deepEqual(
      restored.layers.map((l) => l.assetId),
      p.layers.map((l) => l.assetId),
    )
    for (const face of faces) {
      const id = atelierPanel(kit.id, face)!
      const a = assetById(id)!
      assert.equal(a.type, 'pattern')
      assert.equal(a.width / a.height, printRatios[face])
      assert.equal(imageDecal(a, { face, x: 0.5, y: 0.5 }).kind, 'pattern')
      const layers = p.layers.filter((l) => l.face === face && l.kind === 'pattern')
      assert.equal(layers.length, 1)
      const d = layers[0]
      assert.equal(d.assetId, id)
      assert.deepEqual(
        [d.x, d.y, d.width, d.ratio, d.flipX],
        [0.5, 0.5, 1, printRatios[face], face === 'right'],
      )
      assert.ok(d.generated && !d.locked)
      const one = createLayout(art, { ...settings, mirror: false }, [], face)
      assert.ok(one.some((layer) => layer.assetId === id && layer.face === face))
      assert.ok(!one.some((layer) => layer.face === (face === 'left' ? 'right' : 'left')))
      if (face !== 'left' && face !== 'right') assert.ok(one.every((item) => item.face === face))
    }
    assert.ok(p.layers.some((l) => kit.stickers.includes(l.assetId)))
    for (const sparse of [
      { ...settings, decoration: false },
      { ...settings, mode: 'clean' as const },
    ]) {
      assert.ok(
        !createLayout(art, sparse).some((l) => l.kind === 'pattern' || kit.stickers.includes(l.assetId)),
      )
    }
  }
})

test('race numbers stay readable, locked panels and manual layers survive a kit change', () => {
  const p = applyLayout(projectTemplate(true), art, { ...defaults, kit: 'at-vitesse' })
  const plates = p.layers.filter((d) => d.assetId === numberPlate)
  assert.equal(plates.length, 2)
  assert.ok(plates.every((d) => !d.flipX && d.rotation === 0))
  assert.equal(transfer(plates[0], 'right', true, false).flipX, true)
  assert.equal(
    transfer(
      p.layers.find((l) => l.face === 'hood')!,
      'right',
    ).flipX,
    false,
  )
  const kept = p.layers.find((l) => l.face === 'roof')!
  kept.locked = true
  const manual = imageDecal(assetById('ita-at-iris-3')!, { face: 'front', x: 0.2, y: 0.45 })
  p.layers.push(manual)
  const changed = applyLayout(p, art, { ...defaults, kit: 'at-iris', kitColors: false, recolor: false })
  assert.equal(changed.paint, p.paint)
  assert.deepEqual(
    changed.layers.filter((l) => l.face === 'roof'),
    [kept],
  )
  assert.ok(changed.layers.includes(manual))
  assert.equal(changed.layers.filter((l) => l.face === 'front' && l.kind === 'pattern').length, 1)
  assert.equal(matchMotifs(art).id, 'nocturne')
  assert.equal(atelierPanel('nocturne', 'left'), undefined)
  assert.equal(atelierPanel('__proto__', 'front'), undefined)
  assert.ok(!projectTemplate().layers.some((l) => panels.some((a) => a.id === l.assetId)))
})

test('print sticker vectors are current, cropped with bleed and legible at library scale', async () => {
  for (const key of seriesKeys) {
    for (const [i, draw] of atelier[key].badges.entries()) {
      const id = badgeId(key, i)
      const a = assetById(id)!
      const xml = await readFile(join(stock, id + '.svg'), 'utf8')
      const geometry = engraving(key, draw)
      assert.ok(xml.includes(geometry), id + ' needs a fresh export')
      assert.doesNotMatch(xml, /<(text|image|script|foreignObject)\b|\bhref=|url\((?!#)/)
      assert.equal(Math.max(a.width, a.height), 4096)
      const file = join(stock, id + '.webp')
      const { width, height, hasAlpha } = await sharp(file).metadata()
      assert.ok(hasAlpha && Math.max(width, height) === 384)
      const alpha = await sharp(file)
        .resize(48, 48, { fit: 'contain', background: 'transparent' })
        .extractChannel('alpha')
        .raw()
        .toBuffer()
      const visible = alpha.reduce((total, v) => total + Number(v >= 95), 0)
      assert.ok(visible > 140 && visible < 2200, id + ' thumbnail occupancy ' + visible)
      for (let i = 0; i < 48; i++)
        assert.ok(
          Math.max(alpha[i], alpha[2256 + i], alpha[i * 48], alpha[i * 48 + 47]) < 96,
          id + ' touches the edge',
        )
    }
  }
})

test('all forty patterns render in print space with a balanced Canvas state', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'Path2D')
  class Path {
    constructor(readonly d: string) {
      assert.doesNotMatch(d, /NaN|Infinity|undefined/)
    }
  }
  Object.defineProperty(globalThis, 'Path2D', { configurable: true, value: Path })
  try {
    for (const panel of panels) {
      let clips = 0,
        painted = 0,
        balance = 0
      const scales: number[][] = []
      const mark = () => painted++
      const c = {
        globalAlpha: 1,
        save() {
          balance++
        },
        restore() {
          assert.ok(--balance >= 0)
        },
        scale: (x: number, y: number) => scales.push([x, y]),
        clip(path: Path) {
          if (!clips++) assert.equal(path.d, 'M0 0H1000V' + panel.height + 'H0Z')
        },
        createLinearGradient: () => ({ addColorStop() {} }),
        translate() {},
        rotate() {},
        beginPath() {},
        arc() {},
        fill: mark,
        stroke: mark,
        fillRect: mark,
      }
      pattern(
        c as unknown as CanvasRenderingContext2D,
        panel.id,
        initialPaint,
        panel.width * 2,
        panel.height * 2,
      )
      assert.deepEqual(scales[0], [2, 2], panel.id)
      assert.ok(clips > 0 && painted >= 5, panel.id)
      assert.equal(balance, 0)
      assert.equal(c.globalAlpha, 1)
    }
  } finally {
    if (before) Object.defineProperty(globalThis, 'Path2D', before)
    else Reflect.deleteProperty(globalThis, 'Path2D')
  }
})

test('side art reserves the portrait on actual panels, including glass and solid-roof cars', async () => {
  const [width, height] = shape.left
  const masks = await Promise.all(
    ['model3', 'ae86'].map(async (id) =>
      inflateSync(await readFile('public/vehicles/guides/' + id + '.deflate')),
    ),
  )
  for (const key of seriesKeys) {
    for (const part of parts) {
      const render = atelier[key][part]
      const regular = engraving(key, render)
      assert.ok(regular === engraving(key, render), key + ' must not vary between print tiles')
      assert.ok(
        regular !== engraving(key, render, 'i', ['#ab4900', '#57ca92', '#450075']),
        key + ' ' + part,
      )
      if (part !== 'side' && part !== 'roof') continue
      const [w, h] = part === 'side' ? [width, height] : shape.roof
      const box = [0, 0, 1000, pageHeight[part]]
      const raw = await sharp(Buffer.from(svg(regular, box, w, h)))
        .ensureAlpha()
        .extractChannel('alpha')
        .raw()
        .toBuffer()
      for (const map of masks) {
        const mask = part === 'side' ? map.subarray(0, w * h) : map.subarray(-w * h)
        let body = 0,
          printed = 0,
          window = 0,
          covered = 0
        mask.forEach((v, i) => {
          if (!v) return
          body++
          printed += raw[i] / 255
          const x = (i % w) / w,
            y = Math.floor(i / w) / h
          if (x > 0.33 && x < 0.67 && y > 0.29 && y < 0.65) {
            window++
            covered += raw[i] / 255
          }
        })
        assert.ok(body && printed / body > 0.18, key + ' ' + part + ' lost on the car')
        if (part === 'side') assert.ok(window && covered / window < 0.19, key + ' lost the portrait window')
      }
    }
  }
})
