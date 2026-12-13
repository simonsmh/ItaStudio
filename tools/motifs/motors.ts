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
  ring,
  polygon,
} from './core'

function turbine() {
  const blades = spin(
    9,
    art('M0 0C-4 -47 -44 -20 -21 -67L-16 -63Q-11 -53 18 -40L9 -9Z', 'chrome', 'k', 2) +
      line('M-17 -55Q-11 -40 8 -32', 'w', 1.3),
  )
  return at(
    0,
    0,
    art('M0 -105H114V-37H68Q91 58 28 84C-84 136 -138 23 -88 -53Q-63 -105 0 -105Z', 'chrome', 'k', 3) +
      rect(82, -110, 13, 78, 4, 'graphite', 'k', 2) +
      rect(104, -110, 12, 78, 4, 'silver', 'k', 2) +
      dot(-5, 3, 83, 'night', 'k', 3) +
      at(
        -5,
        3,
        ring(83, 'silver', 7) +
          ring(75, 'scarlet', 6) +
          blades +
          art(polygon(0, 0, 20, 6), 'silver', 'k', 2.3) +
          dot(0, 0, 12, 'chrome', 'k', 2.3) +
          glint(-4, -5, 8),
      ) +
      line('M-69 -63Q-40 -101 68 -92', 'w', 3.3),
    -12,
  )
}
function wheel() {
  const spoke =
    art('M-9 -5L-33 -73L-20 -79L-3 -39L10 -81L27 -75L9 -8Z', 'chrome', 'k', 2.4) +
    line('M-27 -72L-9 -30L-2 -26L12 -69', 'w', 1.8)
  return (
    dot(0, 0, 106, 'graphite', 'k', 2.6) +
    ring(103, 'graphite', 4) +
    spin(40, line('M-6 -98L-3 -92L-5 -89', 'k', 2.4) + line('M-4 -98L-1 -92', 'k3', 1.6)) +
    ring(84, 'chrome', 6) +
    ring(78, 'scarlet', 3) +
    dot(0, 0, 61, 'chrome', 'k', 3.5) +
    spin(24, dot(0, -55, 2.6, 'k') + dot(-4, -48, 2, 'k')) +
    art('M32 -44Q64 -42 62 37L32 46L38 7L28 -23Z', 'scarlet', 'k', 2.4) +
    spin(5, spoke, 7) +
    dot(0, 0, 28, 'graphite', 'k', 2.6) +
    ring(28, 'silver', 2) +
    spin(5, art(polygon(0, -20, 5, 6), 'chrome', 'k', 1.5), 10) +
    pearl(0, 0, 12, 'graphite') +
    glint(-56, -59, 12)
  )
}
function tachometer() {
  const dial = 'M-75 51A92 92 0 1 1 75 51'
  return (
    art(dial + 'L48 73H-48Z', 'graphite', 'k', 3) +
    line(dial, 'k', 15) +
    line(dial, 'chrome', 10) +
    line('M-68 40A80 80 0 1 1 68 40', 'cyan', 4) +
    line('M42 -72A84 84 0 0 1 70 38', 'scarlet', 7) +
    row(41, (i) =>
      at(
        0,
        0,
        line('M0 -76V-' + (i % 5 ? 67 : 55), i > 30 ? '#ff495c' : 'w', i % 5 ? 1.8 : 4),
        -125 + i * 6.25,
      ),
    ) +
    rect(-36, 37, 72, 24, 4, 'k', 'silver', 1.4) +
    row(11, (i) => rect(-31 + i * 5.7, 42, 4, 14, 1, i < 6 ? 'jade' : i < 9 ? 'amber' : 'scarlet')) +
    art('M-25 11L68 -59L-11 25Z', 'scarlet', 'k', 1.7) +
    line('M-17 14L61 -52', 'claim', 1.4) +
    dot(0, 0, 16, 'chrome', 'k', 2.4) +
    pearl(0, 0, 10, 'night') +
    glint(-72, -51, 11)
  )
}
function checkers() {
  const point = (x: number, y: number) =>
    pt(-76 + x * 22 - 2.5 * y, -78 + y * 22 - 15 * Math.sin(x * 0.78) - 2.5 * x)
  const segment = (x: number, y: number) =>
    'M' +
    point(x, y) +
    ' Q' +
    point(x + 0.5, y) +
    ' ' +
    point(x + 1, y) +
    'L' +
    point(x + 1, y + 5) +
    ' Q' +
    point(x + 0.5, y + 5) +
    ' ' +
    point(x, y + 5) +
    'Z'
  return at(
    0,
    0,
    row(8, (i) => art(segment(i, 0), 'silver', 'k', 1.5)) +
      row(8, (i) =>
        row(5, (j) =>
          (i + j) % 2
            ? ''
            : art(
                'M' +
                  point(i, j) +
                  ' Q' +
                  point(i + 0.5, j) +
                  ' ' +
                  point(i + 1, j) +
                  'L' +
                  point(i + 1, j + 1) +
                  ' Q' +
                  point(i + 0.5, j + 1) +
                  ' ' +
                  point(i, j + 1) +
                  'Z',
                'graphite',
              ),
        ),
      ) +
      row(8, (i) =>
        line('M' + point(i, 0) + ' Q' + point(i + 0.5, 0) + ' ' + point(i + 1, 0), '#ed305d', 4),
      ) +
      line('M-75 -85L-98 102', 'k', 10) +
      line('M-75 -85L-98 102', 'silver', 6) +
      pearl(-75, -87, 8, 'amber') +
      art('M-64 51L58 15L21 36L112 28L-12 73L15 49Z', 'scarlet', 'k', 2),
    10,
  )
}
function apex() {
  const bend = 'M-112 -42H-71L-32 -77L43 -77C97 -77 111 -53 78 -24L20 27Q8 42 38 42H113'
  return at(
    0,
    0,
    line(bend, 'k', 60) +
      line(bend, 'w', 55) +
      line(bend, '#ff1749', 50) +
      line(bend, 'graphite', 38) +
      line('M-110 -42H-68L-30 -76H45 M24 23Q3 42 34 42H114', 'w', 2.4) +
      row(3, (i) =>
        at(-48 + i * 24, -42, art('M0 -14L13 -14L28 0L13 14H0L14 0Z', 'amber', 'k', 2), 0, 0.81),
      ) +
      row(3, (i) => at(61 + i * 17, 42, art('M-7 -9L1 -9L10 0L1 9H-7L2 0Z', 'jade', 'k', 1))) +
      art('M-100 7H-76L-126 59H-134Z M-77 7H-59L-109 59H-119Z M-58 7H-20L-70 59H-99Z', 'scarlet', 'k', 2),
    -9,
  )
}
function shield() {
  const frame = 'M0 -100Q53 -80 87 -80Q88 72 0 109Q-88 71 -87 -80Q-55 -80 0 -100Z'
  return (
    art(frame, 'chrome', 'k', 3.2) +
    at(0, 0, art(frame, 'graphite', 'k', 2.6), 0, 0.87) +
    at(0, 0, art(frame, 'none', 'gold', 2.8), 0, 0.79) +
    art('M-62 -54H0V85Q-56 56 -62 -54Z', 'cherry', 'k', 2) +
    row(3, (i) =>
      row(5, (j) => ((i + j) % 2 ? '' : rect(-53 + 17 * i, -53 + 16 * j, 16, 16, 0, 'night'))),
    ) +
    art('M43 -53H58L36 -17V-49Z', 'gold', 'k', 1.5) +
    art('M-31 -40L1 -40L13 -15L30 -40H43L24 -1L41 39H12L0 12L-16 39H-33L-8 0Z', 'silver', 'k', 2.5) +
    glint(47, -67, 10)
  )
}
function wings() {
  const vane =
    art('M19 -32L132 -67L112 -35L46 -18Z', 'chrome', 'k', 2.4) + line('M47 -35L119 -57', 'w', 2.5)
  return (
    pair(row(4, (i) => at(0, i * 18, vane, i * 4, 1 - i * 0.092))) +
    dot(0, 0, 56, 'graphite', 'k', 3) +
    ring(53, 'chrome', 5) +
    ring(43, 'scarlet', 4) +
    art('M-2 -33L29 -33L5 -4H25L-22 35L-8 8H-29Z', 'gold', 'k', 2.1) +
    glint(-31, -27, 11)
  )
}
function start() {
  const signal = (x: number, c: string) => {
    return at(
      x,
      0,
      rect(-35, -71, 70, 142, 7, 'graphite', 'k', 3) +
        row(2, (i) =>
          at(
            0,
            i * 57 - 29,
            dot(0, 0, 28, 'k', 'chrome', 2) +
              dot(0, 0, 24, c, 'k', 2) +
              row(5, (j) =>
                row(5, (l) =>
                  Math.hypot(j - 2, l - 2) > 2.5
                    ? ''
                    : dot((j - 2) * 8, (l - 2) * 8, 2.4, 'w', 'none', 0, 0.55),
                ),
              ) +
              line('M-18 -11Q0 -29 18 -11', 'w', 2.4) +
              glint(-11, -12, 5),
          ),
        ),
    )
  }
  return (
    rect(-127, -58, 254, 116, 14, 'chrome', 'k', 3) +
    signal(-75, 'scarlet') +
    signal(0, 'amber') +
    signal(75, 'jade') +
    pair(rect(111, -46, 11, 92, 5, 'night', 'k', 2)) +
    line('M-89 81H90', 'k', 8) +
    line('M-89 81H90', 'neon', 3)
  )
}

// Original mascots. All features are paths, so these still work on a system
// without any emoji or CJK font installed.
function blush(x = 49, y = 30) {
  return at(
    x,
    y,
    oval(0, 0, 13, 7, '#ff7093', 'none', 0, 0.79) +
      row(3, (i) => line('M' + pt(-7 + i * 6, 2) + 'l3 -5', 'pale', 1.5)),
  )
}
function eye(x: number, y: number, r = 15, ink = 'cyan') {
  return at(
    x,
    y,
    oval(0, 0, 13, 17, 'k', 'k', 1) +
      oval(0, 3, 11, 12, ink) +
      oval(0, -2, 9, 11, 'k') +
      dot(-4, -6, 5, 'w') +
      dot(5, 3, 2.8) +
      glint(-2, 11, 4),
    0,
    r / 15,
  )
}
function cat() {
  const ears =
    art('M11 -35Q80 -124 86 -72L83 6Z', 'purple', 'k', 3.2) +
    art('M35 -35Q77 -101 78 -67L69 -4Z', 'rose', 'k', 2)
  return (
    pair(ears) +
    art(
      'M-80 -8C-69 -85 69 -85 80 -8L93 6L85 9L97 20L85 22Q71 77 0 78Q-71 77 -85 22L-97 20L-85 9L-93 6Z',
      'lilac',
      'k',
      3,
    ) +
    art('M-73 37Q-59 8 -27 29Q-4 40 7 29Q51 2 73 37Q62 74 0 73Q-51 74 -73 37Z', 'snow') +
    pair(blush(53, 28) + line('M65 24L103 13M66 32L101 36M72 43L94 56', 'k', 2.5)) +
    eye(-34, 7, 18, 'purple') +
    line('M23 0L48 8L23 14', 'k', 6) +
    art('M-12 39Q0 71 13 38Z', 'cherry', 'k', 2.4) +
    line('M-16 31Q-15 47 0 35Q15 47 16 31', 'k', 3.1) +
    dot(0, 28, 4, 'k') +
    stone(0, -45, 17, 'teal') +
    spark(-91, -31, 12) +
    glint(51, -51, 12)
  )
}
function bunny() {
  const ears =
    at(36, -24, oval(0, -49, 21, 60, 'snow', 'k', 2.9) + oval(0, -41, 12, 52, 'rose', 'k', 1.7), 13) +
    at(
      -36,
      -24,
      art('M-21 0Q-56 -95 -4 -101Q24 -105 27 -68Q28 -49 8 -59L15 -2Z', 'snow', 'k', 3) +
        art('M-15 0Q-38 -91 -1 -82Q7 -60 4 -4Z', 'rose', 'k', 1.8),
      -9,
    )
  const bow =
    pair(art('M1 0Q35 -35 30 0Q37 26 0 6Z', 'cherry', 'k', 2.5) + line('M5 0L21 -6', 'wine', 2)) +
    pearl(0, 0, 9, 'rose')
  return (
    ears +
    oval(0, 22, 82, 68, 'snow', 'k', 3) +
    pair(
      eye(34, 19, 17, 'rose') +
        blush(54, 39) +
        at(34, 78, oval(0, 0, 18, 15, 'snow', 'k', 2.6) + line('M0 9V14M7 8V14', 'k', 1.6), -22),
    ) +
    at(43, -34, bow, 23) +
    line('M-8 36Q0 44 8 36M0 40V43Q-10 50 -14 43M0 43Q10 50 14 43', 'k', 3.2) +
    spark(-78, -45, 12, 'rose') +
    spark(83, -65, 8)
  )
}
function panda() {
  return (
    pair(
      dot(65, -50, 33, 'night', 'k', 3) +
        dot(65, -50, 23, 'k') +
        line('M57 -75Q85 -77 90 -54', 'chrome', 2.4),
    ) +
    oval(0, 5, 92, 76, 'snow', 'k', 3.3) +
    pair(
      at(42, 7, oval(0, 0, 24, 33, 'graphite', 'k', 2.5) + line('M-15 3Q-11 -10 3 -10', 'w', 4.8), -34) +
        blush(58, 39),
    ) +
    art('M-14 26Q0 21 14 26Q0 43 -14 26Z', 'k') +
    line('M0 35Q-12 46 -18 38 M0 35Q12 46 18 38', 'k', 3.4) +
    at(
      -11,
      41,
      art('M0 0Q-39 -11 -75 34Q-44 44 -10 12Q-31 43 -13 62Q-2 55 0 0Z', 'jade', 'k', 2.6) +
        line('M0 0L-63 31M-6 5L-13 54', 'forest', 1.7),
      -8,
    ) +
    spark(91, 42, 11)
  )
}
function cub() {
  return (
    pair(
      art('M26 -42Q86 -111 87 -81Q88 -26 70 -4Z', 'amber', 'k', 3.3) +
        art('M40 -44Q72 -79 76 -77L67 -9Z', 'wine', 'k', 2),
    ) +
    art(
      'M-78 -12L-102 4L-84 7L-107 20L-84 24Q-68 65 0 82Q68 65 84 24L107 20L84 7L102 4L78 -12Q-3 -101 -78 -12Z',
      'amber',
      'k',
      3.3,
    ) +
    pair(
      art('M0 39Q29 7 75 4L99 20L72 21Q61 60 0 76Z', 'ivory') +
        line('M21 17Q35 -4 58 6', 'k', 4.4) +
        blush(49, 31) +
        art('M26 -34L24 -8L40 -25Z', 'scarlet'),
    ) +
    art('M-10 33Q0 28 10 33Q0 47 -10 33Z', 'k') +
    line('M-13 49Q0 63 13 49', 'k', 3.6) +
    stone(0, -31, 16, 'scarlet') +
    spark(-97, -24, 11) +
    spark(93, 49, 8)
  )
}
function penguin() {
  return (
    pair(art('M49 6Q99 -4 110 -54Q119 17 66 49Z', 'indigoink', 'k', 3)) +
    art(
      'M-76 22Q-83 -60 -28 -71L-32 -88L-7 -77L3 -95L12 -75Q82 -69 76 20Q76 91 0 93Q-76 91 -76 22Z',
      'indigoink',
      'k',
      3.1,
    ) +
    art('M0 -17C-21 -64 -72 -38 -61 8Q-61 84 0 86Q61 84 61 8C72 -38 21 -64 0 -17Z', 'snow') +
    pair(eye(34, 1, 12) + blush(42, 18) + at(36, 83, oval(0, 0, 25, 13, 'amber', 'k', 2.7), -13)) +
    art('M-15 14Q0 -7 15 14Q0 34 -15 14Z', 'amber', 'k', 2.4) +
    line('M-13 14Q0 10 14 14', 'k', 2.1) +
    art('M-63 29Q7 54 63 29L65 46L24 60L57 70L42 78L16 58Q-26 65 -66 44Z', 'cherry', 'k', 2.8) +
    line('M-61 35Q-31 48 -3 48M41 41L58 36', 'butter', 2.4) +
    spark(-88, -55, 12)
  )
}
function sheep() {
  const puff = art(
    'M0 -75Q29 -96 50 -63Q82 -69 85 -37Q114 -21 90 8Q93 49 63 47Q42 85 15 66Q-14 99 -38 69Q-76 72 -80 48Q-111 32 -88 6Q-101 -27 -79 -32Q-80 -70 -49 -61Q-30 -93 0 -75Z',
    'ivory',
    'k',
    3,
  )
  return (
    puff +
    pair(
      at(
        78,
        -17,
        dot(0, 0, 32, 'gold', 'k', 3) +
          line('M23 15C18 35 -29 21 -20 -8Q-8 -32 10 -12Q23 6 2 11Q-7 12 -7 1', 'copper', 3.5),
        13,
      ),
    ) +
    oval(0, 16, 60, 51, 'ochre', 'k', 3) +
    pair(eye(24, 16, 13, 'amber') + blush(39, 36)) +
    art(
      'M-55 -26Q-61 -60 -31 -50Q-4 -81 11 -54Q38 -61 41 -39Q60 -40 51 -13Q34 0 13 -15Q-14 6 -31 -10Q-53 -3 -55 -26Z',
      'snow',
      'k',
      2.4,
    ) +
    line('M-8 36L0 40L8 36M0 40V47Q11 52 14 45M0 47Q-14 52 -14 45', 'claim', 2.8) +
    pearl(0, 70, 11, 'amber') +
    spark(62, 68, 11)
  )
}
function shiba() {
  return (
    pair(
      art('M15 -43Q62 -112 74 -74L78 -7Z', 'amber', 'k', 3) + art('M29 -39Q62 -91 63 -65L67 -19Z', 'ivory'),
    ) +
    oval(0, 9, 88, 72, 'amber', 'k', 3.5) +
    art('M0 19C37 8 46 40 78 21Q69 77 0 77Q-68 77 -78 21Q-44 41 -34 6 0 19Z', 'ivory') +
    pair(
      oval(37, 3, 7, 12, 'k') + oval(33, -18, 11, 5, 'ivory', 'k', 1.1) + blush(55, 30) + dot(35, 0, 2.5),
    ) +
    art('M-20 35Q-11 59 3 59Q22 62 20 31Z', 'wine', 'k', 2.1) +
    art('M-13 43Q0 33 15 44Q17 67 2 69Q-15 66 -13 43Z', 'rose', 'k', 1.8) +
    line('M1 43V54', 'wine', 1.5) +
    art('M-10 22Q0 13 10 22Q0 37 -10 22Z', 'k') +
    line('M0 30Q-20 45 -25 32M0 30Q20 45 25 32', 'k', 3.1) +
    at(80, -21, art('M0 -30Q-3 -20 -14 -2C-21 22 22 22 13 -1Z', 'ice', 'k', 2) + glint(-6, 0, 6), 15) +
    spark(-93, -26, 11)
  )
}
function jelly() {
  return (
    row(5, (i) =>
      at(
        -46 + i * 23,
        20,
        art('M-9 0C-28 37 9 32 -12 78Q-17 90 0 81C32 45 -6 41 9 0Z', i % 2 ? 'lilac' : 'ice', 'k', 2.5) +
          line('M-5 14Q-7 29 1 41', 'w', 2.5),
        15 - i * 8,
        0.82 + (i % 2) * 0.18,
      ),
    ) +
    art(
      'M-84 -2C-86 -126 87 -126 84 -2Q94 26 60 23Q41 39 23 23Q-3 47 -23 23Q-51 39 -60 23Q-96 26 -84 -2Z',
      'oil',
      'k',
      3.2,
    ) +
    line('M-67 -29Q-55 -64 -18 -76M-10 -77L-2 -78', 'w', 4.6) +
    pair(eye(33, -15, 14, 'purple') + blush(45, 4)) +
    art('M-12 -4Q0 0 12 -4Q0 22 -12 -4Z', 'rose', 'k', 2.5) +
    spark(-104, -35, 13, 'silver') +
    spark(98, -70, 9, 'silver') +
    dot(87, 57, 10, 'none', 'cyan', 2)
  )
}
export const motors: Sheet = {
  turbine: ['涡轮', '赛车', turbine],
  wheel: ['锻造轮毂', '赛车', wheel],
  tachometer: ['红线转速', '赛车', tachometer],
  checkers: ['终点旗', '赛车', checkers],
  apex: ['切弯', '赛车', apex],
  shield: ['领跑者', '赛车', shield],
  wings: ['风驰', '赛车', wings],
  start: ['起跑灯', '赛车', start],
  cat: ['眨眼猫', '萌宠', cat],
  bunny: ['绒耳兔', '萌宠', bunny],
  panda: ['团子熊', '萌宠', panda],
  cub: ['小红狐', '萌宠', cub],
  penguin: ['极地快递', '萌宠', penguin],
  sheep: ['羊咩', '萌宠', sheep],
  shiba: ['小柴', '萌宠', shiba],
  jelly: ['水母糖', '萌宠', jelly],
}
