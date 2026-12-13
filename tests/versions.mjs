/** Browser regression. Run with ENGINE=cpu and an isolated preview, like tests/browser.mjs. */
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, base, start, close, ready, shot, click, errors, call, design, download, log } = await launch({
  screen: { width: 1440, height: 900 },
})
const modal = page.getByRole('dialog', { name: '工程版本库' })
const rows = modal.locator('.vr-row button')
const byTitle = (title) => rows.filter({ hasText: title }).first()
const btn = (name) => modal.getByRole('button', { name, exact: true })
const titleInput = (name = '版本名称') => modal.getByRole('textbox', { name, exact: true })
const waitImage = () =>
  modal
    .locator('.vr-picture img:not(.vr-bleed)')
    .first()
    .evaluate((el) => el.decode())
const snap = async (name) => {
  await shot('versions-' + name)
}
const bounds = async () => {
  const overflow = await modal.evaluate((d) => {
    const rect = d.getBoundingClientRect(),
      issues = []
    if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth + 0.5 || rect.bottom > innerHeight + 0.5)
      issues.push('dialog')
    for (const el of d.querySelectorAll(
      '.vr-main,.vr-rows,.vr-content,.vr-timeline,.vr-actions,.vr-pair,.vr-form',
    )) {
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 2)
        issues.push(el.className + ' ' + el.scrollWidth + '/' + el.clientWidth)
    }
    for (const el of d.querySelectorAll('.vr-actions > button')) {
      const r = el.getBoundingClientRect()
      if (
        r.width > 0 &&
        (r.left < rect.left || r.right > rect.right || r.bottom > rect.bottom || r.top < rect.top)
      )
        issues.push(el.innerText || el.ariaLabel)
    }
    return issues
  })
  assert.deepEqual(overflow, [])
}
const resize = async (width, height) => {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
}
const open = async () => {
  await page.locator('.topbar .file-name').click()
  await page.getByRole('menuitem', { name: '工程版本库' }).click()
  await modal.waitFor()
  await modal.locator('.vr-desk').waitFor()
}
const exit = async () => {
  await click('关闭对话框', modal)
  await modal.waitFor({ state: 'hidden' })
}
const save = async (title, note) => {
  const input = titleInput()
  await input.fill('')
  assert.ok(await btn('保存版本').isDisabled())
  await input.fill(title)
  await titleInput('版本说明').fill(note)
  await waitImage()
  await click('保存版本', modal)
  await modal.locator('.vr-entry-head h3').filter({ hasText: title }).waitFor()
  await waitImage()
}
const readFile = async (file) =>
  JSON.parse(readFileSync(await download(() => click('导出 .ita', modal), file), 'utf8'))

try {
  await start()
  await ready()
  assert.equal(new URL(page.url()).origin, new URL(base).origin)
  assert.match(await page.title(), /ItaStudio/)
  assert.equal(await page.locator('vite-error-overlay').count(), 0)
  log('studio ready', page.url(), await page.title())
  await call('set_camera', { view: 'left', zoom: 1.12, panX: 0.05 })
  const first = await design()
  await open()
  await titleInput().waitFor()
  await waitImage()
  await snap('save')
  const a = '月影 · 车身线稿'
  const b = '玫瑰海岸 · 试色'
  const c = '月影 · 海风分支'
  await save(a, '保留原厂轮毂与白色底漆，左侧检查车门位置。')
  assert.equal(await rows.count(), 1)
  await snap('detail')
  await exit()
  log('saved first snapshot')
  await call('set_paint', { base: '#ed6c8e', line: '#321241', finish: 'matte' })
  const layer = await call('add_text', {
    face: 'left',
    text: 'ROSE COAST',
    x: 0.29,
    y: 0.57,
    width: 0.118,
    color: '#ffffff',
    font: 'narrow',
  })
  await call('set_camera', { view: 'right', zoom: 1.16, panX: -0.04, panY: 0.08 })
  const second = await design()
  await open()
  await click('新建版本', modal)
  await save(b, '更换车漆，加入 ROSE COAST 字标。')
  assert.equal(await rows.count(), 2)
  await byTitle(a).click()
  await click('比较', modal)
  await modal.locator('.vr-picker select').waitFor()
  await modal
    .locator('.vr-pair img:not(.vr-bleed)')
    .last()
    .evaluate((el) => el.decode())
  await modal.locator('.vr-picker select').selectOption({ index: 1 })
  await modal
    .locator('.vr-pair img:not(.vr-bleed)')
    .nth(1)
    .evaluate((el) => el.decode())
  await modal.locator('.vr-add').filter({ hasText: '新增 1' }).first().waitFor()
  assert.equal((await design()).paint.base, second.paint.base)
  assert.match(await modal.locator('.vr-delta-table').innerText(), /磨砂/)
  await bounds()
  await snap('compare')
  const swatch = modal.locator('.vr-color-values').last()
  await swatch.locator('summary').click()
  assert.equal(
    (await swatch.locator('code').first().textContent()).toLowerCase(),
    second.paint.base.toLowerCase(),
  )
  await swatch.locator('summary').click()
  await modal.locator('.vr-layer-changes summary').click()
  await modal.locator('.vr-layer-changes li').first().waitFor()
  await modal.locator('.vr-layer-changes li').first().scrollIntoViewIfNeeded()
  await snap('layer')
  log('read-only comparison, paint and layer changes')
  await click('返回版本', modal)
  const old = await readFile('versions-original.ita')
  assert.equal(old.paint.base, first.paint.base)
  assert.equal(old.camera.view, 'left')
  assert.equal(old.camera.zoom, 1.12)
  assert.equal(
    old.layers.some((l) => l.id === layer.id),
    false,
  )
  await click('从此版继续', modal)
  await titleInput('分支名称').fill(c)
  await titleInput('版本说明').fill('从白色车漆继续设计。')
  await snap('branch')
  await click('创建并打开', modal)
  await modal.waitFor({ state: 'hidden' })
  log('branched', (await design()).name, (await design()).paint.base)
  assert.equal((await design()).paint.base, first.paint.base)
  await page.locator('.topbar .file-name').filter({ hasText: c }).waitFor()
  assert.equal((await design()).camera.view, 'left')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  const reboot = await design()
  assert.equal(reboot.name, c)
  assert.equal(reboot.camera.view, 'left')
  assert.equal(reboot.camera.zoom, old.camera.zoom)
  await open()
  await modal.locator('.vr-entry-head').waitFor()
  await waitImage()
  assert.equal(await rows.count(), 4)
  await snap('timeline')
  const branch = await readFile('versions-branch.ita')
  assert.equal(branch.name, c)
  assert.deepEqual(branch.camera, old.camera)
  await byTitle('草稿备份').click()
  const outgoing = await readFile('versions-outgoing.ita')
  assert.equal(outgoing.camera.view, 'right')
  assert.equal(outgoing.camera.zoom, 1.16)
  assert.equal(outgoing.paint.base, second.paint.base)
  assert.equal(
    outgoing.layers.some((l) => l.id === layer.id),
    true,
  )
  log('produced independent branch and retained outgoing draft')
  await exit()
  await resize(390, 844)
  await open()
  await rows.first().waitFor()
  await bounds()
  await snap('mobile-history')
  const search = modal.getByRole('searchbox')
  await search.fill('ROSE COAST')
  assert.equal(await rows.count(), 1)
  await search.fill('not-in-any-snapshot')
  assert.equal(await rows.count(), 0)
  await click('清空搜索', modal)
  await modal.locator('.vr-storage button').click()
  await modal.locator('.vr-storage div:not([hidden]) p').first().waitFor()
  await bounds()
  await modal.locator('.vr-storage button').click()
  await byTitle(a).click()
  await waitImage()
  await bounds()
  await snap('mobile-detail')
  await click('比较', modal)
  await modal.locator('.vr-delta').waitFor()
  await bounds()
  await snap('mobile-compare')
  await page.keyboard.press('Escape')
  await btn('从此版继续').waitFor({ timeout: 8000 })
  await resize(320, 640)
  await bounds()
  await snap('small')
  await click('从此版继续', modal)
  await titleInput('分支名称').waitFor()
  await bounds()
  await snap('small-branch')
  await click('取消', modal)
  await click('删除版本', modal)
  await btn('确认删除').waitFor()
  assert.equal(await btn('取消').evaluate((el) => document.activeElement === el), true)
  await bounds()
  await snap('mobile-delete')
  await page.keyboard.press('Escape')
  await btn('删除版本').waitFor({ timeout: 8000 })
  await resize(844, 390)
  await rows.first().waitFor()
  await bounds()
  assert.equal(await rows.count(), 4)
  await snap('landscape')
  await resize(760, 600)
  await bounds()
  await click('删除版本', modal)
  await btn('确认删除').waitFor()
  await bounds()
  await click('确认删除', modal)
  await byTitle(a).waitFor({ state: 'hidden' })
  await byTitle(c).click()
  await modal.locator('.vr-origin').filter({ hasText: '已删除' }).waitFor()
  assert.equal(await rows.count(), 3)
  assert.equal((await design()).name, c)
  assert.equal((await design()).paint.base, first.paint.base)
  log('search, phone and landscape layouts, delete cancel and branch independence')
  await exit()
  assert.equal(await page.locator('vite-error-overlay').count(), 0)
  assert.equal(errors.length, 0, errors.map(String).join('\n'))
} catch (error) {
  await snap('failure').catch(() => {})
  throw error
} finally {
  await close()
}
