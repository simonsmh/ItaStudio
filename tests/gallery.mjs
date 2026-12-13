/**
 * Browser regression for the built-in showcase. Use the standard ItaStudio
 * browser harness, e.g. ENGINE=cpu node tests/gallery.mjs after a production build.
 */
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, ready, start, close, click, design, shot, log, errors, urls } = await launch({
  locale: 'zh-CN',
})
const root = page.getByRole('dialog', { name: '精选展', exact: true })
const action = (label) => click(label, root)
const field = root.getByRole('searchbox')
const faces = root.getByRole('combobox')
const list = root.locator('.gallery-browse .gallery-scroll')
const select = (id) => root.locator('[data-gallery-entry="' + id + '"]')
const detail = (id) => root.locator('.gallery-detail[data-showcase="' + id + '"]')
const ids = () =>
  root.locator('[data-gallery-entry]').evaluateAll((nodes) => nodes.map((n) => n.dataset.galleryEntry))
const key = (k) => page.keyboard.press(k)
const current = () => page.evaluate(() => document.activeElement?.dataset.galleryEntry)
const identity = async () => {
  const { name, carId, paint, layers, scene, layout, activeFace, selected, selectedIds, skin, wheels } =
    await design()
  return { name, carId, paint, layers, scene, layout, activeFace, selected, selectedIds, skin, wheels }
}
const frame = () =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
async function fit(width, height) {
  await page.setViewportSize({ width, height })
  await frame()
  const bad = await root.evaluate((dialog) => {
    const b = dialog.getBoundingClientRect()
    const nodes = dialog.querySelectorAll(
      'header,button,a,.gallery-caption,.gallery-query,.gallery-scroll,.gallery-palette,.gallery-tip,.gallery-controls',
    )
    return [...nodes]
      .filter((el) => el.offsetParent !== null)
      .filter((el) => {
        const box = el.getBoundingClientRect()
        return box.right > b.right + 1 || box.left < b.left - 1 || el.scrollWidth > el.clientWidth + 1
      })
      .map((el) => [el.className, el.scrollWidth - el.clientWidth])
  })
  assert.deepEqual(bad, [], width + ' × ' + height + ' clipping')
}
async function open() {
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '精选展', exact: true }).click()
  await root.waitFor()
  await root
    .locator('.gallery-photo img')
    .evaluateAll((list) => Promise.all(list.map((img) => img.decode())))
  await page.evaluate(() => document.fonts.ready)
}
try {
  await start()
  await ready()
  const project = await identity()
  await open()
  assert.ok(await root.evaluate((el) => el.matches(':modal')))
  const all = await ids()
  assert.equal(new Set(all).size, 10)
  const covers = await root
    .locator('img')
    .evaluateAll((nodes) => nodes.map((el) => [el.naturalWidth, el.naturalHeight, el.alt]))
  assert.equal(covers.length, all.length)
  assert.ok(covers.every(([w, h, alt]) => w >= 1024 && w * 9 === h * 16 && alt))
  assert.equal(
    await root.locator('.gallery-contribution a').getAttribute('href'),
    'https://github.com/simonsmh/ItaStudio/blob/main/docs/contributing-designs.md',
  )
  assert.equal(await root.locator('.gallery-count').innerText(), '10 件作品 · 30 条技法')
  await page.mouse.move(1, 1)
  await shot('gallery-desktop')
  await action('角色痛车')
  const heroes = await ids()
  assert.ok(heroes.includes('dew') && heroes.includes('fan') && !heroes.includes('crane'))
  await action('图形涂装')
  const graphics = await ids()
  assert.ok(graphics.includes('apex72') && !graphics.includes('dew'))
  assert.deepEqual([...heroes, ...graphics].sort(), [...all].sort())
  await action('全部设计')
  await key('/')
  assert.ok(await field.evaluate((el) => el === document.activeElement))
  await field.fill('ＦＤ３Ｓ 扇骨')
  assert.deepEqual(await ids(), ['fan'])
  assert.match(await root.locator('.gallery-hit').innerText(), /扇骨/)
  await field.press('Escape')
  assert.equal(await field.inputValue(), '')
  assert.ok(await root.isVisible())
  await faces.selectOption('rear')
  assert.deepEqual(await ids(), ['tide'])
  await select('tide').click()
  await detail('tide').waitFor()
  assert.equal(await detail('tide').locator('[data-matched] button').getAttribute('data-tip'), '2')
  assert.ok(await root.getByRole('button', { name: '下一件作品' }).isDisabled())
  await key('Escape')
  await list.waitFor()
  assert.equal(await current(), 'tide')
  assert.equal(await faces.inputValue(), 'rear')
  await field.fill('无法匹配的设计')
  assert.deepEqual(await ids(), [])
  await action('重置筛选')
  assert.deepEqual(await ids(), all)
  assert.equal(await faces.inputValue(), 'all')
  await select('fan').focus()
  const scroll = await list.evaluate((el) => el.scrollTop)
  assert.ok(scroll > 0)
  await key('Enter')
  await detail('fan').waitFor()
  await key('ArrowRight')
  await detail(all[(all.indexOf('fan') + 1) % all.length]).waitFor()
  await key('ArrowLeft')
  await detail('fan').waitFor()
  await key('Escape')
  await list.waitFor()
  assert.equal(await current(), 'fan')
  assert.ok(Math.abs(scroll - (await list.evaluate((el) => el.scrollTop))) < 2)
  log('Gallery filters, source tip, keyboard focus and scroll restoration verified')

  await select('dew').click()
  await detail('dew').waitFor()
  await fit(1320, 830)
  await shot('gallery-detail')
  const context = page.context()
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await action('复制作品链接')
  const expected = new URL('.', page.url()).href + '#showcase=dew'
  await root.getByText('已复制作品链接', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected)
  const swatch = root.locator('.gallery-palette button').first()
  await swatch.click()
  await root
    .locator('.gallery-response')
    .getByText(/已复制色值/)
    .waitFor()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await swatch.innerText())
  // Opt out inside this isolated test page and exercise the accessible fallback.
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }),
  )
  await action('复制作品链接')
  const manual = root.locator('.gallery-manual input')
  await manual.waitFor()
  assert.equal(await manual.inputValue(), expected)
  assert.ok(await manual.evaluate((el) => el.selectionEnd === el.value.length && el.selectionStart === 0))
  await key('Escape')
  await manual.waitFor({ state: 'detached' })
  assert.ok(await detail('dew').isVisible())
  await page.evaluate(() => Reflect.deleteProperty(navigator, 'clipboard'))
  for (const size of [
    [320, 568],
    [844, 390],
    [760, 1024],
    [390, 844],
  ])
    await fit(...size)
  await root.locator('.gallery-methods').scrollIntoViewIfNeeded()
  await shot('gallery-techniques-phone')
  await action('返回精选展')
  await fit(390, 844)
  await list.evaluate((el) => (el.scrollTop = 0))
  await shot('gallery-phone')
  await faces.selectOption('roof')
  await action('角色痛车')
  assert.deepEqual(await ids(), ['soda'])
  await select('soda').click()
  await detail('soda').locator('button[data-tip="2"]').click()
  await page.locator('.shared-viewer').waitFor()
  await page.locator('.shared-viewer [data-action="gallery"]').click()
  await detail('soda').waitFor()
  await key('Escape')
  await list.waitFor()
  assert.equal(await current(), 'soda')
  await key('Escape')
  await root.waitFor({ state: 'detached' })
  await frame()
  assert.ok(await page.locator('.file-name').evaluate((el) => el === document.activeElement))
  assert.deepEqual(await identity(), project)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Gallery links, clipboard fallback, phone and 3D handoff verified without changing the project')
} finally {
  await close()
}
