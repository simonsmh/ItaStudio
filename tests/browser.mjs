import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { unzipSync } from 'fflate'
import { launch } from './harness.mjs'
const { page, start, close, click, tab, ready, shot, call, design, download, log, urls, errors } =
  await launch()
try {
  await start()
  await ready()
  log('ready', await page.locator('.render-canvas').evaluate((c) => [c.width, c.height]))
  await shot('01-start')
  const names = await page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name))
  assert.ok(names.length >= 15)
  const p = await design(),
    count = p.layers.length
  assert.equal(p.mainAsset, 'lily')
  assert.equal(p.carId, 'model3')
  const surface = await call('get_surface', { face: 'left', x: 0.17, y: 0.67, width: 0.09 })
  assert.ok(surface.measured)
  assert.equal(surface.atPoint, false)
  assert.ok(surface.intervals[0].ranges.length > 0)
  assert.ok((await call('get_surface', surface.suggested)).atPoint)
  const lily = await call('list_library', { query: '莉莉' })
  assert.ok(lily.assets.some((a) => a.id === 'lily'))
  assert.ok(lily.assets.some((a) => a.id === 'lily-chibi'))
  const png = await sharp('public/stickers/lily-chibi.webp').png().toBuffer()
  const drop = async (x, y, fileName) => {
    const transfer = await page.evaluateHandle(
      ({ src, fileName }) => {
        const data = new DataTransfer()
        const bytes = Uint8Array.from(atob(src), (c) => c.charCodeAt(0))
        data.items.add(new File([bytes], fileName, { type: 'image/png' }))
        return data
      },
      { src: png.toString('base64'), fileName },
    )
    for (const event of ['dragenter', 'dragover', 'drop'])
      await page
        .locator('.render-canvas')
        .dispatchEvent(event, { clientX: x, clientY: y, dataTransfer: transfer })
    await transfer.dispose()
  }
  await drop(706, 316, 'glass-test.png')
  await page.getByText(/车窗、车轮和车牌/).waitFor()
  assert.equal((await design()).layers.length, count)
  await drop(630, 487, '透明莉莉.png')
  await page.locator('.layer-select[aria-pressed=true]').getByText('透明莉莉').waitFor()
  const d = (await design()).layers.at(-1)
  assert.equal(d.name, '透明莉莉')
  assert.equal(d.face, 'left')
  await page.mouse.move(630, 487)
  await page.mouse.down()
  await page.mouse.move(668, 499, { steps: 4 })
  await page.mouse.up()
  const moved = (await design()).layers.find((a) => a.id === d.id)
  assert.ok(moved.x > d.x, 'direct move was not applied')
  await page.keyboard.press('Control+z')
  assert.equal((await design()).layers.find((a) => a.id === d.id).x, d.x)
  await page.keyboard.press('Control+Shift+z')
  assert.equal((await design()).layers.find((a) => a.id === d.id).x, moved.x)
  for (const [handle, key] of [
    ['.size-handle', 'width'],
    ['.spin-handle', 'rotation'],
  ]) {
    const box = await page.locator(handle).boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 47, y + 24, { steps: 3 })
    await page.mouse.up()
    assert.notEqual((await design()).layers.at(-1)[key], moved[key])
    await page.keyboard.press('Control+z')
    assert.equal((await design()).layers.at(-1)[key], moved[key])
  }
  log('PNG drop, protection, handles and direct manipulation passed', d.face)
  await call('edit_layer', { id: d.id, width: 0.14, opacity: 0.85, rotation: -12 })
  await call(
    'edit_layout',
    {
      changes: [
        { id: d.id, x: 0.42 },
        { id: 'bad-layer', opacity: 0.5 },
      ],
    },
    true,
  )
  assert.equal((await design()).layers.find((a) => a.id === d.id).x, moved.x)
  await call('edit_layout', {
    changes: [
      { id: d.id, x: 0.42, y: 0.36 },
      { id: d.id, rotation: 6 },
    ],
  })
  const text = await call('add_text', {
    text: 'LILY 03',
    face: 'left',
    x: 0.27,
    y: 0.59,
    width: 0.083,
    color: '#ffffff',
    font: 'narrow',
  })
  const copy = await call('manage_layer', { id: text.id, operation: 'copy' })
  await call('manage_layer', { id: copy.id, operation: 'delete' })
  const [mirror] = await call('mirror_side', { from: 'left', layerId: text.id })
  assert.equal(mirror.flipX, false)
  assert.equal(mirror.face, 'right')
  await call('history', { action: 'undo' })
  assert.ok(!(await design()).layers.find((d) => d.id === mirror.id))
  await call('history', { action: 'redo' })
  await call('place_asset', { assetId: 'sakura', face: 'left', x: 0.47, y: 0.59, width: 0.064 })
  await call('set_paint', { finish: 'satin', coat: 0.67, metal: 0.24 })
  await call('set_camera', { view: 'left', zoom: 1 })
  await shot('02-edit')
  await call('set_vehicle', { id: 'supra' })
  await ready()
  await call('set_scene', { scene: 'hills', weather: 'sun', exposure: 0.12 })
  await ready()
  await call('auto_layout', {
    assetId: 'lily',
    mode: 'flow',
    scheme: 'contrast',
    avoid: true,
    mirror: true,
  })
  const result = await design()
  assert.ok(result.layers.some((a) => a.name === '透明莉莉'))
  assert.equal(result.layout.mode, 'flow')
  assert.equal(result.carId, 'supra')
  assert.equal(result.scene.scene, 'hills')
  assert.equal(result.paint.finish, 'satin')
  log('native WebMCP commands, atomic failure and history passed')
  await call('set_camera', { view: 'free' })
  await click('场景', page.getByRole('navigation'))
  await click('雨天')
  assert.equal((await design()).scene.weather, 'rain')
  await click('车漆', page.getByRole('navigation'))
  await click('磨砂')
  assert.equal((await design()).paint.finish, 'matte')
  await page.getByLabel('底漆色值').fill('b8b1f0')
  await page.getByLabel('底漆色值').press('Enter')
  assert.equal((await design()).paint.base, '#b8b1f0')
  await click('文字', page.getByRole('navigation'))
  await page.getByLabel('车身文字', { exact: true }).fill('鸣潮')
  await click('添加到左侧')
  assert.equal((await design()).layers.at(-1).text, '鸣潮')
  await click('图层', page.getByRole('navigation'))
  await click('镜像到右侧')
  await click('镜像所选图层到右侧', page.getByRole('dialog'))
  const last = (await design()).layers.at(-1)
  assert.equal(last.text, '鸣潮')
  assert.equal(last.flipX, false)
  assert.equal(last.face, 'right')
  await click('素材', page.getByRole('navigation'))
  await tab('角色立绘')
  await click('收藏莉莉')
  await click('筛选素材')
  await page.getByRole('switch', { name: '只看收藏' }).click()
  await click('筛选素材')
  assert.equal(await page.locator('.asset-card').count(), 1)
  await tab('装饰贴纸')
  await page
    .locator('.asset-tile')
    .first()
    .dragTo(page.locator('.render-canvas'), { targetPosition: { x: 640, y: 395 } })
  assert.equal((await design()).layers.at(-1).assetId, 'lily-chibi')
  log('panel controls and pointer card drag passed')
  await click('导入')
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'PNG导入.png', mimeType: 'image/png', buffer: png })
  await page.getByText('PNG导入', { exact: true }).waitFor()
  await tab('角色立绘')
  await page.getByPlaceholder('搜索角色或作品').fill('原神')
  assert.ok((await page.locator('.asset-card').count()) > 1)
  await click('清空搜索')
  const box = await page.locator('.float-panel').boundingBox()
  await page.mouse.move(box.x + 66, box.y + 21)
  await page.mouse.down()
  await page.mouse.move(box.x - 32, box.y + 51, { steps: 3 })
  await page.mouse.up()
  assert.ok((await page.locator('.float-panel').boundingBox()).x < box.x - 50)
  const shiftedPanel = await page.locator('.float-panel').boundingBox()
  await page.mouse.move(shiftedPanel.x + 66, shiftedPanel.y + 21)
  await page.mouse.down()
  await page.mouse.move(73, 88, { steps: 3 })
  await page.mouse.up()
  const leftPanel = await page.locator('.float-panel[data-edge=left]').boundingBox()
  for (const q of ['.rail', '.scene-selectors', '.view-tools']) {
    const rect = await page.locator(q).boundingBox()
    assert.ok(
      rect.x + rect.width <= leftPanel.x ||
        rect.y + rect.height <= leftPanel.y ||
        rect.x >= leftPanel.x + leftPanel.width,
      q + ' obscured by the panel',
    )
  }
  await shot('03-left-inspector')
  await page.locator('.panel-head h2').dblclick()
  assert.ok(Math.abs((await page.locator('.float-panel').boundingBox()).x - box.x) < 2)
  await click('关闭面板')
  await click('预览')
  await page.getByText('退出预览', { exact: false }).click()
  await page.locator('.view-menu-trigger').click()
  await page.getByRole('menuitem', { name: /自由视角/ }).click()
  await click('放大')
  assert.ok((await design()).camera.zoom > 1)
  await click('重置视角')
  await shot('03-vehicle')
  await call('set_camera', { view: 'backCorner', panX: 0.06, panY: 0.05, zoom: 1.09 })
  const before = await design()
  await page.locator('.file-name').click()
  const project = await download(
    () => page.getByRole('menuitem', { name: '下载工程' }).click(),
    'project.ita',
  )
  assert.equal(JSON.parse(readFileSync(project, 'utf8')).uploads.length, 2)
  assert.deepEqual(JSON.parse(readFileSync(project, 'utf8')).camera, before.camera)
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await click('新建空白设计')
  assert.equal((await design()).layers.length, 0)
  await page.locator('.topbar input[type=file]').setInputFiles(project)
  await page.getByText('工程已打开').waitFor()
  assert.deepEqual((await design()).camera, before.camera)
  assert.deepEqual((await design()).layers, before.layers)
  await page.keyboard.press('Control+s')
  await page.getByText('已保存到此浏览器', { exact: true }).waitFor()
  await page.reload()
  await ready()
  assert.deepEqual((await design()).layers, before.layers)
  assert.deepEqual((await design()).camera, before.camera)
  log('round trip .ita, camera and IndexedDB persistence passed')
  await click('导出')
  await click('分面图')
  await page.getByLabel('要导出的区域').selectOption('all')
  const zip = await download(() => click('导出 ZIP'), 'layers.zip')
  const entries = unzipSync(readFileSync(zip))
  assert.equal(Object.keys(entries).length, 7)
  const meta = await sharp(entries['left.png']).metadata()
  assert.equal(meta.width, 4096)
  assert.equal(meta.height, 1024)
  assert.ok(meta.hasAlpha)
  await click('导出')
  await page.getByLabel('渲染尺寸').selectOption('1920')
  const photo = await download(() => click('导出PNG'), 'photo.png')
  const photoMeta = await sharp(photo).metadata()
  assert.equal(photoMeta.width, 1920)
  assert.equal(photoMeta.height, 1080)
  assert.equal(urls.length, 0, 'off-site requests during editing')
  assert.deepEqual(errors, [])
  log('image and ZIP downloads verified, no external requests or page errors')
} catch (error) {
  await shot('error').catch(() => {})
  throw error
} finally {
  await close()
}
