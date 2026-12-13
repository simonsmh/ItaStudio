import {
  type Sheet,
  art,
  line,
  dot,
  oval,
  rect,
  spin,
  at,
  row,
  pair,
  pt,
  glint,
  spark,
  stone,
  pearl,
  filigree,
  ring,
  ray,
} from './core'

function moon() {
  const moon =
    art('M49 -97C-98 -110 -63 90 85 38C21 158 -145 54 -90 -60Q-49 -129 49 -97Z', 'gold', 'k', 2.5) +
    line('M27 -99C-126 -101 -71 109 75 47', 'w', 1.8) +
    art('M-14 -98C-117 -72 -85 96 42 62Q-65 96 -93 -18Q-94 -72 -14 -98Z', 'indigoink', 'k', 1.8) +
    row(11, (i) => at(5, -14, at(0, 87, i % 2 ? glint(0, 0, 8) : pearl(0, 0, 3.8, 'silver')), i * 15 - 2))
  return (
    moon +
    at(
      37,
      -29,
      at(0, 0, ray('gold', 8, 50, 13), 17) + ring(23, 'gold', 2) + stone(0, 0, 24, 'purple', 17),
    ) +
    spark(96, -54, 12) +
    spark(-25, 9, 11) +
    spark(23, 90, 12) +
    spark(77, -87, 8) +
    glint(-80, -27, 10)
  )
}
function eclipse() {
  return (
    at(
      0,
      0,
      row(44, (i, a) =>
        at(0, 0, art('M-1 -70L0 -' + (83 + ((i * 13) % 27)) + 'L1 -70Z', i % 3 ? 'gold' : 'silver'), a),
      ) +
        ring(72, 'gold', 3) +
        dot(0, 0, 67, 'flame', 'k', 2) +
        dot(6, -4, 60, 'graphite', 'k', 2) +
        line('M-48 30A61 61 0 0 0 61 18', 'butter', 2),
      -23,
    ) +
    at(
      0,
      0,
      line('M-69 -16C-168 -9 -116 24 -1 24S163 -9 69 -16', 'k', 10) +
        line('M-69 -16C-168 -9 -116 24 -1 24S163 -9 69 -16', 'gold', 6) +
        line('M-67 -16C-158 -9 -113 20 -1 20S159 -9 68 -16', 'w', 1.5) +
        pearl(-76, 17, 9, 'rose') +
        spark(84, 14, 15),
      -20,
    ) +
    glint(-52, -23, 18)
  )
}
function compass() {
  const needle =
    art('M-17 -19L0 -108L17 -19L0 -3Z', 'gold', 'k', 1.7) +
    art('M-12 -19L0 -88L0 -12Z', 'indigoink', 'k', 1) +
    art('M0 -88L12 -19L0 -12Z', 'ivory', 'k', 1) +
    line('M3 -63L9 -22', 'w', 1.2)
  return (
    ring(77, 'gold', 5) +
    ring(60, 'silver', 2.5) +
    spin(
      64,
      (i) =>
        line('M0 -72V-' + (i % 4 ? 68 : 64), 'k', 2.4) + line('M0 -72V-' + (i % 4 ? 68 : 64), 'butter', 1),
    ) +
    spin(4, at(0, 0, needle, 45, 0.74) + pearl(0, -76, 5, 'wine'), 0) +
    spin(4, needle) +
    dot(0, 0, 21, 'night', 'gold', 3) +
    at(0, 0, ray('gold', 8, 18, 6), 23) +
    pearl(0, 0, 8, 'sapphire') +
    glint(-39, -65, 11)
  )
}
function comet() {
  const trail = row(6, (i) =>
    at(
      -43,
      3,
      art('M-9 9C15 -52 73 -61 133 -57Q52 -34 26 11Z', i % 2 ? 'lilac' : 'ice', 'k', 2) +
        art('M12 -6Q33 -35 103 -49Q51 -35 29 2Z', i % 2 ? 'rose' : 'sapphire'),
      12 - i * 7,
      1 - i * 0.06,
    ),
  )
  return at(
    0,
    0,
    trail +
      dot(-48, 7, 45, 'indigoink', 'k', 3) +
      ring(39, 'gold', 4, -48, 7) +
      at(
        -48,
        7,
        ray('gold', 5, 61, 25, -108) + ray('amber', 5, 49, 20, -108) + ray('claim', 5, 35, 13, -108),
        -12,
      ) +
      glint(-64, 1, 11) +
      spark(60, 10, 9) +
      spark(90, -28, 13) +
      spark(-71, -53, 9),
    -15,
  )
}
function constellation() {
  const coords = [
    [-108, -40],
    [-61, -22],
    [-17, 20],
    [31, 15],
    [88, -26],
    [112, 34],
    [63, 79],
  ]
  const trail = coords.map(([x, y]) => pt(x, y)).join(' ') + ' 31 15'
  return (
    at(
      0,
      0,
      oval(0, 0, 129, 39, 'none', 'k', 4.5) +
        oval(0, 0, 129, 39, 'none', 'silver', 2) +
        spark(116, 18, 12) +
        pearl(-97, -26, 6, 'purple'),
      -29,
    ) +
    filigree('M' + trail, 'gold', 3) +
    coords
      .map(([x, y], i) =>
        at(
          x,
          y,
          ray('gold', 4, 23, 8) + ring(12, 'gold', 2) + pearl(0, 0, 7, i % 2 ? 'sapphire' : 'blush'),
          -12,
          i % 2 ? 0.72 : 1,
        ),
      )
      .join('') +
    spark(-15, -30, 10, 'silver') +
    spark(-45, 64, 16) +
    spark(69, -63, 15) +
    spark(15, -66, 8)
  )
}
function saturn() {
  const globe =
    dot(0, 0, 67, 'purple', 'k', 2.6) +
    art(
      'M-51 -43Q4 -23 53 -39Q63 -26 66 -14Q-12 1 -66 -17Z M-67 -6Q-16 21 65 12Q63 29 54 37Q-21 45 -65 17Z',
      'blush',
      'k',
      1.5,
    ) +
    line(
      'M-37 -54Q1 -42 35 -55M-61 -26Q-19 -12 63 -24 M-63 21Q-29 45 54 39 M-45 38Q-11 53 37 49',
      'claim',
      2,
    ) +
    art('M-47 43C29 56 75 -12 27 -59C104 -14 52 89 -29 59Z', 'indigo', 'none', 0, 0.45)
  const band = 'M-66 -17C-167 -11 -125 31 0 31S175 -10 66 -17'
  return (
    at(
      0,
      0,
      globe +
        line(band, 'k', 14) +
        line(band, 'gold', 9) +
        line(band, 'w', 2) +
        filigree('M-69 -8C-136 -7 -85 17 6 17S134 2 81 -8', 'silver', 3) +
        pearl(-89, 20, 8, 'purple') +
        pearl(94, 17, 12, 'rose') +
        glint(-32, -39, 14),
      -29,
    ) +
    spark(57, 62, 11) +
    spark(-81, -28, 17) +
    spark(57, 40, 6)
  )
}
function sun() {
  const raypath =
    art('M-20 -46Q-31 -66 -8 -80Q7 -90 0 -115Q21 -94 11 -77Q-1 -65 15 -46Z', 'flame', 'k', 2.3) +
    line('M-9 -54Q-17 -67 2 -83Q9 -88 6 -99', 'claim', 1.7)
  return (
    spin(10, raypath) +
    spin(10, stone(0, -75, 19, 'amber'), 18) +
    dot(0, 0, 53, 'gold', 'k', 2) +
    ring(44, 'gold', 4) +
    dot(0, 0, 40, 'scarlet', 'k', 2) +
    spin(8, art('M0 0L-5 -9L0 -32L6 -8Z', 'gold', 'k', 1.25)) +
    pearl(0, 0, 16, 'amber') +
    glint(-7, -9, 7)
  )
}
function nova() {
  return at(
    0,
    0,
    pair(art('M0 -116C9 -26 9 -10 72 0C9 8 6 32 0 116Z', 'gold', 'k', 2.6)) +
      spin(4, art('M0 -74Q3 -9 24 -5L0 -1L-8 -9Z', 'oil', 'k', 1.5)) +
      spin(4, stone(0, -49, 17, 'sapphire'), 45) +
      ring(26, 'gold', 2.8) +
      glint(0, 0, 41) +
      spark(55, -41, 18) +
      spark(-78, 25, 10) +
      spark(32, 78, 13) +
      spark(-52, -46, 19) +
      spark(-60, -19, 5),
    17,
  )
}

function crown() {
  const filigreePanel = pair(
    art('M0 -83Q18 -26 34 -15L61 -46L63 -6L105 -43L84 42Q38 21 0 26Z', 'gold', 'k', 2.8) +
      art('M16 12L55 -31L55 1L16 17Z M50 18L93 -23L78 23Z', 'wine', 'k', 1.6) +
      loop(47, -7, 16, 23, 27) +
      loop(74, 1, 13, 27, 38) +
      stone(61, -45, 16, 'rose', 13) +
      pearl(105, -43, 8, 'purple'),
  )
  return (
    filigreePanel +
    art('M-86 31Q0 3 86 31L88 58Q0 39 -88 58Z', 'gold', 'k', 2.5) +
    art('M-81 39Q0 13 81 39V50Q0 30 -81 50Z', 'wine', 'k', 1.8) +
    row(17, (i) => pearl((i - 8) * 10, 31 + 0.22 * (i - 8) ** 2, i % 2 ? 3 : 4.3, 'snow')) +
    stone(0, -19, 52, 'rose') +
    stone(0, -74, 20, 'purple') +
    spark(75, -47, 10) +
    glint(-51, 1, 11)
  )
}
function loop(x: number, y: number, w: number, h: number, r = 0) {
  return at(x, y, oval(0, 0, w, h, 'none', 'k', 5.5) + oval(0, 0, w, h, 'none', 'gold', 3.3), r)
}
function mirror() {
  const frame =
    oval(0, 0, 71, 92, 'wine', 'k', 2) +
    loop(0, 0, 67, 85) +
    oval(0, 0, 57, 78, 'oil', 'k', 2.7) +
    art(
      'M-55 -5Q-54 -52 -23 -69L21 -71L-52 29Z M-47 41L30 -60L40 -47L-36 55Z M-24 64L50 -30L53 -24L-20 68Z',
      'w',
      'none',
      0,
      0.5,
    ) +
    loop(0, 0, 54, 75)
  const garnish = pair(
    filigree(
      'M0 -92Q18 -125 46 -102Q24 -102 30 -86C47 -53 86 -99 52 -88Q83 -92 79 -47Q73 -66 65 -58Q59 -51 75 -26Q98 -4 75 19Q82 -11 69 -14 M61 41Q91 74 54 82Q74 54 47 53M44 68Q32 96 0 102',
      'gold',
      3.5,
    ) +
      pearl(64, -48, 7, 'purple') +
      pearl(71, 16, 6, 'ice') +
      stone(66, 50, 14, 'rose', 21),
  )
  return (
    frame +
    garnish +
    stone(0, -89, 26, 'purple') +
    stone(0, 91, 21, 'purple') +
    glint(-35, -31, 13) +
    glint(27, 44, 7)
  )
}
function locket() {
  return at(
    0,
    -16,
    ring(18, 'gold', 6, 0, -85) +
      dot(0, 0, 71, 'wine', 'k', 2.5) +
      ring(72, 'gold', 6) +
      ring(54, 'gold', 3) +
      spin(18, (i) => pearl(0, -63, i % 2 ? 4.5 : 6, i % 2 ? 'ivory' : 'rose')) +
      dot(0, 0, 49, 'rose', 'k', 2) +
      spin(
        6,
        art('M0 -4C-39 -15 0 -51 0 -36Q21 -33 0 -4Z', 'silver', 'k', 1.5) +
          line('M-5 -12Q-16 -21 -7 -29', 'w', 1.7),
      ) +
      pearl(0, 0, 12, 'wine') +
      pair(filigree('M39 64Q32 98 0 106 M58 50Q62 80 39 91', 'gold', 2.6) + stone(46, 91, 13, 'rose', 25)) +
      stone(0, 111, 19, 'wine') +
      spark(-72, -36, 11) +
      glint(50, 45, 13),
  )
}
function pendant() {
  const cable =
    pair(row(10, (i) => loop(8 + i * 10, -16 - i * 9, 5, 11, 42 + (i % 2) * 10))) +
    ring(13, 'gold', 4, 0, -17)
  const drop =
    art('M0 -10Q14 31 41 52C77 114 -71 124 -43 53Q-29 32 0 -10Z', 'teal', 'k', 2) +
    art('M-41 57L0 2L-18 64L-29 79Z M-18 64L0 99L13 68Z M13 68L0 2L40 58Z', 'oil', 'none', 0, 0.6) +
    line('M0 1L-19 64L0 97L15 68L0 2M-44 53L-19 64L15 68L42 55', 'neon', 1.3)
  return (
    cable +
    drop +
    pair(
      filigree('M0 -12C9 24 76 47 48 82Q43 93 0 109 M8 14C28 44 52 63 36 81Q26 88 19 78', 'gold', 3) +
        pearl(45, 49, 8, 'teal') +
        stone(50, 88, 12, 'cyan', 28),
    ) +
    stone(0, -1, 16, 'sapphire') +
    stone(0, 103, 18, 'teal') +
    glint(-23, 54, 10) +
    glint(13, 77, 6)
  )
}
function hourglass() {
  const side = pair(
    rect(56, -80, 10, 160, 4, 'gold', 'k', 2) +
      row(5, (i) => pearl(61, -66 + i * 33, i === 2 ? 10 : 6, i === 2 ? 'cyan' : 'gold')),
  )
  const glass = art(
    'M-51 -82C-53 6 -11 -28 -6 0C-11 28 -53 -6 -51 82H51C53 6 11 28 6 0C11 -28 53 6 51 -82Z',
    'sapphire',
    'k',
    2.4,
  )
  return at(
    0,
    0,
    glass +
      side +
      spin(
        2,
        rect(-65, -99, 130, 14, 6, 'gold', 'k', 2.2) +
          rect(-76, -87, 152, 12, 5, 'gold', 'k', 2.2) +
          stone(0, -84, 18, 'teal') +
          pair(line('M-43 -65Q-43 -30 -18 -20', 'w', 2.5)),
      ) +
      art(
        'M-40 -50Q0 -41 40 -50Q36 -22 0 -12Q-36 -23 -40 -50 M-45 72Q-38 57 -3 39Q31 46 45 72Z',
        'gold',
        'k',
        1.5,
      ) +
      row(8, (i) => dot(Math.sin(i * 3) * 2, -8 + i * 6, i % 2 ? 1.7 : 2.4, 'butter')) +
      glint(-37, 38, 11) +
      glint(29, -58, 9),
    13,
  )
}
function key() {
  return at(
    0,
    0,
    rect(-9, -25, 18, 128, 8, 'gold', 'k', 2.7) +
      art('M7 49H33V64H25V78H38V96H8Z', 'gold', 'k', 2.5) +
      line('M-3 8V94', 'claim', 1.8) +
      rect(-16, 10, 32, 8, 4, 'gold', 'k', 2) +
      at(
        0,
        -50,
        spin(4, ring(23, 'gold', 6, 0, -26) + stone(0, -51, 9, 'purple')) +
          ring(22, 'gold', 5) +
          stone(0, 0, 26, 'rose'),
      ) +
      glint(-35, -67, 11) +
      spark(46, 26, 9),
    35,
  )
}
function web() {
  const net =
    row(5, (i) =>
      spin(
        8,
        at(
          0,
          0,
          line('M0 -100Q16 -53 70.71 -70.71', 'k', 4) + line('M0 -100Q16 -53 70.71 -70.71', 'silver', 1.9),
          0,
          1 - i * 0.17,
        ),
      ),
    ) + spin(8, line('M0 -116V0', 'k', 4) + line('M0 -116V0', 'silver', 1.7) + pearl(0, -100, 4, 'rose'))
  const spider =
    pair(row(4, (i) => filigree('M9 0L28 ' + (-22 + i * 15) + 'L41 ' + (-42 + i * 28), 'silver', 2.6))) +
    oval(0, 9, 14, 20, 'night', 'silver', 2.6) +
    pearl(0, -16, 11, 'graphite') +
    stone(0, 9, 14, 'scarlet')
  return at(0, 0, net + spider + glint(49, -48, 11) + spark(-43, 52, 8), 16)
}
function heart() {
  const half =
    art('M0 -38C-32 -98 -115 -68 -90 2Q-84 22 0 90', 'rose', 'k', 2.75) +
    art('M-8 -33Q-72 -100 -79 -12Q-58 -45 -8 -33Z', 'w', 'none', 0, 0.59) +
    art('M-77 1L-38 -10L0 75Z', 'wine') +
    line('M0 -33L-38 -10L-43 -52 M-78 -1L-38 -10L0 43', 'claim', 1.6) +
    filigree(
      'M0 -54C-32 -113 -123 -73 -102 -4Q-93 21 0 101 M-66 31Q-106 16 -106 44Q-101 59 -86 43Q-111 65 -77 75Q-87 49 -69 59L-8 86',
      'gold',
      4,
    ) +
    pearl(-101, 7, 7, 'purple')
  return (
    pair(half) +
    stone(0, -33, 16, 'wine') +
    stone(0, 94, 16, 'rose') +
    glint(-59, -42, 15) +
    spark(95, -68, 12)
  )
}
export const jewels: Sheet = {
  moon: ['弦月', '天象', moon],
  eclipse: ['日蚀', '天象', eclipse],
  compass: ['北辰', '天象', compass],
  comet: ['糖果彗星', '天象', comet],
  constellation: ['北斗七星', '天象', constellation],
  saturn: ['土星环', '天象', saturn],
  sun: ['太阳神', '天象', sun],
  nova: ['极夜星芒', '天象', nova],
  tiara: ['蔷薇王冠', '珠宝', crown],
  mirror: ['迷梦之镜', '珠宝', mirror],
  locket: ['花窗吊坠', '珠宝', locket],
  pendant: ['碧泪', '珠宝', pendant],
  hourglass: ['流沙', '珠宝', hourglass],
  key: ['梦境之匙', '珠宝', key],
  web: ['银蛛', '珠宝', web],
  heart: ['绯红之心', '珠宝', heart],
}
