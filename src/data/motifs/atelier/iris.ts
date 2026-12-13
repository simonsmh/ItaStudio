import { mix } from '../../../studio/colors'
import { pair, put, ray, seal, type Pen, type Print, type Suite } from './paper'

const ivory = '#fff3cf'
function brass(b: Pen, x = -85, y = -60, u = 70, v = 66) {
  const umber = mix(b.G, b.black, 0.43)
  return b.grade(x, y, u, v, umber, b.G, ivory, b.G, umber, b.G, ivory)
}
function gem(b: Pen, x: number, y: number, r: number, hue = b.A) {
  const { disk, arc, black, G } = b
  disk(x, y, r + 2, black)
  disk(x, y, r, b.grade(x, y - r, x, y + r, ivory, hue, b.shade, black))
  arc(x, y, r, G, r * 0.16)
  arc(x, y, 0.71 * r, ivory, 0.105 * r, 197, 262)
  disk(x - 0.3 * r, y - 0.46 * r, r * 0.158, '#ffffff')
}
const irisBloom: Print = (b) => {
  const { P, A, G, white, black, flash, shade, stroke, at, fill } = b
  const folds =
    'M0 10C-12 -24 -44 -37 -31 -69Q-16 -60 -19 -84C-8 -79 -7 -94 1 -103C12 -86 20 -89 25 -81Q19 -61 31 -71C36 -34 13 -26 0 10Z'
  const wine = b.grade(-22, -92, 13, 4, ivory, flash, A, shade, P)
  for (const [a, s] of [
    [-47, 0.77],
    [50, 0.8],
    [-4, 1],
  ])
    at(
      0,
      0,
      () => {
        seal(b, folds, wine, black, 3)
        stroke(folds, brass(b), 1.15)
        for (let i = -2; i < 3; i++)
          stroke(`M0 -5Q${i * 16} -58 ${i * 7} ${-89 + Math.abs(i) * 7}`, i ? shade : G, i ? 1 : 2)
        stroke('M-14 -68Q-6 -65 -2 -83', white, 1.8)
      },
      a,
      s,
    )
  const fall = 'M0 -1C-19 -28 -57 -28 -72 -3Q-68 7 -93 16Q-75 22 -82 31Q-66 30 -68 44C-44 57 -11 39 0 -1Z'
  for (const k of [-1, 1])
    at(
      0,
      0,
      () => {
        seal(b, fall, b.grade(-51, -18, -40, 41, A, shade, A, flash), black, 3.5)
        stroke(fall, G, 1.2)
        for (let i = 0; i < 5; i++) stroke(`M-11 0Q-52 2 ${-43 - 7 * i} ${39 - i * 6}`, shade, 0.95)
        fill('M-1 0Q-39 -17 -56 15Q-25 4 -14 17Z', ivory)
        stroke('M-7 3L-45 11', G, 4)
        stroke('M-2 1Q-45 -41 -64 -9Q-31 -18 -2 1Z', G, 1.45)
      },
      k === 1 ? 0 : 9,
      k,
      1,
    )
  const lip =
    'M3 -4C27 15 5 25 28 44C43 57 31 80 21 77Q19 89 3 85Q-9 86 -17 76C-49 79 -42 53 -29 45Q-10 27 -11 1Z'
  seal(b, lip, b.grade(0, 8, 4, 80, P, shade, A, ivory), black, 3.8)
  stroke(lip, G, 1.2)
  for (let i = -3; i < 4; i++) stroke(`M-4 18Q${i * 2} 49 ${i * 9} ${77 - Math.abs(i) * 5}`, shade, 1.25)
  fill('M-8 0Q-17 40 -1 52Q12 20 6 3Z', ivory)
  stroke('M-1 9L-1 38', G, 4)
  gem(b, -2, 0, 7)
}
const darner: Print = (b) => {
  const { A, G, P, black, stroke, at, fill } = b
  for (const sign of [1, -1])
    at(
      0,
      0,
      () => {
        const wing = 'M4 -7C22 -33 55 -74 107 -66Q118 -54 92 -38C55 -12 21 -8 4 -7Z'
        const hind = 'M9 2C56 -12 90 -6 106 9C116 28 70 42 51 27Q28 10 9 2Z'
        for (const d of [wing, hind]) {
          seal(b, d, b.grade(22, 2, 106, -41, P, A, ivory, G), black, 5)
          stroke(d, G, 2)
        }
        fill('M20 -16Q72 -67 96 -61Q91 -42 20 -16ZM17 3Q80 6 95 21Q68 32 17 3Z', P)
        stroke(
          'M7 -10Q52 -21 106 -63M7 1Q58 -3 101 16M58 -34L54 -49M71 -42L73 -58M83 -51L89 -41M70 -41L74 -32M63 3L50 23M80 10L69 29M68 4L74 -4M36 2L34 10',
          G,
          1.45,
        )
        gem(b, 88, -56, 4.3, A)
        gem(b, 86, 18, 4, G)
        stroke('M4 -17C18 -44 31 -35 21 -29', black, 2)
      },
      0,
      sign,
      1,
    )
  for (let i = 0; i < 7; i++) gem(b, 0, 17 + 8.2 * i, 5.6 - i * 0.42, i % 2 ? G : A)
  gem(b, 0, -20, 7, G)
  b.at(0, -1, () => gem(b, 0, 0, 11), 0, 1, 1.35)
  ray(b, -4, -8, 4, '#fff')
}
const scroll: Print = (b) => {
  const { black, P, G, fill, stroke, at } = b
  for (const side of [-1, 1])
    at(
      0,
      0,
      () => {
        const leaf = 'M0 12C34 -52 116 -36 151 -62Q133 -18 98 -18C54 -19 18 -6 0 12Z'
        seal(b, leaf, P, black, 3)
        stroke(leaf, brass(b), 2)
        fill('M38 -10Q124 -44 137 -47Q119 -24 96 -25Z', G)
        const curl = 'M0 15C43 -18 126 -15 111 21C105 38 77 35 77 18Q78 6 89 11'
        stroke(curl, black, 8)
        stroke(curl, G, 4)
        gem(b, 90, 12, 4)
        const spur = 'M4 17Q44 -9 68 37Q48 38 4 17Z'
        seal(b, spur, b.A, black, 3)
        stroke(spur, G, 1.3)
        stroke('M37 38Q38 55 63 52M8 25L29 58', black, 2)
        gem(b, 63, 52, 4, G)
      },
      0,
      side,
      1,
    )
  seal(b, 'M0 -43L21 9L0 68L-21 9Z', black, G, 3)
  at(0, 8, () => gem(b, 0, 0, 13), 0, 0.92, 1.8)
}
const eye: Print = (b) => {
  const { black, P, A, G, stroke, at, fill } = b
  for (const s of [-1, 1])
    at(
      0,
      0,
      () => {
        for (let i = 0; i < 15; i++) {
          const y = -71 + i * 12,
            x = 30 + 36 * Math.sin((i + 0.2) * 0.196)
          const d = `M1 ${y}Q${x} ${y - 29} ${x - 8} ${y - 51}Q${x + 6} ${y - 25} 0 ${y + 15}Z`
          seal(b, d, i % 3 ? P : A, black, 3)
          stroke(`M2 ${y + 5}Q${x - 7} ${y - 25} ${x - 9} ${y - 46}`, G, 1.2)
        }
      },
      0,
      s,
      1,
    )
  fill('M-2 113L0 -31L5 104Z', G)
  const plum = 'M0 -104C42 -66 63 -7 0 30C-63 -7 -42 -66 0 -104Z'
  seal(b, plum, brass(b), black, 5)
  at(0, -10, () => fill(plum, P), 0, 0.82)
  at(0, -14, () => fill(plum, A), 0, 0.64)
  gem(b, 0, -39, 17, P)
}
export const iris: Suite = {
  badges: [irisBloom, darner, scroll, eye],
  side(b) {
    const { P, G, black, A, fill, stroke } = b
    const deep =
      'M-10 84Q80 49 164 72C314 108 255 220 466 196C683 170 696 60 883 32Q975 14 1010 31V250H-15Z'
    fill(deep, b.grade(0, 39, 0, 215, P, black, P))
    stroke(deep, G, 2.8)
    const whip =
      'M-11 136C186 6 235 165 130 159C67 155 109 87 147 124C175 154 61 126 114 99C224 46 261 196 423 202C703 214 750 26 914 56C991 68 977 162 885 155C816 151 833 77 877 87Q917 100 891 122'
    stroke(whip, black, 9)
    stroke(whip, brass(b, 10, 80, 732, 140), 4)
    const grass =
      'M-10 156Q102 117 222 156C311 185 357 230 588 194Q783 164 1010 86Q836 176 594 203C397 242 286 180 214 168Q109 136 -10 184Z'
    seal(b, grass, A, G, 1.8)
    stroke('M16 189Q143 158 298 202T715 189T1002 137', G, 1.4)
    for (let i = 0; i < 15; i++) gem(b, 278 + i * 32, 190 + 16 * Math.sin(i * 0.26), 2.1, i % 2 ? A : G)
    put(b, irisBloom, 226, 92, 0.49, -19)
    put(b, eye, 837, 87, 0.71, 56)
    put(b, irisBloom, 904, 115, 0.73, 22)
    put(b, irisBloom, 789, 101, 0.37, -32)
    put(b, scroll, 499, 194, 0.33)
  },
  hood(b) {
    const { P, G, black, stroke } = b
    const shield = 'M500 128Q598 226 756 210Q744 479 500 716Q256 479 244 210Q402 226 500 128Z'
    seal(b, shield, b.grade(246, 243, 748, 630, P, black, P), G, 8)
    pair(b, () => {
      const curl = 'M501 704C316 484 95 59 380 226C452 261 332 373 326 272C324 233 386 255 349 281'
      stroke(curl, black, 21)
      stroke(curl, brass(b), 9)
      stroke('M494 669C251 257 496 182 494 469C492 550 353 482 422 405', G, 4)
      put(b, irisBloom, 334, 327, 0.97, -30)
      put(b, irisBloom, 382, 481, 0.84, -25)
    })
    put(b, darner, 500, 418, 1.68)
    put(b, scroll, 500, 545, 0.92)
    gem(b, 500, 625, 12)
  },
  roof(b) {
    pair(b, () => {
      seal(b, 'M93 -39Q142 810 0 1500L149 1480Q169 891 204 -4Z', b.P, b.black, 9)
      for (let i = 0; i < 4; i++) {
        const y = i * 373,
          x = 137 - i * 18
        b.at(x, y, () => {
          b.stroke('M0 0C-60 149 59 183 0 373M0 0C59 149 -60 183 0 373', b.G, 9)
          gem(b, 0, 193, 14)
        })
      }
    })
    b.at(500, 725, () => {
      for (let i = 0; i < 11; i++)
        b.at(
          0,
          0,
          () => {
            const fan = 'M-8 226Q-93 5 -44 -170Q-34 -256 0 -344Q104 -190 8 225Z'
            seal(b, fan, b.P, b.G, 5)
            put(b, eye, 0, -181, 0.67)
          },
          (i - 5) * 12,
        )
      put(b, irisBloom, 0, 117, 2.31)
      put(b, scroll, 0, 306, 1.21)
    })
  },
  front(b) {
    const { P, G, black, stroke } = b
    pair(b, () => {
      const branch = 'M496 322Q336 154 158 241Q222 372 496 322Z'
      seal(b, branch, P, G, 5)
      put(b, irisBloom, 301, 275, 0.71, -33)
      stroke('M201 353Q348 390 466 331', black, 12)
      stroke('M201 353Q348 390 466 331', G, 5)
    })
    put(b, scroll, 500, 301, 0.79)
  },
  rear(b) {
    const { P, black, G, stroke } = b
    seal(b, 'M54 155Q500 344 946 155L915 314Q500 257 84 315Z', P, black, 11)
    stroke('M60 151Q515 332 947 150M83 314Q500 259 919 314', G, 5)
    pair(b, () => {
      put(b, eye, 245, 228, 1, -64)
      put(b, irisBloom, 322, 252, 0.56, -5)
    })
    put(b, darner, 500, 255, 0.81)
  },
}
