import {
  type Sheet,
  art,
  line,
  dot,
  oval,
  spin,
  at,
  row,
  pair,
  pt,
  pol,
  sin,
  cos,
  glint,
  spark,
  stone,
  pearl,
  filigree,
} from './core'

function leaf(c = 'leaf', rim = 'gold') {
  return (
    art('M0 0Q8 -11 8 -20C7 -44 27 -66 69 -70C57 -59 61 -35 42 -19Q26 -3 0 0Z', c, 'k', 2.2) +
    art('M3 -3 Q25 -24 66 -68C49 -45 49 -15 3 -3Z', 'k', 'none', 0, 0.19) +
    line(
      'M1 -1Q35 -25 64 -66 M12 -11Q13 -31 22 -40 M23 -21Q20 -37 35 -54 M35 -34Q33 -49 43 -57 M16 -14Q31 -16 39 -23 M29 -27Q43 -27 52 -43 M41 -41Q52 -45 57 -55',
      rim,
      1.2,
    ) +
    line('M12 -31 Q27 -59 52 -64', 'w', 1.8, 0.68)
  )
}
function stem(r: number, n: number, o: string) {
  return row(n, (i, a) =>
    at(
      0,
      0,
      line(`M0 0 Q${2 + (i % 6)} ${-r * 0.5} ${(i % 3) - 1} ${-r}`, 'copper', 2.2) +
        line(`M0 0 Q${2 + (i % 6)} ${-r * 0.5} ${(i % 3) - 1} ${-r}`, 'claim', 1.1) +
        oval(0, -r, 2.15, 3.1, o, 'deep', 0.8),
      a,
      1 - (i % 4) * 0.063,
    ),
  )
}
function lilyPetal(tint: string, edge: string) {
  return (
    art(
      'M2 5 C-13 -5 -26 -38 -21 -64Q-18 -86 -2 -97Q2 -99 5 -108C22 -90 37 -54 22 -34 Q14 -20 2 5Z',
      tint,
      'deep',
      2.6,
    ) +
    art('M-3 1 C-3 -20 -20 -66 5 -104 Q-21 -79 -19 -60Q-17 -29 -3 1Z', 'w', 'none', 1, 0.65) +
    art('M-1 3Q17 -39 8 -88Q29 -49 12 -23L4 1Z', edge, 'none', 1, 0.6) +
    art('M-6 0Q-14 -20 -15 -44L-8 -30 -11 -59 0 -32 11 -61 8 -29 20 -46 4 2Z', 'gold', 'none', 1, 0.47) +
    line('M0 1 Q-15 -55 4 -94 M3 4 Q22 -56 8 -85 M-6 -7 Q-23 -47 -14 -63', edge, 1.1, 0.8) +
    art('M5 -107 Q24 -85 25 -65 Q12 -85 -2 -96Q4 -99 5 -107', 'ivory', 'deep', 1.1) +
    line('M5 -104Q8 -96 14 -91', 'w', 2.5) +
    row(13, (i) =>
      dot(((i * 19) % 23) - 11, -22 - ((i * 9) % 31), i % 2 ? 0.65 : 1, 'copper', 'none', 1, 0.68),
    )
  )
}
export function lily() {
  return at(
    -3,
    5,
    spin(3, leaf('forest'), -92) +
      spin(3, lilyPetal('lilac', 'indigo'), -73) +
      spin(3, lilyPetal('snow', '#9a65aa'), -10) +
      spin(3, at(0, 0, lilyPetal('ivory', '#ad7fa1'), 0, 0.5, 0.59), 44) +
      stem(24, 11, 'amber') +
      row(6, (i, a) =>
        at(
          0,
          0,
          line('M0 2C-5 -19 9 -24 4 -43', 'deep', 3) +
            line('M0 2C-5 -19 9 -24 4 -43', 'claim', 1.9) +
            at(4, -43, oval(0, 0, 6.5, 2.9, 'amber', 'copper', 0.9), i % 2 ? -25 : 20),
          a + 11,
          i % 2 ? 0.88 : 1,
        ),
      ) +
      pearl(0, 0, 8, 'amber') +
      glint(-4, -4, 6) +
      glint(63, 29, 5),
  )
}
function bell() {
  return (
    art(
      'M0 4 C-2 -19 -15 -34 -24 -37 C-35 -41 -41 -65 -29 -79Q-17 -92 -7 -82L0 -72 8 -86C31 -99 48 -61 22 -39Q4 -25 0 4Z',
      'blush',
      'deep',
      2.15,
    ) +
    art('M-3 -8 Q-10 -38 -27 -48Q-39 -63 -23 -79Q-29 -57 -6 -32Z', 'w', 'none', 1, 0.8) +
    art('M1 0L13 -41 6 -31 14 -63 0 -25 -9 -53 -6 -29 -17 -42Z', 'rose') +
    line('M26 -74Q39 -61 18 -43 M10 -81 L2 -69 -9 -78', '#fffdff', 2.25, 0.84)
  )
}
export function sakura() {
  return (
    spin(5, at(0, 0, bell(), 0, 1.16), -9) +
    spin(5, at(0, 0, bell(), 0, 0.88, 0.82), 27) +
    stem(42, 20, 'amber') +
    dot(0, 0, 12, 'amber', 'wine', 2) +
    spin(5, oval(0, -6, 2, 5, 'claim')) +
    glint(0, 0, 5)
  )
}
function ume() {
  return (
    spin(
      5,
      art('M0 0C-13 3 -56 -28 -38 -66C-23 -94 24 -93 36 -65 C53 -28 13 0 0 0Z', 'cherry', 'deep', 3) +
        art(
          'M1 -3Q-31 -47 -16 -60 Q-21 -33 -2 -22 M3 -7Q27 -22 24 -42 Q23 -22 14 -10Z',
          'wine',
          'none',
          1,
          0.67,
        ) +
        line('M-32 -45Q-33 -74 -8 -78M2 -79Q14 -78 19 -69', 'claim', 3.2) +
        line('M-3 -10L-8 -56 M4 -20L13 -50', 'w', 0.85, 0.5),
      8,
    ) +
    spin(5, art('M-4 4 Q-8 -41 29 -47Q37 -14 3 6Z', 'gold', 'deep', 1.5)) +
    stem(42, 23, 'palegold') +
    dot(0, 0, 13, 'scarlet', 'gold', 4) +
    glint(-5, -5, 8)
  )
}
function plum() {
  return at(
    -8,
    12,
    art(
      'M-103 77Q-77 47 -39 34L-76 19 -100 -21 -67 15 -41 23 -34 -39 -28 28 18 -5 48 -61 88 -79 58 -58 25 1 67 -11 100 -4 72 -5 23 7 -38 46Z',
      'ochre',
      'k',
      3,
    ) +
      line('M-96 72 L-73 52 -28 37 26 -2 49 -51 78 -75 M-68 18L-48 24', 'gold', 1.6) +
      at(-29, -16, leaf('teal'), -30, 0.66) +
      at(70, -51, leaf('teal'), 72, 0.53) +
      at(11, -22, ume(), -30, 0.64) +
      at(61, 9, ume(), 33, 0.46) +
      at(-66, 17, ume(), -16, 0.41) +
      at(75, -61, ume(), 29, 0.28) +
      oval(-17, -61, 6, 10, 'cherry', 'k', 1.8) +
      spark(-71, -29, 10) +
      spark(84, -26, 10),
    -8,
  )
}
function camellia() {
  const shell =
    art(
      'M-51 -46 Q-54 -83 -20 -85 Q-9 -86 -6 -92 C10 -104 49 -84 49 -60 Q56 -6 1 9Q-50 -14 -51 -46Z',
      'scarlet',
      'deep',
      2.1,
    ) +
    art(
      'M-49 -40Q-31 -61 -12 -66Q-25 -31 4 1 Q-23 -5 -49 -40 M34 -66 Q26 -3 -9 6Q50 4 34 -66Z',
      'wine',
      'none',
      1,
      0.6,
    ) +
    line('M-43 -61Q-41 -82 -19 -80Q-9 -79 5 -91Q21 -95 37 -74', '#ffdfb9', 2.1) +
    line('M-43 -56Q-30 -63 -28 -71M11 -86Q23 -85 29 -76', 'w', 1.6, 0.64)
  return (
    spin(4, at(0, 0, leaf('forest'), -53, 1.2), 25) +
    spin(5, shell, -15) +
    spin(5, at(0, 0, shell, 0, 0.66, 0.72), 19) +
    spin(5, at(0, 0, shell, 0, 0.45, 0.43), -16) +
    stem(24, 22, 'palegold') +
    stem(11, 13, 'amber') +
    glint(-5, -3, 10)
  )
}
export function rose() {
  const shell =
    art(
      'M-54 -36Q-39 -62 -24 -84Q1 -104 27 -78Q37 -64 57 -51Q68 -31 30 -14L3 13Q-47 0 -54 -36Z',
      'rose',
      'deep',
      2.25,
    ) +
    art('M-49 -34Q-32 -66 -6 -62C21 -55 14 -76 29 -74Q32 -62 54 -50Q7 -73 -16 -19Z', 'wine') +
    line('M-53 -32Q-26 -69 -7 -67Q18 -63 22 -80 M33 -70 Q42 -56 54 -52', '#ffdfde', 2) +
    line('M-46 -41Q-27 -65 -13 -62M29 -77Q41 -61 55 -55', '#ffe3ee', 1.15)
  const twist = art(
    'M-44 -19C-27 -26 -28 -36 -4 -37Q8 -36 26 -42Q54 -19 38 -3 C16 -25 -13 -33 -44 -19Z',
    'blush',
    'deep',
    1.7,
  )
  return (
    spin(3, at(0, 0, leaf('forest'), -26, 1.15), -13) +
    spin(5, shell, -28) +
    spin(4, at(0, 0, shell, 0, 0.78), 29) +
    spin(4, at(0, 0, shell, 0, 0.55), 82) +
    spin(3, twist) +
    spin(3, at(0, 0, twist, 0, 0.62), 55) +
    spin(3, at(0, 0, twist, 0, 0.34), 112) +
    line('M-8 2Q-4 -6 6 0 Q3 6 -1 4', '#ffdeee', 2) +
    glint(-52, -20, 6)
  )
}
function peony() {
  const outer =
    art(
      'M-8 0Q-43 -45 -32 -78Q-25 -94 -14 -86Q-11 -104 -3 -97Q2 -93 5 -101Q17 -108 23 -88Q30 -91 32 -78Q47 -43 4 1Z',
      'blush',
      'deep',
      1.8,
    ) +
    art('M-7 1Q-37 -45 -27 -72Q-19 -38 2 -27Q23 -43 27 -70 Q34 -34 -7 1Z', 'rose') +
    line(
      'M-16 -84Q-10 -86 -7 -93 M-2 -91Q2 -93 7 -98Q13 -95 16 -84 M-29 -65Q-26 -33 -8 -19 M-16 -73Q-19 -43 2 -17',
      '#fff9fc',
      1.6,
    )
  const inner =
    art(
      'M-9 1 Q-56 -66 -37 -72Q-46 -98 -22 -87Q-14 -80 2 -98Q11 -106 17 -69Q29 -95 33 -76Q45 -63 4 0Z',
      'rose',
      'deep',
      1.9,
    ) + line('M-38 -67Q-39 -98 -24 -84Q-13 -73 3 -94Q13 -96 15 -68Q34 -87 30 -65', 'blush', 3)
  return (
    spin(9, outer, 26) +
    spin(9, at(0, 0, outer, 0, 0.74), 5) +
    spin(6, at(0, 0, inner, 0, 0.56), -12) +
    spin(5, at(0, 0, inner, 0, 0.38), 9) +
    stem(24, 20, 'gold') +
    stem(15, 13, 'amber') +
    pearl(0, 0, 6, 'rose')
  )
}
function iris() {
  const central =
    art(
      'M0 13 C8 -21 -40 -31 -38 -61Q-40 -83 -23 -77 C-26 -96 -20 -100 -11 -99Q0 -96 6 -102 Q26 -99 27 -78Q43 -73 33 -54 Q27 -35 0 13Z',
      'lilac',
      'indigo',
      2.2,
    ) +
    art(
      'M-2 1Q-20 -17 -27 -60Q-25 -40 -8 -33L-19 -72Q-5 -49 1 -44L9 -81Q14 -58 10 -32L31 -66Q21 -23 -2 1Z',
      'purple',
    ) +
    line('M-24 -39Q-35 -57 -29 -70M-17 -81Q-20 -102 -3 -95L6 -98 M-2 -31Q-2 -71 -11 -74', 'w', 2)
  const falls =
    art(
      'M1 -3C-10 -45 -51 -29 -55 -54C-58 -71 -22 -99 9 -91Q32 -97 39 -74Q72 -59 26 -32Z',
      'deepviolet',
      'indigo',
      2.3,
    ) +
    line('M-50 -51Q-53 -82 -4 -86Q33 -95 36 -76Q56 -53 27 -47', 'lilac', 3) +
    art('M0 0 Q-8 -41 -38 -56 Q-39 -76 -5 -81Q47 -77 23 -54Q4 -31 0 0Z', 'lilac', 'indigo', 1.9) +
    art('M0 -2Q-2 -46 -16 -61Q-6 -75 1 -72Q14 -61 8 -51Q3 -41 0 -2Z', 'gold') +
    row(7, (i) => line(`M0 -12 Q${pt(-3 + i, -53)} ${pt(-24 + i * 7, -66)}`, 'w', 0.9, 0.7))
  return (
    spin(3, central, -16) +
    spin(3, falls, 41) +
    spin(3, at(0, 0, central, 0, 0.4, 0.49), 7) +
    stone(0, 0, 16, 'amber')
  )
}
function chrysanthemum() {
  const shell =
    art('M0 -1 Q-20 -53 -3 -104 Q3 -112 7 -97 C17 -74 17 -55 0 -1Z', 'amber', 'copper', 1.45) +
    line('M-1 -17Q-10 -51 0 -98 Q12 -72 5 -51', 'claim', 2)
  return (
    spin(20, shell, 11) +
    spin(19, at(0, 0, shell, 0, 0.92, 0.84), 17) +
    spin(15, at(0, 0, shell, 0, 0.84, 0.67), 24) +
    spin(13, at(0, 0, shell, 0, 0.7, 0.5), 54) +
    stem(28, 19, 'amber') +
    stem(19, 16, 'gold') +
    pearl(0, 0, 9, 'scarlet')
  )
}
export function maple() {
  const blade =
    art(
      'M0 10L-11 -13 -6 -12 -20 -35 -15 -34 -22 -56 -15 -54 -18 -78 -13 -77 -5 -105 0 -125 3 -109 15 -79 11 -82 18 -65 14 -66 24 -42 17 -43 20 -25 14 -29 8 -13 11 -14Z',
      'scarlet',
      'deep',
      2.4,
    ) + line('M0 8L0 -108 M0 -21L-9 -38M0 -20L16 -49M0 -45L-14 -61 M0 -58L10 -73M0 -75L-6 -90', 'gold', 1.8)
  return at(
    0,
    26,
    pair(at(0, 0, blade, 106, 0.75, 0.61)) +
      pair(at(0, 0, blade, 74, 1, 0.87)) +
      pair(at(0, 0, blade, 37, 1, 0.96)) +
      blade +
      filigree('M0 -3Q-9 64 -21 66', 'gold', 3.5),
    12,
  )
}
function orchid() {
  const big =
    art('M1 0 C2 -46 23 -58 39 -78C61 -100 104 -76 101 -44 Q96 -7 68 -2Q34 0 25 16Z', 'snow', 'deep', 2.5) +
    art('M1 0Q34 -49 83 -75 Q53 -40 11 2 L88 -40 29 -1 67 -16 24 14Z', 'lilac', 'none', 1, 0.85) +
    line('M21 -14 Q49 -54 89 -58 M29 -5 L81 -23 M41 -70Q62 -89 88 -67', 'deepviolet', 1.1, 0.64)
  return (
    pair(at(0, 0, big, 90, 0.68, 0.86)) +
    at(0, 0, big, -67, 0.78, 0.95) +
    pair(at(0, 0, big, 12, 1, 1)) +
    pair(
      art(
        'M4 -2 C10 -13 29 -19 41 -5Q55 13 24 24Q12 28 9 51L34 71Q38 88 15 80L0 71Z',
        'rose',
        'wine',
        2.1,
      ) + line('M4 9 Q29 7 31 -6 M3 67 Q13 74 24 72', 'w', 2.3),
    ) +
    art('M0 63Q-8 46 -17 25L-10 -15 Q0 -25 10 -15L17 25Z', 'amber', 'deep', 2) +
    pair(row(7, (i) => dot(10 + 10 * cos(i * 27), 4 + 8 * sin(i * 27), 1.3, 'wine'))) +
    pearl(0, -13, 12, 'ivory') +
    pearl(0, 2, 8, 'gold')
  )
}
function bamboo() {
  const blade =
    art('M0 0C39 -8 54 -11 85 2Q42 -2 32 2 Q10 8 0 0Z', 'leaf', 'k', 1.4) + line('M4 0L54 -3', 'claim', 0.7)
  return at(
    -20,
    0,
    row(5, (i) =>
      at(
        i * 6.2,
        97 - i * 44,
        art('M0 0Q6 -22 4 -42L18 -44Q13 -30 11 0Z', 'jade', 'k', 2.3) +
          art('M0 0Q6 -1 11 0L11 3Q5 1 0 4Z', 'gold', 'forest', 1.4),
      ),
    ) +
      filigree(
        'M19 10L-18 -12 -50 -7M21 -7L32 -20 48 -28 72 -60 M4 61L-10 37 -32 40 -44 31 M8 72 L40 51 74 49',
        'leaf',
        2.4,
      ) +
      at(-26, -11, blade, 208, 0.86) +
      at(-49, -7, blade, 137, 0.77) +
      at(-34, -12, blade, 163, 0.9) +
      at(-16, -12, blade, 253, 0.72) +
      at(43, -26, blade, 282, 0.86) +
      at(72, -60, blade, 308, 0.81) +
      at(48, -28, blade, -19, 0.72) +
      at(48, -28, blade, 28, 0.83) +
      at(-29, 38, blade, 162, 0.81) +
      at(-8, 39, blade, 112, 0.89) +
      at(47, 54, blade, 53, 0.8) +
      at(50, 51, blade, -3, 0.82),
    10,
  )
}
function wisteria() {
  const bell =
    art('M0 0Q21 11 12 23 Q6 31 6 34Q-9 34 -10 21Q-26 7 -14 5Z', 'lilac', 'indigo', 1.55) +
    art('M1 10Q11 13 5 29Q-4 25 -5 21Z', 'purple') +
    line('M-11 9Q-7 6 1 8Q12 5 14 13', 'snow', 2)
  return (
    filigree(
      'M-105 -47 C-39 -79 -15 -100 34 -92L97 -100 M6 -86 Q-6 -54 5 -14 L-4 83 M-40 -69 L-68 32 M73 -96Q68 -59 75 -28 L56 15',
      'leaf',
      3.1,
    ) +
    at(-47, -71, leaf('jade'), 170, 0.74) +
    at(31, -89, leaf(), 68, 0.78) +
    row(3, (i) =>
      at(
        [-42, 3, 59][i],
        [-63, -79, -81][i],
        row(10, (j) =>
          at((j % 2 ? 1 : -1) * (13 - j * 0.9), j * 16, bell, j % 2 ? -17 : 17, 1.45 - j * 0.087),
        ),
        [11, -3, -6][i],
        [0.73, 1, 0.61][i],
      ),
    ) +
    spark(-86, -1, 9) +
    spark(37, 33, 7) +
    glint(23, 76, 5)
  )
}
function willow() {
  const sprout =
    art('M0 0Q-15 28 -3 58Q2 43 3 26Q5 13 0 0Z', 'jade', 'forest', 1.3) + line('M0 4Q-5 36 -3 49', 'w', 0.8)
  return at(
    5,
    -8,
    filigree('M-95 -84Q-30 -66 5 -74 Q33 -85 101 -71', 'ochre', 5) +
      row(6, (i) =>
        at(
          85 - i * 34,
          -75 + (i % 3) * 3,
          line('M0 0Q-14 31 -4 68 Q8 91 -5 131', 'forest', 2.1) +
            row(6, (j) =>
              at(
                -7 * cos(j * 22 - 69),
                j * 22,
                sprout,
                j % 2 ? 29 : -26,
                0.79 + j * 0.04,
                1.14 - j * 0.039,
              ),
            ),
          i * 2 - 4,
          [0.7, 0.94, 0.6, 1, 0.75, 0.52][i],
        ),
      ) +
      spark(-62, 69, 11) +
      spark(74, -31, 9),
    -8,
  )
}
function fourleaf() {
  const lobe =
    art(
      'M0 12 C-17 -16 -62 -37 -38 -78 Q-21 -104 1 -76Q26 -97 41 -74Q62 -45 0 12 0 12Z',
      'jade',
      'forest',
      2.5,
    ) +
    pair(art('M0 -15Q24 -34 30 -63Q32 -43 23 -32Q18 -23 0 -1Z', 'claim', 'none', 0, 0.76)) +
    line('M0 8Q5 -27 1 -74 M-35 -65Q-32 -83 -13 -81', 'w', 2.1)
  return at(
    0,
    -7,
    filigree('M56 104Q38 66 3 9', 'leaf', 6) +
      spin(4, lobe, 19) +
      spin(4, stone(0, -11, 13, 'jade'), 13) +
      pearl(0, 0, 7, 'gold') +
      spark(59, -57, 11),
    -1,
  )
}
export function lotus() {
  const petal =
    art('M0 0Q-51 -31 -32 -60 Q-19 -87 0 -112 Q43 -58 32 -33Q23 -14 0 0Z', 'blush', 'wine', 2) +
    art('M0 -4Q-33 -37 -27 -59Q-16 -65 -5 -95Q-23 -50 0 -4Z', 'w', 'none', 1, 0.81) +
    line('M1 -106 Q0 -39 0 -2 M2 -16Q28 -54 9 -94M-2 -5Q-18 -46 -2 -67', 'cherry', 1.1, 0.69)
  return at(
    0,
    46,
    pair(at(0, 1, petal, 97, 0.8, 0.96)) +
      pair(at(0, 2, petal, 63, 0.85, 1)) +
      pair(at(0, -1, petal, 35, 1, 1.05)) +
      at(0, 0, petal, 0, 1, 1.22) +
      pair(at(0, 3, petal, 78, 0.65, 0.88)) +
      pair(at(0, 2, petal, 47, 0.67, 0.64)) +
      at(0, 2, petal, 0, 0.7, 0.64) +
      pair(at(2, 11, petal, 100, 0.56, 0.7)) +
      stem(21, 15, 'gold') +
      stone(0, 16, 15, 'rose'),
  )
}
function ginkgo() {
  return at(
    0,
    22,
    filigree('M-16 82C0 51 9 30 0 1', 'gold', 4.5) +
      art(
        'M0 16L-19 -1Q-69 -20 -100 -39L-96 -56Q-84 -75 -79 -67Q-82 -85 -55 -90L-43 -87 Q-43 -106 -8 -109L1 -58 11 -108Q32 -103 33 -91Q63 -101 72 -79L74 -69Q98 -68 102 -38L81 -39Q47 -28 0 16Z',
        'amber',
        'copper',
        2.6,
      ) +
      row(27, (i) => {
        const a = -150 + (120 * i) / 26,
          r = 82 + 15 * sin(i * 7)
        return line(`M0 10Q${pol(a, 32)} ${pol(a, r)}`, i % 2 ? 'claim' : 'copper', 0.84, 0.77)
      }) +
      line('M-90 -50 Q-84 -62 -76 -61Q-66 -86 -48 -84M20 -99Q35 -87 54 -87Q64 -86 71 -68', 'claim', 2.4) +
      spark(71, 18, 14) +
      glint(57, 34, 5),
    24,
  )
}
export const botanical: Sheet = {
  lily: ['月下百合', '花卉', lily],
  sakura: ['晚樱', '花卉', sakura],
  plum: ['朱梅枝', '花卉', plum],
  camellia: ['椿红', '花卉', camellia],
  rose: ['蔷薇印记', '花卉', rose],
  peony: ['洛水牡丹', '花卉', peony],
  iris: ['紫鸢尾', '花卉', iris],
  mum: ['金丝菊', '花卉', chrysanthemum],
  maple: ['枫火', '花卉', maple],
  orchid: ['蝶兰', '花卉', orchid],
  bamboo: ['翠竹', '花卉', bamboo],
  wisteria: ['藤萝', '花卉', wisteria],
  willow: ['柳梢', '花卉', willow],
  clover: ['四叶心', '花卉', fourleaf],
  lotus: ['芙蕖', '花卉', lotus],
  ginkgo: ['秋扇', '花卉', ginkgo],
}
