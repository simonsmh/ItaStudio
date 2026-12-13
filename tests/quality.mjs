import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
import sharp from 'sharp'
const { start, ready, page, engine, shot, call, download, click, urls, errors, log, close } = await launch({
  screen: { width: 1585, height: 992 },
})
const photo = async (name, width, height, kind, ratio = '16:9') => {
  await click('导出')
  await page
    .getByLabel('画面比例')
    .locator('select')
    .or(page.locator('select[aria-label="画面比例"]'))
    .first()
    .selectOption(ratio)
  await page.getByLabel('渲染尺寸').selectOption(String(Math.max(width, height)))
  if (kind === 'jpg') await click('JPEG')
  const file = await download(() => click(kind === 'jpg' ? '导出JPG' : '导出PNG'), name + '.' + kind)
  const img = sharp(file)
  const info = await img.metadata()
  assert.equal(info.width, width)
  assert.equal(info.height, height)
  assert.equal(info.format, kind === 'jpg' ? 'jpeg' : 'png')
  const stats = await img.resize(432).stats()
  assert.ok(stats.channels[1].stdev > 22)
  log('verified', name, info.width + ' x ' + info.height)
}
try {
  await start()
  await ready()
  const startSize = await page.locator('.render-canvas').evaluate((c) => [c.width, c.height])
  log('ready', engine, startSize)
  await shot('studio-' + engine)
  if (engine !== 'webgl' || process.env.UHD) await photo('lily-8k', 7680, 4320, 'jpg')
  await photo('lily-4k-' + engine, 3840, 2160, 'png')
  const after = await page.locator('.render-canvas').evaluate((c) => [c.width, c.height])
  assert.deepEqual(after, startSize)
  await call('set_camera', { view: 'left' })
  await call('set_scene', { scene: 'coast', weather: 'sun', lights: false })
  await ready()
  await call('set_paint', { finish: 'matte', base: '#FFEEEF' })
  await shot('coast-' + engine)
  if (engine !== 'webgl') await photo('lily-portrait', 1536, 1920, 'jpg', '4:5')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('quality-error').catch(() => {})
  throw e
} finally {
  await close()
}
