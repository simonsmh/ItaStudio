import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  graphemes,
  layoutLetters,
  letteringFont,
  letteringRatio,
  drawLettering,
} from '../src/engine/lettering'
import { inspectFont, maxSfntBytes } from '../src/studio/fontData'
import {
  loadProjectFonts,
  projectFontFamily,
  projectFontsSchema,
  readProjectFont,
  validateProjectFonts,
} from '../src/studio/fonts'
import type { Decal } from '../src/studio/types'

const id = 'font-' + '0123456789abcdef'.repeat(2)
const label = (text: string, curve = 0) =>
  ({ text, kind: 'text', visible: true, curve, font: 'race', spacing: 2, outline: 6 }) as Decal

test('Grapheme clusters and regional fallbacks keep CJK marks and emoji together', () => {
  const parts = ['A\u0301', '한', 'か\u3099', '中', '👩🏽‍🎨', '🇨🇳']
  assert.deepEqual(graphemes(parts.join('')), parts)
  assert.deepEqual(
    layoutLetters(label(parts.join(''), 75)).lines[0].letters.map((g) => g.text),
    parts,
  )
  assert.match(letteringFont({ text: 'あ月' }), /Noto Sans CJK JP/)
  assert.match(letteringFont({ text: '한글' }), /Noto Sans CJK KR/)
  assert.match(letteringFont({ text: '祀', font: 'serif' }), /Ita Brush/)
  assert.match(letteringFont({ text: '八重神子', font: 'serif' }), /Ita Mincho/)
  assert.match(letteringFont({ text: '夜', fontId: id }), /Ita_font-.*Noto Sans CJK SC/)
  assert.equal(projectFontFamily('x";src:url(https://example.invalid)'), '')
})

test('Signed circular labels use opposing tangents, a concentric subtitle and the original straight ratio', () => {
  const base = { ...label('ABCDE'), subtitle: '06' }
  const up = layoutLetters({ ...base, curve: 120 }),
    down = layoutLetters({ ...base, curve: -120 })
  assert.ok(up.lines[0].letters[0].y > up.lines[0].letters[2].y)
  assert.ok(down.lines[0].letters[0].y < down.lines[0].letters[2].y)
  assert.equal(up.lines[0].letters[2].b, 0)
  assert.ok(up.lines[0].letters[0].b < 0 && up.lines[0].letters[4].b > 0)
  assert.ok(up.lines[1].letters[0].y > up.lines[0].letters[2].y)
  assert.equal(letteringRatio(base), 3.2)
  assert.equal(letteringRatio({ ...base, curve: 0 }), letteringRatio(base))
  assert.equal(layoutLetters({ ...base, fontId: id }).lines[0].letters[0].text, 'ABCDE')
  for (const text of ['', '一', 'i', 'Ã🙂', '가'.repeat(96)])
    for (const curve of [-180, -1, 0, 1, 180]) {
      const layout = layoutLetters({ ...base, text, curve })
      assert.ok(layout.width > 0 && layout.height > 0 && Number.isFinite(layout.width + layout.height))
    }
})

// Deliberately asymmetric italic overhangs, a negative AV kerning pair
// and a stroke wider than the shortest glyph's side bearing.
function mockCanvas() {
  let transform = [1, 0, 0, 1, 0, 0]
  const saved: number[][] = []
  const marks: { op: string; text: string; top: number; bottom: number; left: number; right: number }[] = []
  const metrics = (s: string) => {
    const width =
      graphemes(s).reduce((sum, c) => sum + (c === 'i' ? 18 : c === ' ' ? 32 : 78), 0) -
      (s === 'AV' ? 14 : 0)
    return {
      width,
      actualBoundingBoxLeft: 5,
      actualBoundingBoxRight: width + 13,
      actualBoundingBoxAscent: 99,
      actualBoundingBoxDescent: 19,
    }
  }
  function multiply(a: number, b: number, c: number, d: number, e: number, f: number) {
    const [i, j, k, l, m, n] = transform
    transform = [
      i * a + k * b,
      j * a + l * b,
      i * c + k * d,
      j * c + l * d,
      i * e + k * f + m,
      j * e + l * f + n,
    ]
  }
  function record(op: string, text: string, x: number, y: number, padding = 0) {
    const [a, b, c, d, e, f] = transform
    const m = metrics(text),
      xs: number[] = [],
      ys: number[] = []
    for (const u of [x - m.actualBoundingBoxLeft - padding, x + m.actualBoundingBoxRight + padding]) {
      for (const v of [y - m.actualBoundingBoxAscent - padding, y + m.actualBoundingBoxDescent + padding]) {
        xs.push(a * u + c * v + e)
        ys.push(b * u + d * v + f)
      }
    }
    marks.push({
      op,
      text,
      top: Math.min(...ys),
      bottom: Math.max(...ys),
      left: Math.min(...xs),
      right: Math.max(...xs),
    })
  }
  const ctx = {
    letterSpacing: '0px',
    lineWidth: 1,
    measureText: metrics,
    save: () => saved.push(transform),
    restore: () => {
      transform = saved.pop()!
    },
    translate: (x: number, y: number) => multiply(1, 0, 0, 1, x, y),
    scale: (x: number, y: number) => multiply(x, 0, 0, y, 0, 0),
    transform: multiply,
    strokeText(text: string, x: number, y: number) {
      record('stroke', text, x, y, this.lineWidth / 2)
    },
    fillText(text: string, x: number, y: number) {
      record('fill', text, x, y)
    },
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, marks, saved }
}

test('Every transformed corner stays inside the layer at print and thumbnail sizes', () => {
  for (const curve of [-180, -95, -1, 1, 85, 180])
    for (const w of [84, 8192]) {
      const { ctx, marks, saved } = mockCanvas()
      const l = { ...label('AViき뺨', curve), outline: 18, subtitle: 'GTR' }
      const h = w / 4.3
      drawLettering(ctx, l, w, h)
      assert.equal(marks.length, 16)
      assert.deepEqual(
        marks.slice(0, 5).map((m) => m.op),
        Array(5).fill('stroke'),
      )
      assert.equal(saved.length, 0)
      for (const m of marks) assert.ok(m.left >= 0 && m.top >= 0 && m.right <= w && m.bottom <= h)
    }
})

const ttf = 'public/ui/type/noto-serif-sc-yae.ttf'
const barlow = 'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic'
const bytes = (path: string) => Uint8Array.from(readFileSync(path)).buffer

test('Check vector font containers, table bounds, decoded limits and unsupported payloads before installation', () => {
  assert.equal(inspectFont(bytes(ttf)).format, 'ttf')
  assert.equal(inspectFont(bytes(barlow + '.woff')).format, 'woff')
  assert.equal(inspectFont(bytes(barlow + '.woff2')).format, 'woff2')
  assert.throws(() => inspectFont(new ArrayBuffer(17)))
  assert.throws(() => inspectFont(new ArrayBuffer(1000)))
  assert.throws(() => inspectFont(bytes(ttf).slice(0, 120)))
  const bomb = bytes(barlow + '.woff2')
  new DataView(bomb).setUint32(16, maxSfntBytes + 1)
  assert.throws(() => inspectFont(bomb), /48 MB/)
  const disguised = bytes(ttf)
  new Uint8Array(disguised).set([83, 86, 71, 32], 12)
  assert.throws(() => inspectFont(disguised), /SVG/)
  const overlap = bytes(ttf)
  new DataView(overlap).setUint32(20, 12)
  assert.throws(() => inspectFont(overlap))
})

test('Projects require unique embedded font data and resolvable text-only references', () => {
  const font = { id, name: 'Sample', data: 'data:font/ttf;base64,' + readFileSync(ttf, 'base64') }
  const text = { ...label('A'), fontId: id }
  assert.doesNotThrow(() => validateProjectFonts({ fonts: [font], layers: [text] }))
  assert.throws(() => validateProjectFonts({ fonts: [font, font], layers: [text] }))
  assert.throws(() => validateProjectFonts({ layers: [text] }))
  assert.throws(() => validateProjectFonts({ fonts: [font], layers: [{ ...text, kind: 'image' }] }))
  assert.throws(() => validateProjectFonts({ layers: [label('A', 181)] }))
  assert.throws(() =>
    validateProjectFonts({ fonts: [{ ...font, data: font.data.replace('ttf', 'woff') }], layers: [] }),
  )
  assert.throws(() =>
    validateProjectFonts({
      fonts: [{ ...font, data: 'data:font/ttf;base64,' + '!'.repeat(128) }],
      layers: [],
    }),
  )
  assert.equal(
    projectFontsSchema.safeParse([{ ...font, data: 'https://example.invalid/font.ttf' }]).success,
    false,
  )
  assert.equal(projectFontsSchema.safeParse(Array(9).fill(font)).success, false)
})

test('FontFace receives only validated bytes, repeated imports share a face and forged IDs fail on reload', async () => {
  const added: string[] = []
  class Face {
    constructor(
      public family: string,
      public bytes: ArrayBuffer,
    ) {
      assert.ok(bytes instanceof ArrayBuffer)
      assert.deepEqual(bytes, new Uint8Array(readFileSync(ttf)).buffer)
    }
    async load() {
      return this
    }
  }
  const oldFace = Object.getOwnPropertyDescriptor(globalThis, 'FontFace')
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  try {
    Object.defineProperty(globalThis, 'FontFace', { value: Face, configurable: true })
    Object.defineProperty(globalThis, 'document', {
      value: { fonts: { add: (face: Face) => added.push(face.family) } },
      configurable: true,
    })
    const raw = bytes(ttf)
    const font = await readProjectFont(new File([raw], 'LILY\u202E.ttf'))
    const duplicate = await readProjectFont(new File([raw], 'Other.ttf'))
    assert.equal(font.id, duplicate.id)
    assert.equal(font.name, 'LILY')
    assert.deepEqual(added, [projectFontFamily(font.id)])
    await loadProjectFonts({ fonts: [JSON.parse(JSON.stringify(font))], layers: [] }, true)
    assert.equal(added.length, 1)
    await assert.rejects(loadProjectFonts({ fonts: [{ ...font, id }], layers: [] }, true))
    await assert.rejects(readProjectFont(new File(['oops'], 'Fake.ttf')))
  } finally {
    if (oldFace) Object.defineProperty(globalThis, 'FontFace', oldFace)
    else Reflect.deleteProperty(globalThis, 'FontFace')
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument)
    else Reflect.deleteProperty(globalThis, 'document')
  }
})
