// A native skin may reuse the same UV across both doors. Test such textures
// as actual files, with the shared original and separate left/right opacity.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'fflate'
import sharp from 'sharp'
import { launch } from './harness.mjs'
import { tsImport } from 'tsx/esm/api'

const { registerPanels } = await tsImport('../src/engine/teslaProjection.ts', import.meta.url)

const { page, start, ready, call, design, click, shot, download, close, log, errors, urls } = await launch({
  screen: { width: 1280, height: 800 },
})
const importColor = async (background, uvSide) =>
  call('import_asset', {
    name: uvSide || 'original',
    uvSide,
    uvLayout: 'native',
    mimeType: 'image/png',
    base64: (
      await sharp({ create: { width: 512, height: 512, channels: 4, background } })
        .png()
        .toBuffer()
    ).toString('base64'),
  })
const rgba = (path) => sharp(path).ensureAlpha().raw().toBuffer()
const template = (args = {}) => call('export_uv_template', { size: 2048, underlay: true, ...args })
try {
  await start()
  await ready()
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await click('新建空白设计')
  await call('inspect_view')
  assert.equal((await design()).carId, 'model3')
  await call('export_uv_template', { underlay: true }, true)
  await call('set_paint', { base: '#000000' })
  const left = await importColor('#ff0000')
  const right = await importColor('#00ff00', 'right')
  await call('set_uv', { assetId: left.assetId, side: 'left', opacity: 0.8 })
  await call('set_uv', { assetId: right.assetId, side: 'right', opacity: 0.4 })
  await call('inspect_view')
  const before = await design()
  await call('export_uv_template', { wire: true, underlay: true }, true)
  await call('export_uv_template', { layout: 'native', underlay: true }, true)
  await click('展开当前底图')
  await page.getByAltText('UV 模板预览').waitFor()
  assert.equal(await page.getByLabel('模板样式').inputValue(), 'underlay')
  assert.equal(await page.getByLabel('UV 类型').inputValue(), 'studio')
  await page.getByLabel('模板尺寸').selectOption('2048')
  await shot('01-two-sides')
  const file = await download(() => click('下载展开贴图'), 'both.png')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const viaAgent = await download(() => template(), 'agent.png')
  assert.deepEqual(readFileSync(viaAgent), readFileSync(file))
  assert.deepEqual((await design()).uv, before.uv)
  const data = await rgba(file)
  assert.equal(data.length, 2048 * 2048 * 4)
  const counts = [0, 0],
    wrong = [0, 0]
  for (let i = 0; i < 2048 * 960; i++) {
    const j = 4 * i
    if (data[j + 3] === 0) continue
    const side = i < 2048 * 481 ? 0 : 1
    counts[side]++
    if (
      data[j + side] !== 255 ||
      data[j + 1 - side] !== 0 ||
      data[j + 2] !== 0 ||
      data[j + 3] !== [204, 102][side]
    )
      wrong[side]++
  }
  log('Native to studio, painted texels and differing RGBA by side', counts, wrong)
  assert.ok(counts.every((n) => n > 150000))
  assert.deepEqual(wrong, [0, 0])
  const wrap = await download(
    () => call('export_tesla_wrap', { format: 'png', name: 'Native' }),
    'Native.png',
  )
  const packed = await rgba(wrap)
  const mask = inflateSync(readFileSync('public/tesla/model3.deflate'))
  const panels = registerPanels('model3', mask)
  const point = { x: 0, y: 0, face: null }
  let excluded = 0
  const samples = [0, 0],
    bad = [0, 0]
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const j = i * 4,
      side = i % 1024 < 512 ? 0 : 1
    panels[mask[i]]((i % 1024) + 0.5, (i >> 10) + 0.5, point)
    if (!point.face) {
      // The legacy Model 3 has plain mirrors and a protected rear plate.
      assert.deepEqual([...packed.subarray(j, j + 4)], [0, 0, 0, 255])
      excluded++
      continue
    }
    samples[side]++
    if (Math.abs(packed[j + side] - [204, 102][side]) > 1 || packed[j + 1 - side] > 1 || packed[j + 2] > 1)
      bad[side]++
  }
  log('Native to Paint Shop, interior samples and differing RGB by side', samples, bad)
  assert.equal(excluded, 7274)
  assert.deepEqual(bad, [0, 0])
  await call('import_asset', {
    uvLayout: 'studio',
    base64: readFileSync(file).toString('base64'),
    mimeType: 'image/png',
  })
  const reloaded = await design()
  assert.equal(reloaded.uv.left.layout, 'studio')
  assert.equal(reloaded.uv.right.layout, 'studio')
  assert.equal(reloaded.uv.left.opacity, 1)
  assert.equal(reloaded.uv.right.opacity, 1)
  await call('inspect_view')
  await shot('02-reimported')
  const round = await download(
    () => call('export_tesla_wrap', { format: 'png', name: 'Studio' }),
    'Studio.png',
  )
  const studio = await rgba(round)
  let changed = 0
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] && Math.abs(packed[i * 4] + packed[i * 4 + 1] - (studio[i * 4] + studio[i * 4 + 1])) > 1)
      changed++
  }
  log('Changed interior colors after a studio round trip', changed)
  assert.equal(changed, 0)
  if (process.env.UV_UHD) {
    for (const size of [4096, 8192]) {
      const path = await download(() => template({ size }), 'underlay-' + size + '.png')
      assert.equal((await sharp(path).metadata()).width, size)
      for (const [row, expected] of [
        [0.137, [255, 0, 0, 204]],
        [0.371, [0, 255, 0, 102]],
      ]) {
        const sample = await sharp(path)
          .extract({ left: size >> 1, top: Math.round(row * size), width: 1, height: 1 })
          .ensureAlpha()
          .raw()
          .toBuffer()
        assert.deepEqual([...sample], expected)
      }
    }
  }
  await call('set_uv', { assetId: null, side: 'left' })
  const single = await download(() => template(), 'single.png')
  const flat = await rgba(single)
  assert.equal(
    flat.subarray(0, 481 * 2048 * 4).some((c) => c !== 0),
    false,
  )
  assert.ok(flat.subarray(481 * 2048 * 4, 960 * 2048 * 4).some((c) => c === 255))
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('error')
  throw e
} finally {
  await close()
}
