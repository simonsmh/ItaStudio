import { pair, put, seal, type Pen, type Print, type Suite } from './paper'

function metal(b: Pen, r = 86) {
  return b.grade(-r, -r, r, r, b.black, b.P, b.light, b.white, b.P, b.shadow, b.light, b.P)
}
function screw(b: Pen, x: number, y: number, r = 4) {
  b.disk(x, y, r * 1.24, b.black)
  b.disk(x, y, r, b.grade(x - r, y - r, x + r, y + r, b.white, b.light, b.P))
  b.rect(x - r * 0.55, y - r * 0.18, r * 1.1, r * 0.36, b.black)
}
function bars(b: Pen, x: number, y: number, n: number, c = b.A, w = 7) {
  for (let i = 0; i < n; i++) b.at(x + w * i, y, () => b.fill('M0 0H4L-2 10H-6Z', c), 0, w / 7)
}
const buckle: Print = (b) => {
  const { P, A, G, black, white, fill, stroke, rect } = b
  const rim = 'M-98 -22L-49 -82H57L94 -49V17L47 79H-61L-98 45Z'
  seal(b, rim, metal(b), black, 6)
  const core = 'M-84 -19L-40 -68H50L81 -41V13L39 66H-53L-84 36Z'
  seal(b, core, black, P, 2.4)
  seal(b, 'M-58 -5L-27 -52H39L59 -24L57 2L27 50H-32L-58 20Z', P, white, 2)
  fill('M-55 -1L-25 -49H37L54 -23L42 -4H-20L-40 29L-55 16Z', A)
  stroke('M-39 -6L-18 -37H34', black, 5)
  fill('M-9 -20L17 -20L1 11H22L-18 39L-32 23H-15Z', G)
  rect(47, -57, 12, 4, G)
  bars(b, -48, 56, 5, A, 5)
  for (const p of [
    [-87, -20],
    [80, -48],
    [-77, 48],
    [46, 60],
  ])
    screw(b, p[0], p[1], 4.3)
}
const fan: Print = (b) => {
  const { A, G, P, black, white, light, arc, disk, fill, stroke, repeat } = b
  disk(0, 0, 103, black)
  disk(0, 0, 99, metal(b))
  disk(0, 0, 91, black)
  arc(0, 0, 86, P, 2)
  arc(0, 0, 95, G, 3, 101, 182)
  arc(0, 0, 95, A, 4, 242, 347)
  repeat(9, () => {
    seal(
      b,
      'M-8 -24C30 -48 22 -66 45 -72C40 -57 66 -44 64 -43Q22 -40 13 -12Z',
      b.grade(10, -72, 43, -21, black, P, light, white, P, black),
      black,
      1.8,
    )
    fill('M47 -67L64 -43Q40 -41 31 -35Q48 -47 47 -67Z', P)
    stroke('M50 -63L60 -46L42 -42', A, 3.4)
    stroke('M6 -28Q29 -45 32 -56', white, 1.2)
    screw(b, 0, -95, 2.3)
  })
  disk(0, 0, 29, black)
  arc(0, 0, 25, A, 3)
  repeat(5, () => screw(b, 0, -18, 3.3))
  disk(0, 0, 12, metal(b, 10))
  disk(0, 0, 7, black)
  arc(0, 0, 9, G, 1.6)
}
const gills: Print = (b) => {
  const { A, P, black, white, light, G, fill, stroke, at } = b
  const shroud = 'M-149 37L-94 -57H149L101 33L69 57H-133Z'
  seal(b, shroud, black, light, 6)
  stroke(shroud, black, 3)
  fill('M-130 39L-82 -45H129L92 25L71 39Z', P)
  for (let i = 0; i < 4; i++)
    at(i * 47 - 80, 0, () => {
      fill('M-49 39L-1 -43H43L-5 39Z', black)
      fill('M-43 39L-1 -38H34L-18 20Z', b.grade(-14, -38, 16, 24, white, light, P, black))
      stroke('M-4 -37L-35 24', i === 0 ? A : G, 2.8)
    })
  bars(b, 3, 43, 9, A, 6)
  screw(b, -136, 39)
  screw(b, 135, -48)
}
const hexPort: Print = (b) => {
  const { P, A, G, black, light, fill, stroke, within } = b
  const outer = 'M-104 -22L-57 -74H67L102 -34V21L44 74H-66L-104 39Z'
  seal(b, outer, metal(b), black, 5)
  const inner = 'M-92 -15L-51 -60H59L90 -28V17L39 60H-56L-92 30Z'
  seal(b, inner, black, P, 3)
  within(inner, () => {
    for (let i = -4; i < 5; i++)
      for (let j = -4; j < 5; j++)
        b.at(i * 24 + 12 * (j % 2), j * 20, () => {
          stroke('M0 -12L11 -6V6L0 12L-11 6V-6Z', P, 3.2)
          stroke('M-9 4L0 9L9 4', light, 0.8)
        })
  })
  fill('M-54 53L-27 11H-7L-33 53ZM-15 53L43 -49H62L5 53Z', A)
  stroke('M-84 -35L-57 -66H3M80 33L43 67H3', G, 4)
  screw(b, 87, -35)
  screw(b, -88, 42)
}
function fracture(b: Pen) {
  const { P, A, G, black, light, fill, stroke, at } = b
  fill('M-25 29L61 -2L244 64L303 128L164 87L325 177L407 189L158 172L234 205L-34 189Z', black)
  fill('M6 43L93 20L232 66L269 104L197 75L98 63Z', P)
  fill('M-13 65L156 79L318 175L211 122L67 111Z', b.grade(119, 108, 155, 46, black, P, light, black))
  fill('M-11 91L94 92L171 135L129 123L260 178L87 144L131 172L-9 134Z', A)
  stroke('M39 78L135 87L269 151L236 142L337 182L386 185', G, 2.5)
  stroke('M136 113L220 155L201 153L277 190', black, 3)
  at(101, 50, () => bars(b, 0, 0, 10, A, 9), 18)
  put(b, gills, 174, 87, 0.42, 19)
}
export const vectoring: Suite = {
  badges: [buckle, fan, gills, hexPort],
  side(b) {
    const { P, A, black, G, stroke, fill } = b
    put(b, fracture, 0, 8)
    put(b, fracture, 1021, 14, -1.08, 6, 1.05)
    const rail = 'M-9 136L241 186L309 180L338 194L618 164L728 128L688 161L1005 88V250H-10Z'
    seal(b, rail, b.grade(442, 156, 446, 230, P, black, P), black, 4)
    fill('M241 211L375 196L365 203L557 180L613 185L735 142L652 191L374 217Z', A)
    fill('M394 214L445 203L584 184L515 202Z', G)
    stroke('M267 180L333 203L531 176M796 127L691 164L726 139L657 158', G, 2.8)
    b.at(591, 190, () => bars(b, 0, 0, 14, G, 6), -8)
    for (let i = 0; i < 6; i++) screw(b, 317 + 72 * i, 217 - i * 4, 2.2)
  },
  hood(b) {
    const { P, A, G, black, stroke, fill } = b
    pair(b, () => {
      const rib = 'M67 33L301 78L448 327L322 236L474 633L457 704L269 573L224 391L292 492L160 314Z'
      seal(b, rib, b.grade(331, 576, 155, 460, P, black, P, b.light, black), black, 7)
      fill('M93 37L272 124L407 368L245 191L276 294Z', A)
      stroke('M99 33L271 166L369 347L318 306L424 618', G, 9)
      b.at(253, 305, () => bars(b, 0, 0, 10, A, 12), 57)
      put(b, gills, 341, 439, 0.56, 65)
      stroke('M192 407L263 585L449 720', P, 17)
    })
    put(b, fan, 500, 376, 1.45)
    put(b, buckle, 500, 613, 0.52)
  },
  roof(b) {
    pair(b, () => {
      b.fill('M71 0L175 0L211 467L157 429L166 1215L22 1590L89 617L51 700Z', b.black)
      b.stroke('M142 -10L126 435L81 588L119 559L45 1530', b.A, 21)
      for (let i = 0; i < 12; i++) b.at(126 - i * 6, i * 122, () => bars(b, 0, 0, 6, b.G, 7), 84)
      b.fill(
        'M316 255L457 486L407 754L423 932L498 1186L296 970L361 995L214 603L303 699L190 318L392 609Z',
        b.P,
      )
      b.stroke('M242 396L399 667L322 606L453 1054', b.A, 22)
    })
    put(b, hexPort, 500, 588, 1.78)
    put(b, fan, 500, 839, 1.15)
  },
  front(b) {
    const { P, A, G, black, fill, stroke } = b
    pair(b, () => {
      fill('M19 108L302 225L472 311L345 307L414 344L182 366Z', black)
      fill('M54 140L424 293L321 265Z', A)
      put(b, gills, 305, 300, 0.65, 14)
      stroke('M153 367L393 325L313 390L111 429', P, 13)
      stroke('M84 421L297 382L360 343', G, 4)
    })
    put(b, buckle, 500, 287, 0.42)
  },
  rear(b) {
    const { P, A, G, black, fill, stroke } = b
    pair(b, () => {
      fill('M22 103L334 185L408 235L501 242L501 367L175 367L263 306L65 340Z', black)
      fill('M125 278L322 186L364 210L287 247L352 237L206 311Z', P)
      fill('M87 193L264 226L228 243L349 215L259 265L364 241L161 329L192 269Z', A)
      put(b, hexPort, 267, 238, 0.66)
      stroke('M118 319L337 268L387 285H500', G, 8)
      bars(b, 346, 248, 10, A, 8)
    })
    put(b, gills, 500, 310, 0.63)
  },
}
