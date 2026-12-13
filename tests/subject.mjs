import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch } from './harness.mjs'

const { start, ready, page, click, call, design, log, errors, urls, shot, close } = await launch()
try {
  await start()
  await ready()
  const { assetId } = await call('import_asset', {
    name: '局部定位校正',
    dataUrl: 'data:image/webp;base64,' + readFileSync('public/art/yae-full.webp').toString('base64'),
    place: { face: 'left', x: 0.55, y: 0.45, width: 0.25 },
  })
  const saved = async () => (await design()).customFocus.find((f) => f.assetId === assetId)
  await click('素材', page.getByRole('navigation'))
  await click('智能布局设置')
  const picker = page.locator('.focus-picker')
  const marker = picker.getByLabel('标记主图焦点')
  await picker.getByRole('button', { name: '采用建议' }).waitFor()
  assert.equal(await saved(), undefined)
  await shot('focus-local-advice')
  await click('采用建议', picker)
  const adopted = await saved()
  assert.ok(adopted && adopted.x > 0 && adopted.y > 0)
  await click('放大焦点 4 倍', picker)
  const actual = await marker.evaluate(
    (b) => b.querySelector('img').getBoundingClientRect().width / b.getBoundingClientRect().width,
  )
  assert.ok(Math.abs(actual - 4) < 0.015)
  await click('查看完整主图', picker)
  await click('双眼取中', picker)
  const tap = async (x, y) => {
    await marker.scrollIntoViewIfNeeded()
    const b = await marker.boundingBox()
    await marker.click({ position: { x: x * b.width, y: y * b.height } })
  }
  await tap(0.51, 0.204)
  assert.deepEqual(await saved(), adopted)
  await tap(0.552, 0.182)
  const pair = await saved()
  assert.ok(Math.abs(pair.x - 0.531) < 0.01 && Math.abs(pair.y - 0.193) < 0.01)
  assert.ok(pair.width > 0.14 && pair.width < 0.22)
  await page.keyboard.press('Control+z')
  assert.deepEqual(await saved(), adopted)
  await click('重置主图焦点', picker)
  assert.equal(await saved(), undefined)
  await click('双眼取中', picker)
  await tap(0.5, 0.4)
  await marker.press('Escape')
  assert.equal(await saved(), undefined)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('User focus suggestions, explicit adoption, zoom, eye midpoint, cancel and undo passed')
} catch (e) {
  await shot('focus-suggestion-error').catch(() => {})
  throw e
} finally {
  await close()
}
