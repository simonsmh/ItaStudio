import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch } from './harness.mjs'

const { base, page, ready, shot, click, call, design, download, log, errors, urls, close } = await launch({
  screen: { width: 1440, height: 900 },
  touch: true,
})
const modal = page.getByRole('dialog', { name: '角色配色册' })
const sample = modal.locator('button.colorway-sample')
const search = modal.getByRole('searchbox')
const filter = modal.getByLabel('配色作品')
const action = (name) => click(name, modal)
const waitForPreviews = async () => {
  await modal.waitFor()
  await sample.nth(2).waitFor()
  const previews = await sample.locator('img').evaluateAll(async (imgs) => {
    await Promise.all(imgs.map((i) => i.decode()))
    return imgs.map((i) => ({ w: i.naturalWidth, h: i.naturalHeight, url: i.src }))
  })
  assert.equal(previews.length, 3)
  assert.ok(previews.every((i) => i.w === 1536 && i.h === 384))
  assert.equal(new Set(previews.map((i) => i.url)).size, 3)
}
const checkFit = async () => {
  const [w, h] = await modal.evaluate((d) => [
    d.scrollWidth - d.clientWidth,
    d.scrollHeight - d.clientHeight,
  ])
  assert.ok(w <= 1, 'horizontal overflow ' + w)
  if (page.viewportSize().height >= 720) assert.ok(h <= 1, 'vertical overflow ' + h)
}
const menu = async () => {
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '角色配色册' }).click()
  await modal.waitFor()
}
const back = async () => {
  await modal.waitFor({ state: 'detached' })
  await ready()
  await call('inspect_view')
}
try {
  await page.goto(base + '?palette=lily&colorway=contrast&renderer=cpu', { waitUntil: 'domcontentloaded' })
  await ready()
  await waitForPreviews()
  const before = await design()
  assert.equal(before.mainAsset, 'lily')
  assert.equal(before.carId, 'model3')
  assert.equal(
    await modal.getByRole('button', { name: '对比色', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  assert.equal(
    await modal.getByRole('button', { name: '新建 Model 3', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  await checkFit()
  await shot('01-lily')
  await action('复制标准方案链接')
  await modal
    .locator('.colorway-share button')
    .filter({ hasText: '已复制' })
    .or(modal.getByLabel('标准方案链接'))
    .first()
    .waitFor()
  const fallback = modal.getByLabel('标准方案链接')
  if (await fallback.count())
    assert.equal(await fallback.inputValue(), base + '?palette=lily&colorway=contrast')
  await call('apply_preset', { id: 'lily', target: 'design', colorway: 'contrast' }, true)
  assert.deepEqual(await design(), before)
  const file = await download(() => action('下载色样工程'), 'lily-contrast.ita')
  const project = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(project.hero, 'lily')
  assert.equal(project.paint.accent, '#43887a')
  assert.equal(project.camera.view, 'free')
  assert.equal(project.layers.filter((l) => l.slot === 'main').length, 2)
  await action('以此新建')
  await back()
  const newProject = await design()
  assert.deepEqual(newProject.layers, project.layers)
  assert.deepEqual(newProject.paint, project.paint)
  await shot('02-new')
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, before.layers)
  await page.locator('.topbar input[type=file]').setInputFiles(file)
  await page.getByText('工程已打开', { exact: true }).waitFor()
  await ready()
  assert.deepEqual((await design()).layers, project.layers)
  await call('history', { action: 'undo' })
  log('Shared palette, safe preview, download, new project, reopen and undo passed')

  await call('set_vehicle', { id: 'su7' })
  await call('set_scene', { scene: 'coast', time: 'dawn' })
  const manual = await call('add_text', { text: 'MY CAR', face: 'left', x: 0.5, y: 0.55, width: 0.1 })
  await call('edit_layer', { id: manual.id, locked: true })
  await call('inspect_view')
  const original = await design()
  await menu()
  await waitForPreviews()
  await action('配色下一页')
  assert.match(await modal.locator('.colorway-pages').innerText(), /2 \/ 45/)
  await action('配色上一页')
  await filter.selectOption('明日方舟')
  assert.match(await modal.locator('.colorway-pages').innerText(), /521/)
  await search.fill('不会存在的角色zzz')
  await modal.getByText('没有匹配的角色').waitFor()
  assert.equal(await modal.getByRole('button', { name: '套用到当前车' }).isEnabled(), false)
  await action('清空配色筛选')
  await filter.selectOption('崩坏：星穹铁道')
  await search.fill('流萤')
  await search.fill('大黑塔')
  await modal.locator('.colorway-heading h3').filter({ hasText: '大黑塔' }).waitFor()
  await modal.getByLabel('配色主题').selectOption('atlas')
  await waitForPreviews()
  await action('相近色')
  await checkFit()
  await shot('03-herta')
  assert.deepEqual((await design()).layers, original.layers)
  await action('套用到当前车')
  await back()
  const applied = await design()
  assert.equal(applied.carId, 'su7')
  assert.equal(applied.mainAsset, 'hsr-the-herta')
  assert.deepEqual(applied.scene, original.scene)
  assert.ok(applied.layers.some((l) => l.id === manual.id && l.locked && l.text === 'MY CAR'))
  await shot('04-applied')
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, original.layers)
  log('Paging, filters, rapid switching, SU7, manual layer and camera preservation passed')

  await page.setViewportSize({ width: 390, height: 844 })
  await menu()
  await search.fill('lily')
  await action('新建 Model 3')
  await waitForPreviews()
  await action('主题色')
  await checkFit()
  await shot('05-mobile')
  await action('整车方案库')
  await page.getByRole('dialog', { name: '整车方案库' }).waitFor()
  await click('角色配色册', page.getByRole('dialog', { name: '整车方案库' }))
  await waitForPreviews()
  await action('关闭对话框')
  await back()
  assert.deepEqual((await design()).layers, original.layers)
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
  log('Mobile presentation, gallery switching and non-destructive close passed')
} catch (e) {
  await shot('failure').catch(() => {})
  throw e
} finally {
  await close()
}
