import type { Edition, Part } from './spec'
import type { Paint } from '../studio/types'
import { mix } from '../studio/colors'

type Ctx = CanvasRenderingContext2D
type Ink = string | CanvasGradient
type Draw = Part['draw']
const pi = Math.PI

// All motifs share the same lacquer, shell white and two-tone leaf. Tiny
// inclusions are seeded so the panel looks identical at every export size.
function lacquer(c: Ctx, p: Paint) {
  const { primary: red, accent: pink, line: gold, base } = p
  const plum = mix(base, '#181e36', 0.82),
    ink = mix(plum, '#121523', 0.67)
  const rice = mix(pink, '#fff4df', 0.87),
    petal = mix(pink, rice, 0.62)
  const pale = mix(gold, rice, 0.61),
    brass = mix(gold, red, 0.41)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const fill = (path: string, col: Ink, line?: Ink, w = 1) => {
    const a = new Path2D(path)
    c.fillStyle = col
    c.fill(a)
    if (line) {
      c.lineWidth = w
      c.strokeStyle = line
      c.stroke(a)
    }
  }
  const line = (path: string, col: Ink, w = 1) => {
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke(new Path2D(path))
  }
  const disc = (x: number, y: number, r: number, col: Ink, edge?: Ink, w = 1) => {
    c.beginPath()
    c.arc(x, y, r, 0, 2 * pi)
    c.fillStyle = col
    c.fill()
    if (edge) {
      c.lineWidth = w
      c.strokeStyle = edge
      c.stroke()
    }
  }
  const place = (x: number, y: number, s: number, angle: number, fn: () => void, sy = s) => {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(s, sy)
    fn()
    c.restore()
  }
  const clip = (path: string, fn: () => void) => {
    c.save()
    c.clip(new Path2D(path))
    fn()
    c.restore()
  }
  const grad = (x: number, y: number, u: number, v: number, ...cols: string[]) => {
    const g = c.createLinearGradient(x, y, u, v)
    cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col))
    return g
  }
  const leaf = (x: number, y: number, u: number, v: number) =>
    grad(x, y, u, v, brass, gold, pale, gold, brass, gold, pale)
  function dust(x: number, y: number, w: number, h: number, n: number, seed: number) {
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    c.save()
    const alpha = c.globalAlpha
    for (let i = 0; i < n; i++) {
      c.globalAlpha = alpha * (0.18 + 0.6 * random())
      const a = x + random() * w,
        b = y + random() * h,
        r = 0.25 + random() ** 5 * 2.5
      c.fillStyle = i % 3 ? gold : pale
      c.fillRect(a, b, r, r * (0.44 + random()))
    }
    c.restore()
  }
  // Asanoha on the brocade and seigaiha on the pale silk of the sash.
  function textile(w: number, h: number, r: number, waves = false) {
    const dx = waves ? 2 * r : r * 3,
      dy = waves ? r * 0.8 : r * 0.8660254
    c.beginPath()
    for (let row = 0; row < h / dy + 2; row++) {
      for (let x = -dx * (row % 2) * 0.5; x < w + r; x += dx) {
        const y = row * dy
        if (waves) {
          const a = Math.asin(0.2)
          for (let j = 1; j <= 4; j++) {
            const radius = (r * j) / 4
            c.moveTo(x - radius * Math.cos(a), y - radius * 0.2)
            c.arc(x, y, radius, pi + a, 2 * pi - a)
          }
        } else {
          for (let j = 0; j < 6; j++) {
            const a = (j * pi) / 3
            const u = x + Math.cos(a) * r,
              v = y + Math.sin(a) * r
            c.moveTo(x, y)
            c.lineTo(u, v)
            c.lineTo(x + Math.cos(a + pi / 3) * r, y + Math.sin(a + pi / 3) * r)
            c.lineTo(x + Math.cos(a + pi / 6) * r * 0.58, y + Math.sin(a + pi / 6) * r * 0.58)
            c.lineTo(u, v)
          }
        }
      }
    }
    c.strokeStyle = waves ? brass : pink
    c.lineWidth = waves ? r * 0.049 : r * 0.028
    c.save()
    c.globalAlpha *= waves ? 0.28 : 0.18
    c.stroke()
    c.restore()
  }
  const sakura = (x: number, y: number, r: number, a: number, light = false) => {
    place(x, y, r / 20, a, () => {
      const shade = grad(
        0,
        -19,
        0,
        20,
        rice,
        light ? rice : mix(pink, petal, 0.4),
        light ? petal : mix(red, pink, 0.75),
      )
      for (let j = 0; j < 5; j++) {
        c.rotate(pi * 0.4)
        fill(
          'M0 1C-4-1-11-8-7-16Q-5-20-2-20L0-17 2-20Q6-20 8-14C10-7 3 0 0 1Z',
          shade,
          light ? gold : red,
          0.8,
        )
        fill('M0 1Q-5-3-4-12Q-2-9 0-6L4-14Q5-5 0 1', light ? pink : mix(red, pink, 0.62))
        line('M0 -1L-1 -12M1 -3L5 -10', rice, 0.44)
      }
      disc(0, 0, 2.8, red)
      for (let i = 0; i < 10; i++) {
        c.rotate(pi / 5)
        line('M0 0L1 -6', gold, 0.66)
        disc(1, -6, 0.72, pale)
      }
    })
  }
  const flake = (x: number, y: number, s: number, angle: number) => {
    place(x, y, s, angle, () => {
      fill('M0 0C-3-2-6-8-2-12L0-10 2-12C6-10 4-3 0 0', grad(-4, -12, 2, 0, rice, pink, red), petal, 0.29)
    })
  }
  const bough = (x: number, y: number, s: number, angle: number, flip = false) => {
    place(
      x,
      y,
      flip ? -s : s,
      angle,
      () => {
        fill(
          'M-12 8L20-3 41-6 66-19 91-20 113-31 143-37 115-28 97-15 68-13 42 1 22 2-10 18ZM35-2L36-24 58-44 40-22 41-3ZM74-15L94 1 125 2 91 5 67-13Z',
          plum,
          brass,
          0.9,
        )
        line('M24 1L60-16 90-18M99-22L107-47 121-59M52-14L68-39 82-47M101 0L119 13', gold, 1.35)
        for (const [u, v, r, a, l] of [
          [46, -35, 8, 0.5, 0],
          [88, -20, 15, 0.1, 1],
          [87, -2, 8, 1, 0],
          [119, 5, 13, 2, 1],
          [111, -46, 10, -0.5, 1],
          [137, -36, 7, 1, 0],
          [59, -14, 19, 0.25, 0],
          [36, -10, 11, -0.6, 1],
          [18, 2, 15, 1, 0],
          [69, 6, 7, 0.3, 1],
        ])
          sakura(u, v, r, a, !!l)
      },
      s,
    )
  }
  // An interlaced plum knot with a narrow highlight on each cord.
  const knot = (x: number, y: number, s: number) => {
    place(x, y, s, 0, () => {
      const cord =
        'M-9 38C-12 21 14-8 6-18C-2-29-12-22-10-13C-7-4 12 15 20 9C29 1 24-8 15-10C6-13-14 10-11 16C-7 27 6 24 10 15C12 7-7-10-16-10C-25-9-29 5-19 9C-10 13-3 0 6-6C20-17 28-3 22 5C12 17 0 8-3 4L9 38'
      line(cord, plum, 6.4)
      line(cord, gold, 4.4)
      line(cord, pale, 1.2)
      disc(0, 1, 5.5, red, gold, 1.6)
      for (const k of [-1, 1])
        place(9 * k, 36, 1, 0, () => {
          fill('M-3 0H3L6 20L0 17L-6 20Z', red, gold, 1.1)
          line('M-2 1L-3 18M1 0L3 18', pink, 0.8)
          disc(0, 0, 3.2, gold)
        })
    })
  }
  // Low curling clouds pressed into the darker lacquer. Two broken highlights
  // follow the turn of the brush, leaving the broad areas quiet.
  const cloud = (x: number, y: number, s: number, angle: number) => {
    place(x, y, s, angle, () => {
      fill(
        'M-24 9Q-17 3 2 3Q10-16 26-10C35-39 82-28 76-4Q88-13 98 0C119-8 132-6 152 2Q135 1 120 6C78 23 35 1-24 9Z',
        mix(red, plum, 0.56),
      )
      line('M-22 9Q-17 3 2 3Q10-16 26-10C35-39 82-28 76-4Q88-13 98 0C119-8 132-6 152 2', brass, 1.5)
      line('M9-3C23-8 32 6 47 1C69-6 47-24 41-11Q39-5 47-6M62 0Q78-9 97 4', gold, 1.1)
      line('M0 13Q21 9 42 13T100 15M-29 15H-8M128 9Q142 4 166 8', brass, 1.15)
    })
  }
  return {
    red,
    pink,
    gold,
    base,
    plum,
    ink,
    rice,
    petal,
    pale,
    brass,
    fill,
    line,
    disc,
    place,
    clip,
    grad,
    leaf,
    dust,
    textile,
    sakura,
    flake,
    bough,
    knot,
    cloud,
  }
}

// The left door is a round window cut into a folding screen. The seal and
// the title have their own layers so lettering reads forward on both sides.
const silk: Draw = (c, p) => {
  const { red, pink, plum, rice, base, petal, fill, line, clip, grad, leaf, dust, textile } = lacquer(c, p)
  const gilt = leaf(0, 130, 620, 62)
  c.fillStyle = grad(15, 24, 930, 203, base, red, plum, base, red, plum)
  c.fillRect(0, 0, 1000, 250)
  textile(1000, 250, 17)
  const sunset = c.createRadialGradient(609, 116, 20, 609, 116, 137)
  sunset.addColorStop(0, plum)
  sunset.addColorStop(0.55, base)
  sunset.addColorStop(1, base + '00')
  c.fillStyle = sunset
  c.fillRect(460, 0, 310, 250)
  // A pale river of silk folds from the front wheel to the rear quarter.
  const front = 'M-10 180C70 46 158 95 245 21L389 3L330 105C220 134 131 71-10 214Z'
  const back =
    'M460 249C619 156 674 251 736 90C779-17 945-35 1030 29L1030 148C919 49 843 78 806 116C740 181 704 251 460 262Z'
  for (const path of [front, back]) {
    fill(path, grad(0, 20, 0, 214, petal, rice, rice, pink), gilt, 4)
    clip(path, () => textile(1000, 250, 15, true))
  }
  line('M-9 168C75 36 150 91 239 13M540 202C635 174 673 219 728 86C779-24 890-10 950-6', gilt, 1.45)
  fill(
    'M-10 199C153 24 244 148 344 88C180 172 123 86-10 225Z',
    grad(82, 129, 268, 103, red, pink, red),
    gilt,
    1.4,
  )
  fill('M674 236C811 193 783 39 1020 147L1020 159C793 57 816 186 674 236Z', gilt)
  dust(23, 58, 278, 137, 256, 83)
  dust(710, 32, 284, 124, 243, 37)
}
// The panel's round window translates and scales with the illustration.
function roundel(c: Ctx) {
  c.scale(1000 / 280, 1000 / 280)
  c.translate(-255, 5)
}
const halo: Draw = (c, p) => {
  roundel(c)
  const { red, pink, base, plum, ink, disc, grad, leaf, dust, cloud, clip } = lacquer(c, p)
  const gilt = leaf(0, 130, 620, 62)
  disc(395, 135, 130, grad(255, 138, 540, 100, red, pink, plum), gilt, 3)
  disc(395, 135, 122, grad(395, 25, 390, 225, ink, plum, base), gilt, 1)
  // The same trailing cloud as on the fan roof and bumpers, inlaid behind
  // the silhouette. Keep the contrast lower than both the eyes and petals.
  clip('M395 26A109 109 0 1 1 394.9 26Z', () => {
    c.globalAlpha *= 0.7
    cloud(298, 92, 0.56, -0.15)
    cloud(460, 137, 0.48, -0.09)
    dust(292, 66, 212, 108, 189, 47)
  })
}
const gate: Draw = (c, p) => {
  const { red, pink, plum, ink, rice, brass, fill, line, disc, grad, leaf, dust } = lacquer(c, p)
  const gilt = leaf(185, 51, 820, 496)
  disc(500, 314, 277, grad(500, 37, 500, 556, red, pink, rice), gilt, 9)
  fill(
    'M0 560L141 420 204 464 306 372 419 520 530 395 613 472 724 336 917 511 1000 520V625H0Z',
    grad(0, 362, 0, 620, brass, rice),
  )
  for (const x of [255, 664]) {
    const side = x < 500 ? -1 : 1
    c.save()
    c.translate(x, 0)
    c.transform(1, 0, side * 0.073, 1, -side * 20, 0)
    fill('M0 174H83V576H0ZM-16 172H99V203H-16Z', red, plum, 10)
    fill('M0 460H83V572H0ZM-12 273H94V294H-12Z', ink)
    line('M14 206V456', gilt, 9)
    c.restore()
  }
  fill('M110 252H890V292H110Z', red, ink, 9)
  fill('M101 127Q500 206 899 127L873 196Q500 247 127 196Z', plum)
  fill('M52 70Q500 173 948 70L912 139Q500 220 88 139Z', ink, gilt, 7)
  fill('M440 148H560V283H440Z', plum, gilt, 14)
  line('M312 303Q497 434 687 303', brass, 13)
  for (const x of [381, 481, 581]) {
    const y = 350 - Math.abs(x - 481) * 0.2
    fill('M' + x + ' ' + y + 'l36 3-13 34 29 10-17 31 21 18-48 16 6-30-25-11 22-29-29-9Z', rice, brass, 3)
  }
  fill(
    'M26 536Q46 515 134 521H287Q393 522 413 545H795Q954 539 975 569H644L535 600H124Q159 569 227 559H35Z',
    rice,
    gilt,
    7,
  )
  dust(110, 30, 793, 490, 286, 54)
}
const rim: Draw = (c, p) => {
  roundel(c)
  const { line, leaf } = lacquer(c, p)
  const gilt = leaf(217, 104, 630, 73)
  // The pierced gold frame sits behind the hand, the fan and the familiar.
  line('M395 20A115 115 0 1 1 287 96', gilt, 3.5)
  line('M396 27A108 108 0 0 1 408 242M315 213A113 113 0 0 1 311 60', gilt, 0.86)
}
// Meet adjacent UV panels in the same base colour.
function hem(c: Ctx, p: Paint, edge: number, reach: number, height: number) {
  for (const dir of [1, -1]) {
    const x = dir === 1 ? edge : 1000 - edge
    const g = c.createLinearGradient(x, 0, x + dir * reach, 0)
    g.addColorStop(0, p.base)
    g.addColorStop(1, p.base + '00')
    c.fillStyle = g
    c.fillRect(dir === 1 ? 0 : x - reach, 0, edge + reach, height)
  }
}
const scroll: Draw = (c, p) => {
  const { red, plum, rice, base, gold, petal, fill, line, grad, leaf, bough, flake, disc, knot } = lacquer(
    c,
    p,
  )
  const gilt = leaf(217, 104, 630, 73)
  // The lower fold runs behind the fan and the fox.
  const lower =
    'M-12 236Q22 217 96 215C226 211 227 151 320 193C403 232 460 198 531 205C607 214 691 198 762 153C689 235 588 230 467 256H-12Z'
  fill(lower, grad(195, 164, 549, 202, plum, red, plum, base), gilt, 2)
  line('M-10 225C190 201 222 145 304 179C400 220 461 212 530 211C625 213 687 210 730 182', gilt, 1.1)
  fill('M-10 195C179 237 162 165 302 188C214 181 178 256-10 220Z', petal, gilt, 1)
  bough(121, 109, 1.14, 0.027)
  bough(181, 104, 0.88, -0.066)
  bough(337, 221, 0.72, 0.08, true)
  bough(948, 67, 0.76, -0.23, true)

  for (const [x, y, s, a] of [
    [103, 143, 0.99, 1.08],
    [119, 115, 0.84, 0.6],
    [247, 119, 1, 0.74],
    [299, 87, 0.78, 1.18],
    [292, 150, 0.83, 0.49],
    [330, 73, 0.66, -0.71],
    [530, 164, 0.77, 0.61],
    [554, 84, 0.94, -1.04],
    [689, 179, 1.2, 1.4],
    [691, 104, 0.82, 0.95],
    [729, 142, 1.12, 0.89],
    [854, 76, 0.72, -1.03],
    [926, 118, 1.17, 0.38],
  ])
    flake(x, y, s, a)
  // Red and metallic cords meet the rear crest across the wheel arch.
  line('M769 116C817 56 878 104 903 138Q923 178 1004 141', gold, 3.1)
  line('M769 119C818 61 875 107 901 141Q925 185 1005 145', red, 2.1)
  line('M771 121C816 65 868 108 897 144Q926 190 1006 149', rice, 0.94)
  // Carry the cord down into an omamori with two tassels.
  disc(893, 144, 34.5, grad(863, 108, 918, 171, plum, red, plum), gold, 1.8)
  disc(893, 144, 30.8, base, petal, 0.63)
  knot(893, 174, 0.46)
  flake(921, 184, 1.1, 1.15)
  flake(919, 193, 0.76, 0.48)
  c.fillStyle = grad(0, 31, 0, 59, base, base + '00')
  c.fillRect(261, 0, 305, 59)
  hem(c, p, 45, 52, 250)
}
const mon: Draw = (c, p) => {
  const { plum, gold, brass, place, disc, sakura, leaf, fill } = lacquer(c, p)
  c.scale(10, 10)
  c.translate(-556, -69)
  const gilt = leaf(554, 84, 663, 84)
  // A miniature floral mon above the unprinted title cartouche.
  place(606, 84, 1, 0, () => {
    disc(0, 0, 12.5, plum, gold, 0.85)
    sakura(0, 0, 10, 0.05, true)
    for (const side of [1, -1])
      place(
        0,
        0,
        side,
        0,
        () => {
          fill('M15 0L24-1.9 44 0 24 1.9Z', gilt)
          disc(48, 0, 1.2, brass)
        },
        1,
      )
  })
}

// A hand-cut Inari mask. Use the same emblem on the hood and quarter panel.
const fox: Draw = (c, p) => {
  const {
    red,
    pink,
    plum,
    rice,
    petal,
    ink,
    pale,
    gold,
    brass,
    fill,
    line,
    disc,
    place,
    grad,
    leaf,
    sakura,
  } = lacquer(c, p)
  const gilt = leaf(111, 212, 747, 780)
  const shape =
    'M500 215Q596 208 654 243Q733 90 922 27Q963 271 875 399Q901 436 908 505Q883 722 655 815Q568 939 500 941Q432 939 345 815Q117 722 92 505Q99 436 125 399Q37 271 78 27Q267 90 346 243Q404 208 500 215Z'
  fill(shape, grad(100, 142, 918, 870, petal, rice, '#fffdf3', rice, pink), plum, 34)
  line(shape, gilt, 15)
  for (const side of [-1, 1])
    place(
      500,
      0,
      side,
      0,
      () => {
        fill(
          'M194 250Q252 153 385 96Q384 264 344 349Q306 288 194 250Z',
          grad(268, 38, 322, 341, plum, red, pink),
          brass,
          8,
        )
        fill('M255 240Q322 171 350 154L319 282Q300 249 255 240Z', red)
        fill('M79 459Q175 404 206 281Q231 398 79 459ZM12 519Q178 465 289 338Q287 471 12 519Z', red)
        fill('M63 552C218 543 227 434 348 426C287 446 250 577 101 596Z', plum)
        fill(
          'M88 592C209 573 286 516 338 474Q297 614 183 615Q139 666 97 668Q129 627 128 609Z',
          grad(103, 615, 302, 562, plum, red),
        )
        fill('M100 579C157 533 224 501 296 482Q243 575 100 579Z', ink)
        line('M159 568Q226 552 264 516', gilt, 9)
        fill('M165 699Q228 628 323 624Q257 706 165 699ZM93 742Q252 714 288 667Q234 749 93 742Z', red)
        fill('M51 581Q87 603 86 624L36 708Q68 637 51 581Z', pink)
        line('M243 288Q307 306 350 376M183 349Q152 406 107 432', gold, 9)
        disc(175, 403, 10, red)
      },
      1,
    )
  fill(
    'M500 287C498 325 458 349 437 378Q474 385 500 451Q526 385 563 378C542 349 502 325 500 287Z',
    red,
    gold,
    7,
  )
  fill('M500 343L518 380 500 405 482 380Z', gilt)
  disc(500, 475, 13, brass)
  fill('M438 751Q500 719 562 751Q539 796 500 801Q461 796 438 751Z', plum)
  line('M500 788V822Q456 866 426 828M500 822Q542 866 574 828', plum, 11)
  line('M478 753L489 751', pale, 5)
  sakura(823, 334, 97, 0.22)
  sakura(892, 432, 59, 0.53, true)
  sakura(719, 286, 42, -0.1, true)
}

const hood: Draw = (c, p) => {
  const {
    red,
    pink,
    plum,
    base,
    rice,
    petal,
    fill,
    line,
    disc,
    grad,
    leaf,
    place,
    clip,
    dust,
    textile,
    flake,
    bough,
    sakura,
  } = lacquer(c, p)
  const gilt = leaf(223, 600, 664, 237)
  c.fillStyle = grad(321, 76, 491, 697, base, red, plum, base)
  c.fillRect(0, 0, 1000, 750)
  textile(1000, 750, 42)
  disc(500, 423, 188, grad(330, 255, 490, 602, plum, red, plum), gilt, 9)
  line('M500 249A174 174 0 1 0 500.1 249', gilt, 2)
  for (const side of [1, -1])
    place(
      500,
      0,
      side,
      0,
      () => {
        const sash = 'M26 676C184 607 188 468 220 342Q259 212 490 154L500 364C302 322 310 614 26 676Z'
        fill(sash, grad(302, 245, 284, 615, petal, rice, rice, pink), gilt, 7)
        clip(sash, () => textile(500, 750, 37, true))
        line('M48 653C166 577 167 456 210 319Q249 206 478 132', gilt, 2.8)
        fill('M89 683C218 593 291 581 389 483Q313 607 89 683Z', gilt)
        bough(409, 357, 1.84, 0.75, true)
        bough(228, 588, 1.28, -0.17, true)
        dust(120, 249, 287, 386, 532, side + 21)
        flake(212, 427, 3, 0.43)
        flake(111, 542, 2.5, 1.17)
        flake(193, 295, 1.69, -0.74)
      },
      1,
    )
  // The bottom lobe sits above the badge, without a hanging tail over it.
  disc(500, 601, 28, plum, gilt, 4)
  sakura(500, 601, 23, 0, true)
  line('M451 600Q459 613 477 617M549 600Q541 613 523 617', gilt, 3)
}

const front: Draw = (c, p) => {
  const {
    red,
    pink,
    gold,
    petal,
    plum,
    fill,
    line,
    place,
    leaf,
    grad,
    bough,
    knot,
    sakura,
    dust,
    flake,
    cloud,
    clip,
    textile,
  } = lacquer(c, p)
  const gilt = leaf(209, 258, 741, 287)
  for (const side of [1, -1])
    place(
      500,
      0,
      side,
      0,
      () => {
        cloud(71, 257, 0.7, 0.06)
        const silk = 'M62 292C141 292 208 246 269 237Q252 251 239 271Q171 307 62 292Z'
        fill(silk, grad(60, 286, 282, 238, pink, petal, petal, pink), gilt, 2.4)
        clip(silk, () => textile(380, 310, 18, true))
        line('M87 284C140 280 184 246 249 235', gilt, 2.2)
        fill('M-2 294Q136 327 391 259Q196 348-2 303Z', red, gilt, 1.9)
        line('M2 298Q168 346 391 297', gold, 3)
        line('M46 310Q176 342 284 320', gilt, 1.1)
        bough(242, 272, 0.68, -0.17, true)
        sakura(165, 285, 11, 0.4, true)
        dust(116, 243, 185, 73, 94, 4 + side)
        flake(82, 274, 1.09, 1.06)
        // A second, quieter fold on the painted lip below the intake.
        fill('M-2 401Q124 407 255 382Q246 401 129 412Q58 418-2 401Z', plum)
        line('M-2 401Q134 411 251 383', gilt, 2.4)
      },
      1,
    )
  place(500, 282, 0.92, 0, () => knot(0, 0, 1), 0.7)
  hem(c, p, 211, 55, 500)
}

const tail: Draw = (c, p) => {
  const {
    red,
    gold,
    base,
    rice,
    pink,
    fill,
    line,
    place,
    clip,
    grad,
    leaf,
    bough,
    dust,
    textile,
    knot,
    sakura,
    flake,
    cloud,
  } = lacquer(c, p)
  const gilt = leaf(169, 297, 836, 247)
  c.fillStyle = grad(500, 0, 500, 500, base, base, red, base)
  c.fillRect(0, 0, 1000, 500)
  textile(1000, 500, 26)
  for (const side of [1, -1])
    place(
      500,
      0,
      side,
      0,
      () => {
        // Frame the maker's badge from each lamp, leaving the number plate free.
        fill('M55 79C79 87 159 91 217 62Q137 85 55 79Z', gilt)
        line('M78 85Q156 104 243 59', gilt, 1.6)
        flake(94, 72, 1.27, 0.89)
        flake(119, 70, 0.74, 1.26)
        const ribbon = 'M72 301Q235 287 286 166Q341 43 500 41L500 205C323 149 326 342 72 301Z'
        fill(ribbon, grad(316, 108, 205, 282, pink, rice, pink), gilt, 4)
        clip(ribbon, () => textile(500, 416, 25, true))
        line('M0 293Q201 293 262 170', gilt, 1.9)
        line('M0 299C216 349 310 265 387 235Q456 207 501 276', gold, 3)
        bough(359, 167, 1.12, -0.25, true)
        bough(309, 282, 0.98, 0.41, true)
        sakura(201, 261, 18, 0.16, true)
        dust(118, 201, 286, 111, 326, 377)
        flake(119, 269, 1.9, 0.75)
        cloud(67, 320, 0.68, -0.017)
        line('M57 331Q118 342 197 327', gilt, 1.8)
      },
      1,
    )
  knot(500, 261, 1.15)
  hem(c, p, 134, 60, 500)
}

// Model 3 exposes the two narrow roof rails. A solid roof also reveals the
// silk uchiwa between them. The glass never receives a decal.
const roof: Draw = (c, p) => {
  const {
    red,
    pink,
    base,
    rice,
    plum,
    pale,
    petal,
    gold,
    brass,
    fill,
    line,
    place,
    grad,
    leaf,
    textile,
    bough,
    clip,
    disc,
    dust,
    sakura,
    flake,
    cloud,
    knot,
  } = lacquer(c, p)
  c.fillStyle = grad(500, 0, 500, 1500, base, base, plum, red, base, base)
  c.fillRect(0, 0, 1000, 1500)
  textile(1000, 1500, 48)
  const gilt = leaf(68, 425, 823, 963)
  for (const side of [1, -1]) {
    place(
      side === 1 ? 0 : 1000,
      0,
      side,
      0,
      () => {
        // Cubic fitted to the centres of the two paintable intervals.
        const thread = 'M131 0C131 500 126 1000 44 1500'
        clip('M131 32L149 159H196V1252H95L55 1430L56 1252H18V159H113Z', () => {
          line(thread, plum, 21)
          line(thread, gilt, 15)
          line(thread, red, 8)
          line(thread, pale, 2)
        })
        for (const y of [172, 392, 733, 1047, 1270]) {
          const t = y / 1500
          const x = 131 - 15 * t ** 2 - 72 * t ** 3
          place(x, y, 1, Math.atan((30 * t + 216 * t ** 2) / 1500), () => {
            fill('M0-66Q4-22 17 0Q4 22 0 66Q-4 22-17 0Q-4-22 0-66Z', plum, gold, 2)
            sakura(0, 0, 12, 0, true)
            disc(0, -25, 2.4, pale)
            disc(0, 25, 2.4, pale)
          })
        }
        dust(154, 369, 173, 699, 501, 46 + side)
      },
      1,
    )
  }

  // An asymmetric pair of gold clouds frames the fan on steel roofs.
  cloud(211, 578, 1.88, -0.19)
  cloud(559, 892, 1.47, -0.15)
  bough(217, 851, 1.31, -0.6)
  bough(786, 593, 1.22, -0.45, true)
  flake(272, 646, 2.16, -0.68)
  flake(230, 697, 1.76, 0.26)
  flake(737, 796, 2.31, 1.24)
  flake(786, 729, 1.7, -0.82)
  place(500, 725, 1, -0.16, () => {
    fill('M-23 110H23L15 278Q0 292-15 278Z', plum, gilt, 6)
    for (let i = 0; i < 5; i++) line('M-14 ' + (191 + i * 13) + 'l28 12', brass, 7)
    const fan =
      'M0 153C-42 202-109 195-162 134C-290-13-217-237 0-237C217-237 290-13 162 134C109 195 42 202 0 153Z'
    fill(fan, grad(0, -237, 0, 194, pink, petal, rice, rice, petal), plum, 18)
    clip(fan, () => {
      for (let i = -12; i <= 12; i++)
        place(0, 193, 1, i * 0.106, () => {
          fill('M-3 0L-0.75-444H0.75L3 0Z', brass)
        })
      const paper = 'M0 109Q-143 242-291 70V-261H291V70Q143 242 0 109Z'
      fill(paper, grad(0, -235, 0, 167, pink, petal, rice, petal), gilt, 5)
      clip(paper, () => place(-252, -255, 1, 0, () => textile(525, 454, 31, true)))
      dust(-200, -220, 400, 311, 327, 28)
    })
    line(fan, gilt, 9)
    // The three magatama repeat the Electro crest of the gold earring.
    disc(0, -43, 138, plum, gilt, 9)
    disc(0, -43, 124, grad(-85, -175, 74, 75, red, base, plum), pale, 2.5)
    for (let i = 0; i < 3; i++)
      place(0, -43, 1.25, (i * 2 * pi) / 3, () => {
        fill(
          'M0-84C-47-83-45-22-7-21C11-21 18-34 34-32C51-29 68-13 76 17C81-30 50-84 0-84Z',
          grad(0, -84, 42, 0, pale, gold, brass),
        )
      })
    sakura(-118, 30, 36, -0.11)
    sakura(-158, 7, 22, 0.5, true)
    sakura(114, -123, 26, 0.21, true)
    knot(0, 216, 1.39)
  })
}

// Small cast-metal signature. Outlines keep its kerning identical on systems
// that have no local Latin fonts, independent of the editable title above.
const signature: Draw = (c, p) => {
  const { line, disc, pale, gold } = lacquer(c, p)
  line('M28 46H165M833 46H972', gold, 5)
  for (const x of [181, 816]) disc(x, 46, 6, gold)
  c.lineCap = 'square'
  line(
    'M219 18L240 46 260 18M240 46V73M288 73L309 18 331 73M296 54H323M402 18H364V73H402M365 45H395M509 73V18L533 56 557 18V73M597 18H621M609 18V73M597 73H621M661 18V73M700 18L662 53M676 41L703 73M760 17C725 17 725 74 760 74C795 74 795 17 760 17Z',
    pale,
    9.4,
  )
}

const edition: Edition = {
  name: '绯樱金屏',
  paint: {
    base: '#761c2a',
    primary: '#b83326',
    accent: '#eeab98',
    line: '#dfb36a',
    coat: 0.77,
    metal: 0.26,
    finish: 'gloss',
  },
  wheels: { style: 'mesh', color: '#d8b17a', finish: 'satin' },
  parts: {
    silk: { name: '绯绢 · 麻叶与青海波', ratio: 4, draw: silk },
    gate: { name: '朝霞 · 鸣神鸟居', ratio: 1.6, draw: gate },
    halo: { name: '金屏 · 胧月', ratio: 1, draw: halo },
    rim: { name: '金屏 · 花见圆窗', ratio: 1, draw: rim },
    mon: { name: '樱祭 · 五瓣家纹', ratio: 10 / 3, draw: mon },
    scroll: { name: '金屏 · 绘卷流苏', ratio: 4, draw: scroll },
    fox: { name: '御守 · 绯纹狐面', ratio: 1, draw: fox },
    signature: { name: '铭文 · YAE MIKO', ratio: 11, draw: signature },
    hood: { name: '樱祭 · 日轮绘卷', ratio: 4 / 3, draw: hood },
    front: { name: '祈愿 · 金线花结', ratio: 2, draw: front },
    tail: { name: '夜樱 · 结绳流霞', ratio: 2, draw: tail },
    roof: { name: '绯樱 · 三巴团扇与金绳', ratio: 2 / 3, draw: roof },
  },
  layers: [
    { part: 'silk', x: 0.5, y: 0.5, width: 1 },
    { part: 'gate', x: 0.805, y: 0.272, width: 0.117 },
    { part: 'halo', x: 0.393, y: 0.546, width: 0.244, slot: 'main-halo' },
    { part: 'rim', x: 0.393, y: 0.546, width: 0.244, slot: 'main-rim' },
    { part: 'scroll', x: 0.5, y: 0.5, width: 1 },
    { main: true, x: 0.39, y: 0.552, width: 0.165 },
    { part: 'fox', x: 0.893, y: 0.576, width: 0.055, rotation: 5 },
    { part: 'mon', x: 0.606, y: 0.336, width: 0.1, slot: 'title-mon' },
    {
      text: '八重神子',
      font: 'serif',
      ratio: 4.55,
      x: 0.606,
      y: 0.492,
      width: 0.144,
      color: '#fff2dd',
      stroke: '#5f0c23',
      outline: 6,
      spacing: 15,
    },
    { part: 'signature', x: 0.606, y: 0.609, width: 0.135, readable: true, slot: 'title-signature' },
    { face: 'hood', part: 'hood', x: 0.5, y: 0.5, width: 1 },
    { face: 'hood', part: 'fox', x: 0.5, y: 0.562, width: 0.303 },
    { face: 'front', part: 'front', x: 0.5, y: 0.5, width: 1 },
    { face: 'rear', part: 'tail', x: 0.5, y: 0.5, width: 1 },
    { face: 'roof', part: 'roof', x: 0.5, y: 0.5, width: 1 },
  ],
}
export default edition
