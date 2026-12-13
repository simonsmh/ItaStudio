import type { Design } from './ink'

export const orbit: Design = (b) => {
  const {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    light,
    white,
    foil,
    grade,
    haze,
    disk,
    arc,
    fill,
    stroke,
    at,
    repeat,
    within,
    fade,
    outlined,
    sparkle,
    particles,
  } = b
  const body = 'M-3 183C212 84 397 -23 697 58Q882 110 1034 10L1046 209Q722 154 542 224Q343 198 -10 239Z'
  fill(body, grade(665, 32, 678, 222, A, P, shadow, black))
  within(body, () => {
    fade(0.65, () => disk(728, 124, 220, haze(728, 124, 220, A)))
    fade(0.68, () => disk(195, 184, 154, haze(195, 184, 154, P)))
    for (let i = 1; i < 9; i++) arc(721, 102, 95 + 11 * i, i % 2 ? light : G, i % 4 ? 0.6 : 1.9)
  })
  const trails = 'M-21 207Q160 99 363 52Q662 -19 840 146Q746 218 572 233Q325 253 108 159'
  stroke(trails, G, 2.2)
  stroke('M0 185Q181 96 337 58Q747 -45 915 185', A, 3)
  const astrolabe = () => {
    disk(0, 0, 86, grade(6, -94, 5, 77, P, black, shadow))
    for (const r of [66, 70, 78, 88]) arc(0, 0, r, foil, r % 10 === 0 ? 2.2 : 1)
    repeat(64, (i) => stroke('M0 -85V-' + (i % 4 ? 81 : 77), i % 4 ? white : G, i % 4 ? 0.9 : 1.7))
    repeat(8, (i) => {
      fill('M0 0L-7 -9L0 -57L7 -9Z', i % 2 ? light : G)
      fill('M0 0V-50L5 -10Z', i % 2 ? P : shade)
      stroke('M-2 -56L0 -77L2 -56', white, 0.9)
    })
    arc(0, 0, 32, G, 1.3)
    sparkle(0, 0, 20)
  }
  at(169, 143, astrolabe, 19)
  at(876, 104, astrolabe, -9, 0.88)
  const ecliptic = 'M-36 115C148 209 516 250 777 186S1020 51 918 27'
  outlined(ecliptic, foil, 2.7)
  stroke('M-9 126C231 215 510 257 793 183S1013 48 932 40', white, 1.35)
  fill(
    'M-25 209Q110 237 382 214Q647 231 1021 106V166Q741 235 544 237Q309 217 -25 249Z',
    grade(524, 160, 525, 239, shade, black, P, light),
  )
  const route = 'M-2 221L93 185L167 136L264 154L292 83L355 58L412 87 M701 67L815 92L893 44L910 123L978 141'
  stroke(route, light, 1.2)
  for (const [x, y] of [
    [93, 185],
    [167, 136],
    [264, 154],
    [292, 83],
    [355, 58],
    [412, 87],
    [701, 67],
    [815, 92],
    [893, 44],
    [910, 123],
    [978, 141],
  ]) {
    disk(x, y, 5, G)
    arc(x, y, 7, black, 1.5)
    sparkle(x, y, 13)
  }
  particles(142, 7)
}

export const trace: Design = (b) => {
  const { P, A, G, black, shadow, white, light, grade, fill, stroke, at, disk, arc, outlined, rect, fade } =
    b
  const board = 'M-13 78H206L275 42H404L483 75H721L775 31H1019V169L805 201L728 235H216L143 204H-16Z'
  fill(board, grade(0, 32, 30, 224, P, shadow, black))
  const connector = () => {
    for (let i = 0; i < 8; i++) {
      const y0 = 87 + i * 13
      const x1 = 52 + i * 14
      const y1 = i % 4 < 2 ? y0 - 44 : y0 + 41
      const x2 = 182 + i * 12
      const line = `M-3 ${y0}H${x1}L${x1 + 42} ${y1}H${x2}L${x2 + 20} ${y1 - 20}`
      const ink = i % 3 === 1 ? G : i % 2 ? A : light
      outlined(line, ink, i % 3 ? 2.4 : 4)
      disk(x2 + 20, y1 - 20, 7, black)
      arc(x2 + 20, y1 - 20, 6, ink, 2.4)
    }
    stroke('M-5 182H87L127 208H174L222 146H303L355 90H429', white, 3.3)
    stroke('M2 161H79L130 198H168L213 138H301L349 82H436', A, 2.2)
    for (let i = 0; i < 24; i++) rect(12 + i * 8, 68, 5, 7, i % 4 ? G : A)
  }
  connector()
  at(1011, -9, connector, 2, -1, 0.91)
  const ridge = 'M-5 235H104L159 208H288L333 221H672L731 196H822L908 170H1013V212L776 236H-5Z'
  fill(ridge, grade(0, 189, 0, 241, A, black, P))
  stroke(ridge, A, 1.7)
  for (let i = 0; i < 8; i++) {
    const x = 225 + 89 * i
    fade(i % 2 ? 0.93 : 0.54, () =>
      at(x, 220, () => {
        for (let j = 0; j < 7; j++) rect(j * 10, 0, 7, 1 + ((j * 7) % 13), white)
      }),
    )
  }
  outlined('M-5 241H355L385 228H677L740 204H836L910 179H1012', G, 2.4)
  outlined('M280 52H394L442 72H572', light, 1.7)
}

export const field: Design = (b) => {
  const { P, A, G, black, shadow, shade, white, light, grade, fill, stroke, at, outlined, particles } = b
  const ribbon =
    'M-15 169C161 -37 255 238 463 71C562 -3 689 21 792 115Q917 217 1013 57V139Q856 254 723 142C602 34 421 354 107 170Q31 125 -17 237Z'
  fill(ribbon, grade(314, 27, 343, 234, P, A, black, shadow, P))
  fill(
    'M-5 80C126 296 282 68 469 98Q668 141 823 76Q905 35 1030 108L1010 204Q827 129 672 197Q547 267 295 157Q88 308 -9 115Z',
    grade(367, 42, 391, 207, A, shadow, black, shade),
  )
  const strings = () => {
    for (let i = 0; i < 26; i++) {
      const y = i * 5
      const line = `M-42 ${72 + y}C128 ${-130 + y * 3.8} 181 ${355 - y * 2.7} 304 ${149 - y * 0.41}Q489 ${12 + y * 0.5} 543 ${45 + y * 0.53}`
      stroke(
        line,
        grade(0, 0, 421, 139, i % 6 ? P : white, i % 4 ? A : G, light, i % 4 ? P : G),
        i % 5 ? 0.89 : 2.6,
      )
    }
  }
  strings()
  at(1015, -11, strings, -3, -0.93, 0.98)
  const ribbon2 =
    'M-8 95C105 245 246 232 379 205Q656 152 847 192Q952 231 1017 122Q996 248 845 212Q690 183 455 222Q81 281 -8 95Z'
  fill(ribbon2, grade(490, 154, 491, 250, A, P, black, light))
  outlined('M-15 99C137 319 373 158 557 190Q716 199 842 189Q993 182 1016 87', G, 1.85)
  stroke('M4 67C83 222 247 245 417 205Q611 158 820 219Q970 251 1000 152', white, 1.42)
  particles(53, 9)
}

export const club: Design = (b) => {
  const { P, A, G, black, shadow, white, light, grade, fill, stroke, at, arc, disk, rect, outlined } = b
  const deck = 'M-11 94L335 60L421 22L657 58L733 91L809 54H1010V236L709 193L615 229H149L-10 203Z'
  fill(deck, grade(511, 28, 527, 220, P, shadow, black))
  const cone = () => {
    disk(0, 0, 83, grade(0, -77, 22, 86, black, P, black))
    for (let r = 1; r < 9; r++) arc(0, 0, 17 + r * 8, r === 6 ? G : r % 3 ? shadow : A, r === 6 ? 3 : 1.6)
    arc(0, 0, 78, white, 2, -36, 112)
    arc(0, 0, 75, A, 3.1, -181, -38)
    disk(0, 0, 23, grade(0, -24, 9, 27, light, black, A))
  }
  at(143, 128, cone, 11, 1.09)
  at(905, 130, cone, 17, 1.17)
  const bars = () => {
    const ink = grade(0, -131, 0, 4, G, A, P, light)
    for (let i = 0; i < 28; i++) {
      const height = 17 + 82 * (0.5 + 0.5 * Math.sin(i * 0.49)) * (0.52 + 0.5 * Math.sin(2.78 * i))
      rect(i * 10, -height, 6, height, ink)
      rect(i * 10, -height - 11, 6, 5, G)
      rect(i * 10, 0, 6, height * 0.3, i % 2 ? A : P)
    }
  }
  at(0, 196, bars, -6)
  at(1008, 161, bars, 8, -1, 0.85)
  const beat =
    'M-9 192L36 176L52 181L68 91L88 207L121 127L147 187L177 63L202 164L221 140L235 159L255 137L271 149L287 136L407 79 M696 105L764 134L788 108L811 130L832 61L860 155L881 127L902 201L937 73L962 172L987 111L1018 161'
  outlined(beat, white, 2.7)
  fill(
    'M-10 238L74 205L276 174L331 200L560 213L926 157L1023 166L822 207L671 240L416 227L295 234Z',
    grade(471, 166, 472, 239, A, black, P, A),
  )
  stroke('M0 234L131 204L287 183L337 204L559 220L928 165L998 170', G, 3.7)
  for (let i = 0; i < 65; i++) rect(i * 16, 236, 10, i % 4 ? 4 : 10, i % 3 ? black : A)
}
