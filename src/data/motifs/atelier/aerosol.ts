import { put, seal, ray, type Pen, type Print, type Suite } from './paper'

// Wet marker strokes, overspray and dry-brush tails. The droplets are laid
// out once in print space so they never shift between high-res export tiles.
function mist(b: Pen, x: number, y: number, r: number, color: string, n = 48) {
  for (let i = 0; i < n; i++) {
    const angle = i * 2.39996,
      d = Math.sqrt(i / n) * r
    const radius = 0.85 + (1 - i / n) * (1.5 + ((i * 3.43) % 3))
    b.disk(x + Math.cos(angle) * d, y + Math.sin(angle) * d * 0.66, radius, color)
  }
}
function inkRun(b: Pen, x: number, y: number, h: number, c: string) {
  b.at(x, y, () => b.fill('M-5 0Q0 6 -1 39C-1 50 -4 62 0 62C5 62 1 48 1 39Q1 5 6 0Z', c), 0, 1, h / 62)
}
function offset(b: Pen, d: string) {
  b.at(-3, 8, () => b.stroke(d, b.black, 14))
  b.stroke(d, b.white, 10)
  b.stroke(d, b.black, 5)
}
const arrow: Print = (b) => {
  const { G, A, P, white, black, stroke, fill } = b
  const tag =
    'M-125 2L-38 -57L-46 -20L45 -55L9 -12L64 -25L56 -53L130 -13L77 52L72 22L-45 62L-18 13L-87 40L-69 -3Z'
  offset(b, tag)
  fill(tag, b.grade(0, -49, 20, 50, G, G, white, A))
  fill('M-42 48L3 -4L47 -18L4 16L76 -4L23 19Z', P)
  fill('M75 -37L116 -13L84 30L96 -8Z', A)
  stroke('M-51 -10L-70 -1M22 -37L-20 -20M-66 21L-46 12', white, 4)
  stroke('M-91 -23L-78 -36L-101 -29M59 53L42 60L67 62', black, 4)
}
const smile: Print = (b) => {
  const { black, A, G, white, fill, stroke, disk, repeat, at, arc } = b
  const bloom = 'M-18 -35C-51 -91 -10 -112 6 -83C28 -108 48 -75 20 -36Z'
  repeat(8, () => stroke(bloom, black, 11), 8)
  repeat(8, (i) => seal(b, bloom, i % 3 ? A : white, black, 4), 8)
  disk(0, 0, 60, black)
  disk(0, 0, 54, G)
  arc(0, 0, 52, white, 4, 209, 261)
  at(
    -2,
    -3,
    () => {
      stroke('M-34 -24L-14 -7M-13 -27L-36 -4', black, 8)
      fill('M6 -26Q33 -37 37 -3Q22 -19 6 -10Z', black)
      fill('M-41 6Q-3 39 43 -4Q25 47 -10 39Q-31 34 -41 6Z', black)
      fill('M-24 16L-7 20L-10 25L-22 22ZM7 18L27 9L24 16L8 22Z', white)
      seal(b, 'M2 31Q18 21 30 24C43 51 5 78 4 48Z', A, black, 4)
      stroke('M17 32L15 42', black, 2)
      stroke('M-40 12L-37 2M38 -5L46 0', black, 4.5)
    },
    -11,
  )
}
const can: Print = (b) => {
  const { black, white, P, A, G, fill, stroke, rect, at } = b
  at(
    -10,
    2,
    () => {
      const body = 'M-41 -47Q-37 -61 -19 -67L-17 -81H14L14 -67Q34 -64 39 -48V88Q-3 103 -41 88Z'
      offset(b, body)
      fill(body, b.grade(-44, 0, 40, 0, P, A, white, A, P))
      fill('M-41 -42L38 -43V4L-41 37Z', black)
      fill('M-33 10L-6 -25L-11 -7L24 -15L-1 19L4 3Z', G)
      stroke('M-36 -48H35M-34 85Q1 94 34 84M-16 -68H14', black, 4)
      rect(-22, 55, 37, 21, white)
      for (let i = 0; i < 8; i++) rect(-20 + i * 4.1, 57, 1 + (i % 2), 14, black)
      rect(-13, -78, 18, 9, G)
      stroke('M28 13V64', white, 3)
    },
    15,
  )
  mist(b, 68, -83, 36, G, 26)
  b.fill('M16 -76L84 -111L60 -84L95 -73L58 -71L70 -55Z', A)
  ray(b, 64, -80, 14, white)
}
const sound: Print = (b) => {
  const { black, white, P, G, A, disk, arc, stroke, fill, rect, at } = b
  stroke('M-52 -39V-76H44V-37', black, 15)
  stroke('M-52 -39V-76H44V-37', G, 6)
  stroke('M36 -36L84 -96', black, 4)
  disk(84, -96, 5, A)
  const box = 'M-104 -46H97L108 68H-93Z'
  offset(b, box)
  fill(box, b.grade(-100, 42, 103, -32, P, A, A, P))
  fill('M-98 -38H92L95 -17H-96Z', black)
  rect(-43, -33, 84, 8, G)
  for (let i = 0; i < 14; i++) rect(-40 + i * 5.9, -32, i % 3 ? 1.5 : 3, 5, black)
  for (const x of [-52, 60])
    at(x, 22, () => {
      disk(0, 0, 39, black)
      disk(0, 0, 31, P)
      arc(0, 0, 31, white, 2)
      arc(0, 0, 24, G, 3, 148, 344)
      disk(0, 0, 15, black)
      disk(-2, -1, 10, G)
      disk(-4, -5, 3, white)
    })
  rect(-9, -7, 25, 57, black)
  for (let j = 0; j < 3; j++) rect(-4, 0 + 16 * j, 14, 10, j % 2 ? A : white)
}
const throwUp: Print = (b) => {
  const { fill, stroke, black, A, G, P, white } = b
  const shape =
    'M-166 -11L-78 -74L-101 -32L-40 -79L-52 -34L56 -83L13 -22L89 -48L57 -8L166 -44L79 8L133 14L-15 77L16 27L-59 52L-40 15L-146 61L-85 -4Z'
  offset(b, shape)
  fill(shape, b.grade(0, -55, 0, 73, A, P, P, black))
  stroke('M-120 -7L-80 -23M-46 -49L-59 -1L16 -52L-13 -8L59 -25L17 13L119 -19', black, 14)
  stroke('M-120 -9L-79 -25M-45 -54L-56 -7L16 -56L-11 -11L59 -28L23 10L119 -22', G, 7)
  stroke('M-99 32L-48 6M-76 35L-40 15M9 52Q39 28 77 22', white, 3)
  stroke('M63 7L100 -4L51 24', A, 7)
  inkRun(b, -112, 48, 39, black)
  inkRun(b, -88, 43, 27, black)
  inkRun(b, 12, 68, 29, black)
}

export const aerosol: Suite = {
  badges: [can, smile, arrow, sound],
  side(b) {
    const { black, P, A, G, white, fill, stroke } = b
    mist(b, 192, 101, 154, P, 130)
    mist(b, 847, 94, 160, A, 123)
    fill(
      'M-8 197L52 99L103 124L279 51L232 83L316 74L236 116L340 111L283 160L395 149L308 184L609 174L587 189L798 94L737 104L894 24L880 44L1021 -31L1014 234H-11Z',
      black,
    )
    fill(
      'M4 155L159 104L74 176L337 131L271 167L474 159L350 202L4 225ZM526 206L790 105L727 151L1023 28L1002 167L838 204Z',
      P,
    )
    stroke('M2 134Q91 75 229 82M640 152Q785 88 972 93', G, 10)
    put(b, arrow, 155, 114, 1.02, -12)
    const underline = 'M94 79Q187 101 257 49L226 83L304 57'
    stroke(underline, black, 12)
    stroke(underline, A, 6)
    inkRun(b, 69, 158, 42, A)
    inkRun(b, 74, 159, 22, black)
    put(b, throwUp, 874, 89, -0.99, 5, 0.87)
    fill('M173 212L414 181L296 207L524 182L498 192L824 156L752 185L491 213L557 198L271 226Z', A)
    stroke('M256 188Q430 224 737 162', white, 3.4)
    stroke('M530 171Q790 132 865 108', G, 5)
    for (let i = 0; i < 16; i++)
      inkRun(b, 227 + i * 34, 194 - i * 0.62, 10 + ((i * 26.62) % 33), i % 3 ? black : A)
  },
  hood(b) {
    const { A, G, black, P, fill, stroke } = b
    fill(
      'M55 4L530 105L235 171L440 168L193 315L322 276L219 459L74 519ZM950 189L663 287L817 296L670 399L853 354L726 675L994 600Z',
      P,
    )
    stroke('M121 77Q491 160 190 380M937 222Q779 267 738 629', A, 24)
    mist(b, 465, 423, 292, black, 175)
    mist(b, 583, 417, 230, G, 124)
    put(b, throwUp, 489, 439, 1.79, -14)
    put(b, smile, 519, 414, 1.49, 9)
    put(b, arrow, 471, 612, 0.92, -7)
    stroke('M388 270L353 196L427 222L449 154L481 210L523 163L514 217', black, 20)
    stroke('M388 262L356 190L425 216L447 149L480 204L521 161L512 215', G, 10)
  },
  roof(b) {
    b.at(
      134,
      750,
      () => {
        b.fill('M-840 0L-260 -95L-304 -63L386 -99L368 -69L843 -12L218 65L241 38L-389 94Z', b.P)
        b.stroke('M-760 -26Q-23 -58 735 58', b.A, 24)
      },
      90,
    )
    b.at(
      884,
      720,
      () => {
        b.stroke('M-731 9L-290 -16L-309 19L741 -60', b.black, 62)
        b.stroke('M-731 9L-290 -16L-309 19L741 -60', b.G, 12)
      },
      90,
    )
    mist(b, 485, 681, 416, b.A, 220)
    b.at(
      478,
      720,
      () => {
        put(b, throwUp, 0, 0, 2.8)
        put(b, sound, 23, -29, 2)
        put(b, arrow, -13, 205, 1.33)
      },
      -21,
    )
  },
  front(b) {
    mist(b, 269, 265, 168, b.A, 115)
    put(b, throwUp, 255, 278, 1.13, -8)
    b.stroke('M33 383L479 277L396 349L836 205', b.black, 29)
    b.stroke('M48 362L471 264L392 337L831 191', b.G, 12)
    put(b, arrow, 737, 294, 1.58, -6)
  },
  rear(b) {
    b.fill('M16 144L278 197L217 241L631 247L542 276L986 115V298L723 351L252 368L299 328Z', b.black)
    mist(b, 775, 200, 186, b.P)
    put(b, throwUp, 792, 225, 1.18, 12)
    put(b, smile, 255, 234, 0.91, -6)
    b.stroke('M36 307Q374 268 861 320', b.A, 20)
    b.stroke('M128 335Q355 266 610 292', b.white, 5)
    for (let i = 0; i < 12; i++) inkRun(b, 296 + i * 28, 298, 20 + ((i * 9) % 36), b.A)
  },
}
