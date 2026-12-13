// Export the six featured designs for the original Model 3 via the registered
// browser tools. Check the download bytes and package through the normal UI.
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync, zipSync } from 'fflate'
import sharp from 'sharp'
import { launch } from '../tests/harness.mjs'
const { page, start, ready, design, call, click, shot, download, errors, urls, close, log, tmp } =
  await launch({ screen: { width: 1400, height: 860 } })
const projects = {}
const files = []
const manifest = []
const templateId = 'model3'
try {
  await start()
  await ready()
  const classic = process.argv.includes('--classic')
  const examples = classic
    ? [
        ['lily', 'Lily', 'split', '#d3c8df', 'satin'],
        ['perlica', 'Perlica', 'mesh', '#d8a343', 'polished'],
        ['wu-qianxiao', 'Chisa', 'five', '#a43541', 'satin'],
      ]
    : [
        ['lily', 'Lily'],
        ['yae', 'Yae'],
        ['acheron', 'Acheron'],
        ['ellen', 'Ellen'],
        ['firefly', 'Firefly'],
        ['si', 'Si'],
      ]
  for (const [id, name, ...custom] of examples) {
    if (classic) {
      await call('apply_preset', { id, target: 'design', colorway: 'theme' })
      const [style, color, finish] = custom
      await call('set_wheels', { style, color, finish })
    } else {
      await call('apply_preset', { id: 'ed-' + name.toLowerCase(), target: 'design' })
    }
    await call('inspect_view')
    const p = await design()
    const { style, color, finish } = p.wheels
    assert.equal(p.carId, templateId)
    assert.equal(p.mainAsset, id)
    const character = {
      Lily: '莉莉',
      Perlica: '佩丽卡',
      Chisa: '千咲',
      Yae: '八重神子',
      Acheron: '黄泉',
      Ellen: '艾莲',
      Firefly: '流萤',
      Si: '祀',
    }[name]
    assert.ok(p.name.includes(character), p.name)
    log('Export', p.name)
    const label = name + '-Model3'
    const projectPath = await download(async () => {
      await page.locator('.file-name').click()
      await page.getByRole('menuitem', { name: '下载工程' }).click()
    }, label + '.ita')
    const project = readFileSync(projectPath)
    assert.equal(JSON.parse(project).wheels.style, style)
    assert.equal(JSON.parse(project).name, p.name)
    projects[label + '.ita'] = project
    let result
    const wrap = await download(async () => {
      result = await call('export_tesla_wrap', { templateId, format: 'png', name: label })
    }, label + '.png')
    assert.ok(result.downloadRequested)
    const expected = readFileSync(wrap)
    assert.equal(result.bytes, expected.length)
    assert.ok(expected.length <= 1_000_000)
    const image = await sharp(expected).metadata()
    assert.ok(image.format === 'png' && image.hasAlpha && image.width === 1024 && image.height === 1024)
    files.push(wrap)
    manifest.push({
      id,
      title: p.name,
      presetId: p.presetId,
      style,
      color,
      finish,
      layers: p.layers.filter((l) => l.visible).length,
      ...result,
    })
    await click('导出')
    await click('Tesla 车衣')
    await page.locator('.tw-picture').waitFor()
    await click('左右侧')
    const proof = page.getByAltText('左右门板', { exact: true })
    await proof.waitFor()
    const bytes = await proof.evaluate(async (img) => {
      await img.decode()
      const data = await (await fetch(img.src)).arrayBuffer()
      return [...new Uint8Array(data)]
    })
    writeFileSync(join(tmp, label + '-sides.png'), Buffer.from(bytes))
    await shot(label + '-export')
    if (files.length === examples.length) {
      await page.getByLabel('车衣文件名').fill(label)
      await page.locator('.tw-help summary').click()
      await page.getByLabel('追加车衣到 USB 包').setInputFiles(files.slice(0, -1))
      const archive = await download(() => click('USB 包 · ' + examples.length), 'Model3-Wraps.zip')
      const entries = unzipSync(readFileSync(archive))
      assert.equal(Object.keys(entries).length, examples.length)
      for (const item of manifest)
        assert.deepEqual(
          Buffer.from(entries['Wraps/' + item.filename]),
          readFileSync(join(tmp, item.filename)),
        )
    }
    await page.keyboard.press('Escape')
  }
  writeFileSync(join(tmp, 'Model3-Projects.zip'), zipSync(projects))
  writeFileSync(join(tmp, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log(
    'Verified ' + examples.length + ' example wraps',
    manifest.map((m) => [m.filename, m.bytes, m.mode]),
  )
} catch (e) {
  await shot('samples-error').catch(() => {})
  throw e
} finally {
  await close()
}
