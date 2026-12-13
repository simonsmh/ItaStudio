import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
const { page, start, shot, call, design, click, ready, close, urls, errors, log } = await launch({
  screen: { width: 1410, height: 880 },
})
const dialog = page.getByRole('dialog', { name: '整车方案库' })
const open = async () => {
  await click('整车方案库')
  await dialog.waitFor()
  await dialog.locator('.look-frame img').evaluate((el) => el.decode())
}
const checkFit = async () => {
  const [visible, footer] = await dialog.evaluate((el) => [
    el.scrollWidth <= el.clientWidth + 1,
    el.querySelector('.look-actions').getBoundingClientRect().right <= innerWidth,
  ])
  assert.ok(visible && footer, 'modal should fit viewport')
  if (page.viewportSize().height >= 800)
    assert.ok(
      await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      'avoid excess vertical scrolling',
    )
}
const stable = async () => {
  await dialog.waitFor({ state: 'detached' })
  await ready()
  await call('inspect_view')
}
try {
  await start()
  await ready()
  const before = await design()
  const library = await call('list_library', { kind: 'presets' })
  assert.equal(library.presets.length, 20)
  assert.equal(new Set(library.presets.map((p) => p.game)).size, 7)
  await call('apply_preset', { id: 'invalid', target: 'wrap' }, true)
  assert.deepEqual(await design(), before)
  await open()
  await checkFit()
  await shot('01-gallery')
  const filter = dialog.getByLabel('筛选方案作品')
  await filter.selectOption('原神')
  assert.equal(await dialog.locator('.look-list button').count(), 3)
  await dialog.locator('.look-list button').last().click()
  await click('套用到当前车', dialog)
  await stable()
  const wrap = await design()
  assert.equal(wrap.mainAsset, 'hutao')
  assert.equal(wrap.carId, before.carId)
  assert.deepEqual(wrap.scene, before.scene)
  await shot('02-wrap')
  await call('history', { action: 'undo' })
  await call('inspect_view')
  assert.deepEqual((await design()).layers, before.layers)
  await open()
  await call('apply_preset', { id: 'tide', target: 'design' }, true)
  await filter.selectOption('崩坏：星穹铁道')
  await dialog.locator('.look-list button').filter({ hasText: '星轨折射' }).click()
  await click('以整车方案新建', dialog)
  await stable()
  const changed = await design()
  assert.equal(changed.mainAsset, 'hsr-the-herta')
  assert.equal(changed.carId, 'su7')
  assert.equal(changed.scene.setting, 'model')
  await shot('03-full')
  await call('history', { action: 'undo' })
  await call('inspect_view')
  assert.equal((await design()).carId, 'model3')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '整车方案库' }).click()
  await filter.selectOption('明日方舟')
  await dialog.locator('.look-frame img').evaluate((el) => el.decode())
  await checkFit()
  await shot('04-phone')
  await page.keyboard.press('Escape')
  await stable()
  assert.deepEqual((await design()).layers, before.layers)
  await call('apply_preset', { id: 'tide', target: 'design' })
  await call('inspect_view')
  const tide = await design()
  assert.equal(tide.mainAsset, 'furina')
  assert.equal(tide.carId, 'taycan')
  assert.equal(tide.scene.scene, 'coast')
  await shot('05-portrait')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Preset library, editable wrap and complete replacement, undo, mobile and WebMCP passed')
} catch (e) {
  await shot('error').catch(() => {})
  throw e
} finally {
  await close()
}
