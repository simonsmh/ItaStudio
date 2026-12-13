// Render the actual GLB and paint materials at twice the garage display size.
// Run npm run dev and then node tools/vehicle-thumbs.mjs <vehicle ID> ...
import { chromium } from 'playwright'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const url = process.env.URL || 'http://127.0.0.1:3000/'
const ids = process.argv.slice(2)
if (!ids.length) throw Error('Select at least one vehicle')
const dir = process.env.CAPTURES || 'public/vehicles/thumbs'
mkdirSync(dir, { recursive: true })
const cars = JSON.parse(readFileSync('src/data/cars.json', 'utf8'))
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  const page = await browser.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 500))
  })
  page.on('pageerror', (error) => console.error(error))
  await page.goto(new URL('tools/vehicle-thumbs.html', url).href)
  await page.waitForFunction(() => !!window.renderModel)
  for (const id of ids) {
    const car = cars.find((c) => c.id === id)
    if (!car) throw Error('Unknown vehicle ' + id)
    const images = await page.evaluate(
      ([c, inspect]) => window.renderModel(c, inspect),
      [car, !!process.env.CAPTURES],
    )
    for (const [view, data] of Object.entries(images)) {
      const img = sharp(Buffer.from(data, 'base64'))
      if (view === 'thumb')
        await img
          .resize(620, 350)
          .webp({ quality: 94 })
          .toFile(join(dir, id + '.webp'))
      else
        await img
          .flatten({ background: '#282939' })
          .png()
          .toFile(join(dir, id + '-' + view + '.png'))
    }
    console.log('Rendered', id)
  }
} finally {
  await browser.close()
}
