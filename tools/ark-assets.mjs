// Offline conversion of individually sourced, static operator plates and emblems.
// Use from the project root after putting the original PNGs in a private cache.
// The sources, selected focus points and scale-independent IDs live in the two
// data files. No models, detector, downloads or account credentials run at build time.
//
// Operator/faction index: yuanyan3060/ArknightsGameResource, character_table.json
// at 37fea2c1be8dc6a6d0fbcccd2bc955e8f2871fa4. The AK IDs retain the numeric
// operator key. The extra "e2" segment denotes a separate Elite 2 composition.
// Endfield names and full-size plates come from the official operator gallery.
// Originals remain the property of their respective rights holders. PRTS's
// general license for wiki contributions does not relicense the game artwork.
import sharp from 'sharp'
import { readFile, mkdir, mkdtemp, rm, copyFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const tones = ['#514665', '#52657a', '#664050', '#515466', '#413d57', '#705254', '#504869', '#554455']

export async function convertArk(file, id, output, isSticker = false) {
  if (!/^(ak|ef)-[a-z0-9-]+$/.test(id)) throw Error('Bad ID: ' + id)
  await mkdir(join(output, 'thumbs'), { recursive: true })
  const src = sharp(file)
  const original = await src.metadata()
  if (!original.hasAlpha || original.format !== 'png') throw Error('Expected a transparent PNG for ' + id)
  const flags =
    isSticker && id.includes('-logo-')
      ? { lossless: true, effort: 5 }
      : { quality: 96, smartSubsample: true, alphaQuality: 100, effort: 4 }
  const info = await src
    .trim({ threshold: 4 })
    .webp(flags)
    .toFile(join(output, id + '.webp'))
  return {
    width: info.width,
    height: info.height,
    offsetX: info.trimOffsetLeft ?? 0,
    offsetY: info.trimOffsetTop ?? 0,
  }
}
export async function thumbnailArk(asset, output, isSticker = false) {
  const { id, width, height } = asset
  const src = sharp(join(output, id + '.webp'))
  if (isSticker) {
    await src
      .resize(224, 224, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 92, smartSubsample: true, alphaQuality: 100 })
      .toFile(join(output, 'thumbs', id + '.webp'))
    return
  }
  const [x, y, w] = asset.focus
  const side = Math.min(width, height, Math.round(w * width))
  const left = Math.max(0, Math.min(width - side, Math.round(width * x - side / 2)))
  const top = Math.max(0, Math.min(height - side, Math.round(height * y - side * 0.47)))
  const color = tones[Array.from(id).reduce((i, c) => i + c.charCodeAt(0), 0) % tones.length]
  await src
    .extract({ left, top, width: side, height: side })
    .resize(296, 296)
    .flatten({ background: color })
    .webp({ quality: 90, smartSubsample: true })
    .toFile(join(output, 'thumbs', id + '.webp'))
}
async function checkAsset(asset, output, isSticker) {
  const { id, width, height, focus } = asset
  const original = await sharp(join(output, id + '.webp')).metadata()
  const thumb = await sharp(join(output, 'thumbs', id + '.webp')).metadata()
  if (
    original.format !== 'webp' ||
    !original.hasAlpha ||
    original.width !== width ||
    original.height !== height
  )
    throw Error('Invalid image or stale dimensions: ' + id)
  if (
    !Array.isArray(focus) ||
    focus.length !== 3 ||
    focus.some((x) => !Number.isFinite(x) || x <= 0 || x > 1)
  )
    throw Error('Check the focus of ' + id)
  const validThumb = isSticker
    ? thumb.hasAlpha && Math.max(thumb.width, thumb.height) <= 224
    : thumb.width === 296 && thumb.height === 296
  if (thumb.format !== 'webp' || !validThumb) throw Error('Invalid thumbnail: ' + id)
}

async function main() {
  // node tools/ark-assets.mjs /path/to/authorized/pngs [one-or-more-asset-ids]
  // node tools/ark-assets.mjs --check [one-or-more-asset-ids]
  // Name originals <id>.png. Keep this cache outside the production bundle.
  sharp.cache(false)
  sharp.concurrency(1)
  const [, , dir, ...ids] = process.argv
  if (!dir) throw Error('Pass --check or the directory containing <id>.png files')
  const catalog = async (section) =>
    JSON.parse(await readFile(join(root, 'src', 'data', 'ark-' + section + '.json'), 'utf8'))
  const [art, stickers] = await Promise.all([catalog('art'), catalog('stickers')])
  const selected = new Set(ids),
    emblems = new Set(stickers.map((i) => i.id))
  const entries = [...art, ...stickers],
    known = new Set(entries.map((i) => i.id))
  if (known.size !== entries.length) throw Error('Duplicate catalogue IDs')
  for (const id of selected) if (!known.has(id)) throw Error('Unknown ID: ' + id)
  for (const asset of art) if (!emblems.has(asset.motif)) throw Error('Unresolved emblem: ' + asset.id)
  const staging = dir === '--check' ? null : await mkdtemp(join(tmpdir(), 'itastudio-ark-'))
  let count = 0
  try {
    for (const asset of entries) {
      const { id } = asset
      if (!/^(ak|ef)-[a-z0-9-]+$/.test(id)) throw Error('Bad ID: ' + id)
      if (selected.size && !selected.has(id)) continue
      const isSticker = emblems.has(id)
      const output = join(root, 'public', isSticker ? 'stickers' : 'art')
      if (staging) {
        // Only replace a public file after the new crop and its preview validate.
        const result = await convertArk(join(dir, id + '.png'), id, staging, isSticker)
        if (result.width !== asset.width || result.height !== asset.height)
          throw Error('Check dimensions and focus of ' + id)
        await thumbnailArk(asset, staging, isSticker)
        await checkAsset(asset, staging, isSticker)
        await mkdir(join(output, 'thumbs'), { recursive: true })
        for (const subdir of ['', 'thumbs'])
          await copyFile(join(staging, subdir, id + '.webp'), join(output, subdir, id + '.webp'))
      } else await checkAsset(asset, output, isSticker)
      count++
    }
  } finally {
    if (staging) await rm(staging, { recursive: true, force: true })
  }
  console.log(staging ? 'Converted' : 'Checked', count, 'Arknights assets and previews')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
