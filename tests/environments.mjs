import { launch } from './harness.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const { start, ready, shot, page, call, click, design, log, errors, urls, download, close } = await launch()
try {
  await start()
  await ready()
  const capture = async (name) => {
    await page.locator('.render-canvas').waitFor()
    await shot(name)
  }
  const stats = await call('check_layout', { face: 'left' })
  assert.equal(stats.needReview, 0)
  const { layerId, ppi } = stats.layers.find((l) => l.subject)
  assert.ok(ppi > 0)
  const original = (await design()).layers.find((l) => l.id === layerId)
  await call('edit_layer', { id: layerId, x: original.x - 0.04 })
  assert.ok((await call('check_layout', { face: 'left' })).needReview > 0)
  await call('history', { action: 'undo' })
  await click('场景', page.getByRole('navigation'))
  await click('导入')
  const file = page.locator('dialog input[type=file]')
  await file.setInputFiles('public/ui/icon.png')
  await click('添加并使用全景')
  await page
    .getByRole('alert')
    .getByText(/等距柱状/)
    .waitFor()
  await file.setInputFiles('public/scenes/city.hdr')
  await click('夜景')
  await page.getByRole('textbox', { name: '场景名称' }).fill('外滩 HDR')
  await click('添加并使用全景')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await ready()
  const custom = (await design()).scene.scene
  assert.notEqual(custom, 'neon')
  const lib = await call('list_library', { kind: 'scenes' })
  assert.ok(lib.scenes.some((l) => l.name === '外滩 HDR' && l.id === custom && !l.src))
  await call('set_scene', {
    rotation: 48,
    cameraHeight: 1.46,
    backgroundBlur: 0.25,
    weather: 'rain',
    wetness: 0.86,
  })
  await capture('18-custom-hdr')
  await click('导入')
  await file.setInputFiles('public/scenes/coast.webp')
  await page.getByRole('textbox', { name: '场景名称' }).fill('海岸 360')
  await click('添加并使用全景')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await ready()
  const coast = (await design()).scene.scene
  assert.notEqual(custom, coast)
  const snap = () =>
    page
      .locator('.render-canvas')
      .evaluate((el) => Array.from(el.getContext('2d').getImageData(197, 91, 1, 1).data))
  const before = await snap()
  await call('set_scene', { rotation: -85, cameraHeight: 1.3, backgroundBlur: 0.76, lights: false })
  await capture('19-custom-ldr')
  assert.notDeepEqual(before, await snap())
  await page.locator('.file-name').click()
  const project = await download(
    () => page.getByRole('menuitem', { name: '下载工程' }).click(),
    'with-panorama.ita',
  )
  assert.equal(JSON.parse(readFileSync(project, 'utf8')).worlds.length, 2)
  await click('移除本地场景')
  await ready()
  assert.equal((await design()).scene.scene, 'neon')
  await page.locator('.topbar input[type=file]').setInputFiles(project)
  await page.getByText('工程已打开').waitFor()
  await ready()
  assert.equal((await design()).scene.scene, coast)
  assert.equal((await design()).scene.rotation, -85)
  log('Scene import, safe metadata, controls, placement checks, removal, round trip passed')
  await click('导入')
  await click('原车 UV')
  const buf = await sharp({ create: { width: 256, height: 256, channels: 4, background: '#40EDD2' } })
    .png()
    .toBuffer()
  await file.setInputFiles({ name: '基础纹理.png', mimeType: 'image/png', buffer: buf })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal((await design()).skin.carId, 'model3')
  const assetId = (await design()).skin.assetId
  await call('set_uv', { assetId: null })
  assert.equal((await design()).skin, undefined)
  await call('set_uv', { assetId: 'lily' }, true)
  const uv = await call('set_uv', { assetId, opacity: 0.61 })
  assert.equal(uv.skin.opacity, 0.61)
  await capture('20-uv')
  await call('set_vehicle', { id: 'r8' })
  await call('set_uv', { assetId }, true)
  await ready()
  await click('素材', page.getByRole('navigation'))
  await click('导入')
  await click('原车 UV')
  await page.getByText(/UV 坐标不足以/).waitFor()
  await click('分面贴图')
  await page.locator('dialog select').selectOption('rear')
  await file.setInputFiles({ name: '车尾.png', mimeType: 'image/png', buffer: buf })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const l = (await design()).layers.at(-1)
  assert.equal(l.face, 'rear')
  assert.equal(l.ratio, 2)
  assert.equal(l.width, 1)
  await capture('21-rear')
  log('Native UV, unsuitable UV refusal, projected texture passed')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('env-error').catch(() => {})
  throw e
} finally {
  await close()
}
