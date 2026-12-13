import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, start, ready, call, click, design, download, shot, log, errors, urls, close } = await launch()
const png = async (name, color) => {
  const bytes = await sharp({
    create: { width: 192, height: 192, channels: 4, background: color },
  })
    .png()
    .toBuffer()
  const { layer } = await call('import_asset', {
    name,
    dataUrl: 'data:image/png;base64,' + bytes.toString('base64'),
    place: { face: 'left', x: 0.38, y: 0.43, width: 0.18 },
  })
  return layer.id
}
const flat = async (name, width = 2048) => {
  await click('导出')
  await click('分面图')
  await page.getByLabel('要导出的区域').selectOption('left')
  await page.getByLabel('分面尺寸').selectOption(String(width))
  for (const label of ['包含底漆', '按可贴区域裁切']) {
    const toggle = page.getByRole('switch', { name: label, exact: true })
    if ((await toggle.getAttribute('aria-checked')) === 'true') await toggle.click()
  }
  const path = await download(() => click('导出 PNG'), name + '.png')
  const image = sharp(path, { limitInputPixels: false })
  const meta = await image.metadata()
  assert.ok(meta.hasAlpha)
  assert.deepEqual([meta.width, meta.height], [width, width / 4])
  const { data, info } = await image.resize(2048).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return (x, y = 0.5) => {
    const i = 4 * (Math.floor(x * info.width) + Math.floor(y * info.height) * info.width)
    return Array.from(data.subarray(i, i + 4))
  }
}
function closeColor(actual, expected, tolerance = 3) {
  assert.ok(
    expected.every((n, i) => Math.abs(actual[i] - n) <= tolerance),
    'expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual),
  )
}
try {
  await start()
  await ready()
  const before = await design()
  const changes = before.layers
    .filter((l) => l.face === 'left' && l.visible)
    .map((l) => ({ id: l.id, visible: false }))
  if (changes.length) await call('edit_layout', { changes })
  // Identical solid, square decals make every sampled pixel independent of
  // lighting, theme updates, anti-aliasing, fonts and the GL or WASM device.
  const base = await png('Ink backdrop', '#4090c0')
  const top = await png('Stencil', '#ff8040')
  const read = async () => (await design()).layers.find((l) => l.id === top)
  const edit = (params, fails = false) => call('edit_layer', { id: top, ...params }, fails)
  const stencil = {
    mask: { shape: 'ellipse', width: 0.68, height: 0.68 },
    blend: 'multiply',
  }
  await call('edit_layout', {
    changes: [
      { id: base, x: 0.5, y: 0.5, width: 0.18 },
      { id: top, x: 0.5, y: 0.5, width: 0.18, effects: stencil },
    ],
  })
  assert.deepEqual((await read()).effects, stencil)
  await edit({ effects: { blend: 'copy' } }, true)
  await edit(
    {
      effects: {
        mask: {
          shape: 'brush',
          strokes: [{ mode: 'erase', radius: 1, points: [] }],
        },
      },
    },
    true,
  )
  assert.deepEqual((await read()).effects, stencil)
  const multiply = await flat('fx-blend')
  closeColor(multiply(0.5), [64, 72, 48, 255])
  closeColor(multiply(0.576), [64, 144, 192, 255])
  assert.equal(multiply(0.65)[3], 0)
  log('MCP blend, stencil, independent transparent background passed')

  await call('edit_layer', { id: base, visible: false })
  const effects = {
    mask: { shape: 'rectangle', width: 0.6, height: 0.52, feather: 0.004 },
    gradient: { from: '#fd4f86', to: '#6534ea', angle: 0 },
    shadow: { x: 0.105, y: 0, blur: 0.013, color: '#314cdc', opacity: 0.8 },
    outline: { width: 0.032, color: '#12ff98' },
  }
  await edit({ effects })
  const saved = await read()
  assert.deepEqual(saved.effects, effects)
  await edit({ rotation: 43, flipX: true })
  assert.equal((await read()).rotation, 43)
  await call('history', { action: 'undo' })
  assert.deepEqual(await read(), saved)
  const check = (pixel) => {
    const a = pixel(0.5 - 0.16 * 0.18),
      b = pixel(0.5 + 0.16 * 0.18)
    assert.ok(a[0] > b[0] + 30 && a[2] + 19 < b[2])
    closeColor(pixel(0.5 + 0.316 * 0.18), [18, 255, 152, 255], 18)
    const shadow = pixel(0.5 + 0.371 * 0.18)
    assert.ok(shadow[2] > 185 && shadow[0] < 80 && shadow[3] > 170 && shadow[3] < 217)
    assert.equal(pixel(0.65)[3], 0)
    return [a, b, shadow]
  }
  const small = check(await flat('fx-styled'))
  if (process.env.UHD) {
    const huge = check(await flat('fx-wide', 16384))
    for (const [i, color] of huge.entries()) closeColor(color, small[i], 9)
  }
  log('gradient, independent outer stroke, shadow, rotation and undo passed', small)

  await edit({ effects: { mask: { shape: 'ellipse' } } })
  await call('manage_layer', { operation: 'select', id: top })
  if (!(await page.locator('.fx-panel').isVisible())) await click('图层', page.getByRole('navigation'))
  const panel = page.locator('.fx-panel')
  await panel.waitFor()
  if ((await panel.locator('.fx-open').getAttribute('aria-expanded')) !== 'true')
    await click('图层效果', panel)
  await click('蒙版', panel)
  await panel.getByLabel('蒙版形状', { exact: true }).selectOption('brush')
  const pad = panel.locator('canvas')
  await pad.scrollIntoViewIfNeeded()
  const r = await pad.boundingBox()
  assert.ok(r)
  await page.mouse.move(r.x + 0.35 * r.width, r.y + 0.5 * r.height)
  await page.mouse.down()
  await page.mouse.move(r.x + 0.65 * r.width, r.y + 0.5 * r.height, {
    steps: 12,
  })
  await page.mouse.up()
  const brush = (await read()).effects.mask
  assert.equal(brush.strokes.length, 1)
  assert.equal(brush.strokes[0].mode, 'erase')
  assert.ok(brush.strokes[0].points.length > 1)
  assert.equal(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true)
  await shot('fx-brush')
  const brushPixels = await flat('fx-erased')
  assert.equal(brushPixels(0.5)[3], 0)
  assert.equal(brushPixels(0.5, 0.7)[3], 255)
  await call('history', { action: 'undo' })
  assert.ok(!(await read()).effects.mask.strokes?.length)
  await call('history', { action: 'redo' })
  assert.deepEqual((await read()).effects.mask, brush)
  await edit({ effects: {} })
  assert.deepEqual((await read()).effects ?? {}, {})
  log('panel brush, transparent erased pixels and single-step mask history passed')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('fx-error').catch(() => {})
  throw e
} finally {
  await close()
}
