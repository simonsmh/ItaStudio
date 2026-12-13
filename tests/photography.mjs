import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch } from './harness.mjs'
const { start, ready, page, shot, call, click, download, log, design, urls, errors, close } = await launch({
  screen: { width: 1032, height: 710 },
})
const consoleErrors = []
page.on('console', (m) => {
  if (m.type() === 'error' || /GL_INVALID|Shader Error|X4122|INCOMPLETE/.test(m.text()))
    consoleErrors.push(m.text().slice(0, 180))
})
const canvas = page.locator('.render-canvas')
const size = () => canvas.evaluate((c) => [c.width, c.height])
try {
  await start()
  await ready()
  await call('set_scene', { studio: { preset: 'split' } })
  await call('set_paint', { paintEffect: 'pearl', finish: 'gloss' })
  await call('inspect_view')
  const original = await design(),
    previous = await size()
  const snap = async (name, samples, longSide, format = 'png', aspect = '16:9') => {
    const options = { samples, longSide, format, aspect }
    const plan = await call('export_photo', { ...options, action: 'check' })
    assert.equal(plan.downloadRequested, false)
    let result
    const file = await download(
      async () => {
        result = await call('export_photo', { ...options, action: 'download' })
      },
      name + '.' + format,
    )
    assert.equal(result.downloadRequested, true)
    const img = sharp(file, { limitInputPixels: false })
    const meta = await img.metadata()
    assert.equal(meta.width, plan.width)
    assert.equal(meta.height, plan.height)
    assert.equal(meta.format, format)
    const preview = await img.resize(672).greyscale().raw().toBuffer()
    assert.ok(new Set(preview).size > 80)
    assert.deepEqual(await size(), previous)
    assert.deepEqual((await design()).layers, original.layers)
    log(name, meta.width, meta.height, result.bytes)
    return preview
  }
  if (process.env.BIG_STILL) {
    await snap('large', Number(process.env.SAMPLES || 1), Number(process.env.BIG_STILL))
  } else {
    await call('export_photo', { action: 'check', samples: 2 }, true)
    await call('export_photo', { action: 'check', longSide: 15360, format: 'jpeg' }, true)
    const draft = await snap('quick', 1, 1024)
    const photo = await snap('fine', 4, 1024)
    const diff = photo.reduce((n, x, i) => n + Math.abs(x - draft[i]), 0) / photo.length
    log('4x vs 1x', diff)
    assert.ok(diff > 0.005 && diff < 10)
    await snap('portrait', 8, 768, 'jpeg', '4:5')
    await click('导出')
    await page.getByLabel('渲染尺寸').selectOption('15360')
    await click('精修 · 8×')
    assert.equal(await page.getByRole('button', { name: 'JPEG' }).count(), 0)
    await shot('export')
    await click('导出PNG')
    await click('取消导出')
    await page.getByText('已取消导出', { exact: true }).waitFor({ timeout: 120000 })
    await click('关闭对话框')
    await call('inspect_view')
    assert.deepEqual(await size(), previous)
    assert.deepEqual((await design()).paint, original.paint)
    await shot('restored')
  }
  assert.deepEqual(consoleErrors, [])
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('photo-error').catch(() => {})
  throw e
} finally {
  await close()
}
