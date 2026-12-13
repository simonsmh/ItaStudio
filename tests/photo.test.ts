import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { Matrix4, PerspectiveCamera, Vector3, type WebGLRenderer } from 'three'
import { maxPngBand } from '../src/engine/large-png'
import { photoDimensions, photoGrid, renderPhoto } from '../src/engine/photo'
import { isMultiSample, photoCamera, photoOffsets, photoSource } from '../src/engine/photoFrame'
import type { Tile } from '../src/engine/tiles'

test('rotated sample sets preserve off-axis framing, projection inverse and the optical centre', () => {
  const full = new PerspectiveCamera(42, 16 / 9, 0.02, 200)
  full.position.set(1, 2, 5)
  full.lookAt(0, 0, 0)
  full.updateMatrixWorld()
  full.projectionMatrix.elements[8] = 0.178
  full.projectionMatrix.elements[9] = -0.083
  full.projectionMatrixInverse.copy(full.projectionMatrix).invert()
  const matrix = full.projectionMatrix.clone()
  const tile = { x: 110, y: 238, width: 1152, height: 620, fullWidth: 3840, fullHeight: 2160, bleed: 24 }
  const point = new Vector3(0.8, 0.16, 1.1)
  const original = point.clone().project(full)
  for (const count of [1, 4, 8] as const) {
    const offsets = photoOffsets(count)
    assert.equal(offsets.length, count)
    for (const axis of [0, 1]) {
      assert.equal(
        offsets.reduce((t, d) => t + d[axis], 0),
        0,
      )
      assert.equal(new Set(offsets.map((d) => d[axis])).size, count)
    }
    for (const [dx, dy] of offsets) {
      assert.ok(Math.abs(dx) < 8 && Math.abs(dy) < 8)
      const eye = photoCamera(full, tile, [dx, dy])
      assert.equal(photoSource(eye), full)
      assert.equal(isMultiSample(eye), count > 1)
      const local = point.clone().project(eye)
      const x = ((local.x + 1) * tile.width) / 2 + tile.x + dx / 16
      const y = ((1 - local.y) * tile.height) / 2 + tile.y + dy / 16
      assert.ok(Math.abs(x - ((1 + original.x) * tile.fullWidth) / 2) < 1e-8)
      assert.ok(Math.abs(y - ((1 - original.y) * tile.fullHeight) / 2) < 1e-8)
      const combined = eye.projectionMatrix.clone().multiply(eye.projectionMatrixInverse)
      const identity = new Matrix4()
      assert.ok(combined.elements.every((n, i) => Math.abs(n - identity.elements[i]) < 1e-10))
    }
  }
  assert.ok(full.projectionMatrix.equals(matrix))
  assert.equal(full.view, null)
  assert.equal(isMultiSample(full), false)
})

test('large exposures stay inside the scanline, CPU strip and device bounds', () => {
  for (const [width, height] of [
    [7680, 4320],
    [4320, 7680],
    [16384, 16384],
    [1, 8192],
  ]) {
    const cpu = photoGrid(width, height)
    assert.ok((cpu.width + 2 * cpu.bleed) * (cpu.height + 2 * cpu.bleed) <= 1152000)
    assert.ok(cpu.height <= maxPngBand(width))
    for (const cap of [512, 2048, 8192]) {
      const gpu = photoGrid(width, height, cap)
      assert.ok(gpu.height <= maxPngBand(width))
      assert.ok(Math.max(gpu.width, gpu.height) + 2 * gpu.bleed <= cap)
      assert.equal(gpu.width % 128, 0)
      assert.equal(gpu.height % 128, 0)
    }
  }
  const canvas = { clientWidth: 540, clientHeight: 960 } as HTMLCanvasElement
  assert.deepEqual(photoDimensions(canvas, 7680), { width: 4320, height: 7680 })
  assert.throws(() => photoDimensions(canvas, Infinity))
  assert.throws(() => photoGrid(1024, 996, 256))
})

function output(width: number, height: number) {
  let tile: Tile
  let red = 0
  let draws = 0
  const exposure = new Set<PerspectiveCamera>()
  const get = (x: number, y: number, w: number, h: number, flip = false) => {
    const pixels = new Uint8ClampedArray(w * h * 4)
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const n = 4 * (j * w + i)
        pixels[n] = red
        pixels[n + 1] = (tile.x + x + i) & 255
        pixels[n + 2] = (tile.y + (flip ? tile.height - y - 1 - j : y + j)) & 255
        pixels[n + 3] = 255
      }
    }
    return pixels
  }
  const canvas = {
    getContext: () => ({
      getImageData: (x: number, y: number, w: number, h: number) => ({ data: get(x, y, w, h) }),
    }),
  } as unknown as HTMLCanvasElement
  const request = {
    width,
    height,
    canvas,
    samples: 4 as const,
    format: 'image/png',
    camera: new PerspectiveCamera(45, width / height),
    async draw(eye: PerspectiveCamera, t: Tile, source: PerspectiveCamera) {
      exposure.add(source)
      assert.equal(photoSource(eye), source)
      tile = t
      red = eye.view!.offsetX < tile.x ? 0 : 255
      draws++
    },
  }
  const gl = {
    drawingBufferWidth: 0,
    drawingBufferHeight: 0,
    MAX_VIEWPORT_DIMS: 1,
    MAX_RENDERBUFFER_SIZE: 2,
    NO_ERROR: 0,
    getParameter: (key: number) => (key === 1 ? [512, 512] : 512),
    isContextLost: () => false,
    getError: () => 0,
    fenceSync: () => null,
    readPixels(
      x: number,
      y: number,
      w: number,
      h: number,
      _format: number,
      _type: number,
      out: Uint8Array,
    ) {
      out.set(get(x, y, w, h, true))
    },
  }
  const renderer = {
    getContext: () => gl,
    capabilities: { maxTextureSize: 512 },
    setSize(w: number, h: number) {
      gl.drawingBufferWidth = w
      gl.drawingBufferHeight = h
    },
    clear() {},
    setRenderTarget() {},
  } as unknown as WebGLRenderer
  return { request, renderer, gl, draws: () => draws, exposure }
}

for (const gpu of [false, true]) {
  test(
    (gpu ? 'WebGL' : 'CPU') + ' accumulates linear light and assembles all four uneven tile corners',
    async () => {
      const width = gpu ? 370 : 1301,
        height = gpu ? 283 : 777
      const mock = output(width, height)
      const samples = gpu ? 8 : 4
      const history: [number, number, boolean][] = []
      const blob = await renderPhoto({
        ...mock.request,
        samples,
        renderer: gpu ? mock.renderer : undefined,
        progress: (...values) => history.push(values),
      })
      const count = 4 * samples
      assert.equal(mock.draws(), count)
      assert.equal(mock.exposure.size, 1)
      assert.equal(mock.exposure.has(mock.request.camera), false)
      assert.deepEqual(history, [
        ...Array.from({ length: count + 1 }, (_, i) => [i, count, false]),
        [count, count, true],
      ])
      const { data, info } = await sharp(await blob.arrayBuffer())
        .raw()
        .toBuffer({ resolveWithObject: true })
      assert.deepEqual([info.width, info.height, info.channels], [width, height, 4])
      const expected = Buffer.alloc(width * height * 4)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const at = 4 * (width * y + x)
          // Half black and half white become sRGB 188, not code value 128.
          expected[at] = 188
          expected[at + 1] = x & 255
          expected[at + 2] = y & 255
          expected[at + 3] = 255
        }
      }
      assert.ok(data.equals(expected))
    },
  )
}

test('preflight, mid-sample, encoding and revision cancellation never deliver a partial still', async () => {
  for (const cancel of [0, 2, 5]) {
    const controller = new AbortController()
    const mock = output(40, 31)
    if (!cancel) controller.abort()
    await assert.rejects(
      renderPhoto({
        ...mock.request,
        signal: controller.signal,
        progress: (n, _, encoding) => {
          if ((encoding ? 5 : n) === cancel) controller.abort()
        },
      }),
      { name: 'AbortError' },
    )
    assert.equal(mock.draws(), Math.min(4, cancel))
  }
  const mock = output(17, 27)
  await assert.rejects(
    renderPhoto({
      ...mock.request,
      validate: () => {
        if (mock.draws() > 1) throw Error('工程已更改')
      },
    }),
    /工程已更改/,
  )
  assert.equal(mock.draws(), 2)
  await assert.rejects(renderPhoto({ ...mock.request, format: 'image/jpeg', width: 16384 }), /图像尺寸/)
  await assert.rejects(renderPhoto({ ...mock.request, width: 16385 }), /图像尺寸/)
})

test('an asynchronous GPU fence yields to cancellation and is released without readback', async () => {
  const mock = output(48, 64)
  const abort = new AbortController()
  let freed = false
  Object.assign(mock.gl, {
    WAIT_FAILED: 1,
    TIMEOUT_EXPIRED: 2,
    flush() {},
    fenceSync() {
      return {}
    },
    clientWaitSync() {
      setTimeout(() => abort.abort(), 0)
      return 2
    },
    deleteSync() {
      freed = true
    },
    readPixels() {
      assert.fail('readback after abort')
    },
  })
  await assert.rejects(renderPhoto({ ...mock.request, renderer: mock.renderer, signal: abort.signal }), {
    name: 'AbortError',
  })
  assert.equal(freed, true)
  assert.equal(mock.draws(), 1)
})
