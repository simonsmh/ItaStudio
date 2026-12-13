/** Deterministic print output for the Atelier suite. All illustrations are
 * hand-authored paths from src/data/motifs/atelier. No fonts or remote assets.
 * Run with npx tsx tools/atelier.ts [output-directory] to reproduce the files. */
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { engraving, svg } from './engraving'
import { atelier } from '../src/data/motifs/atelier'
import { badgeId, seriesKeys } from '../src/data/motifs/atelier/series'

async function bounds(raw: string) {
  const r = 174,
    n = r * 6
  const alpha = await sharp(Buffer.from(svg(raw, [-r, -r, 2 * r, 2 * r], n, n)))
    .ensureAlpha()
    .extractChannel('alpha')
    .raw()
    .toBuffer()
  let l = n,
    t = n,
    b = -1,
    h = -1
  alpha.forEach((v, k) => {
    if (v < 3) return
    const x = k % n,
      y = Math.floor(k / n)
    l = Math.min(l, x)
    t = Math.min(t, y)
    b = Math.max(b, x)
    h = Math.max(h, y)
  })
  if (b < 0 || l < 2 || t < 2 || b >= n - 2 || h >= n - 2) throw Error('empty or clipped artwork')
  const m = Math.ceil(Math.max(b + 1 - l, h + 1 - t) * 0.023)
  return [(l - m) / 3 - r, (t - m) / 3 - r, (b + 1 - l + 2 * m) / 3, (h + 1 - t + 2 * m) / 3].map(
    (x) => +x.toFixed(5),
  )
}

export async function buildAtelier(dir: string) {
  await mkdir(dir, { recursive: true })
  const index: Record<string, number[]> = {}
  for (const key of seriesKeys) {
    for (const [i, draw] of atelier[key].badges.entries()) {
      const id = badgeId(key, i)
      const body = engraving(key, draw)
      const box = await bounds(body).catch((err) => {
        throw Error(id + ' ' + err)
      })
      const s = 4096 / Math.max(box[2], box[3])
      const w = Math.round(s * box[2]),
        h = Math.round(s * box[3])
      index[id] = [w, h]
      await writeFile(resolve(dir, id + '.svg'), svg(body, box, w, h))
      const sample = Buffer.from(svg(body, box, Math.round(w / 4), Math.round(h / 4)))
      await sharp(sample)
        .resize({ width: 384, height: 384, fit: 'inside' })
        .webp({ quality: 96, alphaQuality: 100, smartSubsample: true })
        .toFile(resolve(dir, id + '.webp'))
    }
  }
  const rows = Object.entries(index).map(([k, [w, h]]) => `  "${k}": [${w}, ${h}]`)
  await writeFile('src/data/motifs/atelier/sizes.json', '{\n' + rows.join(',\n') + '\n}\n')
  return index
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = await buildAtelier(process.argv[2] ?? 'public/stickers')
  console.log('Atelier print vectors and transparent WebP previews', Object.keys(files).length)
}
