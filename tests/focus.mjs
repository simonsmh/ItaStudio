import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, ready, call, start, click, shot, design, log, errors, urls, close, download } = await launch()
try {
  // Hold the initial model so the first drop hits the loading poster path.
  let unblock
  const barrier = new Promise((res) => {
    unblock = res
  })
  await page.route('**/vehicles/model3.glb', async (route) => {
    await barrier
    await route.continue()
  })
  await start()
  const canvas = page.locator('.render-canvas[data-state=loading]')
  await canvas.waitFor({ state: 'attached' })
  const source = await sharp('public/art/lily-full.webp').png().toBuffer()
  const transfer = await page.evaluateHandle((value) => {
    const data = new DataTransfer()
    data.items.add(
      new File([Uint8Array.from(atob(value), (c) => c.charCodeAt(0))], '全身莉莉.png', {
        type: 'image/png',
      }),
    )
    return data
  }, source.toString('base64'))
  await canvas.dispatchEvent('drop', { clientX: 630, clientY: 487, dataTransfer: transfer })
  await page.getByText(/将按落点贴图/).waitFor()
  unblock()
  await ready()
  await page.getByText('全身莉莉', { exact: true }).first().waitFor()
  const d = (await design()).layers.at(-1)
  assert.equal(d.name, '全身莉莉')
  assert.equal(d.face, 'left')
  await click('素材', page.getByRole('navigation'))
  await click('智能布局设置')
  const target = page.getByLabel('标记主图焦点'),
    box = await target.boundingBox()
  assert.ok(box)
  await page.mouse.move(box.x + 0.37 * box.width, box.y + 0.15 * box.height)
  await page.mouse.down()
  await page.mouse.move(box.x + 0.57 * box.width, box.y + 0.25 * box.height, { steps: 5 })
  await page.mouse.up()
  const f = async () => (await design()).customFocus.find((p) => p.assetId === d.assetId)
  const pt = await f()
  assert.ok(Math.abs(pt.y - 0.25) < 0.02)
  assert.ok(Math.abs(pt.x - 0.57) < 0.02)
  await page.keyboard.press('Control+z')
  assert.equal(await f(), undefined)
  await page.keyboard.press('Control+Shift+z')
  const size = page.getByRole('spinbutton', { name: '焦点宽度数值' })
  await size.fill('18')
  await size.press('Enter')
  assert.equal((await f()).width, 0.18)
  await shot('28-focus')
  const a = await call('list_library', { query: '全身莉莉' })
  assert.ok(Math.abs(a.assets[0].focus[0] - 0.57) < 0.02)
  assert.equal(a.assets[0].focus[2], 0.18)
  await call('set_focus', { assetId: 'shards', focus: null }, true)
  await call('set_focus', { assetId: d.assetId, focus: { x: 0.56, y: 0.18, width: 0.19 } })
  assert.equal((await f()).width, 0.19)
  await click('应用布局')
  await page.getByRole('tab', { name: '我的素材' }).waitFor()
  const now = await design()
  assert.deepEqual(
    now.layers.find((l) => l.id === d.id),
    d,
  )
  assert.equal(now.layers.filter((l) => l.assetId === d.assetId).length, 2)
  await page.locator('.file-name').click()
  const saved = await download(
    () => page.getByRole('menuitem', { name: '下载工程' }).click(),
    'with-focus.ita',
  )
  assert.equal(JSON.parse(readFileSync(saved, 'utf8')).focuses[0].width, 0.19)
  await call('set_focus', { assetId: d.assetId, focus: null })
  assert.equal(await f(), undefined)
  await page.locator('.topbar input[type=file]').setInputFiles(saved)
  await page.getByText('工程已打开').waitFor()
  assert.equal((await f()).width, 0.19)
  log('Cold drop, custom focal point, undo, API, anchor, mirror and .ita round trip passed')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('focus-error').catch(() => {})
  throw e
} finally {
  await close()
}
