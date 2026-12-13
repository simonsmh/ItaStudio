import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'fflate'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, start, ready, design, call, click, log, shot, download, errors, urls, close } = await launch({
  screen: { width: 1440, height: 900 },
})
const view = () => call('inspect_view')
const rgb = [
  [236, 19, 32, 255],
  [19, 232, 51, 255],
]
const read = (path) => sharp(path).ensureAlpha().raw().toBuffer()
try {
  await start()
  await ready()
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await click('新建空白设计')
  await view()
  for (const [id, template] of [
    ['model3-highland', 'model3-2024-base'],
    ['models-plaid', 'models-2021'],
  ]) {
    await call('set_vehicle', { id })
    await call('set_camera', { view: 'free', preview: true })
    await view()
    await shot(id)
    const doc = await design()
    assert.equal(doc.teslaTemplate, template)
    assert.equal(doc.carId, id)
    assert(doc.uv.layouts.includes('tesla'))
    assert(doc.wheelCapabilities.color)
    const mask = inflateSync(readFileSync('public/tesla/' + template + '.deflate'))
    const guide = await download(() => call('export_uv_template', { layout: 'tesla' }), id + '-guide.png')
    const raw = await read(guide)
    assert.equal(raw.length, 1024 * 1024 * 4)
    const target = Buffer.alloc(mask.length * 4)
    let active = 0
    for (let i = 0; i < mask.length; i++) {
      if (raw[4 * i + 3] > 0 !== !!mask[i]) throw Error('Mask changed on ' + id + ' at ' + i)
      if (mask[i]) {
        active++
        target.set(rgb[i % 1024 < 512 ? 0 : 1], 4 * i)
      }
    }
    const bytes = await sharp(target, { raw: { width: 1024, height: 1024, channels: 4 } })
      .png()
      .toBuffer()
    const apply = (b) =>
      call('import_asset', {
        uvLayout: 'tesla',
        name: id + '.png',
        mimeType: 'image/png',
        base64: b.toString('base64'),
      })
    await apply(bytes)
    await view()
    assert.equal((await design()).skin.carId, id)
    const path = await download(
      () => call('export_tesla_wrap', { format: 'png', name: 'test-wrap' }),
      id + '-wrap.png',
    )
    const pixels = await read(path)
    assert.equal(pixels.length, target.length)
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue
      for (let c = 0; c < 4; c++)
        if (pixels[4 * i + c] !== target[4 * i + c])
          throw Error('Round trip changed ' + id + ' at ' + i + ', channel ' + c)
    }
    await call('set_uv', { assetId: null })
    await view()
    await apply(readFileSync(path))
    for (const side of ['left', 'right']) {
      await call('set_camera', { view: side, preview: true })
      await view()
      await shot(id + '-' + side)
      const image = await sharp(await page.screenshot())
        .extract({ left: 620, top: 435, width: 180, height: 91 })
        .removeAlpha()
        .raw()
        .toBuffer()
      const sums = [0, 0, 0]
      for (let i = 0; i < image.length; i++) sums[i % 3] += image[i]
      const [r, g, b] = sums.map((c) => Math.round((c * 3) / image.length))
      log(id, template, active, 'masked pixels unchanged', side, [r, g, b])
      assert(side === 'left' ? r > g * 1.5 : g > r * 1.5, 'wrong color on ' + side + ' door')
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('error')
  throw e
} finally {
  await close()
}
