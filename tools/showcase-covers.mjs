// Generate WebP covers into scratch by default. Use --write to install the
// reviewed covers. Launches an isolated local server and browser context.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import sharp from 'sharp'

const args = process.argv.slice(2)
const target = args.includes('--write') ? 'public/showcase' : 'scratch/showcase-covers'
const ids = args.filter((s) => s !== '--write')
await mkdir(target, { recursive: true })
const host = await createServer({
  server: { host: '127.0.0.1', port: 3481, strictPort: false, hmr: false, open: false },
  logLevel: 'error',
})
let browser
try {
  await host.listen()
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--disable-gpu', '--disable-webgl', '--disable-dev-shm-usage'],
  })
  const page = await browser.newPage({ locale: 'zh-CN' })
  page.on('pageerror', (err) => console.error(err.message))
  await page.goto(host.resolvedUrls.local[0] + '#gallery')
  await page.locator('.gallery-photo img').first().waitFor()
  const catalog = await page.evaluate(async () =>
    (await import('/src/studio/showcase.ts')).showcases.map((c) => c.id),
  )
  for (const id of ids) if (!catalog.includes(id)) throw Error('Unknown exhibit ' + id)
  for (const id of ids.length ? new Set(ids) : catalog) {
    const png = await page.evaluate(async (id) => (await import('/tools/showcase-shot.ts')).shoot(id), id)
    const bytes = await sharp(Buffer.from(png, 'base64'))
      .resize({ width: 1280, height: 720, kernel: sharp.kernel.lanczos3 })
      .webp({ quality: 92, effort: 5, smartSubsample: true })
      .toBuffer()
    const ref = await readFile('public/showcase/' + id + '.webp').catch(() => undefined)
    const file = join(target, id + '.webp')
    await writeFile(file, bytes)
    console.log(file, bytes.length, ref ? (ref.equals(bytes) ? 'unchanged' : 'changed') : 'new')
  }
} finally {
  await browser?.close()
  await host.close()
}
