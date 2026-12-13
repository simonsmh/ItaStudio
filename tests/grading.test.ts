import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { photoOffsets } from '../src/engine/photoFrame'
import { Arena, type RasterApi } from '../src/engine/roads/cpu/mesh'
import { frameFloats, gradeOffset } from '../src/engine/roads/cpu/quality'
import {
  defaultGrade,
  filmLooks,
  gradeFloats,
  resolveGrade,
  writeGrade,
  type Grade,
} from '../src/engine/roads/grading'

const block = (grade: Partial<Grade>) => {
  const out = new Float32Array(gradeFloats)
  writeGrade(out, grade)
  return out
}

test('Grade defaults and a zero stock weight disable the transform and reset every reused slot', () => {
  assert.deepEqual(resolveGrade(), defaultGrade)
  assert.deepEqual(resolveGrade({ look: 'old' as Grade['look'], grain: NaN, tint: Infinity }), defaultGrade)
  assert.deepEqual(
    resolveGrade({ temperature: 1, tint: 3, strength: -1, shoulder: 1.1, grain: -0.2, vignette: -0.3 }),
    { ...defaultGrade, temperature: 2500, tint: 1, strength: 0, shoulder: 1 },
  )
  assert.equal(resolveGrade({ temperature: 40000, tint: -3 }).temperature, 10000)
  assert.equal(resolveGrade({ tint: -3 }).tint, -1)
  const f = new Float32Array(frameFloats + 1).fill(7)
  writeGrade(f, { look: 'chrome', tint: 0.2 }, gradeOffset)
  assert.equal(f[gradeOffset + 19], 1)
  for (const grade of [undefined, defaultGrade, { look: 'chrome', strength: 0 } as const]) {
    writeGrade(f, grade, gradeOffset)
    assert.equal(f[gradeOffset - 1], 7)
    assert.equal(f[gradeOffset + gradeFloats], 7)
    assert.ok(f.subarray(gradeOffset, gradeOffset + gradeFloats).every((v) => v === 0))
  }
  assert.throws(() => writeGrade(new Float32Array(19)), RangeError)
})

test('White balance is positive and luminance normalized over the entire control range', () => {
  for (const tint of [-1, -0.25, 0, 0.25, 1]) {
    let prior = 0
    for (let temperature = 2500; temperature <= 10000; temperature += 25) {
      const [r, g, b] = block({ temperature, tint, shoulder: 1 })
      assert.ok(r > 0 && g > 0 && b > 0 && r / b > prior)
      assert.ok(Math.abs(0.2126 * r + 0.7152 * g + 0.0722 * b - 1) < 1e-6)
      prior = r / b
    }
  }
  const cool = block({ temperature: 2500 }),
    warm = block({ temperature: 10000 })
  assert.ok(cool[0] < cool[1] && cool[1] < cool[2])
  assert.ok(warm[0] > warm[1] && warm[1] > warm[2])
  assert.ok(block({ tint: -1 })[1] > 1 && block({ tint: 1 })[1] < 1)
  assert.deepEqual([...block({ shoulder: 0.7 }).slice(0, 3)], [1, 1, 1])
})

const binary = new WebAssembly.Module(
  readFileSync(new URL('../public/roads/cpu/v2/drive.wasm', import.meta.url)),
)
function fixture(width: number, height: number) {
  const api = new WebAssembly.Instance(binary).exports as unknown as RasterApi
  const arena = new Arena(api)
  const params = arena.allocate(frameFloats * 4)
  const depth = arena.allocate(width * height * 40)
  const pixels = arena.allocate(width * height * 4)
  const motion = arena.allocate(width * height * 4)
  const mask = arena.allocate(width * height * 2)
  const data = new Uint32Array(arena.buffer, pixels, width * height)
  const f = new Float32Array(arena.buffer, params, frameFloats)
  f.set([0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1, 1, 1, 1])
  f[26] = 4
  const begin = (grade: Partial<Grade>, first = 0, rows = height) => {
    writeGrade(f, grade, gradeOffset)
    api.state(params, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0)
    api.camera(width, height, first, rows, depth, 0)
  }
  const print = (grade: Partial<Grade>, input: Uint32Array, first = 0, rows = height) => {
    begin(grade, first, rows)
    data.set(input)
    api.film(pixels, 0)
    return data.slice(0, width * rows)
  }
  return { begin, api, pixels, data, f, print, motion, mask }
}

const rgb = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255]
const gray = (v: number) => 0xff000000 + v * 0x010101
const luma = (v: number) => {
  const [r, g, b] = rgb(v)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('WASM white balance and highlight knee affect linear radiance before the neutral tone mapper', () => {
  // A one-pixel level camera sees only the horizon. No texture, artwork or light is loaded.
  const { begin, api, data, f, pixels } = fixture(1, 1)
  const expose = (light: number, grade: Partial<Grade> = {}) => {
    f.fill(light, 45, 51)
    begin(grade)
    api.resolve(pixels)
    return rgb(data[0])
  }
  const cold = expose(0.2, { temperature: 2500 }),
    warm = expose(0.2, { temperature: 10000 })
  assert.ok(cold[0] < cold[1] && cold[1] < cold[2])
  assert.ok(warm[0] > warm[1] && warm[1] > warm[2])
  const soft = { shoulder: 1 }
  assert.deepEqual(expose(0.3, soft), expose(0.3))
  assert.ok(expose(1.1, soft)[0] < expose(1.1)[0] - 10)
  let prior = 0
  for (const energy of [0, 0.01, 0.04, 0.1, 0.24, 0.42, 0.9, 1, 2, 4, 12, 100, 65504]) {
    const [v, g, b] = expose(energy, soft)
    assert.ok(v >= prior && v === g && g === b)
    prior = v
  }
  assert.ok(prior > 230 && prior < 255)
})

test('Every print has a distinct monotone ramp, natural whites and a continuous stock blend', () => {
  const { print } = fixture(256, 1)
  const ramp = Uint32Array.from({ length: 256 }, (_, i) => gray(i))
  const renders = new Map(filmLooks.map((look) => [look, print({ look }, ramp)]))
  assert.deepEqual(renders.get('neutral'), ramp)
  for (const [look, result] of renders) {
    if (look === 'neutral') continue
    assert.ok(luma(result[0]) < 18 && luma(result[255]) > 254)
    for (let i = 0; i < 252; i++) assert.ok(luma(result[i]) <= luma(result[i + 4]))
    const half = print({ look, strength: 0.5 }, ramp)
    for (let i = 0; i < 256; i++) {
      const target = rgb(result[i])
      rgb(half[i]).forEach((v, k) => assert.ok(Math.abs(v - (target[k] + i) / 2) <= 1))
    }
  }
  assert.equal(new Set([...renders.values()].map((row) => row[70])).size, filmLooks.length)
  const [rs, , bs] = rgb(renders.get('tungsten')![70])
  const [rh, , bh] = rgb(renders.get('tungsten')![184])
  assert.ok(rs < bs && rh > bh)
  const colors = Uint32Array.from({ length: 256 }, (_, i) => 0xff000000 | ((i * 1651887) & 0xffffff))
  const mono = print({ look: 'noir', grain: 1 }, colors)
  for (const v of mono) assert.equal(gray(v & 255), v)
})

test('Odd-width stripes, tile bleed and every subpixel offset share the same grain and falloff', () => {
  const w = 137,
    h = 91
  const grade = { look: 'tungsten', strength: 0.73, vignette: 1, grain: 0.9 } as const
  const flat = new Uint32Array(w * h).fill(gray(135))
  const whole = fixture(w, h)
  const original = whole.print(grade, flat)
  const vignette = whole.print({ vignette: 1 }, flat)
  assert.equal(vignette[(h * w - 1) / 2], gray(135))
  assert.ok(luma(vignette[0]) < 90)
  assert.equal(vignette[0], vignette[w * h - 1])
  const stripe = whole.print(grade, flat, 17, 51)
  assert.deepEqual(stripe, original.slice(w * 17, w * 68))
  const width = 67,
    height = 49
  const tile = fixture(width, height)
  for (const [dx, dy] of photoOffsets(8)) {
    for (const [x, y] of [
      [-8, -6],
      [73, 45],
    ]) {
      tile.f.set([w, h, x + dx / 16, y + dy / 16, 1, 1, 0, 0], 1038)
      const part = tile.print(grade, flat.subarray(0, width * height))
      for (let j = Math.max(0, -y); j < Math.min(height, h - y); j++) {
        const left = Math.max(0, -x),
          right = Math.min(width, w - x)
        assert.deepEqual(
          part.subarray(j * width + left, j * width + right),
          original.subarray((y + j) * w + x + left, (y + j) * w + x + right),
        )
      }
    }
  }
})

test('Noir parked rain remains monochrome and never redevelops the clean plate', () => {
  const w = 115,
    h = 97
  const { begin, f, api, pixels, data, motion, mask } = fixture(w, h)
  f[16] = 1
  begin({ look: 'noir', grain: 0.61 })
  api.capture(0, 0, mask, 0, h)
  data.fill(0xff0059de)
  api.film(pixels, 0)
  const original = data.slice()
  const sample = (time: number) => {
    api.animateRain(pixels, motion, mask, time)
    return new Uint32Array(api.memory.buffer, motion, w * h).slice()
  }
  const a = sample(0.5)
  assert.notDeepEqual(a, original)
  assert.notDeepEqual(a, sample(0.9))
  assert.deepEqual(a, sample(0.5))
  assert.deepEqual(original, data)
  assert.ok(a.every((v) => v === gray(v & 255)))
})

test('Fine grain changes midtones without a colour cast or a lift in black and white', () => {
  const w = 257,
    h = 57
  const { print } = fixture(w, h)
  const base = new Uint32Array(w * h).fill(gray(128))
  const frame = print({ grain: 1 }, base)
  assert.deepEqual(frame, print({ grain: 1 }, base))
  let sum = 0,
    energy = 0
  for (const pixel of frame) {
    const value = pixel & 255
    assert.equal(gray(value), pixel)
    sum += value - 128
    energy += (value - 128) ** 2
  }
  assert.ok(Math.abs(sum / frame.length) < 0.2)
  const rms = Math.sqrt(energy / frame.length)
  assert.ok(rms > 5 && rms < 7)
  for (const level of [0, 255]) {
    const flat = base.fill(gray(level))
    assert.deepEqual(print({ grain: 1 }, flat), flat)
  }
})
