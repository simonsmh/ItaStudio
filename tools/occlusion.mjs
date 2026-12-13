import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
export function occlusion(doc, id) {
  const root = doc.getRoot(),
    folder = mkdtempSync(join(tmpdir(), 'ita-bake-'))
  const prims = root
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .filter((p) => p.getAttribute('NORMAL') && p.getIndices())
  const path = (i, key) => join(folder, i + '.' + key)
  const data = prims.map((p, i) => {
    const m = p.getMaterial().getName()
    writeFileSync(path(i, 'xyz'), p.getAttribute('POSITION').getArray())
    writeFileSync(path(i, 'norm'), p.getAttribute('NORMAL').getArray())
    writeFileSync(path(i, 'ind'), new Uint32Array(p.getIndices().getArray()))
    return { role: m.split('__')[0], material: m }
  })
  writeFileSync(join(folder, 'mesh.json'), JSON.stringify(data))
  execFileSync('python3', [fileURLToPath(new URL('./occlusion.py', import.meta.url)), folder, id], {
    stdio: 'inherit',
  })
  const read = (f) => {
    const data = readFileSync(f)
    return new Float32Array(data.buffer, data.byteOffset, data.length / 4)
  }
  prims.forEach((p, i) => {
    if (existsSync(path(i, 'ao'))) {
      const ao = read(path(i, 'ao'))
      const rgb = new Float32Array(ao.length * 3)
      for (let j = 0; j < ao.length; j++) rgb.fill(ao[j], 3 * j, 3 * j + 3)
      p.setAttribute(
        'COLOR_0',
        doc.createAccessor().setType('VEC3').setArray(rgb).setBuffer(root.listBuffers()[0]),
      )
    }
    if (existsSync(path(i, 'regions'))) {
      const zones = read(path(i, 'regions'))
      p.setAttribute(
        '_REGION',
        doc.createAccessor().setType('SCALAR').setArray(zones).setBuffer(root.listBuffers()[0]),
      )
    }
  })
  rmSync(folder, { recursive: true })
}
