import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launch } from './harness.mjs'

const sizes = [
  [1585, 992],
  [1366, 768],
  [1280, 720],
  [1152, 844],
  [1024, 768],
  [948, 680],
  [900, 570],
  [880, 664],
  [800, 600],
  [741, 640],
  [560, 360],
  [700, 424],
  [800, 420],
  [390, 844],
  [360, 640],
  [320, 640],
  [450, 900],
  [760, 1024],
  [1920, 1080],
  [2240, 980],
]
const copy = [
  'ItaStudio',
  '莉莉 · 蝶影鎏金',
  '画质',
  '预览',
  '导出',
  'Tesla Model 3',
  '摄影棚',
  '路试',
  '素材',
  '图层',
  '文字',
  '车漆',
  '场景',
  '画板',
  '自由视角',
  '100%',
  '素材库',
  '导入',
  '角色立绘',
  '装饰贴纸',
  '我的素材',
  '搜索角色或作品',
  '莉莉',
  '鸣潮',
  '八重神子',
  '原神',
  '黄泉',
  '崩坏：星穹铁道',
  '艾莲',
  '绝区零',
  '流萤',
  '崩坏：星穹铁道',
  '祀',
  '明日方舟：终末地',
  '智能布局',
  '三套提案',
]
const { page, shot, design, start, close, ready, urls, errors, log, tmp, download } = await launch({
  screen: { width: 1585, height: 992 },
})
try {
  await start()
  await ready()
  await page.evaluate(() => document.fonts.ready)
  const result = []
  for (const [width, height] of sizes) {
    if (width !== 1585) await page.setViewportSize({ width, height })
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        ),
    )
    await ready()
    const measurement = await page.evaluate(() => {
      const rect = (el) => el.getBoundingClientRect()
      const includes = (r, x, y) => x >= r.left && y >= r.top && x < r.right && y < r.bottom
      const visibleText = []
      const parents = new Set()
      const visible = (el, r) => {
        if (!r.width || !r.height) return false
        const x = r.x + r.width / 2,
          y = r.y + r.height / 2
        if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) return false
        for (let a = el; a; a = a.parentElement) {
          const css = getComputedStyle(a)
          if (css.visibility === 'hidden' || css.display === 'none' || Number(css.opacity) === 0)
            return false
          if (css.overflow !== 'visible' && !includes(rect(a), x, y)) return false
        }
        return true
      }
      const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      let leaf
      while ((leaf = it.nextNode())) {
        if (!leaf.textContent.trim() || leaf.parentElement.closest('script,style')) continue
        range.selectNode(leaf)
        const el = leaf.parentElement
        if (!parents.has(el) && visible(el, range.getBoundingClientRect())) {
          const own = Array.from(el.childNodes)
            .filter((n) => n.nodeType === Node.TEXT_NODE)
            .map((n) => n.textContent)
            .join('')
            .trim()
          visibleText.push(own)
          parents.add(el)
        }
      }
      for (const e of document.querySelectorAll('img[alt],input[placeholder]')) {
        const s = e.alt || e.placeholder
        if (s && visible(e, rect(e))) visibleText.push(s)
      }
      const bounds = {}
      for (const q of [
        '.topbar',
        '.gfx-trigger',
        '.topbar .export-button',
        '.rail',
        '.scene-selectors',
        '.view-tools',
        '.float-panel',
        '.asset-grid',
        '.split.primary',
      ]) {
        const e = document.querySelector(q)
        const { x, y, width: w, height: h } = rect(e)
        bounds[q] = [x, y, w, h].map(Math.round)
      }
      const title = document.createRange()
      title.selectNodeContents(document.querySelector('.panel-head h2'))
      const panel = rect(document.querySelector('.float-panel'))
      const controls = Array.from(document.querySelectorAll('.panel-head button'), rect)
      return {
        titleLines: title.getClientRects().length,
        controlsFit: controls.every((b) => b.width > 0 && b.left >= panel.left && b.right <= panel.right),
        width: innerWidth,
        height: innerHeight,
        scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
        bounds,
        visibleText,
      }
    })
    result.push(measurement)
    log('layout', width, height, JSON.stringify(measurement.bounds))
    await shot('size-' + width + 'x' + height)
    if (width === 1585) {
      log('visible text', measurement.visibleText.join(' | '))
      assert.deepEqual(measurement.visibleText.slice().sort(), copy.slice().sort())
      assert.ok(
        (await design()).layers.some((l) => l.text === 'LILY' && l.slot === 'title' && l.font === 'serif'),
      )
      await page.locator('.file-name').click()
      await download(() => page.getByRole('menuitem', { name: '下载工程' }).click(), 'lily.ita')
    }
    assert.equal(measurement.titleLines, 1, 'Library heading wrapped at ' + width)
    assert.ok(measurement.controlsFit, 'Library controls outside panel at ' + width)
    assert.deepEqual(measurement.scroll, [width, height])
    for (const [q, [x, y, w, h]] of Object.entries(measurement.bounds)) {
      assert.ok(
        w > 0 && h > 0 && x >= -1 && y >= -1 && x + w <= width + 1 && y + h <= height + 1,
        q + ' outside ' + width + 'x' + height,
      )
    }
  }
  writeFileSync(join(tmp, 'sizes.json'), JSON.stringify(result, null, 2))
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
} finally {
  await close()
}
