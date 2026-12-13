import sharp from 'sharp'
sharp.concurrency(1)
sharp.cache(false)
import { mkdirSync, openSync, writeSync, closeSync } from 'node:fs'
import { heroes } from '../../src/data/library'
import { visibleBounds } from '../../src/studio/subject'
import { candidates } from '../../src/studio/focalContrast'
import { group } from './group'
const dir = process.argv[2] ?? 'scratch/focus'
mkdirSync(dir, { recursive: true })
const target = openSync(dir + '/group.bin', 'w')
const entry = new Float32Array(141)
const block = new Float32Array(entry.length * 2048)
let entries = 0,
  samples = 0,
  plates = 0,
  seed = 130419
for (const c of heroes.slice().sort((a, b) => (a.id < b.id ? -1 : 1))) {
  if (group(c) === 0) continue
  const plate = plates++
  const e = c.eyes ?? []
  const buf = await sharp('public/' + c.image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const {
    data,
    info: { width, height },
  } = await sharp(buf.data, { raw: buf.info })
    .resize(256, 256, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const p = { width, height, data }
  const b = visibleBounds(p)!
  const tx = (e.length === 2 ? (e[0][0] + e[1][0]) / 2 : c.focus![0]) * width
  const ty = (e.length === 2 ? (e[0][1] + e[1][1]) / 2 : c.focus![1]) * height
  const d0 =
    e.length === 2
      ? Math.hypot((e[0][0] - e[1][0]) * width, (e[0][1] - e[1][1]) * height)
      : c.focus![2] * width * 0.18
  candidates(p, b, (x, y, d, f) => {
    const distance = Math.hypot(x - tx, y - ty) / d0
    const positive = e.length === 2 && distance < 0.3 && Math.abs(Math.log(d / d0)) < 0.43
    if (!positive && distance < 0.7) return
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    if (!positive && seed > 0x46000000) return
    entry[0] = plate
    entry[1] = positive ? 1 : 0
    entry.set(f, 2)
    block.set(entry, entries * entry.length)
    entries++
    samples++
    if (entries === 2048) {
      writeSync(target, block)
      entries = 0
    }
  })
}
if (entries > 0) writeSync(target, block.subarray(0, entries * entry.length))
closeSync(target)
console.log({ plates, samples })
