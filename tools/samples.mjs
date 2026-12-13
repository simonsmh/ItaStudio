// Recreate the example projects and production-size projection sheets through the real UI.
// Use the browser's WebMCP to make a variant based on the public Lily illustration.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import sharp from 'sharp'
import { launch } from '../tests/harness.mjs'

const { page, start, ready, click, close, download, design, call, urls, errors, log, shot } = await launch({
  screen: { width: 1585, height: 992 },
})

const item = async (name) => {
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name, exact: true }).click()
}
const project = async (name) => {
  const path = await download(() => item('下载工程'), name + '.ita')
  const data = JSON.parse(readFileSync(path, 'utf8'))
  const p = await design()
  assert.equal(data.carId, 'model3')
  assert.equal(data.hero, p.mainAsset)
  assert.deepEqual(data.layers, p.layers)
  assert.deepEqual(data.camera, p.camera)
  return path
}
const photo = async (name) => {
  await click('导出')
  await page.getByLabel('渲染尺寸').selectOption('3840')
  await click('JPEG')
  const path = await download(() => click('导出JPG'), name + '.jpg')
  const meta = await sharp(path).metadata()
  assert.equal(meta.width, 3840)
  assert.equal(meta.height, 2160)
}
const rename = async (name) => {
  await item('重命名')
  await page.getByLabel('工程名称').fill(name)
  await click('保存名称')
}

try {
  await start()
  await ready()
  await project('lily')
  if (!process.env.SKIP_SHEETS) {
    await click('导出')
    await click('分面图')
    await page.getByLabel('要导出的区域').selectOption('all')
    await page.getByLabel('分面尺寸').selectOption('8192')
    const zip = await download(() => click('导出 ZIP'), 'lily-8192.zip')
    const entries = unzipSync(readFileSync(zip))
    const meta = JSON.parse(new TextDecoder().decode(entries['layout.json']))
    assert.equal(meta.vehicle, 'model3')
    assert.equal(meta.basePaint, false)
    assert.equal(meta.masked, false)
    assert.equal(meta.faces.length, 6)
    for (const { id, width, height } of meta.faces) {
      const image = sharp(entries[id + '.png'])
      const info = await image.metadata()
      assert.equal(info.width, width)
      assert.equal(info.height, height)
      assert.equal(Math.max(info.width, info.height), 8192)
      assert.equal(info.hasAlpha, true)
      const expected = (await design()).layers.some((l) => l.face === id && l.visible)
      const alpha = await image.resize(480).ensureAlpha().extractChannel('alpha').raw().toBuffer()
      assert.equal(
        alpha.some((a) => a > 0),
        expected,
      )
      log('checked', id, width, height, expected ? 'layers' : 'transparent')
    }
  }
  await call('auto_layout', {
    assetId: 'lily-full',
    mode: 'flow',
    from: 'left',
    scheme: 'analogous',
    mirror: true,
    avoid: true,
    decoration: true,
    recolor: true,
  })
  await call('set_scene', { scene: 'coast', weather: 'sun', wetness: 0.06, lights: false })
  await call('set_paint', { finish: 'satin' })
  await call('set_camera', { view: 'free', azimuth: 22.5, elevation: 3.8 })
  await call('inspect_view')
  await rename('莉莉 · 海岸晴光')
  const coast = await project('lily-coast')
  await photo('lily-coast')
  await call('set_camera', { view: 'left' })
  await call('set_paint', { finish: 'matte' })
  await call('inspect_view')
  await shot('coast-side')
  await page.locator('.topbar input[type=file]').setInputFiles(coast)
  await page.getByText('工程已打开').waitFor()
  await ready()
  const after = await design()
  assert.equal(after.name, '莉莉 · 海岸晴光')
  assert.equal(after.paint.finish, 'satin')
  assert.equal(after.mainAsset, 'lily-full')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('samples verified')
} catch (e) {
  await shot('sample-error').catch(() => {})
  throw e
} finally {
  await close()
}
