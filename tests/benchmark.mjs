import { strict as assert } from 'node:assert'
import { launch } from './harness.mjs'

const { page, base, call, ready, close, shot, log, errors, urls, design } = await launch({
  engine: 'webgl',
  screen: { width: 590, height: 372 },
})
try {
  await page.goto(base + '?renderer=webgl&quality=high', { waitUntil: 'domcontentloaded' })
  await ready()
  const editor = await design()
  const read = async () => (await call('inspect_view')).graphics
  const before = await read()
  assert.equal(before.effectiveQuality, 'high')
  const run = (benchmark) => call('set_rendering', { benchmark })
  const start = await run('start')
  assert.equal(start.frame.benchmark.state, 'running')
  assert.equal((await run('stop')).frame.benchmark.state, 'stopped')
  await read()
  await page.locator('.gfx-trigger').click()
  await page.locator('.gfx-speed button').click()
  const table = page.locator('.gfx-speed details')
  await table.waitFor({ timeout: 130000 })
  await table.locator('summary').click()
  const result = await read()
  assert.equal(result.effectiveQuality, 'high')
  assert.equal(result.quality, 'high')
  assert.equal(result.benchmark.state, 'ready')
  const trial = result.benchmark.measured
  assert.ok(trial.frames >= 3 && trial.fps > 0 && trial.p95 > 0)
  assert.equal(trial.quality, 'high')
  assert.equal(result.benchmark.trials.length, 1)
  log('Measured editor frames', result.device, trial)
  const timed = await page.evaluate(() =>
    performance.getEntriesByName('itastudio-trial-high').map((e) => e.detail),
  )
  assert.deepEqual(timed, [trial])
  await shot('timing')
  const after = await design()
  assert.deepEqual(after.layers, editor.layers)
  assert.deepEqual(after.camera, editor.camera)
  assert.equal(after.canUndo, editor.canUndo)
  await page.keyboard.press('Escape')
  await run('start')
  await call('set_rendering', { quality: 'ultra' })
  const end = await read()
  assert.equal(end.quality, 'ultra')
  assert.equal(end.effectiveQuality, 'ultra')
  assert.notEqual(end.benchmark.state, 'running')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} finally {
  await close()
}
