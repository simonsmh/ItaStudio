// Exercise the real layer panel and use the independent WebMCP readback to
// verify edit scope, stacking, selection, lock protection and history.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, start, ready, close, shot, log, click, call, design, errors, urls } = await launch({
  locale: 'zh-CN',
})
const stack = page.locator('.layer-stack')
const batchPanel = page.locator('.batch-panel')
const row = (name) =>
  stack.locator('.layer').filter({ has: page.locator('.layer-select', { hasText: name }) })
const choose = (name, modifiers = []) => row(name).locator('.layer-select').click({ modifiers })
const button = (where, name) => where.getByRole('button', { name, exact: true })
const batch = (command, ids, failure = false) =>
  call('batch_layers', ids ? { ids, command } : { command }, failure)
const undo = () => call('history', { action: 'undo' })
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)
const active = async (...ids) => {
  const p = await design()
  assert.deepEqual([...p.selectedIds].sort(), [...ids].sort())
  assert.equal(await stack.locator('.layer-select[aria-pressed=true]').count(), ids.length)
  return ids.map((id) => p.layers.find((layer) => layer.id === id))
}
const reachable = async (locator) => {
  await locator.scrollIntoViewIfNeeded()
  const result = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.5)
    return {
      hit: el.contains(hit),
      rect: r.toJSON(),
      text: el.textContent,
      visible: el.clientWidth >= el.scrollWidth - 1,
    }
  })
  assert.ok(result.hit && result.visible, 'Hidden or clipped control ' + JSON.stringify(result))
}

try {
  await start()
  await ready()
  await call('set_camera', { view: 'left', zoom: 1 })
  const add = (text, x, y) =>
    call('add_text', {
      text,
      face: 'left',
      x,
      y,
      width: 0.09,
      color: '#fffafa',
    })
  const a = await add('M17 ONE', 0.32, 0.48)
  const b = await add('M17 TWO', 0.46, 0.53)
  const c = await add('M17 END', 0.69, 0.59)
  const order = async () =>
    (await design()).layers.filter((l) => [a.id, b.id, c.id].includes(l.id)).map((l) => l.id)
  await click('图层', page.getByRole('navigation'))
  await choose(a.name)
  await choose(c.name, ['Control'])
  await active(a.id, c.id)
  await choose(a.name, ['Shift'])
  const before = await active(a.id, b.id, c.id)
  await click('垂直居中', batchPanel)
  const aligned = await active(a.id, b.id, c.id)
  near(aligned[0].y, aligned[1].y)
  near(aligned[1].y, aligned[2].y)
  await click('水平等距', batchPanel)
  const spaced = await active(a.id, b.id, c.id)
  near(spaced[1].x - spaced[0].x, spaced[2].x - spaced[1].x)
  await shot('01-selection')
  await undo()
  assert.deepEqual(await active(a.id, b.id, c.id), aligned)
  await undo()
  assert.deepEqual(await active(a.id, b.id, c.id), before)
  log('Ctrl / Shift, alignment, equal visual gaps and one-step history passed')

  await click('多选', stack)
  await choose(c.name)
  await click('多选', stack)
  await active(a.id, b.id)
  await click('成组', batchPanel)
  const [one, two] = await active(a.id, b.id)
  assert.ok(one.group && one.group === two.group)
  await choose(c.name)
  await choose(a.name)
  await active(a.id, b.id)
  await row(b.name).locator('.layer-member').click()
  await active(b.id)
  await click('选中整个组', stack)
  await active(a.id, b.id)
  const source = row(a.name)
  const destination = row(c.name)
  await source.dragTo(destination, {
    sourcePosition: { x: 42, y: 17 },
    targetPosition: { x: 46, y: 4 },
  })
  assert.deepEqual(await order(), [c.id, a.id, b.id])
  await active(a.id, b.id)
  await undo()
  assert.deepEqual(await order(), [a.id, b.id, c.id])
  await click('水平居中', batchPanel)
  const [left, right] = await active(a.id, b.id)
  near((left.x + right.x) * 0.5, 0.5)
  near(right.x - left.x, two.x - one.x)
  await shot('02-group')
  log('Group selection, member isolation, physical stack drag, face-relative alignment passed')

  await click('锁定选区', batchPanel)
  const locked = await active(a.id, b.id)
  assert.ok(locked.every((l) => l.locked))
  assert.ok(await button(stack, '删除').isDisabled())
  assert.ok(await button(batchPanel, '解组').isDisabled())
  await reachable(button(batchPanel, '解锁选区以批量编辑'))
  await batch({ action: 'transform', dx: 0.04 }, undefined, true)
  assert.deepEqual(await active(a.id, b.id), locked)
  await click('隐藏选区', batchPanel)
  assert.ok((await active(a.id, b.id)).every((l) => !l.visible))
  await click('显示选区', batchPanel)
  await click('解锁选区以批量编辑', batchPanel)
  const original = await active(a.id, b.id)
  await batch({ action: 'transform', dx: 0.035, dy: 0.016, scale: 1.1 }, [a.id, b.id])
  const moved = await active(a.id, b.id)
  near(moved[1].x - moved[0].x, 1.1 * (original[1].x - original[0].x))
  near(moved[0].width, 1.1 * original[0].width)
  await undo()
  assert.deepEqual(await active(a.id, b.id), original)
  await click('解组', batchPanel)
  assert.ok((await active(a.id, b.id)).every((l) => !l.group))
  await undo()
  assert.deepEqual(await active(a.id, b.id), original)
  await batch({ action: 'duplicate' })
  const copies = await design()
  const copied = copies.layers.filter((l) => copies.selectedIds.includes(l.id))
  assert.equal(copied.length, 2)
  assert.ok(copied[0].group && copied[0].group === copied[1].group && copied[0].group !== one.group)
  await undo()
  assert.deepEqual(await active(a.id, b.id), original)
  log('Group lock, visibility, WebMCP rejection, transform, ungroup, duplicate and undo passed')

  await page.setViewportSize({ width: 390, height: 844 })
  await stack.waitFor()
  await reachable(button(stack, '多选'))
  await click('锁定选区', batchPanel)
  await reachable(button(batchPanel, '解锁选区以批量编辑'))
  await shot('03-mobile-unlock')
  await click('解锁选区以批量编辑', batchPanel)
  await reachable(button(batchPanel, '解组'))
  assert.ok(await page.locator('.layer-content').evaluate((el) => el.scrollWidth <= el.clientWidth + 2))
  await shot('04-mobile-group')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (error) {
  await shot('error').catch(() => {})
  throw error
} finally {
  await close()
}
