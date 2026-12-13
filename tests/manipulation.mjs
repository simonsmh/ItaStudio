// Exercise the same pointer paths used by a person. WebMCP independently
// verifies that previews never leak into the persisted design or history.
import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
const { start, page, ready, design, shot, log, errors, urls, close, call, click } = await launch()
const handles = page.locator('.handles')
const center = async (locator) => {
  const rect = await locator.boundingBox()
  assert.ok(rect)
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}
const waitForView = () => call('inspect_view')
const current = () => design().then((p) => p.layers.find((d) => d.id === p.selected))
async function layout() {
  const positions = await handles.locator('.handle').evaluateAll((buttons) =>
    Object.fromEntries(
      buttons.map((button) => {
        const r = button.getBoundingClientRect()
        const x = r.left + r.width / 2,
          y = r.top + r.height / 2
        return [
          button.classList[1],
          { x, y, hit: button.contains(document.elementFromPoint(x, y)), w: r.width },
        ]
      }),
    ),
  )
  const points = Object.values(positions)
  assert.equal(points.length, 4)
  for (const p of points) {
    assert.ok(p.hit, 'Unreachable control ' + JSON.stringify(positions))
    for (const q of points) if (q !== p) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > (p.w + q.w) / 2)
  }
  assert.ok(positions['delete-handle'].x < positions['spin-handle'].x)
  assert.ok(positions['copy-handle'].y > positions['delete-handle'].y)
  return positions
}
try {
  await start()
  await ready()
  await waitForView()
  await call('set_rendering', { monitor: true })
  const initial = await design()
  const card = page.locator('.asset-tile').first()
  const startAt = await center(card)
  const dropX = 630,
    dropY = 487
  const beginDrag = async () => {
    await page.mouse.move(startAt.x, startAt.y)
    await page.mouse.down()
    await page.mouse.move(dropX, dropY, { steps: 5 })
    await page.locator('.drop-target.valid .drop-hint').waitFor()
    const guide = page.locator('.drop-hint')
    assert.equal(await guide.locator('span').textContent(), '放置到左侧')
    assert.ok(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    assert.deepEqual((await design()).layers, initial.layers)
  }
  await beginDrag()
  await shot('01-drop')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  assert.equal(await page.locator('.drop-target').count(), 0)
  assert.deepEqual((await design()).layers, initial.layers)
  await beginDrag()
  await page.mouse.up()
  await waitForView()
  const added = await current()
  assert.equal(added.assetId, 'lily')
  assert.equal(added.face, 'left')
  assert.equal((await design()).layers.length, initial.layers.length + 1)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, initial.layers)
  log('Small drag preview, cancel, snapped release and one-step undo passed')
  await click('关闭面板')
  await call('set_camera', { view: 'rear', zoom: 1 })
  const rear = await call('place_asset', {
    assetId: 'lily-chibi',
    face: 'rear',
    x: 0.32,
    y: 0.53,
    width: 0.32,
  })
  await waitForView()
  const rearHandles = await layout()
  const centerPoint = await handles
    .locator('polygon')
    .first()
    .evaluate((element) => {
      const box = element.getBoundingClientRect()
      const c = document.querySelector('.render-canvas').getBoundingClientRect()
      return {
        x: (box.left + box.width / 2 - c.left) / c.width,
        y: (box.top + box.height / 2 - c.top) / c.height,
      }
    })
  const { hit } = await call('inspect_view', { point: centerPoint })
  assert.equal(hit?.face, rear.face)
  assert.ok(
    Math.abs(hit.x - rear.x) < 0.04 && Math.abs(hit.y - rear.y) < 0.04,
    JSON.stringify({ hit, rear }),
  )
  const toast = await page
    .locator('.toast')
    .evaluateAll((nodes) => nodes[0]?.getBoundingClientRect().toJSON())
  if (toast)
    for (const { x, y, w } of Object.values(rearHandles)) {
      assert.ok(
        x + w / 2 < toast.left ||
          x - w / 2 > toast.right ||
          y + w / 2 < toast.top ||
          y - w / 2 > toast.bottom,
        'Status obscures a handle',
      )
    }
  await shot('02-rear')
  await click('复制图层', handles)
  const copy = await current()
  assert.notEqual(copy.id, rear.id)
  assert.equal(copy.assetId, rear.assetId)
  assert.equal(copy.face, rear.face)
  assert.ok(copy.x !== rear.x && copy.y !== rear.y)
  assert.equal((await design()).layers.length, initial.layers.length + 2)
  await waitForView()
  await click('删除图层', handles)
  assert.deepEqual((await design()).layers.at(-1), rear)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers.at(-1), copy)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers.at(-1), rear)
  await call('manage_layer', { id: rear.id, operation: 'select' })
  await call('edit_layer', { id: rear.id, width: 0.012 })
  await waitForView()
  await layout()
  await shot('03-tiny')
  log('Rear corner actions, history, selection, offset and tiny controls passed')
  await call('edit_layer', { id: rear.id, width: 0.24 })
  await waitForView()
  const anchor = await center(page.locator('.size-handle'))
  await page.mouse.move(anchor.x, anchor.y)
  await page.mouse.down()
  const before = await current()
  const burst = await page.evaluate(async (anchor) => {
    const button = document.querySelector('.size-handle')
    const canvas = document.querySelector('.render-canvas')
    let frames = 0
    const count = () => frames++
    canvas.addEventListener('framepaint', count)
    for (let i = 1; i <= 120; i++) {
      button.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          pointerId: 1,
          buttons: 1,
          clientX: anchor.x + i * 0.45,
          clientY: anchor.y + i * 0.11,
          pointerType: 'mouse',
        }),
      )
    }
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    canvas.removeEventListener('framepaint', count)
    return frames
  }, anchor)
  assert.equal(burst, 1)
  assert.deepEqual(await current(), before)
  await call('place_asset', { assetId: 'flower', face: 'left', x: 0.5, y: 0.5 }, true)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await waitForView()
  assert.deepEqual(await current(), before)
  const spin = await center(page.locator('.spin-handle'))
  await page.mouse.move(spin.x, spin.y)
  await page.mouse.down()
  await page.mouse.move(spin.x + 72, spin.y + 45, { steps: 5 })
  assert.deepEqual(await current(), before)
  await page.mouse.up()
  assert.notEqual((await current()).rotation, before.rotation)
  const { performance } = (await waitForView()).graphics
  assert.equal(performance.enabled, true)
  assert.equal(performance.drag.kind, 'layer')
  assert.ok(performance.drag.inputSamples > 0 && performance.drag.inputMs >= 0)
  log('Drag sample', performance.drag)
  await call('set_rendering', { monitor: false })
  assert.equal((await waitForView()).graphics.performance.enabled, false)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers.at(-1), before)
  await call('edit_layer', { id: rear.id, locked: true })
  assert.equal(await handles.count(), 0)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('120 input events -> one preview, no server edits during transform, Escape, commit and lock passed')
} catch (error) {
  await shot('error')
  throw error
} finally {
  await close()
}
