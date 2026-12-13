import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
const { page, ready, base, close, shot, log, errors, call } = await launch({
  locale: 'en-US',
  engine: 'webgl',
  screen: { width: 420, height: 330 },
})
// Exercise Chromium's privacy path (renderer identification unavailable).
// Draw and measure real frames, including the software GL backend's real latency.
await page.addInitScript(() => {
  const api = WebGL2RenderingContext.prototype,
    ext = api.getExtension
  api.getExtension = function (key) {
    if (key.toLowerCase() === 'webgl_debug_renderer_info') return null
    return ext.call(this, key)
  }
})
try {
  await page.goto(base + '?renderer=webgl&quality=adaptive', { waitUntil: 'domcontentloaded' })
  await ready()
  const read = async () => (await call('inspect_view')).graphics
  const pre = await read()
  log('Real SwiftShader frames without the renderer ID', pre.device, pre.quality, pre.benchmark.state)
  const cachedKey = 'itastudio:scene-timing:v1'
  await page.waitForFunction((k) => localStorage.getItem(k), cachedKey, { timeout: 170000 })
  const measured = await read()
  log('status', measured.benchmark)
  assert.equal(measured.benchmark.state, 'ready')
  assert.equal(measured.quality, 'adaptive')
  assert.ok(measured.benchmark.trials.every((t) => t.frames >= 3))
  assert.ok(measured.benchmark.trials.every((t) => t.p95 > 0 && t.fps > 0))
  assert.equal(measured.effectiveQuality, measured.benchmark.selected)
  const local = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), cachedKey)
  assert.equal(local.length, 1)
  assert.equal(local[0].selected, measured.benchmark.selected)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  const after = await read()
  assert.equal(after.benchmark.cached, true)
  assert.deepEqual(after.benchmark.trials, local[0].trials)
  assert.equal(after.effectiveQuality, local[0].selected)
  log('Auto mode restored in WebGL', after.effectiveQuality)
  await page.locator('.gfx-trigger').click()
  await page.locator('.gfx-speed details summary').click()
  await shot('auto')
  await page.keyboard.press('Escape')
  await call('set_rendering', { benchmark: 'start' })
  await call('set_camera', { view: 'left' })
  const last = await read()
  assert.equal(last.benchmark.at, after.benchmark.at)
  assert.equal(last.effectiveQuality, after.effectiveQuality)
  assert.deepEqual(errors, [])
  log('Measurement interrupted on movement, previous active tier retained.')
} finally {
  await close()
}
