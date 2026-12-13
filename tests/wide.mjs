import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
import sharp from 'sharp'

const { page, start, ready, call, download, close, shot, click, design, log, errors, urls } = await launch()
const flat = async () => {
  await click('导出')
  await click('分面图')
}
const side = page.getByLabel('要导出的区域')
const size = page.getByLabel('分面尺寸')
const sw = (label) => page.getByRole('switch', { name: label }).click()
const check = async (path, width, height) => {
  const image = sharp(path, { limitInputPixels: false, failOn: 'error' })
  const meta = await image.metadata()
  assert.equal(meta.format, 'png')
  assert.equal(meta.width, width)
  assert.equal(meta.height, height)
  assert.ok(meta.hasAlpha)
  log('verified PNG', width, height)
  // Force a full decode and check representative protected and painted pixels.
  const { data, info } = await image.resize(1024).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const alpha = (x, y) =>
    data[(Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) * 4 + 3]
  assert.ok(alpha(0.58, 0.46) > 235)
  return alpha
}
try {
  await start()
  await ready()
  const before = await design()
  await flat()
  await size.selectOption('32768')
  await side.selectOption('hood')
  assert.equal(await size.inputValue(), '16384')
  await side.selectOption('all')
  assert.equal(await size.inputValue(), '8192')
  await side.selectOption('left')
  await size.selectOption('32768')
  await shot('wide')
  const de = []
  page.on('download', (d) => de.push(d.suggestedFilename()))
  await click('导出 PNG')
  await click('取消导出')
  await page.getByRole('button', { name: '导出 PNG' }).waitFor()
  assert.equal(de.length, 0)
  log('export canceled')
  if (process.env.UHD) {
    const path = await download(() => click('导出 PNG'), 'left-32768.png')
    await check(path, 32768, 8192)
    assert.deepEqual((await design()).layers, before.layers)
  } else await click('关闭对话框')
  await call('protect_area', { face: 'left', x: 0.5, y: 0.5, width: 0.06, height: 0.16, shape: 'ellipse' })
  await flat()
  await side.selectOption('left')
  await size.selectOption('16384')
  await sw('包含底漆')
  await sw('按可贴区域裁切')
  const path = await download(() => click('导出 PNG'), 'clipped-16384.png')
  const alpha = await check(path, 16384, 4096)
  assert.ok(alpha(0.17, 0.67) < 5, 'wheel mask')
  assert.ok(alpha(0.5, 0.5) < 5, 'user mask across both tile boundaries')
  assert.ok(alpha(0.0001, 0.001) < 5, 'upper corner')
  assert.ok(alpha(0.42, 0.58) > 240, 'paintable panel')
  assert.equal(de.length, process.env.UHD ? 2 : 1)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('wide-format PNG, projection crop and user mask verified')
} catch (e) {
  await shot('wide-error').catch(() => {})
  throw e
} finally {
  await close()
}
