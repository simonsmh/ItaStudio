// Download the actual browser output for every Tesla model, then exercise
// compression with a deliberately incompressible underlay. No vehicle data
// or user artwork is required. Run with npm run test:browser -- atlases.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'fflate'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, start, ready, design, call, download, close, log, errors, urls } = await launch()
const catalogue = JSON.parse(readFileSync('public/webmcp-tools.json', 'utf8')).tools
const templates = catalogue.find((t) => t.name === 'itasha_export_tesla_wrap').inputSchema.properties
  .templateId.enum

async function checkTemplate(templateId, baseAssetId) {
  const label = baseAssetId ? 'Texture' : 'Lily-' + templateId
  let result
  const file = await download(async () => {
    result = await call('export_tesla_wrap', { templateId, name: label, format: 'png', baseAssetId })
  }, label + '.png')
  const png = readFileSync(file)
  assert.equal(result.downloadRequested, true)
  assert.equal(result.templateId, templateId)
  assert.equal(png.length, result.bytes)
  assert.ok(result.bytes <= 1_000_000)
  assert.match(result.filename, /^[a-zA-Z0-9 _-]{1,26}\.png$/)
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const mask = inflateSync(readFileSync('public/tesla/' + templateId + '.deflate'))
  assert.equal(info.width, 1024)
  assert.equal(info.height, templateId === 'cybertruck' ? 768 : 1024)
  assert.equal(mask.length, info.width * info.height)
  assert.equal(info.channels, 4)
  let total = 0,
    holes = 0,
    spare = 0
  for (let i = 0; i < mask.length; i++) {
    const alpha = data[4 * i + 3]
    if (mask[i]) {
      total++
      if (alpha !== 255) holes++
    } else if (alpha === 0) spare++
  }
  assert.equal(holes, 0, templateId + ' has transparent pixels on painted panels')
  assert.ok(spare > mask.length * 0.25, templateId + ' has lost the transparent background')
  log(templateId, result.mode, png.length, 'bytes', total, 'covered pixels')
  return result
}

try {
  await start()
  await ready()
  const before = await design()
  assert.equal(templates.length, 12)
  for (const id of templates) await checkTemplate(id)
  assert.deepEqual((await design()).layers, before.layers)
  // High-entropy RGB keeps the native PNG far above Tesla's byte limit.
  // Use the same deterministic pixels on every machine.
  const raw = Buffer.alloc(1024 * 1024 * 3)
  let seed = 0x4d333030
  for (let i = 0; i < raw.length; i++) {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    raw[i] = seed & 255
  }
  const noise = await sharp(raw, { raw: { width: 1024, height: 1024, channels: 3 } })
    .png()
    .toBuffer()
  assert.ok(noise.length > 3_000_000)
  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await page.getByRole('button', { name: '新建空白设计' }).click()
  const { assetId } = await call('import_asset', {
    name: 'Noise',
    base64: noise.toString('base64'),
    mimeType: 'image/png',
  })
  const workers = []
  page.on('worker', (w) => workers.push(new URL(w.url()).pathname))
  const compressed = await checkTemplate('model3', assetId)
  assert.match(compressed.mode, /量化/)
  log('Compression workers', workers)
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
  log('All Tesla masks, file metadata and high-entropy PNG export passed')
} finally {
  await close()
}
