import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, ready, start, close, design, call, log, errors, urls, shot } = await launch()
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
  assert.equal(snippets.length, 3)
  await start()
  await ready()
  const before = await design()
  const tools = await page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name))
  const catalogue = JSON.parse(readFileSync('public/webmcp-tools.json', 'utf8'))
  assert.deepEqual(catalogue.tools.map((t) => t.name).sort(), tools.sort())
  await page.evaluate('(async()=>{' + snippets.join('\n') + '})()')
  await ready()
  const after = await design()
  assert.equal(after.layers.length, before.layers.length + 2)
  assert.deepEqual(
    after.layers.slice(-2).map((t) => [t.assetId, t.rotation, t.face]),
    [
      ['flower', -12, 'left'],
      ['flower', 12, 'right'],
    ],
  )
  assert.equal(after.paint.finish, 'satin')
  assert.equal(after.scene.scene, 'coast')
  await shot('docs')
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
    'All three WebMCP examples applied in order. Matched all',
    tools.length,
    'tool names and read packaged notices.',
  )
} finally {
  await close()
}
