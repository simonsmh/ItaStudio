import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, ready, call, start, click, shot, design, engine, log, errors, urls, close } = await launch({
  screen: { width: 1585, height: 992 },
  touch: true,
})
try {
  await start()
  await ready()
  const before = await design()
  const prior = await page.locator('.render-canvas').evaluate((c) => [c.width, c.height])
  await click('车漆', page.getByRole('navigation'))
  await shot('19-paint')
  await click('对比漆面')
  const dialog = page.getByRole('dialog', { name: '对比漆面' })
  const bar = dialog.getByRole('slider', { name: '漆面对比分界线' })
  const apply = dialog.getByRole('button', { name: '应用磨砂' })
  await dialog.getByText(/拖动分界线对比/).waitFor()
  assert.ok(await apply.isEnabled())
  assert.deepEqual(await design(), before)
  const samples = () =>
    dialog.locator('.split-view img').evaluateAll(async (imgs) => {
      const c = document.createElement('canvas')
      c.width = 400
      c.height = 225
      const ctx = c.getContext('2d', { willReadFrequently: true })
      const data = await Promise.all(
        imgs.map(async (i) => {
          await i.decode()
          if (i.naturalWidth !== 1920 || i.naturalHeight !== 1080) throw Error('Incorrect resolution')
          ctx.drawImage(i, 0, 0, c.width, c.height)
          return ctx.getImageData(0, 0, c.width, c.height).data
        }),
      )
      const diff = (x, y, w, h) => {
        let sum = 0
        for (let j = y; j < y + h; j++)
          for (let i = x; i < x + w; i++) {
            const offset = (j * c.width + i) * 4
            for (let k = 0; k < 3; k++) sum += Math.abs(data[0][offset + k] - data[1][offset + k])
          }
        return sum / (w * h * 3)
      }
      return { paint: diff(131, 109, 153, 37), sky: diff(62, 4, 286, 28) }
    })
  const matte = await samples()
  assert.ok(matte.paint > 0.5 && matte.sky < 0.9, JSON.stringify(matte))
  await shot('20-finishes')
  const b = await bar.boundingBox()
  await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width * 0.78, b.y + b.height * 0.5, { steps: 4 })
  await page.mouse.up()
  assert.ok(+(await bar.inputValue()) > 73)
  await click('放大漆面', dialog)
  assert.ok(await dialog.locator('.enlarged').isVisible())
  await click('缎面', dialog)
  const satin = await samples()
  assert.ok(satin.paint > 0.5 && satin.sky < 0.9)
  assert.notEqual(matte.paint, satin.paint)
  await shot('21-closeup')
  await click('查看全车', dialog)
  await page.setViewportSize({ width: 390, height: 844 })
  await bar.tap({ position: { x: 89, y: 63 } })
  assert.ok(+(await bar.inputValue()) < 38)
  await shot('22-phone')
  await click('应用缎面', dialog)
  assert.equal((await design()).paint.finish, 'satin')
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).paint, before.paint)
  assert.deepEqual((await design()).layers, before.layers)
  await page.setViewportSize({ width: 1585, height: 992 })
  await call('inspect_view')
  assert.deepEqual(await page.locator('.render-canvas').evaluate((c) => [c.width, c.height]), prior)
  await click('对比漆面')
  await click('关闭对话框', dialog)
  await dialog.waitFor({ state: 'hidden' })
  await page.waitForFunction(() => document.querySelector('.render-canvas').width !== 1920)
  await call('inspect_view')
  assert.deepEqual((await design()).paint, before.paint)
  log(
    'Compared finishes with unchanged environment, drag, touch, zoom, reversible apply and cancel',
    engine,
    matte,
    satin,
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('compare-error').catch(() => {})
  throw e
} finally {
  await close()
}
