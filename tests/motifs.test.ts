import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import sharp from 'sharp'
import { assetById, heroes } from '../src/data/library'
import {
  extraPatterns,
  extraStickers,
  wrapPatterns,
  motifKits,
  matchMotifs,
  type MotifKit,
} from '../src/data/motifs'
import { createLayout, defaults } from '../src/studio/layout'
import type { Asset } from '../src/studio/types'

test('print stickers have local, self-contained vectors and matching transparent thumbnails', async () => {
  const seen = new Set<string>()
  for (const asset of extraStickers) {
    const svg = await readFile('public/' + asset.image, 'utf8')
    assert.match(svg, /^<svg /)
    assert.ok(!seen.has(svg), asset.id)
    seen.add(svg)
    assert.doesNotMatch(
      svg,
      /<(?:image|text|script|foreignObject)\b|\bhref="(?!#)|url\((?!#)|NaN|Infinity|undefined/,
    )
    const refs = svg.matchAll(/(?:url\(#|xlink:href="#)([\w-]+)/g)
    for (const [, id] of refs) assert.ok(svg.includes('id="' + id + '"'), asset.id + ' missing ' + id)
    const { width, height } = await sharp(Buffer.from(svg)).metadata()
    assert.equal(width, asset.width)
    assert.equal(height, asset.height)
    assert.ok(Math.max(width, height) >= 3072)
    const thumb = await sharp('public/' + asset.thumb).metadata()
    assert.equal(thumb.hasAlpha, true)
    assert.equal(Math.max(thumb.width!, thumb.height!), 384)
    assert.ok(Math.abs(thumb.width! * height - thumb.height! * width) <= Math.max(width, height), asset.id)
  }
})

function assertKit(kit: MotifKit) {
  assert.equal(kit.stickers.length, 4)
  assert.equal(new Set(kit.stickers).size, 4, kit.name)
  for (const id of kit.stickers) assert.equal(assetById(id)?.type, 'sticker', id)
  assert.ok(
    wrapPatterns.some((p) => p.id === kit.pattern),
    kit.pattern,
  )
  assert.equal(kit.palette.length, 3)
  assert.ok(kit.palette.every((color) => /^#[0-9a-f]{6}$/i.test(color)))
}

test('complete kits work across game collections without duplicate or dangling references', () => {
  const all = [...extraPatterns, ...extraStickers]
  assert.equal(new Set(all.map((a) => a.id)).size, all.length)
  assert.equal(new Set(motifKits.map((kit) => kit.id)).size, motifKits.length)
  for (const wrap of wrapPatterns) {
    assert.ok(extraPatterns.includes(wrap))
    assert.equal(wrap.width / wrap.height, 4)
    assert.ok(motifKits.some((kit) => kit.pattern === wrap.id))
  }
  for (const kit of motifKits) assertKit(kit)
  for (const hero of heroes) {
    const kit = matchMotifs(hero)
    assertKit(kit)
    if (hero.motif) assert.equal(kit.stickers[1], hero.motif, hero.name)
  }
})

test('Lily variants keep the same design language and the original layout is still available', () => {
  const lily = assetById('lily')!
  const kit = matchMotifs(lily)
  assert.equal(kit.name, '白夜花信')
  assert.equal(kit.stickers[0], 'ita-lily')
  assert.equal(kit.stickers[1], lily.motif ?? 'lily-chibi')
  for (const id of ['lily-full', 'lily-splash']) assert.equal(matchMotifs(assetById(id)!).id, kit.id)
  const classic = createLayout(lily, { ...defaults, kit: 'classic' })
  const picked = createLayout(lily, { ...defaults, kit: 'auto' })
  assert.equal(classic.find((l) => l.slot === 'background')?.assetId, 'shards')
  assert.equal(picked.find((l) => l.slot === 'background')?.assetId, kit.pattern)
  const sides = picked.filter((l) => l.slot === 'background')
  assert.equal(sides.length, 2)
  assert.notEqual(sides[0].flipX, sides[1].flipX)
})

test('independent character styling and palette-based recommendations are deterministic', () => {
  const lily = assetById('lily')!
  const snapshot = structuredClone(motifKits)
  const changed = matchMotifs({ ...lily, motif: 'ita-panda' })
  assert.equal(changed.stickers[1], 'ita-panda')
  changed.palette[0] = '#112233'
  changed.stickers[0] = 'ita-shark'
  assert.deepEqual(motifKits, snapshot)
  assert.notEqual(matchMotifs(lily).stickers[0], 'ita-shark')
  const portrait: Asset = {
    ...lily,
    game: '自定义',
    id: 'user-card',
    name: '新角色.png',
    type: 'custom',
    motif: undefined,
    colors: ['#1bad65'],
  }
  const leaves = matchMotifs(portrait)
  assert.deepEqual(leaves, matchMotifs(portrait))
  assert.notEqual(leaves.id, matchMotifs({ ...portrait, colors: ['#ca2426'] }).id)
  assertKit(leaves)
  assertKit(matchMotifs({ ...portrait, game: '__proto__', colors: undefined }))
})
