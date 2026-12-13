import { pair, put, seal, type Pen, type Print, type Suite } from './paper'

const cream = '#fff6de'
function squares(b: Pen, x: number, y: number, d: number, n: number, m: number) {
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++)
      b.rect(x + i * d, y + j * d, d + 0.12, d + 0.12, (i + j) % 2 ? cream : b.black)
}
const roundel: Print = (b) => {
  const { arc, disk, rect, fill, stroke, at, black, P, A, G, white } = b
  disk(0, 0, 99, black)
  disk(0, 0, 96, cream)
  arc(0, 0, 89, P, 6)
  arc(0, 0, 83.5, black, 1)
  arc(0, 0, 89, A, 6.4, 94, 230)
  arc(0, 0, 89, G, 6.4, 238, 284)
  for (const y of [-1, 1])
    at(0, 60 * y, () => {
      rect(-40, -2.5, 80, 5, P)
      rect(-9, -2.5, 28, 5, A)
      rect(22, -2.5, 8, 5, cream)
      rect(25, -2.5, 5, 5, G)
      for (let i = -3; i <= 3; i++) rect(6 * i - 1.1, 6 * y - 1.5, 2.2, 3, black)
    })
  // Draw the slanted competition numerals directly, without type or logos.
  const two =
    'M-54 -13C-51 -35 -39 -45 -18 -45C3 -45 10 -33 4 -15C-.7 -1 -15 5 -27 13L-40 23H-3L-8 42H-67L-63 26Q-58 14 -37 0L-21 -11Q-11 -19 -15 -25C-20 -32 -31 -28 -33 -16L-34 -13Z'
  const seven = 'M14 -43H69L66 -27C42 -4 31 16 25 42H2C8 19 24 -7 43 -25H9Z'
  at(1, 3, () => fill(two + seven, A))
  fill(two + seven, black)
  stroke('M-43 -22Q-38 -38 -20 -38M21 -37H59', white, 1.7)
}
const flags: Print = (b) => {
  const { at, disk, white, P, black, A, G, stroke, fill } = b
  for (const sign of [1, -1])
    at(
      0,
      15,
      () => {
        const rod = 'M-41 69L56 -77'
        stroke(rod, black, 8)
        stroke(rod, G, 4)
        const f = (i: number, j: number) => {
          const x = 53 + 15.55 * i - 7.7 * j,
            y = -72 + 1.85 * i + 5.2 * Math.sin(i * 1.1) + 11.6 * j
          return `${x} ${y}`
        }
        at(0, 0, () => {
          const cells = []
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 6; i++) {
              const d = 'M' + f(i, j) + 'L' + f(i + 1, j) + ' ' + f(i + 1, j + 1) + ' ' + f(i, j + 1) + 'Z'
              cells.push(d)
              stroke(d, black, 4.3)
            }
          cells.forEach((d, i) => {
            const ink = (i + Math.floor(i / 6)) % 2 ? black : cream
            stroke(d, ink, 0.6)
            fill(d, ink)
          })
          stroke('M53 -72L22 -26', A, 4)
        })
        disk(56, -77, 6, black)
        disk(56, -78, 3.4, G)
      },
      0,
      sign,
      1,
    )
  seal(b, 'M-34 7L0 -5L34 7Q31 43 0 58Q-31 43 -34 7Z', P, black, 5)
  stroke('M-27 12L0 2L27 12Q23 37 0 49Q-23 37 -27 12Z', cream, 2)
  fill('M-9 10H8L3 23H14L-8 44L-3 29H-14Z', A)
  disk(0, 19, 2, white)
}
const wings: Print = (b) => {
  const { black, P, A, G, stroke, arc, fill, disk, at, repeat } = b
  for (const sign of [1, -1])
    at(
      0,
      0,
      () => {
        const blade = 'M12 -15Q35 -35 66 -31L144 -24L117 -8L90 -9L101 -3L85 6L55 6L70 13L52 22L26 18Z'
        seal(b, blade, cream, black, 4)
        fill('M32 -15Q54 -28 115 -21L112 -18Q63 -21 32 -10Z', P)
        fill('M36 -6L95 -5L79 1H39Z', A)
        stroke('M40 11L52 13', black, 2)
        at(0, 2, () => {
          stroke('M6 52Q46 53 61 31', black, 3)
          for (let i = 0; i < 6; i++)
            at(
              0,
              0,
              () => {
                seal(b, 'M0 51Q-12 52 -17 39Q-6 39 0 51Z M-1 53Q-7 64 -19 62Q-15 53 -1 53Z', G, black, 1.4)
              },
              -12 * i,
              1 + i * 0.025,
            )
        })
      },
      0,
      sign,
      1,
    )
  disk(0, 0, 40, black)
  disk(0, 0, 34, G)
  disk(0, 0, 29, P)
  repeat(6, () => stroke('M0 -23V-10', cream, 4))
  disk(0, 0, 11, A)
  arc(0, 0, 9, cream, 2)
}
const paddock: Print = (b) => {
  const { black, A, P, G, rect, disk, stroke, at, fill } = b
  seal(b, 'M-143 -42H151L143 42H-151Z', cream, black, 4)
  rect(-131, -32, 76, 64, P)
  at(-93, 0, () => {
    disk(0, 0, 26, cream)
    disk(0, 0, 22, P)
    stroke('M-11 -14L-16 3L-2 14L16 -12M-6 -14L-11 1L-2 8L13 -14', G, 3)
  })
  at(-43, -32, () => squares(b, 0, 0, 16, 3, 4))
  rect(16, -32, 54, 64, A)
  fill('M31 19L36 1H28L47 -20H58L46 -6H55L39 19Z', cream)
  rect(81, -32, 49, 64, black)
  for (let i = 0; i < 3; i++) at(102, (i - 1) * 13, () => fill('M-14 -4H17L13 4H-18Z', i === 1 ? G : cream))
}

function rails(b: Pen) {
  const { fill, stroke, P, A, G, black } = b
  fill('M281 -14H448L423 1520H185Z', P)
  fill('M274 -14H309L222 1520H175Z', A)
  stroke('M266 -20L161 1520M458 -10L437 1520', black, 4)
  stroke('M319 -10L241 1520', cream, 9)
  stroke('M330 -10L256 1520', G, 4)
}

export const vitesse: Suite = {
  badges: [flags, roundel, paddock, wings],
  side(b) {
    const { P, A, G, black, stroke, fill, grade, within } = b
    const shell =
      'M-6 84C101 89 127 40 202 61C271 79 228 154 367 176L550 167C727 158 721 53 843 32Q969 7 1014 12L1014 223L-6 223Z'
    fill(shell, grade(240, 71, 244, 226, P, black, P))
    stroke(shell, cream, 4)
    const c = 'M-20 107C130 122 125 50 204 76C240 89 239 179 355 181L555 174C757 167 762 54 876 44L1010 21'
    stroke(c, A, 16)
    stroke(c, cream, 2.7)
    stroke('M-15 89Q83 95 145 62M660 136Q745 97 794 47Q820 20 1008 7', P, 3)
    within('M766 62L1000 19V89L833 70Z', () => b.at(753, 69, () => squares(b, 0, -38, 14, 20, 7), -8))
    fill('M-3 183L123 156L250 165Q396 236 708 154L1014 91V144L826 187L608 214L-3 226Z', A)
    fill('M228 171Q445 235 729 154L718 166Q432 240 232 190Z', cream)
    stroke('M239 153Q391 228 751 146', G, 2.5)
    stroke('M0 206L1000 183', black, 9)
    stroke('M0 206L1000 183', cream, 2)
    for (let i = 0; i < 3; i++)
      b.at(16 + i * 13, 130 - i * 2, () => fill('M0 0L12 -2L-4 30L-14 31Z', cream))
  },
  hood(b) {
    rails(b)
    b.within('M254 182L428 183L427 267L248 265Z', () => squares(b, 230, 181, 22, 10, 4))
    put(b, roundel, 501, 425, 1.66)
    put(b, wings, 508, 636, 0.49)
    b.stroke('M765 31Q868 356 666 720', b.A, 13)
    b.stroke('M782 37Q886 352 683 720', b.P, 5)
  },
  roof(b) {
    rails(b)
    pair(b, () => {
      b.stroke('M129 -10Q111 396 77 950L12 1514', b.P, 77)
      b.stroke('M138 -10Q122 400 90 950L29 1514', b.A, 16)
      b.stroke('M124 -10Q107 400 75 950L13 1514', cream, 4)
    })
    put(b, wings, 529, 751, 2.16)
    put(b, paddock, 530, 975, 0.91)
  },
  front(b) {
    const { A, P, G, stroke, fill } = b
    pair(b, () => {
      fill('M27 146Q194 256 368 297L295 356L65 333Z', P)
      stroke('M35 125Q204 240 355 279', A, 19)
      stroke('M85 173Q241 279 314 282', cream, 4)
      b.within('M113 287L335 320L288 367H97Z', () => squares(b, 96, 280, 16, 16, 6))
    })
    fill('M314 0H426L422 346H302Z', P)
    stroke('M310 -6L298 345', A, 19)
    stroke('M333 175L328 346', G, 5)
    stroke('M96 417Q496 395 905 417', P, 12)
  },
  rear(b) {
    const { A, P, G, stroke, fill } = b
    fill('M0 202Q500 283 1000 202V380Q500 279 0 380Z', P)
    stroke('M0 190Q501 271 1000 190', A, 17)
    stroke('M0 238Q501 298 1000 238', cream, 2.6)
    pair(b, () => {
      b.at(64, 270, () => squares(b, 0, 0, 15, 15, 4), 4)
      stroke('M128 354L363 314', G, 5)
      fill('M137 132L333 144L290 178L119 190Z', A)
    })
    put(b, wings, 500, 294, 0.67)
  },
}
