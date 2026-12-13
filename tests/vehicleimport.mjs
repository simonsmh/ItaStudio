import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { launch } from './harness.mjs'

const { page, base, start, ready, close, errors, shot, click, design, call } = await launch({
  locale: 'zh-CN',
  screen: { width: 1360, height: 900 },
})
try {
  await start()
  await ready()
  const initial = await design()
  await page.locator('.scene-selectors button').first().click()
  await click('导入', page.locator('.panel-vehicles'))
  const dialog = page.getByRole('dialog', { name: '导入车辆' })
  const file = dialog.locator('input[type=file]')
  await file.setInputFiles({
    name: 'incomplete.glb',
    mimeType: 'model/gltf-binary',
    buffer: Buffer.from('bad'),
  })
  await dialog.getByRole('alert').filter({ hasText: 'GLB 2.0' }).waitFor()
  assert.equal((await design()).carId, initial.carId)
  const path = 'public/vehicles/ae86.glb'
  if (existsSync(path)) await file.setInputFiles(path)
  else {
    const response = await page.request.get(new URL('vehicles/ae86.glb', base).href)
    assert.equal(response.ok(), true)
    await file.setInputFiles({
      name: 'ae86.glb',
      mimeType: 'model/gltf-binary',
      buffer: await response.body(),
    })
  }

  const view = dialog.locator('.model-screen canvas')
  await view.waitFor()
  const checks = dialog.locator('.model-list input:checked')
  const recommended = await checks.count()
  assert.ok(recommended >= 2)
  assert.ok((await dialog.locator('.model-list input:disabled').count()) > 0)
  assert.equal(await dialog.getByLabel('实际车长', { exact: true }).inputValue(), '4.205')
  const direction = dialog.getByLabel('原模型车头朝向', { exact: true })
  assert.equal(await direction.inputValue(), '0')
  const screenBounds = await view.boundingBox()
  await view.click({ position: { x: screenBounds.width * 0.51, y: screenBounds.height * 0.58 } })
  await dialog.locator('.model-focus').waitFor()
  await shot('glb-inspection-highlight')
  await click('取消定位', dialog)
  for (const [label, id] of [
    ['右侧', 'right'],
    ['前视', 'front'],
    ['后视', 'rear'],
    ['俯视', 'roof'],
    ['左侧', 'left'],
  ]) {
    await click(label, dialog.locator('.model-preview'))
    assert.equal(await view.getAttribute('data-facing'), id)
  }
  await click('调转车头', dialog)
  assert.equal(await direction.inputValue(), '180')
  await click('恢复建议尺寸和朝向', dialog)
  assert.equal(await direction.inputValue(), '0')
  const submit = dialog.getByRole('button', { name: '添加并切换车型' })
  await click('清空选择', dialog)
  assert.equal(await submit.isDisabled(), true)
  await click('恢复推荐', dialog)
  assert.equal(await checks.count(), recommended)
  const search = dialog.getByRole('searchbox', { name: '查找材质或部件' })
  await search.fill('Paint')
  assert.ok((await dialog.locator('.model-row').count()) >= 2)
  await dialog.locator('.model-list input:checked').first().uncheck()
  assert.equal(await checks.count(), recommended - 1)
  await search.fill('')
  await click('恢复推荐', dialog)
  await shot('glb-inspection')
  await page.setViewportSize({ width: 390, height: 844 })
  await dialog.locator('.model-review').scrollIntoViewIfNeeded()
  assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 2))
  await shot('glb-inspection-mobile')
  await page.setViewportSize({ width: 1360, height: 900 })
  await dialog.getByLabel('品牌', { exact: true }).fill('Toyota')
  await dialog.getByLabel('车型', { exact: true }).fill('GLB Test')
  await submit.click()
  await dialog.waitFor({ state: 'hidden' })
  await ready()
  await call('inspect_view')
  const after = await design()
  assert.notEqual(after.carId, initial.carId)
  assert.deepEqual(errors, [])
} finally {
  await close()
}
