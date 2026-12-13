import { mix } from '../../../studio/colors'
import { pair, put, seal, type Pen, type Print, type Suite } from './paper'

const pearl = '#fff0c4'
function gilt(b: Pen, x = -60, y = -50, s = 154) {
  return b.grade(x, y, x + s, y + s * 0.4, b.G, pearl, b.G, mix(b.G, b.black, 0.36), b.G, pearl)
}
function facet(b: Pen, x: number, y: number, r: number, h = r) {
  b.at(
    x,
    y,
    () => {
      seal(b, 'M0 -1L1 0L0 1L-1 0Z', b.A, b.G, 0.15)
      b.fill('M0 -1L1 0H0Z', pearl)
      b.fill('M-1 0H0V1Z', b.black)
    },
    0,
    r,
    h,
  )
}
const theatre: Print = (b) => {
  const { black, P, A, G, fill, stroke, disk, at, arc } = b
  const fan =
    'M-115 13L-99 -25L-105 -32L-77 -59L-81 -67L-44 -79L-38 -93L0 -83L38 -93L44 -79L81 -67L77 -59L105 -32L99 -25L115 13L20 35L0 65L-20 35Z'
  seal(b, fan, black, G, 4)
  stroke(fan, black, 1.6)
  for (let i = -5; i <= 5; i++)
    at(
      0,
      26,
      () => {
        const r = i ? 102 : 100
        seal(b, `M-1 0L-12 ${-r + 3}L0 ${-r - 8}L12 ${-r + 3}L1 0Z`, i % 2 ? A : P, G, 1.5)
        fill(`M0 -10L0 ${-r - 5}L8 ${-r + 6}Z`, i % 2 ? P : gilt(b))
        stroke('M-4 -51L-7 -86', G, 0.9)
      },
      i * 15,
    )
  arc(0, 26, 47, G, 3, 204, 336)
  disk(0, 26, 26, black)
  arc(0, 26, 25, G, 3)
  facet(b, 0, 26, 13, 21)
}
function spire(b: Pen) {
  const { P, A, black, G, rect, fill, stroke } = b
  const contour = 'M0 -111L8 -73H17V-59H25V-40H34V-20H43V53L0 91L-43 53V-20H-34V-40H-25V-59H-17V-73H-8Z'
  seal(b, contour, black, G, 4)
  stroke(contour, black, 2)
  fill('M0 -88L10 -50L22 -41L32 -12L38 -7V50L0 83Z', P)
  for (let i = 0; i < 4; i++) {
    const y = -65 + 18 * i,
      h = 130 - 27 * i,
      x = 6 + 9 * i
    rect(x, y, 4.7, h, i % 2 ? G : A)
    rect(-x - 4.7, y, 4.7, h, gilt(b, -32, -66, 121))
    for (let j = 0; j < 5; j++) rect(-x - 4.7, y + 8 + j * 8, 4.7, 2, black)
  }
  stroke('M0 -99V80M-37 28L0 62L37 28M-37 42L0 76L37 42', G, 3.5)
}
const skyline: Print = (b) => {
  b.disk(0, -1, 89, b.black)
  b.arc(0, -1, 82, b.G, 3, 163, 377)
  for (let i = -1; i <= 1; i += 2) {
    put(b, spire, i * 66, 35, 0.52)
    put(b, spire, i * 39, 10, 0.77)
  }
  put(b, spire, 0, 0)
  facet(b, 0, 43, 14, 25)
  b.stroke('M-88 63H-52L0 96L52 63H88', b.black, 9)
  b.stroke('M-88 63H-52L0 96L52 63H88', b.G, 4)
}
const swallow: Print = (b) => {
  const { G, P, black, A, fill, stroke, at } = b
  for (const sign of [1, -1])
    at(
      0,
      0,
      () => {
        const wing = 'M0 -19L151 -55L129 -26L111 -23L101 -10L85 -6L75 5L58 10L45 22L23 28L0 67Z'
        seal(b, wing, black, G, 4)
        stroke(wing, black, 1.5)
        fill('M13 -17L140 -48L127 -32L26 -8L18 22Z', gilt(b, 8, -48, 113))
        fill('M24 1L115 -23L99 -13L24 9ZM28 15L76 3L45 16L24 30Z', A)
        stroke('M21 -3L92 -21', G, 2)
        fill('M45 -49H113L24 -29Z', P)
        stroke('M47 -48H99', G, 1.8)
      },
      0,
      sign,
      1,
    )
  facet(b, 0, 0, 14, 51)
}
const windowRose: Print = (b) => {
  const { black, A, P, G, stroke, fill, at, repeat, disk, arc } = b
  const cut = 'M-41 -98H41L98 -41V41L41 98H-41L-98 41V-41Z'
  seal(b, cut, black, G, 5)
  stroke(cut, black, 2)
  at(0, 0, () => stroke(cut, G, 3), 0, 0.91)
  at(0, 0, () => fill(cut, P), 0, 0.82)
  repeat(8, () => {
    seal(b, 'M-2 -6Q-15 -41 -31 -77Q-12 -72 0 -86Q12 -72 31 -77Q16 -47 2 -6Z', A, G, 2)
    fill('M0 -74L14 -48L0 -18L-14 -48Z', black)
    stroke('M-14 -67L0 -43L14 -67', G, 2.5)
    facet(b, 0, -50, 4, 12)
  })
  disk(0, 0, 26, black)
  arc(0, 0, 23, G, 3)
  facet(b, 0, 0, 14, 18)
}
function facade(b: Pen) {
  const { A, P, black, G, rect, fill, stroke } = b
  const cap = 'M0 193V87H58V62H94V47H131V23H183V48H223V75H252V98H280V136H306V182H500V220H-3Z'
  seal(b, cap, b.grade(0, 185, 0, 69, black, P, black), G, 3)
  stroke('M4 99H73V75H108V62H143V40H167V62H208V86H237V109H266V148H291V196H500', A, 7)
  stroke('M9 98H63V70H97M225 98L284 163L284 202H500', G, 1.25)
  for (let i = 0; i < 12; i++) {
    const x = i * 21.3
    rect(x, 157, 3, 49, G)
    rect(x + 5, 161, 2, 45, A)
  }
  fill('M1 104L253 154L499 184V211L247 170L0 135Z', black)
  stroke('M-1 118L238 163L409 191L501 194', gilt(b, 1, 93, 322), 6)
}
export const metropolis: Suite = {
  badges: [theatre, skyline, swallow, windowRose],
  side(b) {
    facade(b)
    b.at(1000, 0, () => facade(b), 0, -1, 1)
    put(b, theatre, 162, 120, 0.73)
    put(b, skyline, 844, 104, 0.78)
    put(b, swallow, 496, 195, 0.4)
    for (let j = 0; j < 2; j++) {
      const x = j ? 697 : 301
      facet(b, x, 172, 8, 16)
      b.arc(x, 172, 20, b.G, 2)
    }
    b.stroke('M-4 208H389L418 220H575L604 208H1002', b.P, 5)
  },
  hood(b) {
    const { P, A, black, G, stroke, fill } = b
    pair(b, () => {
      const edge = 'M500 178H436V229H363V276H288V325H184V429H234V474H283V521H332V574H390L500 695Z'
      fill(edge, b.grade(225, 360, 468, 244, P, black, P))
      stroke('M500 178H436V229H363V276H288V325H184V429H234V474H283V521H332V574H390L500 695', G, 9)
      stroke('M274 220V412L475 613M292 195V404L485 599', A, 7)
      stroke('M293 552H335L463 672', black, 6)
    })
    put(b, theatre, 500, 357, 2.04)
    put(b, skyline, 500, 443, 1.32)
    put(b, swallow, 500, 558, 1.14)
  },
  roof(b) {
    pair(b, () => {
      b.fill('M114 0H174V304H159V633H125V1072H87V1505H3Z', b.P)
      for (let i = 0; i < 3; i++)
        b.at(8 * i, 0, () => b.stroke('M119 0L90 737L22 1502', b.G, i === 1 ? 6 : 3.2))
      for (let j = 0; j < 7; j++) facet(b, 137 - j * 15, 120 + j * 211, 19, 60)
      b.stroke('M501 289L197 590V891L501 1197M501 309L210 598V882L501 1177', b.P, 6)
    })
    put(b, windowRose, 500, 740, 2.56)
    put(b, swallow, 500, 1048, 1.02)
    put(b, theatre, 500, 431, 1.14)
  },
  front(b) {
    const { P, G, black, fill, stroke } = b
    pair(b, () => {
      fill('M49 198H294V227H357V246H413V273H500V353H367V319H244V293H105Z', P)
      stroke('M130 211H286V238H344V257H402V285H500', G, 8)
      stroke('M117 335H210V357H359L394 319H500', black, 10)
      put(b, theatre, 287, 292, 0.64)
    })
    put(b, swallow, 500, 301, 0.88)
  },
  rear(b) {
    pair(b, () => {
      b.fill('M89 149H278V185H333V237H500V324H368L324 292H214L85 267Z', b.black)
      b.stroke('M74 140H284V177H341V231H500M80 271H210V298H322L363 332H500', b.G, 6)
      put(b, skyline, 223, 225, 0.74)
    })
    put(b, windowRose, 500, 279, 0.56)
  },
}
