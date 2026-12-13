import { put, seal, type Pen, type Print, type Suite } from './paper'

const paper = '#fff5d8'
function haze(b: Pen, x: number, y: number, s: number, c = paper) {
  b.at(
    x,
    y,
    () => {
      b.fill(
        'M-135 8H-54A7 7 0 0 0 -54 -6H-71A10 10 0 0 1 -71 -26H-3A11 11 0 0 1 19 -26H62A7 7 0 0 1 62 -12H15A6 6 0 0 0 15 0H127Q143 8 127 13H57A6 6 0 0 0 57 25H78L77 29H-53V24H4Q14 14 4 13H-135Z',
        c,
      )
      b.stroke('M-69 -20H-20M-101 20H-71M72 -16H107', c, 3)
    },
    0,
    s,
  )
}
const breaker: Print = (b) => {
  const { P, G, black, light, stroke, fill } = b
  const curl =
    'M-113 79C-69 45 -78 -58 -6 -77C48 -92 95 -45 60 -10C62 -45 24 -49 15 -15Q1 27 108 60Q79 73 51 64Q15 96 -38 78Q-68 90 -113 79Z'
  seal(b, curl, b.grade(-5, -58, -26, 64, light, P, black), black, 3)
  for (let i = 0; i < 8; i++) {
    const d = `M${-96 + 13 * i} ${72 + (i % 3)}C${-59 + 12 * i} 23 ${-68 + 8 * i} ${-48 + 10 * i} ${-8 + 2 * i} ${-68 + 8 * i}`
    stroke(d, i % 3 ? paper : G, 1.25 + (i % 2))
  }
  fill('M-48 78C-15 27 -30 -15 -1 -37Q-8 -14 10 27Q13 49 94 60Q19 63 -4 18Q5 48 -48 78Z', P)
  stroke('M-37 76Q-1 45 -9 -8Q-1 57 54 61M-7 74Q21 47 41 65M15 1Q43 45 80 49', light, 2.1)
  const spume =
    'M-92 49Q-60 9 -68 -11C-54 -3 -58 -30 -59 -36Q-46 -13 -42 -49Q-50 -66 -26 -58Q-35 -72 -17 -78Q-25 -90 -6 -91Q8 -91 11 -80Q31 -93 43 -74Q72 -71 76 -49Q89 -35 81 -17Q76 -9 73 0Q66 -19 69 -25Q59 -26 59 -2Q45 -16 50 -31Q37 -35 38 -19Q24 -28 41 -44Q13 -45 10 -18Q4 -32 14 -42Q-3 -37 -10 -13Q-12 -34 -2 -47Q-32 -44 -39 -2Q-46 -15 -42 -22Q-62 -16 -57 13Q-73 8 -92 49Z'
  seal(b, spume, paper, black, 2.4)
  stroke('M-45 -35Q-27 -51 -15 -51M-24 -67Q20 -87 52 -55M11 -54Q32 -65 47 -50M60 -42Q66 -44 72 -36', P, 2)
  for (const [x, y, r] of [
    [-79, -12, 4],
    [-64, -42, 2],
    [-50, -59, 3],
    [-27, -86, 3],
    [22, -99, 4],
    [47, -89, 2],
    [80, -67, 4],
    [94, -45, 2],
    [94, -19, 4],
    [85, -3, 2],
    [46, 3, 3],
    [28, -7, 2],
    [66, 18, 5],
    [85, 32, 2],
  ]) {
    b.disk(x, y, r + 1.4, black)
    b.disk(x, y, r, paper)
  }
}
const crane: Print = (b) => {
  const { black, P, A, G, fill, stroke, at } = b
  const legs = 'M-29 25L-104 50L-119 49M-22 29L-94 58L-116 61'
  stroke(legs, paper, 4.6)
  stroke(legs, black, 2.4)
  const far = 'M-14 24Q12 -38 76 -92Q59 -41 61 -35Q41 -3 12 27Z'
  seal(b, far, paper, black, 3.1)
  fill('M35 -48L76 -92L59 -42L57 -56L45 -25L43 -39L34 -18Z', black)
  const trunk =
    'M-62 42L-49 25Q-11 4 33 17C57 23 65 36 64 17C57 -15 77 -36 96 -23L105 -18Q98 -10 86 -12C69 -16 75 3 78 25Q76 55 35 42Q8 34 -19 41Q-39 49 -62 42Z'
  seal(b, trunk, paper, black, 3)
  fill('M-69 42L-51 29L-20 29L-43 37L-30 36L-49 47Z', P)
  seal(b, 'M96 -23L134 -14L97 -14Z', black, paper, 1.1)
  fill('M78 -24Q84 -34 98 -23L94 -20Q87 -26 78 -20Z', A)
  b.disk(91, -18, 2.2, black)
  stroke('M68 29C77 4 56 -3 81 -19', black, 3.8)
  const wing =
    'M14 25C11 -3 -13 -63 -111 -88Q-91 -75 -104 -75L-79 -55L-89 -58L-55 -23L-67 -29Q-54 -6 -34 1L-41 -1Q-37 21 14 25Z'
  seal(b, wing, paper, black, 3)
  fill(
    'M-6 4Q-63 -13 -111 -88Q-84 -69 -104 -75L-79 -55L-89 -58L-55 -23L-67 -29Q-54 -6 -34 1L-41 -1Q-35 20 7 22Z',
    black,
  )
  for (let i = 0; i < 6; i++)
    at(-4, 2 - i * 4, () => stroke('M0 0Q-29 -24 -48 -34', P, 2), i * 4, 0.6 + i * 0.09)
  stroke('M-12 -5Q-25 -38 -77 -68M0 14Q-18 -2 -38 -6', G, 2.5)
}
function needles(b: Pen, x: number, y: number, r: number) {
  b.at(
    x,
    y,
    () => {
      b.fill('M-46 -4Q-50 -23 -22 -21Q-23 -43 3 -36Q25 -40 24 -23Q54 -25 45 -2Q8 -14 -46 -4Z', b.black)
      for (let i = 0; i < 13; i++) {
        b.at(
          0,
          0,
          () => {
            b.stroke('M0 0Q5 -16 0 -30', i % 3 ? b.P : b.G, 1.7)
          },
          i * 11 - 66,
          0.89 + Math.cos(i * 7) * 0.12,
        )
      }
    },
    0,
    r,
  )
}
const pineCape: Print = (b) => {
  const { black, G, P, stroke, fill } = b
  fill('M-145 69L115 63L79 49L64 30L24 40L-43 38L-71 48Z', P)
  const d = 'M-89 55L-23 22L6 9L-10 -26L-6 -49M-21 19L-53 10L-60 -19M-4 -12L35 -21L66 -46M12 3L57 10L92 -2'
  stroke(d, black, 8)
  stroke('M-74 54L-22 29L15 11L-1 -17M29 -13L65 -41', G, 2)
  needles(b, -55, -7, 1.08)
  needles(b, -3, -43, 0.96)
  needles(b, 53, -31, 0.85)
  needles(b, 93, -3, 1.04)
  needles(b, 45, 14, 0.57)
  stroke('M-77 76H123M-19 84H67M-102 84H-43', G, 3)
}
const pine: Print = (b) => {
  b.disk(36, -20, 71, b.A)
  haze(b, -6, -38, 0.8)
  pineCape(b)
}
const boat: Print = (b) => {
  const { A, G, P, black, fill, stroke } = b
  b.disk(36, -24, 68, A)
  haze(b, 70, -28, 0.34)
  stroke('M-9 -106V49M-54 43L-9 -91L98 19', black, 3)
  seal(b, 'M-2 -89Q54 -58 58 18Q31 2 -10 22Z', paper, black, 3)
  seal(b, 'M-18 -65Q-38 -25 -66 10Q-41 6 -19 16Z', G, black, 2.5)
  for (let i = 0; i < 7; i++)
    stroke(`M${-5 - i * 0.5} ${-65 + 13 * i}Q20 ${-55 + 9 * i} ${19 + 5 * i} ${-68 + 13 * i}`, P, 1.7)
  seal(b, 'M-98 16Q-22 48 110 11L69 59L-53 70Z', P, black, 4)
  fill('M-76 34Q-23 55 94 26L54 50L-32 58Z', G)
  for (let i = 0; i < 5; i++) stroke(`M${-28 + 16 * i} 43l-21 36`, black, 3)
  stroke('M-111 69Q-17 48 94 65M-82 77Q54 60 103 73', P, 5)
  stroke('M-24 83L44 78M52 87L99 83', G, 3)
}
function swell(b: Pen) {
  const { P, G, black, light, stroke, fill } = b
  fill('M-10 134Q101 112 234 170Q334 215 524 177T800 152Q941 101 1010 108V260H-10Z', P)
  fill('M-4 205Q236 136 360 201T656 170Q773 139 1007 147V250H-26Z', black)
  for (let i = 0; i < 8; i++)
    b.at(0, 3.8 * i, () => {
      stroke(
        'M-6 129Q85 104 232 162Q338 202 507 170C738 116 699 177 1009 103',
        i % 2 ? light : i % 3 ? paper : G,
        i % 3 ? 1.2 : 2.7,
      )
    })
  stroke('M163 167Q296 223 412 195T684 165M550 201Q790 128 1050 151', paper, 4)
}
export const estuary: Suite = {
  badges: [breaker, crane, pine, boat],
  side(b) {
    b.disk(839, 91, 80, b.A)
    haze(b, 823, 62, 0.94)
    b.fill('M527 166L658 147L761 94L787 108L849 71L957 139L1000 120V209H520Z', b.P)
    b.fill('M672 138L761 94L787 108L849 71L904 105L861 91L865 111L837 94L787 118L752 108Z', paper)
    swell(b)
    put(b, breaker, 147, 133, 0.9, -9)
    put(b, breaker, 265, 156, 0.52, 12)
    put(b, crane, 827, 82, 0.49, -1)
    put(b, pineCape, 962, 126, 0.57, -5)
    haze(b, 168, 80, 0.34, b.G)
  },
  hood(b) {
    const { A, G, black, P } = b
    b.disk(510, 397, 191, A)
    haze(b, 372, 319, 1.5)
    haze(b, 636, 475, 0.91, G)
    b.fill('M97 597Q318 543 432 580L664 429L931 633L813 655L131 676Z', P)
    b.fill('M664 429L753 497L683 472L694 502L649 467L589 502Z', paper)
    b.stroke('M153 637Q488 524 800 622', black, 21)
    put(b, crane, 498, 390, 1.68, -9)
    put(b, breaker, 305, 571, 1.14, -14)
    put(b, breaker, 510, 597, 0.82, 6)
    put(b, pineCape, 737, 562, 0.84)
  },
  roof(b) {
    for (const k of [-1, 1])
      b.at(
        k === 1 ? 0 : 1000,
        0,
        () => {
          b.fill('M96 0L184 0L123 821L46 1557L-29 1535L58 694Z', b.P)
          for (let i = 0; i < 17; i++)
            b.at(
              141 - i * 7.1,
              i * 93,
              () => {
                for (let j = 0; j < 4; j++) b.arc(0, 0, 52 + j * 9, j === 3 ? b.G : paper, 3, 163, 352)
              },
              6,
            )
        },
        0,
        k,
        1,
      )
    b.disk(466, 669, 297, b.A)
    haze(b, 610, 553, 2.11)
    put(b, crane, 495, 670, 2.65, -18)
    put(b, crane, 646, 851, 1.08, -8)
    put(b, pineCape, 429, 964, 1.69)
  },
  front(b) {
    b.at(0, 149, () => swell(b), 0, 1, 0.88)
    put(b, breaker, 291, 279, 0.89)
    put(b, breaker, 687, 287, -0.76, -5, 0.76)
    haze(b, 484, 311, 0.69)
  },
  rear(b) {
    b.at(0, 135, () => swell(b), 0, 1, 0.83)
    put(b, boat, 679, 232, 0.99)
    put(b, pineCape, 221, 200, 0.85)
    put(b, breaker, 379, 269, 0.76, -6)
  },
}
