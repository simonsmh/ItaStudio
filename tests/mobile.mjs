import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
const { start, page, ready, design, shot, log, errors, urls, close } = await launch({
  touch: true,
  screen: { width: 390, height: 844 },
})
try {
  await start()
  await ready()
  await shot('11-phone')
  const p = await design()
  const tap = async (label, parent = page) => parent.getByRole('button', { name: label, exact: true }).tap()
  const session = await page.context().newCDPSession(page)
  const touch = (type, points) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  const finger = (type, x, y) => touch(type, type === 'touchEnd' ? [] : [[x, y]])
  const swipe = async (x, y, dx, dy, n = 5, wait = 0) => {
    await finger('touchStart', x, y)
    if (wait) await page.waitForTimeout(wait)
    for (let i = 1; i <= n; i++) await finger('touchMove', x + (dx * i) / n, y + (dy * i) / n)
    await finger('touchEnd')
  }
  await page.getByRole('tab', { name: '装饰贴纸' }).tap()
  const first = await page.locator('.asset-tile').first().boundingBox()
  const x = first.x + first.width * 0.5,
    y = first.y + first.height * 0.52
  await swipe(x, y, 240 - x, 259 - y, 10, 450)
  log('long press', (await design()).layers.at(-1).assetId)
  await shot('12-phone-drag')
  assert.equal((await design()).layers.at(-1).assetId, 'lily-chibi')
  assert.equal((await design()).layers.length, p.layers.length + 1)
  await tap('取消选择')
  await page.getByRole('tab', { name: '角色立绘' }).tap()
  await swipe(x, y, 1, -122)
  await page.waitForTimeout(500)
  assert.ok(
    await page.locator('.asset-grid').evaluate((e) => e.scrollTop > 0),
    'browsing the library is still scrollable',
  )
  await swipe(135, 431, 0, -180)
  await page.locator('.expanded').waitFor()
  await shot('13-phone-expanded')
  const panel = await page.locator('.panel-head').boundingBox()
  await swipe(120, panel.y + 18, 0, 175)
  await page.locator('.expanded').waitFor({ state: 'hidden' })
  await page.waitForTimeout(260)
  log('before close', await page.getByRole('button', { name: '关闭面板', exact: true }).boundingBox())
  await tap('关闭面板')
  await page.locator('.float-panel').waitFor({ state: 'hidden', timeout: 4000 })
  log('closed', await page.locator('.render-canvas').boundingBox())
  await shot('14-phone-drive')
  await touch('touchStart', [
    [111, 385],
    [260, 369],
  ])
  for (let i = 1; i <= 4; i++)
    await touch('touchMove', [
      [111 - 17 * i, 385],
      [260 + 17 * i, 369],
    ])
  await touch('touchEnd', [])
  log('pinch', (await design()).camera)
  assert.ok((await design()).camera.zoom > 1.65)
  await tap('重置视角')
  await tap('预览')
  await page.getByRole('button', { name: /退出预览/ }).tap()
  await tap('素材', page.getByRole('navigation'))
  await page.setViewportSize({ width: 700, height: 424 })
  await shot('15-landscape')
  const bar = await page.locator('.rail').boundingBox()
  assert.ok(bar.height > bar.width)
  await page.setViewportSize({ width: 360, height: 640 })
  await shot('16-compact')
  await tap('车漆', page.getByRole('navigation'))
  await tap('磨砂')
  assert.equal((await design()).paint.finish, 'matte')
  await tap('导出')
  await page.getByText('导出设计', { exact: true }).waitFor()
  await shot('17-mobile-export')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Mobile gestures, panels, zoom, preview, rotation and paint passed')
} catch (e) {
  await shot('phone-error').catch(() => {})
  throw e
} finally {
  await close()
}
