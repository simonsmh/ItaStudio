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
  pearl,
  ring,
  polygon,
} from './core'

// Anodized aluminium bodies and iridescent acrylic inserts.
function soundbars(heights: number[], width = 9, space = 4, tint = 'oil') {
  return heights
    .map((height, i) => {
      const x = (i - heights.length * 0.5) * (width + space) + space / 2
      return (
        rect(x, -height * 0.5, width, height, width * 0.44, tint, 'k', 1.8) +
        line('M' + pt(x + width * 0.3, -height * 0.5 + width * 0.5) + 'v' + height * 0.24, 'w', 1.7, 0.69)
      )
    })
    .join('')
}
function headphones() {
  const arch = 'M-94 31C-110 -118 110 -118 94 31'
  const cup =
    rect(-15, -43, 36, 85, 14, 'graphite', 'k', 2.6) +
    rect(-12, -37, 27, 73, 13, 'night', 'silver', 1.4) +
    rect(8, -52, 24, 100, 9, 'chrome', 'k', 3) +
    rect(19, -46, 24, 89, 10, 'night', 'k', 2.5) +
    rect(28, -46, 7, 89, 3, 'rose', 'k', 2) +
    line('M21 -42V37', 'neon', 2.2) +
    rect(17, -79, 16, 61, 5, 'chrome', 'k', 2) +
    dot(25, -24, 14, 'night', 'k', 2) +
    ring(11, 'silver', 2, 25, -24) +
    dot(25, -24, 7, 'cyan', 'k', 1) +
    glint(22, -28, 5)
  return (
    line(arch, 'k', 20) +
    line(arch, 'chrome', 15) +
    line(arch, 'neon', 3.4) +
    line('M-76 -43Q-1 -123 76 -43', 'k', 23) +
    line('M-76 -43Q-1 -123 76 -43', 'purple', 18) +
    line('M-76 -45Q-1 -125 76 -45', 'w', 2.4) +
    pair(at(68, 35, cup, 14)) +
    at(0, 18, soundbars([21, 45, 30, 68, 19, 47, 15], 8, 3)) +
    spark(-97, -66, 11, 'silver')
  )
}
function cassette() {
  const reel = at(
    47,
    0,
    dot(0, 0, 22, 'graphite', 'k', 2) +
      ring(18, 'silver', 2.4) +
      spin(6, rect(-2, -18, 4, 8, 1, 'silver')) +
      dot(0, 0, 6, 'k'),
  )
  return at(
    0,
    0,
    rect(-113, -72, 226, 144, 12, 'graphite', 'k', 3.6) +
      rect(-105, -64, 210, 105, 7, 'oil', 'k', 2) +
      rect(-100, -56, 200, 27, 4, 'ivory', 'k', 2) +
      row(3, (i) => line('M-59 ' + (-49 + i * 7) + 'H94', 'k', 1.3)) +
      art('M-95 -34L-85 -52H-71L-61 -34H-72L-75 -41H-82L-85 -34Z', 'k') +
      rect(-75, -23, 150, 46, 21, 'indigoink', 'k', 2.5) +
      pair(reel) +
      rect(-24, -13, 48, 26, 3, 'graphite', 'k', 2) +
      row(8, (i) => line('M' + pt(-17 + i * 5, 2) + 'v' + (i % 2 ? 4 : 7), 'w', 1.25)) +
      row(4, (i) => dot(-96 + (i % 2) * 192, -55 + Math.floor(i / 2) * 116, 4, 'chrome', 'k', 1.4)) +
      art('M-72 72L-56 43L56 43L72 72Z', 'chrome', 'k', 2) +
      pair(dot(47, 59, 7, 'k') + rect(21, 53, 9, 9, 1, 'k')) +
      row(4, (i) => at(-84 + i * 8, 11, rect(0, 0, 5, 23, 1, 'wine'), 32)) +
      glint(80, -32, 10),
    -11,
  )
}
function vinyl() {
  return (
    dot(0, 0, 102, 'night', 'k', 3) +
    ring(99, 'silver', 2) +
    spin(
      2,
      art('M0 0L-41 -90Q0 -105 35 -92Z', 'silver', 'none', 0, 0.52) +
        art('M0 0L-64 -74L-50 -85Z M0 0L43 -89L53 -84Z', 'oil', 'none', 0, 0.7),
      31,
    ) +
    row(15, (i) => dot(0, 0, 43 + i * 3.6, 'none', i % 3 ? 'k' : 'k3', i % 3 ? 1.45 : 2.1)) +
    ring(38, 'silver', 2) +
    dot(0, 0, 36, 'cherry', 'k', 2) +
    soundbars([11, 27, 34, 22, 41, 18, 13], 4, 2, 'ivory') +
    dot(0, 0, 6, 'w', 'k', 2) +
    line('M112 -60L112 22L64 71', 'k', 14) +
    line('M112 -60L112 22L64 71', 'chrome', 10) +
    dot(112, -60, 15, 'chrome', 'k', 3) +
    pearl(112, -60, 8, 'graphite') +
    at(63, 70, rect(-12, -18, 24, 36, 3, 'graphite', 'k', 2.6) + rect(-8, 6, 16, 9, 1, 'cyan'), 44) +
    glint(-51, -75, 12)
  )
}
function equalizer() {
  const scale = [2, 3, 4, 6, 7, 5, 3, 3, 4, 3, 6, 8, 7, 6, 3, 2, 4]
  const bars = scale
    .map((v, i) => {
      const x = -112 + i * 13
      return (
        row(v, (j) =>
          rect(x, 53 - j * 13, 11, 11, 2, j < 3 ? 'cyan' : j < 6 ? 'purple' : 'rose', 'k', 1.45),
        ) + rect(x, 31 - v * 13, 11, 5, 1, 'ivory', 'k', 1.4)
      )
    })
    .join('')
  return (
    art(
      'M-122 81L-122 -9L-90 -9L-90 -50L-42 -50L-42 -23L-1 -23L-1 -7L9 -7L9 -64L69 -64L69 -24L105 -24L105 74H73L64 81Z',
      'night',
      'k',
      2.5,
    ) +
    bars +
    line('M-110 69H35L48 76H96', 'neon', 2.3) +
    spark(95, -48, 12, 'silver') +
    spark(-102, -64, 7, 'silver')
  )
}
function pulse() {
  const beats = 'M-127 9H-76L-62 -17L-43 46L-21 -86L2 77L25 -39L39 14L48 9H110'
  return (
    art('M0 -36C-59 -111 -152 -12 0 86C152 -12 59 -111 0 -36Z', 'wine', 'k', 3) +
    line('M-68 -18Q-57 -60 -18 -38M48 -42Q74 -33 63 -6', 'rose', 3.6) +
    line(beats, 'k', 15) +
    line(beats, 'cyan', 10) +
    line(beats, 'w', 2.7) +
    pearl(111, 9, 11, 'teal') +
    spark(78, -62, 12, 'rose')
  )
}
function melody() {
  return at(
    0,
    0,
    art('M-42 -61L74 -96V57H54V-50L-23 -27V75H-42Z', 'oil', 'k', 3) +
      line('M-36 -52L66 -82V19', 'w', 2.9) +
      row(2, (i) =>
        at(
          -65 + i * 96,
          67 - i * 26,
          oval(0, 0, 41, 26, 'purple', 'k', 2.8) +
            oval(-3, -2, 32, 16, 'blush', 'k', 1.5) +
            glint(-16, -10, 10),
          -21,
        ),
      ) +
      at(
        -81,
        -48,
        art('M-12 0V-47Q21 -44 17 -15Q15 -26 -3 -28V0Z', 'gold', 'k', 2) +
          oval(-21, 2, 19, 12, 'gold', 'k', 2),
        18,
      ) +
      spark(105, -32, 12, 'silver') +
      spark(14, 10, 9, 'silver'),
    9,
  )
}
function amplifier() {
  const speaker =
    rect(-74, -94, 148, 188, 17, 'chrome', 'k', 3) +
    rect(-67, -86, 134, 172, 11, 'graphite', 'k', 2.5) +
    row(2, (i) =>
      at(
        0,
        -50 + i * 79,
        ring(47, 'silver', 4) +
          dot(0, 0, 43, 'indigoink', 'k', 3) +
          ring(34, 'oil', 5) +
          row(4, (j) => dot(0, 0, 18 + j * 3, 'none', 'k', 1.4)) +
          dot(0, 0, 15, 'chrome', 'k', 1.8) +
          glint(-3, -5, 8),
        0,
        i ? 1 : 0.57,
      ),
    ) +
    pair(row(10, (i) => rect(42, -68 + i * 4, 16, 2, 1, 'k')) + dot(54, 75, 3, 'cyan'))
  return at(
    0,
    0,
    speaker +
      pair(
        row(3, (i) => {
          const path =
            'M' +
            pt(83 + i * 16, -12 - i * 14) +
            'q' +
            pt(17 + i * 8, 25 + i * 14) +
            ' ' +
            pt(0, 50 + i * 28)
          return line(path, 'k', 9) + line(path, i % 2 ? 'rose' : 'cyan', 5)
        }),
      ),
    9,
  )
}
function synth() {
  return at(
    0,
    0,
    rect(-119, -66, 238, 132, 8, 'night', 'k', 3) +
      rect(-110, -56, 220, 44, 6, 'indigoink', 'k', 2) +
      row(11, (i) => rect(-111 + i * 20, -7, 20, 65, 2, 'ivory', 'k', 2)) +
      row(11, (i) =>
        i % 7 === 2 || i % 7 === 6 ? '' : rect(-97 + i * 20, -7, 12, 44, 2, 'graphite', 'k', 2),
      ) +
      row(
        4,
        (i) =>
          rect(-103 + i * 18, -48, 15, 14, 2, i % 2 ? 'rose' : 'purple', 'k', 1.4) +
          rect(-103 + i * 18, -31, 15, 14, 2, i % 2 ? 'cyan' : 'jade', 'k', 1.4),
      ) +
      rect(-27, -51, 55, 34, 3, 'k') +
      at(1, -34, soundbars([11, 22, 16, 9, 23, 14, 9], 4, 2, 'cyan')) +
      row(
        3,
        (i) =>
          dot(43 + i * 24, -33, 10, 'chrome', 'k', 2) +
          line('M' + pt(43 + i * 24, -33) + 'l' + pt(-5 + i * 4, -8), 'k', 2),
      ),
    -9,
  )
}

function molecule() {
  const links =
    'M-103 -18L-61 -42L-14 -19L-14 30L-61 55L-104 31ZM-14 -19L28 -45L69 -19V31L25 53L-14 30 M28 -45L30 -90 M69 -19L109 -38M69 31L106 59M-61 55L-61 94'
  return (
    line(links, 'k', 14) +
    line(links, 'silver', 9) +
    line('M-92 24L-92 -13M-60 -30L-28 -12M-27 24L-61 43M-4 -9L-4 24 M36 -28L58 -13', 'k', 6) +
    line('M-92 24L-92 -13M-60 -30L-28 -12M-27 24L-61 43M-4 -9L-4 24 M36 -28L58 -13', 'neon', 2.8) +
    [
      [-103, -18],
      [-61, -42],
      [-14, -19],
      [-14, 30],
      [-61, 55],
      [-104, 31],
      [28, -45],
      [69, -19],
      [69, 31],
      [25, 53],
      [30, -90],
      [109, -38],
      [106, 59],
      [-61, 94],
    ]
      .map(
        ([x, y], i) =>
          dot(x, y, i % 3 ? 11 : 16, i % 3 ? 'cyan' : 'jade', 'k', 2.2) +
          glint(x - 4, y - 4, i % 3 ? 4 : 8),
      )
      .join('') +
    spark(-79, -78, 10, 'silver')
  )
}
function helix() {
  const chain = 'M40 -115C40 -65 -40 -70 -40 -14C-40 45 40 45 40 114'
  const base = Array.from({ length: 17 }, (_, i) => {
    const y = -103 + i * 13,
      w = Math.abs(Math.cos((y + 11) / 34)) * 35
    return w < 4
      ? ''
      : rect(-w, y, w, 7, 2, i % 2 ? 'cyan' : 'jade', 'k', 1.3) +
          rect(0, y, w, 7, 2, i % 2 ? 'rose' : 'purple', 'k', 1.3)
  }).join('')
  return at(
    0,
    0,
    base +
      pair(line(chain, 'k', 15)) +
      line(chain, 'cyan', 11) +
      line(chain, 'w', 2) +
      at(0, 0, line(chain, 'rose', 11) + line(chain, 'w', 2), 0, -1, 1) +
      pair(pearl(40, -115, 10, 'silver') + pearl(40, 114, 10, 'silver')) +
      spark(59, -15, 10, 'silver') +
      spark(-71, 18, 13, 'silver'),
    32,
  )
}
function atom() {
  return (
    spin(
      3,
      oval(0, 0, 112, 38, 'none', 'k', 9) +
        oval(0, 0, 112, 38, 'none', 'oil', 5) +
        dot(91, 22, 13, 'cyan', 'k', 2.5) +
        glint(88, 19, 7),
      -10,
    ) +
    dot(0, 0, 28, 'purple', 'k', 3) +
    dot(-3, -3, 18, 'oil', 'k', 1.4) +
    glint(-7, -8, 14) +
    spark(-89, 53, 13, 'silver')
  )
}
function grid() {
  const cells = []
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const x = 41 * i,
        y = 47 * j + 23.5 * Math.abs(i % 2)
      if (Math.hypot(x, y) > 110 || (i === -2 && j === 1)) continue
      cells.push(
        at(
          x,
          y,
          art(polygon(0, 0, 26, 6, 0), i === j ? 'teal' : 'night', 'k', 2.4) +
            art(polygon(0, 0, 21, 6, 0), 'none', j + i === 1 ? 'rose' : 'cyan', 2.1) +
            art('M-14 -1L-8 -11H6', 'none', 'neon', 1.5) +
            dot(12, 4, 2.5, 'neon'),
        ),
      )
    }
  return at(0, 0, cells.join('') + at(-94, 48, art(polygon(0, 0, 11, 6, 0), 'cyan', 'k', 2)), -15)
}
function prism() {
  return (
    art('M-110 73L0 -108L110 73Z', 'oil', 'k', 3) +
    art('M-83 56L0 -86L83 56Z', 'night', 'k', 2.5) +
    art('M-59 41L0 -61L59 41Z', 'purple', 'k', 2.4) +
    art('M-33 27L0 -31L33 27Z', 'ice', 'k', 2.3) +
    art('M0 -31L0 27L33 27Z', 'sapphire') +
    line('M-121 -22L0 -9L0 28', 'k', 6) +
    line('M-121 -22L0 -9L0 28', 'w', 2.9) +
    row(6, (i) =>
      art(
        'M0 -9L' + pt(122, -72 + i * 12) + 'v10Z',
        ['#ff5795', '#ff9231', '#ffe27a', '#75fdd0', '#38bcff', '#a277ff'][i],
        'k',
        0.9,
      ),
    ) +
    glint(0, -9, 18) +
    spark(-61, -58, 10, 'silver') +
    spark(64, 91, 9, 'silver')
  )
}
function circuit() {
  const wire = (d: string, x: number, y: number, c: string) =>
    line(d, 'k', 6) + line(d, c, 3.1) + dot(x, y, 6, c, 'k', 2) + dot(x, y, 2.2, 'k')
  return (
    spin(
      4,
      wire('M-36 -43V-67L-58 -89H-83', -83, -89, '#be76ff') +
        wire('M-22 -50V-77L-34 -90V-106', -34, -106, '#94fdfd') +
        wire('M-8 -46V-64H4V-88', 4, -88, '#ff7695') +
        wire('M21 -43V-68L48 -94', 48, -94, '#94fdfd'),
    ) +
    rect(-56, -56, 112, 112, 8, 'night', 'k', 3) +
    rect(-49, -49, 98, 98, 6, 'indigoink', 'chrome', 3) +
    spin(
      4,
      row(6, (i) => rect(-34 + i * 12, -52, 6, 17, 1, 'gold', 'k', 1.1)),
    ) +
    rect(-35, -35, 70, 70, 5, 'graphite', 'k', 2) +
    rect(-25, -25, 50, 50, 3, 'cyan', 'k', 2) +
    art('M-19 18L-4 -17L17 -18L8 -3L19 -4L-4 22L0 7L-12 7Z', 'k') +
    glint(18, -17, 8)
  )
}
function hologram() {
  const face =
    art('M-75 -43L0 -86L75 -43V43L0 86L-75 43Z', 'indigoink', 'k', 3.2) +
    art('M-75 -43L0 -86L75 -43L0 0Z', 'ice', 'k', 2.1) +
    art('M-75 -43V43L0 86V0Z', 'teal', 'k', 2.2) +
    spin(
      3,
      art('M-39 -22L0 -45L39 -22L0 0Z', 'none', 'cyan', 2.7) + line('M-34 -29L0 -53L34 -29', 'w', 1.8),
    ) +
    spin(3, line('M0 83V1', 'neon', 1.8))
  const ring = 'M-76 -24C-138 -9 -115 17 -7 19S150 -12 76 -25'
  return (
    face +
    at(
      0,
      4,
      line(ring, 'k', 10) + line(ring, 'rose', 6) + line(ring, 'w', 1.4) + pearl(-85, 12, 8, 'purple'),
      -21,
    ) +
    at(77, -75, face, 0, 0.21) +
    at(-89, 65, face, 0, 0.24) +
    spark(-52, -74, 12, 'silver')
  )
}
function lens() {
  return (
    dot(0, 0, 100, 'graphite', 'k', 3) +
    ring(99, 'chrome', 4) +
    ring(88, 'silver', 2) +
    spin(42, (i) => line('M0 -96V-' + (i % 3 ? 92 : 89), i % 3 ? 'w' : 'neon', 2.1)) +
    spin(
      8,
      art('M-20 -75Q13 -85 48 -63L-4 -36L-25 -4L-45 -17Z', 'chrome', 'k', 2.2) +
        line('M-17 -71L31 -67L-4 -42', 'w', 1.8),
      15,
    ) +
    dot(0, 0, 40, 'oil', 'k', 2.8) +
    ring(34, 'graphite', 6) +
    dot(0, 0, 26, 'indigoink', 'k', 2) +
    dot(-9, -10, 9, 'cyan') +
    glint(-11, -14, 11) +
    dot(6, 10, 5, 'rose') +
    glint(66, -70, 13)
  )
}
export const audio: Sheet = {
  headphones: ['监听耳机', '音浪', headphones],
  cassette: ['磁带回放', '音浪', cassette],
  vinyl: ['黑胶舞池', '音浪', vinyl],
  equalizer: ['频谱', '音浪', equalizer],
  pulse: ['心跳', '音浪', pulse],
  melody: ['双音符', '音浪', melody],
  amplifier: ['低音炮', '音浪', amplifier],
  synth: ['合成器', '音浪', synth],
  molecule: ['分子键', '科技', molecule],
  helix: ['双螺旋', '科技', helix],
  atom: ['电子云', '科技', atom],
  grid: ['阵列', '科技', grid],
  prism: ['色散', '科技', prism],
  circuit: ['晶片', '科技', circuit],
  hologram: ['全息方块', '科技', hologram],
  lens: ['光圈', '科技', lens],
}
