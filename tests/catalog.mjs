import { launch } from './harness.mjs'
import assert from 'node:assert/strict'

const { page, ready, call, click, tab, design, shot, start, close, errors, urls, log } = await launch({
  screen: { width: 1440, height: 900 },
})
const tiles = page.locator('.asset-grid .asset-tile')
const navigation = page.getByRole('navigation')
const view = () => call('inspect_view')
try {
  await start()
  await ready()
  const collection = await call('list_library', { kind: 'assets', assetType: 'hero', limit: 30 })
  assert.ok(collection.totalAssets >= 1000)
  assert.equal(collection.assets.length, 30)
  assert.equal(collection.nextOffset, 30)
  const games = ['原神', '绝区零', '明日方舟', '明日方舟：终末地', '鸣潮', '崩坏3', '崩坏：星穹铁道']
  const groups = await Promise.all(
    games.map(
      async (group) =>
        (await call('list_library', { kind: 'assets', assetType: 'hero', group, limit: 1 })).totalAssets,
    ),
  )
  assert.equal(
    groups.reduce((total, n) => total + n, 0),
    collection.totalAssets,
  )
  assert.ok(groups.every((n) => n > 15))
  assert.ok((await tiles.count()) <= 72)
  await click('筛选素材')
  await page
    .locator('.filter-menu button')
    .filter({ hasText: /^明日方舟\d/ })
    .first()
    .click()
  await tiles.first().waitFor()
  const initial = await tiles.count()
  const amount = await page.locator('.active-filter small').textContent()
  assert.equal(parseInt(amount, 10), groups[2])
  await tiles.last().scrollIntoViewIfNeeded()
  await tiles.nth(initial).waitFor()
  await shot('01-pagination')
  await click('重置筛选')
  const ids = ['ak-245', 'hsr-the-herta']
  for (const [i, id] of ids.entries()) {
    const asset = (
      await call('list_library', { kind: 'assets', query: id, assetType: 'hero' })
    ).assets.find((a) => a.id === id)
    assert.ok(asset?.motif)
    await page.getByPlaceholder('搜索角色或作品').fill(id)
    const card = page.getByRole('button', { name: asset.name + ' · ' + asset.game, exact: true })
    await card.click()
    await view()
    assert.equal((await design()).mainAsset, asset.id)
    const matching = await call('list_library', { kind: 'kits' })
    assert.ok(matching.kits.length >= 32)
    assert.ok(matching.recommended.stickers.includes(asset.motif))
    if (i > 0) {
      const current = await design()
      assert.deepEqual(
        [current.paint.primary, current.paint.accent, current.paint.line],
        matching.recommended.palette,
      )
    }
    await tab('装饰贴纸')
    await click('主图搭配')
    assert.equal(await tiles.count(), matching.recommended.stickers.length + 1)
    await shot('02-matched-' + id)
    await click('重置筛选')
    await click(i === 0 ? '阵营徽记' : 'Q 版表情')
    assert.ok(parseInt(await page.locator('.active-filter small').textContent(), 10) > 90)
    await click('重置筛选')
    await click('智能布局设置')
    const kit = page.getByLabel('选择装饰套装', { exact: true })
    await kit.scrollIntoViewIfNeeded()
    assert.ok((await kit.locator('option').count()) >= 34)
    await kit.selectOption('auto')
    const palette = page.getByRole('switch', { name: '使用套装配色' })
    if ((await palette.getAttribute('aria-checked')) !== 'true') await palette.click()
    await shot('03-kit-' + id)
    await click('应用布局')
    await page.locator('.panel-library').waitFor()
    await view()
    const next = await design()
    assert.equal(next.layers.filter((l) => l.slot === 'main' && l.assetId === id).length, 2)
    assert.ok(next.layers.some((l) => l.assetId === asset.motif))
    assert.deepEqual([next.paint.primary, next.paint.accent, next.paint.line], matching.recommended.palette)
    const proof = await call('check_layout', { face: 'left' })
    assert.equal(proof.needReview, 0)
    await shot('04-layout-' + id)
    await tab('角色立绘')
  }
  await page.locator('.scene-selectors button').first().click()
  const select = page.getByLabel('按品牌筛选', { exact: true })
  assert.ok((await select.locator('option').count()) > 20)
  await select.selectOption('Tesla')
  assert.ok((await page.locator('.garage-card').count()) >= 3)
  assert.ok(
    (await page.locator('.garage-card strong').allTextContents()).every((name) => name.includes('Tesla')),
  )
  await shot('05-tesla')
  await page.getByPlaceholder('搜索品牌或车型').fill('小米 SU7')
  assert.ok((await page.locator('.garage-card').count()) >= 2)
  await page
    .locator('.garage-card')
    .filter({ has: page.getByText('Xiaomi SU7', { exact: true }) })
    .click()
  await page.locator('.garage-card.chosen').waitFor()
  await ready()
  await view()
  assert.equal((await design()).carId, 'su7')
  await shot('06-su7')
  await page.getByPlaceholder('搜索品牌或车型').fill('小鹏')
  await click('原车 UV')
  assert.ok((await page.locator('.garage-card').count()) >= 1)
  await page.locator('.garage-card').first().click()
  await page.locator('.garage-card.chosen').waitFor()
  await view()
  assert.equal((await design()).carId, 'xpeng-p7')
  await shot('07-xpeng')
  await click('素材', navigation)
  await tab('装饰贴纸')
  await click('可调色图案')
  const patterns = await call('list_library', { kind: 'assets', assetType: 'pattern', limit: 100 })
  const tail = await call('list_library', { kind: 'assets', assetType: 'pattern', offset: 100, limit: 100 })
  assert.equal(patterns.totalAssets, 142)
  const illustrations = [...patterns.assets, ...tail.assets]
  assert.equal(new Set(illustrations.map((a) => a.id)).size, patterns.totalAssets)
  assert.equal(illustrations.filter((a) => a.id.startsWith('ed-')).length, 66)
  assert.equal(parseInt(await page.locator('.active-filter small').textContent(), 10), patterns.totalAssets)
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('08-mobile')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log(
    'Large library paging, games',
    groups,
    'brand search, UV filter, suggested decals, palettes and paint passed',
  )
} catch (e) {
  await shot('error').catch(() => {})
  throw e
} finally {
  await close()
}
