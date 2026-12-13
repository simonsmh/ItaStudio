import * as T from 'three'
import type { Segment } from './materials'

// Fictitious place names. A single painted atlas, shared by the CPU rasterizer
// and the GL meshes. Each block has a guard band to keep its mip chain clean.
const slots = [
  'route',
  'caution',
  'curve',
  'stop',
  'shop',
  'park',
  'wood',
  'fare',
  'drinks',
  'tea',
  'arrow',
  'shrine',
] as const
type Sign = (typeof slots)[number]

export function passAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 768
  const c = canvas.getContext('2d')!
  const ink = '#193d56',
    paper = '#fffced',
    green = '#00775b',
    honey = '#fcb13e',
    red = '#bd311b'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function label(value: string, x: number, y: number, size: number, color: string, max = 464) {
    c.fillStyle = color
    c.font = '700 ' + size + 'px "Noto Sans CJK JP","Yu Gothic",sans-serif'
    c.fillText(value, x, y, max)
  }
  function start(sign: Sign, color: string) {
    const index = slots.indexOf(sign)
    c.setTransform(1, 0, 0, 1, 512 * (index % 3), 192 * Math.floor(index / 3))
    rect(color, 0, 0, 512, 192)
  }
  start('route', '#1e4892')
  rect(paper, 11, 10, 490, 172)
  rect('#1e4892', 16, 15, 480, 162)
  label('↑', 64, 91, 113, paper)
  label('楓 峠', 206, 58, 57, paper, 176)
  label('Momiji Pass', 206, 124, 30, paper, 176)
  label('3 km', 393, 93, 55, paper, 166)
  start('caution', '#f8d944')
  label('急 カ ー ブ', 256, 57, 65, '#252b2e')
  label('SLOW   /   30 km/h', 256, 137, 42, '#252b2e')
  start('curve', paper)
  c.fillStyle = red
  for (const x of [12, 172, 332]) {
    c.beginPath()
    for (const [u, v] of [
      [0, 92],
      [79, 10],
      [156, 10],
      [79, 92],
      [156, 181],
      [79, 181],
    ])
      c.lineTo(x + u, v)
    c.fill()
  }
  start('stop', paper)
  rect(ink, 0, 0, 512, 43)
  label('M O M I J I    B U S', 257, 25, 29, paper)
  label('楓 峠 口', 256, 97, 66, ink)
  rect(red, 0, 150, 512, 42)
  label('MOMIJI-TOGE', 256, 170, 31, paper)
  start('shop', paper)
  for (const y of [11, 164]) rect(green, 0, y, 512, 13)
  rect(honey, 0, 28, 512, 7)
  label('MOMIJI   MART', 256, 93, 71, green)
  label('▰      峠 の 商 店      ▰', 256, 143, 30, ink, 316)
  start('park', green)
  label('P', 116, 100, 155, paper)
  label('24 H', 331, 91, 92, paper, 240)
  rect(honey, 0, 162, 512, 21)
  start('wood', '#2b382b')
  label('もみじ茶屋', 256, 70, 73, paper)
  label('T E A   H O U S E', 256, 144, 31, '#f4cb85')
  start('fare', '#e8e5d2')
  label('時刻表', 258, 27, 32, ink)
  for (let row = 0; row < 5; row++) {
    rect(row % 2 === 0 ? '#839d96' : '#acc6bc', 21, 50 + row * 25, 470, 2)
    for (let col = 0; col < 10; col++)
      label(
        String((row * 5 + col * 7 + 13) % 60).padStart(2, '0'),
        42 + 47 * col,
        64 + 25 * row,
        17,
        col === 0 ? red : ink,
      )
  }
  start('drinks', '#e7faf9')
  for (let j = 0; j < 3; j++) {
    rect('#384458', 0, j * 62 + 46, 512, 15)
    for (let i = 0; i < 12; i++) {
      const x = 10 + i * 42,
        y = j * 62 + 8
      const shade = ['#297a89', '#73b969', '#d04624', '#eba723', '#314477', '#92603d'][(i + j * 3) % 6]
      rect(shade, x + 6, y, 23, 38)
      rect(shade, x + 11, y - 5, 12, 7)
      rect('#fffade', x + 6, y + 14, 23, 9)
      rect('#caff92', x + 12, y + 44, 11, 4)
    }
  }
  start('tea', '#9b2a26')
  label('お 茶', 256, 79, 96, paper)
  label('M O M I J I', 256, 151, 29, '#f8d793')
  start('arrow', paper)
  label('←   入口', 255, 96, 103, green)
  start('shrine', '#25382c')
  rect('#dcb163', 18, 9, 476, 174)
  rect('#25382c', 27, 16, 458, 160)
  label('楓 神 社', 256, 100, 101, '#efc784')
  const atlas = new T.CanvasTexture(canvas)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 4
  return atlas
}

// Angle zero faces +Z (a building on the valley side), π/2 faces oncoming traffic.
export function plaque(
  seg: Segment,
  sign: Sign,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle = 0,
  light = 1.15,
) {
  const dx = Math.cos(angle) * w * 0.5,
    dz = -Math.sin(angle) * w * 0.5
  const slot = slots.indexOf(sign),
    u = (slot % 3) / 3,
    v = 1 - (1 + Math.floor(slot / 3)) / 4
  const u0 = u + 0.003,
    u1 = u + 1 / 3 - 0.003,
    v0 = v + 0.006,
    v1 = v + 0.25 - 0.006
  const { signs } = seg
  const i = signs.vertex(x - dx, y - h * 0.5, z - dz, u0, v0, 0xffffff, light)
  signs.vertex(x + dx, y - h * 0.5, z + dz, u1, v0, 0xffffff, light)
  signs.vertex(x + dx, y + h * 0.5, z + dz, u1, v1, 0xffffff, light)
  signs.vertex(x - dx, y + h * 0.5, z - dz, u0, v1, 0xffffff, light)
  signs.quad(i, i + 1, i + 2, i + 3)
}
