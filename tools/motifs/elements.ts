import {
  type Sheet,
  art,
  line,
  dot,
  oval,
  rect,
  at,
  row,
  spin,
  pair,
  pt,
  glint,
  spark,
  stone,
  pearl,
  filigree,
  ring,
} from './core'

function wave() {
  const swell =
    art(
      'M-131 51Q-96 44 -55 -22C-12 -98 88 -82 84 -4Q51 -28 29 -5C-2 32 59 56 102 34L124 44L85 68Q39 78 17 66Q-36 86 -69 62Q-104 70 -131 51Z',
      'sapphire',
      'k',
      2.2,
    ) +
    art(
      'M-123 54C-41 35 -68 -56 49 -54C-28 -43 -31 16 -52 32L-36 22Q-69 54 -109 55 M-34 54Q-23 -22 18 -22C-12 -6 -15 50 27 59Q-13 73 -34 54 M-11 32Q-11 70 88 46Q38 79 -11 32Z',
      'indigoink',
    ) +
    line(
      'M-102 46Q-65 26 -45 -12Q-26 -47 23 -58 M-69 57C-13 23 -52 -13 17 -45M-30 50Q-3 69 17 63Q-7 62 -23 41Q-36 14 -3 -10 M9 21Q29 58 91 42',
      'cyan',
      2,
    ) +
    line('M-96 54Q-37 54 -32 18Q-30 0 2 -19M-17 35Q0 65 67 58', 'w', 1.7)
  const foam =
    art(
      'M-52 -28C-39 -27 -29 -55 -20 -52Q-26 -64 -9 -65Q-15 -78 3 -73Q9 -86 20 -72Q37 -86 39 -73Q52 -81 58 -68Q88 -74 87 -56Q95 -56 96 -42Q89 -52 80 -51Q99 -34 92 -31Q110 -19 93 3Q94 -13 83 -15Q93 5 77 20Q85 6 70 0Q60 14 51 5Q62 4 60 -1Q46 -14 40 -3Q34 4 31 15C23 -5 11 -16 31 -21Q14 -20 9 -11C3 -26 14 -38 31 -39Q11 -51 -12 -28Q-14 -45 -36 -26L-46 -17Q-42 -28 -52 -28Z',
      'foam',
      'k',
      2,
    ) +
    line(
      'M35 -39Q62 -39 73 -17Q69 -40 53 -51Q64 -52 74 -43 M-6 -56Q19 -70 40 -55 M23 -29Q44 -33 48 -22',
      'w',
      2.7,
    )
  return (
    swell +
    foam +
    row(19, (i) =>
      dot(
        -82 + ((i * 37) % 201),
        -50 + ((i * 77) % 85) - Math.sin(i) * 11,
        1.4 + (i % 3),
        'foam',
        'k',
        0.9,
      ),
    )
  )
}
function mountain() {
  return (
    dot(-42, -25, 56, 'scarlet', 'k', 1.9) +
    line('M-113 -27H-43M-126 -21H-73M-114 -13H-32M46 -30H121M67 -40H129', 'claim', 3) +
    art('M-128 60L-67 8L-52 16L-3 -49L9 -47L18 -66L77 13L88 -5L129 60Z', 'indigoink', 'k', 2.5) +
    art(
      'M-53 16L-3 -49L9 -47L18 -66L73 8L50 -9L59 15L24 -25L38 17L13 -17L7 9L-4 -13L-11 3L-16 -13Z',
      'snow',
      'k',
      1.9,
    ) +
    art(
      'M-94 55L-42 17L-65 55Z M-48 55L-13 -4L-25 54Z M-15 54L-7 23L-6 49Z M11 55L17 -4L32 52Z M44 51L43 27L72 51Z M66 30L88 -5L95 7L85 5L85 23L80 13Z',
      'ice',
    ) +
    row(3, (i) =>
      filigree('M' + pt(-120 + i * 14, 60 + i * 9) + 'h' + (220 - i * 18) + 'l-3 3h-105', 'gold', 1.6),
    ) +
    row(3, (i) =>
      at(52 + i * 21, -68 + (i % 2) * 15, line('M0 0Q7 -3 14 6Q23 -2 28 -2', 'k', 2), i * 3, 0.9),
    )
  )
}
function cloud() {
  const swirl =
    art(
      'M-122 8Q-108 -11 -85 -7Q-68 -42 -24 -27C-18 -80 60 -80 62 -26C109 -34 120 16 81 19H-31C-78 19 -55 62 -21 33Q-46 78 -87 42Q-113 23 -74 9Z',
      'ivory',
      'k',
      2.5,
    ) +
    filigree(
      'M-113 4Q-100 -3 -67 2C-110 43 -50 63 -43 36C-65 42 -67 15 -35 11H82C101 11 103 -20 79 -18C62 -18 60 3 75 2Q86 0 81 -8 M54 -14C56 -72 -16 -74 -14 -21Q-12 10 21 4C47 0 43 -38 18 -33Q2 -28 14 -16 M-81 -5C-40 -50 -24 7 -44 5Q-56 3 -49 -8',
      'gold',
      3.5,
    )
  return (
    at(0, -20, swirl) +
    at(47, 50, swirl, 0, -0.61, 0.61) +
    spark(-73, -58, 11) +
    spark(82, 66, 11) +
    spark(105, 46, 6)
  )
}
function flame() {
  return (
    art(
      'M-22 101Q-111 68 -81 -26Q-78 17 -60 16Q-93 -59 -7 -113Q-24 -78 13 -53Q47 -29 44 -7Q76 -26 64 -53Q130 32 47 92Q29 106 6 109Q-19 110 -36 83Z',
      'scarlet',
      'k',
      2.4,
    ) +
    art(
      'M-17 91Q-77 73 -71 19Q-56 39 -44 28Q-69 -50 -21 -75Q-33 -61 5 -23Q31 -2 19 28Q56 19 75 -14Q79 88 13 99Z',
      'flame',
      'k',
      1.65,
    ) +
    art(
      'M-14 86Q-42 75 -44 48Q-31 63 -25 41Q-37 13 -17 -22Q15 15 5 43Q26 55 48 35Q32 104 -14 86Z',
      'gold',
    ) +
    art('M0 91Q-29 73 -10 25Q1 48 -5 60L22 52Z', 'claim') +
    spark(49, -65, 12, 'flame') +
    spark(-87, -58, 9, 'flame') +
    spark(105, 48, 7, 'flame')
  )
}
function lightning() {
  const d = 'M-3 -103L79 -103L21 -18L73 -25L-67 114L-16 21L-79 28Z'
  return at(
    0,
    0,
    line(d, 'k', 13) +
      line(d, 'w', 8) +
      art(d, 'amber', 'k', 3) +
      art('M6 -95H51L-3 1L-38 1Z M-5 12L47 -11L-29 68Z', 'gold') +
      line('M18 -94L-46 13L7 6L-38 74', 'claim', 3) +
      pair(
        art(
          'M66 -43L80 -76L111 -73L84 -57L74 -28Z M80 3L94 -14L113 17L96 12L89 6L75 18L49 27Z',
          'gold',
          'k',
          2.2,
        ),
      ) +
      spark(26, 64, 12) +
      spark(-78, 53, 9),
    6,
  )
}
function snow() {
  const branch =
    art(
      'M-5 -28L-5 -44L-30 -60L-27 -70L-6 -54L-4 -71L-18 -88L-10 -95L0 -85L10 -95L18 -88L4 -71L6 -54L27 -70L30 -60L5 -44L5 -28Z',
      'ice',
      'k',
      2,
    ) +
    line('M0 -40V-83M-24 -63L0 -46L26 -64', 'w', 2.3) +
    stone(0, -100, 12, 'teal')
  return (
    spin(
      6,
      branch +
        at(0, -32, art('M0 -12L20 3L0 24L-20 3Z', 'teal', 'k', 2.1)) +
        at(0, 0, stone(0, -58, 17, 'ice'), 30),
    ) +
    art('M0 -36L31 -18L31 18L0 36L-31 18L-31 -18Z', 'ice', 'k', 2.1) +
    spin(6, art('M0 -30L-5 -8L0 0L6 -8Z', 'sapphire')) +
    pearl(0, 0, 12, 'cyan') +
    glint(27, -45, 10)
  )
}
function crystal() {
  const prism =
    art('M0 -111L31 -67L31 53L0 90L-31 53L-31 -67Z', 'sapphire', 'k', 2.4) +
    art('M0 -108L23 -70L0 -49L-27 -68Z M-27 -66L-20 -61L-19 41L-26 47Z', 'ice') +
    art('M24 -67L0 -48L0 64L24 48Z', 'purple') +
    line('M0 -109V88M0 -110L-12 -58L-12 45L0 88M-28 -68L0 -47L29 -68 M-29 53L-4 42L28 53', 'claim', 1.4) +
    glint(-9, -49, 13) +
    glint(19, 17, 8)
  return (
    pair(at(61, 9, prism, 39, 0.67) + at(35, -20, prism, 15, 0.59)) +
    prism +
    spark(-67, -76, 12, 'silver') +
    spark(67, 66, 10) +
    spark(80, -60, 8)
  )
}
function water() {
  return (
    art('M0 -119C-18 -63 -80 -39 -78 31A78 78 0 1 0 78 31C77 -39 16 -66 0 -119Z', 'teal', 'k', 2.9) +
    art('M0 -99Q-66 -19 -71 11Q-69 79 -18 92Q-46 6 -6 -24Z', 'foam') +
    art('M-41 80Q27 142 69 44Q14 99 -18 32Z', 'cyan') +
    line('M0 -96Q6 -68 37 -37 M47 -26Q72 -2 68 26 M-64 48Q-47 92 7 101', 'w', 2.9) +
    oval(-36, 40, 17, 13, 'ice', 'k', 1) +
    oval(30, 19, 12, 12, 'foam', 'w', 1.5) +
    dot(43, 55, 7, 'ice', 'w', 2) +
    glint(-36, -3, 21) +
    glint(23, 8, 9) +
    spark(-76, -53, 10, 'silver') +
    spark(61, -67, 16, 'silver')
  )
}

function fan() {
  const plates = row(18, (i) => {
    const color = i % 2 ? 'wine' : 'scarlet'
    return at(
      0,
      0,
      art('M0 -129L18 -128L10 -65L0 -66Z', color, 'k', 1.5) +
        art('M0 -122L17 -121L16 -113L0 -114Z M0 -74L10 -73L10 -70L0 -71Z', 'gold') +
        line('M0 0L0 -129', 'k', 3.1) +
        line('M0 0L0 -129', 'butter', 1.5),
      -72 + i * 8,
    )
  })
  const stamp =
    spin(5, art('M0 0Q-22 -17 -4 -25L0 -21L4 -25Q22 -17 0 0Z', 'gold', 'k', 1)) + pearl(0, 0, 6, 'wine')
  return (
    at(
      0,
      47,
      plates +
        line('M121 -40L0 0L-122 -40', 'k', 7) +
        line('M121 -40L0 0L-122 -40', 'gold', 4) +
        row(5, (i) => at(0, 0, at(0, -95, stamp, 17, i % 2 ? 0.47 : 0.76), -48 + i * 24)) +
        pearl(0, 0, 11, 'purple') +
        filigree('M6 0Q21 16 43 7L68 18', 'gold', 2) +
        stone(73, 18, 12, 'rose', -42),
      -6,
    ) + spark(-88, -56, 9)
  )
}
function umbrella() {
  const plate =
    art('M0 0L0 -98Q13 -91 30.285 -93.2Z', 'scarlet', 'k', 1.45) + line('M0 0L0 -97', 'claim', 1.3)
  const parasol =
    spin(20, plate) +
    spin(20, art('M0 -88L27 -84L25 -78L0 -82Z M0 -42L13 -40L12 -37L0 -39Z', 'gold')) +
    spin(
      10,
      at(0, -65, spin(5, art('M0 0Q-9 -9 0 -13Q9 -9 0 0Z', 'blush', 'wine', 0.7)) + pearl(0, 0, 3, 'gold')),
    ) +
    ring(19, 'gold', 5) +
    pearl(0, 0, 12, 'wine')
  return (
    at(
      0,
      21,
      rect(-4, -65, 8, 132, 3, 'gold', 'k', 2.4) +
        rect(-6, 39, 12, 33, 5, 'ochre', 'k', 2) +
        filigree('M0 65Q6 75 16 64Q23 59 20 76', 'gold', 1.8) +
        stone(18, 81, 11, 'cherry') +
        at(0, -47, parasol, 0, 1, 0.68),
      22,
    ) +
    spark(96, 23, 13) +
    spark(-92, -39, 9)
  )
}
function lantern() {
  return (
    filigree('M-24 -68Q0 -118 24 -68', 'gold', 2.2) +
    art('M-24 -67L24 -67C84 -59 84 54 24 57L-24 57C-84 54 -84 -59 -24 -67Z', 'scarlet', 'k', 2.4) +
    row(7, (i) => {
      const y = -55 + i * 17,
        w = 32 + 29 * Math.sin((i * Math.PI) / 6)
      return line('M' + pt(-w, y) + 'q' + pt(w, 15) + ' ' + pt(w * 2, 0), 'wine', 2)
    }) +
    pair(line('M18 -64C53 -37 53 32 18 54', 'flame', 2.8)) +
    rect(-36, -77, 72, 18, 6, 'graphite', 'k', 2) +
    rect(-36, 52, 72, 17, 6, 'graphite', 'k', 2) +
    line('M-31 -64H31M-31 57H31', 'butter', 2.5) +
    ring(24, 'gold', 4, 0, -6) +
    at(0, -6, spin(5, art('M0 0Q-12 -9 0 -18Q12 -9 0 0Z', 'ivory')) + pearl(0, 0, 4, 'amber')) +
    art('M-6 69H7L19 114L5 111L0 116L-16 111Z', 'scarlet', 'k', 2) +
    pearl(0, 71, 8, 'gold') +
    line('M-2 83L-6 106M2 83L7 107', 'butter', 1.6) +
    spark(79, -41, 9) +
    spark(-73, 23, 9)
  )
}
function knot() {
  const band =
    'M0 9C-33 54 -82 -3 -28 -17Q19 -28 13 -82Q-13 -126 -20 -71Q-25 -32 53 -17Q84 6 54 32C8 66 -4 -29 -48 -26Q-82 -19 -64 23Q-48 63 0 9Z'
  const braid = (d: string) =>
    line(d, 'k', 13) +
    line(d, 'gold', 10) +
    line(d, 'wine', 7.5) +
    line(d, 'rose', 4.5) +
    line(d, 'claim', 1.5)
  const tassel =
    art('M-7 4L8 5L14 61L0 57L-12 64Z', 'scarlet', 'k', 2.1) +
    line('M-4 16L-9 58 M3 11L7 54 M-1 29L-1 55', 'butter', 1.5) +
    pearl(0, 0, 10, 'wine') +
    rect(-9, 7, 18, 7, 2, 'gold', 'k', 1.5)
  return at(
    0,
    -18,
    pair(braid('M18 -7C111 -126 150 27 5 12Q37 18 42 60') + at(42, 65, tassel, -11, 0.91)) +
      at(0, 0, braid(band), 0, 0.67, 0.72) +
      at(0, 0, braid(band), 180, 0.67, 0.72) +
      stone(0, 7, 25, 'scarlet'),
  )
}
function torii() {
  return (
    dot(-14, -4, 70, 'flame', 'k', 2) +
    line('M-93 57H-36M38 46H105M56 56H131M-89 48H-60', 'claim', 3) +
    pair(
      at(
        62,
        8,
        rect(-9, -71, 18, 148, 1, 'scarlet', 'k', 2.5) +
          rect(-11, 49, 22, 28, 1, 'graphite', 'k', 2) +
          line('M-6 -34V43', 'butter', 1.4),
        -4,
      ),
    ) +
    rect(-92, -36, 184, 14, 1, 'scarlet', 'k', 2.1) +
    rect(-11, -65, 22, 43, 1, 'scarlet', 'k', 2) +
    art('M-104 -82Q0 -55 104 -82L94 -59Q0 -43 -94 -59Z', 'scarlet', 'k', 2.3) +
    art('M-110 -90Q0 -67 110 -90L105 -77Q0 -54 -105 -77Z', 'graphite', 'k', 2.5) +
    filigree('M-106 -88Q0 -67 106 -88 M-57 -21Q0 15 57 -21', 'gold', 2.5) +
    row(4, (i) =>
      at(
        -39 + i * 26,
        -10 + (i === 1 || i === 2 ? 9 : 0),
        art('M-3 0H4V13H0V25H-8V12H-3Z', 'snow', 'k', 1.4),
      ),
    ) +
    stone(0, -41, 19, 'gold') +
    rect(-91, 76, 182, 9, 2, 'graphite', 'k', 2) +
    rect(-104, 84, 208, 7, 2, 'graphite', 'k', 2)
  )
}
function pinwheel() {
  const leaf =
    art('M0 0L-47 -75L62 -94Q-47 -80 0 0Z', 'gold', 'k', 2) +
    art('M0 0Q-53 -78 62 -94Q60 -10 0 0Z', 'blush', 'k', 2.2) +
    art('M4 -4Q42 -31 56 -86Q12 -60 4 -4Z', 'rose') +
    row(4, (i) =>
      at(5 + i * 12, -34 - i * 14, spin(5, oval(0, -4, 2.5, 4, 'claim')), i * 31, 0.63 + (i % 2) * 0.37),
    )
  return (
    at(0, 0, spin(4, leaf) + ring(16, 'gold', 4) + pearl(0, 0, 11, 'wine') + glint(-3, -6, 8), 21) +
    spark(95, -53, 12) +
    spark(-102, 25, 10)
  )
}
function charm() {
  const bag =
    art('M-42 -76L42 -76L66 -54V100Q0 111 -66 100V-54Z', 'wine', 'k', 2.7) +
    art('M-39 -67L39 -67L57 -51V91Q0 102 -57 91V-51Z', 'indigoink', 'gold', 3) +
    row(5, (i) =>
      row(3, (j) =>
        at(-42 + j * 42, -47 + i * 32, art('M0 -12L12 0L0 12L-12 0Z', 'none', 'silver', 0.95, 0.36)),
      ),
    ) +
    rect(-35, -19, 70, 95, 31, 'wine', 'gold', 3) +
    at(
      0,
      24,
      spin(6, art('M0 0Q-23 -22 0 -31Q23 -22 0 0Z', 'blush', 'k', 1.4) + dot(0, -23, 1.8, 'w')) +
        pearl(0, 0, 8, 'amber'),
    )
  return (
    at(
      0,
      0,
      filigree('M0 -69C-102 -146 105 -152 0 -69', 'gold', 5) +
        bag +
        pair(filigree('M0 -53C65 -99 52 -22 0 -53Q-14 -56 -32 -23', 'gold', 4.5)) +
        stone(0, -53, 15, 'scarlet'),
      15,
    ) +
    spark(-69, -49, 9) +
    spark(86, 36, 14)
  )
}
function bell() {
  return at(
    0,
    -49,
    filigree('M0 -86V-48M0 20Q-11 39 -2 56', 'gold', 2.4) +
      art('M-58 14C-91 -81 95 -85 58 14Q0 34 -58 14Z', 'ice', 'k', 2.8) +
      line('M-49 -3Q-47 -38 -14 -41 M32 -31Q53 -18 51 -1', 'w', 3.4) +
      oval(0, 15, 58, 11, 'indigoink', 'gold', 2.5) +
      row(3, (i) =>
        at(
          -20 + i * 21,
          -20 + 11 * (i % 2),
          spin(5, art('M0 0Q-8 -9 0 -14Q8 -9 0 0Z', 'rose', 'wine', 1)) + pearl(0, 0, 3),
          i * 17,
          0.71 + (i % 2) * 0.41,
        ),
      ) +
      pearl(0, 23, 10, 'gold') +
      pearl(-1, 48, 7, 'teal') +
      art('M-17 56Q-17 111 -76 133L-43 151Q10 117 21 59Z', 'teal', 'k', 2.4) +
      line('M-10 61Q-18 109 -61 135 M14 65Q-1 110 -41 141', 'claim', 1.7) +
      stone(-19, 104, 13, 'sapphire', 35) +
      spark(61, 49, 11) +
      spark(-57, -52, 9),
    14,
  )
}
export const elements: Sheet = {
  wave: ['浪涌', '风景', wave],
  mountain: ['雪顶朝阳', '风景', mountain],
  cloud: ['金云', '风景', cloud],
  flame: ['赤焰', '风景', flame],
  lightning: ['闪击', '风景', lightning],
  snow: ['霜花', '风景', snow],
  crystal: ['水晶簇', '风景', crystal],
  water: ['涟滴', '风景', water],
  fan: ['金梅折扇', '和风', fan],
  umbrella: ['朱伞', '和风', umbrella],
  lantern: ['灯祭', '和风', lantern],
  knot: ['结缘', '和风', knot],
  torii: ['鸟居', '和风', torii],
  pinwheel: ['花风车', '和风', pinwheel],
  charm: ['花御守', '和风', charm],
  bell: ['琉璃风铃', '和风', bell],
}
