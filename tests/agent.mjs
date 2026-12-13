import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const { page, start, close, ready, design, shot, call, click, log, errors, urls, download } = await launch()
try {
  // In addition to the actual document.modelContext, verify the two
  // navigator APIs with host doubles. Do not install a bridge in the app.
  await page.addInitScript(() => {
    const tools = []
    const registerTool = (tool) => {
      tools.push(tool)
    }
    const provideContext = ({ tools }) => tools.forEach(registerTool)
    const context = sessionStorage.getItem('legacy') ? { provideContext } : { registerTool }
    Object.defineProperty(navigator, 'modelContext', { value: context, configurable: true })
    Object.defineProperty(window, 'legacyTest', { value: tools })
  })
  await start()
  await ready()
  const names = await page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name))
  const compare = async () => {
    const registered = await page.evaluate(() => window.legacyTest.map((t) => t.name))
    assert.equal(names.length, new Set(names).size)
    assert.ok(registered.length >= 24)
    assert.deepEqual(registered.sort(), names.sort())
  }
  await compare()
  const legacy = async (name, args = {}) =>
    page.evaluate(
      async ([name, args]) => {
        const result = await window.legacyTest.find((t) => t.name === 'itasha_' + name).execute(args)
        return { isError: result.isError, ...JSON.parse(result.content[0].text) }
      },
      [name, args],
    )
  const p = await design()
  const initial = await call('inspect_view')
  const point = async (x, y) =>
    call('inspect_view', {
      point: {
        x: (x - initial.canvas.left) / initial.canvas.width,
        y: (y - initial.canvas.top) / initial.canvas.height,
      },
    })
  assert.equal((await point(706, 316)).hit, null)
  assert.equal((await point(630, 487)).hit.face, 'left')
  assert.deepEqual((await legacy('get_design')).data.layers, p.layers)
  assert.equal((await legacy('edit_layer', { id: 'bogus', x: 0.25 })).isError, true)
  const main = p.layers.find((l) => l.slot === 'main' && l.face === 'left')
  const detail = await call('focus_layer', { id: main.id })
  assert.equal(detail.view, 'left')
  assert.ok(detail.zoom > 2)
  const focus = await call('inspect_view', { point: { x: 0.419, y: 0.5 } })
  assert.equal(focus.hit.face, 'left')
  assert.equal(focus.layerId, main.id)
  await shot('29-zoom')
  await call('set_camera', { view: 'free' })
  const pos = await legacy('edit_layer', { id: main.id, x: 0.535, rotation: -5 })
  assert.ok(pos.ok)
  assert.equal(pos.data.x, 0.535)
  assert.equal((await design()).layers.find((l) => l.id === main.id).rotation, -5)
  await call('history', { action: 'undo' })
  const colors = await call('recommend_paint')
  assert.equal(colors.assetId, 'lily')
  assert.equal(colors.contrast.length, 3)
  assert.match(colors.contrast[0].primary, /^#[A-Fa-f0-9]{6}$/)
  assert.notEqual(colors.analogous[0].accent, colors.contrast[0].accent)
  assert.deepEqual((await design()).paint, p.paint)
  const applied = await call('set_paint', colors.contrast[0])
  assert.equal(applied.accent, colors.contrast[0].accent)
  await call('history', { action: 'undo' })
  const cam = await call('set_camera', { view: 'right', zoom: 1.42, panY: 0.15, panX: -0.08 })
  assert.equal((await design()).activeFace, 'right')
  assert.equal(cam.panY, 0.15)
  assert.equal(cam.panX, -0.08)
  await call('set_camera', { view: 'left' })
  await call('replace_asset', { layerId: main.id, assetId: 'unknown' }, true)
  const mirrored = await call('replace_asset', { layerId: main.id, assetId: 'yae', all: true })
  assert.equal(mirrored.length, 2)
  assert.equal(mirrored[0].x, main.x)
  assert.notEqual(mirrored[0].flipX, mirrored[1].flipX)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, p.layers)
  const copies = await call('list_library', { kind: 'cars' })
  assert.equal(copies.cars.find((c) => c.id === 'r8').nativeUV, false)
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: /WebMCP/ }).click()
  await page.getByText(/浏览器原生.*Navigator/).waitFor()
  await click('检测协议并读取当前设计')
  await page.getByText(/已通过协议读取/).waitFor()
  const target = page.getByRole('combobox', { name: '车身区域' })
  await target.selectOption('rear')
  await page.getByText('查看贴图指令', { exact: true }).click()
  const prompt = await page
    .locator('details[open] p')
    .filter({ hasText: 'itasha_import_asset' })
    .innerText()
  assert.match(prompt, /face="rear"/)
  assert.match(prompt, /itasha_get_surface/)
  await page.getByRole('button', { name: '复制车尾贴图指令' }).waitFor()
  await page.getByText('查看贴图指令', { exact: true }).click()
  await target.selectOption('left')
  assert.deepEqual((await design()).layers, p.layers)
  await shot('22-webmcp')
  log(names.length, 'native tools and legacy registration, colors, camera, replacement, diagnostics passed')
  await click('图层', page.getByRole('navigation'))
  await call('manage_layer', { id: main.id, operation: 'select' })
  await page.getByRole('switch', { name: /同步未锁定/ }).click()
  const buf = await sharp({ create: { width: 4096, height: 2048, channels: 4, background: '#41ffb7' } })
    .png()
    .toBuffer()
  await page
    .getByLabel('选择替换图片')
    .setInputFiles({ name: '高清样图.png', mimeType: 'image/png', buffer: buf })
  await page.getByText('高清样图', { exact: true }).first().waitFor()
  const replaced = (await design()).layers.filter((d) => d.name === '高清样图')
  assert.equal(replaced.length, 2)
  assert.equal(replaced[0].id, main.id)
  assert.equal(replaced[0].width, main.width)
  assert.equal(replaced[0].ratio, 2)
  const review = await call('check_layout', { face: 'left' })
  assert.deepEqual(review.layers.find((l) => l.layerId === main.id).sourcePixels, [4096, 2048])
  await shot('23-replace')
  const check = await call('get_design', { checkShare: true })
  assert.equal(check.sharing.linkEligible, false)
  assert.equal(check.sharing.reason, 'image')
  assert.equal(check.sharing.uploads, 1)
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '分享三维设计' }).click()
  const form = page.locator('.modal-share')
  await form.locator('.share-reason').waitFor()
  assert.equal(await form.locator('.share-link, a').count(), 0)
  const compact = await download(() => click('下载精简工程', form), 'share-4096.ita')
  const share = JSON.parse(readFileSync(compact, 'utf8'))
  assert.equal(share.name, 'ItaStudio')
  assert.equal(share.uploads.length, 1)
  assert.deepEqual(Buffer.from(share.uploads[0].image.split(',')[1], 'base64'), buf)
  assert.ok(!JSON.stringify(share).includes('高清样图'))
  await shot('23-offline-share')
  await click('关闭对话框', form)
  await form.waitFor({ state: 'hidden' })
  await page.locator('.file-name').click()
  const file = await download(
    () => page.getByRole('menuitem', { name: '下载工程' }).click(),
    'with-4096.ita',
  )
  const project = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(project.uploads.length, 1)
  assert.deepEqual(Buffer.from(project.uploads[0].image.split(',')[1], 'base64'), buf)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, p.layers)
  await page.evaluate(() => sessionStorage.setItem('legacy', 'provideContext'))
  await page.reload()
  await ready()
  await compare()
  assert.equal((await legacy('get_design')).data.name, p.name)
  log('PNG retained byte-for-byte, trimmed export, positions and undo, legacy provideContext passed')
  // Hosts that lack an unregister API may retain a reference. Such tools
  // must still reject requests after the user switches to a read-only link.
  await page.evaluate(() => (location.hash = 'ita=1.invalid'))
  await page.locator('.read-pending [role=alert]').waitFor()
  assert.equal((await legacy('get_design')).isError, true)
  assert.equal((await legacy('set_paint', { base: '#ffffff' })).isError, true)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('agent-error').catch(() => {})
  throw e
} finally {
  await close()
}
