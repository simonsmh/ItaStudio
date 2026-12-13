/**
 * Regenerate the shipping binary island masks from Tesla's published PNGs.
 *
 * git clone https://github.com/teslamotors/custom-wraps scratch/tesla130/custom-wraps
 * git -C scratch/tesla130/custom-wraps checkout 86c7d31454caf0f20af6f6af105f577643f13bce
 * npx tsx tools/teslaMasks.ts scratch/tesla130/custom-wraps
 *
 * No template or example artwork needs to be served from GitHub at runtime.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'fflate'
import sharp from 'sharp'
import { teslaTemplates } from '../src/engine/tesla'

const revision = '86c7d31454caf0f20af6f6af105f577643f13bce'
const sources: Record<string, string> = {
  cybertruck: '02bab88dc29958f0a26d01aea053184da32cd4648862b1bcbb332f831482a658',
  'model3-2024-base': '661c8b779ec34890ef453fd096975f17fa40075c988faf343898ac2b6136e443',
  'model3-2024-performance': 'a59d8ec97c42b579c9911ce236678dc2ee7e3a6ad92ae83fa1a04af427157201',
  model3: '1ab297c83f904d50f3be188818e33d67fad432cbca60d499717e58bb1192055d',
  'models-2021': '9a0e7900da5d5be23bcdfd3867c742c4c0a83a6ec024c68f54c23894b12737a3',
  'models-2025-plaid': '24abdcfe489d5328a8a9f09823dc654553fff2eb2c5224bd0ea3da253e9ee09c',
  'modelx-2021': 'ce823059d4bf72bde9abfc1478a4e8615dc385013383935cc0ecdf39fc51e66b',
  'modely-2025-base': 'df7e18b382306d3631be58ec313471bdc02e6183b7d4d1a1e33306fd345f373a',
  'modely-2025-performance': 'f55baf4fc9f097650c2a15754005e913365efde55695c424fb78f35c57ae8f0b',
  'modely-2025-premium': '336a738ffa7b11eaa4909fcaacc6d9066b38f9a06feba1fddf9634554f27e3b5',
  'modely-l': '08d486b115da0b2df988e26e6260704150044dc1b96a319f2c432f79b09c6400',
  modely: '145e56ff1d9d3d5d3c3bac4ce1b331387858cb3ee7f17dce7d1de2100bf42a4b',
}

function extract(rgba: Buffer, w: number, h: number) {
  const ids = new Uint16Array(w * h)
  const queue = new Uint32Array(w * h)
  const components: { index: number; size: number }[] = []
  // Several templates have *white* RGB even in fully transparent pixels.
  // Evaluate white coverage against black, leaving the fine AA outline to bleed.
  let id = 0,
    end = 0
  function visit(pixel: number) {
    if (!ids[pixel] && rgba[4 * pixel] * rgba[4 * pixel + 3] >= 127 * 255) {
      ids[pixel] = id
      queue[end++] = pixel
    }
  }
  for (let p = 0; p < ids.length; p++) {
    if (ids[p] || rgba[p * 4] * rgba[p * 4 + 3] < 127 * 255) continue
    id++
    end = 0
    visit(p)
    for (let read = 0; read < end; read++) {
      const i = queue[read]
      if (i % w) visit(i - 1)
      if (i % w < w - 1) visit(i + 1)
      if (i >= w) visit(i - w)
      if (i < ids.length - w) visit(i + w)
    }
    if (end > 8) components.push({ index: id, size: end })
  }
  // Rank by area, tie-breaking in scan order. Registration data uses these IDs.
  const indexByID = new Uint8Array(id + 1)
  const areas = components
    .sort((a, b) => b.size - a.size || a.index - b.index)
    .map(({ index, size }, i) => {
      indexByID[index] = i + 1
      return size
    })
  return { areas, mask: Uint8Array.from(ids, (i) => indexByID[i]) }
}

const source = process.argv[2] ?? 'scratch/tesla130/custom-wraps'
const outdir = process.argv[3] ?? 'public/tesla'
mkdirSync(outdir, { recursive: true })
for (const { id } of teslaTemplates) {
  const bytes = readFileSync(join(source, id, 'template.png'))
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    sources[id],
    id + ' differs from Tesla commit ' + revision + '. Check the panel registration before rebuilding.',
  )
  const {
    data,
    info: { width, height },
  } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  assert.equal(width, 1024)
  assert.equal(height, id === 'cybertruck' ? 768 : 1024)
  const { areas, mask } = extract(data, width, height)
  const packed = deflateSync(mask, { level: 9 })
  writeFileSync(join(outdir, id + '.deflate'), packed)
  console.log(
    id,
    areas.length,
    'panels,',
    areas.reduce((n, m) => n + m),
    'pixels,',
    packed.length,
    'bytes',
  )
}
