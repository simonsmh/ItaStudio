// Large full-figure art can have its geometric centre well below the car.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { start, ready, call, page, close, click, shot, errors, urls, log, design } = await launch({
  screen: { width: 1450, height: 876 },
})
const check = (a, b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7, JSON.stringify([a, b]))
try {
  await start()
  await ready()
  const initial = await call('apply_preset', { id: 'ed-si', target: 'design' })
  const image = initial.layers.find((l) => l.face === 'left' && l.slot === 'main')
  await call('edit_layer', {
    id: image.id,
    x: 0.612,
    y: 0.53,
    width: 1.62,
    rotation: -29,
    flipX: false,
    pivot: 'focus',
  })
  await call('manage_layer', { id: initial.layers.find((l) => l.slot === 'title').id, operation: 'select' })
  const p = await design()
  const main = p.layers.find((l) => l.face === 'left' && l.slot === 'main')
  const label = p.layers.find((l) => l.face === 'left' && l.slot === 'title')
  const id = main.id
  assert.ok(main.y > 1 && main.width > 1.2)
  const focus = async () =>
    (await call('check_layout', { face: 'left' })).layers.find((l) => l.layerId === id).focusCenter
  const before = await focus()
  await call('edit_layer', { id, rotation: -17, width: 1.4, flipX: true, pivot: 'focus' })
  check(before, await focus())
  await call('edit_layer', { id, x: 0.621, y: 0.441, pivot: 'focus' })
  check([0.621, 0.441], await focus())
  const prior = await design()
  await call(
    'edit_layout',
    {
      changes: [
        { id, width: 1.12, pivot: 'focus' },
        { id: label.id, pivot: 'focus', rotation: 30 },
      ],
    },
    true,
  )
  assert.deepEqual((await design()).layers, prior.layers)
  await call('history', { action: 'undo' })
  assert.deepEqual((await call('history', { action: 'undo' })).layers, p.layers)
  await call('set_camera', { view: 'left' })
  await call('manage_layer', { id, operation: 'select' })
  await call('inspect_view')
  const resize = page.locator('.size-handle')
  await resize.waitFor()
  const r = await resize.boundingBox()
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 20, y - 12, { steps: 4 })
  await page.mouse.up()
  await call('inspect_view')
  const layer = (await design()).layers.find((l) => l.id === id)
  assert.ok(layer.width < main.width)
  check(before, await focus())
  await page.locator('.spin-handle').press('ArrowRight')
  await call('inspect_view')
  assert.equal((await design()).layers.find((l) => l.id === id).rotation, main.rotation + 1)
  check(before, await focus())
  await click('图层', page.getByRole('navigation'))
  const mode = page.getByRole('switch', { name: /围绕焦点变换/ })
  assert.equal(await mode.getAttribute('aria-checked'), 'true')
  await click('水平翻转')
  check(before, await focus())
  await call('inspect_view')
  await shot('si-pivot')
  await mode.click()
  assert.equal(await mode.getAttribute('aria-checked'), 'false')
  const center = (await design()).layers.find((l) => l.id === id)
  await click('水平翻转')
  const now = (await design()).layers.find((l) => l.id === id)
  assert.equal(now.x, center.x)
  assert.equal(now.y, center.y)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log(
    'Oversize illustration, eye coordinates, rollback, keyboard, resize drag, flips and center mode passed',
  )
} catch (error) {
  await shot('pivot-error').catch(() => {})
  throw error
} finally {
  await close()
}
