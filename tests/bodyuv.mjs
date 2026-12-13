import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const { tmp, page, ready, call, start, click, shot, close, design, download, errors, urls, log } =
  await launch({ screen: { width: 1280, height: 800 } })
const view = () => call('inspect_view')
try {
  await start()
  await ready()
  const library = (await call('list_library', { kind: 'cars' })).cars
  assert.ok(library.length >= 120 && library.every((c) => c.uvLayouts.includes('studio')))
  assert.equal(library.filter((c) => c.uvLayouts.includes('tesla')).length, 14)
  const original = await design()
  await click('导入')
  await click('原车 UV')
  await page.getByAltText('UV 模板预览').waitFor()
  await shot('00-model3-uv')
  await page.getByLabel('模板尺寸').selectOption('2048')
  const mask = await download(() => click('下载 UV 模板'), 'model3-uv.png')
  const { data, info } = await sharp(mask).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  assert.equal(info.width, 2048)
  assert.equal(info.height, 2048)
  const counts = [0, 0, 0, 0, 0]
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      if (data[4 * (y * info.width + x) + 3] === 0) continue
      const py = y / info.height
      const row = py < 0.235 ? 0 : py < 0.47 ? 1 : py < 0.75 ? 2 : x < info.width / 2 ? 3 : 4
      counts[row]++
    }
  assert.ok(
    counts.every((n) => n > 10000),
    JSON.stringify(counts),
  )
  await page.getByLabel('UV 类型').selectOption('native')
  await page.getByAltText('UV 模板预览').waitFor()
  await shot('01-native')
  await page.getByLabel('UV 类型').selectOption('studio')
  const png = await sharp(
    Buffer.from(
      `<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg"><rect width="1024" height="242" fill="#ff1040"/><rect y="242" width="1024" height="240" fill="#11ff21"/><rect y="482" width="1024" height="290" fill="#1051ff"/><rect y="772" width="512" height="252" fill="#ffff11"/><rect x="512" y="772" width="512" height="252" fill="#fa31ff"/></svg>`,
    ),
  )
    .png()
    .toBuffer()
  const upload = page.locator('dialog input[type=file]')
  await upload.setInputFiles({ name: 'UV.png', mimeType: 'image/png', buffer: png })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await view()
  const current = await design()
  assert.equal(current.skin.layout, 'studio')
  assert.deepEqual(original.layers, current.layers)
  await shot('02-on-body')
  const check = async (side, suffix = '') => {
    await call('set_camera', { view: side, preview: true })
    await view()
    await shot(side + suffix)
    return page.locator('.render-canvas').evaluate((c) => {
      const tmp = document.createElement('canvas')
      tmp.width = c.width
      tmp.height = c.height
      const ctx = tmp.getContext('2d')
      ctx.drawImage(c, 0, 0)
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      let red = 0,
        green = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 100 && d[i] > d[i + 1] * 1.8 && d[i] > d[i + 2] * 1.35) red++
        if (d[i + 1] > 100 && d[i + 1] > d[i] * 1.8 && d[i + 1] > d[i + 2] * 1.35) green++
      }
      return { red, green }
    })
  }
  const left = await check('left'),
    right = await check('right')
  log('Islands', counts, 'colors', left, right)
  assert.ok(left.red > right.red + 2000 && right.green > left.green + 2000)
  await call('set_camera', { view: 'free', preview: false })
  await call('set_uv', { assetId: current.skin.assetId, opacity: 0.58 })
  assert.equal((await design()).skin.layout, 'studio')
  await call('set_vehicle', { id: 'r8' })
  await view()
  await call('set_uv', { assetId: current.skin.assetId }, true)
  const src = { name: 'test.png', mimeType: 'image/png', base64: png.toString('base64') }
  await call('import_asset', { ...src, uvLayout: 'native' }, true)
  await call('import_asset', { ...src, uvLayout: 'studio', place: { face: 'left', x: 0.4, y: 0.5 } }, true)
  const added = await call('import_asset', { ...src, uvLayout: 'studio' })
  assert.equal(added.skin.layout, 'studio')
  assert.equal(added.asset.uvCarId, 'r8')
  await view()
  await shot('05-r8')
  const file = await download(
    () => call('export_uv_template', { layout: 'studio', size: 2048, wire: true }),
    'r8-wire.png',
  )
  assert.ok(readFileSync(file).length > 2048)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).skin, { ...current.skin, opacity: 0.58 })
  await call('history', { action: 'redo' })
  await view()
  assert.equal((await design()).skin.carId, 'r8')
  // Both doors share a single island on the original FK8. Changing only the
  // left underlay must leave the right-hand camera view untouched.
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await click('新建空白设计')
  await view()
  await call('set_vehicle', { id: 'civic' })
  await view()
  const solid = async (name, background) => ({
    name: name + '.png',
    mimeType: 'image/png',
    uvLayout: 'native',
    base64: (
      await sharp({ create: { width: 512, height: 512, channels: 4, background } })
        .png()
        .toBuffer()
    ).toString('base64'),
  })
  const shared = await call('import_asset', await solid('green', '#11ff21'))
  await view()
  await click('拆分左右 UV')
  await view()
  await shot('07-split')
  assert.equal((await design()).skin.oppositeId, shared.assetId)
  const before = await check('right', '-before')
  await call('set_camera', { view: 'free', preview: false })
  const oneSide = await call('import_asset', { ...(await solid('red', '#ff1040')), uvSide: 'left' })
  assert.equal(oneSide.skin.oppositeId, shared.assetId)
  assert.equal(oneSide.skin.side, 'left')
  await view()
  const gl = await check('left', '-independent')
  const gr = await check('right', '-independent')
  log('Civic before, left, right', before, gl, gr)
  assert.ok(gl.red > gr.red + 1500 && gr.green > gl.green + 1500)
  // Roof, ground reflections and the far mirror can show the other half.
  const door = async (photo) =>
    sharp(tmp + '/' + photo + '.png')
      .extract({ left: 460, top: 374, width: 382, height: 126 })
      .removeAlpha()
      .raw()
      .toBuffer()
  const [unchanged, actual, changed] = await Promise.all(
    ['right-before', 'right-independent', 'left-independent'].map(door),
  )
  const diff = (a, b) => a.reduce((sum, c, i) => sum + Math.abs(c - b[i]), 0) / a.length
  log(
    'Mean absolute color delta (0–255), right and left door',
    diff(unchanged, actual),
    diff(actual, changed),
  )
  assert.ok(diff(unchanged, actual) < 0.5)
  assert.ok(diff(actual, changed) > 40)
  await call('set_camera', { view: 'free', preview: false })
  await call('set_uv', { assetId: null, side: 'right' })
  const single = (await design()).skin
  assert.equal(single.assetId, oneSide.assetId)
  assert.equal(single.oppositeId, undefined)
  assert.equal(single.side, 'left')
  await view()
  await call('history', { action: 'undo' })
  await view()
  assert.equal((await design()).skin.oppositeId, shared.assetId)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('替换右侧贴图')
  await page.getByAltText('UV 模板预览').waitFor()
  assert.equal(await page.getByRole('button', { name: '仅右半车' }).getAttribute('aria-pressed'), 'true')
  assert.equal(await page.getByLabel('UV 类型').inputValue(), 'native')
  await shot('08-mobile')
  await page.getByLabel('UV 类型').selectOption('studio')
  assert.equal(await page.getByRole('button', { name: '仅右半车' }).getAttribute('aria-pressed'), 'true')
  await upload.setInputFiles({ name: 'Right.png', mimeType: 'image/png', buffer: png })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal((await design()).skin.oppositeId, oneSide.assetId)
  assert.equal((await design()).skin.side, 'right')
  assert.equal((await design()).skin.oppositeLayout, 'native')
  await view()
  await page.setViewportSize({ width: 1280, height: 800 })
  const mixLeft = await check('left', '-mixed'),
    mixRight = await check('right', '-mixed')
  assert.ok(mixLeft.red > mixRight.red + 1500 && mixRight.green > mixLeft.green + 1500)
  await call('set_camera', { view: 'free', preview: false })
  const firstRight = (await design()).skin.assetId
  await call('set_uv', { assetId: firstRight, side: 'right', opacity: 0.31 })
  await view()
  const split = (await design()).skin
  assert.equal(split.opacity, 0.31)
  assert.equal(split.oppositeOpacity, 1)
  await page.locator('.file-name').click()
  const saved = await download(() => page.getByRole('menuitem', { name: '下载工程' }).click(), 'both.ita')
  assert.deepEqual(JSON.parse(readFileSync(saved, 'utf8')).skin, split)
  await call('set_uv', { assetId: null })
  assert.ok(!(await design()).skin)
  await view()
  await page.locator('.topbar input[type=file]').setInputFiles(saved)
  await page.getByText('工程已打开').waitFor()
  await view()
  assert.deepEqual((await design()).skin, split)
  await shot('09-reopened')
  log('Mixed layouts and separate strengths persisted', mixLeft, mixRight)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (err) {
  await shot('error')
  throw err
} finally {
  await close()
}
