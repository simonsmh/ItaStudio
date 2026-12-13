import { launch } from './harness.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const { start, ready, shot, page, call, click, design, log, errors, urls, download, close } = await launch()
try {
  await start()
  await ready()
  const capture = async (name) => {
    await ready()
    await call('inspect_view')
    await shot(name)
  }
  const stats = await call('check_layout', { face: 'left' })
  assert.equal(stats.needReview, 0)
  const { layerId, ppi } = stats.layers.find((l) => l.subject)
  assert.ok(ppi > 0)
  // Move the subject's focus onto the Model 3 B-pillar. Offsetting a layer's
  // centre by a constant is unreliable when the portrait or crop changes.
  await call('edit_layer', { id: layerId, pivot: 'focus', x: 0.521 })
  const moved = await call('check_layout', { face: 'left' })
  const crossed = moved.layers.find((l) => l.layerId === layerId)
  assert.ok(Math.abs(crossed.focusCenter[0] - 0.521) < 0.0001)
  assert.ok(crossed.seam && crossed.issues.length > 0)
  assert.ok(moved.needReview > 0)
  await call('history', { action: 'undo' })
  assert.equal((await call('check_layout', { face: 'left' })).needReview, 0)
  const first = await design()
  assert.equal(first.scene.setting, 'model')
  assert.equal(first.scene.scene, 'studio')
  await click('场景', page.getByRole('navigation'))
  const panel = page.locator('.scene-panel')
  await panel.waitFor()
  const library = await call('list_library', { kind: 'scenes' })
  assert.equal(await panel.locator('.scene-card').count(), library.scenes.length)
  assert.equal(await page.getByRole('button', { name: '导入', exact: true }).count(), 0)
  assert.equal(await page.getByText(/摄影背景|导入全景|全景镜头/).count(), 0)
  await click('暖调', panel)
  assert.equal((await design()).scene.time, 'dawn')
  assert.equal((await design()).scene.lights, false)
  await click('重置当前场景参数', panel)
  assert.deepEqual((await design()).scene, first.scene)
  await capture('18-studio')
  await click('海岸公路', panel.locator('.locations'))
  await call('set_scene', { roadPosition: 48, roadLane: -2.3, weather: 'sun', backgroundBlur: 0.31 })
  await capture('19-coast')
  const coast = (await design()).scene
  assert.equal(coast.scene, 'coast')
  assert.equal(coast.roadPosition, 48)
  const exportFile = async (filename) => {
    await page.locator('.file-name').click()
    const path = await download(() => page.getByRole('menuitem', { name: '下载工程' }).click(), filename)
    return JSON.parse(readFileSync(path, 'utf8'))
  }
  const open = async (project, text) => {
    await page.locator('.topbar input[type=file]').setInputFiles({
      name: 'old-project.ita',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(project)),
    })
    await page.locator('.toast').filter({ hasText: text }).waitFor()
    await ready()
    await call('inspect_view')
  }
  const current = await exportFile('coast.ita')
  assert.deepEqual(current.scene, coast)
  assert.ok(!('worlds' in current))
  const oldScene = {
    scene: 'coast',
    setting: 'photo',
    rotation: -85,
    cameraHeight: 1.3,
    weather: 'sun',
    exposure: -0.2,
    intensity: 0.92,
    lights: false,
    wetness: 0.12,
  }
  await open({ ...current, scene: oldScene }, /三维场景/)
  const migrated = (await design()).scene
  assert.equal(migrated.setting, 'model')
  assert.equal(migrated.scene, 'coast')
  assert.equal(migrated.exposure, oldScene.exposure)
  assert.ok(!('rotation' in migrated) && !('cameraHeight' in migrated))

  // This artificial v1 fixture never leaves the isolated test profile.
  const bytes = await sharp({ create: { width: 1024, height: 512, channels: 3, background: '#923f24' } })
    .png()
    .toBuffer()
  const img = 'data:image/png;base64,' + bytes.toString('base64')
  const world = {
    id: 'private-legacy',
    name: 'Owned background',
    src: img,
    thumb: img,
    time: 'day',
    width: 1024,
    height: 512,
    hdr: false,
  }
  const legacy = { ...current, scene: { ...oldScene, scene: world.id }, worlds: [world] }
  await open(legacy, /保留原 \.ita 文件/)
  assert.deepEqual((await design()).scene, first.scene)
  assert.deepEqual((await call('list_library', { kind: 'scenes' })).scenes, library.scenes)
  await call('set_scene', { scene: world.id }, true)
  const clean = await exportFile('migrated.ita')
  assert.deepEqual(clean.layers, current.layers)
  assert.deepEqual(clean.scene, first.scene)
  assert.ok(!('worlds' in clean) && !('migrationNotice' in clean))
  assert.ok(!JSON.stringify(clean).includes(img))
  await open(current, /工程已打开/)
  assert.deepEqual((await design()).scene, coast)

  // Write the old autosave in a browser transaction only after the editor has
  // flushed the current test project. Verify that saving and reopening the
  // migrated design twice leaves all original data in the old slot intact.
  const flush = async () => {
    await page.locator('.topbar button.saved').click()
    await page.getByText('已保存到此浏览器', { exact: true }).waitFor()
  }
  const storage = (key, value) =>
    page.evaluate(
      ({ key, value }) =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('keyval-store')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => {
            const db = request.result
            const tx = db.transaction('keyval', value ? 'readwrite' : 'readonly')
            const store = tx.objectStore('keyval')
            const operation = value ? store.put(value, key) : store.get(key)
            tx.onabort = () => {
              db.close()
              reject(tx.error)
            }
            tx.oncomplete = () => {
              db.close()
              resolve(operation.result)
            }
          }
        }),
      { key, value },
    )
  const oldKey = 'itastudio:active:v1'
  const newKey = 'itastudio:active:3d:v1'
  await flush()
  const { camera, ...oldProject } = legacy
  const saved = {
    project: { ...oldProject, name: '旧设计备份' },
    camera,
    favorites: ['lily'],
    recent: ['#accdee'],
  }
  await storage(oldKey, saved)
  const reload = async () => {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await ready()
    await call('inspect_view')
  }
  await reload()
  assert.equal((await design()).name, saved.project.name)
  assert.deepEqual((await design()).scene, first.scene)
  for (const base of ['#885544', '#439178']) {
    await call('set_paint', { base })
    await flush()
    assert.deepEqual(await storage(oldKey), saved)
    const latest = await storage(newKey)
    assert.equal(latest.project.paint.base, base)
    assert.ok(!('worlds' in latest.project))
    assert.deepEqual(latest.favorites, saved.favorites)
    await reload()
    assert.equal((await design()).paint.base, base)
    assert.deepEqual((await design()).scene, first.scene)
  }
  log('3D lighting, old files, private archive, safe autosave, placement and round trip passed')
  const file = page.locator('dialog input[type=file]')
  await click('导入')
  await click('原车 UV')
  await page.getByLabel('UV 类型').selectOption('native')
  const buf = await sharp({ create: { width: 256, height: 256, channels: 4, background: '#40EDD2' } })
    .png()
    .toBuffer()
  await file.setInputFiles({ name: '基础纹理.png', mimeType: 'image/png', buffer: buf })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal((await design()).skin.carId, 'model3')
  const assetId = (await design()).skin.assetId
  await call('set_uv', { assetId: null })
  assert.equal((await design()).skin, undefined)
  await call('set_uv', { assetId: 'lily' }, true)
  const uv = await call('set_uv', { assetId, opacity: 0.61 })
  assert.equal(uv.skin.opacity, 0.61)
  await capture('20-uv')
  await call('set_vehicle', { id: 'r8' })
  await call('set_uv', { assetId }, true)
  await ready()
  await click('素材', page.getByRole('navigation'))
  await click('导入')
  await click('原车 UV')
  await page.getByText('ItaStudio 展开图', { exact: true }).waitFor()
  await page.getByAltText('UV 模板预览').waitFor()
  assert.equal(await page.getByLabel('UV 类型').count(), 0)
  assert.equal(await page.locator('.file-area').isEnabled(), true)
  await click('分面贴图')
  await page.locator('dialog select').selectOption('rear')
  await file.setInputFiles({ name: '车尾.png', mimeType: 'image/png', buffer: buf })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const l = (await design()).layers.at(-1)
  assert.equal(l.face, 'rear')
  assert.equal(l.ratio, 2)
  assert.equal(l.width, 1)
  await capture('21-rear')
  log('Native UV, cross-car refusal, new mesh atlas and projected texture passed')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('env-error').catch(() => {})
  throw e
} finally {
  await close()
}
