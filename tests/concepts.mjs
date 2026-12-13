import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, ready, start, close, call, design, errors, shot, click, log } = await launch({
  screen: { width: 1440, height: 900 },
})
const dialog = page.getByRole('dialog', { name: '整车提案', exact: true })
const panel = page.locator('.float-panel')
const action = (label) => click(label, dialog)
const entry = () => click('整车提案', panel)
const selected = dialog.locator('.concept-card[aria-pressed=true]')
const viewport = dialog.locator('.concept-viewport')
const cards = dialog.locator('button.concept-card')
const inspect = () => call('inspect_view')
const capture = async () => {
  const {
    name,
    carId,
    paint,
    scene,
    layers,
    layout,
    activeFace,
    selected,
    selectedIds,
    skin,
    wheels,
    workspace,
  } = await design()
  return {
    name,
    carId,
    paint,
    scene,
    layers,
    layout,
    activeFace,
    selected,
    selectedIds,
    skin,
    wheels,
    workspace,
  }
}
const draw = async () => {
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
  await dialog.locator('.concept-viewport[data-trial=ready]').waitFor()
}
async function open() {
  if (!(await panel.isVisible())) await click('素材', page.getByRole('navigation'))
  await entry()
  await dialog.waitFor()
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.concept-card .concept-sheet[data-state=ready]').length === 3 &&
      document.querySelectorAll('.concept-faces .concept-sheet[data-state=ready]').length === 6,
  )
  await draw()
}
async function fit() {
  for (const el of [
    dialog,
    dialog.locator('.concept-top'),
    dialog.locator('.concept-main'),
    dialog.locator('.concept-actions'),
    dialog.locator('.concept-cards'),
    dialog.locator('.concept-report'),
  ]) {
    if (!(await el.isVisible())) continue
    const check = await el.evaluate((n) => ({
      width: n.clientWidth,
      inner: n.scrollWidth,
      right: n.getBoundingClientRect().right,
      height: n.clientHeight,
      scroll: n.scrollHeight,
      win: innerWidth,
      class: n.className,
    }))
    assert.ok(check.inner <= check.width + 2 && check.right <= check.win + 2, JSON.stringify(check))
    if (check.class.startsWith('concept-surface') || check.class === 'concept-main')
      assert.ok(check.scroll <= check.height + 2, JSON.stringify(check))
  }
}
async function dismiss() {
  await dialog.waitFor({ state: 'detached' })
  await ready()
  await inspect()
}

try {
  await start()
  await ready()
  const manual = await call('add_text', { text: 'ITASTUDIO', face: 'left', x: 0.5, y: 0.68, width: 0.13 })
  await call('edit_layer', { id: manual.id, locked: true })
  await call('set_camera', { view: 'right', zoom: 1.18, panX: 0.05, panY: -0.02 })
  await call('set_paint', { base: '#274370' })
  const future = await capture()
  await call('history', { action: 'undo' })
  await inspect()
  const before = await capture()
  const camera = (await design()).camera
  await open()
  assert.equal(await cards.count(), 3)
  assert.equal(await dialog.locator('.concept-metrics dd').count(), 3)
  assert.equal(await dialog.locator('.concept-faces button').count(), 6)
  assert.equal(await selected.count(), 1)
  const stats = await cards.evaluateAll((nodes) =>
    nodes.map((n) => {
      const image = n.querySelector('canvas')
      const c = document.createElement('canvas')
      c.width = 128
      c.height = 32
      const ctx = c.getContext('2d')
      ctx.drawImage(image, 0, 0, c.width, c.height)
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data
      let hash = 0,
        total = 0
      for (let i = 0; i < pixels.length; i++) {
        if (i % 4 === 3 && pixels[i] > 0) total++
        hash = Math.imul(hash ^ pixels[i], 16777619)
      }
      return { hash, total, id: n.dataset.planId }
    }),
  )
  assert.deepEqual(stats.map((s) => s.id).sort(), ['asymmetric', 'circuit', 'gallery'])
  assert.equal(new Set(stats.map((s) => s.hash)).size, 3, 'the three selected-side previews must differ')
  assert.ok(
    stats.every((s) => s.total > 0 && s.total < 128 * 32),
    'each view is masked',
  )
  await fit()
  await shot('00-concepts')
  await page.keyboard.press('2')
  await draw()
  assert.equal(await selected.getAttribute('data-plan-id'), await cards.nth(1).getAttribute('data-plan-id'))
  const bounds = await viewport.boundingBox()
  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * 0.68, bounds.y + bounds.height * 0.54, { steps: 6 })
  await page.mouse.up()
  await action('对比原稿')
  await draw()
  assert.equal(await dialog.locator('.concept-apply').isDisabled(), true)
  assert.deepEqual(await capture(), before)
  await shot('01-comparison-original')
  await action('对比原稿')
  await draw()
  await action('六面校对')
  for (const face of ['right', 'front', 'rear', 'roof', 'hood', 'left']) {
    await dialog.locator('.concept-faces [data-side="' + face + '"]').click()
    const image = dialog.locator(
      '.concept-print .concept-sheet[data-state=ready][data-sheet="' + face + '"] canvas',
    )
    await image.waitFor()
    const dimensions = await image.evaluate((c) => [c.width, c.height])
    assert.ok(dimensions[0] >= 1024 && dimensions[1] >= 744, face + ' proof resolution')
  }
  await action('对比原稿')
  await dialog.locator('.concept-original .concept-sheet[data-state=ready]').waitFor()
  const divider = dialog.getByRole('slider', { name: '原稿与提案分界线' })
  await divider.press('Shift+ArrowRight')
  assert.equal(await divider.getAttribute('aria-valuenow'), '60')
  await action('放大')
  await shot('02-sheet-wipe')
  await page.keyboard.press('Escape')
  await dismiss()
  assert.deepEqual(await capture(), before)
  assert.deepEqual((await design()).camera, camera)
  // Switching proposals, orbiting and comparing must preserve the redo branch.
  await call('history', { action: 'redo' })
  assert.deepEqual(await capture(), future)
  await call('history', { action: 'undo' })
  await click('智能布局设置', panel)
  const original = await capture()
  await open()
  await dialog.locator('.concept-card[data-plan-id="asymmetric"]').click()
  await draw()
  await page.setViewportSize({ width: 390, height: 844 })
  await dialog.locator('.concept-more').waitFor()
  await fit()
  const mobileWindow = await viewport.boundingBox()
  const renderSurface = await page.locator('.render-canvas').boundingBox()
  assert.ok(mobileWindow.height > 265)
  assert.ok(
    renderSurface.y + renderSurface.height >= mobileWindow.y + mobileWindow.height - 1,
    'mobile renderer covers the full proposal viewport',
  )
  await shot('03-mobile')
  await dialog.locator('.concept-more').click()
  await fit()
  await shot('04-mobile-report')
  await dialog.locator('.concept-faces [data-side="right"]').click()
  await dialog.locator('.concept-print .concept-sheet[data-state=ready]').waitFor()
  await action('对比原稿')
  await dialog.locator('.concept-original .concept-sheet[data-state=ready]').waitFor()
  await page.setViewportSize({ width: 320, height: 680 })
  await fit()
  await shot('05-small-sheet')
  await page.setViewportSize({ width: 812, height: 375 })
  await fit()
  await shot('06-landscape')
  await action('3D 试穿')
  await draw()
  await action('应用提案')
  await dismiss()
  const applied = await capture()
  assert.equal(applied.carId, original.carId)
  assert.deepEqual(applied.scene, original.scene)
  assert.notDeepEqual(applied.layers, original.layers)
  assert.deepEqual(
    applied.layers.find((l) => l.id === manual.id),
    original.layers.find((l) => l.id === manual.id),
  )
  await call('history', { action: 'undo' })
  assert.deepEqual(await capture(), original)
  await call('history', { action: 'redo' })
  assert.deepEqual(await capture(), applied)
  assert.deepEqual(errors, [])
  log(
    'Proposal selection, six masked faces, original comparison, camera restore, mobile layout and undo verified.',
  )
} finally {
  await close()
}
