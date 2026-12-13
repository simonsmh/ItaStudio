// Capture each editable preset with the actual studio camera and live artwork.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.env.OUTPUT || 'public/presets'
mkdirSync(out, { recursive: true })
const server = await createServer({
  server: { hmr: false, host: '127.0.0.1', port: Number(process.env.PORT) || 3132, strictPort: true },
  logLevel: 'error',
})
await server.listen()
let browser
try {
  const executablePath =
    process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({
    executablePath,
    args: ['--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    viewport: { width: 848, height: 496 },
  })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 800))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route(/\/_preview$/, (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><base href="/"><link rel="icon" href="data:,"><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas></canvas></body></html>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + '_preview')
  for (const font of ['barlow-condensed/latin-800-italic', 'playfair-display/latin-900-italic'])
    await page.addStyleTag({
      url: server.resolvedUrls.local[0] + 'node_modules/@fontsource/' + font + '.css?direct',
    })
  const presets = await page.evaluate(async (engine) => {
    const { Stage } = await import('/src/engine/stage.ts')
    const { presets, preparePreset } = await import('/src/studio/presets.ts')
    const { projectTemplate } = await import('/src/studio/layout.ts')
    const { inspectArtwork } = await import('/src/studio/inspection.ts')
    const canvas = document.querySelector('canvas')
    const stage = new Stage(
      canvas,
      {
        camera() {},
        status(value, message) {
          if (value === 'failed') throw Error(message)
        },
      },
      engine,
    )
    stage.resize(640, 360, 0, 0)
    window.render = async (id) => {
      const design = await preparePreset(projectTemplate(true), id, 'design')
      stage.update(design)
      await stage.settled(design)
      const check = inspectArtwork(design)
      const thumbnail = document.createElement('canvas')
      thumbnail.width = 800
      thumbnail.height = 450
      const ctx = thumbnail.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(canvas, 0, 0, 800, 450)
      return {
        output: thumbnail.toDataURL('image/webp', 0.91),
        check: check.needReview,
        layers: design.layers.length,
        gl: stage.renderer?.getContext().getError(),
      }
    }
    window.closeStage = () => stage.dispose()
    // Featured designs use a dedicated four-angle shoot in edition-previews.mjs.
    return presets.map((item) => item.id).filter((id) => !id.startsWith('ed-'))
  }, process.env.ENGINE || 'webgl')
  const ids = process.argv.length > 2 ? process.argv.slice(2) : presets
  for (const id of ids) {
    if (!presets.includes(id)) throw Error('Unknown preset ' + id)
    const { output, ...result } = await page.evaluate((id) => window.render(id), id)
    const data = Buffer.from(output.split(',')[1], 'base64')
    if (data.length < 6500 || result.gl || errors.length)
      throw Error('Invalid render ' + id + ' ' + errors.join(' '))
    writeFileSync(join(out, id + '.webp'), data)
    console.log(id, data.length, result)
  }
  await page.evaluate(() => window.closeStage())
} finally {
  await browser?.close()
  await server.close()
}
