import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const {
  page,
  base: site,
  start,
  ready,
  shot,
  call,
  design,
  click,
  download,
  errors,
  urls,
  log,
  close,
} = await launch({
  screen: { width: 1366, height: 820 },
})
const pane = page.locator('.modal-export')
const pick = page.getByLabel('Tesla 车型模板', { exact: true })
const baseFile = page.getByLabel('已有车衣底图', { exact: true })
const main = page.getByRole('button', { name: '下载 PNG', exact: true })
async function preview(name = '车衣展开图') {
  const picture = page.getByAltText(name, { exact: true })
  await picture.waitFor({ state: 'visible' })
  return picture.evaluate(async (img) => {
    await img.decode()
    return [img.naturalWidth, img.naturalHeight, (await (await fetch(img.src)).blob()).size]
  })
}
const colored = (width, height, color) =>
  sharp({ create: { width, height, channels: 4, background: color } })
    .png()
    .toBuffer()
async function sample(path) {
  const { data } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const color = (x, y) => [...data.subarray((y * 1024 + x) * 4, (y * 1024 + x) * 4 + 4)]
  return [color(0, 0), color(512, 83), color(512, 300), color(328, 500)]
}
try {
  await start()
  await ready()
  const before = await design()
  const available = await call('export_tesla_wrap', { format: 'check' })
  assert.equal(available.templateId, 'model3')
  assert.equal(available.downloadRequested, false)
  assert.equal(available.filename, 'Lily-model3.png')
  assert.equal(available.width, 1024)
  assert.ok(available.bytes > 50000 && available.bytes <= 1000000)
  await click('导出')
  await click('Tesla 车衣')
  assert.equal(await pick.inputValue(), 'model3')
  assert.equal(await pick.locator('option').count(), 12)
  const [w, h, bytes] = await preview()
  assert.deepEqual([w, h], [1024, 1024])
  await shot('export')
  const png = await download(() => main.click(), 'Lily-model3.png')
  const data = readFileSync(png)
  assert.equal(data.length, bytes)
  assert.ok(data.length <= 1000000)
  const [corner, paint, hood] = await sample(png)
  assert.equal(corner[3], 0)
  assert.deepEqual(paint, [...Buffer.from(before.paint.base.slice(1), 'hex'), 255])
  assert.notDeepEqual(hood, paint)
  await click('左右侧', pane)
  const [sw, sh] = await preview('左右门板')
  assert.ok(sw > 700 && sh > 300)
  await shot('proof')
  await click('放大左右门板')
  await click('原始尺寸')
  const dialog = page.getByRole('dialog', { name: '左右门板大图' })
  assert.ok(await dialog.isVisible())
  await page.keyboard.press('Escape')
  assert.ok(await pane.isVisible())
  assert.ok(!(await dialog.isVisible()))
  await click('展开图', pane)
  const invalid = { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a PNG') }
  await baseFile.setInputFiles(invalid)
  await page.getByRole('alert').first().waitFor()
  assert.ok(await main.isDisabled())
  const overlay = await colored(512, 512, '#1378be')
  const base = { name: 'ocean.png', mimeType: 'image/png', buffer: overlay }
  await baseFile.setInputFiles(base)
  await preview()
  const combined = await download(() => main.click(), 'combined.png')
  const [edge, blue, picture] = await sample(combined)
  assert.equal(edge[3], 0)
  assert.deepEqual(blue, [19, 120, 190, 255])
  assert.notDeepEqual(picture, blue)
  await click('移除车衣底图')
  await preview()
  const input = page.getByLabel('车衣文件名', { exact: true })
  await input.fill('Lily-model3')
  await pane.locator('.tw-help summary').click()
  await page.getByLabel('追加车衣到 USB 包').setInputFiles([png, combined])
  const archive = await download(() => click('USB 包 · 3', pane), 'lily-usb.zip')
  const unpacked = unzipSync(readFileSync(archive))
  assert.deepEqual(Object.keys(unpacked), [
    'Wraps/Lily-model3.png',
    'Wraps/Lily-model3-2.png',
    'Wraps/combined.png',
  ])
  assert.deepEqual(Buffer.from(unpacked['Wraps/Lily-model3.png']), data)
  assert.deepEqual(Buffer.from(unpacked['Wraps/combined.png']), readFileSync(combined))
  await pane.locator('.tw-help summary').click()
  await input.fill('莉莉 / 01 ♥ test?.png')
  const result = page.waitForEvent('download')
  await main.click()
  assert.equal((await result).suggestedFilename(), '01 test.png')
  // Fast source changes must never show or download the old atlas.
  for (const id of ['modely', 'modelx-2021', 'model3', 'cybertruck']) await pick.selectOption(id)
  assert.deepEqual((await preview()).slice(0, 2), [1024, 768])
  await baseFile.setInputFiles(base)
  await page.getByRole('alert').first().waitFor()
  assert.ok(await main.isDisabled())
  await click('移除车衣底图')
  await preview()
  await shot('truck')
  await pick.selectOption('model3')
  await preview()
  for (const [width, height] of [
    [844, 390],
    [390, 840],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    const box = await pane.evaluate((el) => [
      el.scrollWidth - el.clientWidth,
      el.getBoundingClientRect().bottom,
      el.querySelector('.tw-actions').getBoundingClientRect().bottom,
    ])
    assert.equal(box[0], 0, 'horizontal overflow')
    assert.ok(box[2] <= box[1] + 1, 'download buttons clipped at ' + width + ' ' + box.join('/'))
    await shot('export-' + width)
  }
  await page.keyboard.press('Escape')
  await pane.waitFor({ state: 'hidden' })
  assert.deepEqual((await design()).layers, before.layers)
  const { assetId } = await call('import_asset', {
    name: 'Ocean',
    base64: overlay.toString('base64'),
    mimeType: 'image/png',
  })
  const fromTool = await download(
    () =>
      call('export_tesla_wrap', {
        format: 'usb',
        baseAssetId: assetId,
        templateId: 'model3',
        name: 'My Car',
      }),
    'from-tool.zip',
  )
  const zip = unzipSync(readFileSync(fromTool))
  assert.deepEqual(Object.keys(zip), ['Wraps/My Car.png'])
  assert.deepEqual(Buffer.from(zip['Wraps/My Car.png']), readFileSync(combined))
  const ct = await download(
    () => call('export_tesla_wrap', { format: 'png', templateId: 'cybertruck' }),
    'truck.png',
  )
  const meta = await sharp(ct).metadata()
  assert.deepEqual([meta.width, meta.height], [1024, 768])
  await call('export_tesla_wrap', { format: 'check', templateId: 'missing' }, true)
  await call('export_tesla_wrap', { format: 'png', templateId: 'cybertruck', baseAssetId: assetId }, true)
  await call('history', { action: 'undo' })
  assert.equal((await design()).canUndo, before.canUndo)
  let automatic = 0
  page.on('download', () => automatic++)
  await page.goto(site + '?wrap=cybertruck&quality=low&renderer=cpu', { waitUntil: 'domcontentloaded' })
  await ready()
  assert.deepEqual((await preview()).slice(0, 2), [1024, 768])
  assert.equal(await pick.inputValue(), 'cybertruck')
  assert.equal((await design()).carId, 'model3')
  await page.keyboard.press('Escape')
  await click('导出')
  await page.getByLabel('渲染尺寸').waitFor()
  assert.equal(automatic, 0)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log(
    'Tesla preview, original and combined PNG, USB folder, dimensions, native-size proof, file safety, mobile layout and WebMCP passed',
  )
} catch (e) {
  await shot('tesla-error').catch(() => {})
  throw e
} finally {
  await close()
}
