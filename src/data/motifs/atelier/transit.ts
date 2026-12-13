import { pair, put, ray, seal, type Pen, type Print, type Suite } from './paper'

const milk = '#fff1ce'
const saucer: Print = (b) => {
  const { P, A, G, black, white, stroke, fill, disk } = b
  const body =
    'M-101 4Q-97 -13 -56 -18C-55 -89 52 -90 54 -18Q95 -13 103 3Q89 31 38 34Q32 58 0 58Q-34 58 -39 33Q-91 22 -101 4Z'
  b.at(0, 3, () => stroke(body, black, 12))
  stroke(body, milk, 8)
  fill(body, P)
  stroke('M-35 29Q0 78 36 29', A, 13)
  seal(b, 'M-102 6Q-86 -25 -1 -21Q89 -23 103 4C76 30 -76 28 -102 6Z', G, black, 4)
  seal(b, 'M-53 -8C-53 -91 50 -91 53 -8Q6 7 -53 -8Z', b.grade(7, -63, 2, -2, white, G, A), black, 4)
  stroke('M-37 -35Q-28 -54 -8 -53M-43 -23L-42 -25', milk, 7)
  disk(21, -31, 10, P)
  disk(24, -35, 3, G)
  for (let i = -2; i <= 2; i++) disk(i * 34, 10 - i * i * 1.6, 5, black)
  stroke('M2 -65L10 -85', black, 4)
  disk(11, -86, 9, black)
  disk(11, -86, 5, A)
  for (const i of [-1, 0, 1])
    b.at(
      i * 21,
      61,
      () => {
        fill('M-4 2L-1 36L5 0Z', i ? A : G)
      },
      -i * 13,
    )
  ray(b, 80, -41, 11, G)
  ray(b, -71, -63, 6, A)
}
const vinyl: Print = (b) => {
  const { A, P, G, black, white, arc, disk, at, stroke, fill } = b
  at(
    0,
    0,
    () => {
      const back = 'M-111 2C-109 -42 89 -48 111 -10Q124 11 86 21L9 18Z'
      seal(b, back, A, black, 4)
      disk(0, 0, 82, black)
      arc(0, 0, 80, milk, 3)
      disk(0, 0, 72, b.grade(0, -74, 2, 66, G, A, A, P))
      for (let j = 0; j < 6; j++) arc(0, 0, 67 - 4 * j, j % 2 ? black : milk, 1.4, 192 + j * 2, 306)
      arc(0, 0, 60, black, 2, 17, 149)
      disk(0, 0, 34, P)
      disk(0, 0, 27, G)
      disk(0, 0, 14, black)
      disk(0, 0, 5, milk)
      const belt = 'M-110 -6C-81 30 89 34 111 -10C116 57 -117 51 -110 -6Z'
      seal(b, belt, milk, black, 4)
      stroke('M-93 10C-13 43 83 21 93 9', G, 4)
      fill('M-71 45Q-50 66 -31 67Q-60 63 -71 45Z', white)
    },
    -20,
  )
  ray(b, 73, -83, 17, G)
  ray(b, 91, -68, 5, milk)
  ray(b, -80, 80, 11, A)
}
const wayfinder: Print = (b) => {
  const { P, G, A, black, stroke, fill, arc, disk } = b
  const shield = 'M-130 0L-69 -66H64L130 0L59 70H-61Z'
  seal(b, shield, milk, black, 6)
  seal(b, 'M-117 0L-63 -56H58L117 0L54 59H-57Z', P, black, 2)
  stroke('M-90 0H91', A, 14)
  stroke('M-78 -15H78M-78 15H78', G, 6)
  disk(0, 0, 49, black)
  arc(0, 0, 47, milk, 4)
  ray(b, 0, 0, 36, G, 57)
  fill('M-37 38L-4 -6L43 -43L7 5Z', A)
  disk(0, 0, 8, milk)
}
const sunset: Print = (b) => {
  const { A, G, P, black, disk, rect, within, fill, arc } = b
  disk(0, 0, 98, black)
  disk(0, 0, 95, milk)
  const ball = 'M-88 0A88 88 0 1 0 88 0A88 88 0 1 0 -88 0Z'
  within(ball, () => {
    fill(ball, b.grade(0, -89, 0, 88, P, A, A, G))
    disk(19, -13, 42, G)
    for (let i = 0; i < 5; i++) rect(-60, -9 + i * 6, 150, 1 + i * 0.55, A)
    fill('M-104 -25Q-64 -32 10 17Q54 47 102 27V100H-103Z', P)
    fill('M-98 41Q-26 40 17 15Q66 -9 103 3V101H-101Z', black)
    fill('M-99 18Q-54 0 -9 33Q-33 18 -93 24ZM-14 31Q42 20 105 63Q67 26 -14 31Z', milk)
    fill('M-96 68Q-45 38 57 63Q-33 30 -96 62Z', A)
    ray(b, -42, -47, 10, milk)
    ray(b, -26, -61, 5, G)
    arc(0, 0, 83, milk, 2, 125, 319)
  })
}
function spectrum(b: Pen, d: string, w: number) {
  const colors = [b.P, b.A, b.G, milk, b.P]
  for (let i = 0; i < 5; i++) b.stroke(d, colors[i], w * (1 - i * 0.202))
}
export const transit: Suite = {
  badges: [saucer, vinyl, wayfinder, sunset],
  side(b) {
    const { A, G, P, black, stroke, fill } = b
    b.disk(174, 113, 81, A)
    b.disk(174, 113, 63, G)
    fill('M-15 145Q135 58 264 151Q338 205 483 179T712 145Q831 107 1035 86V261H-19Z', black)
    const track = 'M-69 124H144Q208 124 262 158Q309 193 388 193H588Q660 193 736 118Q808 46 896 46H1041'
    spectrum(b, track, 48)
    b.fill('M681 184L767 118Q817 80 889 80H1021V227H633Z', P)
    b.stroke('M710 166Q804 89 890 89H1020', G, 7)
    stroke('M3 146Q121 134 191 176L259 204', A, 8)
    put(b, saucer, 239, 100, 0.379, -19)
    put(b, vinyl, 863, 83, 0.72)
    ray(b, 278, 75, 11, P)
    ray(b, 302, 84, 5, A)
    ray(b, 751, 66, 14, A)
    ray(b, 775, 41, 7, G)
    for (let i = 0; i < 5; i++) b.disk(636 - i * 14, 180 + i * 0.9, 4 - i * 0.55, milk)
  },
  hood(b) {
    const { P, A, G } = b
    b.disk(500, 415, 214, P)
    b.arc(500, 415, 199, milk, 3)
    b.arc(500, 415, 187, G, 8, 216, 357)
    b.disk(500, 415, 161, b.grade(395, 236, 465, 514, G, A, P))
    spectrum(b, 'M171 732Q177 512 399 486Q586 460 519 334', 70)
    put(b, saucer, 514, 382, 1.56, -16)
    ray(b, 359, 339, 23, milk)
    ray(b, 623, 490, 14, G)
    put(b, wayfinder, 504, 601, 0.71)
  },
  roof(b) {
    pair(b, () => spectrum(b, 'M143 -38Q121 611 20 1552', 94))
    spectrum(b, 'M356 0V357Q356 476 500 581Q631 683 631 808V1550', 239)
    put(b, vinyl, 500, 713, 2.8)
    ray(b, 692, 478, 47, b.A)
    ray(b, 289, 980, 27, b.G)
  },
  front(b) {
    spectrum(b, 'M89 213H259Q321 213 368 262Q399 303 487 303H936', 66)
    put(b, wayfinder, 510, 305, 0.72)
    put(b, saucer, 761, 270, 0.49, -13)
    ray(b, 323, 309, 13, b.P)
  },
  rear(b) {
    b.fill('M30 177Q282 250 475 250H1051V376H-16Z', b.P)
    spectrum(b, 'M12 210Q158 287 409 287H614Q767 287 811 196T1011 125', 56)
    put(b, sunset, 271, 206, 0.97)
    put(b, vinyl, 729, 227, 0.74)
    ray(b, 385, 202, 14, b.G)
  },
}
