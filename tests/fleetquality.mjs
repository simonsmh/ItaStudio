import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, start, ready, call, design, click, shot, close, errors, log } = await launch({
  screen: { width: 1440, height: 900 },
})
const open = async () => {
  if (!(await page.locator('.fleet-browser').isVisible()))
    await page.locator('.scene-selectors button').first().click()
  await page.locator('.garage-card.chosen').waitFor()
}
const cards = page.locator('.garage-card')
const summary = page.locator('.fleet-sheet > summary')
const byGrade = page.getByLabel('按模型准备度筛选', { exact: true })
const search = page.getByPlaceholder('搜索品牌或车型')
const layout = async () => {
  for (const selector of [
    '.fleet-browser',
    '.fleet-list',
    '.garage-search.compact',
    '.fleet-tools',
    '.uv-filter',
    '.garage',
    '.fleet-info',
    '.fleet-report',
  ]) {
    const el = page.locator(selector)
    if (await el.isVisible()) {
      const measured = await el.evaluate((node) => ({
        width: node.clientWidth,
        content: node.scrollWidth,
        children: Array.from(node.children, (d) => [
          d.className,
          d.offsetLeft,
          d.clientWidth,
          d.scrollWidth,
        ]),
      }))
      if (measured.content > measured.width + 2) {
        log(selector, measured)
        await shot('overflow')
      }
      assert.ok(
        await el.evaluate((node) => node.scrollWidth <= node.clientWidth + 2),
        selector + ' overflow',
      )
    }
  }
}
try {
  await start()
  await ready()
  if ((await design()).carId !== 'model3') await call('set_vehicle', { id: 'model3' })
  await open()
  const { readiness } = await design()
  assert.equal(readiness.grade, 'S')
  assert.deepEqual(readiness.reference.deltaMm, [0, 27, -40, -10])
  const catalog = (await call('list_library', { kind: 'cars' })).cars
  assert.equal(await cards.count(), catalog.length)
  const top = (await call('list_library', { kind: 'cars', grade: 'S' })).cars
  assert.deepEqual(
    top.map((c) => c.id).sort(),
    catalog
      .filter((c) => c.grade === 'S')
      .map((c) => c.id)
      .sort(),
  )
  assert.ok(top.some((c) => c.id === 'model3'))
  await page.locator('.fleet-tile:has(.garage-card.chosen) .fleet-save').click()
  await byGrade.selectOption('S')
  assert.equal(await cards.count(), top.length)
  await layout()
  await shot('00-top-models')
  await click('收藏的车型')
  assert.equal(await cards.count(), 1)
  await summary.click()
  await page.locator('.fleet-report').waitFor()
  assert.match(await page.locator('.fleet-report table').innerText(), /4694/)
  assert.match(await page.locator('.fleet-report').innerText(), /CAD/)
  assert.equal(await page.locator('.fleet-coverage dd').count(), 6)
  assert.ok(await page.locator('.fleet-report a[href*="tesla.cn"]').isVisible())
  await layout()
  await shot('01-dimensions')
  await summary.click()
  assert.equal(await cards.count(), 1)
  await byGrade.selectOption('C')
  await click('清除筛选')
  assert.equal(await cards.count(), catalog.length)
  // Multiple trims now match SU7. Choose the original by its full model line.
  await search.fill('小米 SU7')
  const su7 = cards.filter({ has: page.locator('strong', { hasText: /^Xiaomi SU7$/i }) })
  await su7.click()
  await su7.and(page.locator('[aria-pressed="true"]')).waitFor()
  assert.equal((await design()).carId, 'su7')
  await search.fill('')
  await click('最近使用的车型')
  assert.equal(await cards.count(), 2)
  assert.equal(await cards.first().getAttribute('aria-pressed'), 'true')
  await cards.last().click()
  await page.locator('.garage-card.chosen[aria-label*="Model 3"]').waitFor()
  assert.equal((await design()).carId, 'model3')
  await ready()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  await open()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.fleet-expand').waitFor()
  assert.ok(await page.locator('.garage').evaluate((el) => el.getBoundingClientRect().height > 115))
  await layout()
  await shot('02-mobile')
  await click('更多车型筛选')
  await click('收藏的车型')
  await byGrade.selectOption('S')
  assert.equal(await cards.count(), 1)
  await layout()
  await shot('03-mobile-favorites')
  await summary.click()
  await page.locator('.fleet-report').waitFor()
  await layout()
  await shot('04-mobile-inspect')
  await summary.click()
  await page.locator('.fleet-save[aria-pressed=true]').click()
  assert.equal(await cards.count(), 0)
  await click('清除筛选')
  assert.equal(await cards.count(), catalog.length)
  assert.deepEqual(errors, [])
  log('Fleet readiness, reference dimensions, MCP filters, favorites and mobile layout verified')
} finally {
  await close()
}
