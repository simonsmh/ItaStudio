// Inspect the actual mesh under different light rigs. Every image comes from
// the current canvas after the editor has acknowledged its settled revision.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'
const { start, ready, page, call, click, design, tmp, engine, shot, log, errors, close, urls } =
  await launch({ screen: { width: 1068, height: 686 } })
const gl = engine === 'webgl'
const issues = []
page.on('console', (m) => {
  if (m.type() === 'error' || /GL_INVALID|Shader Error|X4122|INCOMPLETE/.test(m.text()))
    issues.push(m.text().slice(0, 180))
})
async function frame(name) {
  const { graphics } = await call('inspect_view')
  assert.equal(graphics.draft, false)
  const data = await page.locator('.render-canvas').evaluate((c) => c.toDataURL('image/png').split(',')[1])
  const png = Buffer.from(data, 'base64')
  writeFileSync(join(tmp, name + '.png'), png)
  const pixels = await sharp(png).resize(540).removeAlpha().raw().toBuffer()
  const mean = pixels.reduce((a, b) => a + b, 0) / pixels.length
  log(name, Math.round(mean))
  assert.ok(mean > 6 && mean < 249)
  return pixels
}
function diff(a, b) {
  return a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length
}
try {
  await start()
  await ready()
  assert.match(await page.title(), /ItaStudio/i)
  assert.equal(await page.locator('vite-error-overlay').count(), 0)
  const before = await design()
  assert.equal(before.scene.scene, 'studio')
  await call('set_camera', { view: 'free', preview: true })
  const base = await frame('neutral')
  const results = []
  for (const preset of ['pearl', 'noir', 'split']) {
    const env = await call('set_scene', { studio: { preset } })
    assert.equal(env.studio.preset, preset)
    const view = await frame(preset)
    results.push(diff(view, base))
  }
  log('Rig differences', results)
  assert.ok(results.every((v) => v > 1))
  await call('set_scene', { studio: { floor: 0, angle: 114 } })
  const custom = await frame('custom')
  assert.ok(diff(custom, base) > 1)
  await call('set_camera', { view: 'free', preview: false })
  await click('场景', page.getByRole('navigation'))
  await page.locator('.softbox-rig summary').click()
  await click('柔光', page.locator('.studio-swatches'))
  await frame('standard')
  await shot('rig-panel')
  await click('车漆', page.getByRole('navigation'))
  await click('变色龙', page.locator('.substance-swatches'))
  await frame('firsteffect')
  await shot('paint-panel')
  assert.equal((await design()).paint.paintEffect, 'chameleon')
  await call('set_camera', { view: 'free', preview: true })
  await call('set_paint', { base: '#274370', metal: 0.88, finish: 'gloss', paintEffect: 'none' })
  const standard = await frame('paint-none')
  const effects = []
  for (const paintEffect of ['metallic', 'pearl', 'chameleon', 'carbon', 'orangePeel']) {
    await call('set_paint', { paintEffect })
    const pixels = await frame('paint-' + paintEffect)
    effects.push(diff(standard, pixels))
  }
  log('Pigment differences', effects)
  assert.ok(effects.every((d) => d > 0.001))
  await call('set_paint', { paintEffect: 'metallic' })
  await call('set_camera', { view: 'left' })
  await call('set_scene', { studio: { preset: 'split' } })
  await frame('split-side')
  if (process.env.ALL_RIGS) {
    for (const preset of ['neutral', 'noir', 'pearl']) {
      await call('set_scene', { studio: { preset } })
      await frame(preset + '-side')
    }
    await call('set_camera', { view: 'free' })
    await call('set_scene', { scene: 'neon', weather: 'rain', wetness: 1 })
    await frame('wet-night')
    await call('set_scene', { scene: 'coast', weather: 'rain', wetness: 1 })
    await frame('wet-day')
  }
  assert.deepEqual((await design()).layers, before.layers)
  assert.deepEqual(errors, [])
  assert.deepEqual(issues, [])
  assert.deepEqual(urls, [])
  log('Passed all rigs and paint finishes on', gl ? 'WebGL' : 'WASM')
} catch (err) {
  await shot('materials-error').catch(() => {})
  throw err
} finally {
  await close()
}
