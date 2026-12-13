import type { Brush, Design } from './ink'
import { polar } from './ink'

/** Foreshortened porcelain lilies and detached petals use the selected
 * pinstripe colour for both the stamens and the leaf tracery. */
function lily(b: Brush) {
  const {
    shade,
    light,
    P,
    A,
    G,
    black,
    flash,
    white,
    at,
    repeat,
    stroke,
    fill,
    grade,
    arc,
    disk,
    sparkle,
  } = b
  const petal = 'M0 1C-32 -24 -19 -50 8 -67Q5 -52 16 -45Q21 -23 0 1Z'
  const vein = 'M0 -3Q-9 -39 5 -59 M-1 -10Q-1 -23 11 -34M-5 -27Q-13 -39 -2 -51'
  repeat(
    3,
    () => {
      fill(petal, grade(0, -61, 0, 0, white, light, P, shade))
      stroke(petal, black, 1.6)
      stroke(vein, white, 0.9)
    },
    -36,
  )
  repeat(
    3,
    () => {
      fill(petal, grade(-20, -32, 19, -18, light, white, flash, white, light))
      stroke(petal, black, 1.7)
      stroke(vein, A, 1)
      fill('M0 -2Q-6 -16 -11 -21Q-2 -16 1 -31Q4 -19 10 -23Z', G)
      stroke('M-14 -21Q-18 -42 4 -60', white, 2.2)
    },
    24,
  )
  repeat(9, (i) =>
    at(
      0,
      0,
      () => {
        stroke('M0 0Q7 -10 0 -24', black, 2)
        stroke('M0 0Q7 -10 0 -24', G, 0.9)
        disk(0, -24, 2.6, G)
        arc(0, -24, 2.6, black, 0.8)
      },
      0,
      i % 2 ? 0.75 : 1,
    ),
  )
  disk(0, 0, 6, black)
  sparkle(0, 0, 8, white)
}

function petals(b: Brush, count: number, curve: number) {
  const { at, fill, stroke, grade, white, light, A, flash, shade } = b
  const d = 'M0 0C-21 -15 -5 -30 0 -26Q15 -32 13 -21Q10 -4 0 0Z'
  const tint = grade(-4, -24, 2, 0, white, flash, A)
  for (let i = 0; i < count; i++) {
    const x = (i * 167.34) % 1000
    const y = 148 + Math.sin(x / 122 + curve) * 61 + Math.sin(i * 214.5) * 39
    if (x > 310 && x < 728 && y > 81 && y < 210) continue
    at(
      x,
      y,
      () => {
        fill(d, i % 4 ? tint : light)
        stroke(d, shade, 1.1)
        stroke('M0 -4Q-4 -16 0 -23', white, 1.1)
      },
      i * 51.7,
      0.23 + (i % 6) * 0.123,
      0.45 + (i % 3) * 0.19,
    )
  }
}
export const nocturne: Design = (b) => {
  const {
    black,
    shadow,
    shade,
    P,
    A,
    G,
    white,
    light,
    foil,
    stroke,
    fill,
    arc,
    disk,
    haze,
    grade,
    within,
    fade,
    at,
    outlined,
    particles,
  } = b
  const sail =
    'M-12 201C208 207 257 -13 615 59C788 89 838 87 1030 2L1030 219C864 184 649 242 468 238Q206 242 -12 201Z'
  fill(sail, grade(406, 22, 441, 237, shade, P, shadow, black, shadow))
  within(sail, () => {
    fade(0.55, () => disk(681, 74, 273, haze(681, 74, 273, A)))
    fade(0.48, () => disk(211, 141, 164, haze(211, 141, 164, P)))
    for (let i = 0; i < 8; i++) {
      arc(614, 142, 70 + i * 13, i % 2 ? light : G, i % 3 ? 0.6 : 1.7)
    }
    fade(0.72, () => {
      for (let i = 0; i < 18; i++)
        stroke(
          'M' + polar(-186 + i * 10, 138, 614, 142) + 'L' + polar(-186 + i * 10, 177, 614, 142),
          G,
          i % 3 ? 0.7 : 2,
        )
    })
  })
  const orbit = 'M15 190C258 175 274 -26 606 52S913 64 1012 5'
  outlined(orbit, foil, 2.2)
  stroke('M42 181C249 159 294 -18 551 36', A, 3)
  fill('M-40 243C144 132 160 45 426 27Q242 81 123 216Z', grade(0, 65, 42, 187, shadow, A, P, black))
  fill('M-10 237Q216 156 278 78Q190 189 51 231Z', grade(29, 211, 251, 126, black, P, light, white, A))
  fill(
    'M668 224Q807 188 912 66Q957 34 1020 29L1020 155Q904 104 668 224Z',
    grade(772, 100, 831, 200, P, black, A, shadow),
  )
  fill('M749 197Q877 87 1014 57L1007 108Q920 76 749 197Z', grade(808, 115, 997, 61, A, white, G))
  fill(
    'M-10 254Q286 176 493 213Q785 248 1018 137L1016 245L689 242Q271 194 -10 254Z',
    grade(0, 183, 0, 255, A, P, black, P, white),
  )
  const hem = 'M-17 246Q211 201 477 216Q776 254 1013 153'
  outlined(hem, foil, 2.2)
  stroke('M-12 234Q215 193 395 206 M768 233Q901 223 1028 177', white, 1.6)
  const stem =
    'M0 0C19 -49 128 -22 146 -75Q140 -38 95 -30Q141 -34 172 -10C123 -18 138 -8 82 -24Q132 12 122 28Q72 -24 0 0Z'
  for (const [x, y, r, s] of [
    [167, 148, -11, 1],
    [124, 168, 161, 0.91],
    [896, 106, 161, 0.97],
    [929, 83, -8, 1],
  ]) {
    at(
      x,
      y,
      () => {
        fill(stem, grade(62, -57, 72, 21, P, black, shade, A))
        stroke(stem, G, 1.35)
        stroke('M0 0Q62 -42 154 -14 M34 -17Q126 -20 142 -63', white, 1.1)
      },
      r,
      s,
    )
  }
  petals(b, 33, 1)
  at(153, 156, () => lily(b), -23, 1.09, 0.79)
  at(890, 100, () => lily(b), 9, 1.01, 0.76)
  at(945, 143, () => lily(b), -16, 0.54, 0.48)
  at(227, 107, () => lily(b), -16, 0.53, 0.4)
  particles(87, 4)
}
function blossom(b: Brush) {
  const { repeat, fill, stroke, disk, grade, black, shade, flash, white, A, G, sparkle } = b
  const petal = 'M0 0C-15 -4 -20 -25 -8 -27L0 -21L8 -27Q25 -15 0 0Z'
  repeat(5, () => {
    fill(petal, grade(0, -27, 0, 0, white, flash, A))
    stroke(petal, black, 1.4)
    stroke('M0 -2Q6 -9 4 -15M0 -1Q-5 -6 -9 -12', shade, 1.1)
    disk(-9, -12, 1.5, G)
    disk(4, -15, 1.5, G)
  })
  disk(0, 0, 5, shade)
  sparkle(0, 0, 7, white, 22)
}
export const sakura: Design = (b) => {
  const {
    P,
    A,
    G,
    shade,
    shadow,
    black,
    light,
    flash,
    grade,
    fill,
    stroke,
    at,
    arc,
    fade,
    repeat,
    within,
    outlined,
    foil,
    particles,
  } = b
  const paper = 'M-11 206Q173 179 236 93T476 54Q812 170 1021 11V206L820 179L709 247L121 231Z'
  fill(paper, grade(299, 59, 325, 217, A, shade, shadow, black))
  within(paper, () => {
    fade(0.42, () => {
      for (let x = 0; x <= 1000; x += 68) {
        for (let y = 0; y < 280; y += 68) arc(x, y, 48, G, 0.8)
      }
    })
  })
  fill('M-2 184C251 178 183 -41 528 40C225 -12 284 236 8 240Z', grade(75, 12, 76, 218, G, A, shade, black))
  fill('M630 230L1021 30L1008 189L728 248Z', grade(887, 79, 914, 207, black, P, A, shade))
  const fan = () => {
    const shape = 'M0 0L-97 -63Q-62 -117 0 -118Q63 -117 97 -63Z'
    fill(shape, grade(0, -120, -25, 0, A, shade, black))
    stroke(shape, black, 3)
    within(shape, () => {
      repeat(48, () => stroke('M0 -126V0', G, 1.3))
      arc(0, 0, 103, G, 2)
      arc(0, 0, 98, flash, 1)
      arc(0, 0, 48, black, 4)
    })
  }
  at(139, 213, fan, -12, 1.24, 1.3)
  at(874, 175, fan, 8, 1.46, 1.2)
  fill(
    'M0 235Q184 243 357 80Q229 219 506 205Q820 187 1013 94L1012 177Q707 252 513 220Q376 200 237 230Z',
    grade(484, 124, 483, 237, shade, black, P, light),
  )
  outlined('M-10 218Q154 273 369 61 M398 207C669 247 982 98 1003 75', foil, 3)
  stroke('M933 181Q788 228 584 239 M46 206Q142 236 282 126', A, 3)
  const branch =
    'M-9 137Q80 191 188 126L184 106L221 85L207 69L225 70L295 19L262 64L309 72L239 76L201 104L207 131Q155 177 93 169L65 177Z'
  fill(branch, black)
  stroke(branch, G, 1.4)
  at(
    1010,
    236,
    () => {
      fill(branch, black)
      stroke(branch, G, 1)
    },
    180,
    0.88,
  )
  petals(b, 42, -1)
  for (const [x, y, r, s] of [
    [92, 166, -10, 0.73],
    [157, 138, 17, 1.2],
    [206, 102, 31, 0.82],
    [244, 73, 37, 1.25],
    [285, 66, 3, 0.49],
    [928, 97, 4, 1.12],
    [855, 137, 12, 0.91],
    [816, 158, -22, 1.34],
    [769, 183, 1, 0.59],
  ]) {
    at(x, y, () => blossom(b), r, s)
  }
  particles(43, 22)
}

/** Interlocking asa-no-ha cells. Keep a single path for all export tiles. */
let weave: string | undefined
function asanoha() {
  const r = 29.6,
    cell = (x: number, y: number) => {
      let d = ''
      for (let i = 0; i < 6; i++) {
        const s = 60 * i
        d +=
          'M' + polar(s, r, x, y) + 'L' + polar(s + 60, r, x, y) + 'L' + polar(s + 30, r * 0.51, x, y) + 'Z'
        d += 'M' + polar(s, r, x, y) + 'L' + x + ' ' + y + 'L' + polar(s + 30, r * 0.51, x, y)
      }
      return d
    }
  let motif = ''
  for (let i = 0; i < 25; i++)
    for (let j = 0; j < 6; j++) motif += cell(i * 44.4, j * 51.26 + (i % 2) * 25.63)
  return motif
}
export const brocade: Design = (b) => {
  const {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    white,
    light,
    foil,
    grade,
    stroke,
    fill,
    fade,
    within,
    at,
    repeat,
    outlined,
    particles,
  } = b
  const top = 'M-25 102L341 18L672 87L1040 12L1030 167L803 240L242 232L-24 174Z'
  fill(top, grade(345, 184, 310, 15, black, shadow, P, A))
  within(top, () => {
    const motif = (weave ??= asanoha())
    fade(0.75, () => stroke(motif, foil, 0.93))
  })
  const ribbon = 'M-38 228L1000 0L1000 97L0 235Z'
  fill(ribbon, grade(666, 14, 690, 130, black, P, black))
  stroke(ribbon, G, 1.9)
  fill(
    'M-13 193L283 92L538 42L724 111L1000 230L1000 255L361 209Z',
    grade(390, 78, 356, 212, P, shadow, black, shade),
  )
  const cross = 'M-25 57L64 36L385 209L248 236Z M756 243L981 28L1040 114L932 186Z'
  fill(cross, grade(105, 120, 198, 23, black, shade, A))
  stroke(cross, black, 4)
  stroke(cross, G, 2)
  within(cross, () => {
    let waves = ''
    for (let j = 0; j < 11; j++)
      for (let i = 0; i < 14; i++) {
        const x = 42 * i + (j % 2) * 21 + (i > 7 ? 410 : 0),
          y = j * 25
        for (let k = 1; k < 5; k++) {
          const r = k * 5.3
          waves += 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 0 1 ' + r * 2 + ' 0'
        }
      }
    stroke(waves, light, 0.9)
  })
  fill(
    'M-12 221L465 201L687 238L1022 146L1020 222L751 242L363 249L-12 236Z',
    grade(196, 199, 200, 253, A, black, shade, P),
  )
  outlined('M-2 220L481 200L721 238L1000 161', foil, 3)
  stroke('M84 77L475 219L371 146 M785 245L968 92', white, 1.6)
  const knot = () => {
    const cord = 'M0 0C-8 44 -92 5 -30 -2Q-6 -4 0 0'
    repeat(5, () => outlined(cord, foil, 5))
    at(0, 0, () => blossom(b), 0, 0.82)
  }
  at(199, 144, knot, -15, 1.3)
  at(886, 123, knot, 22, 1.45)
  particles(31)
}

export const plume: Design = (b) => {
  const {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    white,
    light,
    foil,
    grade,
    stroke,
    fill,
    at,
    outlined,
    particles,
  } = b
  fill(
    'M-9 63L110 138L308 55L718 69L927 162L1017 22L1008 239L292 247L-12 189Z',
    grade(310, 51, 290, 232, G, P, shadow, black, A),
  )
  fill('M50 221L344 97L772 42L892 181L732 239L318 213Z', grade(430, 0, 449, 227, A, P, black, shadow))
  const wing = () => {
    const quill = 'M-18 8Q-115 -13 -157 -40Q-209 -89 -317 -91Q-215 -91 -181 -67Q-131 -39 -49 -34Z'
    for (let i = 0; i < 8; i++) {
      at(
        0,
        0,
        () => {
          fill(quill, grade(-66, -12, -66, -90, black, P, light, white, light))
          stroke(quill, black, 2.7)
          stroke('M-21 2Q-110 -16 -152 -42Q-232 -89 -303 -89', i % 2 ? white : G, 1.8)
        },
        i * 4 - 25,
        0.72 + i * 0.059,
      )
    }
    const trim = 'M-305 -32C-165 -46 -214 52 -9 36L8 13Q-146 2 -159 -60Q-182 2 -305 -32Z'
    fill(trim, grade(-12, 28, 21, -71, black, shade, A, black))
    stroke(trim, foil, 2.2)
    stroke('M-274 -31Q-190 6 -159 -50Q-140 16 -35 22', white, 1.6)
  }
  at(315, 156, wing, 1, 1.02, 0.87)
  at(751, 169, wing, -10, -0.92, 0.89)
  fill(
    'M-8 189Q134 217 213 196Q482 243 893 175L1008 165L964 210Q840 227 607 228L32 239Z',
    grade(24, 173, 24, 242, P, black, A, white),
  )
  outlined('M46 199Q210 206 288 130C289 267 867 198 1020 157', foil, 2.35)
  stroke('M10 239L300 223 M315 60L391 23L963 113 M806 228L974 216', P, 2.4)
  particles(54, 23)
}
