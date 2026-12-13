import assert from 'node:assert/strict'
import test from 'node:test'
import { unzipSync } from 'fflate'
import sharp from 'sharp'
import { encodeTeslaWrap, wrapArchive, wrapFilename } from '../src/engine/wrapFile'

function source(width: number, height: number, paint: (x: number, y: number) => number[]) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(paint(x, y), (y * width + x) * 4)
  const canvas = {
    width,
    height,
    getContext: () => ({ getImageData: () => ({ data }) }),
  } as unknown as HTMLCanvasElement
  return { canvas, data }
}

const randomBytes = () => {
  let state = 37
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state >>> 24
  }
}

async function decode(canvas: HTMLCanvasElement) {
  const image = await encodeTeslaWrap(canvas)
  assert.equal(image.blob.type, 'image/png')
  assert.ok(image.blob.size > 0 && image.blob.size <= 1_000_000)
  const { data, info } = await sharp(await image.blob.arrayBuffer())
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height, info.channels], [image.width, image.height, 4])
  return { ...image, data }
}

test('wrap filenames use safe ASCII and fit the USB limit including the extension', () => {
  assert.equal(wrapFilename(' Lily 03 - A_B.PNG '), 'Lily 03 - A_B.png')
  assert.equal(wrapFilename('莉莉 🎨'), 'ItaStudio.png')
  assert.equal(wrapFilename('Café Ｓ２'), 'Cafe S2.png')
  assert.notEqual(wrapFilename('NUL.png').toUpperCase(), 'NUL.PNG')
  for (const raw of [
    '',
    '../../中文\\💜.png',
    'X'.repeat(50) + '.png',
    '.png',
    '.png.png',
    'C:\\Wraps\\abc.png',
    'Test\nA!B',
  ]) {
    const name = wrapFilename(raw)
    assert.match(name, /^[A-Za-z0-9 _-]{1,26}\.png$/)
    assert.equal(wrapFilename(name), name)
  }
})

test('an accepted native PNG is reused byte for byte without a pixel readback', async () => {
  const bytes = await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#3d1295' } })
    .png()
    .toBuffer()
  const original = new Blob([new Uint8Array(bytes)], { type: 'image/png' })
  const canvas = {
    width: 1024,
    height: 1024,
    toBlob: (callback: BlobCallback) => callback(original),
  } as HTMLCanvasElement
  const result = await encodeTeslaWrap(canvas)
  assert.equal(result.blob, original)
  assert.match(result.mode, /真彩无损/)
})

test('modest size overruns preserve alpha and bound the reported loss of precision', async () => {
  const random = randomBytes()
  const { canvas, data } = source(512, 512, () => [random(), random(), random(), random()])
  const result = await decode(canvas)
  const bound = Number(result.mode.match(/色阶量化 · ±([124])\/255/)?.[1])
  assert.ok(bound, result.mode)
  let worst = 0,
    alphaError = 0
  for (let i = 0; i < data.length; i++) {
    const error = Math.abs(data[i] - result.data[i])
    if (i % 4 === 3) alphaError += error
    else worst = Math.max(worst, error)
  }
  assert.equal(alphaError, 0)
  assert.equal(worst, bound)
})

test('true-colour PNG retains transparent pixels, antialiasing and the official Cybertruck aspect ratio', async () => {
  for (const [width, height] of [
    [512, 512],
    [1024, 768],
  ]) {
    const { canvas, data } = source(width, height, (x, y) => [
      x % 256,
      y % 256,
      (x + y) % 256,
      x < 40 ? 0 : y % 256,
    ])
    const result = await decode(canvas)
    assert.match(result.mode, /无损/)
    assert.deepEqual([result.width, result.height], [width, height])
    assert.ok(result.data.equals(Buffer.from(data)))
  }
})

test('lossless indexed encoding keeps different alpha values for the same RGB', async () => {
  const random = randomBytes()
  const { canvas, data } = source(1024, 1024, () => {
    const value = random() & 63,
      colour = value >> 1
    return [(colour * 97) & 255, colour * 8, 255 - 5 * colour, value % 2 ? 176 : 255]
  })
  const result = await decode(canvas)
  assert.match(result.mode, /无损/)
  assert.ok(result.data.equals(Buffer.from(data)))
})

test('a dense wrap still fits at 1024 px and never paints into clear areas', async () => {
  const random = randomBytes()
  const { canvas, data } = source(1024, 1024, (x, y) =>
    x < 48 || y === 32 ? [0, 0, 0, 0] : [random(), random(), random(), x === 48 ? 117 : 255],
  )
  const result = await decode(canvas)
  assert.match(result.mode, /量化/)
  assert.deepEqual([result.width, result.height], [1024, 1024])
  let changedMask = 0,
    totalError = 0
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3],
      b = result.data[i + 3]
    if ((a === 0) !== (b === 0) || (a === 255) !== (b === 255)) changedMask++
    if (a) for (let k = 0; k < 3; k++) totalError += Math.abs(data[i + k] - result.data[i + k])
  }
  assert.equal(changedMask, 0)
  assert.ok(totalError / (1024 * 1024 * 3) < 19)
})

test('USB ZIP resolves case-insensitive and truncated collisions and preserves every PNG byte', async () => {
  const { canvas } = source(512, 512, (x, y) => [x % 256, y % 256, 140, 255])
  const { blob } = await encodeTeslaWrap(canvas)
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const names = [
    'Lily',
    'lily.png',
    'LILY-2.png',
    '花',
    '车',
    'a'.repeat(30),
    'a'.repeat(31),
    '../A/B',
    'CON',
    '花',
  ]
  const archive = await wrapArchive(names.map((name) => ({ name, blob })))
  assert.equal(archive.type, 'application/zip')
  const packed = unzipSync(new Uint8Array(await archive.arrayBuffer()))
  const paths = Object.keys(packed)
  assert.equal(new Set(paths.map((f) => f.toLowerCase())).size, 10)
  for (const [key, file] of Object.entries(packed)) {
    assert.match(key, /^Wraps\/[A-Za-z0-9 _-]{1,26}\.png$/)
    assert.deepEqual(file, bytes)
  }
  const bad = bytes.slice()
  bad[bad.length - 1] ^= 1
  await assert.rejects(wrapArchive([{ name: 'bad', blob: new Blob([bad]) }]), /PNG/)
  await assert.rejects(wrapArchive([{ name: 'bad', blob: new Blob([new Uint8Array(1_000_001)]) }]), /1 MB/)
  await assert.rejects(wrapArchive([]), /10/)
  await assert.rejects(wrapArchive(Array.from({ length: 11 }, () => ({ name: 'Lily', blob }))), /10/)
})

test('invalid dimensions, incomplete data and cancellation never return a partial PNG', async () => {
  for (const [width, height] of [
    [0, 0],
    [511, 511],
    [1025, 1025],
    [1024, 614],
    [900, 1024],
  ]) {
    await assert.rejects(encodeTeslaWrap({ width, height } as HTMLCanvasElement), /模板/)
  }
  const { canvas } = source(1, 1, () => [0, 0, 0, 0])
  canvas.width = canvas.height = 512
  await assert.rejects(encodeTeslaWrap(canvas), /不完整/)
  const controller = new AbortController()
  canvas.toBlob = () => {}
  const pending = encodeTeslaWrap(canvas, controller.signal)
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await assert.rejects(encodeTeslaWrap(canvas, controller.signal), { name: 'AbortError' })
})
