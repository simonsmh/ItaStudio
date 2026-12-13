// Render the route picker from the same 3D models, wrap projection and lighting
// used at runtime. No external screenshots or panorama backgrounds are involved.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const arrangements = {
  neon: ['quarter', 10],
  city: ['side', 32],
  towers: ['chase', 95],
  coast: ['quarter', 48],
  pass: ['chase', 144],
  garage: ['quarter', 12],
  showroom: ['quarter', 8],
  pits: ['quarter', 24],
  hills: ['chase', 110],
  beach: ['quarter', 42],
  square: ['quarter', 5],
  bund: ['quarter', 28],
  studio: ['quarter', 0],
  alley: ['chase', 37],
  shop: ['quarter', 13],
  alps: ['chase', 44],
}
const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(arrangements)
const out = process.env.OUTPUT || 'public/roads/previews'
mkdirSync(out, { recursive: true })
const server = await createServer({
  server: { hmr: false, host: '127.0.0.1', port: Number(process.env.PORT) || 3122, strictPort: true },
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
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 848, height: 496 } })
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
  await page.evaluate(async (full) => {
    const { projectTemplate } = await import('/src/studio/layout.ts')
    const { drive } = await import('/src/studio/drive.ts')
    const { TestDrive } = await import('/src/engine/roads/testDrive.ts')
    const project = projectTemplate()
    project.scene.roadPosition = 0
    const canvas = document.querySelector('canvas')
    const trial = new TestDrive(canvas, full)
    window.make = async (route, [camera, dist]) => {
      const options = { route, camera, paused: true, quality: 'high', traffic: false }
      if (drive.state.active) drive.change(options)
      else drive.start(project, options)
      const d = trial.dynamics
      d.s = d.roll = Number(dist)
      d.time = dist / 14
      trial.lens.reset()
      const n = drive.telemetry.frames
      await trial.update(project, drive.state)
      const now = Date.now()
      while (n === drive.telemetry.frames && drive.state.status !== 'failed' && Date.now() - now < 120000)
        await new Promise(requestAnimationFrame)
      if (n === drive.telemetry.frames || drive.state.status !== 'ready')
        throw Error(drive.state.error || 'Stalled render')
      const output = canvas.toDataURL('image/webp', 0.93)
      return {
        output,
        info: trial.renderer.info.memory,
        msaa: trial.lighting.film.target.samples,
        hdr: !!trial.lighting.lightMap,
        gl: trial.renderer.getContext().getError(),
      }
    }
    window.cleanup = () => trial.dispose()
  }, process.env.REDUCED !== '1')
  for (const id of ids) {
    if (!Object.hasOwn(arrangements, id)) throw Error('Unknown scene ' + id)
    const start = Date.now()
    const { output, ...result } = await page.evaluate(
      ([id, pose]) => window.make(id, pose),
      [id, arrangements[id]],
    )
    if (!output.startsWith('data:image/webp;') || result.gl || errors.length)
      throw Error('Invalid capture: ' + [result.gl, ...errors].join(' '))
    const bytes = Buffer.from(output.split(',')[1], 'base64')
    if (bytes.length < 6000) throw Error('Incomplete frame')
    writeFileSync(join(out, id + '.webp'), bytes)
    console.log(id, bytes.length, 'bytes', result, (Date.now() - start) / 1000, 's')
  }
  await page.evaluate(() => window.cleanup())
} finally {
  await browser?.close()
  await server.close()
}
