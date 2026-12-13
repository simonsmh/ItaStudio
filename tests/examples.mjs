import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { page, ready, start, close, design, call, log, errors, urls, shot, download } = await launch()
try {
  const blocks = readFileSync('WEBMCP.md', 'utf8')
    .split('`'.repeat(3))
    .filter((_, i) => i % 2)
  const snippets = blocks.filter((s) => /^js\s/.test(s)).map((s) => s.trim().replace(/^js\s+/, ''))
  const commands = blocks
    .filter((s) => /^json\s/.test(s))
    .flatMap((s) => JSON.parse(s.replace(/^json\s+/, '')))
  assert.deepEqual(
    commands.map((c) => c.action),
    ['start', 'set', 'set', 'park'],
  )
  assert.equal(snippets.length, 6)
  await start()
  await ready()
  const before = await design()
  const tools = await page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name))
  const catalogue = JSON.parse(readFileSync('public/webmcp-tools.json', 'utf8'))
  assert.deepEqual(catalogue.tools.map((t) => t.name).sort(), tools.sort())
  // Exercise real image decoding. A valid header alone does not guarantee
  // readable content or a visible thumbnail.
  const blank = await sharp({
    create: { width: 32, height: 64, channels: 4, background: '#00000000' },
  })
    .png()
    .toBuffer()
  for (const bytes of [blank, blank.subarray(0, 24), Buffer.from('<svg width="1" height="1"/>')]) {
    await call('import_asset', { base64: bytes.toString('base64'), mimeType: 'image/png' }, true)
  }
  for (const format of ['avif', 'jpeg']) {
    const bytes = await sharp({
      create: { width: 75, height: 138, channels: 4, background: '#cc8344cc' },
    })
      .toFormat(format)
      .toBuffer()
    const result = await call('import_asset', {
      base64: bytes.toString('base64'),
      mimeType: 'image/' + format,
    })
    assert.equal(result.layer, null)
    assert.partialDeepStrictEqual(result.asset, { name: '导入图片', width: 75, height: 138 })
    await call('history', { action: 'undo' })
  }
  assert.equal((await call('list_library', { kind: 'assets', assetType: 'custom' })).totalAssets, 0)
  assert.deepEqual((await design()).layers, before.layers)
  const original = await page.evaluate(
    '(async()=>{' + snippets.slice(0, 4).join('\n') + '\nreturn stamp.toDataURL("image/png")})()',
  )
  await ready()
  const after = await design()
  assert.equal(after.layers.length, before.layers.length + 3)
  assert.deepEqual(
    after.layers.slice(-3, -1).map((t) => [t.assetId, t.rotation, t.face]),
    [
      ['flower', -12, 'left'],
      ['flower', 12, 'right'],
    ],
  )
  assert.equal(after.paint.finish, 'satin')
  assert.equal(after.scene.scene, 'coast')
  const decal = after.layers.at(-1)
  assert.partialDeepStrictEqual(decal, { name: '车门菱形', face: 'left', x: 0.64, y: 0.43, width: 0.065 })
  assert.equal(after.selected, decal.id)
  await call('inspect_view')
  await shot('docs')
  await page.locator('.file-name').click()
  const saved = await download(() => page.getByRole('menuitem', { name: '下载工程' }).click(), 'import.ita')
  const exported = JSON.parse(readFileSync(saved, 'utf8'))
  const image = exported.uploads.find((asset) => asset.id === decal.assetId)
  assert.equal(image.image, original)
  for (const source of [image.image, image.thumb]) {
    const bytes = Buffer.from(source.split(',')[1], 'base64')
    const pixels = await sharp(bytes).ensureAlpha().raw().toBuffer()
    assert.equal(pixels[3], 0)
    assert.ok(pixels.some((value, i) => i % 4 === 3 && value === 255))
  }
  await call('history', { action: 'undo' })
  assert.equal((await call('list_library', { kind: 'assets', assetType: 'custom' })).totalAssets, 0)
  await page.locator('.topbar input[type=file]').setInputFiles(saved)
  await page.getByText('工程已打开', { exact: true }).waitFor()
  await call('inspect_view')
  assert.deepEqual((await design()).layers, after.layers)
  const report = await page.evaluate(
    '(async()=>{' + [snippets[0], ...snippets.slice(4)].join('\n') + '\nreturn report})()',
  )
  const inspected = await design()
  assert.deepEqual(inspected.wheels, { style: 'mesh', color: '#d8a343', finish: 'polished' })
  assert.deepEqual(inspected.rendering, { quality: 'ultra', clarity: true, road: 'adaptive' })
  assert.partialDeepStrictEqual(report, {
    filename: 'Lily-Model3.png',
    templateId: 'model3',
    format: 'check',
    downloadRequested: false,
  })
  assert.ok(report.bytes > 0 && report.bytes <= 1_000_000)
  assert.equal(report.width, report.height)
  assert.ok(report.width >= 512 && report.width <= 1024)
  assert.deepEqual(inspected.layers, after.layers)
  await call('set_rendering', before.rendering)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).wheels, after.wheels)
  for (const command of commands) {
    await call('drive', command)
    if (command.action !== 'park')
      await page.locator('.road-mode[data-status="ready"]').waitFor({ timeout: 140000 })
  }
  await ready()
  assert.equal((await design()).scene.scene, 'neon')
  assert.deepEqual((await design()).drive, { active: false })
  await call('history', { action: 'undo' })
  await call('inspect_view')
  assert.deepEqual((await design()).scene, after.scene)
  const credits = await page.evaluate(async () => {
    const outputs = []
    for (const url of ['./credits.md', './third-party-notices.txt', './webmcp-tools.json']) {
      const r = await fetch(url)
      outputs.push([r.status, (await r.text()).length])
    }
    return outputs
  })
  assert.ok(credits.every(([s, n]) => s === 200 && n > 5000))
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
  log(
    'All six WebMCP examples, original PNG, thumbnail alpha and import round trip passed. Matched all',
    tools.length,
    'tool names and read packaged notices.',
  )
} finally {
  await close()
}
