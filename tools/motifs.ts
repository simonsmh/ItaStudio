/** Rebuild the self-contained print vectors, gallery previews and size index.
 * Run from the repository root with npx tsx tools/motifs.ts. */
import { mkdir, writeFile } from 'node:fs/promises'
import sharp, { type OverlayOptions } from 'sharp'
import { motors } from './motifs/motors'
import { audio } from './motifs/audio'
import { elements } from './motifs/elements'
import { jewels } from './motifs/jewels'
import { fauna } from './motifs/fauna'
import { botanical } from './motifs/botany'
import { svg, type Sheet } from './motifs/core'

const sheets: Sheet[] = [botanical, fauna, jewels, elements, audio, motors]
const entries = sheets.flatMap((sheet) => Object.entries(sheet))
const catalog: { id: string; name: string; game: string; width: number; height: number }[] = []
const tiles: OverlayOptions[] = []
const preview = 'scratch/motifs'
for (const dir of [preview, 'src/data/motifs', 'public/stickers']) await mkdir(dir, { recursive: true })

// Include the outer edge of every stroke, even with irregular shapes, and
// leave a little breathing room around the vinyl cut.
async function fit(body: string) {
  const bounds = 180
  const side = bounds * 4
  const mask = await sharp(Buffer.from(svg(body, [-bounds, -bounds, bounds * 2, bounds * 2], side, side)))
    .ensureAlpha()
    .extractChannel('alpha')
    .raw()
    .toBuffer()
  let left = side,
    right = -1,
    top = side,
    bottom = -1
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] < 2) continue
    const x = i % side,
      y = Math.floor(i / side)
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  if (right < 0 || left < 2 || top < 2 || right >= side - 2 || bottom >= side - 2)
    throw Error('Empty or cut artwork')
  const width = right + 1 - left,
    height = bottom + 1 - top
  const padding = Math.ceil(Math.max(width, height) * 0.026)
  return [
    (left - padding) / 2 - bounds,
    (top - padding) / 2 - bounds,
    width / 2 + padding,
    height / 2 + padding,
  ]
}

for (const [i, [key, [name, game, draw]]] of entries.entries()) {
  const id = 'ita-' + key
  if (catalog.some((e) => e.id === id)) throw Error('Duplicate: ' + id)
  const body = draw()
  if (/NaN|undefined|Infinity/.test(body)) throw Error('Invalid vector: ' + id)
  const box = await fit(body).catch((e) => {
    throw Error(id + ': ' + e)
  })
  const scale = 3072 / Math.max(box[2], box[3])
  const width = Math.round(box[2] * scale),
    height = Math.round(box[3] * scale)
  const vector = svg(body, box, width, height)
  const thumb = await sharp(Buffer.from(svg(body, box, Math.round(width / 8), Math.round(height / 8))))
    .webp({ quality: 94, alphaQuality: 100, smartSubsample: true })
    .toBuffer()
  await Promise.all([
    writeFile('public/stickers/' + id + '.svg', vector),
    writeFile('public/stickers/' + id + '.webp', thumb),
  ])
  catalog.push({ id, name, game, width, height })
  const col = i % 8,
    row = Math.floor(i / 8)
  const background = (col + row) % 2 ? '#dadbe0' : '#222234'
  const cell = await sharp(thumb)
    .resize(174, 174, { fit: 'contain', background })
    .flatten({ background })
    .png()
    .toBuffer()
  tiles.push({ input: cell, left: 174 * col, top: 174 * row })
}
await writeFile(
  'src/data/motifs/catalog.json',
  '[\n' + catalog.map((item) => '  ' + JSON.stringify(item)).join(',\n') + '\n]\n',
)
await sharp({
  create: {
    width: 8 * 174,
    height: Math.ceil(entries.length / 8) * 174,
    channels: 3,
    background: '#19182b',
  },
})
  .composite(tiles)
  .png()
  .toFile(preview + '/catalog.png')
console.log(catalog.length, 'stickers →', preview + '/catalog.png')
