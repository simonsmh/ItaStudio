import * as T from 'three'
import { randomSource } from '../city/style'
import type { UV } from '../city/atlas'

export type VenueID = 'garage' | 'showroom' | 'pits'
type Ctx = CanvasRenderingContext2D
const side = 2048
const cell = (x: number, y: number, w: number, h: number, pad = 3): UV => [
  (x + pad) / side,
  1 - (y + h - pad) / side,
  (x + w - pad) / side,
  1 - (y + pad) / side,
]
export const slab = cell(0, 0, 512, 512),
  floor = cell(512, 0, 512, 512),
  fins = cell(1024, 0, 512, 512)
export const panel = cell(1536, 0, 512, 512),
  hazard = cell(0, 512, 512, 256),
  mesh = cell(512, 512, 512, 512)
export const wash = cell(1024, 512, 512, 512),
  feature = cell(1536, 512, 512, 512)
export const motif = cell(192, 768, 320, 256)
export const sign = (i: number) => cell((i % 4) * 512, 1024 + (i >> 2) * 128, 512, 128)
export const badge = (i: number) => cell((i % 8) * 256, 1536 + (i >> 3) * 256, 256, 256)
export const ink = 0x101921,
  steel = 0x596570,
  aluminium = 0xbdc7cf
export const zones = [0x16b6a4, 0xff9b37, 0x4b9ae5, 0xf35442, 0x2fb78a, 0xfc8e2c, 0x338fca, 0xe9584c]
export const teams = [0xf13b35, 0xff8212, 0x18c0b0, 0x0e7acf, 0xcddc56, 0xe44564, 0x9673fb, 0xffbd24]
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')

function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  w: number,
  align: CanvasTextAlign = 'left',
  weight = 700,
) {
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'middle'
  c.font = weight + ' ' + size + 'px "Arial Narrow",Arial,"Noto Sans CJK SC","Microsoft YaHei",sans-serif'
  c.fillText(s, x, y, w)
}
function rect(c: Ctx, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function line(c: Ctx, color: string, width: number, ...p: number[]) {
  c.beginPath()
  c.lineWidth = width
  c.strokeStyle = color
  c.moveTo(p[0], p[1])
  for (let k = 2; k < p.length; k += 2) c.lineTo(p[k], p[k + 1])
  c.stroke()
}
function scale(c: Ctx, x: number, y: number, w: number, h: number, paint: () => void) {
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.rect(0, 0, w, h)
  c.clip()
  paint()
  c.restore()
}

// The top half stores tiled physical finishes. All architectural microdetail
// is baked here, so mobile, WebGL and the CPU renderer sample identical maps.
function surfaces(c: Ctx, id: VenueID) {
  const random = randomSource(4180)
  const room = id === 'showroom',
    garage = id === 'garage'
  for (let tile = 0; tile < 2; tile++) {
    const data = c.createImageData(512, 512)
    const marble = room && tile === 0
    const stone = new Float32Array(33 * 33).map(() => random() * 2 - 1)
    const noise = (x: number, y: number) => {
      const a = Math.floor(x),
        b = Math.floor(y),
        s = x - a,
        t = y - b
      return (
        (1 - t) * ((1 - s) * stone[a + 33 * b] + s * stone[a + 1 + 33 * b]) +
        t * ((1 - s) * stone[a + 33 * (b + 1)] + s * stone[a + 1 + 33 * (b + 1)])
      )
    }
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const k = (y * 512 + x) * 4
        const fine = noise(x / 16, y / 16),
          broad = noise(x / 84, y / 75)
        const light =
          tile === 1
            ? 1 - 0.23 * Math.abs(x / 256 - 1) ** 3 - 0.14 * Math.abs(y / 256 - 1) ** 4
            : 1 - 0.31 * Math.pow(Math.abs(y / 256 - 1), 5)
        const pore = random() < 0.004 ? -48 : 0
        let v =
          (room ? 222 : garage ? 199 : 186) +
          broad * 13 +
          fine * 6 +
          (random() - 0.5) * (room ? 10 : 42) +
          pore
        if (marble) {
          const vein = Math.sin(0.029 * x + 0.018 * y + broad * 1.72 + fine * 0.13)
          v -= 26 * Math.exp(-Math.abs(vein) * 24) + 7 * vein
        }
        data.data[k] = v * light
        data.data[k + 1] = (v - (room ? 6 : 0)) * light
        data.data[k + 2] = (v - (room ? 13 : -1)) * light
        data.data[k + 3] = 255
      }
    }
    c.putImageData(data, 512 * tile, 0)
    scale(c, tile * 512, 0, 512, 512, () => {
      if (!tile && !room) {
        for (const x of [68, 444])
          for (const y of [61, 254, 451]) {
            c.fillStyle = '#747a7a'
            c.beginPath()
            c.arc(x, y, 4.4, 0, 7)
            c.fill()
            rect(c, '#ecece8', x - 2, y + 4, 5, 1)
          }
      }
      for (let i = 0; i < 70; i++) {
        const x = random() * 512,
          y = random() * 512
        line(
          c,
          room ? '#5b534609' : '#1629330e',
          0.25 + random() * 1.6,
          x,
          y,
          x + (tile ? 100 : 2),
          y + (tile ? 4 : 40) * random(),
        )
      }
      c.strokeStyle = room ? '#897d70' : '#646465'
      c.lineWidth = 2
      c.strokeRect(3.4, 3.4, 505, 505)
    })
  }
  // Extruded timber ribs for the gallery, aluminium roller doors elsewhere.
  scale(c, 1024, 0, 512, 512, () => {
    rect(c, '#242831', 0, 0, 512, 512)
    for (let i = 0; i < 32; i++) {
      if (room) {
        const x = 16 * i
        const g = c.createLinearGradient(x, 0, x + 14, 0)
        g.addColorStop(0, '#83603a')
        g.addColorStop(0.27, '#dcb88c')
        g.addColorStop(1, '#af7952')
        c.fillStyle = g
        c.fillRect(x, 0, 13, 512)
        for (let k = 0; k < 26; k++)
          rect(c, '#47210e1a', x + random() * 12, random() * 512, 1, random() * 174)
      } else {
        const y = i * 16
        const g = c.createLinearGradient(0, y, 0, y + 16)
        g.addColorStop(0, '#3d444c')
        g.addColorStop(0.12, '#a2acb7')
        g.addColorStop(0.26, '#c7ced4')
        g.addColorStop(0.9, '#8e959e')
        c.fillStyle = g
        c.fillRect(0, y, 512, 14)
      }
    }
  })
  // Backlit panels use broad pools, falloff and dark contact at their base.
  scale(c, 1536, 0, 512, 512, () => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    for (const [s, col] of [
      [0, '#393e45'],
      [0.065, '#b7bfc4'],
      [0.16, '#e4e9e9'],
      [0.78, '#8d9297'],
      [0.94, '#696f77'],
      [1, '#25262c'],
    ] as const)
      g.addColorStop(s, col)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 4000; i++) rect(c, '#3b414407', random() * 512, random() * 512, random() * 6, 1)
  })
  scale(c, 0, 512, 512, 256, () => {
    rect(c, '#f7b328', 0, 0, 512, 256)
    for (let i = -3; i <= 6; i++) line(c, '#11181d', 50, 110 * i, -10, 110 * i + 144, 266)
  })
  // Batch's white sample is fixed at (1/24,1-1152/2816) in normalized UVs.
  rect(c, '#fff', 0, 768, 512, 256)
  // A route-specific stamp fits next to the shared white texel. Lettering
  // and furniture details remain upright even when the other wall is mirrored.
  scale(c, 192, 768, 320, 256, () => {
    if (garage) {
      rect(c, '#18292a', 0, 0, 320, 256)
      text(c, 'P', 21, 87, 162, '#d7f4e4', 134)
      text(c, '入口  /  IN', 28, 193, 24, '#98eedc', 131)
      for (let k = 0; k < 3; k++) {
        const x = 159 + k * 45
        line(c, k === 2 ? '#a1ffe0' : '#37bca3', 15, x, 42, x + 47, 126, x, 213)
      }
    } else if (room) {
      rect(c, '#1b2b2a', 0, 0, 320, 256)
      const gold = c.createLinearGradient(26, 46, 294, 187)
      gold.addColorStop(0, '#f7e6cc')
      gold.addColorStop(0.41, '#b4905b')
      gold.addColorStop(0.75, '#fff0d0')
      gold.addColorStop(1, '#d3ae76')
      c.strokeStyle = gold
      c.lineWidth = 4
      for (let k = 0; k < 5; k++) {
        const d = k * 7.8
        c.beginPath()
        c.moveTo(46 + d, 173)
        c.bezierCurveTo(98 + d, 163, 118, 29 + d, 164, 30 + d)
        c.bezierCurveTo(202, 30 + d, 225 - d, 159, 275 - d, 173)
        c.stroke()
      }
      text(c, 'F  O  R  M  A', 160, 211, 24, '#fde3bb', 239, 'center', 500)
    } else {
      rect(c, '#181a1e', 0, 0, 320, 256)
      // A row of molded grandstand seats. Only nearby terrace steps need
      // real thickness. The ribbed shells are baked into this strip.
      for (let j = 0; j < 4; j++) {
        const start = j * 80 + 2
        const g = c.createLinearGradient(start, 0, start + 76, 0)
        g.addColorStop(0, '#4f5559')
        g.addColorStop(0.12, '#d6d8d9')
        g.addColorStop(0.32, '#858687')
        g.addColorStop(0.7, '#a7acaf')
        g.addColorStop(0.89, '#eff3f6')
        g.addColorStop(1, '#8b8989')
        c.fillStyle = g
        c.beginPath()
        c.roundRect(start, 9, 76, 222, [14, 14, 6, 6])
        c.fill()
        rect(c, '#0e15226e', start, 146, 76, 86)
        rect(c, '#c2c6cf', start + 6, 212, 64, 11)
        rect(c, '#e6e7e8', start + 13, 11, 53, 7)
        rect(c, '#1b1b22', start + 22, 40, 32, 15)
      }
    }
  })
  scale(c, 512, 512, 512, 512, () => {
    rect(c, '#414952', 0, 0, 512, 512)
    for (let j = 0; j < 32; j++)
      for (let i = 0; i < 32; i++) {
        const x = 16 * i + (j % 2) * 8,
          y = 16 * j
        rect(c, '#737e82', x, y + 2, 12, 8)
        rect(c, '#171d24', x, y, 12, 8)
      }
  })
  scale(c, 1024, 512, 512, 512, () => {
    const g = c.createRadialGradient(256, 68, 0, 256, 68, 505)
    g.addColorStop(0, '#fffffa')
    g.addColorStop(0.39, '#c7c4be')
    g.addColorStop(0.77, '#6c7076')
    g.addColorStop(1, '#292d32')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 6; i++) rect(c, '#14181737', i * 102, 0, 1.8, 512)
  })
}
const white = '#f5f9f9',
  dark = '#10191f',
  gold = '#e6bd7f'
const wayfinding = {
  garage: [
    ['出口    EXIT    ↑', '东区   EAST  /  01–16'],
    ['电梯厅   LIFT', 'B2     ■     LOBBY'],
    ['充电站  EV', 'FAST   CHARGE   02'],
    ['限高  3.6 m', 'CLEARANCE'],
    ['停车缴费', 'PARKING    PAY'],
    ['安全出口  →', 'EXIT     120 m'],
    ['设备间', 'SERVICE  ONLY'],
    ['慢行   10', 'PEDESTRIANS'],
  ],
  showroom: [
    ['FORMA', 'G A L L E R Y     O F     M O T I O N'],
    ['曲线  与  光', 'SHAPE   AND   LIGHT'],
    ['COLOUR', 'MATERIAL   LIBRARY'],
    ['ATELIER', 'C R A F T   A N D   F I N I S H'],
    ['交付中心', 'DELIVERY   LOUNGE'],
    ['DESIGN', 'C O L L E C T I O N     2 6'],
    ['轮迹', 'MOTION   STUDIES'],
    ['CAFÉ', 'M E Z Z A N I N E'],
  ],
  pits: [
    ['PIT   LANE', 'SPEED  LIMIT    60  KM/H'],
    ['RACE CONTROL', '赛道指挥中心'],
    ['PIT   EXIT   ↑', '出站    60  KM/H'],
    ['BOX    BOX', 'SERVICE   CREW'],
    ['TYRE   CENTRE', '轮胎服务区'],
    ['TEAM  RADIO', 'PIT   WALL'],
    ['GRANDSTAND', '看台    ENTRY'],
    ['CIRCUIT', 'M O T O R S P O R T'],
  ],
}
function labels(c: Ctx, id: VenueID) {
  const room = id === 'showroom',
    garage = id === 'garage'
  for (let i = 0; i < 16; i++) {
    scale(c, (i % 4) * 512, 1024 + Math.floor(i / 4) * 128, 512, 128, () => {
      if (i < 8) {
        const exit = garage && (i === 0 || i === 5)
        rect(c, exit ? '#047457' : room ? '#262321' : dark, 0, 0, 512, 128)
        const [title, subtitle] = wayfinding[id][i]
        text(c, title, 256, 47, room ? 50 : 56, room ? gold : white, 457, 'center', room ? 500 : 800)
        text(c, subtitle, 256, 99, room ? 19 : 22, room ? '#d4c8b3' : '#9ab1c0', 452, 'center', 500)
      } else {
        const j = i - 8
        const accent = room ? gold : hex((garage ? zones : teams)[j])
        rect(c, room ? '#221f1d' : '#11191d', 0, 0, 512, 128)
        rect(c, accent, 6, 6, 17, 116)
        if (garage) {
          text(c, 'B2', 52, 64, 108, accent, 150)
          text(c, String.fromCharCode(65 + j) + ' 区', 245, 44, 51, white, 210)
          text(c, 'PARKING     01 — 16', 245, 94, 20, '#ced7d7', 205)
        } else if (room) {
          text(c, '0' + (j + 1), 41, 62, 84, gold, 123)
          text(
            c,
            ['SILK', 'TITANIUM', 'IVORY', 'AMBER', 'CARBON', 'JADE', 'PEARL', 'OXIDE'][j],
            190,
            50,
            40,
            white,
            300,
            'left',
            400,
          )
          text(c, 'M A T E R I A L    S T U D Y', 190, 97, 16, '#beb1a6', 290)
        } else {
          text(
            c,
            ['APEX', 'ORBIT', 'VECTOR', 'NORTH', 'DELTA', 'NOVA', 'PULSE', 'AERO'][j],
            43,
            61,
            76,
            white,
            326,
          )
          for (let k = 0; k < 3; k++) line(c, accent, 16, 393 + k * 30, 104, 426 + k * 30, 24)
        }
      }
    })
  }
  for (let i = 0; i < 16; i++)
    scale(c, (i % 8) * 256, 1536 + Math.floor(i / 8) * 256, 256, 256, () => {
      rect(c, room ? '#221f1d' : dark, 0, 0, 256, 256)
      if (i < 10) text(c, String(i), 128, 139, 228, room ? gold : white, 216, 'center', 800)
      if (i === 10) {
        c.fillStyle = white
        c.beginPath()
        c.arc(128, 128, 120, 0, 7)
        c.fill()
        c.strokeStyle = '#e9332e'
        c.lineWidth = 20
        c.beginPath()
        c.arc(128, 128, 108, 0, 7)
        c.stroke()
        text(c, garage ? '10' : '60', 128, 137, 125, dark, 165, 'center', 800)
      } else if (i === 11) {
        rect(c, '#d4312e', 0, 0, 256, 256)
        c.strokeStyle = white
        c.lineWidth = 8
        c.strokeRect(15, 16, 226, 225)
        for (let j = 0; j < 3; j++) {
          c.beginPath()
          c.arc(128, 114, 30 + 18 * j, 0, 6.05)
          c.stroke()
        }
        text(c, '消火栓', 128, 212, 24, white, 188, 'center')
      } else if (i === 12) {
        rect(c, '#087c69', 0, 0, 256, 256)
        line(c, white, 15, 61, 209, 61, 51, 148, 51, 148, 209)
        line(c, white, 13, 147, 81, 182, 105, 182, 167, 198, 167, 198, 85)
        line(c, white, 11, 119, 79, 90, 130, 119, 130, 87, 185)
      } else if (i === 13) {
        rect(c, '#141e26', 0, 0, 256, 256)
        text(c, '86%', 25, 57, 52, '#88e9bd', 205)
        for (let j = 0; j < 9; j++) rect(c, j < 8 ? '#55e8c5' : '#475d61', 28 + j * 22, 99, 17, 37)
        text(c, 'DC   /   120 kW', 26, 174, 24, white, 205)
        rect(c, '#56848c', 26, 218, 196, 3)
      } else if (i === 14) {
        for (let j = 0; j < 6; j++)
          for (let k = j % 2; k < 6; k += 2) rect(c, white, k * 42.7, j * 42.7, 43, 43)
      } else if (i === 15) {
        c.fillStyle = '#05090c'
        c.fillRect(0, 0, 256, 256)
        for (let j = 0; j < 5; j++) rect(c, '#41505e', 8, 23 + j * 49, 240, 4)
        for (let j = 0; j < 36; j++) rect(c, '#26333e', 6 + 7 * j, 0, 2, 256)
      }
    })
}

function illustration(c: Ctx, id: VenueID) {
  scale(c, 1536, 512, 512, 512, () => {
    rect(c, '#111a20', 0, 0, 512, 512)
    if (id === 'garage') {
      rect(c, '#e8ecec', 0, 0, 512, 512)
      text(c, 'B2', 23, 201, 270, '#131d22', 455, 'left', 900)
      rect(c, '#121d21', 28, 334, 450, 8)
      text(c, '地下停车场', 31, 391, 42, '#172328', 404)
      text(c, 'P A R K I N G     L E V E L', 31, 452, 24, '#263339', 415)
    } else if (id === 'showroom') {
      // Architectural drafting study for the gallery, drawn in the same
      // coordinates as the plotter's registration marks.
      const g = c.createLinearGradient(0, 0, 512, 512)
      g.addColorStop(0, '#091716')
      g.addColorStop(0.6, '#314343')
      g.addColorStop(1, '#101d19')
      c.fillStyle = g
      c.fillRect(0, 0, 512, 512)
      for (let i = 1; i < 16; i++) {
        line(c, '#bfd1be19', 1, 0, 32 * i, 512, 32 * i)
        line(c, '#bfd1be19', 1, 32 * i, 0, 32 * i, 512)
      }
      text(c, 'F O R M A', 34, 53, 22, gold, 250)
      text(c, '01 / A', 478, 53, 16, '#d1d7d3', 164, 'right')
      for (let i = 0; i < 3; i++) {
        c.lineWidth = i === 0 ? 3 : 1
        c.strokeStyle = i === 0 ? '#fce2b9' : '#a1c7c6'
        c.beginPath()
        c.moveTo(16, 303 + i * 10)
        c.bezierCurveTo(60, 219 + i * 5, 109, 307, 208, 219 + i * 14)
        c.bezierCurveTo(294, 144 + i * 4, 349, 243 + i * 6, 494, 219 + i * 10)
        c.stroke()
      }
      for (const x of [122, 400]) {
        for (const r of [31, 38, 50, 76]) {
          c.lineWidth = r === 50 ? 3 : 0.7
          c.beginPath()
          c.arc(x, 291, r, 0, 2 * Math.PI)
          c.stroke()
        }
        line(c, '#bccfce', 0.7, x, 193, x, 383)
      }
      line(c, gold, 1, 32, 343, 479, 343)
      text(c, '流动的形态', 31, 418, 32, white, 351, 'left', 400)
      text(c, 'STUDY   IN   MOTION      /      CONTOUR', 31, 467, 15, '#bdc6bd', 423)
    } else {
      text(c, 'POSITION', 24, 48, 32, white, 280)
      text(c, 'LAP   18 / 42', 487, 48, 22, '#9adee4', 172, 'right')
      for (let i = 0; i < 7; i++) {
        const y = 86 + i * 57
        rect(c, i % 2 ? '#29303b' : '#1e282f', 15, y, 482, 49)
        rect(c, hex(teams[i]), 15, y, 12, 49)
        text(c, String(i + 1), 39, y + 24, 30, white, 46)
        text(c, ['APX', 'ORB', 'VTR', 'NTH', 'DEL', 'NOV', 'PLS'][i], 102, y + 24, 28, white, 131)
        text(
          c,
          ['1:27.635', '+0.272', '+1.044', '+1.731', '+2.408', '+3.113', '+3.794'][i],
          478,
          y + 24,
          30,
          i ? '#65e7c0' : '#e9a9ff',
          208,
          'right',
        )
      }
    }
  })
}

export function venueAtlas(id: VenueID) {
  // Geometry-only auditing in Node has no canvas. Browser builds always
  // use the same full-resolution raster atlas on both graphics backends.
  if (typeof document === 'undefined') {
    const texture = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    return { texture, dispose: () => texture.dispose() }
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
  surfaces(c, id)
  labels(c, id)
  illustration(c, id)
  const texture = new T.CanvasTexture(canvas)
  texture.name = 'Venue finishes · ' + id
  texture.anisotropy = 8
  texture.colorSpace = T.SRGBColorSpace
  return {
    texture,
    dispose() {
      texture.dispose()
      canvas.width = canvas.height = 1
    },
  }
}
