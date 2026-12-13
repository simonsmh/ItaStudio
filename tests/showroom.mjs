import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch } from './harness.mjs'
import { join } from 'node:path'

const { page, ready, call, start, click, shot, tmp, design, log, errors, urls, close } = await launch({
  screen: { width: 1068, height: 686 },
})
try {
  await start()
  await ready()
  const { cars, scenes } = await call('list_library')
  assert.ok(cars.length >= 10 && scenes.length >= 12)
  await click('场景', page.getByRole('navigation'))
  await shot('screen-environments')
  await call('set_camera', { view: 'free', preview: true })
  await page.locator('.preview-exit').waitFor()
  const render = async (name) => {
    await ready()
    const data = await page.locator('.render-canvas').evaluate((el) => el.toDataURL('image/webp', 0.95))
    const img = sharp(Buffer.from(data.split(',')[1], 'base64'))
    await img
      .resize(1080)
      .webp({ quality: 94 })
      .toFile(join(tmp, name + '.webp'))
    const { channels } = await img.stats()
    assert.ok(channels[1].stdev > 18)
    log(name, 'mean', ...channels.slice(0, 3).map((c) => Math.round(c.mean)))
  }
  const selection = process.env.ONLY?.split(',')
  if (!process.env.SKIP_SCENES)
    for (const { id } of scenes) {
      if (selection && !selection.includes(id)) continue
      await call('set_scene', { scene: id })
      await render('scene-' + id)
      assert.equal((await design()).scene.scene, id)
    }
  if (!process.env.SKIP_CARS) {
    await call('set_scene', { scene: 'neon' })
    await ready()
    const original = await design()
    for (const { id } of cars) {
      if (selection && !selection.includes(id)) continue
      await call('set_vehicle', { id })
      await render('car-' + id)
      const data = await call('get_surface', { face: 'left' })
      assert.equal(data.carId, id)
      assert.ok(data.measured)
      assert.ok(data.intervals.some((row) => row.ranges.length > 0))
      const p = await design()
      assert.ok(p.layers.filter((l) => l.slot === 'title').every((l) => l.width >= 0.064))
    }
    await call('set_vehicle', { id: original.carId })
    await ready()
    assert.deepEqual((await design()).layers, original.layers)
    log('Vehicle round trip restored every original layer')
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('showroom-error').catch(() => {})
  throw e
} finally {
  await close()
}
