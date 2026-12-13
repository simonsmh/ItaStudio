import type { Design } from './ink'

export const tide: Design = (b) => {
  const {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    white,
    light,
    flash,
    foil,
    grade,
    haze,
    disk,
    arc,
    fill,
    stroke,
    at,
    fade,
    outlined,
    particles,
  } = b
  const layer = 'M-40 130Q37 207 173 95T490 73T830 100Q912 50 1028 101L1021 246L-20 239Z'
  disk(752, 121, 108, grade(759, 13, 760, 222, A, G, shade))
  arc(752, 121, 114, black, 3)
  arc(752, 121, 114, G, 1)
  fill(layer, grade(483, 40, 461, 215, P, shadow, black))
  stroke(layer, black, 3)
  stroke(layer, foil, 1.4)
  const crest = () => {
    const curl =
      'M-156 126Q-82 93 -66 20C-23 -147 125 -88 114 14C75 -69 -30 47 124 46Q190 42 244 -18Q191 140 18 112Z'
    fill(curl, grade(0, -75, 29, 106, white, P, shadow, black, A))
    stroke(curl, black, 4.4)
    stroke(curl, G, 1.55)
    fill(
      'M-116 118C3 34 -91 -92 78 -63C-29 -69 -3 34 -75 103Q-15 48 16 8Q36 88 153 61Q108 103 10 91Z',
      grade(-59, -38, 36, 132, P, black, shade, light),
    )
    for (let i = 0; i < 5; i++) {
      stroke(
        `M${-95 + i * 16} 103Q${-43 + i * 8} 73 ${-40 + i * 9} 22Q${-26 + i * 6} -47 ${14 + i * 5} -53`,
        i % 2 ? A : light,
        1.31,
      )
      stroke(
        `M${7 + i * 8} 42Q${79 + i * 5} ${121 - i * 9} ${166 + i * 4} ${56 - i * 4}`,
        i % 2 ? white : A,
        1.75,
      )
    }
    const spray =
      'M-94 68Q-83 50 -74 24Q-97 18 -70 5Q-74 -27 -52 -31Q-59 -51 -31 -52Q-19 -80 2 -73Q16 -95 37 -78Q61 -91 72 -76Q94 -83 99 -56Q119 -61 116 -39Q132 -12 113 18Q114 -7 99 -12Q100 10 80 8Q93 -15 57 -15Q45 -3 53 15Q16 -3 45 -25Q26 -29 17 -7Q10 -42 42 -44Q16 -67 -3 -31C-10 -51 -2 -52 -2 -54Q-38 -47 -38 -21Q-52 -28 -54 -5Q-68 -14 -68 27Z'
    fill(spray, grade(5, -89, 5, 20, white, light, flash, white))
    stroke(spray, black, 1.65)
    stroke('M-4 -63Q27 -84 48 -59Q66 -75 87 -54 M37 -44Q68 -42 81 -24 M-54 -13Q-42 -49 -22 -45', white, 2.7)
    for (let i = 0; i < 17; i++)
      disk(((i * 31) % 213) - 84, -29 - Math.sin(i * 12.1) * 41, 1.4 + (i % 3), white)
  }
  at(119, 144, crest, -8, 0.94, 0.81)
  at(908, 113, crest, -15, -1, 0.94)
  fade(0.55, () => disk(761, 193, 114, haze(761, 193, 114, P)))
  const wake = 'M-5 183Q59 266 217 193C380 252 495 186 570 214T937 168L1007 153V237Q725 180 530 238L10 247Z'
  fill(wake, grade(481, 176, 480, 254, A, black, P, light))
  stroke(wake, black, 1.8)
  for (let i = 0; i < 4; i++) {
    at(
      0,
      i * 5,
      () =>
        outlined(
          'M-17 197Q59 241 208 201Q405 235 553 218Q727 253 1011 160',
          i % 2 ? light : foil,
          i === 1 ? 2 : 1,
        ),
      0,
      1,
      1 - i * 0.009,
    )
  }
  particles(43, 5)
}

export const frost: Design = (b) => {
  const {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    white,
    light,
    flash,
    grade,
    fill,
    stroke,
    at,
    arc,
    repeat,
    outlined,
    particles,
  } = b
  fill(
    'M-48 246L128 70L211 129L524 31L625 74L702 39L834 102L1026 69L1020 226L372 212Z',
    grade(180, 19, 142, 210, light, P, shadow, black),
  )
  const shard = () => {
    const facet = 'M0 -137L21 -104V0L-9 29L-28 -9L-28 -88Z'
    fill(facet, grade(0, -112, 0, 32, white, A, P, shadow))
    stroke(facet, black, 2.6)
    fill(
      'M0 -134L17 -102L0 -89L-24 -88Z M-24 -85L0 -89V16L-24 -12Z',
      grade(-22, -117, 0, 1, white, light, shadow),
    )
    fill('M4 -82L18 -99V-7L7 7Z', grade(0, -107, 2, -4, shade, A, white))
    stroke('M0 -136V18 M-28 -88L0 -88L21 -104 M-28 -12L0 -33L21 0', G, 1.5)
  }
  for (const [x, y, r, s] of [
    [32, 206, 38, 1.22],
    [122, 204, 69, 1.2],
    [214, 188, 25, 1.2],
    [175, 171, -29, 0.81],
    [826, 182, 12, 0.91],
    [872, 196, -56, 1.3],
    [835, 182, 47, 1.54],
    [984, 164, 13, 1.22],
    [874, 212, 70, 1.31],
  ]) {
    at(x, y, shard, r, s)
  }
  const flake = () => {
    repeat(6, () => {
      const d = 'M0 0V-69 M-13 -58L0 -46L13 -58 M-19 -46L0 -32L19 -46 M-19 -20L0 -32L19 -20L0 -9Z'
      outlined(d, flash, 3.4, P)
      stroke(d, white, 1)
      fill('M0 -77L6 -68L0 -58L-6 -68Z', G)
    })
    arc(0, 0, 19, G, 2.3)
    arc(0, 0, 55, light, 0.8)
  }
  at(156, 132, flake, 10, 1.26)
  at(905, 96, flake, 17, 0.94)
  at(787, 140, flake, -29, 0.41)
  fill(
    'M-9 192L203 214L326 182L283 214L541 207L456 221L793 191L766 211L1016 154L1012 212L773 235L311 243L-3 227Z',
    grade(457, 177, 458, 242, P, A, black, flash),
  )
  outlined('M-9 219L256 216L325 196L310 218L595 211L580 224L766 210L1012 167', white, 2.4)
  stroke('M-2 234L446 224L325 243 M823 237L1000 211', G, 2.3)
  particles(107, 57)
}
export const fury: Design = (b) => {
  const { P, A, G, black, shadow, shade, white, flash, grade, fill, stroke, at, outlined, particles } = b
  const wake =
    'M-31 230Q38 182 192 162C360 137 410 -24 699 59L666 67Q745 107 1021 29L967 95L1011 95L1011 197Q800 153 622 224L331 229Q187 264 -31 230Z'
  fill(wake, grade(600, 40, 633, 221, A, P, shadow, black, shade))
  stroke(wake, black, 3)
  const plume = () => {
    const fire =
      'M0 63C24 0 165 45 155 -41Q174 -24 165 -1Q196 -26 205 -61C217 -31 205 -19 218 -22Q260 -101 315 -81C228 -63 304 10 192 32Q219 15 221 -3Q122 79 0 63Z'
    fill(fire, grade(102, 58, 76, -44, black, P, A, G))
    stroke(fire, black, 3)
    stroke(fire, G, 1)
    fill(
      'M20 57Q140 46 142 13Q165 19 192 -19Q191 -2 184 6Q219 -3 244 -35Q228 11 155 18Q127 54 20 57Z',
      grade(116, 60, 92, 6, shadow, A, flash),
    )
    stroke('M146 40Q196 18 199 -3 M247 -20Q279 -78 293 -74', white, 2)
  }
  at(-24, 114, plume, 5, 1.1, 0.79)
  at(-39, 141, plume, 9, 0.89, 0.54)
  at(1030, 122, plume, -2, -1.07, 0.93)
  at(1013, 164, plume, 12, -0.81, 0.74)
  fill(
    'M-14 249Q40 186 228 164Q155 196 128 212Q341 122 412 154Q299 143 227 211Q402 253 760 177Q690 220 623 222Q772 230 989 149L1021 171Q749 272 407 246L80 232Z',
    grade(340, 143, 344, 246, G, A, black, P, black),
  )
  outlined('M-5 246Q36 217 118 202Q282 141 333 153 Q266 166 204 218Q447 237 700 196', G, 2)
  stroke('M560 233Q761 235 1020 149 M40 251Q170 219 290 243', white, 3.1)
  for (let i = 0; i < 32; i++) {
    const x = (i * 317) % 1000
    if (x > 277 && x < 779) continue
    at(
      x,
      ((i * 63) % 184) + 9,
      () => fill('M0 0Q5 -8 25 -8Q9 -3 9 0Z', i % 2 ? G : A),
      -18,
      i % 2 ? 0.71 : 1.5,
    )
  }
  particles(49, 16)
}
