// A previously imported UV is not a decal. Reusing it must let the designer
// choose a side before changing the design, including on a narrow touch screen.
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, start, ready, call, click, tab, shot, close, design, errors, urls, log } = await launch({
  screen: { width: 1280, height: 800 },
})
const add = async (name, background, side) =>
  call('import_asset', {
    name,
    mimeType: 'image/png',
    uvLayout: 'native',
    ...(side ? { uvSide: side } : {}),
    base64: (
      await sharp({ create: { width: 256, height: 256, channels: 4, background } })
        .png()
        .toBuffer()
    ).toString('base64'),
  })
const select = page.getByLabel('已有 UV 贴图')
const showLibrary = async () => {
  await click('素材', page.getByRole('navigation'))
  await tab('我的素材')
}
const widthFits = async (selector) => {
  const overflow = await page.locator(selector).evaluate((el) => el.scrollWidth - el.clientWidth)
  assert.ok(overflow <= 1, selector + ': ' + overflow + 'px of overflow')
}
try {
  await start()
  await ready()
  const green = await add('green', '#11ff21')
  await click('拆分左右 UV')
  const blue = await add('blue', '#1064ff', 'right')
  const red = await add('red', '#ff1040', 'left')
  await call('set_uv', { assetId: blue.assetId, side: 'right', opacity: 0.31 })
  await call('set_uv', { assetId: red.assetId, side: 'left', opacity: 0.72 })
  const before = await design()
  await showLibrary()
  const tile = page.locator('.asset-card.skin .asset-tile[aria-label^="green"]')
  await tile.click()
  await page.getByAltText('UV 模板预览').waitFor()
  assert.equal(await select.inputValue(), green.assetId)
  assert.equal(await page.getByLabel('UV 类型').inputValue(), 'native')
  assert.deepEqual((await design()).uv, before.uv)
  await click('仅右半车')
  await shot('01-existing')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByAltText('UV 模板预览').waitFor()
  await widthFits('.uv-existing')
  await widthFits('dialog')
  await shot('02-existing-mobile')
  await click('套用到右侧')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const after = await design()
  assert.deepEqual(after.uv.left, before.uv.left)
  assert.deepEqual(after.uv.right, { ...before.uv.right, assetId: green.assetId })
  assert.deepEqual(after.layers, before.layers)
  await page.getByRole('button', { name: '替换右侧贴图' }).scrollIntoViewIfNeeded()
  await shot('03-split-mobile')
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).uv, before.uv)
  await click('替换左侧贴图')
  await page.getByAltText('UV 模板预览').waitFor()
  assert.equal(await select.inputValue(), '')
  await select.selectOption(green.assetId)
  await click('套用到左侧')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const other = await design()
  assert.deepEqual(other.uv.left, { ...before.uv.left, assetId: green.assetId })
  assert.deepEqual(other.uv.right, before.uv.right)
  await page.setViewportSize({ width: 1280, height: 800 })
  await call('set_camera', { view: 'right' })
  await call('inspect_view')
  await showLibrary()
  const blueTile = page.locator('.asset-card.skin .asset-tile[aria-label^="blue"]')
  await blueTile.waitFor()
  await tile.dragTo(page.locator('.render-canvas'), { targetPosition: { x: 640, y: 405 } })
  const dropped = await design()
  assert.deepEqual(dropped.uv.left, other.uv.left)
  assert.deepEqual(dropped.uv.right, { ...before.uv.right, assetId: green.assetId })
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).uv, other.uv)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Reused UV by library, side picker and door drop, preserved both strengths and undid changes')
} catch (e) {
  await shot('error')
  throw e
} finally {
  await close()
}
