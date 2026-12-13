/** Independent source-level browser test. No app state, GLB or WebGL required.
 *  node tests/tesla-render.mjs
 */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { inflateSync } from 'fflate'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import sharp from 'sharp'

const folder = process.env.CAPTURES || 'scratch/tesla130/proofs'
mkdirSync(folder, { recursive: true })
const server = await createServer({
  configFile: false,
  cacheDir: join(folder, 'vite'),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false, open: false },
  plugins: [
    {
      name: 'test-canvas',
      configureServer(s) {
        s.middlewares.use((req, res, next) => {
          if (req.url !== '/tesla-test.html') return next()
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><html><head><link rel="icon" href="data:,"></head><body></body></html>')
        })
      },
    },
  ],
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--disable-gpu', '--disable-webgl', '--no-sandbox'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
  })
  await page.goto(server.resolvedUrls.local[0] + 'tesla-test.html')
  const ids = await page.evaluate(async () => {
    await Promise.all([
      import('/node_modules/@fontsource/playfair-display/latin-900-italic.css'),
      import('/node_modules/@fontsource/barlow-condensed/latin-800-italic.css'),
      import('/node_modules/@fontsource/barlow-condensed/latin-800.css'),
      import('/node_modules/@fontsource-variable/inter/index.css'),
    ])
    const [
      { projectTemplate, makeLayer, textDecal, transfer },
      { teslaTemplates, renderTeslaWrap },
      { faces, printRatios },
    ] = await Promise.all([
      import('/src/studio/layout.ts'),
      import('/src/engine/tesla.ts'),
      import('/src/studio/types.ts'),
    ])
    const p = projectTemplate(true)
    p.paint.base = '#212636'
    const colors = ['#db4164', '#13a2cf', '#ffad31', '#6f4ac8', '#0bae76', '#a5da16']
    for (const [index, face] of faces.entries()) {
      const c = document.createElement('canvas')
      c.width = 1024
      c.height = Math.round(c.width / printRatios[face])
      const ctx = c.getContext('2d')
      ctx.fillStyle = colors[index]
      ctx.fillRect(0, 0, c.width, c.height)
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 4 === 0 ? '#ffffff81' : '#ffffff31'
        ctx.fillRect((i * c.width) / 40, 0, i % 4 === 0 ? 2 : 1, c.height)
        ctx.fillRect(0, (i * c.height) / 40, c.width, i % 4 === 0 ? 2 : 1)
      }
      ctx.fillStyle = '#ffffff'
      for (const cy of [0.2, 0.79])
        for (const x of [0.22, 0.42, 0.62, 0.82]) {
          const y = c.height * cy
          ctx.beginPath()
          ctx.moveTo(c.width * x, y - 8)
          ctx.lineTo(c.width * x + 13, y + 7)
          ctx.lineTo(c.width * x - 13, y + 7)
          ctx.fill()
        }
      const id = 'fixture-' + face
      p.uploads.push({
        type: 'custom',
        name: face,
        id,
        width: c.width,
        height: c.height,
        image: c.toDataURL(),
        thumb: '',
      })
      p.layers.push(
        makeLayer({ face, assetId: id, name: face, x: 0.5, y: 0.5, width: 1, ratio: printRatios[face] }),
      )
      const side = face === 'left' || face === 'right'
      const x = face === 'left' ? 0.4 : face === 'right' ? 0.6 : 0.5
      const y = face === 'front' ? 0.59 : face === 'hood' ? 0.62 : face === 'rear' ? 0.55 : 0.48
      p.layers.push(
        textDecal(face.toUpperCase(), face, {
          x,
          y,
          width: side ? 0.165 : 0.322,
          font: 'sans',
          outline: 4,
        }),
      )
    }
    const lettering = textDecal('R 42', 'left', { x: 0.62, y: 0.452, width: 0.144, outline: 3 })
    p.layers.push(lettering, transfer(lettering, 'right', true, true))
    const blank = projectTemplate(true)
    blank.paint.base = '#062444'
    const layer = makeLayer({
      face: 'left',
      kind: 'pattern',
      assetId: 'shards',
      width: 0.65,
      ratio: 4,
      x: 0.46,
      y: 0.5,
    })
    blank.layers.push({ ...layer, visible: false })
    const original = projectTemplate()
    const base = document.createElement('canvas')
    base.width = base.height = 1024
    const background = base.getContext('2d')
    background.fillStyle = '#2080e0'
    background.fillRect(0, 0, 1024, 1024)
    background.clearRect(478, 230, 80, 80)
    background.fillStyle = '#ff820080'
    background.fillRect(500, 245, 10, 10)
    background.fillStyle = '#ffffff'
    background.fillRect(513, 248, 1, 1)
    const solid = document.createElement('canvas')
    const fill = solid.getContext('2d')
    fill.fillStyle = '#f02810'
    fill.fillRect(0, 0, solid.width, solid.height)
    const over = {
      ...blank,
      uploads: [
        {
          id: 'red',
          type: 'custom',
          width: 300,
          height: 150,
          name: 'Red',
          image: solid.toDataURL(),
          thumb: '',
        },
      ],
      layers: [
        makeLayer({ face: 'left', assetId: 'red', width: 1, ratio: 4, x: 0.5, y: 0.5, opacity: 0.5 }),
      ],
      zones: [
        {
          carId: 'model3',
          face: 'left',
          shape: 'ellipse',
          x: 0.38,
          y: 0.43,
          width: 0.07,
          height: 0.18,
          id: 'protected',
        },
      ],
    }
    const variants = {
      markers: p,
      original,
      blank,
      over,
      vector: { ...blank, layers: [layer] },
      protected: {
        ...p,
        zones: [
          {
            carId: 'model3',
            face: 'left',
            shape: 'ellipse',
            x: 0.38,
            y: 0.43,
            width: 0.07,
            height: 0.18,
            id: 'zone',
          },
        ],
      },
    }
    const controller = new AbortController()
    const job = renderTeslaWrap(p, 'model3', controller.signal)
    controller.abort()
    if (
      (await job.then(
        () => '',
        (e) => e.name,
      )) !== 'AbortError'
    )
      throw Error('Cancellation failed')
    const sizeError = await renderTeslaWrap(blank, 'cybertruck', undefined, base).then(
      () => '',
      (e) => e.message,
    )
    if (!sizeError.includes('768')) throw Error('Wrong-size UV accepted')
    const { previewTeslaSides } = await import('/src/engine/teslaSides.ts')
    window.paintTest = async (id, variant) => {
      const project = variants[variant],
        before = JSON.stringify(project)
      const t = performance.now()
      const originalBase = base.toDataURL()
      const result = await renderTeslaWrap(project, id, undefined, variant === 'over' ? base : undefined)
      if (before !== JSON.stringify(project)) throw Error('Export mutated the original design')
      if (originalBase !== base.toDataURL()) throw Error('Export mutated the input atlas')
      const ms = Math.round(performance.now() - t)
      let sides
      if (variant === 'markers' || variant === 'original') {
        const blob = await new Promise((resolve) => result.toBlob(resolve, 'image/png'))
        const proof = await previewTeslaSides(blob, id)
        sides = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result).split(',')[1])
          reader.onerror = reject
          reader.readAsDataURL(proof)
        })
      }
      return { ms, sides, data: result.toDataURL('image/png').split(',')[1] }
    }
    return teslaTemplates.map((t) => t.id)
  })
  assert.equal(ids.length, 12)
  const render = async (id, variant) => {
    const { data, ms, sides } = await page.evaluate(([id, v]) => window.paintTest(id, v), [id, variant])
    const png = Buffer.from(data, 'base64')
    writeFileSync(join(folder, id + '-' + variant + '.png'), png)
    const { data: rgba, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    assert.deepEqual([info.width, info.height], [1024, id === 'cybertruck' ? 768 : 1024])
    if (sides) {
      const sidePng = Buffer.from(sides, 'base64')
      writeFileSync(join(folder, id + '-' + variant + '-sides.png'), sidePng)
      if (variant === 'markers') {
        const {
          data: proof,
          info: { width: w, height: h },
        } = await sharp(sidePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        assert.ok(w > 630 && w < 1060 && h > 270 && h <= 760)
        let left = 0,
          right = 0
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4
            if (!proof[i + 3]) continue
            assert.ok(Math.abs(y + 0.5 - h / 2) > 11, 'Nonempty center gutter')
            const rgb = proof[i] * 65536 + proof[i + 1] * 256 + proof[i + 2]
            if (proof[i] > proof[i + 1] + 50 && proof[i] > proof[i + 2] + 50) {
              assert.ok(y < h / 2)
              left++
            }
            if (proof[i + 2] > proof[i] + 60 && proof[i + 1] > proof[i] + 36) {
              assert.ok(y > h / 2)
              right++
            }
            assert.notEqual(rgb, 0xffad31, 'Hood included in side preview')
            assert.notEqual(rgb, 0x6f4ac8, 'Bumper included in side preview')
          }
        assert.ok(left > 30000 && right > 30000, id + ' missing sides')
        // Exact integer crop, including the Model 3's multi-island sills.
        if (id === 'model3') {
          for (const [x, y] of [
            [187, 569],
            [179, 777],
            [172, 338],
            [55, 467],
            [173, 893],
          ])
            assert.deepEqual(
              [
                ...proof.subarray(
                  ((8 + 277 - x) * w + 8 + y - 131) * 4,
                  ((8 + 277 - x) * w + 8 + y - 131) * 4 + 4,
                ),
              ],
              probe(rgba, x, y),
            )
        }
      }
    }
    return { rgba, ms }
  }
  const probe = (rgba, x, y) => [...rgba.subarray((y * 1024 + x) * 4, (y * 1024 + x + 1) * 4)]
  for (const id of ids) {
    const { rgba, ms } = await render(id, 'markers')
    const mask = inflateSync(readFileSync('public/tesla/' + id + '.deflate'))
    let white = 0,
      padded = 0
    for (let i = 0; i < mask.length; i++) {
      const a = rgba[i * 4 + 3]
      if (mask[i]) {
        assert.equal(a, 255)
        white++
      } else if (a) {
        assert.equal(a, 255)
        padded++
      }
    }
    assert.ok(white > 230000 && padded > 7500 && padded < 71000)
    console.log(id, ms + 'ms', white, 'covered,', padded, 'bleed texels')
  }
  const { rgba: original } = await render('model3', 'original')
  const { rgba: blank } = await render('model3', 'blank')
  const { rgba: vector } = await render('model3', 'vector')
  const { rgba: masked } = await render('model3', 'protected')
  const { rgba: over } = await render('model3', 'over')
  // Existing atlas pixels retain exact registration at a single-texel scale.
  // Blank and translucent base areas reveal the working paint. Excluded
  // pixels reveal the uploaded atlas, with no secondary UV transformation.
  assert.deepEqual(probe(over, 513, 248), [255, 255, 255, 255])
  assert.deepEqual(probe(over, 512, 248), [6, 36, 68, 255])
  assert.deepEqual(probe(over, 504, 248), [131, 83, 34, 255])
  assert.deepEqual(probe(over, 160, 473), [32, 128, 224, 255])
  assert.deepEqual(probe(over, 874, 472), [32, 128, 224, 255])
  assert.deepEqual(probe(over, 510, 495), [0, 0, 0, 0])
  const mix = probe(over, 145, 547)
  for (const [i, v] of [136, 84, 120, 255].entries())
    assert.ok(Math.abs(mix[i] - v) <= 1, 'wrong layer/base blend ' + mix)
  assert.deepEqual(probe(masked, 160, 473), [33, 38, 54, 255])
  assert.deepEqual(probe(masked, 505, 865), [33, 38, 54, 255])
  assert.deepEqual(probe(masked, 510, 495), [0, 0, 0, 0])
  let vectorInk = 0,
    originalInk = 0
  const pixel = (b, i) => b[i] * 65536 + b[i + 1] * 256 + b[i + 2]
  for (let i = 0; i < blank.length; i += 4) {
    if (!blank[i + 3]) continue
    assert.equal(pixel(blank, i), 0x062444)
    if (pixel(vector, i) !== 0x062444) vectorInk++
    if (pixel(original, i) !== pixel(original, (450 * 1024 + 270) * 4)) originalInk++
  }
  assert.ok(vectorInk > 1000 && originalInk > 25000)
  assert.deepEqual(errors, [])
  console.log('Text, mirror, vector, raster, paint, cancellation and exclusions passed', {
    vectorInk,
    originalInk,
  })
} finally {
  await browser.close()
  await server.close()
}
