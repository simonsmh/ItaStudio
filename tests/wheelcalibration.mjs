// Run after the normal rim suite. Uses the bundled model as an anonymous
// local upload, with no axle file or marker-based built-in branch available.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, ready, call, start, click, shot, design, download, log, errors, close } = await launch({
  screen: { width: 1440, height: 920 },
  locale: 'zh-CN',
})
const rigRequests = []
const panel = page.locator('dialog .wheel-check')
const control = (name) => panel.getByRole('slider', { name, exact: true })
const check = async () => {
  await call('inspect_view')
  const sample = await page.screenshot({ clip: { x: 438, y: 321, width: 303, height: 300 } })
  return sharp(sample).resize(96).removeAlpha().raw().toBuffer()
}
const diff = (a, b) => a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length

try {
  await start()
  await ready()
  // Do not reuse the current car's kit or its runtime.
  await call('set_wheels', { reset: true })
  await call('inspect_view')
  page.on('request', (r) => {
    if (r.url().includes('/vehicles/axles/')) rigRequests.push(r.url())
  })
  await page.locator('button[title="选择车型"]').click()
  await click('导入')
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'Local car.glb',
    mimeType: 'model/gltf-binary',
    buffer: readFileSync('public/vehicles/model3.glb'),
  })
  await panel.getByText('可更换轮毂', { exact: true }).waitFor()
  await page.getByLabel('品牌', { exact: true }).fill('本地')
  await page.getByLabel('车型', { exact: true }).fill('校准测试')
  await panel.locator('summary').click()
  const enable = panel.getByRole('switch', { name: '启用轮轴适配' })
  assert.equal(await enable.getAttribute('aria-checked'), 'true')
  const plot = panel.getByRole('img', { name: '轮胎与轮辋实测网格' })
  await plot.waitFor()
  assert.ok(
    await plot.evaluate((c) =>
      c
        .getContext('2d')
        .getImageData(0, 0, c.width, c.height)
        .data.some((v) => v > 180),
    ),
  )
  await control('滚动半径修正').press('ArrowRight')
  assert.equal(await control('滚动半径修正').inputValue(), '1')
  await click('后轴', panel)
  assert.equal(await control('滚动半径修正').inputValue(), '0')
  await control('轮辋外沿偏移').press('ArrowLeft')
  await click('前轴', panel)
  assert.equal(await control('滚动半径修正').inputValue(), '1')
  await click('恢复实测值', panel)
  assert.equal(await control('滚动半径修正').inputValue(), '0')
  await control('轮辋外沿偏移').press('ArrowRight')
  await enable.click()
  await panel.getByText('保留原厂轮组', { exact: true }).waitFor()
  await enable.click()
  assert.equal(await control('轮辋外沿偏移').inputValue(), '1')
  await shot('wheel-calibration')
  await page.setViewportSize({ width: 390, height: 844 })
  await panel.scrollIntoViewIfNeeded()
  assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await shot('wheel-calibration-phone')
  await page.setViewportSize({ width: 1440, height: 920 })
  await click('添加并切换车型')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await ready()
  const input = await design()
  assert.notEqual(input.carId, 'model3')
  assert.equal(input.canCustomizeWheels, true)
  await click('车漆', page.getByRole('navigation'))
  await page.getByRole('tab', { name: '轮毂', exact: true }).click()
  await call('set_wheels', { reset: true, focus: true })
  assert.equal((await design()).camera.view, 'left')
  const stock = await check()
  await call('set_wheels', { style: 'stock', color: '#19bfdd', finish: 'matte' })
  const paint = await check()
  assert.ok(diff(paint, stock) > 1, 'the actual factory spokes should be recoloured')
  await call('set_wheels', { style: 'split', color: '#fa6622', finish: 'polished' })
  const custom = await check()
  assert.ok(diff(custom, paint) > 1, 'the physical wheel should change')
  assert.equal((await design()).wheels.style, 'split')
  await shot('wheel-calibration-imported')
  await call('set_wheels', { reset: true })
  const reset = await check()
  assert.ok(diff(reset, stock) < diff(custom, stock) * 0.45)
  await call('history', { action: 'undo' })
  await page.locator('.file-name').click()
  const path = await download(() => page.getByRole('menuitem', { name: '下载工程' }).click(), 'wheels.ita')
  const saved = JSON.parse(readFileSync(path, 'utf8'))
  const calibration = saved.cars.find((c) => c.id === input.carId).wheelCalibration
  assert.equal(calibration.mode, 'styles')
  assert.equal(calibration.hubs.length, 4)
  assert.equal(calibration.adjustment.front.depth, 1)
  assert.equal(saved.wheels.style, 'split')
  await page.locator('.topbar input[type=file]').setInputFiles(path)
  await page.getByText('工程已打开').waitFor()
  await ready()
  const reopened = await design()
  assert.equal(reopened.canCustomizeWheels, true)
  assert.equal(reopened.wheels.style, 'split')
  await call('inspect_view')
  assert.deepEqual(rigRequests, [])
  assert.deepEqual(errors, [])
  log('GLB measurement, front/rear offsets, real wheel changes and .ita reload passed')
} catch (error) {
  await shot('wheel-calibration-error').catch(() => {})
  throw error
} finally {
  await close()
}
