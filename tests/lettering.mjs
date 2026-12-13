// Exercise importing an actual WOFF2, the panel and WebMCP against a common
// project. The fixture ships with the app. No system fonts or downloads needed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch } from './harness.mjs'

const binary = readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
const file = { name: 'ItaStudio Inter.woff2', mimeType: 'font/woff2', buffer: binary }
const { page, start, ready, shot, call, click, design, download, log, errors, urls, close } = await launch({
  locale: 'zh-CN',
  screen: { width: 1440, height: 920 },
})

try {
  await start()
  await ready()
  await call('set_camera', { view: 'left', zoom: 1 })
  const main = await call('add_text', {
    text: 'AV NIGHT / 03',
    subtitle: 'AFTER HOURS',
    face: 'left',
    x: 0.42,
    y: 0.55,
    width: 0.16,
    curve: 60,
    color: '#FFFFFF',
    font: 'narrow',
  })
  const layer = async (id) => (await design()).layers.find((l) => l.id === id)
  assert.equal((await layer(main.id)).curve, 60)
  const editor = page.locator('.lettering-editor')
  if (!(await editor.isVisible())) await click('文字', page.getByRole('navigation'))
  const chip = page.locator('.text-chips').getByRole('button', { name: main.text, exact: true })
  if ((await chip.getAttribute('aria-pressed')) !== 'true') await chip.click()
  const slider = editor.getByRole('slider', { name: '弯曲角度', exact: true })
  assert.equal(await slider.inputValue(), '60')
  const input = editor.locator('input[type=file]')
  await input.setInputFiles(file)
  const select = editor.getByRole('combobox', { name: '工程字体' })
  await select.waitFor()
  const fontId = await select.inputValue()
  assert.match(fontId, /^font-[a-f0-9]{32}$/)
  const fonts = [{ id: fontId, name: 'ItaStudio Inter' }]
  assert.deepEqual((await design()).fonts, fonts, 'WebMCP exposes metadata only')
  assert.equal((await layer(main.id)).fontId, fontId)
  const loaded = () =>
    page.waitForFunction(
      (id) =>
        Array.from(document.fonts).some(
          (f) => f.family.replace(/["']/g, '') === 'Ita_' + id && f.status === 'loaded',
        ),
      fontId,
    )
  await loaded()
  await input.setInputFiles({ ...file, name: 'second-copy.woff2' })
  await editor.locator('.lettering-files[aria-busy=false]').waitFor()
  assert.deepEqual((await design()).fonts, fonts, 'identical files share one ID')

  await click('向上弯曲', editor)
  assert.equal((await layer(main.id)).curve, 75)
  const preview = () =>
    editor.locator('canvas').evaluate((canvas) => {
      const { width: w, height: h } = canvas
      const pixels = canvas.getContext('2d').getImageData(0, 0, w, h).data
      let ink = 0
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) ink++
      return { ink, drawing: canvas.toDataURL() }
    })
  const up = await preview()
  assert.ok(up.ink > 100)
  await click('拉直文字', editor)
  assert.equal((await layer(main.id)).curve ?? 0, 0)
  await click('向下弯曲', editor)
  assert.equal((await layer(main.id)).curve, -75)
  const down = await preview()
  assert.ok(down.ink > 100 && up.drawing !== down.drawing)
  await slider.press('ArrowRight')
  assert.equal((await layer(main.id)).curve, -74)
  await shot('lettering-panel')

  await call('edit_layer', { id: main.id, curve: 110, fontId, spacing: 3 })
  assert.equal((await layer(main.id)).curve, 110)
  const mix = await call('add_text', {
    text: '星夜 カーブ 한글',
    face: 'left',
    x: 0.66,
    y: 0.55,
    width: 0.16,
    fontId,
    curve: -80,
  })
  assert.equal((await layer(mix.id)).fontId, fontId)
  assert.equal((await layer(mix.id)).curve, -80)
  const referenced = editor.getByRole('button', { name: '其他图层正在使用该字体' })
  await referenced.waitFor()
  assert.ok(await referenced.isDisabled())
  await call('edit_layer', { id: mix.id, curve: 181 }, true)
  await call('edit_layer', { id: mix.id, fontId: 'font-' + '0'.repeat(32) }, true)
  assert.equal((await layer(mix.id)).curve, -80)
  assert.equal((await layer(mix.id)).fontId, fontId)
  await shot('lettering-mixed')
  const before = await design()
  await page.locator('.file-name').click()
  const saved = await download(
    () => page.getByRole('menuitem', { name: '下载工程' }).click(),
    'lettering.ita',
  )
  const raw = JSON.parse(readFileSync(saved, 'utf8'))
  assert.deepEqual(raw.fonts, [
    { ...fonts[0], data: 'data:font/woff2;base64,' + binary.toString('base64') },
  ])
  assert.equal(raw.layers.find((l) => l.id === main.id).curve, 110)
  assert.equal(raw.layers.find((l) => l.id === mix.id).fontId, fontId)

  await page.locator('.file-name').click()
  await page.getByRole('menuitem', { name: '新建设计' }).click()
  await click('新建空白设计')
  assert.equal((await design()).layers.length, 0)
  await page.locator('.topbar input[type=file]').setInputFiles(saved)
  await page.getByText('工程已打开').waitFor()
  assert.deepEqual((await design()).layers, before.layers)
  assert.deepEqual((await design()).fonts, fonts)
  // A new document empties the FontFaceSet and the module-level font cache.
  await page.keyboard.press('Control+s')
  await page.getByText('已保存到此浏览器', { exact: true }).waitFor()
  await page.reload()
  await ready()
  await loaded()
  assert.deepEqual((await design()).layers, before.layers)
  assert.deepEqual((await design()).fonts, fonts)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('lettering panel, WebMCP, .ita and fresh document font reload passed')
} finally {
  await close()
}
