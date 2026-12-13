// Exercise every published example. Unlike the gallery grid test this loads
// the real models, waits for the visible paint mask and reads actual pixels.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { launch } from './harness.mjs'
const { page, base, close, click, shot, log, urls, errors } = await launch({
  locale: 'zh-CN',
  screen: { width: 1380, height: 830 },
})
const flat = page.locator('.read-flat canvas[data-state=ready]')
const measure = () =>
  flat.evaluate((el) => {
    const sc = document.createElement('canvas')
    sc.width = el.width
    sc.height = el.height
    const ctx = sc.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(el, 0, 0)
    const data = ctx.getImageData(0, 0, sc.width, sc.height).data
    sc.width = sc.height = 1
    const old = window.lastProof
    window.lastProof = data
    let n = 0,
      opaque = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]) opaque++
      if (old && [0, 1, 2, 3].some((k) => Math.abs(data[i + k] - old[i + k]) > 4)) n++
    }
    return { n, opaque }
  })
try {
  let count = 0
  const ids = readdirSync('public/showcase')
    .filter((s) => s.endsWith('.webp'))
    .map((s) => s.slice(0, -5))
  for (const id of ids) {
    await page.goto(base + '#showcase=' + id)
    const work = page.locator('.shared-viewer[data-work="' + id + '"]')
    await work.locator('.read-canvas[data-state=ready]').waitFor()
    await page.mouse.move(1, 1)
    await shot('work-' + id)
    const tips = work.locator('[data-step]')
    const total = await tips.count()
    assert.ok(total >= 2)
    await click('平面')
    const changes = []
    for (let i = 0; i < total; i++) {
      await tips.nth(i).click()
      const initial = await measure()
      assert.ok(initial.opaque > 100, id + ' mask')
      await click('隐藏这一层')
      const hidden = await measure()
      assert.ok(hidden.n > 20, id + ' invisible tip ' + i)
      await click('恢复这一层')
      const restored = await measure()
      assert.equal(restored.n, hidden.n, id + ' tip ' + i)
      changes.push(hidden.n)
      count++
    }
    assert.equal(await page.locator('.render-canvas').count(), 0)
    assert.equal(
      await page.evaluate(
        async () =>
          ((await document.modelContext?.getTools()) || []).filter((t) => t.name.startsWith('itasha_'))
            .length,
      ),
      0,
    )
    log(id, changes)
  }
  log('Model previews and visible technique layers', ids.length, count)
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('works-failure').catch(() => {})
  throw e
} finally {
  await close()
}
