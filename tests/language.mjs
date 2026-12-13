import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { page, base, start, ready, call, design, shot, log, errors, urls, close } = await launch({
  locale: 'en-US',
  engine: 'cpu',
  screen: { width: 1456, height: 886 },
})
const key = 'itastudio:language:v1'
const preference = () => page.evaluate((key) => localStorage.getItem(key), key)
const expect = async (lang, button) => {
  await page
    .locator('html[lang="' + lang + '"] .language-select > button[aria-label="' + button + '"]')
    .waitFor()
  assert.equal((await design()).language, lang)
  log(lang, 'document and WebMCP')
}
const choose = async (locale) => {
  await page.locator('.language-select > button').click()
  await page.locator('[data-locale="' + locale + '"]').click()
  await page.locator('.language-menu').waitFor({ state: 'detached' })
}
const select = (lang) =>
  page.evaluate((lang) => {
    Object.defineProperty(navigator, 'languages', { configurable: true, value: [lang] })
    window.dispatchEvent(new Event('languagechange'))
  }, lang)
try {
  await start()
  await ready()
  await expect('en', 'Language')
  assert.equal(await preference(), null)
  const list = (query) => call('list_library', { kind: 'assets', assetType: 'hero', limit: 6, query })
  const starters = (await list()).assets
  assert.deepEqual(
    starters.map((a) => a.localizedName),
    ['Lily', 'Yae Miko', 'Acheron', 'Ellen', 'Firefly', 'Si'],
  )
  assert.deepEqual(
    starters.map((a) => a.name),
    ['莉莉', '八重神子', '黄泉', '艾莲', '流萤', '祀'],
  )
  await shot('home')
  const caption = '最新设计「原神」'
  await call('add_text', { text: caption, face: 'left', width: 0.16, x: 0.5, y: 0.4 })
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'blue'
    ctx.fillRect(12, 12, 72, 72)
    return canvas.toDataURL()
  })
  const upload = await call('import_asset', { name: '右侧', dataUrl })
  const before = await design()
  assert.ok(before.layers.some((l) => l.text === caption))
  const canvas = await page.locator('.render-canvas').elementHandle()
  await choose('ja')
  await expect('ja', '言語')
  await select('zh-CN')
  await expect('ja', '言語')
  assert.equal(await preference(), 'ja')
  assert.equal((await list('ホタル')).assets[0].id, 'firefly')
  const uploaded = (await call('list_library', { kind: 'assets', assetType: 'custom' })).assets[0]
  assert.equal(uploaded.name, '右侧')
  assert.equal(uploaded.localizedName, '右侧')
  assert.equal(uploaded.id, upload.asset.id)
  await choose('ko')
  await expect('ko', '언어')
  await shot('korean')
  assert.equal((await list('아케론')).assets[0].id, 'acheron')
  assert.ok(await canvas.evaluate((n) => n === document.querySelector('.render-canvas')))
  const after = await design()
  for (const k of ['camera', 'layers', 'name', 'layout', 'paint', 'wheels', 'canUndo'])
    assert.deepEqual(after[k], before[k])
  await page.locator('.saved:not(.saving):not(.unsaved)').waitFor()
  await page.goto(base + '?renderer=cpu&lang=zh-TW', { waitUntil: 'domcontentloaded' })
  await ready()
  await expect('zh-Hant', '介面語言')
  assert.equal(await preference(), 'ko')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('traditional')
  await choose('auto')
  assert.equal(new URL(page.url()).searchParams.get('lang'), null)
  assert.equal(await preference(), null)
  await expect('en', 'Language')
  // Every view remains reachable on a phone, including the transparent source.
  const screen = page.locator('.look-angles')
  await page.locator('.file-name').click()
  await page.getByRole('menuitem').nth(2).click()
  await screen.waitFor()
  await screen.getByRole('button', { name: 'Art', exact: true }).click()
  const picture = page.locator('.look-art img')
  await picture.evaluate((e) => e.decode())
  assert.equal(await screen.locator('button').count(), 10)
  for (const language of ['en', 'ko', 'ja', 'zh-CN', 'zh-Hant']) {
    await select(language)
    await page.locator('html[lang="' + language + '"] .look-art img').waitFor()
    const fits = await screen.evaluate(
      (n) =>
        n.scrollWidth <= n.clientWidth + 1 &&
        [...n.children].every((b) => b.scrollWidth <= b.clientWidth + 1),
    )
    assert.ok(fits, language + ' gallery controls overflow')
    assert.ok((await picture.getAttribute('src')).endsWith('/art/portraits/lily.webp'))
    await shot('gallery-' + language)
  }
  await page.keyboard.press('Escape')
  await screen.waitFor({ state: 'detached' })
  await select('zh-HK')
  await expect('zh-Hant', '介面語言')
  await select('zh-CN')
  await expect('zh-CN', '界面语言')
  await select('fr-FR')
  await expect('en', 'Language')
  await choose('ja')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  await expect('ja', '言語')
  await shot('japanese')
  assert.deepEqual((await design()).layers, before.layers)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('error').catch(() => {})
  throw e
} finally {
  await close()
}
