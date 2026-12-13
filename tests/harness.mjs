/**
 * End-to-end browser regression. Run against a production build. Defaults to an
 * isolated preview. Set CHROME to a Chromium executable or install Playwright's.
 */
import { chromium } from 'playwright'
import { preview } from 'vite'
import { join, resolve } from 'node:path'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

export async function launch({
  native = true,
  locale = process.env.TEST_LOCALE || 'zh-CN',
  touch = false,
  screen = { width: 1320, height: 830 },
  engine = process.env.ENGINE || 'auto',
} = {}) {
  const tmp = resolve(process.env.CAPTURES || 'scratch/browser')
  mkdirSync(tmp, { recursive: true })
  const host = process.env.URL
    ? null
    : await preview({ preview: { host: '127.0.0.1', port: 3182, open: false }, logLevel: 'error' })
  const base = process.env.URL || host.resolvedUrls.local[0]
  const urls = []
  const errors = []
  const time = Date.now()
  const log = (...args) => console.log(((Date.now() - time) / 1000).toFixed(1) + 's', ...args)

  const CHROME = process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      ...(engine === 'webgl'
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        : ['--disable-gpu', '--disable-webgl']),
      ...(native ? ['--enable-experimental-web-platform-features'] : ['--disable-blink-features=WebMCP']),
    ],
  })
  const page = await browser.newPage({
    locale,
    viewport: screen,
    hasTouch: touch,
    isMobile: touch,
    acceptDownloads: true,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  page.on('pageerror', (e) => {
    errors.push(e)
    log('pageerror', e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') log(m.type(), m.text().slice(0, 280))
  })
  page.on('request', (r) => {
    if (!r.url().startsWith(base) && /^https?:/.test(r.url())) urls.push(r.url())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(new Error(r.status() + ' ' + r.url()))
  })
  page.setDefaultTimeout(engine === 'webgl' ? 140000 : 45000)
  const click = async (label, el = page) => el.getByRole('button', { name: label, exact: true }).click()
  const tab = (label) => page.getByRole('tab', { name: label }).click()
  const ready = () => page.locator('.render-canvas[data-state="ready"]').waitFor({ timeout: 100000 })
  const shot = async (name) => {
    await page.screenshot({ path: join(tmp, name + '.png'), timeout: 60000 })
  }
  const call = async (name, args = {}, failure = false) => {
    const result = await page.evaluate(
      async ([name, args]) => {
        const context = document.modelContext
        const tool = (await context.getTools()).find((t) => t.name === 'itasha_' + name)
        if (!tool) throw Error('Tool unavailable ' + name)
        return JSON.parse(await context.executeTool(tool, args))
      },
      [name, args],
    )
    if (failure) assert.equal(result.ok, false)
    else assert.ok(result.ok, name + ' ' + result.error)
    return result.data
  }
  const design = () => call('get_design')
  const download = async (fn, file) => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 420000 }), fn()])
    const saved = join(tmp, file)
    await d.saveAs(saved)
    assert.ok(readFileSync(saved).length)
    log('downloaded', d.suggestedFilename())
    return saved
  }

  const close = async () => {
    await browser.close()
    if (host) await new Promise((resolve) => host.httpServer.close(resolve))
  }
  const start = () => page.goto(base + '?renderer=' + engine, { waitUntil: 'domcontentloaded' })
  return {
    tmp,
    base,
    browser,
    page,
    engine,
    start,
    close,
    click,
    tab,
    ready,
    shot,
    call,
    design,
    download,
    log,
    urls,
    errors,
  }
}
