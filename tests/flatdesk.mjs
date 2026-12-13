// Keep the two views visible while moving, rotating and duplicating a group.
// The rendered canvas should change before a gesture enters project history.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { page, start, shot, ready, design, call, click, log, close, urls, errors } = await launch({
  screen: { width: 1440, height: 930 },
})
const board = page.locator('.flat-board')
const paper = board.locator('.flat-paper')
const desk = page.locator('.flat-desk')
const canvas = page.locator('.render-canvas')
const spin = page.locator('.handles .spin-handle')
const layers = async () => {
  const p = await design()
  return p.layers.filter((l) => p.selectedIds.includes(l.id))
}
const center = async (el) => {
  await el.waitFor()
  const b = await el.boundingBox()
  assert.ok(b)
  return [b.x + b.width / 2, b.y + b.height / 2]
}
const stable = async () => {
  await call('inspect_view')
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
}
async function drag(target, dx, dy, cancel = false, mid) {
  const [x, y] = await center(target)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 5 })
  if (mid) await mid()
  if (cancel) await page.keyboard.press('Escape')
  await page.mouse.up()
}
const undo = () => call('history', { action: 'undo' })
const capture = async (name) => {
  await shot(name)
  const report = await page.evaluate(() => {
    const r = (selector) => document.querySelector(selector)?.getBoundingClientRect()
    const s = r('.flat-desk'),
      b = r('.flat-board'),
      v = r('.view-tools')
    const clipped = []
    for (const e of document.querySelectorAll('.flat-desk button, .rail button, .view-tools button')) {
      const rect = e.getBoundingClientRect()
      if (!rect.width || !rect.height || getComputedStyle(e).visibility === 'hidden') continue
      const center = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
      if (!e.contains(center)) clipped.push(e.getAttribute('aria-label') || e.innerText)
    }
    return { space: s.top, board: b.height, overlap: v?.height ? v.bottom - s.top : 0, clipped }
  })
  log(name, report)
  assert.ok(report.overlap <= 1)
  assert.ok(report.board > 36)
  return report
}
try {
  await start()
  await ready()
  await stable()
  assert.equal(await desk.count(), 0)
  await shot('home')
  await click('平面编辑', page.getByRole('navigation'))
  await paper.waitFor()
  await stable()
  assert.equal((await design()).workspace, 'split')
  await capture('split')
  await click('关闭面板')
  await call('set_camera', { view: 'left' })
  const a = await call('add_vector', {
    face: 'left',
    x: 0.46,
    y: 0.59,
    width: 0.078,
    ratio: 1.3,
    vector: { shape: 'star', sides: 5, fill: '#ffc513' },
  })
  const b = await call('add_text', {
    face: 'left',
    x: 0.54,
    y: 0.59,
    width: 0.067,
    text: '01',
    color: '#ffffff',
  })
  const ids = [a.id, b.id]
  await call('batch_layers', { ids, command: { action: 'group' } })
  await stable()
  const before = await layers()
  const origin = await paper.boundingBox()
  await capture('group')
  const middle = board.locator('.flat-drag-center')
  await page.keyboard.down('Alt')
  await drag(middle, 40, 6, true, async () => {
    assert.deepEqual(await layers(), before)
    await shot('mid-gesture')
  })
  assert.deepEqual((await design()).layers.slice(-2), before)
  await call('batch_layers', { ids })
  await drag(middle, 46, -8, false, async () => assert.deepEqual(await layers(), before))
  await page.keyboard.up('Alt')
  await stable()
  const moved = await layers()
  assert.equal(moved.length, 2)
  assert.ok(Math.abs(moved[0].x - before[0].x - 46 / origin.width) < 0.005)
  assert.ok(Math.abs(moved[1].x - moved[0].x - 0.08) < 0.001)
  await undo()
  assert.deepEqual(await layers(), before)
  await stable()
  await drag(spin, 39, 31)
  const spun = await layers()
  assert.notEqual(spun[0].rotation, 0)
  assert.equal(spun[0].rotation, spun[1].rotation)
  await stable()
  await shot('spun')
  await undo()
  await stable()
  assert.deepEqual(await layers(), before)
  await page.keyboard.press('Control+d')
  const copy = await layers()
  assert.equal(copy.length, 2)
  assert.notEqual(copy[0].group, before[0].group)
  await page.keyboard.press('Delete')
  assert.deepEqual((await design()).layers.slice(-2), before)
  await undo()
  await undo()
  await stable()
  const old = await board.boundingBox()
  await drag(page.locator('.flat-divider'), 0, -95)
  await stable()
  assert.ok((await board.boundingBox()).height > old.height + 45)
  await capture('expanded')
  const p = await center(board)
  const origWidth = (await paper.boundingBox()).width
  await page.mouse.move(...p)
  await page.mouse.wheel(0, -320)
  await page.waitForFunction(
    (w) => document.querySelector('.flat-paper').getBoundingClientRect().width > w + 5,
    origWidth,
  )
  await shot('zoom')
  await page.locator('.flat-divider').dblclick()
  await call('batch_layers', { ids: [] })
  for (const [width, height] of [
    [1280, 720],
    [990, 630],
    [740, 510],
    [390, 844],
    [360, 710],
  ]) {
    await page.setViewportSize({ width, height })
    await stable()
    await capture('size' + width)
  }
  await call('set_workspace', { mode: 'split', face: 'hood' })
  await stable()
  assert.equal((await design()).activeFace, 'hood')
  await shot('phone-hood')
  await page.keyboard.press('b')
  await desk.waitFor({ state: 'detached' })
  assert.equal((await design()).workspace, '3d')
  assert.equal(await canvas.count(), 1)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Live flat and vehicle transforms, cancel, undo, resize, zoom and face switching passed')
} catch (err) {
  await shot('error').catch(() => {})
  throw err
} finally {
  await close()
}
