// The parked and rolling views share the same scene parameters and vehicle.
import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const { page, start, ready, design, call, click, log, shot, close, urls, errors, engine } = await launch()
const view = (point) => call('inspect_view', point ? { point } : {})
const canvas = page.locator('.render-canvas')
const visuals = async (label) => {
  await ready()
  await view()
  await shot(label)
  return canvas.evaluate((c) => c.toDataURL('image/webp', 0.33).slice(-160))
}
try {
  await start()
  await ready()
  const before = await design()
  assert.partialDeepStrictEqual(before.scene, {
    scene: 'studio',
    setting: 'model',
    time: 'day',
    lights: false,
    wetness: 0,
  })
  const studio = await visuals('00-studio')
  const png = await sharp('public/stickers/lily-chibi.webp').png().toBuffer()
  await call('set_scene', {
    setting: 'model',
    scene: 'neon',
    roadPosition: 10,
    weather: 'rain',
    wetness: 0.86,
  })
  const first = await visuals('01-night')
  assert.notEqual(first, studio)
  const car = await view({ x: 630 / 1320, y: (487 - 54) / 776 })
  assert.equal(car.hit?.face, 'left')
  const drop = async (x, y, fileName) => {
    const transfer = await page.evaluateHandle(
      ({ src, fileName }) => {
        const data = new DataTransfer()
        data.items.add(
          new File([Uint8Array.from(atob(src), (c) => c.charCodeAt(0))], fileName, { type: 'image/png' }),
        )
        return data
      },
      { src: png.toString('base64'), fileName },
    )
    for (const event of ['dragenter', 'dragover', 'drop'])
      await canvas.dispatchEvent(event, { clientX: x, clientY: y, dataTransfer: transfer })
    await transfer.dispose()
  }
  await drop(706, 316, 'window.png')
  await page.getByText(/车窗、车轮和车牌/).waitFor()
  assert.deepEqual((await design()).layers, before.layers)
  await drop(630, 487, 'parked.png')
  const tile = page.locator('.layer-select[aria-pressed=true]').getByText('parked')
  await tile.waitFor()
  const current = (await design()).layers.at(-1)
  assert.equal(current.face, 'left')
  assert.ok(Math.abs(current.x - car.hit.x) < 0.02)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, before.layers)
  await call('set_scene', { roadPosition: 69.2, roadLane: -2.4 })
  const moved = await visuals('02-shop-light')
  assert.notEqual(first, moved)
  log('Paint hit, protected window, PNG drop, undo and light change passed')
  await call('set_paint', { finish: 'matte' })
  await call('set_scene', {
    scene: 'coast',
    time: 'dawn',
    weather: 'sun',
    wetness: 0,
    roadPosition: 48,
    roadLane: -1.59,
  })
  const coast = await visuals('03-matte')
  assert.notEqual(coast, moved)
  const spec = await design()
  assert.equal(spec.scene.setting, 'model')
  assert.equal(spec.scene.time, 'dawn')
  assert.equal(spec.paint.finish, 'matte')
  await call('set_camera', { view: 'right' })
  await visuals('04-right')
  for (const obsolete of [{ setting: 'photo' }, { rotation: 15 }, { cameraHeight: 1.5 }]) {
    await call('set_scene', obsolete, true)
    assert.deepEqual((await design()).scene, spec.scene)
  }
  await call('set_scene', { scene: 'studio', weather: 'rain', wetness: 0.9 })
  await visuals('05-studio')
  assert.deepEqual((await design()).scene, before.scene)
  await call('history', { action: 'undo' })
  await view()
  assert.deepEqual((await design()).scene, spec.scene)
  if (engine !== 'webgl') {
    await call('drive', { action: 'start', paused: true })
    await page.locator('.road-mode[data-status="ready"]').waitFor({ timeout: 120000 })
    const start = (await design()).drive
    assert.ok(Math.abs(start.roadPosition - 48) < 0.05)
    assert.equal(start.time, 'dawn')
    await call('drive', { action: 'set', route: 'neon', time: 'night', weather: 'rain', paused: true })
    await page.locator('.road-mode[data-status="ready"]').waitFor({ timeout: 120000 })
    await click('在此处设计')
    await view()
    const final = await design()
    assert.deepEqual(final.drive, { active: false })
    assert.equal(final.scene.scene, 'neon')
    assert.equal(final.scene.time, 'night')
    assert.equal(final.scene.setting, 'model')
    assert.deepEqual(final.layers, before.layers)
    await shot('06-review')
    await call('history', { action: 'undo' })
    assert.equal((await design()).scene.scene, 'coast')
    await view()
    await page.locator('.topbar button.saved').click()
    await page.getByText('已保存到此浏览器', { exact: true }).waitFor()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await ready()
    assert.deepEqual((await design()).scene, spec.scene)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Editing in a modelled street, paint, weather, view, environment swaps and round trip passed')
} catch (e) {
  await shot('error').catch(() => {})
  throw e
} finally {
  await close()
}
