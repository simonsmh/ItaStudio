// Opening a preview in a second tab is a common workflow. A newer copy must
// survive subsequent edits and pagehide in the original, now stale editor.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { base, page, close, start, ready, design, call, errors, click, shot, log } = await launch()
const [second] = await Promise.all([
  page.waitForEvent('popup'),
  page.evaluate(() => {
    window.open('about:blank', '_blank')
  }),
])
second.on('pageerror', (error) => errors.push(error))
const view = second.locator('.render-canvas[data-state=ready]')
const headline = second.locator('.file-name')
second.setDefaultTimeout(60000)
const save = page.locator('button.saved')
try {
  await start()
  await ready()
  const before = await design()
  await call('set_paint', { base: '#261822' })
  await save.click()
  await page.getByText('已保存到此浏览器', { exact: true }).waitFor()
  await second.goto(base + '#showcase=crane')
  await second.locator('.read-canvas[data-state=ready]').waitFor()
  await click('创建副本', second)
  const title = '纸鹤 · 新副本'
  await second.getByLabel('副本名称').fill(title)
  await click('创建并编辑', second)
  await view.waitFor()
  assert.equal(await headline.innerText(), title)
  await page.bringToFront()
  await call('set_paint', { base: '#2584dc' })
  await page.locator('button.saved.unsaved').waitFor()
  assert.equal((await design()).paint.base, '#2584dc')
  assert.equal((await design()).carId, before.carId)
  await save.click()
  const history = page.locator('.modal-versions')
  await history.locator('.vr-row button').nth(1).waitFor()
  await click('新建版本', history)
  const backup = '旧标签页 · 蓝色'
  await history.getByLabel('版本名称').fill(backup)
  await click('保存版本', history)
  await history.locator('.vr-entry-head h3').filter({ hasText: backup }).waitFor()
  await shot('conflict-resolved')
  await page.reload()
  await ready()
  assert.equal((await design()).name, title)
  await second.reload()
  await view.waitFor()
  assert.equal(await headline.innerText(), title)
  await page.bringToFront()
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '工程版本库', exact: true }).click()
  await history.locator('.vr-row button').nth(2).waitFor()
  assert.equal(await history.locator('.vr-row button').count(), 3)
  await history.locator('.vr-row button').filter({ hasText: backup }).waitFor()
  log('Concurrent tabs kept the active copy, outgoing draft and a manual version of the older tab')
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('tabs-failure').catch(() => {})
  throw e
} finally {
  await close()
}
