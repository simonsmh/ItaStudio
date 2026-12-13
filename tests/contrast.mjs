import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { page, ready, call, start, click, shot, design, log, errors, urls, close } = await launch({
  screen: { width: 1366, height: 850 },
})
const title = (p, side = 'left') =>
  p.layers.find((l) => l.face === side && l.kind === 'text' && l.slot === 'title')
try {
  await start()
  await ready()
  const app = async (mode, mirror = true) =>
    call('auto_layout', {
      assetId: 'lily-full',
      mode,
      from: 'left',
      mirror,
      avoid: true,
      recolor: false,
      kit: 'classic',
    })
  const first = await app('flow')
  assert.notEqual(title(first).color.toLowerCase(), '#ffffff')
  assert.equal(title(first).color, title(first, 'right').color)
  await call('edit_layer', { id: title(first, 'right').id, color: '#103258' })
  const retained = title(await design(), 'right')
  await call('set_paint', { base: '#050515' })
  const second = await app('clean', false)
  assert.equal(title(second).color, '#ffffff')
  assert.deepEqual(title(second, 'right'), retained)
  const id = title(second).id
  await call('edit_layer', { id, color: '#112255', locked: true })
  const locked = await app('sprint')
  assert.equal(title(locked).color, '#112255')
  await call('edit_layer', { id, locked: false })
  await call('edit_layer', { id, color: '#909090' })
  await call('manage_layer', { id, operation: 'select' })
  await click('文字', page.getByRole('navigation'))
  await click('根据背景调整字色')
  assert.notEqual(title(await design()).color, '#909090')
  await shot('lettering')
  await call('history', { action: 'undo' })
  assert.equal(title(await design()).color, '#909090')
  await call('set_paint', { base: '#ffffff' })
  const sprint = await app('sprint')
  log(
    'Title colors different on the same paint',
    title(first).color,
    title(sprint).color,
    title(sprint).outline,
  )
  assert.notEqual(title(sprint).color, title(first).color)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('contrast-error').catch(() => {})
  throw e
} finally {
  await close()
}
