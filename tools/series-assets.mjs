/**
 * Rebuild the five static art collections. Run from the repository root.
 *   node tools/series-assets.mjs --check
 *   node tools/series-assets.mjs --cache=/path/to/originals [--prefix=wu-]
 *   node tools/series-assets.mjs --download [--prefix=gi-] [--cache=/path/to/originals]
 *
 * The catalogs store the selected *image* URL and reviewed face anchor. An
 * optional, untracked cache holds the source files as <id>.img. No source
 * galleries, runtimes for face detection or credentials go in the web build.
 * Artwork sources are the character pages of Kuro Games, Honkai Impact 3rd,
 * Zenless Zone Zero, and the Genshin/Star Rail galleries at Project Yatta.
 * Small artwork comes from Kurobbs, MiYouShe, WuWa Tracker and Biligame Wiki.
 * Use --check to validate an existing offline build without touching the network.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import sharp from 'sharp'

const options = { quality: 96, alphaQuality: 100, smartSubsample: true, effort: 4 }
const clamp = (number, low, high) => Math.max(low, Math.min(number, high))
const games = { wu: '鸣潮', gi: '原神', hsr: '崩坏：星穹铁道', zzz: '绝区零', hi3: '崩坏3' }

/** Trim transparent margins without resizing the source artwork. */
export async function sourcePixels(input) {
  const full = sharp(input, { limitInputPixels: 80000000 })
  const meta = await full.metadata()
  if (!meta.hasAlpha || !['png', 'webp'].includes(meta.format) || meta.pages > 1)
    throw Error('Expected a static transparent WebP or PNG')
  const { data, info } = await full
    .toColourspace('srgb')
    .ensureAlpha()
    .trim({ background: '#00000000', threshold: 4 })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  if (channels !== 4 || width < 24 || height < 24) throw Error('Invalid transparent bounds')
  let transparent = 0,
    opaque = 0
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 8) transparent++
    if (data[i] > 230) opaque++
  }
  if (transparent < width * height * 0.002 || opaque < width * height * 0.002)
    throw Error('Missing transparency or artwork')
  return { data, raw: { width, height, channels } }
}

// A quiet tinted backdrop on the portrait thumbnail only. Ignore transparent
// pixels and nearly white, grey and black clothing when sampling hue.
function tint({ data }) {
  const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0])
  for (let i = 0; i < data.length; i += 4 * 29) {
    if (data[i + 3] < 190) continue
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    const m = Math.max(r, g, b),
      d = m - Math.min(r, g, b)
    if (d < 24 || m < 80) continue
    const hue = m === r ? (g - b) / d : m === g ? (b - r) / d + 2 : (r - g) / d + 4
    const bin = bins[(Math.round(hue * 4) + 24) % 24],
      weight = (d * d) / m
    bin[0] += r * weight
    bin[1] += g * weight
    bin[2] += b * weight
    bin[3] += weight
  }
  const [r, g, b, sum] = bins.sort((a, b) => b[3] - a[3])[0]
  if (!sum) return '#747a8e'
  const mean = (r + g + b) / 3
  const channel = (v) => clamp(Math.round(140 + (0.72 * (v - mean)) / sum), 57, 201)
  return { r: channel(r), g: channel(g), b: channel(b) }
}

export async function convertSeries(asset, input, output, sticker = false) {
  const px = await sourcePixels(input)
  const { width, height } = px.raw
  const { id, focus } = asset
  if (!/^(wu|gi|zzz|hsr|hi3)-[a-z0-9-]+$/.test(id)) throw Error('Unsafe series ID')
  if ((asset.width && asset.width !== width) || (asset.height && asset.height !== height))
    throw Error(`Source bounds changed, review focus for ` + id)
  const base = sharp(px.data, { raw: px.raw })
  const art = await base
    .clone()
    .webp(sticker ? { lossless: true, effort: 5 } : options)
    .toBuffer()
  let thumb
  if (sticker) {
    thumb =
      Math.max(width, height) <= 224
        ? art
        : await base
            .clone()
            .resize(224, 224, { fit: 'inside' })
            .webp({ ...options, quality: 92 })
            .toBuffer()
  } else {
    // focus = [face centre x, face centre y, visual safe-zone width] in
    // normalized trimmed image coordinates, shared with the wrap layout.
    const [x, y, w] = focus
    const side = Math.min(width, height, Math.max(96, Math.round(width * w)))
    const left = clamp(Math.round(x * width - side * 0.5), 0, width - side)
    const top = clamp(Math.round(y * height - side * 0.44), 0, height - side)
    thumb = await base
      .clone()
      .extract({ left, top, width: side, height: side })
      .resize(352, 352)
      .flatten({ background: tint(px) })
      .webp({ ...options, quality: 92 })
      .toBuffer()
  }
  await writeFile(join(output, 'thumbs', id + '.webp'), thumb)
  await writeFile(join(output, id + '.webp'), art)
  return { width, height }
}

async function check(asset, output, sticker) {
  const path = asset.id + '.webp'
  const a = await sharp(join(output, path)).metadata()
  const b = await sharp(join(output, 'thumbs', path)).metadata()
  if (a.width !== asset.width || a.height !== asset.height || !a.hasAlpha || a.format !== 'webp')
    throw Error('Catalog dimensions or transparency mismatch')
  if (
    b.format !== 'webp' ||
    (sticker ? !b.hasAlpha || Math.max(b.width, b.height) > 224 : b.width !== 352 || b.height !== 352)
  )
    throw Error('Unexpected thumbnail format')
}

async function main() {
  const args = process.argv.slice(2)
  const prefix = args.find((x) => x.startsWith('--prefix='))?.slice(9) ?? ''
  const cache = args.find((x) => x.startsWith('--cache='))?.slice(8)
  const online = args.includes('--download')
  const verify = args.includes('--check')
  if (!verify && !cache && !online) throw Error('Choose --check, --cache=DIR or --download')
  if (cache && !verify) await mkdir(cache, { recursive: true })
  let count = 0,
    errors = 0
  const catalogs = await Promise.all(
    ['art', 'stickers'].map(async (name) =>
      JSON.parse(await readFile(`src/data/series-` + name + '.json', 'utf8')),
    ),
  )
  const motifs = new Map(catalogs[1].map((i) => [i.id, i.game]))
  const ids = new Set()
  const sources = new Set()
  for (const [n, items] of catalogs.entries()) {
    const output = n === 0 ? 'public/art' : 'public/stickers'
    if (!verify) await mkdir(join(output, 'thumbs'), { recursive: true })
    for (const item of items) {
      const { id, src, focus, motif } = item
      if (!id.startsWith(prefix)) continue
      count++
      try {
        if (ids.has(id) || !/^(wu|gi|zzz|hsr|hi3)-[a-z0-9-]+$/.test(id))
          throw Error('Duplicate or invalid ID')
        ids.add(id)
        if (games[id.split('-')[0]] !== item.game || !item.label?.trim() || !item.name?.trim())
          throw Error('Missing name, label or inconsistent game')
        if (new URL(src).protocol !== 'https:') throw Error('Expected an HTTPS source')
        if (sources.has(src)) throw Error('Duplicate source')
        sources.add(src)
        if (
          !n &&
          (!Array.isArray(focus) ||
            focus.length !== 3 ||
            focus.some((v) => !Number.isFinite(v) || v <= 0 || v >= 1))
        )
          throw Error('Invalid focus')
        if (motif && motifs.get(motif) !== item.game) throw Error('Missing or mismatched sticker')
        if (!verify) {
          const file = cache && join(cache, id + '.img')
          let input =
            file &&
            (await readFile(file).catch((err) => {
              if (err.code !== 'ENOENT') throw err
            }))
          if (!input && online) {
            await wait(550)
            const response = await fetch(src, { signal: AbortSignal.timeout(45000) })
            if (!response.ok) throw Error('HTTP ' + response.status)
            input = Buffer.from(await response.arrayBuffer())
          }
          if (!input) throw Error('No cached source')
          await convertSeries(item, input, output, !!n)
          if (file && online)
            await writeFile(file, input, { flag: 'wx' }).catch((err) => {
              if (err.code !== 'EEXIST') throw err
            })
        }
        await check(item, output, !!n)
      } catch (err) {
        errors++
        console.error(id, err.message)
      }
    }
  }
  console.log('Checked', count, 'series assets, errors', errors)
  if (!count || errors) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
