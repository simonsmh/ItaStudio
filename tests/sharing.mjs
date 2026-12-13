// Real browser test of the public viewer, the private editor and the boundary between them.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch } from './harness.mjs'

const { page, base, ready, close, click, design, shot, call, download, log, urls, errors, engine } =
  await launch({ locale: 'zh-CN' })
const model = page.locator('.shared-viewer .read-canvas[data-state="ready"]')
const flat = page.locator('.read-flat canvas[data-state="ready"]')
const frame = () =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
const dimensions = async (width, height) => {
  await page.setViewportSize({ width, height })
  await frame()
}
const entered = () =>
  page.waitForFunction(
    async () => !!(await document.modelContext?.getTools())?.find((t) => t.name === 'itasha_get_design'),
  )
const noTools = async () =>
  assert.deepEqual(
    await page.evaluate(async () =>
      ((await document.modelContext?.getTools()) || [])
        .filter((t) => t.name.startsWith('itasha_'))
        .map((t) => t.name),
    ),
    [],
  )
const privateReads = () => page.evaluate(() => window.__privateReads)
const idle = async () => {
  assert.deepEqual(await privateReads(), [])
  assert.equal(await page.locator('.render-canvas').count(), 0)
  await noTools()
}
const pixels = () =>
  flat.evaluate((canvas) => {
    // Keep test readbacks from changing the viewer canvas acceleration mode.
    const scratch = document.createElement('canvas')
    scratch.width = canvas.width
    scratch.height = canvas.height
    const ctx = scratch.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(canvas, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    scratch.width = scratch.height = 1
    let a = 0,
      hash = 2166136261
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 32) a++
      hash = Math.imul(
        hash ^ (data[i] + 256 * data[i + 1] + 65536 * data[i + 2] + 16777216 * data[i + 3]),
        16777619,
      )
    }
    return { a, hash }
  })
const menu = async (label) => {
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: label, exact: true }).click()
}
const project = async () => {
  const { name, carId, paint, layers, scene, layout, wheels, skin } = await design()
  return { name, carId, paint, layers, scene, layout, wheels, skin }
}
const post = page.locator('.share-form')
const shareField = post.locator('.share-link input')
const privateText = 'REDACTED 473'
const visibleText = 'SUNSET 69'
const title = '光年 · 叠印'
try {
  await page.addInitScript(() => {
    window.__privateReads = []
    for (const method of ['open', 'deleteDatabase', 'databases']) {
      const handler = IDBFactory.prototype[method]
      if (handler)
        IDBFactory.prototype[method] = function (...args) {
          window.__privateReads.push([method, args[0] || ''])
          return handler.apply(this, args)
        }
    }
  })
  await page.goto(base + '?drive=neon&wrap=legacy#showcase=apex72&tip=1')
  await model.waitFor()
  await page.locator('.read-lesson[data-current=true]').waitFor()
  await idle()
  await shot('tour')
  await click('平面')
  const whole = await pixels()
  assert.ok(whole.a > 10000)
  await click('隐藏这一层')
  const omitted = await pixels()
  assert.notEqual(whole.hash, omitted.hash)
  await shot('tour-compare')
  await click('恢复这一层')
  assert.deepEqual(await pixels(), whole)
  await click('只看底漆')
  assert.notEqual((await pixels()).hash, whole.hash)
  await click('显示涂装')
  assert.deepEqual(await pixels(), whole)
  await page.locator('.read-lesson button[data-step="2"]').click()
  await page.locator('.read-flat canvas[data-face=hood][data-state=ready]').waitFor()
  await dimensions(390, 844)
  await shot('tour-phone')
  await click('3D')
  await model.waitFor()
  await click('全屏查看')
  await page.locator('.shared-viewer[data-immersive=true]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.shared-viewer[data-immersive=false]').waitFor()
  await idle()
  log('3D, mask, layer off and on, base paint and hood tour', whole, omitted)
  await dimensions(1320, 830)
  await page.goto(base + '?drive=pass#ita=1.damaged')
  await page.getByRole('alert').waitFor()
  await idle()
  await shot('broken')
  await click('打开编辑器')
  await ready()
  await entered()
  assert.ok((await privateReads()).length)
  const add = (text) =>
    call('add_text', {
      text,
      face: 'left',
      width: 0.22,
      x: 0.44,
      y: 0.53,
      font: 'narrow',
      color: '#ffce4f',
    })
  const hide = await add(privateText)
  await call('edit_layer', { id: hide.id, visible: false })
  await add(visibleText)
  await call('set_camera', { view: 'left', zoom: 1.15 })
  const before = await project()
  await menu('分享三维设计')
  await shareField.waitFor()
  assert.equal(await post.getByLabel('公开标题').inputValue(), '')
  await post.getByLabel('公开标题').fill(title)
  await post.getByLabel('署名').fill('PAPER CARS')
  await post.getByLabel('设计说明').fill('车窗留白，贴纸避开第三排光影。')
  await shareField.waitFor()
  const url = await shareField.inputValue()
  assert.ok(url.startsWith(base + '#ita=1.') && url.length <= 4096)
  assert.ok(!new URL(url).search)
  assert.equal(await post.locator('a').getAttribute('href'), url)
  await shot('share')
  const lite = JSON.parse(
    readFileSync(await download(() => click('下载精简工程', post), 'lite.ita'), 'utf8'),
  )
  assert.equal(lite.name, title)
  assert.ok(lite.layers.some((l) => l.text === visibleText))
  assert.ok(!JSON.stringify(lite).includes(privateText))
  assert.equal(lite.camera.view, 'left')
  assert.equal(lite.camera.zoom, 1.15)
  await dimensions(375, 812)
  await shot('share-mobile')
  await dimensions(1320, 830)
  const hash = new URL(url).hash
  await page.evaluate((h) => (location.hash = h), hash)
  await model.waitFor()
  await noTools()
  await page.getByRole('heading', { name: title, exact: true }).waitFor()
  assert.equal(await page.getByText(privateText, { exact: true }).count(), 0)
  await page.getByText(visibleText, { exact: true }).waitFor()
  await shot('reader')
  await click('创建副本')
  await page.locator('.read-confirm').waitFor()
  await shot('make-copy')
  await page.keyboard.press('Escape')
  await page.goBack()
  await ready()
  await entered()
  assert.deepEqual(await project(), before)
  await page.goForward()
  await model.waitFor()
  await noTools()
  await page.reload()
  await model.waitFor()
  await idle()
  await dimensions(360, 796)
  await shot('reader-mobile')
  await click('创建副本')
  await page.locator('.read-confirm').waitFor()
  await idle()
  await shot('copy-mobile')
  const copyName = '作品的独立副本'
  await page.getByLabel('副本名称').fill(copyName)
  await click('创建并编辑')
  await ready()
  await entered()
  const after = await design()
  assert.equal(after.name, copyName)
  assert.ok(!JSON.stringify(after).includes(privateText))
  assert.ok(after.layers.some((l) => l.text === visibleText))
  assert.equal(after.camera.view, 'left')
  assert.equal(after.camera.zoom, 1.15)
  await dimensions(1320, 830)
  await page.reload()
  await ready()
  await entered()
  assert.equal((await design()).name, copyName)
  await menu('工程版本库')
  const modal = page.locator('.modal-versions')
  const rows = modal.locator('.vr-row button')
  await rows.nth(1).waitFor()
  assert.equal(await rows.count(), 2)
  const thumbs = modal.locator('.vr-row .vr-thumb img')
  assert.equal(await thumbs.count(), 2)
  const thumbWidths = await thumbs.evaluateAll((nodes) =>
    Promise.all(
      nodes.map(async (el) => {
        await el.decode()
        return el.naturalWidth
      }),
    ),
  )
  assert.ok(thumbWidths.every((w) => w > 48 && w <= 186))
  await rows.filter({ hasNotText: copyName }).first().click()
  const old = JSON.parse(
    readFileSync(await download(() => click('导出 .ita', modal), 'previous.ita'), 'utf8'),
  )
  assert.ok(old.layers.some((l) => l.text === privateText && !l.visible))
  assert.equal(old.name, before.name)
  await shot('safety-version')
  log(
    'Anonymous preview, no tools or storage, copy, safety version and reload verified',
    engine,
    url.length,
  )
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('sharing-failure').catch(() => {})
  throw e
} finally {
  await close()
}
