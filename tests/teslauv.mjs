import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'fflate'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { tmp, page, start, ready, design, call, click, shot, download, log, errors, urls, close } =
  await launch({ screen: { width: 1440, height: 900 } })
const view = () => call('inspect_view')
const id = 'model3-2024-performance'
const raw = (src) => sharp(src).ensureAlpha().raw().toBuffer()
const colors = { left: [239, 18, 41], right: [27, 232, 65], blue: [22, 60, 239] }
const mask = inflateSync(readFileSync('public/tesla/' + id + '.deflate'))
async function sheet(left, right) {
  const rgba = Buffer.alloc(mask.length * 4)
  for (let i = 0; i < mask.length; i++)
    if (mask[i]) {
      rgba.set(i % 1024 < 512 ? left : right, i * 4)
      rgba[4 * i + 3] = 255
    }
  return sharp(rgba, { raw: { width: 1024, height: 1024, channels: 4 } })
    .png()
    .toBuffer()
}

try {
  await start()
  await ready()
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await click('新建空白设计')
  await view()
  await page.locator('.scene-selectors button').first().click()
  await page.getByLabel('按品牌筛选', { exact: true }).selectOption('Tesla')
  const cards = page.locator('.garage-card')
  assert.ok((await cards.count()) >= 15)
  await page
    .locator('.garage-card img')
    .first()
    .evaluate((img) => img.decode())
  await shot('00-garage')
  await click('Tesla Paint Shop')
  assert.equal(await cards.count(), 14)
  // Return the first car's guide after the second selection. The old Model 3
  // is still highlighted while a request is pending, so match the exact card.
  const slowURL = '**/vehicles/guides/model3-2024-base.deflate'
  let respond
  const slow = new Promise((resolve) => (respond = resolve))
  await page.route(slowURL, async (route) => {
    await slow
    await route.continue()
  })
  const base = page.getByRole('button', { name: /Tesla Model 3 2024.*焕新版.*改型预览/ })
  await base.click()
  await base.and(page.locator('[aria-busy=true]')).waitFor()
  assert.equal((await design()).pendingCarId, 'model3-2024-base')
  assert.ok(await page.locator('.model-info .vehicle-uv').isDisabled())
  const sporty = page.getByRole('button', { name: /Tesla Model 3 2024.*高性能版.*改型预览/ })
  await sporty.click()
  await sporty.and(page.locator('[aria-pressed=true]')).waitFor()
  const late = page.waitForResponse(slowURL)
  respond()
  await (await late).finished()
  await page.unroute(slowURL)
  await ready()
  await view()
  assert.equal((await design()).carId, id)
  assert.equal((await design()).pendingCarId, null)
  assert.ok(await page.locator('.model-info .vehicle-uv').isEnabled())
  await shot('01-model3')
  await page.setViewportSize({ width: 390, height: 844 })
  // matchMedia notifies React after the viewport changes. Measure the garage
  // once the compact panel has replaced the desktop vehicle details.
  await page.locator('.model-info details > summary').waitFor()
  assert.ok(await page.locator('.garage').evaluate((el) => el.getBoundingClientRect().height > 115))
  assert.equal(await page.getByLabel('按品牌筛选', { exact: true }).inputValue(), 'Tesla')
  await shot('02-garage-mobile')
  await page.locator('.model-info .vehicle-uv').click()
  const selector = page.getByLabel('UV 类型')
  assert.equal(await selector.inputValue(), 'tesla')
  await page.getByAltText('UV 模板预览').waitFor()
  await shot('03-mobile-mask')
  const file = await download(() => click('下载 UV 模板'), 'mask.png')
  const pixels = await raw(file)
  assert.equal(pixels.length, mask.length * 4)
  for (let i = 0; i < mask.length; i++)
    if ((pixels[i * 4 + 3] === 255) !== !!mask[i]) assert.fail('mask mismatch at ' + i)
  const input = await sheet(colors.left, colors.right)
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'wrap.png', mimeType: 'image/png', buffer: input })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await view()
  const first = (await design()).skin
  assert.equal(first.layout, 'tesla')
  const sideView = async (side, name) => {
    await call('set_camera', { view: side, preview: true })
    await view()
    await shot(name)
    const data = await sharp(tmp + '/' + name + '.png')
      .extract({ left: 620, top: 435, width: 180, height: 91 })
      .removeAlpha()
      .raw()
      .toBuffer()
    const rgb = [0, 0, 0]
    for (let i = 0; i < data.length; i++) rgb[i % 3] += data[i]
    return rgb.map((v) => Math.round((v * 3) / data.length))
  }
  const left = await sideView('left', '04-left'),
    right = await sideView('right', '05-right')
  log('Preview door RGB', left, right)
  assert.ok(left[0] > left[1] * 1.5 && right[1] > right[0] * 1.5)
  await call('set_camera', { view: 'free', preview: false })
  const verify = async (name, l, r) => {
    const path = await download(() => call('export_tesla_wrap', { format: 'png', name }), name + '.png')
    const data = await raw(path)
    assert.equal(data.length, mask.length * 4)
    let errors = 0,
      count = 0
    for (let i = 0; i < mask.length; i++)
      if (mask[i]) {
        const expected = i % 1024 < 512 ? l : r
        for (let k = 0; k < 3; k++) if (data[i * 4 + k] !== expected[k]) errors++
        count++
      }
    log(name, count, 'masked pixels, differing RGB channels', errors)
    assert.equal(errors, 0)
  }
  await verify('both', colors.left, colors.right)
  const blue = await sheet(colors.blue, colors.blue)
  const update = await call('import_asset', {
    uvLayout: 'tesla',
    uvSide: 'left',
    name: 'blue.png',
    mimeType: 'image/png',
    base64: blue.toString('base64'),
  })
  assert.equal(update.skin.oppositeId, first.assetId)
  await view()
  await shot('06-mixed')
  await verify('split', colors.blue, colors.right)
  await call('export_uv_template', { layout: 'tesla', wire: true }, true)
  await call('set_vehicle', { id: 'cybertruck' })
  await view()
  const t = await download(() => call('export_uv_template', { layout: 'tesla' }), 'landscape.png')
  const { height, width } = await sharp(t).metadata()
  assert.deepEqual([width, height], [1024, 768])
  await call(
    'import_asset',
    { uvLayout: 'tesla', name: 'wrong.png', mimeType: 'image/png', base64: input.toString('base64') },
    true,
  )
  await shot('07-cybertruck')
  await call('set_vehicle', { id: 'modely-l' })
  await view()
  await shot('08-yl')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('error')
  throw e
} finally {
  await close()
}
