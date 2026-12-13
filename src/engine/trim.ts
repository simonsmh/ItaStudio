import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Separate accessory geometry is excluded from both the livery shader and the picking mask.
function graphic(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const surface = document.createElement('canvas')
  surface.width = w
  surface.height = h
  const ctx = surface.getContext('2d', { willReadFrequently: true })!
  draw(ctx)
  const map = new T.CanvasTexture(surface)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}
export function plateMaterial() {
  const badge = graphic(1024, 300, (c) => {
    c.fillStyle = '#12111a'
    c.fillRect(0, 0, 1024, 300)
    c.strokeStyle = '#605c6c'
    c.lineWidth = 4
    c.beginPath()
    c.roundRect(7, 7, 1010, 286, 20)
    c.stroke()
    c.fillStyle = '#f7f5ff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'italic 900 134px "Inter Variable", Arial, sans-serif'
    c.fillText('ItaStudio', 584, 157, 660)
    c.fillStyle = '#a969ff'
    c.fill(new Path2D('M92 216L176 98 236 82 150 199Z M165 216L249 98 309 82 223 199Z'))
  })
  return new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.16, map: badge })
}
export function model3Trim() {
  const group = new T.Group()
  const paint = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  group.add(projectorCells())
  const plate = new T.Group()
  const dark = paint(0x18171f, 0.59, 0.26)
  const steel = paint(0xaaaabd, 0.88, 0.17)
  const placard = new T.Mesh(new T.PlaneGeometry(0.465, 0.137), plateMaterial())
  placard.position.z = 0.013
  plate.add(new T.Mesh(new RoundedBoxGeometry(0.483, 0.153, 0.024, 3, 0.01), dark), placard)
  for (const x of [-0.208, 0.208])
    for (const y of [-0.049, 0.049]) {
      const screw = new T.Mesh(new T.SphereGeometry(0.0048, 10, 7), steel)
      screw.position.set(x, y, 0.013)
      plate.add(screw)
    }
  plate.position.set(2.283, 0.716, 0)
  plate.rotation.set(0, Math.PI / 2, 0.284, 'ZXY')
  group.add(plate)
  const logo = graphic(256, 256, (c) => {
    const bg = c.createLinearGradient(35, 0, 215, 255)
    bg.addColorStop(0, '#696674')
    bg.addColorStop(0.5, '#282834')
    bg.addColorStop(1, '#0a0817')
    c.fillStyle = bg
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#fff'
    c.fill(
      new Path2D(
        'M35 62Q128 28 221 62L217 74Q128 43 39 74Z M128 219L108 88Q78 87 69 101L43 80Q72 69 110 68L128 87 146 68Q184 69 213 80L187 101Q178 87 148 88Z',
      ),
    )
  })
  const centers = new T.MeshStandardMaterial({ map: logo, roughness: 0.31, metalness: 0.26 })
  const edge = paint(0xb9a5c7, 0.76, 0.145)
  const sidewallMesh = sidewall()
  const rotor = brakeRotors()
  const hubGeo = new T.CircleGeometry(0.034, 54)
  const lip = new T.TorusGeometry(0.255, 0.00245, 7, 165)
  const bolt = new T.CylinderGeometry(0.008, 0.0087, 0.0065, 6).rotateX(Math.PI / 2)
  const socket = new T.CylinderGeometry(0.0128, 0.011, 0.004, 26).rotateX(Math.PI / 2)
  const nuts = paint(0x85899a, 0.77, 0.225)
  const hubLip = new T.TorusGeometry(0.034, 0.0017, 6, 48)
  for (const [x, side, hub] of [
    [-1.55964, 0.906, 0.891],
    [1.3053, 0.938, 0.9235],
  ]) {
    for (const sign of [-1, 1]) {
      const wheel = new T.Group()
      wheel.position.set(x, 0.333, 0)
      wheel.rotation.y = sign < 0 ? Math.PI : 0
      for (const [geometry, mat, distance] of [
        [hubGeo, centers, hub],
        [hubLip, steel, hub],
        [lip, edge, side],
      ] as const) {
        const item = new T.Mesh(geometry, mat)
        item.position.z = distance
        wheel.add(item)
      }
      const wall = sidewallMesh.clone()
      wall.position.z = side
      const disc = rotor.clone()
      disc.position.z = x < 0 ? 0.8043 : 0.8327
      wheel.add(wall, disc)
      for (let i = 0; i < 5; i++) {
        const az = i * Math.PI * 0.4 + 0.31
        const stud = new T.Mesh(bolt, nuts)
        const recess = new T.Mesh(socket, dark)
        stud.position.set(0.0572 * Math.cos(az), 0.0572 * Math.sin(az), hub + 0.005)
        stud.rotation.z = az
        recess.position.copy(stud.position)
        recess.position.z -= 0.0038
        wheel.add(recess, stud)
      }
      group.add(wheel)
    }
  }
  return group
}

// One curved strip per tyre. The sidewall follows the measured crown of the
// rubber mesh instead of using a decal in front of the entire wheel.
function sidewall() {
  const map = graphic(1536, 1536, (c) => {
    c.translate(768, 768)
    c.fillStyle = '#1f1e24'
    c.fillRect(-768, -768, 1536, 1536)
    for (const r of [662, 671, 676, 727, 733, 752, 757]) {
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.lineWidth = 2
      c.strokeStyle = '#323039'
      c.stroke()
    }
    for (let i = 0; i < 240; i++) {
      c.rotate(Math.PI / 120)
      c.fillStyle = i % 2 ? '#131418' : '#17171b'
      c.fillRect(-2, -767, 5, i % 3 === 0 ? 27 : 20)
    }
    for (const [angle, text, size] of [
      [0, 'PILOT   •   EV', 36],
      [Math.PI * 0.48, '235/35  R20   92Y', 26],
      [Math.PI, 'SPORT   XL', 34],
      [Math.PI * 1.51, 'RADIAL   TUBELESS', 24],
    ] as const) {
      c.save()
      c.font = 'italic 900 ' + size + 'px Arial,sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const step = (size * 0.85) / 700
      c.rotate(angle - 0.5 * step * (text.length - 1))
      for (const x of text) {
        c.fillStyle = '#0c0c10'
        c.fillText(x, -1, -698)
        c.fillStyle = '#504d54'
        c.fillText(x, 0, -701)
        c.fillStyle = '#35353e'
        c.fillText(x, 0, -700)
        c.rotate(step)
      }
      c.restore()
    }
  })
  const geo = new T.RingGeometry(0.261, 0.306, 220, 10)
  const p = geo.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const radius = Math.hypot(p.getX(i), p.getY(i))
    const shoulder = Math.max(0, radius - 0.28)
    p.setZ(i, -0.00355 - shoulder * 0.15 - 0.006 * Math.max(0, radius - 0.295) * 18)
  }
  geo.computeVertexNormals()
  const material = new T.MeshStandardMaterial({ map, roughness: 0.58, metalness: 0.04, emissive: 0x131217 })
  return new T.Mesh(geo, material)
}

// Curved LED channel with individual polished vanes and projector optics.
// Coordinates are measured along the lamp diagonal inside each lens envelope.
function projectorCells() {
  const housing = new T.MeshStandardMaterial({ color: 0x121621, metalness: 0.53, roughness: 0.25 })
  const bezel = new T.MeshStandardMaterial({ color: 0x93aaca, metalness: 0.92, roughness: 0.14 })
  const optic = new T.MeshStandardMaterial({
    color: 0x1c2a44,
    metalness: 0.71,
    roughness: 0.115,
    emissive: 0x819dca,
  })
  optic.name = 'itastudio-optic'
  const edge = new T.MeshStandardMaterial({
    color: 0xa0b3de,
    metalness: 0.74,
    roughness: 0.18,
    emissive: 0x7a9fca,
  })
  edge.name = 'itastudio-projector'
  const parts = new Map<T.Material, T.BufferGeometry[]>()
  const box = new T.BoxGeometry(1, 1, 1).toNonIndexed()
  const bulb = new T.SphereGeometry(0.5, 20, 12).toNonIndexed()
  const rim = new T.TorusGeometry(0.46, 0.04, 8, 26).toNonIndexed()
  const cowl = new T.CylinderGeometry(0.43, 0.49, 1, 26).rotateX(Math.PI / 2).toNonIndexed()
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const lens = i < 2,
        s = i === 0 ? 0.22 : i === 1 ? 0.267 : 0.302 + (i - 2) * 0.0167
      const t = (s - 0.205) / 0.21,
        h = 0.647 + 0.012 * t + 0.019 * t * t,
        d = 0.043 + 0.019 * t + 0.014 * Math.sin(t * Math.PI)
      const center = new T.Vector3(0.78 * s - 2.19 - 0.6258 * d, h, (0.6258 * s + 0.453 + 0.78 * d) * sign)
      const normal = new T.Vector3(-0.82 + 0.14 * t, 0.33, (0.53 + 0.19 * t) * sign).normalize()
      const slope = new T.Vector3(0.78, (0.012 + 0.038 * t) / 0.21, 0.6258 * sign)
      const v = new T.Vector3().crossVectors(normal, slope).multiplyScalar(sign).normalize()
      const u = new T.Vector3().crossVectors(v, normal).normalize()
      const transform = new T.Matrix4().makeBasis(u, v, normal).setPosition(center)
      function cell(
        shape: T.BufferGeometry,
        mat: T.Material,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        depth: number,
        tilt = 0,
      ) {
        const part = shape
          .clone()
          .scale(w, h, depth)
          .rotateZ(tilt * sign)
          .translate(x * sign, y, z)
          .applyMatrix4(transform)
        const group = parts.get(mat) ?? []
        group.push(part)
        parts.set(mat, group)
      }
      const height = 0.027 + 0.009 * Math.sin(t * Math.PI)
      if (lens) {
        const r = i === 0 ? 0.029 : 0.034
        cell(cowl, housing, 0, 0, -0.003, 0.045, r * 1.1, 0.022)
        cell(rim, bezel, 0, 0, 0.007, 0.039, r, 0.038)
        cell(bulb, optic, 0, 0, 0.006, 0.036, r * 0.92, 0.016)
        cell(bulb, edge, 0.003, 0.005, 0.013, 0.01, 0.0024, 0.001, 0.18)
      } else {
        cell(box, housing, 0, 0, -0.004, 0.017, height, 0.01)
        cell(box, bezel, 0, 0, 0.005, 0.004, height, 0.009, -0.21)
        cell(box, edge, 0.001, -0.002, 0.009, 0.00145, height * 0.71, 0.001, -0.21)
        cell(box, optic, -0.0055, 0, 0.004, 0.0085, height * 0.82, 0.002, -0.21)
      }
    }
  }
  for (const geo of [box, bulb, rim, cowl]) geo.dispose()
  const group = new T.Group()
  for (const [mat, pieces] of parts) {
    const g = mergeGeometries(pieces)
    group.add(new T.Mesh(g, mat))
    for (const geo of pieces) geo.dispose()
  }
  return group
}

// Concentric machining and paired ventilation ports on the rotor faces.
function brakeRotors() {
  const map = graphic(1024, 1024, (c) => {
    c.translate(512, 512)
    c.fillStyle = '#737382'
    c.fillRect(-512, -512, 1024, 1024)
    for (let i = 238; i < 513; i++) {
      const g = 87 + Math.round(15 * Math.sin(i * 2.15) + 6 * Math.cos(i * 0.35))
      c.strokeStyle = 'rgb(' + g + ',' + g + ',' + (g + 6) + ')'
      c.lineWidth = 1.15
      c.beginPath()
      c.arc(0, 0, i, 0, Math.PI * 2)
      c.stroke()
    }
    for (let i = 0; i < 36; i++) {
      c.rotate(Math.PI / 18)
      for (const r of i % 2 ? [343, 422, 481] : [380, 461]) {
        const x = (r - 418) * 0.41
        c.beginPath()
        c.arc(x, r + 2, 8, 0, Math.PI * 2)
        c.fillStyle = '#a1a1a8'
        c.fill()
        c.beginPath()
        c.arc(x, r, 7, 0, Math.PI * 2)
        c.fillStyle = '#181820'
        c.fill()
      }
    }
  })
  return new T.Mesh(
    new T.RingGeometry(0.11, 0.182, 112),
    new T.MeshStandardMaterial({ map, roughness: 0.36, metalness: 0.59 }),
  )
}
