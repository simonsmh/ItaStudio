import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { launch } from './harness.mjs'
const { start, ready, click, page, shot, design, call, download, log, errors, urls, close } = await launch()
try {
  await start()
  await ready()
  const p = await design()
  const baseline = await call('get_surface', { face: 'left', x: 0.59, y: 0.43 })
  assert.equal(baseline.atPoint, true)
  await click('图层', page.getByRole('navigation'))
  await click('分面校对')
  const dialog = page.getByRole('dialog'),
    canvas = dialog.locator('canvas')
  await canvas.waitFor()
  await click('编辑保护区')
  await click('椭圆')
  const box = await canvas.boundingBox()
  const drag = async (x, y, a, b) => {
    await page.mouse.move(box.x + x * box.width, box.y + y * box.height)
    await page.mouse.down()
    await page.mouse.move(box.x + a * box.width, box.y + b * box.height, { steps: 6 })
    await page.mouse.up()
  }
  await drag(0.54, 0.29, 0.64, 0.57)
  let z = (await design()).protectedAreas.at(-1)
  assert.equal(z.shape, 'ellipse')
  assert.ok(Math.abs(z.x - 0.59) < 0.004 && Math.abs(z.height - 0.28) < 0.004)
  const alpha = () =>
    canvas.evaluate((c) => {
      const ctx = c.getContext('2d')
      return [
        [0.59, 0.43],
        [0.54, 0.29],
        [0.472, 0.46],
      ].map(([x, y]) => ctx.getImageData(c.width * x, c.height * y, 1, 1).data[3])
    })
  assert.deepEqual(await alpha(), [0, 255, 255])
  await shot('24-area')
  const blocked = await call('get_surface', { face: 'left', x: 0.59, y: 0.43 })
  assert.equal(blocked.atPoint, false)
  assert.equal(blocked.protectedAreas.length, 1)
  assert.equal((await call('get_surface', blocked.suggested)).atPoint, true)
  const first = await call('check_layout', { face: 'left' })
  assert.ok(first.layers.find((l) => l.subject).issues.length)
  await drag(0.59, 0.43, 0.53, 0.45)
  assert.ok(Math.abs((await design()).protectedAreas[0].x - 0.53) < 0.004)
  await click('校对撤销')
  const width = page.getByLabel('保护区宽度')
  await width.fill('12')
  await width.press('Enter')
  assert.equal((await design()).protectedAreas[0].width, 0.12)
  await click('矩形')
  assert.equal((await design()).protectedAreas[0].shape, 'rect')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('25-area-phone')
  assert.equal(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1), true)
  await page.setViewportSize({ width: 1320, height: 830 })
  await click('删除保护区')
  assert.equal((await design()).protectedAreas.length, 0)
  await click('校对撤销')
  await click('完成')
  await page.keyboard.press('Escape')
  await shot('26-masked')
  await page.locator('.file-name').click()
  const saved = await download(
    () => page.getByRole('menuitem', { name: '下载工程' }).click(),
    'with-exclusions.ita',
  )
  assert.deepEqual(JSON.parse(readFileSync(saved, 'utf8')).zones, (await design()).protectedAreas)
  await click('导出')
  await click('分面图')
  await page.getByRole('switch', { name: '包含底漆' }).click()
  await page.getByLabel('分面尺寸').selectOption('2048')
  const png = await download(() => click('导出 PNG'), 'exclusions.png')
  const data = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const flat = (x, y) =>
    data.data[
      4 * (Math.floor(y * data.info.height) * data.info.width + Math.floor(x * data.info.width)) + 3
    ]
  assert.equal(flat(0.59, 0.43), 0)
  assert.equal(flat(0.47, 0.39), 255)
  log('Mask geometry, surface lookup, manipulation, undo, persistence and output passed')
  await call('auto_layout', { mode: 'sprint', assetId: 'lily', mirror: true, avoid: true, recolor: false })
  const review = await call('check_layout', { face: 'left' })
  assert.equal(review.layers.find((l) => l.subject).issues.length, 0)
  const next = (await design()).layers.find((l) => l.slot === 'main' && l.face === 'left')
  assert.notEqual(
    next.x,
    p.layers.find((l) => l.id !== next.id && l.slot === 'main' && l.face === 'left').x,
  )
  await shot('27-smart-avoid')
  await call('set_vehicle', { id: 'supra' })
  await ready()
  assert.equal((await design()).protectedAreas.length, 0)
  await call('unprotect_area', { id: z.id }, true)
  await call('set_vehicle', { id: 'model3' })
  await ready()
  z = (await design()).protectedAreas[0]
  const updated = await call('protect_area', {
    id: z.id,
    face: 'left',
    shape: 'rect',
    width: 0.18,
    height: 0.21,
    x: 0.38,
    y: 0.57,
  })
  assert.equal(updated.id, z.id)
  assert.equal((await design()).protectedAreas.length, 1)
  await call('unprotect_area', { id: z.id })
  assert.equal((await design()).protectedAreas.length, 0)
  await page.locator('.topbar input[type=file]').setInputFiles(saved)
  await page.getByText('工程已打开').waitFor()
  assert.equal((await design()).protectedAreas[0].id, z.id)
  log('Automatic focus placement, vehicle binding, Agent tools, .ita restoration passed')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('zones-error').catch(() => {})
  throw e
} finally {
  await close()
}
