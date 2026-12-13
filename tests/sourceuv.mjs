// Exercise the real UI, public WebMCP schema, per-side shader choice, and
// exported files together. Run under ENGINE=webgl or the default CPU renderer.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { tsImport } from 'tsx/esm/api'
import { launch } from './harness.mjs'

const { chartPoint } = await tsImport('../src/engine/uvCharts.ts', import.meta.url)
const { page, start, ready, call, design, click, shot, download, close, log, errors, urls } = await launch()
const view = () => call('inspect_view')
const exportUV = (layout = 'source', underlay = false) =>
  call('export_uv_template', { layout, underlay, size: 2048 })
const solid = async (background) =>
  (
    await sharp({ create: { width: 512, height: 512, channels: 4, background } })
      .png()
      .toBuffer()
  ).toString('base64')
const assign = (name, uvLayout, base64, uvSide) =>
  call('import_asset', { name, uvLayout, uvSide, mimeType: 'image/png', base64 })
const bake = async (name) => {
  const path = await download(() => exportUV('studio', true), name + '.png')
  const bytes = await sharp(path).ensureAlpha().raw().toBuffer()
  return (face, x) => {
    const [u, v] = chartPoint(face, x, 0.46, 0)
    const where = (Math.floor(u * 2048) + 2048 * Math.floor(v * 2048)) * 4
    return [...bytes.subarray(where, where + 4)]
  }
}
const sampleSource = async (face) => {
  await call('set_camera', { view: face, preview: true })
  await view()
  await shot('source-' + face)
  return page.locator('.render-canvas').evaluate((c) => {
    const tmp = document.createElement('canvas')
    tmp.width = c.width
    tmp.height = c.height
    const ctx = tmp.getContext('2d')
    ctx.drawImage(c, 0, 0)
    const data = ctx.getImageData(0, 0, c.width, c.height).data
    let red = 0,
      green = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 100 && data[i] > data[i + 1] * 1.8 && data[i] > data[i + 2] * 1.35) red++
      if (data[i + 1] > 100 && data[i + 1] > data[i] * 1.8 && data[i + 1] > data[i + 2] * 1.35) green++
    }
    return { red, green }
  })
}
try {
  await start()
  await ready()
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await click('新建空白设计')
  await view()
  assert.equal((await design()).carId, 'model3')
  const { cars } = await call('list_library', { kind: 'cars' })
  const model3 = cars.find((c) => c.id === 'model3'),
    a45 = cars.find((c) => c.id === 'a45')
  assert.ok(model3.uvLayouts.includes('source') && model3.uvLayouts.includes('native'))
  assert.ok(a45.uvLayouts.includes('source') && !a45.nativeUV)
  assert.equal(model3.sourceUV.version, 1)
  assert.equal(model3.sourceUV.channel, 0)
  assert.equal(a45.sourceUV.method, 'islands')
  await click('导入')
  await click('原车 UV')
  await page.getByLabel('UV 类型').selectOption('source')
  await page.getByLabel('模板尺寸').selectOption('2048')
  await page.getByAltText('UV 模板预览').waitFor()
  await shot('00-source-uv')
  const guide = await download(() => click('下载 UV 模板'), 'source-before.png')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  // Encode UV axes as red/green. A source mirrored by the GLB would reverse
  // the red gradient on the opposite side. Both outer panels share a waistline.
  const coords = Buffer.alloc(1024 * 1024 * 3)
  for (let i = 0; i < 1024 * 1024; i++) {
    coords[3 * i] = (i % 1024) >> 2
    coords[3 * i + 1] = i >> 12
    coords[3 * i + 2] = 32
  }
  const gradient = (
    await sharp(coords, { raw: { width: 1024, height: 1024, channels: 3 } })
      .png()
      .toBuffer()
  ).toString('base64')
  const source = await assign('axes.png', 'source', gradient)
  assert.equal(source.skin.layout, 'source')
  assert.equal(source.asset.uvCarId, 'model3')
  await view()
  const flat = await bake('sides')
  for (const face of ['left', 'right']) {
    const sign = face === 'left' ? 1 : -1
    for (const [a, b] of [
      [0.34, 0.48],
      [0.56, 0.68],
    ]) {
      const start = flat(face, a),
        end = flat(face, b)
      assert.equal(start[3], 255)
      assert.equal(end[3], 255)
      assert.ok(sign * (end[0] - start[0]) > 10, face + ' reversed')
    }
    assert.ok(Math.abs(flat(face, 0.36)[1] - flat(face, 0.66)[1]) < 6, face + ' waistline')
  }
  await assign('original.png', 'native', await solid('#11ff21'), 'right')
  await view()
  const legacy = await bake('native-source')
  assert.deepEqual(legacy('left', 0.44), flat('left', 0.44))
  assert.deepEqual(legacy('right', 0.44), [17, 255, 33, 255])
  await assign('independent.png', 'studio', await solid('#0044ff'), 'right')
  await view()
  const mixed = await bake('studio-source')
  assert.deepEqual(mixed('left', 0.44), flat('left', 0.44))
  assert.deepEqual(mixed('right', 0.44), [0, 68, 255, 255])
  const after = await download(() => exportUV(), 'source-after.png')
  assert.ok(readFileSync(guide).equals(readFileSync(after)))
  await call('history', { action: 'undo' })
  await view()
  assert.equal((await design()).uv.right.layout, 'native')
  await assign('left.png', 'source', await solid('#ff1040'), 'left')
  await view()
  const left = await sampleSource('left'),
    right = await sampleSource('right')
  assert.ok(left.red > right.red + 1000 && right.green > left.green + 1000)
  await call('set_camera', { view: 'free', preview: false })
  await call('set_vehicle', { id: 'r8' })
  await view()
  await call('export_uv_template', { layout: 'source', size: 2048 }, true)
  await call(
    'import_asset',
    { name: 'wrong.png', mimeType: 'image/png', uvLayout: 'source', base64: gradient },
    true,
  )
  await call('set_vehicle', { id: 'model3' })
  await view()
  assert.equal((await design()).uv.left.layout, 'source')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Source masks, door gradients, native and studio splits, renderer and history passed', left, right)
} catch (error) {
  await shot('error')
  throw error
} finally {
  await close()
}
