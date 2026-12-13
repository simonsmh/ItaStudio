// Capture the actual viewport (without UI) for a single-frame cold-load preview.
// The next frames come from Stage, including on mobile and browsers without WebGL.
import { launch } from '../tests/harness.mjs'
import { writeFileSync } from 'node:fs'
const { page, start, ready, log, close, call } = await launch({
  engine: process.env.ENGINE || 'webgl',
  screen: { width: 1585, height: 992 },
})
try {
  await start()
  await ready()
  for (const [name, width, height, max] of [
    ['', 1585, 992, 1840],
    ['-wide', 2210, 940, 2050],
    ['-compact', 1050, 828, 1330],
    ['-tablet', 768, 1024, 1152],
    ['-phone', 390, 844, 768],
    ['-short', 360, 640, 680],
    ['-landscape', 700, 424, 1050],
  ]) {
    if (name) {
      const prev = await page.locator('.render-canvas').evaluate((c) => c.width + 'x' + c.height)
      await page.setViewportSize({ width, height })
      await page.waitForFunction((prev) => {
        const c = document.querySelector('.render-canvas')
        return c.width + 'x' + c.height !== prev
      }, prev)
      await page.waitForTimeout(300)
    }
    await call('inspect_view')
    const src = await page.locator('.render-canvas').evaluate((c, max) => {
      const p = document.createElement('canvas')
      p.width = Math.min(c.width, max)
      p.height = Math.round((p.width * c.height) / c.width)
      const ctx = p.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(c, 0, 0, p.width, p.height)
      return p.toDataURL('image/webp', 0.88)
    }, max)
    const bytes = Buffer.from(src.split(',')[1], 'base64')
    log('opening' + name, bytes.length)
    writeFileSync('public/ui/opening' + name + '.webp', bytes)
  }
} finally {
  await close()
}
