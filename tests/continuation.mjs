import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { page, start, ready, shot, call, click, design, log, errors, urls, close } = await launch({
  screen: { width: 1440, height: 920 },
})
try {
  await start()
  await ready()
  await call('set_camera', { view: 'left' })
  const mark = await call('add_vector', {
    face: 'left',
    x: 0.14,
    y: 0.57,
    width: 0.18,
    ratio: 3.4,
    rotation: 4,
    vector: {
      shape: 'ribbon',
      fill: '#fdca53',
      gradient: { to: '#9952da', angle: 30 },
      stroke: '#fffcf5',
      strokeWidth: 0.006,
    },
  })
  const p = await design()
  const panel = page.locator('.seam-section')
  if (!(await panel.isVisible())) await click('图层', page.getByRole('navigation'))
  await click('跨面续贴', panel)
  await click('车尾', panel)
  const slider = panel.getByRole('slider', { name: '原面占比' })
  await slider.focus()
  await slider.press('ArrowRight')
  assert.equal(await slider.inputValue(), '0.51')
  const button = panel.getByRole('button', { name: '应用续贴' })
  await page.waitForFunction(() => !document.querySelector('.seam-section .wide')?.disabled)
  await button.scrollIntoViewIfNeeded()
  assert.equal((await design()).layers.length, p.layers.length)
  const proof = await panel.locator('canvas').evaluate((el) => {
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    let left = 0,
      right = 0
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] && data[i] > 65) {
        const x = (i / 4) % el.width
        if (x < el.width / 2 - 6) left++
        if (x > el.width / 2 + 6) right++
      }
    return { left, right }
  })
  assert.ok(proof.left > 45 && proof.right > 45)
  await shot('seam-preview')
  await button.click()
  await page.waitForFunction(() => !document.querySelector('.seam-proof'))
  const extended = await design()
  const copy = extended.layers.at(-1)
  assert.equal(copy.face, 'rear')
  assert.deepEqual(copy.vector, mark.vector)
  assert.ok(Math.abs(copy.width * 0.426 - mark.width) < 1e-6)
  assert.notEqual(copy.id, mark.id)
  assert.equal(extended.layers.length, p.layers.length + 1)
  assert.equal(extended.activeFace, 'rear')
  await call('set_camera', { view: 'backCorner', zoom: 1.22 })
  await call('batch_layers', { ids: [] })
  await click('关闭面板')
  await call('inspect_view')
  await shot('seam-rear')
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, p.layers)
  const hoodie = await call('add_vector', {
    face: 'hood',
    x: 0.52,
    y: 0.56,
    width: 0.16,
    ratio: 0.97,
    vector: { shape: 'star', sides: 4, fill: '#ffc45c' },
  })
  const hood = await call('continue_layer', { id: hoodie.id, action: 'apply', to: 'front' })
  assert.ok(hood.seam.vertical)
  assert.equal((await design()).activeFace, 'front')
  await call('continue_layer', { id: hoodie.id, action: 'apply', to: 'roof' }, true)
  await call('history', { action: 'undo' })
  assert.equal((await design()).layers.at(-1).id, hoodie.id)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Seam preview on both panels, placement, independent layer and undo passed', proof)
} catch (error) {
  await shot('error').catch(() => {})
  throw error
} finally {
  await close()
}
