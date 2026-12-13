import { mix } from '../../../studio/colors'
import { put, seal, type Pen, type Print, type Suite } from './paper'

const cyan = '#ecfff6'
const fern: Print = (b) => {
  const { P, A, G, black, fill, stroke, at } = b
  const spine = 'M-42 108C-20 41 30 6 25 -98'
  stroke(spine, black, 6)
  stroke(spine, G, 3)
  for (let i = 0; i < 13; i++) {
    const t = i / 13,
      y = 71 - t * 163,
      x = 25 - 51 * (1 - t) ** 1.75
    for (const sign of [-1, 1])
      at(
        x,
        y + sign * 1.9,
        () => {
          const blade =
            'M-4 1Q4 -7 12 -7L9 -10L21 -11L17 -14L29 -15L26 -17L41 -18L38 -20Q55 -21 73 -30Q67 -20 56 -16L60 -16L46 -10L50 -10L37 -6L40 -5Q27 2 20 -1Q9 2 -4 1Z'
          seal(b, blade, b.grade(0, 1, 67, -15, A, i % 3 ? G : cyan, cyan), P, 1.25)
          stroke(
            'M2 0Q26 -8 61 -21M12 -4L14 -8M24 -9L27 -13M33 -12L37 -15M20 -6L28 -4M39 -14L44 -12',
            P,
            0.8,
          )
          fill('M21 -10L26 -12L19 -7Z', cyan)
        },
        (sign === 1 ? 10 : -22) - sign * 30 * t,
        sign * (0.96 - 0.62 * t),
        1 - 0.28 * t,
      )
  }
  seal(b, 'M24 -81Q12 -102 24 -117Q36 -100 24 -81Z', G, P, 1.5)
}
const anemone: Print = (b) => {
  const { P, G, A, black, stroke, fill, at, disk } = b
  const petal =
    'M-4 -10C-46 -34 -39 -63 -25 -83Q-18 -96 -12 -92Q-6 -99 0 -95Q12 -103 21 -89C54 -65 27 -27 4 -8Z'
  for (let i = 0; i < 9; i++)
    at(
      0,
      0,
      () => {
        seal(b, petal, b.grade(-30, -16, 6, -84, P, A, i % 2 ? cyan : G, cyan), P, 2)
        stroke(
          'M-3 -18Q-37 -56 -18 -83M1 -30Q-18 -60 -5 -92M5 -17Q7 -71 13 -83M9 -24Q28 -57 22 -72',
          A,
          0.88,
        )
        fill('M-5 -19C-2 -42 -22 -48 -11 -70Q-14 -38 -1 -17Z', cyan)
      },
      (i * 80) % 360,
      0.95 + Math.sin(i * 73) * 0.07,
      0.95 + Math.sin(i * 5) * 0.09,
    )
  disk(0, 0, 26, black)
  for (let i = 0; i < 23; i++)
    at(
      0,
      0,
      () => {
        stroke('M1 -15L0 -33', P, 1.6)
        disk(0, -32, 3.1, P)
        disk(0.3, -32, 1.72, G)
      },
      (i * 360) / 23,
      0.86 + ((i * 17) % 13) / 36,
    )
  disk(0, 0, 15, P)
  for (let i = 0; i < 29; i++)
    b.disk(Math.cos(i * 2.4) * 2.75 * Math.sqrt(i), Math.sin(i * 2.4) * 2.75 * Math.sqrt(i), 1.65, cyan)
}
const meadow: Print = (b) => {
  const { P, G, A, stroke, at, fill } = b
  function grass() {
    for (let i = 0; i < 10; i++)
      for (const sign of [-1, 1])
        at(
          0,
          11 - i * 8,
          () => {
            const n = 'M-1 3C-6 -10 -2 -20 1 -27C10 -17 4 -6 -1 3Z'
            seal(b, n, i % 3 ? G : cyan, P, 1.28)
            stroke('M0 0L1 -22L-1 -39', P, 1.1)
          },
          sign * (53 - i * 2.45),
          0.75,
          0.82,
        )
    stroke('M0 -78L0 74', P, 4)
    stroke('M0 -77L0 72', G, 1.9)
  }
  at(27, 36, grass, 33, 0.74)
  at(-32, 26, grass, -32, 0.91)
  at(2, -11, grass, 4, 1)
  stroke('M-3 60L-2 82L-5 104M-6 76L0 87M4 78L-2 91', P, 4)
  stroke('M-3 60L-2 82L-5 104', G, 1.8)
  const leaf = 'M1 98Q-50 49 -78 46Q-42 48 -24 60Z'
  fill(leaf, A)
  stroke(leaf, P, 2.2)
  seal(b, 'M-3 89C60 64 68 17 94 8Q63 12 46 54Z', G, P, 2)
  seal(b, 'M-13 83L9 80L10 88L-11 94Z', cyan, P, 2)
  stroke('M-10 86L4 84M0 89L8 86', A, 1.3)
}
const eucalyptus: Print = (b) => {
  const { G, A, P, stroke, at } = b
  stroke('M-56 108Q18 14 62 -99M-21 62L-35 -45M-30 -4L-66 -26', P, 6)
  stroke('M-56 108Q18 14 62 -99M-21 62L-35 -45M-30 -4L-66 -26', G, 3.3)
  const leaf = 'M0 0Q-37 -10 -31 -37C-27 -83 31 -81 32 -39Q36 -14 0 0Z'
  for (const [x, y, a, s] of [
    [-40, 85, -66, 0.84],
    [-23, 59, 61, 1],
    [-27, 10, -50, 0.87],
    [-36, -32, 6, 0.75],
    [3, 22, -11, 0.75],
    [15, 2, 79, 0.9],
    [34, -38, -8, 0.74],
    [43, -56, 57, 0.71],
    [53, -81, 21, 0.48],
  ]) {
    at(
      x,
      y,
      () => {
        seal(b, leaf, b.grade(-6, 0, 18, -65, P, A, G, cyan), P, 1.8)
        stroke(
          'M0 0Q-8 -32 2 -65M-3 -14L13 -23M-4 -20L-21 -30M-4 -29L17 -37M-2 -36L-20 -47M-3 -43L11 -53',
          P,
          1.1,
        )
      },
      a,
      s,
    )
  }
}
function rule(b: Pen, x: number, y: number, size: number, count: number, deg = 0) {
  b.at(
    x,
    y,
    () => {
      b.rect(0, 0, count * size, 1.4, b.G)
      for (let i = 0; i <= count; i++) b.rect(i * size, 0, i % 5 ? 1 : 2, i % 5 ? 5 : 12, b.G)
    },
    deg,
  )
}
function pin(b: Pen, x: number, y: number) {
  b.arc(x, y, 7, b.G, 1.25)
  b.rect(x - 11, y - 0.6, 22, 1.2, b.G)
  b.rect(x - 0.6, y - 11, 1.2, 22, b.G)
}
function wash(b: Pen, path: string) {
  const tone = mix(b.A, b.P, 0.68)
  b.fill(path, b.grade(50, 180, 950, 70, b.P, tone, b.A, b.P, b.shadow, b.P))
  b.stroke(path, b.A, 1.8)
  b.within(path, () => {
    for (let i = 0; i < 21; i++) {
      const x = i * 53,
        y = 66 + 24 * Math.sin(i * 6.43)
      b.fade(0.14, () => b.stroke(`M${x} ${y}l-24 175`, i % 2 ? b.G : b.black, 4 + ((i * 3) % 9)))
    }
  })
}
export const herbarium: Suite = {
  badges: [fern, anemone, meadow, eucalyptus],
  side(b) {
    const path =
      'M-5 40L74 43L83 36L272 53L306 44L287 149L323 157L309 162L443 174L499 170L554 176L665 148L709 148L736 63L752 56L758 31L915 12L932 8L1021 14V220L868 203L855 212L777 202L741 215L678 210L565 222L552 217L470 220L396 213L272 226L234 212L174 216L75 199L-2 209Z'
    wash(b, path)
    b.within(path, () => {
      b.fade(0.42, () => put(b, eucalyptus, 65, 134, 0.98, -12))
      put(b, fern, 168, 135, 1.2, 56)
      put(b, anemone, 256, 105, 0.52, -15)
      b.fade(0.46, () => put(b, fern, 899, 112, 1.53, -32))
      put(b, eucalyptus, 861, 82, 0.92, 29)
      put(b, anemone, 922, 147, 0.54)
    })
    b.stroke('M16 66L268 76L251 177L490 190L747 163L761 49L993 23', b.G, 1.25)
    rule(b, 301, 191, 6.45, 60, -1.8)
    pin(b, 282, 54)
    pin(b, 729, 166)
    put(b, meadow, 778, 84, 0.61, -22)
  },
  hood(b) {
    b.at(
      498,
      401,
      () => {
        const d = 'M-275 -234L252 -233L279 -179L277 176L236 240L-257 230Z'
        b.fill(d, b.grade(-216, -197, 181, 233, b.shadow, b.P, b.A, b.P))
        b.within(d, () => {
          b.fade(0.37, () => put(b, eucalyptus, 71, -17, 2.31, 18))
          put(b, fern, -14, 23, 2.28, 25)
          put(b, anemone, -96, -72, 1.08)
          put(b, anemone, 109, 73, 0.72, -29)
        })
        rule(b, -211, 202, 10, 42)
        pin(b, -239, -189)
        pin(b, 227, 189)
        b.stroke('M-216 -200L-216 161L224 160L223 -199Z', b.G, 1.2)
      },
      -8,
    )
  },
  roof(b) {
    for (const s of [-1, 1])
      b.at(
        s === 1 ? 0 : 1000,
        0,
        () => {
          b.fill('M87 -2L203 -3L92 1503L-13 1508Z', b.P)
          rule(b, 144, 26, 10, 145, 94)
          for (let i = 0; i < 4; i++) pin(b, 160 - 26 * i, 204 + i * 332)
        },
        0,
        s,
        1,
      )
    const sheet = 'M272 353L732 373L702 1097L248 1076Z'
    b.fill(sheet, b.grade(316, 439, 712, 1093, b.P, b.shadow, b.A))
    b.within(sheet, () => {
      b.fade(0.45, () => put(b, meadow, 592, 772, 3.36, 9))
      put(b, eucalyptus, 459, 713, 2.87, -14)
      put(b, anemone, 579, 935, 1.05, 12)
    })
    b.stroke('M228 399L688 333L764 1058L304 1118Z', b.P, 5)
    pin(b, 316, 409)
    pin(b, 636, 1011)
  },
  front(b) {
    const d = 'M112 179L509 282L891 176L830 358L485 333L127 388Z'
    wash(b, d)
    b.within(d, () => {
      put(b, fern, 276, 280, 0.97, 81)
      put(b, eucalyptus, 727, 262, 0.99, -86)
      put(b, anemone, 341, 301, 0.48)
    })
    rule(b, 387, 301, 8, 29, 1)
  },
  rear(b) {
    const d = 'M95 167L371 206L365 251L814 166L925 263L779 321L564 296L495 315L272 326L68 268Z'
    wash(b, d)
    b.within(d, () => {
      put(b, meadow, 255, 217, 1.04, -74)
      put(b, anemone, 318, 254, 0.64)
      put(b, fern, 726, 245, 0.96, 61)
    })
    rule(b, 363, 283, 9, 27, -5)
    pin(b, 182, 252)
  },
}
