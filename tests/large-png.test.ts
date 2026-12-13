import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { streamPng } from '../src/engine/large-png'

test('large RGBA PNG survives uneven tiles, column seams, row seams and unpremultiplied alpha', async () => {
  const width = 8453,
    height = 527,
    stride = width * 4
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * stride + x * 4
      raw[at] = x * 3 + y
      raw[at + 1] = y * 7 + x
      raw[at + 2] = (x ^ y) >>> 1
      raw[at + 3] = y % 3 === 0 ? 0 : x + y
    }
  }
  const tiles: number[][] = []
  const blob = await streamPng(
    width,
    height,
    (x, y, w, h) => {
      tiles.push([x, y, w, h])
      const out = new Uint8ClampedArray(w * h * 4)
      for (let j = 0; j < h; j++) {
        const at = (y + j) * stride + 4 * x
        out.set(raw.subarray(at, at + w * 4), j * w * 4)
      }
      return out
    },
    () => {},
  )
  assert.equal(blob.type, 'image/png')
  assert.equal(tiles.length, 6)
  assert.deepEqual(tiles.at(-1), [8192, 512, 261, 15])
  const { data, info } = await sharp(await blob.arrayBuffer())
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 4])
  assert.ok(data.equals(raw))
})
test('oversize surfaces, truncated bands and canceled PNG streams never return a partial file', async () => {
  const read = () => new Uint8ClampedArray()
  const report = () => {}
  await assert.rejects(streamPng(32768, 32768, read, report), /图像尺寸/)
  await assert.rejects(streamPng(7, 7, read, report), /读取分块/)
  const stop = new AbortController()
  stop.abort()
  await assert.rejects(streamPng(7, 7, read, report, stop.signal), { name: 'AbortError' })
})
