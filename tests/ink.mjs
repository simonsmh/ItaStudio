// Read back both the edited canvas and the GPU texture. Exercise fractional
// bounds, alpha, a protected zone, overlapping layers, rotation and edge clips.
import assert from 'node:assert/strict'
import { build } from 'vite'
import { launch } from './harness.mjs'
const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    rollupOptions: { input: 'ink-test', output: { format: 'iife', inlineDynamicImports: true } },
  },
  plugins: [
    {
      name: 'ink-test',
      resolveId: (id) => (id === 'ink-test' ? id : undefined),
      load: (id) =>
        id === 'ink-test'
          ? "import * as T from 'three'; import {Prints,loadImage} from './src/engine/print'; globalThis.fixture={T,Prints,loadImage}"
          : undefined,
    },
  ],
})
const { page, errors, close, log } = await launch({ engine: 'webgl' })
const failed = []
page.on('console', (m) => {
  if (m.type() === 'error' || /INVALID_|INCOMPLETE/.test(m.text())) failed.push(m.text().slice(0, 100))
})
try {
  await page.addScriptTag({ content: bundle.output.find((f) => f.type === 'chunk').code })
  const stats = await page.evaluate(async () => {
    const { T, Prints, loadImage } = globalThis.fixture
    const source = document.createElement('canvas')
    source.width = 400
    source.height = 300
    const ctx = source.getContext('2d')
    ctx.fillStyle = '#237dff'
    ctx.fillRect(20, 15, 380, 252)
    ctx.fillStyle = '#fc6018a1'
    ctx.fillRect(0, 170, 170, 130)
    ctx.clearRect(43, 43, 56, 109)
    const image = source.toDataURL()
    await loadImage(image)
    const l = {
      face: 'left',
      kind: 'image',
      assetId: 'test-pixel',
      x: 0.53,
      y: 0.45,
      width: 0.09,
      ratio: 4 / 3,
      rotation: -11,
      opacity: 0.87,
      visible: true,
      id: 'drag',
    }
    const p = {
      carId: 'test',
      paint: {},
      uploads: [{ id: l.assetId, image }],
      layers: [
        { ...l, width: 0.8, id: 'below', x: 0.5, rotation: 1 },
        l,
        { ...l, opacity: 0.54, x: 0.39, id: 'above', width: 0.25, rotation: 32 },
      ],
      zones: [
        { carId: 'test', face: 'left', shape: 'ellipse', x: 0.45, y: 0.57, width: 0.031, height: 0.074 },
      ],
    }
    const r = new T.WebGLRenderer({ antialias: false })
    const gl = r.getContext(),
      w = 1536,
      h = 384
    r.setSize(w, h)
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
    camera.position.z = 1
    const scene = new T.Scene()
    const active = new Prints(w, 1, true)
    const map = active.textures.left
    const plane = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map, transparent: true }))
    scene.add(plane)
    let partial = 0,
      full = 0
    const upload = r.copyTextureToTexture.bind(r)
    r.copyTextureToTexture = (...a) => {
      partial++
      return upload(...a)
    }
    function sample() {
      r.render(scene, camera)
      const bytes = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      return bytes
    }
    const rgba = (canvas) => canvas.getContext('2d').getImageData(0, 0, w, h).data
    const delta = (a, b) => {
      let d = 0,
        max = 0,
        n = 0
      for (let i = 0; i < a.length; i++) {
        const v = Math.abs(a[i] - b[i])
        if (v > 0) {
          d += v
          n++
          max = Math.max(v, max)
        }
      }
      return { n, max, mean: d / a.length }
    }
    const samples = []
    for (const [x, y, rotation] of [
      [0.51, 0.45, 1],
      [0.452, 0.53, -16],
      [0.384, 0.53, 26],
      [0.041, 0.71, 77],
      [-0.03, 0.8, 145],
      [0.1, 0.04, 81],
      [0.87, 0.92, 90],
      [0.93, 0.44, -125],
      [1.02, 0.35, 4],
    ]) {
      const current = { ...l, x, y, rotation }
      const ref = new Prints(w, 1, true)
      ref.preview(p, current)
      const before = map.version
      active.preview(p, current, r)
      const native = sample()
      if (map.version !== before) full++
      const cpu = delta(rgba(map.image), rgba(ref.textures.left.image))
      map.needsUpdate = true
      const gpu = delta(native, sample())
      samples.push({ x, cpu, gpu })
      ref.dispose()
    }
    const error = gl.getError()
    active.dispose()
    r.dispose()
    return { partial, full, samples, error }
  })
  log('Patch uploads', stats.partial, 'full uploads', stats.full, stats.samples)
  assert.equal(stats.error, 0)
  assert.ok(stats.partial >= 5)
  for (const { gpu, cpu } of stats.samples) {
    assert.ok(cpu.mean < 0.001, JSON.stringify(cpu))
    assert.ok(gpu.mean < 0.001, JSON.stringify(gpu))
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(failed, [])
} finally {
  await close()
}
