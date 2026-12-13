import type { DistrictStyle } from './style'

// Reuse the unused 3rd/4th surface cells after their fallback stone and wood
// were copied, plus the workshop-products bay (neon has no garage tenant).
// Shanghai has twelve fascia slots free. The atlas and texture count stay fixed.
export const panels = {
  machine: [768, 1024, 170, 256],
  taxistop: [938, 1024, 170, 82],
  directory: [938, 1106, 170, 174],
  cab: [1108, 1024, 172, 55],
  rapid: [1108, 1079, 172, 55],
  train: [1108, 1134, 172, 146],
  poster: [0, 1966, 222, 334],
  arcade: [222, 1966, 290, 86],
  theatre: [222, 2052, 290, 166],
  platform: [222, 2218, 290, 82],
  bund: [0, 512, 512, 124],
  passage: [0, 636, 512, 124],
  ferry: [0, 760, 512, 132],
  hotel: [0, 892, 512, 132],
  dial: [512, 512, 512, 512],
  plan: [1024, 512, 320, 512],
  customs: [1344, 512, 192, 64],
  cabin: [1344, 576, 192, 256],
  wheelhouse: [1344, 832, 192, 96],
} as const
export type Panel = keyof typeof panels
type Page = CanvasRenderingContext2D
const navy = '#101629',
  white = '#fff7e7',
  paper = '#f1d7a3',
  red = '#e53f36'
function label(
  c: Page,
  words: string,
  x: number,
  y: number,
  size: number,
  max: number,
  ink = white,
  book = false,
) {
  c.fillStyle = ink
  c.font = book
    ? `700 ${size}px "Noto Serif CJK JP","Songti SC",serif`
    : `700 ${size}px Arial,"Noto Sans CJK JP","Microsoft YaHei",sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(words, x, y, max)
}
function fill(c: Page, x: number, y: number, w: number, h: number, ink: string | CanvasGradient) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function dot(c: Page, x: number, y: number, r: number, col: string) {
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function cell(c: Page, id: Panel, color: string, draw: () => void) {
  const [x, y, w, h] = panels[id]
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.rect(0, 0, w, h)
  c.clip()
  fill(c, 0, 0, w, h, color)
  draw()
  c.restore()
}

function vending(c: Page) {
  const labels = ['水', '珈琲', 'SODA', '緑茶', '柚子', '桃', '炭酸']
  const inks = ['#3a97db', '#5d2831', '#cb293b', '#5fa546', '#f79012', '#ec7c9a', '#153e9b']
  for (let j = 0; j < 3; j++) {
    const y = j * 82 + 5
    const shelf = c.createLinearGradient(0, y, 0, y + 66)
    shelf.addColorStop(0, '#c3deff')
    shelf.addColorStop(0.49, '#ffffff')
    shelf.addColorStop(1, '#718093')
    fill(c, 4, y, 162, 65, shelf)
    for (let i = 0; i < 7; i++) {
      const n = (i + 3 * j) % 7,
        x = 8 + i * 22.5
      const can = n === 1 || n === 2 || n === 4
      const top = y + (can ? 23 : 15)
      fill(c, x, top, 18, y + 59 - top, can ? '#e5e2e0' : '#bce3f9')
      if (!can) {
        fill(c, x + 4, y + 8, 10, 8, '#def0fa')
        fill(c, x + 3, y + 6, 12, 5, inks[n])
      }
      fill(c, x, top + 2, 18, 29, inks[n])
      label(c, labels[n], x + 9, top + 15, 11, 17, white, true)
      fill(c, x + 2, top, 2, y + 59 - top, '#ffffff60')
      fill(c, x + 15, top, 3, y + 59 - top, '#06173754')
      fill(c, x, y + 60, 18, 5, '#ede5bc')
      fill(c, x, y + 66, 18, 3, j === 2 ? red : '#2259ab')
      fill(c, x + 2, y + 72, 14, 6, '#909eac')
      fill(c, x + 5, y + 74, 8, 2, '#9dffdc')
    }
  }
}

function railwayWindow(c: Page, offset: number) {
  const sun = c.createLinearGradient(0, 0, 0, 143)
  sun.addColorStop(0, '#87979b')
  sun.addColorStop(0.31, '#fff9e6')
  sun.addColorStop(1, '#6d839d')
  fill(c, 0, 0, 172, 146, sun)
  fill(c, 0, 22, 172, 8, '#ffffed')
  fill(c, 0, 42, 172, 4, '#7c6e62')
  for (let i = 0; i < 4; i++) {
    const x = i * 43 + 17
    fill(c, x, 43, 3, 18, '#686668')
    dot(c, x, 67, 8, '#746964')
    dot(c, x, 67, 5, '#f9f8da')
  }
  fill(c, 4, 78, 164, 55, '#547393')
  fill(c, 62, 76, 45, 15, '#c9756a')
  const riders = [
    [
      [35, 110],
      [79, 78],
      [151, 95],
    ],
    [],
    [[101, 82]],
    [
      [13, 91],
      [125, 112],
    ],
  ]
  for (const [k, [x, y]] of riders[offset].entries()) {
    const tone = ['#293451', '#364650', '#232130'][k]
    dot(c, x, y, 14, tone)
    c.beginPath()
    c.moveTo(x - 23, 151)
    c.lineTo(x - 23, y + 39)
    c.quadraticCurveTo(x - 23, y + 11, x, y + 11)
    c.quadraticCurveTo(x + 23, y + 11, x + 23, y + 39)
    c.lineTo(x + 23, 151)
    c.fill()
  }
  fill(c, 121, 21, 4, 128, '#eee0cb')
  fill(c, 0, 0, 10, 149, '#26334e69')
}

function tokyo(c: Page) {
  cell(c, 'machine', navy, () => vending(c))
  cell(c, 'taxistop', '#104950', () => {
    fill(c, 5, 5, 160, 32, '#ffc64a')
    label(c, 'T A X I', 85, 23, 29, 147, navy)
    label(c, 'タクシーのりば', 85, 56, 21, 151)
  })
  cell(c, 'directory', navy, () => {
    const rows = [
      ['5F', 'カラオケ', '#ef437a'],
      ['4F', '写真館', '#ffbe55'],
      ['3F', '古書店', '#41b6c8'],
      ['2F', '珈琲店', '#6059ae'],
      ['1F', '寿 司', '#c32344'],
    ]
    rows.forEach(([floor, text, col], i) => {
      const y = i * 33 + 7
      fill(c, 5, y, 38, 29, col)
      fill(c, 44, y, 122, 29, i % 2 ? white : '#141225')
      label(c, floor, 24, y + 15, 16, 28, navy)
      label(c, text, 105, y + 13, 21, 110, i % 2 ? navy : white, i % 2 === 1)
    })
  })
  for (const [key, name, dest] of [
    ['cab', '各停', '新 宿'],
    ['rapid', '快速', '渋 谷'],
  ] as const) {
    cell(c, key, '#060a10', () => {
      fill(c, 5, 8, 52, 39, key === 'rapid' ? '#e44e19' : '#158a64')
      label(c, name, 31, 26, 22, 46)
      label(c, dest, 112, 24, 30, 94, '#ffb654')
      label(c, key === 'cab' ? 'SHINJUKU' : 'SHIBUYA', 111, 44, 8, 87)
      for (let i = 1; i < 85; i++) fill(c, i * 2, 2, 0.7, 50, '#00000060')
    })
  }
  cell(c, 'train', '#35476b', () => {
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate((i % 2) * 86, Math.floor(i / 2) * 73)
      c.scale(0.5, 0.5)
      c.beginPath()
      c.rect(0, 0, 172, 146)
      c.clip()
      railwayWindow(c, i)
      c.restore()
    }
  })
  cell(c, 'arcade', '#b41c25', () => {
    fill(c, 6, 7, 278, 72, '#ffca5e')
    fill(c, 8, 9, 274, 68, '#ad131c')
    for (const y of [15, 71]) for (let j = 0; j < 33; j++) dot(c, 17 + j * 8, y, 2, '#fff4ad')
    label(c, '歌舞伎町 一番街', 145, 41, 34, 252, white, true)
  })
  cell(c, 'platform', '#15273e', () => {
    fill(c, 9, 8, 57, 66, '#529c31')
    label(c, 'J  7', 37, 42, 26, 47)
    label(c, '新宿駅　東口', 177, 27, 32, 193)
    label(c, 'SHINJUKU    EAST EXIT   →', 175, 60, 13, 194, '#8fdcff')
  })
  cell(c, 'theatre', '#15294c', () => {
    const beam = c.createLinearGradient(55, 0, 214, 16)
    beam.addColorStop(0, '#10375e')
    beam.addColorStop(0.58, '#742281')
    beam.addColorStop(1, '#150f26')
    fill(c, 0, 0, 290, 166, beam)
    for (let i = 0; i < 5; i++) {
      c.lineWidth = 4 + i * 1.1
      c.strokeStyle = ['#3866b3', '#4fb9c8', '#9065d1', '#f9357f', '#ffac70'][i]
      c.beginPath()
      c.moveTo(0, 103 + 10 * i)
      c.bezierCurveTo(120, 126 + 9 * i, 130, 21 + i * 15, 290, 26 + i * 10)
      c.stroke()
    }
    dot(c, 194, 82, 72, '#111026')
    for (let i = 0; i < 7; i++) {
      c.beginPath()
      c.arc(194, 82, 66 - i * 4, i * 0.06 + 3.6, 5.5 + i * 0.11)
      c.lineWidth = 1.25
      c.strokeStyle = '#ffc2b9'
      c.stroke()
    }
    dot(c, 194, 82, 25, '#f44174')
    dot(c, 194, 82, 5, '#fffde9')
    label(c, '音楽', 63, 52, 53, 101, '#fff6c1', true)
    label(c, 'TOKYO VINYL', 62, 90, 14, 108)
  })
  cell(c, 'poster', '#172244', () => {
    const sky = c.createLinearGradient(20, 10, 115, 325)
    sky.addColorStop(0, '#731053')
    sky.addColorStop(0.75, '#df3a73')
    sky.addColorStop(1, '#300d3e')
    fill(c, 0, 0, 222, 334, sky)
    dot(c, 126, 123, 90, '#ffca7d')
    for (let i = 0; i < 18; i++) {
      const x = 13 * i,
        h = 88 + Math.cos(i * 92) * 27
      fill(c, x, 265 - h, 13, h, i % 3 ? '#272345' : '#202f55')
      for (let j = 0; j < h / 8; j++)
        if ((i + j * 3) % 5 < 2) fill(c, x + 3, 269 - h + j * 8, 6, 2, '#ffc960')
    }
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      c.moveTo(0, 196 + i * 17)
      c.bezierCurveTo(80, 244 + i * 16, 122, 162 + i * 18, 243, 142 + i * 19)
      c.strokeStyle = ['#ef6352', '#ffbe68', '#a91e66', '#261936', '#f06897'][i]
      c.lineWidth = 11
      c.stroke()
    }
    fill(c, 19, 11, 54, 191, '#191331df')
    ;['深', '夜', '映', '画'].forEach((k, i) => label(c, k, 46, 35 + i * 45, 39, 46, white, true))
    label(c, 'MIDNIGHT', 112, 273, 34, 194)
    label(c, 'T O K Y O    C I N E M A', 112, 304, 13, 193, '#ffb365')
  })
}

function shanghai(c: Page) {
  cell(c, 'bund', '#145779', () => {
    c.strokeStyle = white
    c.lineWidth = 4
    c.strokeRect(8, 8, 496, 108)
    label(c, '中 山 东 一 路', 256, 48, 56, 346)
    label(c, 'ZHONGSHAN EAST 1ST RD.', 256, 94, 21, 333)
    label(c, '南', 45, 55, 32, 39)
    label(c, '北', 467, 55, 32, 39)
    label(c, 'S', 45, 89, 21, 39)
    label(c, 'N', 467, 89, 21, 39)
  })
  const frame = (id: Panel, name: string, english: string, bg: string, ink: string) => {
    const h = panels[id][3]
    cell(c, id, bg, () => {
      c.strokeStyle = ink
      c.lineWidth = 3
      for (const d of [7, 13]) c.strokeRect(d, d, 512 - 2 * d, h - 2 * d)
      label(c, name, 256, h * 0.398, 52, 374, ink, true)
      label(c, english, 256, h * 0.747, 19, 374, ink)
      for (const s of [-1, 1]) {
        c.save()
        c.translate(256 + s * 209, h * 0.5)
        for (let i = -2; i <= 2; i++) fill(c, i * 7, -28 + Math.abs(i) * 8, 4, 56 - Math.abs(i) * 16, ink)
        c.restore()
      }
    })
  }
  frame('passage', '上 海 · 外 滩', 'T H E   B U N D   •   S H A N G H A I', '#1e3435', paper)
  frame('ferry', '浦 江 游 览', 'H U A N G P U    C R U I S E', '#112e49', white)
  frame('hotel', '华 懋 饭 店', 'C A T H A Y    H O T E L', '#40181b', '#ffcd7a')
  cell(c, 'customs', '#232f3c', () => {
    c.strokeStyle = paper
    c.lineWidth = 2
    c.strokeRect(5, 5, 182, 54)
    label(c, '上 海 海 关', 96, 25, 24, 156, paper, true)
    label(c, 'CUSTOMS HOUSE', 96, 47, 11, 152, paper)
  })
  cell(c, 'cabin', navy, () => {
    // Small cuts of the same lounge, never repeated in neighbouring bays.
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 96,
        y = Math.floor(i / 2) * 128
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, 96, 128)
      c.clip()
      const sun = c.createLinearGradient(0, 0, 0, 128)
      sun.addColorStop(0, '#33232b')
      sun.addColorStop(0.316, '#ffe5a3')
      sun.addColorStop(0.598, '#ce7f48')
      sun.addColorStop(1, '#46273a')
      fill(c, 0, 0, 96, 128, sun)
      fill(c, 0, 16, 96, 5, '#ffe8a2')
      fill(c, 0, 45, 96, 4, '#683e2d')
      for (let j = 0; j < 3; j++) {
        fill(c, j * 33, 43, 5, 59, '#62372d')
        fill(c, j * 33 + 5, 52, 20, 34, i % 2 === 1 ? '#24223b' : '#352638')
        fill(c, j * 33 + 5, 64, 17, 4, i % 2 === 1 ? '#886d85' : '#aa543f')
      }
      const tint = ['#45312f', '#4f3338', '#3f3352', '#493737']
      fill(c, 7, 93, 77, 21, tint[i])
      fill(c, 12, 99, 64, 5, '#b68161')
      for (const p of [[23, 56], [64], [], [20]][i]) {
        dot(c, p, 69 + (i % 2) * 8, 10, '#3b2431')
        dot(c, p, 93 + (i % 2) * 8, 17, '#3b2431')
      }
      fill(c, 14, 114, 75, 9, '#603229')
      fill(c, 18 + i * 18, 18, 2, 24, '#614330')
      dot(c, 19 + i * 18, 41, 7, '#fff4c1')
      fill(c, 79 - i * 6, 3, 5, 119, '#fff1d856')
      fill(c, 6, 3, 4, 119, '#fff1d81f')
      c.restore()
    }
  })
  cell(c, 'wheelhouse', '#0c1a26', () => {
    const sun = c.createLinearGradient(0, 0, 0, 96)
    sun.addColorStop(0, '#41768b')
    sun.addColorStop(0.58, '#213c51')
    sun.addColorStop(1, '#0f1625')
    fill(c, 0, 0, 192, 96, sun)
    fill(c, 0, 12, 192, 5, '#8bd2d9')
    fill(c, 0, 72, 192, 8, '#13243b')
    for (let i = 0; i < 4; i++) {
      fill(c, 47 * i, 5, 5, 86, '#101824')
      fill(c, 47 * i + 11, 66, 22, 12, '#324856')
      fill(c, 47 * i + 14, 69, 14, 5, i === 1 ? '#8effff' : '#3f7693')
    }
    dot(c, 83, 38, 10, navy)
    dot(c, 80, 66, 20, navy)
  })
  cell(c, 'dial', '#3a3235', () => {
    c.translate(256, 256)
    for (const [r, col] of [
      [244, paper],
      [237, navy],
      [216, paper],
      [208, navy],
      [200, paper],
      [128, navy],
      [121, paper],
    ] as const)
      dot(c, 0, 0, r, col)
    for (let i = 0; i < 60; i++) {
      fill(c, -(i % 5 ? 2 : 4), -233, i % 5 ? 4 : 8, i % 5 ? 9 : 16, paper)
      if (!(i % 5))
        label(
          c,
          ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i / 5],
          0,
          -164,
          57,
          78,
          navy,
          true,
        )
      c.rotate(Math.PI / 30)
    }
    for (const [angle, len] of [
      [1.086, 113],
      [-1.19, 173],
    ]) {
      c.save()
      c.rotate(angle)
      fill(c, -9, -len, 18, len + 38, navy)
      dot(c, 0, -len + 32, 14, navy)
      c.restore()
    }
    dot(c, 0, 0, 25, navy)
    dot(c, 0, 0, 10, paper)
  })
  cell(c, 'plan', '#233836', () => {
    fill(c, 7, 73, 306, 399, '#ddcea8')
    label(c, '外  滩  导  览', 160, 31, 32, 272, paper, true)
    label(c, 'B U N D   P R O M E N A D E', 160, 57, 14, 274, paper)
    c.save()
    c.beginPath()
    c.rect(8, 74, 304, 396)
    c.clip()
    c.translate(160, 260)
    c.rotate(-0.36)
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) fill(c, i * 41, j * 35, 36, 28, '#b59f7d')
    c.beginPath()
    c.moveTo(44, -254)
    c.bezierCurveTo(278, 23, -216, 182, 35, 253)
    c.strokeStyle = '#dde4b9'
    c.lineWidth = 129
    c.stroke()
    c.strokeStyle = '#38809c'
    c.lineWidth = 99
    c.stroke()
    c.restore()
    for (const [x, y, text] of [
      [170, 125, '外白渡桥'],
      [140, 202, '和平饭店'],
      [186, 315, '东方明珠'],
      [51, 385, '海关大楼'],
    ] as const) {
      dot(c, x, y, 10, red)
      dot(c, x, y, 4, white)
      label(c, text, x, y + 22, 16, 90, navy)
    }
    label(c, '游客服务中心   180 m  →', 160, 490, 20, 300, paper)
  })
}

export function paintDistrict(c: Page, style: DistrictStyle) {
  if (style.id === 'neon') tokyo(c)
  if (style.id === 'city') shanghai(c)
}
