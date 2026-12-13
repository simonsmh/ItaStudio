// Use the downloadable example exactly as a designer would. Opening the
// instructions and downloading either file must not replace the open design.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, start, ready, call, design, click, shot, close, download, errors, urls, log } = await launch({
  screen: { width: 1366, height: 815 },
})
try {
  await start()
  await ready()
  const original = await design()
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '操作指南' }).click()
  const fetchExample = async (ext) => {
    const name = 'model3-sides.' + ext
    const local = await download(() => page.locator('a[href$="' + name + '"]').click(), name)
    assert.deepEqual(readFileSync(local), readFileSync('public/examples/' + name))
    return local
  }
  const file = await fetchExample('ita')
  const png = await fetchExample('png')
  const image = await sharp(png).metadata()
  assert.equal(image.width, 4096)
  assert.equal(image.height, 4096)
  assert.ok(image.hasAlpha)
  assert.deepEqual((await design()).layers, original.layers)
  await page.locator('.topbar input[type=file]').setInputFiles(file)
  await page.getByText('工程已打开', { exact: true }).waitFor()
  await call('inspect_view')
  const project = await design()
  assert.equal(project.carId, 'model3')
  assert.deepEqual(project.uv.left, { layout: 'studio', assetId: 'uv-left-01', opacity: 1 })
  assert.deepEqual(project.uv.right, { layout: 'studio', assetId: 'uv-right-02', opacity: 1 })
  await click('车漆', page.getByRole('navigation'))
  const left = page.getByRole('slider', { name: '左侧贴图强度' })
  await left.scrollIntoViewIfNeeded()
  await shot('01-example')
  await left.press('Home')
  const faded = await design()
  assert.equal(faded.uv.left.opacity, 0)
  assert.deepEqual(faded.uv.right, project.uv.right)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).uv, project.uv)
  const photos = Boolean(process.env.UV_PHOTOS)
  for (const side of ['left', 'right']) {
    await call('set_camera', { view: side, zoom: 0.96, preview: !photos })
    await call('inspect_view')
    if (photos) {
      await click('导出')
      await page.getByLabel('渲染尺寸').selectOption('1920')
      const path = await download(() => click('导出PNG'), side + '.png')
      assert.equal((await sharp(path).metadata()).width, 1920)
    } else await shot(side)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Model 3 example files, 4K alpha, side opacity, undo and both views passed')
} catch (e) {
  await shot('error')
  throw e
} finally {
  await close()
}
