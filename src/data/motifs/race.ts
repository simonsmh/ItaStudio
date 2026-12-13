import type { Brush, Design } from './ink'

function checks(b: Brush, size: number, nx: number, ny: number) {
  const { black, white, rect } = b
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++)
      rect(i * size, j * size, size + 0.22, size + 0.22, (i + j) % 2 ? black : white)
  }
}
function halftone(b: Brush, x0: number, y0: number, w: number, h: number, ink: string) {
  const { disk } = b
  const step = 9
  for (let x = 0; x < w; x += step)
    for (let y = 0; y < h; y += step) {
      const r = 3.75 * (1 - x / w) * (1 - (y / h) * 0.49)
      if (r > 0.42) disk(x0 + x + ((y / step) % 2 ? step / 2 : 0), y0 + y, r, ink)
    }
}
function warning(b: Brush, n: number) {
  const { black, G, fill, at } = b
  for (let i = 0; i < n; i++)
    at(i * 12, 0, () => {
      fill('M0 0H6L-1 12H-7Z', G)
      fill('M6 0H12L5 12H-1Z', black)
    })
}

export const gt: Design = (b) => {
  const { P, A, G, black, shadow, white, light, grade, stroke, fill, at, within, fade, outlined } = b
  const body = 'M-21 158L203 110L268 49L573 49L621 94L1030 12V186L769 236L160 227L-18 208Z'
  fill(body, grade(0, 51, 0, 239, P, shadow, black, shadow))
  const check = 'M-6 171L284 93L126 223L-6 240Z M767 149L1005 16L1001 133L856 154Z'
  within(check, () => {
    at(-82, 128, () => checks(b, 23, 20, 7), -12)
    at(719, 54, () => checks(b, 24, 15, 7), -12)
  })
  const ribbon = 'M-31 211L318 65H488L666 101L1041 -4L898 92L617 138L423 100L73 231Z'
  fill(ribbon, grade(441, 34, 456, 115, A, white, A, P))
  stroke(ribbon, black, 2.8)
  fill('M-13 203L374 37H553L586 64L358 78L0 226Z', P)
  fill(
    'M0 213L360 65L601 67L677 122L922 61L818 154L397 170L176 193Z',
    grade(545, 73, 547, 175, light, P, shadow, black),
  )
  fill('M752 136L1024 34L1020 91L866 128L743 229L655 229Z', A)
  outlined('M-8 197L373 30H555L653 108L1000 15', white, 4)
  stroke('M0 190L377 23H557L655 102L1008 7', A, 2)
  stroke('M9 220L354 75L446 75 M782 196L876 122L1016 85', G, 4)
  within('M-5 206L160 138L261 135L190 177L-6 224Z', () => {
    at(-45, 177, () => checks(b, 17, 21, 6), -14)
  })
  outlined('M-1 222L185 179L251 150', G, 2.1)
  const rocker = 'M-5 239L152 194L387 220L550 220L721 191L922 166L1005 107V190L937 229L273 245Z'
  fill(rocker, grade(482, 163, 494, 248, A, black, P, black))
  within(rocker, () => {
    fade(0.52, () => halftone(b, 152, 201, 263, 49, G))
    at(852, 177, () => checks(b, 16, 13, 5), -18)
  })
  stroke('M10 239L160 207L388 228L541 228L665 213L849 177L1003 118', white, 4)
  stroke('M196 235L331 240L601 238L869 186L978 125', G, 3)
  for (const [x, y, n] of [
    [46, 164, 6],
    [794, 87, 4],
    [268, 56, 4],
    [691, 234, 6],
  ])
    for (let i = 0; i < n; i++) {
      at(x + i * 15, y, () => fill('M0 0L16 -19H26L10 0Z', i === 0 ? A : black), -9)
    }
}

export const storm: Design = (b) => {
  const {
    P,
    A,
    G,
    white,
    light,
    black,
    shadow,
    shade,
    grade,
    fill,
    stroke,
    at,
    fade,
    outlined,
    particles,
  } = b
  const front =
    'M-14 221L127 121L90 181L346 32L380 68L637 30L599 69L940 2L890 57L1032 33V217L280 222L221 242L119 204Z'
  fill(front, grade(398, 22, 388, 238, P, shadow, black, P))
  const flank = () => {
    fill(
      'M-8 195L173 72L138 111L302 42L241 107L277 88L104 229L155 164Z',
      grade(149, 71, 192, 176, shade, P, A, light, shadow),
    )
    fill(
      'M-8 181L120 53L81 112L240 13L195 69L296 17L116 172L167 106L34 208L69 153Z',
      grade(141, 33, 195, 93, P, A, white, P),
    )
    stroke('M1 178L89 93L76 126L241 23L207 68L277 29', black, 2.3)
    fill('M147 198L229 127L191 144L343 47L267 146L306 131Z', grade(217, 56, 263, 143, A, black, light, P))
    fade(0.68, () => at(98, 116, () => halftone(b, 0, 0, 149, 51, white), -28))
    for (let i = 0; i < 5; i++)
      at(i * 50, 96 + (i % 2) * 80, () => fill('M0 0L73 -51L26 -12L39 -13L3 15Z', i % 2 ? P : A))
  }
  flank()
  at(1008, -10, flank, 3, -1, 1)
  fill(
    'M-20 239L221 157L146 206L395 166L270 222L530 192L507 211L776 170L676 223L1019 137L1018 215L868 204L902 224L271 246L95 227L53 249Z',
    grade(250, 147, 277, 251, white, P, black, A, P),
  )
  const bolt =
    'M-7 184L132 140L90 172L298 66L239 107L354 77L347 94L482 62L428 90L507 80L626 113L676 85L718 96L838 49L791 93L911 65L893 72L1020 38'
  fade(0.47, () => stroke(bolt, A, 13))
  stroke(bolt, A, 7)
  stroke(bolt, white, 2.5)
  outlined('M-8 237L201 182L135 222L356 196L309 231L479 215L448 227L701 208L651 227L1021 146', G, 2.4)
  stroke('M18 109L84 50 M211 169L290 147 M849 156L977 103 M679 245L898 207', white, 2.7)
  particles(46, 8)
}

export const prism: Design = (b) => {
  const {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    light,
    flash,
    white,
    grade,
    fill,
    stroke,
    outlined,
    at,
    fade,
    particles,
  } = b
  fill(
    'M-18 172L254 70L423 12L711 102L867 51L1018 146V221L548 242L218 209L-18 246Z',
    grade(425, 16, 448, 230, A, P, shadow, black),
  )
  const jewel = () => {
    const facets = [
      'M-2 165L18 84L125 126Z',
      'M18 84L150 45L125 126Z',
      'M150 45L217 69L125 126Z',
      'M217 69L293 8L253 121Z',
      'M217 69L253 121L125 126Z',
      'M253 121L293 8L346 66Z',
      'M-2 165L125 126L71 188Z',
      'M71 188L125 126L180 168Z',
      'M125 126L253 121L180 168Z',
      'M180 168L253 121L318 184Z',
      'M253 121L346 66L268 153Z',
      'M-4 246L71 188L94 217Z',
      'M71 188L180 168L94 217Z',
      'M94 217L180 168L208 222Z',
      'M180 168L318 184L208 222Z',
    ]
    const glass = grade(99, 76, 136, 163, light, P, flash, shade, shadow)
    const metal = grade(63, 54, 222, 181, black, A, G, white, A, P)
    facets.forEach((shape, i) => {
      fill(shape, [glass, black, metal, light, shadow, P, A][i % 7])
      stroke(shape, i % 4 ? black : white, i % 4 ? 0.88 : 1.73)
    })
    fill(
      'M65 72L150 45L125 126Z M214 68L274 14L244 66Z M150 174L180 168L201 184Z',
      grade(56, 44, 274, 144, white, P, A, flash),
    )
    stroke('M-9 154L125 126L306 17 M12 213L182 168L352 207', white, 1.9)
  }
  jewel()
  at(1013, -6, jewel, 3, -0.86, 0.96)
  fade(0.58, () => fill('M306 53L413 17L754 87L691 123L359 76Z', grade(496, 5, 477, 88, flash, P, shadow)))
  fill(
    'M0 246L316 197L579 221L761 178L1020 229L782 219L558 243L341 218Z',
    grade(431, 175, 432, 245, white, A, P, black),
  )
  outlined('M-23 250L312 199L564 227L785 181L1009 220', G, 2.5)
  particles(85, 3)
}

export const alloy: Design = (b) => {
  const { P, A, G, black, shadow, white, light, grade, fill, stroke, at, within, outlined, fade } = b
  const body = 'M-9 86H175L230 49H461L521 74H708L780 41H1008V186L946 234H325L182 164H-9Z'
  fill(body, grade(87, 58, 119, 211, shadow, P, shadow, black))
  const armor = 'M-3 82H99L180 169H241L186 224H-3Z M738 121L926 26H1025V146L875 192L821 173H753Z'
  fill(armor, grade(871, 47, 881, 217, black, shadow, black))
  stroke(armor, A, 3)
  within(armor, () => {
    let d = ''
    for (let j = 0; j < 11; j++)
      for (let i = 0; i < 27; i++) {
        const x = i * 21 + (i > 13 ? 427 : 0),
          y = j * 24 + (i % 2) * 12
        d += `M${x - 13} ${y}l6.5 -11h13l6.5 11l-6.5 11h-13Z`
      }
    stroke(d, light, 1.2)
  })
  const plates = () => {
    const seam = 'M0 66L119 59L231 163L336 148L278 192L219 201L105 107L0 113Z'
    fill(seam, grade(83, 63, 32, 137, A, black, shadow, P, black))
    stroke(seam, black, 7)
    stroke(seam, G, 2)
    fill('M2 153H84L166 235H-1Z', black)
    at(0, 181, () => warning(b, 10), -2, 1.2)
    stroke('M3 201H50L89 240 M7 67L111 61L231 167', white, 2.4)
    fade(0.46, () => at(86, 77, () => halftone(b, 0, 0, 118, 40, white), 39))
  }
  plates()
  at(1008, -8, plates, 4, -0.89, 0.88)
  fill(
    'M122 226L245 169L464 213H691L832 155H975L900 226L661 244H201Z',
    grade(490, 167, 492, 244, P, black, shadow, P),
  )
  outlined('M140 237L249 181L459 221H698L843 164H1009', A, 4)
  stroke('M233 239L270 213L380 228 M713 221L848 171H1002 M328 74H416L470 84', white, 2.4)
  at(818, 216, () => warning(b, 12), -9, 1)
}

export const ridge: Design = (b) => {
  const {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    white,
    light,
    grade,
    disk,
    fill,
    stroke,
    at,
    within,
    outlined,
    fade,
  } = b
  const base = 'M-22 88L95 113L218 95L352 29L528 53L630 67L708 92L875 72L1038 161L1028 238H-26Z'
  disk(797, 100, 93, grade(811, 19, 808, 175, G, A, shade))
  fill(base, grade(476, 27, 466, 207, P, shadow, black))
  const contours = () => {
    for (let j = 0; j < 17; j++) {
      let d = ''
      for (let i = 0; i < 50; i++) {
        const x = i * 7.6,
          y = 8 + j * 14 + Math.sin(i / 4.2 + j / 3.6) * 17 + Math.cos(i / 7.7 + j / 5) * 19
        d += (i ? 'L' : 'M') + x + ' ' + y
      }
      stroke(d, j % 5 ? light : G, j % 5 ? 0.78 : 1.9)
    }
  }
  const peak = () => {
    fill(
      'M-22 219L25 167L45 171L138 45L159 62L173 54L230 106L252 80L330 193Z',
      grade(96, 71, 117, 211, light, shadow, black),
    )
    fill(
      'M46 171L138 45L159 62L173 54L224 101L176 82L197 133L158 93L145 124L120 102L75 152L89 127Z',
      grade(142, 63, 118, 153, white, light, P),
    )
    fill(
      'M5 195L95 111L70 153L126 115L82 193L179 121L205 148L229 110L258 87L247 144L287 188L175 154L81 204Z',
      grade(158, 79, 162, 170, white, P, shadow),
    )
    fade(0.54, () => at(15, 114, contours, -4, 0.93, 0.42))
  }
  within(base, () =>
    fade(0.5, () => {
      at(0, 0, contours, -3, 1.55, 1)
      at(1011, 0, contours, -14, -1.48, 1)
    }),
  )
  peak()
  at(1000, -14, peak, 0, -0.99, 0.97)
  fill(
    'M-19 200L96 161L221 197L392 145L207 212L479 212L548 237L914 166L1011 195L1011 230L266 248L-8 212Z',
    grade(144, 178, 128, 249, P, black, A, shadow),
  )
  outlined('M-14 212L118 187L217 215L471 216L550 241L946 176L1009 195', G, 2.4)
  at(0, 220, () => warning(b, 9), -8)
  at(844, 204, () => warning(b, 11), -9)
  stroke('M344 230H439L477 237 M235 72L297 47 M869 225L983 209', white, 2.5)
}
