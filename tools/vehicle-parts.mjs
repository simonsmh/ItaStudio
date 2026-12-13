import { compactPrimitive, transformPrimitive } from '@gltf-transform/functions'

// Preserve authored UVs, repair mirrored surfaces before baking occlusion,
// and separate the paintable panels from glass and trim.
export async function restoreParts(doc, id) {
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      const material = p.getMaterial()?.getName() || ''
      if (['mustang', 'prius', 'gtr', 'sf90', 'sportage', 'm3-e46'].includes(id)) matchWinding(p)
      if (id === 'peugeot2008' && Number(material.split('__')[1]) <= 15) matchWinding(p)
      if (id === 'lc200' && [1, 3, 4].includes(Number(material.split('__')[1]))) matchWinding(p)
      if (id === 'lc200' && material.startsWith('trim__1__')) {
        // The four tyres share a black material with the roof rails and
        // frame. Only the tyre shells make contact with the ground.
        const tyres = [],
          trim = []
        for (const { min, tri } of connectedParts(p).values()) {
          const group = min[1] < 0.02 ? tyres : trim
          for (const index of tri) group.push(index)
        }
        if (!tyres.length) throw Error('Missing J200 tyres')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['rubber', tyres],
            ['', trim],
          ]),
        )
      }
      if (
        id === 'hongqi-h9' ||
        (id === 'r8' && material.startsWith('rubber__18__')) ||
        (id === 'rx450h' && material.startsWith('paint__2__')) ||
        (id === 'q7' && [0, 19, 26].includes(Number(material.split('__')[1]))) ||
        (id === 'crv' && [34, 24, 33].includes(Number(material.split('__')[1])))
      ) {
        const v = p.getAttribute('NORMAL').getArray()
        const f = p.getIndices().getArray()
        for (let i = 0; i < v.length; i++) v[i] *= -1
        for (let i = 0; i < f.length; i += 3) [f[i + 1], f[i + 2]] = [f[i + 2], f[i + 1]]
      }
      if (id === 'taycan' && material.startsWith('paint__38__')) splitTaycan(doc, mesh, p)
      if (id === 'rx450h' && material.startsWith('paint__2__')) separateTrim(doc, p, id)
      if (id === 'crv' && material.startsWith('paint__13__')) {
        separateTrim(doc, p, id)
        // The number plates are welded into the bumper and tailgate. Give
        // them a fixed white finish, preserving the raised black lettering.
        const insidePlate = (x, y, z) => {
          const front = x < -2.263 && y > 0.25 && y < 0.397 && Math.abs(z) < 0.197
          const back = x > 2.03 && x < 2.076 && y > 0.795 && y < 0.941 && z > -0.211 && z < 0.182
          return front || back
        }
        const xyz = p.getAttribute('POSITION').getArray()
        const index = p.getIndices().getArray()
        const plates = [],
          panels = []
        const within = (i) => insidePlate(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2])
        for (let i = 0; i < index.length; i += 3) {
          const a = index[i],
            b = index[i + 1],
            c = index[i + 2]
          const group = within(a) && within(b) && within(c) ? plates : panels
          group.push(a, b, c)
        }
        if (plates.length < 8000) throw Error('Missing CR-V plates')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['standard', plates],
            ['', panels],
          ]),
        )
      }
      if (id === 'zeekr-7x' && material.startsWith('standard__12__'))
        splitMaterial(doc, mesh, p, (x, y) => (x > 1.5 ? 'rear' : y > 1 ? 'chrome' : 'light'))
      if (id === 'model3-highland' && material.startsWith('standard__18__'))
        splitMaterial(doc, mesh, p, (x) => (x > 1.6 ? 'rear' : ''))
      if (id === 'eqe' && material.startsWith('glass__5__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.69 ? 'lens' : ''))
      if (id === 'e-w212' && material.startsWith('standard__5__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.7 ? 'light' : x > 1.7 ? 'rear' : 'chrome'))
      if (id === 'su7-ultra' && material.startsWith('glass__18__'))
        splitMaterial(doc, mesh, p, (x, y) => (Math.abs(x) > 1.82 && y < 0.95 ? 'lens' : ''))
      if (id === 'haval-dog' && material.startsWith('lens__6__'))
        splitMaterial(doc, mesh, p, (x) => (x > 1.6 ? 'rear' : ''))
      if (id === 'range-sport' && material.startsWith('glass__20__'))
        splitMaterial(doc, mesh, p, (x, y) => (Math.abs(x) > 1.73 && y < 1.24 ? 'lens' : ''))
      // Mirrored right-side instances retain the original face order.
      if (id === 'su7-ultra' && /^(rubber|rim|chrome)__/.test(material)) matchWinding(p)
      if (id === 'e-w212' && material.startsWith('glass__2__'))
        splitMaterial(doc, mesh, p, (x, y) => (x < -1.7 && y < 1 ? 'lens' : ''))
      if (id === 'range-sport' && material.startsWith('trim__12__')) {
        // The L461's black roof merges the surround and spoiler with the
        // seals and crosspiece. Keep the panoramic centre completely clear.
        const surround = [],
          trim = []
        for (const { min, max, tri } of connectedParts(p).values()) {
          const target = min[1] > 1.59 && max[0] - min[0] > 0.1 ? surround : trim
          for (const i of tri) target.push(i)
        }
        if (!surround.length || !trim.length) throw Error('Missing L461 roof surround')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['paint', surround],
            ['', trim],
          ]),
        )
      }
      if (id === 'su7-ultra' && material.startsWith('paint__19__')) {
        // Keep the upright wing endplates and the four flush handles out
        // of the wrap. Group entire CAD islands, never cut through a panel.
        const trim = [],
          body = []
        for (const { min, max, tri } of connectedParts(p).values()) {
          const wing = min[0] > 2.2 && min[1] > 1
          const handle = min[1] > 0.72 && max[1] < 0.8 && Math.abs(min[2]) > 0.9
          const target = wing || handle ? trim : body
          for (const i of tri) target.push(i)
        }
        if (!trim.length || !body.length) throw Error('Missing SU7 exterior details')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['trim', trim],
            ['', body],
          ]),
        )
      }

      if (id === 'db11' && material.startsWith('glass__30__'))
        splitMaterial(doc, mesh, p, (x, y) => (Math.abs(x) > 1.74 && y < 0.93 ? 'lens' : ''))
      if (id === 'mclaren-p1' && material.startsWith('standard__29__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.5 ? 'light' : x > 1.5 ? 'rear' : ''))
      if (id === 'huracan' && material.startsWith('glass__1__'))
        splitMaterial(doc, mesh, p, (x) => (Math.abs(x) > 1.62 ? 'lens' : ''))
      if (id === 'roush' && material.startsWith('glass__6__'))
        splitMaterial(doc, mesh, p, (x) => (Math.abs(x) > 1.78 ? 'lens' : ''))
      if (id === 'legacy-bl') matchWinding(p)
      if (id === 'legacy-bl' && material.startsWith('glass__11__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.8 ? 'lens' : ''))
      if (id === 'legacy-bl' && material.startsWith('chrome__10__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.8 ? 'light' : ''))
      if (id === 'huracan' && material.startsWith('trim__8__')) {
        const trim = [],
          rims = []
        for (const { min, max, tri } of connectedParts(p).values()) {
          const target =
            min[1] > 0.05 && max[1] < 0.72 && Math.abs(min[2]) > 0.88 && max[0] - min[0] > 0.5 ? rims : trim
          for (const i of tri) target.push(i)
        }
        if (!rims.length) throw Error('Missing Huracán rims')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['rim', rims],
            ['', trim],
          ]),
        )
      }
      if (id === 'mclaren-720s' && material.startsWith('trim__0__')) {
        const trim = [],
          roof = []
        for (const { min, max, tri } of connectedParts(p).values()) {
          const target = max[1] > 1.15 ? roof : trim
          for (const i of tri) target.push(i)
        }
        if (!roof.length) throw Error('Missing 720S canopy')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['paint', roof],
            ['', trim],
          ]),
        )
      }
      if (id === 'db11' && material.startsWith('standard__4__'))
        splitMaterial(doc, mesh, p, (x, y, z) => (x > 1.8 && y > 0.7 && Math.abs(z) > 0.52 ? 'rear' : ''))
      if (id === 'roush' && material.startsWith('rubber__18__')) {
        // Only Wheel2A is used. It contains complete wheels, including a
        // roughly 20-inch spoke face inside the sidewall of each tyre.
        splitMaterial(doc, mesh, p, (x, y) => {
          const cx = x < 0 ? -1.416 : 1.282
          return Math.hypot(x - cx, y - 0.35) < 0.268 ? 'rim' : ''
        })
      }
      if (id === 'porsche-918' && material.startsWith('glass__22__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.52 ? 'lens' : ''))

      if (id === 'm3-g80' && material.startsWith('trim__70__')) {
        // This source combines the rear light shells and body trim.
        splitMaterial(doc, mesh, p, (x, y, z) =>
          x > 1.86 && y > 0.785 && y < 0.945 && Math.abs(z) > 0.28 ? 'red' : '',
        )
      }

      if (id === 'xingchen') splitWuling(doc, mesh, p, Number(material.split('__')[1]))
      if (id === 'passat' && [5, 7, 9, 10].includes(Number(material.split('__')[1])))
        mirrorPassatWheels(mesh, p)
      if (id === 'fairlady-z' && material.startsWith('trim__7__')) {
        const roof = [],
          trim = []
        for (const { min, max, tri } of connectedParts(p).values())
          (min[1] > 0.9 && max[1] > 1.33 && max[2] - min[2] > 1.4 ? roof : trim).push(...tri)
        if (!roof.length) throw Error('Missing Z Proto roof')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['paint', roof],
            ['', trim],
          ]),
        )
      }
      if (id === 'corolla' && material.startsWith('trim__1__')) {
        // The E80 bumper and grille are both black in the source. Isolate
        // only the full-width bumper shell below the headlights.
        const bumper = [],
          trim = []
        const pos = p.getAttribute('POSITION').getArray()
        for (const { min, max, tri } of connectedParts(p).values()) {
          if (min[0] > -2.08 || max[0] > -1.48 || max[2] - min[2] < 1.5) {
            trim.push(...tri)
            continue
          }
          for (let i = 0; i < tri.length; i += 3) {
            const a = tri[i],
              b = tri[i + 1],
              c = tri[i + 2]
            const top = Math.max(pos[3 * a + 1], pos[3 * b + 1], pos[3 * c + 1])
            const side = Math.min(
              Math.abs(pos[3 * a + 2]),
              Math.abs(pos[3 * b + 2]),
              Math.abs(pos[3 * c + 2]),
            )
            const outward = top < 0.512 && (side > 0.248 || top < 0.275)
            const group = outward ? bumper : trim
            group.push(a, b, c)
          }
        }
        if (!bumper.length) throw Error('Missing E80 bumper')
        applyGroups(
          doc,
          mesh,
          p,
          new Map([
            ['paint', bumper],
            ['', trim],
          ]),
        )
      }
      if (id === 'models' && material.startsWith('lens__5__'))
        splitMaterial(doc, mesh, p, (x) => (x < 0 ? 'light' : 'rear'))
      if (id === 'gtr' && material.startsWith('glass__3__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.4 ? 'lens' : ''))
      if (id === '190e' && material.startsWith('glass__24__'))
        splitMaterial(doc, mesh, p, (x) => (x < -1.8 ? 'lens' : ''))
      if (id === 'evoque' && material.startsWith('trim__26__'))
        splitMaterial(doc, mesh, p, (_x, y) => (y > 1.4 ? 'paint' : ''))
      if (id === 'peugeot2008' && material.startsWith('trim__29__'))
        splitMaterial(doc, mesh, p, (_x, y) => (y > 1.41 ? 'paint' : ''))
      if (id === 'lc200' && material.startsWith('glass__2__')) {
        // The exporter assigns the window material to a duplicate back
        // face of every panel. Preserve just the windscreen and side glass.
        const panes = []
        for (const { min, max, tri } of connectedParts(p).values()) {
          if (min[1] < 1.2 || max[1] < 1.69 || max[0] - min[0] < 0.16) continue
          const windshield = max[0] < -0.44 && max[2] - min[2] > 1.4
          const doors = min[0] > -0.9 && max[0] < 1.1 && Math.abs(min[2] + max[2]) > 1.4
          if (windshield || doors) for (const i of tri) panes.push(i)
        }
        if (!panes.length) throw Error('Missing J200 glass')
        applyGroups(doc, mesh, p, new Map([['', panes]]))
      }
      if (
        id === 'models' &&
        material.startsWith('paint__1__') &&
        p.getAttribute('POSITION').getMax([])[0] < -2.36
      )
        p.setMaterial(doc.createMaterial('trim__1__Nose'))
      if (
        (id === 'mazda6' && material.startsWith('glass__0__')) ||
        (id === 'a4' && material.startsWith('glass__5__'))
      ) {
        const normals = p.getAttribute('NORMAL').getArray()
        const faces = p.getIndices().getArray()
        const pane = new Set()
        for (const { min, max, tri } of connectedParts(p).values()) {
          const inverted = id === 'a4' ? max[0] < -0.3 || min[0] > 0.3 : max[0] < -0.28
          if (inverted) for (const index of tri) pane.add(index)
        }
        for (const i of pane) for (let j = 0; j < 3; j++) normals[i * 3 + j] *= -1
        for (let i = 0; i < faces.length; i += 3)
          if (pane.has(faces[i])) [faces[i + 1], faces[i + 2]] = [faces[i + 2], faces[i + 1]]
        if (id === 'a4') splitMaterial(doc, mesh, p, (x) => (x < -1.6 ? 'lens' : ''))
      }
    }
  }
}

// The RX paint mesh also contains the back faces of the body trim,
// grille and rims. The CR-V has the same problem on its black front lip.
// After fixing the panel winding, remove just the coincident triangles,
// including across UV boundaries, to keep vinyl off these parts.
function separateTrim(doc, paint, id) {
  const positions = new Map()
  const panels = new Map()
  function visit(p, callback) {
    const xyz = p.getAttribute('POSITION').getArray()
    const ids = new Uint32Array(xyz.length / 3)
    for (let i = 0; i < xyz.length; i += 3) {
      const key = [xyz[i], xyz[i + 1], xyz[i + 2]].map((v) => Math.round(v * 1e5)).join('/')
      if (!positions.has(key)) positions.set(key, positions.size + 1)
      ids[i / 3] = positions.get(key)
    }
    const index = p.getIndices().getArray()
    for (let i = 0; i < index.length; i += 3) {
      const a = ids[index[i]],
        b = ids[index[i + 1]],
        c = ids[index[i + 2]]
      const low = Math.min(a, b, c),
        high = Math.max(a, b, c)
      callback([low, a + b + c - low - high, high].join('/'), i)
    }
  }
  const indices = paint.getIndices().getArray()
  const remove = new Set()
  visit(paint, (key, i) => panels.set(key, i))
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const other of mesh.listPrimitives()) {
      if (other === paint) continue
      if (id === 'crv' && !other.getMaterial().getName().startsWith('dark__24__')) continue
      visit(other, (key) => {
        if (panels.has(key)) remove.add(panels.get(key))
      })
    }
  }
  const kept = []
  for (let i = 0; i < indices.length; i += 3) {
    if (!remove.has(i)) kept.push(indices[i], indices[i + 1], indices[i + 2])
  }
  if (id === 'rx450h' && (remove.size < 32000 || kept.length < 90000))
    throw Error('Unexpected RX trim geometry')
  if (id === 'crv' && (remove.size < 350 || kept.length < 50000))
    throw Error('Unexpected CR-V lip geometry')
  paint.setIndices(paint.getIndices().clone().setArray(new Uint32Array(kept)))
  compactPrimitive(paint)
}

// The Passat Variant exhibit has tyres, wheel centres and spokes on one
// side only. Mirror just those connected components across its centreline.
function mirrorPassatWheels(mesh, primitive) {
  const pos = primitive.getAttribute('POSITION').getArray()
  const triangles = []
  for (const { min, max, tri } of connectedParts(primitive).values()) {
    if (max[2] > -0.6 || min[1] > 0.68) continue
    const axle = min[0] < 0 ? -1.514 : 1.285
    if (tri.every((i) => Math.hypot(pos[3 * i] - axle, pos[3 * i + 1] - 0.343) < 0.353))
      for (const i of tri) triangles.push(i)
  }
  if (!triangles.length) throw Error('Missing Passat wheel components')
  const wheel = primitive.clone()
  wheel.setIndices(primitive.getIndices().clone().setArray(new Uint32Array(triangles)))
  compactPrimitive(wheel)
  transformPrimitive(wheel, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1])
  mesh.addPrimitive(wheel)
}

// Some mirrored instances carry correct outward normals but reversed
// indices. Match winding per triangle, including on a single merged wheel
// mesh that contains a left/right pair. Keep normals, UVs and vertex order.
function matchWinding(primitive) {
  const xyz = primitive.getAttribute('POSITION').getArray()
  const n = primitive.getAttribute('NORMAL').getArray()
  const faces = primitive.getIndices().getArray()
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i] * 3,
      b = faces[i + 1] * 3,
      c = faces[i + 2] * 3
    const ax = xyz[b] - xyz[a],
      ay = xyz[b + 1] - xyz[a + 1],
      az = xyz[b + 2] - xyz[a + 2]
    const bx = xyz[c] - xyz[a],
      by = xyz[c + 1] - xyz[a + 1],
      bz = xyz[c + 2] - xyz[a + 2]
    const dot =
      (ay * bz - az * by) * (n[a] + n[b] + n[c]) +
      (az * bx - ax * bz) * (n[a + 1] + n[b + 1] + n[c + 1]) +
      (ax * by - ay * bx) * (n[a + 2] + n[b + 2] + n[c + 2])
    if (dot < 0) [faces[i + 1], faces[i + 2]] = [faces[i + 2], faces[i + 1]]
  }
}

// Some source materials are shared between the front and rear optics.
// Separate those triangles without changing any of their vertex attributes.
function splitMaterial(doc, mesh, prim, choose) {
  const pos = prim.getAttribute('POSITION').getArray()
  const indices = prim.getIndices().getArray()
  const groups = new Map()
  for (let i = 0; i < indices.length; i += 3) {
    const at = indices[i] * 3
    const key = choose(pos[at], pos[at + 1], pos[at + 2])
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(indices[i], indices[i + 1], indices[i + 2])
  }
  applyGroups(doc, mesh, prim, groups)
}

function applyGroups(doc, mesh, prim, groups) {
  for (const [key, triangles] of groups) {
    const p = prim.clone()
    p.setIndices(prim.getIndices().clone().setArray(new Uint32Array(triangles)))
    if (key)
      p.setMaterial(
        doc.createMaterial(key + '__' + prim.getMaterial().getName().split('__')[1] + '__Separated'),
      )
    compactPrimitive(p)
    mesh.addPrimitive(p)
  }
  mesh.removePrimitive(prim)
  prim.dispose()
}

// 五菱星辰. The body panels are isolated in source mesh #5. Separate
// nonpainted pieces from the original chrome, lower trim and window meshes.
function splitWuling(doc, mesh, prim, source) {
  if (source === 1 || source === 5) return
  const groups = new Map()
  for (const { min, max, tri } of connectedParts(prim).values()) {
    const [x, y, z] = min,
      [u, v, w] = max
    let role = ''
    if (source === 0) {
      if (y < 0.02) role = 'rubber'
      else if (x > 1.9) role = 'rear'
      else role = 'chrome'
    } else if (source === 2) {
      if (u < -0.65 && v > 1 && w - z > 0.07) role = 'trim'
      if (x > 2 && y > 1.1) role = 'rear'
    } else if (source === 3) {
      if (u < -1.6) role = 'lens'
      else if (x > 1.8) role = 'red'
      else if (y > 1.6 && u - x > 1.5 && w - z < 0.12) role = 'chrome'
      else if (y > 1.55 && w - z > 1 && u - x > 1.9) role = 'paint'
      else if (y > 1.6 && w - z > 0.6) role = 'dark'
    } else if (source === 4) {
      if (y < 1) role = 'dark'
    } else if (source === 6) {
      if (x > 1.7 && y > 0.9) role = 'rear'
      else if (u < -2 && y > 0.6 && v - y < 0.3) role = 'trim'
      else if (u < -2 && y > 0.4 && v - y < 0.03) role = 'chrome'
    } else if (source === 7) {
      if (u < -1.65 && y > 0.7) role = tri.length >= 4200 ? 'trim' : 'light'
      else if (v < 0.7 && Math.abs((x + u) / 2) < 1.65) {
        if (y > 0.21 && u - x > 0.1 && x > 0 && u > 1.5) role = 'brake'
        else if (y > 0.21 && u - x > 0.1 && x < -1.48) role = 'brake'
        else role = 'rim'
      }
    } else if (source === 8 && y > 1.23) role = 'glass'
    if (!groups.has(role)) groups.set(role, [])
    groups.get(role).push(...tri)
  }
  applyGroups(doc, mesh, prim, groups)
}

export function connectedParts(prim) {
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
  return components
}

function splitTaycan(doc, mesh, prim) {
  const components = connectedParts(prim)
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
