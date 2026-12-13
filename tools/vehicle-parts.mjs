import { compactPrimitive } from '@gltf-transform/functions'

// Preserve the original triangle set, including factory UVs. One source has
// reversed tire faces, and another includes windscreens in the paint mesh.
export async function restoreParts(doc, id) {
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      const material = p.getMaterial()?.getName() || ''
      if (id === 'r8' && material.startsWith('rubber__18__')) {
        const v = p.getAttribute('NORMAL').getArray()
        const f = p.getIndices().getArray()
        for (let i = 0; i < v.length; i++) v[i] *= -1
        for (let i = 0; i < f.length; i += 3) [f[i + 1], f[i + 2]] = [f[i + 2], f[i + 1]]
      }
      if (id === 'taycan' && material.startsWith('paint__38__')) splitTaycan(doc, mesh, p)
    }
  }
}

function splitTaycan(doc, mesh, prim) {
  const position = prim.getAttribute('POSITION')
  const faces = prim.getIndices().getArray()
  const count = position.getCount()
  const parent = Int32Array.from({ length: count }, (_, i) => i)
  const ids = new Map()
  function root(i) {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]]
    return i
  }
  for (let i = 0; i < count; i++) {
    const key = position
      .getElement(i, [])
      .map((x) => Math.round(x * 1e4))
      .join(',')
    if (!ids.has(key)) ids.set(key, i)
    parent[i] = ids.get(key)
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = root(faces[i])
    parent[root(faces[i + 1])] = parent[root(faces[i + 2])] = a
  }
  const components = new Map()
  for (let i = 0; i < faces.length; i += 3) {
    const k = root(faces[i])
    if (!components.has(k))
      components.set(k, {
        min: [Infinity, Infinity, Infinity],
        max: [-Infinity, -Infinity, -Infinity],
        tri: [],
      })
    const { min, max, tri } = components.get(k)
    for (let j = i; j < i + 3; j++) {
      const index = faces[j],
        pt = position.getElement(index, [])
      tri.push(index)
      for (let a = 0; a < 3; a++) {
        min[a] = Math.min(min[a], pt[a])
        max[a] = Math.max(max[a], pt[a])
      }
    }
  }
  const groups = { paint: [], glass: [], trim: [], chrome: [] }
  for (const { min, max, tri } of components.values()) {
    const [x, y, z] = min,
      [u, v, w] = max
    const dx = u - x,
      dz = w - z
    let type = 'paint'
    if (y > 0.85 && v > 1.25 && dz > 1.03 && dx < 1.12 && (u < -0.21 || x > 1.1)) type = 'glass'
    else if (x > 0.91 && u < 1.36 && y > 0.99 && v < 1.25 && dx > 0.21 && dz < 0.13) type = 'glass'
    else if (y > 0.9 && dx > 1.87 && dz < 0.26 && v > 1.27) type = 'trim'
    else if (x > 2.31 && y > 0.79 && v < 0.86) type = 'chrome'
    else if (x > -1.28 && u < -0.9 && y > 0.86 && v < 0.99 && dz < 0.52) type = 'trim'
    groups[type].push(...tri)
  }
  if (groups.glass.length < 8100 || groups.glass.length > 13000)
    throw Error('Taycan windscreen geometry has changed')
  for (const [key, set] of Object.entries(groups)) {
    if (!set.length || key === 'paint') continue
    const p = prim.clone()
    const mat = doc.createMaterial(key + '__38__Separated').setMetallicFactor(0)
    p.setIndices(prim.getIndices().clone().setArray(new Uint32Array(set)))
    p.setMaterial(mat)
    compactPrimitive(p)
    mesh.addPrimitive(p)
  }
  prim.setIndices(prim.getIndices().clone().setArray(new Uint32Array(groups.paint)))
  compactPrimitive(prim)
  console.log(
    'Extracted components',
    Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, g.length / 3])),
  )
}
