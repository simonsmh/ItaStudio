/** Refresh sampled sRGB palettes after adding gallery images.
 * Run npx tsx tools/motifs-tones.ts from the repository root. */
import { rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { heroes, stickers } from '../src/data/library'
import { extractColors } from '../src/studio/colors'

const cards = [...heroes, ...stickers]
const output = 'src/data/motifs/tones.json'
const tones: Record<string, string[]> = {}
sharp.concurrency(1)
for (const { id, thumb } of cards) {
  // Mirror sample() in src/studio/colors.ts. Use the local thumbnails so
  // that the same command works when the large originals live on R2.
  const pixels = await sharp(join('public', thumb))
    .resize(96, 96, { fit: 'fill' })
    .toColorspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer()
  tones[id] = extractColors(pixels)
}
const rows = Object.keys(tones)
  .sort()
  .map((id) => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(tones[id]))
await writeFile(output + '.tmp', '{\n' + rows.join(',\n') + '\n}\n')
await rename(output + '.tmp', output)
console.log('Updated', output, 'for', heroes.length, 'illustrations and', stickers.length, 'stickers.')
