import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, ready, call, start, click, shot, design, log, errors, close } = await launch({
  screen: { width: 1440, height: 900 },
  touch: true,
})
const tab = (name) => page.getByRole('tab', { name, exact: true })
const rims = page.getByRole('tabpanel', { name: '轮毂' })
const btn = (name) => rims.getByRole('button', { name, exact: true })
const choose = (name) => click(name, rims)
const selected = async (name) => assert.equal(await btn(name).getAttribute('aria-pressed'), 'true', name)
const code = rims.getByRole('textbox', { name: '轮毂色值' })

// Sample the centre of the front wheel after the renderer has committed the
// edit. Staying clear of the toolbar and thumbnails catches UI-only changes.
async function detail() {
  await call('inspect_view')
  const image = await page.screenshot({ clip: { x: 445, y: 324, width: 300, height: 300 } })
  return sharp(image).resize(96).removeAlpha().raw().toBuffer()
}
function difference(a, b) {
  return a.reduce((sum, c, i) => sum + Math.abs(c - b[i]), 0) / a.length
}

try {
  await start()
  await ready()
  const before = await design()
  await click('车漆', page.getByRole('navigation'))
  assert.equal(await tab('车漆').getAttribute('aria-selected'), 'true')
  await tab('车漆').press('ArrowRight')
  await rims.waitFor()
  assert.equal(await rims.locator('.rim-styles svg.rim-preview').count(), 6)
  assert.equal(before.wheels.style, 'mesh')
  await choose('恢复原厂')
  await selected('原厂')
  await selected('缎面')
  assert(await btn('恢复原厂').isDisabled())

  await choose('前轮特写')
  const factory = await detail()
  const front = (await design()).camera
  assert.equal(front.view, 'left')
  assert.ok(front.zoom > 2)
  await choose('锻造金')
  await selected('原厂')
  assert.equal(await code.inputValue(), 'D8A343')
  const tinted = await detail()
  assert.ok(difference(factory, tinted) > 2, 'The stock rim was not recoloured')
  await choose('双五辐')
  await selected('双五辐')
  const split = await detail()
  assert.ok(difference(tinted, split) > 2, 'Wheel geometry did not change')
  await choose('抛光')
  await selected('抛光')
  await call('inspect_view')
  await shot('rims-front')

  await choose('沿用车身主色')
  assert.equal('#' + (await code.inputValue()).toLowerCase(), before.paint.primary.toLowerCase())
  await code.fill('#a82e6a')
  await code.press('Enter')
  assert.equal(await code.inputValue(), 'A82E6A')
  const square = rims.getByRole('application', { name: '调整轮毂饱和度和明度' })
  await square.scrollIntoViewIfNeeded()
  const area = await square.boundingBox()
  await page.mouse.move(area.x + area.width * 0.75, area.y + area.height * 0.4)
  await page.mouse.down()
  await page.mouse.move(area.x + area.width * 0.15, area.y + area.height * 0.2, { steps: 6 })
  await page.mouse.up()
  assert.notEqual(await code.inputValue(), 'A82E6A')
  await call('history', { action: 'undo' })
  assert.equal(await code.inputValue(), 'A82E6A', 'One drag should create a single undo step')
  await choose('恢复原厂')
  assert.equal(await code.inputValue(), '')
  await selected('原厂')
  await selected('缎面')
  const reset = await detail()
  assert.ok(
    difference(reset, factory) < difference(factory, tinted) * 0.45,
    'Factory geometry was not restored',
  )
  await call('history', { action: 'undo' })
  await selected('双五辐')
  await selected('抛光')
  assert.equal(await code.inputValue(), 'A82E6A')
  assert.deepEqual((await design()).paint, before.paint)

  // Keep the wheel tab, colour and return camera through a panel switch and
  // the compact breakpoint. Touch users can choose styles after rotating.
  await tab('车漆').tap()
  await tab('轮毂').tap()
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await call('inspect_view')
    await selected('双五辐')
    assert.equal(await code.inputValue(), 'A82E6A')
    const bounds = await rims.boundingBox()
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1)
    assert.ok(await rims.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  }
  await btn('多辐').tap()
  await selected('多辐')
  const phone = await call('inspect_view')
  assert.ok(phone.camera.zoom < front.zoom, 'Wheel close-up should fit the shorter phone viewport')
  await shot('rims-mobile')
  await btn('返回原视角').tap()
  assert.deepEqual((await design()).camera, before.camera)

  // Explicitly opt out of calibration. Even a model that resembles a built-in
  // car must stay locked to its original wheels in this case.
  await page.setViewportSize({ width: 1280, height: 780 })
  await page.locator('button[title="选择车型"]').click()
  await click('导入')
  await page.locator('dialog input[type=file]').setInputFiles('public/vehicles/model3.glb')
  await page.getByLabel('品牌', { exact: true }).fill('本地')
  await page.getByLabel('车型', { exact: true }).fill('导入车型')
  await page.locator('dialog .wheel-check summary').click()
  await page.getByRole('switch', { name: '启用轮轴适配' }).click()
  await click('添加并切换车型')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await ready()
  await click('车漆', page.getByRole('navigation'))
  await tab('轮毂').tap()
  await rims.getByText('该车型暂不支持轮毂定制').waitFor()
  assert.equal(await btn('前轮特写').count(), 0)
  await shot('rims-import')
  await btn('选择内置车型').tap()
  await page.getByRole('complementary', { name: '车型库' }).waitFor()
  assert.deepEqual(errors, [])
  log('Wheel geometry, colours, finish, history, camera, mobile layout and imported vehicle UI passed')
} catch (e) {
  await shot('rims-error').catch(() => {})
  throw e
} finally {
  await close()
}
