// Exercise the editor only through its public controls and registered WebMCP tools.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { page, base, start, ready, call, click, shot, design, close, log, urls, errors } = await launch({
  screen: { width: 1500, height: 940 },
})
const keys = ['lily', 'yae', 'acheron', 'ellen', 'firefly', 'si']
const names = ['莉莉', '八重神子', '黄泉', '艾莲', '流萤', '祀']
const sizes = [20, 25, 22, 20, 29, 18]
const dialog = page.getByRole('dialog', { name: '整车方案库' })
const tiles = page.locator('.asset-card.hero .asset-tile')
const undo = () => call('history', { action: 'undo' })
const first = async () => {
  await tiles.first().waitFor()
  return tiles.evaluateAll((nodes) =>
    nodes.slice(0, 7).map((n) => n.getAttribute('aria-label').split(' · ')[0]),
  )
}
const selectionVisible = async () => {
  await dialog.locator('.look-list [aria-pressed=true]').evaluate(async (node) => {
    // Wait for dialog geometry and ResizeObserver after orientation changes.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const a = node.getBoundingClientRect(),
      b = node.parentElement.getBoundingClientRect()
    if (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1)
      throw Error('Selected edition is outside the list')
  })
}
const visibleImage = async (key) => {
  const image = dialog.locator('.look-frame img')
  await image.evaluate(async (n) => {
    await n.decode()
  })
  assert.ok((await image.getAttribute('src')).includes('/ed-' + key + '.webp'))
  assert.ok(await image.evaluate((n) => n.naturalWidth === 1280 && n.naturalHeight === 720))
}
try {
  await start()
  await ready()
  const p = await design()
  assert.equal(p.presetId, 'ed-lily')
  assert.deepEqual(await first(), [...names, '吟霖'])
  const { assets } = await call('list_library', { kind: 'assets', assetType: 'hero', limit: 6 })
  assert.deepEqual(
    assets.map((a) => a.presetId),
    keys.map((k) => 'ed-' + k),
  )
  const swatches = page.locator('.edition-swatch')
  assert.equal(await swatches.count(), 6)
  await shot('01-home')
  await swatches.nth(5).click()
  await visibleImage('si')
  assert.equal(await dialog.locator('.look-list button').count(), 6)
  for (const [caption, key] of [
    ['正侧', 'si-side'],
    ['右侧', 'si-right'],
    ['前杠', 'si-front'],
    ['后杠', 'si-rear'],
    ['前盖', 'si-hood'],
    ['顶盖', 'si-roof'],
    ['实顶', 'si-solid'],
    ['雨夜', 'si-night'],
    ['棚拍', 'si'],
  ]) {
    await click(caption, dialog)
    await visibleImage(key)
  }
  await selectionVisible()
  await shot('02-si')
  const photo = page.getByRole('dialog', { name: '高清预览' })
  const fullImage = async (key) => {
    const full = photo.locator('img')
    await full.evaluate((n) => n.decode())
    assert.ok((await full.getAttribute('src')).includes('/presets/full/ed-' + key + '.webp'))
    assert.ok(await full.evaluate((n) => n.naturalWidth === 2304 && n.naturalHeight === 1296))
  }
  await click('高清预览', dialog)
  await fullImage('si')
  await click('原始尺寸', photo)
  assert.ok(await photo.locator('.photo-scroll.native').evaluate((n) => n.scrollWidth === 2304))
  await shot('02-si-detail')
  await page.keyboard.press('ArrowRight')
  await fullImage('si-side')
  await page.keyboard.press('ArrowLeft')
  await fullImage('si')
  await page.keyboard.press('ArrowLeft')
  const portrait = photo.locator('img')
  await portrait.evaluate((n) => n.decode())
  assert.ok((await portrait.getAttribute('src')).includes('/art/portraits/si.webp'))
  assert.ok(await portrait.evaluate((n) => n.naturalWidth === 1536 && n.naturalHeight === 1024))
  await page.keyboard.press('ArrowRight')
  await fullImage('si')
  await page.keyboard.press('Escape')
  await photo.waitFor({ state: 'detached' })
  await visibleImage('si')
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
  assert.deepEqual((await design()).layers, p.layers)
  for (const i of [1, 2, 3, 4, 5, 0]) {
    await tiles.nth(i).click()
    const result = await design()
    assert.equal(result.presetId, 'ed-' + keys[i])
    assert.equal(result.layers.length, sizes[i])
    const { featured } = await call('recommend_paint', { assetId: assets[i].id })
    assert.equal(featured.presetId, result.presetId)
    assert.deepEqual(result.paint, featured.paint)
    assert.deepEqual(result.wheels, featured.wheels)
    const r = await call('check_layout', { checkText: true, minimumPpi: 40 })
    log(
      result.name,
      result.layers.length,
      'layers,',
      r.needReview,
      'geometric flags,',
      r.lowContrast,
      'low contrast,',
      r.obscuredText,
      'obscured,',
      r.lowResolution,
      'low resolution',
    )
    assert.equal(r.needReview, 0)
    assert.equal(r.lowResolution, r.layers.filter((l) => l.ppiExact != null && l.ppiExact < 40).length)
    assert.ok(r.textSamples.length >= 2)
    assert.ok(
      r.textSamples.every(
        (t) => t.contrast?.sampleCount > 0 && t.coveredFraction >= 0 && t.coveredFraction <= 1,
      ),
    )
    if (r.lowContrast || r.obscuredText)
      log(
        'Review',
        r.textSamples.filter((t) => t.obscured || t.contrast.review),
      )
    await call('inspect_view')
    if (i === 5) await shot('03-si-applied')
  }
  const map = await call('get_surface', {
    face: 'left',
    assetId: 'ellen-full',
    x: 0.66972,
    y: 0.99,
    width: 0.3928,
  })
  assert.ok(map.obstructions.length >= 2)
  assert.ok(map.suggestedFocus.x > 0 && map.suggestedFocus.y > 0)
  const placed = await call('place_asset', map.suggestedLayer)
  const checked = (await call('check_layout')).layers.find((l) => l.layerId === placed.id)
  assert.ok(checked.subject && !checked.obstruction)
  assert.ok(Math.abs(checked.focusCenter[0] - map.suggestedFocus.x) < 0.0001)
  await undo()
  await call('set_camera', { view: 'left', preview: true })
  const points = Array.from({ length: 48 }, (_, i) => ({
    x: 0.16 + (i % 12) * 0.06,
    y: 0.44 + Math.floor(i / 12) * 0.06,
  }))
  const frame = await call('inspect_view', { points, includeLayers: true, point: points[28] })
  assert.equal(frame.samples.length, 48)
  assert.equal(frame.layerId, frame.samples[28].layerId)
  assert.deepEqual(frame.layerIds, frame.samples[28].layerIds)
  const stacked = frame.samples.find((s) => s.layerIds?.length >= 2)
  assert.ok(stacked)
  assert.equal(stacked.layerId, stacked.layerIds[0])
  await call('edit_layer', { id: stacked.layerId, locked: true })
  const locked = await call('inspect_view', { point: stacked.point, includeLayers: true })
  assert.equal(locked.layerIds[0], stacked.layerId)
  assert.equal(locked.layerId, stacked.layerIds[1])
  await undo()
  await call('inspect_view', { points: [...points, points[0]] }, true)
  await call('set_camera', { view: 'left', preview: false })
  const label = await call('add_text', {
    text: 'QA',
    face: 'left',
    width: 0.11,
    x: 0.45,
    y: 0.52,
    rotation: -19,
    flipX: true,
    color: '#ffffff',
  })
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 128, 128)
    return c.toDataURL()
  })
  const over = await call('import_asset', {
    name: 'Cover',
    dataUrl,
    place: { face: 'left', x: label.x, y: label.y, width: 0.32 },
  })
  const coverage = async () =>
    (await call('check_layout', { face: 'left', checkText: true })).textSamples.find(
      (t) => t.layerId === label.id,
    )
  const opaque = await coverage()
  assert.ok(opaque.coveredFraction > 0.99 && opaque.obscured)
  await call('edit_layer', { id: over.layer.id, opacity: 0.35 })
  const partial = await coverage()
  assert.ok(Math.abs(partial.coveredFraction - 0.35) < 0.01 && partial.obscured)
  await call('edit_layer', { id: over.layer.id, opacity: 0 })
  const clear = await coverage()
  assert.equal(clear.coveredFraction, 0)
  assert.equal(clear.obscured, false)
  assert.deepEqual(clear.contrast, opaque.contrast)
  log('overlaid glyph coverage', opaque.coveredFraction, partial.coveredFraction, clear.coveredFraction)
  await page.locator('.saved[aria-label^="已自动保存"]').waitFor()
  const draft = await design()
  await page.goto(base + '?edition=si', { waitUntil: 'domcontentloaded' })
  await ready()
  await visibleImage('si')
  assert.deepEqual((await design()).layers, draft.layers)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('立绘', dialog)
  await dialog.locator('.look-frame.look-art img').evaluate((n) => n.decode())
  await shot('04-portrait')
  await click('前盖', dialog)
  await visibleImage('si-hood')
  await selectionVisible()
  await shot('04-phone')
  await click('套用到当前车', dialog)
  await dialog.waitFor({ state: 'detached' })
  const wrap = await design()
  assert.equal(wrap.presetId, 'ed-si')
  assert.ok(wrap.layers.some((l) => l.id === label.id))
  assert.deepEqual((await undo()).layers, draft.layers)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('editions-error').catch(() => {})
  throw e
} finally {
  await close()
}
