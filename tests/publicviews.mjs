// Layout checks use public links only. No editor or storage initialization is needed.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { page, base, close, shot, log, urls, errors } = await launch({ locale: 'en-US', touch: true })
const model = page.locator('.read-canvas[data-state=ready]')
const failed = []
const check = async (locale, w, h, tag) => {
  await page.setViewportSize({ width: w, height: h })
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  const issues = await page.evaluate(() => {
    const issues = []
    for (const el of document.querySelectorAll(
      '.read-header,.read-header button,.read-toptools,.read-info,.read-body,.read-confirm,.read-confirm button,.read-confirm input,.read-lesson,.read-structure-title,.read-faces button',
    )) {
      if (!el.getClientRects().length) continue
      const b = el.getBoundingClientRect()
      if (b.x < -0.5 || b.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
        issues.push([
          el.className || el.tagName,
          Math.round(b.x),
          Math.round(b.width),
          el.scrollWidth - el.clientWidth,
        ])
    }
    const c = document
      .querySelector('.read-lesson[data-current=true] .read-isolate')
      ?.getBoundingClientRect()
    if (c && c.bottom > innerHeight + 1) issues.push(['hidden action', Math.round(c.bottom - innerHeight)])
    return issues
  })
  if (issues.length) failed.push([locale, w, h, tag, issues])
  if ((w === 320 && locale === 'en') || w === 768 || issues.length)
    await shot([locale, w, h, tag].join('-'))
}
try {
  for (const locale of ['en', 'ja', 'ko', 'zh-Hant', 'zh-CN']) {
    await page.goto(base + '?lang=' + locale + '#showcase=apex72&tip=3')
    await model.waitFor()
    assert.equal(await page.getAttribute('html', 'lang'), locale)
    assert.equal(
      await page.locator('.read-lesson[data-current=true] button[data-step]').getAttribute('data-step'),
      '2',
    )
    assert.equal(await page.locator('.render-canvas').count(), 0)
    if (locale === 'en') {
      assert.doesNotMatch(await page.locator('.shared-viewer').innerText(), /[一-鿿]/)
      await page.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text) => {
              window.link = text
            },
          },
        }),
      )
      await page.locator('.read-link').click()
      assert.equal(await page.evaluate(() => window.link), base + '#showcase=apex72&tip=3')
    }
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [568, 320],
      [740, 392],
      [768, 1024],
      [1024, 768],
      [1320, 850],
    ])
      await check(locale, w, h, 'view')
    await page.locator('[data-action=remix]').click()
    await page.locator('.read-confirm[open]').waitFor()
    for (const [w, h] of [
      [320, 568],
      [568, 320],
      [390, 844],
    ])
      await check(locale, w, h, 'copy')
    await page.keyboard.press('Escape')
    await page.locator('.read-confirm').waitFor({ state: 'hidden' })
    await page.setViewportSize({ width: 1280, height: 845 })
    log('read-only view and copy dialog', locale, failed.length)
  }
  assert.deepEqual(failed, [])
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} catch (e) {
  await shot('publicviews-failure').catch(() => {})
  throw e
} finally {
  await close()
}
