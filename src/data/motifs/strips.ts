import { type Design } from './ink'

export const garland: Design = (b) => {
  const { P, A, G, flash, white, shadow, grade, stroke, fill, at, disk, repeat, outlined, particles } = b
  const stem = 'M0 213C212 213 241 -33 475 102S757 225 1003 32'
  outlined(stem, G, 6)
  stroke('M71 199Q267 34 405 87Q624 206 743 180Q866 160 988 22', P, 3)
  const petal = 'M0 0C-33 -12 -25 -54 -9 -49L0 -38L11 -49Q38 -18 0 0Z'
  const single = () => {
    fill(petal, grade(0, -45, 0, 0, white, flash, A))
    stroke(petal, shadow, 2.6)
    stroke('M0 -2L-6 -24M-3 -7L11 -17', G, 1.6)
  }
  for (let i = 0; i < 7; i++) {
    at(
      81 + i * 136,
      128 + 58 * Math.cos(i * 1.46 + 0.55),
      () => {
        repeat(5, single, i * 17)
        disk(0, 0, 9, G)
        disk(0, 0, 4, shadow)
      },
      i * 29,
      i % 2 ? 1.54 : 1,
    )
  }
  for (let i = 0; i < 18; i++) {
    at(((i * 117) % 937) + 31, i % 2 ? 28 + i * 3 : 232 - i * 4, single, 44 + i * 18, 0.34 + (i % 3) * 0.23)
  }
  particles(32)
}
export const audio: Design = (b) => {
  const { P, A, G, white, black, grade, rect, at, disk, outlined } = b
  const ink = grade(0, 100, 1000, 100, P, A, G, A, P)
  for (let i = 0; i < 91; i++) {
    const height =
      (12 + 42 * Math.abs(Math.sin(i * 0.47)) + 54 * Math.abs(Math.sin(i * 0.927))) *
      Math.sin((i / 91) * Math.PI)
    if (i % 3 === 1) disk(i * 11 + 5, 103 - height, 3, G)
    at(i * 11 + 5, 125, () => {
      rect(-4.5, -height - 1, 9, height * 2 + 2, black)
      rect(-3.5, -height, 7, height * 2, ink)
    })
  }
  outlined(
    'M0 125H147L165 103L176 146L191 61L223 186L254 119L267 125H390L413 97L446 214L485 34L509 193L534 66L571 156L603 125H705L724 146L743 80L774 185L811 60L852 126H1000',
    white,
    3.2,
  )
}

export const hexane: Design = (b) => {
  const { P, A, G, white, black, grade, disk, arc, at, outlined } = b
  const links = [
    [31, 140],
    [149, 49],
    [256, 95],
    [355, 37],
    [456, 95],
    [456, 182],
    [356, 225],
    [256, 175],
    [587, 37],
    [680, 97],
    [788, 49],
    [899, 105],
    [971, 57],
    [900, 191],
    [788, 214],
    [680, 173],
    [583, 216],
  ]
  const d =
    'M31 140L149 49L256 95L355 37L456 95L456 182L356 225L256 175V95 M456 95L587 37L680 97V173L583 216L456 182 M680 97L788 49L899 105L971 57 M899 105V191L788 214L680 173'
  outlined(d, grade(33, 57, 964, 136, P, A, G, A), 9)
  for (const [i, [x, y]] of links.entries())
    at(
      x,
      y,
      () => {
        disk(0, 0, 18, grade(-11, -18, 1, 18, white, i % 2 ? P : A, black))
        arc(0, 0, 19, G, 2)
        disk(-4, -5, 5, white)
      },
      0,
      1.33,
      1,
    )
}

export const paws: Design = (b) => {
  const { P, A, white, shadow, grade, at, fill, disk, stroke } = b
  for (let i = 0; i < 7; i++) {
    at(
      i * 139 + 81,
      i % 2 ? 170 : 84,
      () => {
        const pad = 'M-29 17C-28 1 -8 -26 13 -10Q44 11 34 27Q21 44 0 31Q-43 48 -29 17Z'
        const tint = grade(-2, -53, 4, 45, white, i % 2 ? A : P, shadow)
        fill(pad, tint)
        stroke(pad, shadow, 2.8)
        for (let j = 0; j < 4; j++) {
          at(
            -41 + j * 27,
            j === 0 || j === 3 ? -14 : -36,
            () => {
              disk(0, 0, 13, shadow)
              disk(0, 0, 11, tint)
              disk(-3, -3, 3, white)
            },
            -28 + j * 19,
            1,
            1.36,
          )
        }
      },
      67 + (i % 2) * 42,
      1.28,
      1.02,
    )
  }
}

export const laurel: Design = (b) => {
  const { P, G, white, black, shade, grade, fill, stroke, at, outlined } = b
  const branch = () => {
    outlined('M555 216C265 207 179 165 166 47', G, 5)
    for (let i = 0; i < 10; i++) {
      const a = i * 8.4,
        rad = (a * Math.PI) / 180
      const x = 480 - 312 * Math.sin(rad),
        y = 214 - 150 * (1 - Math.cos(rad))
      const leaf = 'M0 0Q-138 -9 -112 -48Q-27 -45 0 0Z'
      at(
        x,
        y,
        () => {
          fill(leaf, grade(-122, -48, 0, 0, white, G, P, shade))
          stroke(leaf, black, 3.5)
          stroke('M0 0Q-84 -21 -100 -39', G, 1.9)
        },
        a * 0.88 + (i % 2 ? 7 : -13),
        1 - i * 0.037,
        i % 2 ? 1.14 : -0.97,
      )
    }
  }
  branch()
  at(1000, 0, branch, 0, -1, 1)
}
export const silk: Design = (b) => {
  const { P, A, G, white, black, light, grade, fill, stroke, at } = b
  for (let i = 0; i < 4; i++) {
    at(
      0,
      -i * 9,
      () => {
        const d =
          'M-10 205C275 201 254 -40 535 120S779 202 1016 58Q842 339 565 174C236 -31 340 219 -10 218Z'
        fill(d, grade(22, 49, 28, 245, i % 2 ? P : A, G, light, black, P))
        stroke(d, black, 2)
        stroke('M0 209C275 191 250 -33 533 128S763 221 985 91', white, 1.2)
      },
      0,
      1,
      1 - i * 0.036,
    )
  }
}
export const carbon: Design = (b) => {
  const { P, black, shadow, light, grade, rect, at } = b
  rect(0, 0, 1000, 250, black)
  const tile = () => {
    rect(-19, -4, 38, 8, grade(-18, 0, 18, 0, black, shadow, P, light, P, shadow, black))
  }
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 13; j++) {
      at(i * 40 + (j % 2) * 20, j * 21, tile, (i + j) % 2 ? 30 : -30)
    }
}

export const comic: Design = (b) => {
  const { P, A, black, light, grade, disk, fill, at } = b
  for (let i = 0; i < 52; i++) {
    for (let j = 0; j < 12; j++)
      disk(10 + 19 * i + (j % 2) * 9, 13 + j * 20, 9 * (1 - i / 52), j % 2 ? P : black)
  }
  for (let i = 0; i < 11; i++) {
    at(
      20 + ((i * 133) % 510),
      12 + 22 * i,
      () => {
        fill('M-10 7L659 -6L38 -3Z', grade(0, 0, 540, 0, light, A, P, black))
      },
      -1,
      0.42 + (i % 5) * 0.13,
    )
  }
}
export const pixel: Design = (b) => {
  const { P, A, G, light, black, rect } = b
  for (let i = 0; i < 192; i++) {
    const x = (i * 213) % 971
    const y = ((i * 123) % 14) * 17
    if (Math.abs(121 - y) > 83 && i % 4) continue
    rect(x, y, 13 * (1 + (i % 7)), 14, [P, A, G, light, black][i % 5])
  }
}
export const ellipse: Design = (b) => {
  const { G, white, P, A, black, at, arc, disk, grade, sparkle, particles } = b
  for (let i = 0; i < 3; i++)
    at(
      500,
      125,
      () => {
        const tint = grade(110, -84, 421, 45, P, A, white, G)
        arc(0, 0, 427, black, 10)
        arc(0, 0, 427, tint, 7)
      },
      -8 + i * 7,
      1.1 - i * 0.08,
      0.19 - i * 0.015,
    )
  for (let i = 0; i < 9; i++) {
    const x = 102 + i * 98,
      y = 125 + Math.sin(i * 4.32) * 67
    disk(x, y, i % 2 ? 8 : 10, G)
    sparkle(x, y, i % 2 ? 16 : 31, white)
  }
  particles(43)
}

export const afterburn: Design = (b) => {
  const { P, A, G, black, white, grade, fill, stroke, at } = b
  for (let i = 0; i < 4; i++) {
    at(
      121 + i * 117,
      63 + i * 48,
      () => {
        const d =
          'M-108 41Q165 -60 121 11Q167 -22 290 -21L264 -1Q321 -26 483 -17Q405 -15 307 22L338 4Q187 10 137 39L160 17Q-24 26 -108 41Z'
        fill(d, grade(52, -20, 410, 5, A, P, black, P, G))
        stroke(d, black, 3.2)
        stroke('M27 16L93 8L82 22L260 -8', white, 2.4)
      },
      -6,
      0.91 + (i % 2) * 0.16,
      i % 2 ? -1 : 1,
    )
  }
}

export const strada: Design = (b) => {
  const { P, A, G, black, white, grade, fill, stroke, at } = b
  for (let i = 0; i < 3; i++) {
    at(-i * 26, i * 59 + 10, () => {
      const d = 'M57 117L183 40H691L752 4L1006 4L916 55H763L703 90H218L171 117Z'
      fill(d, grade(50, 97, 972, 8, black, [P, A, G][i], i === 2 ? A : P, black))
      stroke(d, black, 3)
      stroke('M212 49H695L752 12H965', white, 2.6)
    })
  }
}
