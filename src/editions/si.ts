import { mix } from '../studio/colors'
import type { Paint } from '../studio/types'
import type { Edition } from './spec'

type Context = CanvasRenderingContext2D
type Ink = string | CanvasGradient

// The scroll, bronze and jade share one mineral palette. Only the seal uses cinnabar.
function brush(c: Context, { base: b, primary: j, accent: g, line: w }: Paint) {
  const ink = mix(b, '#010911', 0.54)
  const deep = mix(b, j, 0.35)
  const mint = mix(j, w, 0.57)
  const bronze = mix(g, '#603318', 0.59)
  const wash = (x: number, y: number, u: number, v: number, ...inks: string[]) => {
    const out = c.createLinearGradient(x, y, u, v)
    inks.forEach((color, i) => out.addColorStop(i / (inks.length - 1), color))
    return out
  }
  const fill = (d: string, color: Ink) => {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  const line = (d: string, color: Ink, width: number) => {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke(new Path2D(d))
  }
  const ring = (x: number, y: number, r: number, color: Ink, width = 0) => {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    if (width) {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  return { b, j, g, w, ink, deep, mint, bronze, wash, fill, line, ring }
}

function paired(c: Context, draw: () => void) {
  for (const dir of [1, -1]) {
    c.save()
    c.translate(500, 0)
    c.scale(dir, 1)
    draw()
    c.restore()
  }
}

// A pale pool of light between the two arms of a scaled dragon. The moon
// shines through the translucent wisps of mist on the front door.
function tide(c: Context, p: Paint) {
  const { b, j, g, w, ink, deep, mint, bronze, wash, fill, line, ring } = brush(c, p)
  const gold = wash(200, 214, 826, 14, bronze, g, w, g, bronze, g, w)
  c.fillStyle = wash(0, 22, 0, 203, deep, mint, w, mint, j, deep)
  c.fillRect(0, 0, 1000, 250)
  const sun = c.createRadialGradient(531, 101, 27, 528, 98, 184)
  sun.addColorStop(0, '#fffae8')
  sun.addColorStop(0.58, mix(w, g, 0.22))
  sun.addColorStop(1, mint)
  ring(530, 92, 170, sun)
  ring(530, 92, 159, gold, 3.4)
  ring(530, 92, 151, bronze, 0.7)
  for (let k = -11; k <= 10; k++) {
    c.save()
    c.translate(530, 92)
    c.rotate((k * Math.PI) / 18)
    line('M-11 -149H-6L0 -144L6 -149H11', g, 1.8)
    c.restore()
  }
  const tidePath = 'M178 255V-1H492Q390 57 459 139Q330 84 269 256Z M681 252Q778 56 609 -4H990V262Z'
  c.save()
  c.clip(new Path2D(tidePath))
  c.fillStyle = wash(0, 0, 0, 211, b, deep, j, deep, b, ink)
  c.fillRect(0, 0, 1000, 250)
  // Alternating rows of gilded scales follow the turn of the spine.
  for (const [x, y, angle] of [
    [355, 63, -0.6],
    [716, 68, 0.71],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    for (let row = -4; row <= 4; row++) {
      for (let i = -4; i <= 4; i++) {
        c.save()
        c.translate(36 * i + (row % 2) * 18, 20 * row)
        fill('M-18 -3Q-17 13 0 19Q17 13 18 -3Q0 -18 -18 -3Z', wash(0, -4, 0, 20, b, deep, j))
        line('M-18 -3Q-17 13 0 19Q17 13 18 -3', (i + row) % 3 ? mint : g, 1.45)
        line('M-12 0Q-9 10 0 13Q9 10 12 0', deep, 1.1)
        if ((i + row) % 3 === 0) fill('M-3 3L0 0L3 3L0 9Z', g)
        c.restore()
      }
    }
    c.restore()
  }
  c.restore()
  line(tidePath, gold, 3.5)
  line('M521 -10Q409 49 469 136M599 -1Q746 41 679 225', j, 2)
  // Gilt cloud trails frame the small painted dragon below the front grip.
  line('M413 161Q419 98 480 95C501 93 517 78 532 68M429 159Q442 160 465 151', g, 1.7)
  fill('M432 151Q469 121 485 130Q470 125 432 151Z M479 102Q511 102 534 69Q519 92 479 102Z', g)
  line('M430 114Q441 100 477 99Q517 91 532 72', bronze, 0.7)
  for (const [x, y, r] of [
    [433, 120, 4],
    [443, 115, 1.8],
    [451, 100, 2.5],
    [530, 82, 3.5],
    [538, 77, 1.7],
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(r, r)
    fill('M-1 0L-.2 -.3L0 -1.5L.2 -.3L1 0L.2 .3L0 1.5L-.2 .3Z', bronze)
    ring(0, 0, 0.32, w)
    c.restore()
  }
  fill('M281 161Q379 75 500 169C395 113 346 140 281 161Z', gold)
  line('M263 166Q364 73 466 144L491 158', w, 1.5)
}

// Layered ink washes. The distant ridges sit above the wheel arches.
function landscape(c: Context, p: Paint) {
  const { b, j, g, w, ink, deep, mint, wash, fill, line } = brush(c, p)
  // A tapering brush edge preserves the peaks above the front wheel
  // while leaving the centre of the doors clear for the original painting.
  const edge = 'M338 -8Q270 51 251 104L259 96 232 143 263 125 237 170 293 202 348 253'
  c.save()
  c.clip(new Path2D(edge + 'H-10V-8Z M700 262L735 119 827 77 920 53 1010 43V262Z'))
  c.fillStyle = wash(0, 9, 0, 205, b, deep, j, b, ink)
  c.fillRect(0, 0, 1000, 250)
  const ridge =
    'M-10 120L30 76 48 82 62 57 89 93 105 88 126 61 159 80 186 65 195 70 231 43 267 86 288 63 326 73 341 57 390 89 432 61 464 66 511 30 543 77 609 37 666 86 804 17 842 58 872 32 891 49 933 14 1010 70'
  fill(ridge + 'V270H-10Z', wash(0, 38, 0, 169, deep, mint, w, j))
  line(ridge, mint, 0.95)
  const summit =
    'M-10 144L79 97 91 111 123 93 128 96 147 84 149 87 154 87 163 90 169 82 177 82 185 72 188 77 194 77 199 86 203 87 218 82 220 78 227 76 235 85 241 85 248 98 255 103 270 83 277 89 288 79 293 70 305 80 309 79 328 106 335 105 408 90 477 119 514 94 556 122 698 85 743 97 788 73 803 85 815 66 824 75 855 53 885 87 912 69 963 97 1010 62'
  fill(summit + 'V260H-10Z', wash(0, 68, 0, 145, j, deep, ink, b))
  line(summit, g, 1.3)
  fill(
    'M185 74L177 88 180 84 160 107 188 88 204 112Z M226 78L218 95 215 93 205 106 231 89 243 109Z M292 72L245 132 279 113 279 120 290 86 291 98Z M855 55L833 99 857 74 884 97Z',
    wash(0, 67, 0, 121, mint, j, deep),
  )
  // Fine, converging mineral strata along the mountain silhouettes.
  for (const [x, y, s] of [
    [98, 100, 0.7],
    [185, 76, 0.86],
    [227, 80, 1.24],
    [292, 75, 1.3],
    [855, 56, 1.65],
    [913, 73, 1],
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    for (let i = 0; i < 7; i++)
      line(`M${i * 2} ${i * 3}l-9 13 -6 2 -7 8 -8 1 -12 6`, i === 2 ? g : mint, i === 2 ? 0.9 : 0.45)
    c.restore()
  }
  fill(
    'M0 174L63 127 74 134 98 113 114 121 130 104 142 119 172 111 215 136 271 110 321 148 357 138 410 150 882 106 903 111 948 89 1010 93V260H0Z',
    ink,
  )
  line(
    'M0 176L63 129 74 136 98 115 114 123 130 106 142 121 172 113 215 138 271 112 321 150M882 108L903 113 948 91 1010 95',
    mint,
    0.8,
  )
  // Two long azurite brush marks above the horizon.
  fill('M5 135Q143 30 348 67Q150 49 17 137L63 103Z M125 76Q228 35 412 50L288 47 303 45Q215 43 125 76', j)
  line('M17 128Q142 38 301 60M157 63Q257 36 449 52', g, 1.3)
  line('M43 114Q136 49 224 61', w, 1)
  fill('M89 108Q208 83 252 100Q180 95 155 102L189 101Z M194 115Q302 68 336 92Q285 79 219 114L242 106Z', w)
  line('M157 94Q211 83 252 95M264 88Q298 65 322 81', g, 0.8)
  c.restore()
  fill(
    'M368 -15Q306 24 254 112L270 98 242 143Q275 126 304 57L286 84Q319 18 368 -15Z',
    wash(250, 114, 343, 19, deep, j, b),
  )
  line('M249 134Q278 66 332 7M273 97Q303 31 354 -9', g, 1.3)
  line('M256 112Q281 49 345 0', w, 1.3)
}

// The river runs in front of the illustration, but only crosses the hem.
function river(c: Context, p: Paint) {
  const { b, j, g, w, ink, deep, mint, bronze, wash, fill, line, ring } = brush(c, p)
  const foil = wash(0, 0, 927, 0, g, w, bronze, g, w, g, bronze, g, w)
  // Fold the edge of the wash into the painted C-pillar.
  fill('M634 -27H1005V85C906 38 852 98 761 54Q719 33 659 35Z', wash(731, 5, 945, 27, j, deep, ink))
  fill('M673 28Q708 12 805 48Q785 36 744 29Q886 66 984 51Q872 78 761 42Q704 21 673 28Z', mint)
  line('M662 34Q710 19 783 53T983 59', foil, 2)
  line('M693 19Q734 11 812 41T985 46', foil, 1.2)
  fill('M201 96Q288 35 438 -12L205 -26C251 13 248 59 201 96Z', wash(260, 65, 376, 10, deep, ink, deep))
  line('M235 79Q292 38 411 -3M238 87Q331 29 438 -3', foil, 2)
  line('M210 83Q288 26 410 -8', mint, 1)
  const crest =
    'M-20 184C62 155 110 75 202 113S313 216 456 180Q499 173 552 157C428 226 318 234 218 149S58 173 -20 213Z'
  fill(crest, wash(0, 110, 0, 203, mint, j, deep, ink))
  line('M-10 185C62 155 110 75 202 113S313 216 456 180Q499 173 552 157', foil, 2.1)
  fill('M24 207Q162 31 295 153L260 129 294 163Q159 50 24 207Z', w)
  fill(
    'M481 214C793 225 641 24 964 58L941 60 1010 64V260H699Q703 142 783 94C688 154 705 241 481 214Z',
    wash(743, 42, 800, 188, w, j, deep, b, ink),
  )
  line('M481 214C793 225 641 24 964 58L1005 66', foil, 3)
  fill(
    'M674 179Q740 66 829 74L805 76 855 80Q749 71 674 179Z M738 107Q860 35 982 114L949 101 980 121Q860 49 738 107Z',
    mint,
  )
  fill('M744 116Q862 45 954 127L911 103Q973 156 978 174Q915 112 853 111L887 110Q854 86 744 116', deep)
  for (let i = 0; i < 7; i++) {
    c.save()
    c.translate(0, i * 3.9)
    line('M512 212C794 227 665 -11 1005 123', i === 2 ? g : j, i === 2 ? 1.7 : 0.75)
    line('M-21 180Q102 64 201 114C291 159 328 237 531 164', i === 2 ? g : deep, i === 2 ? 1.6 : 0.8)
    c.restore()
  }
  // Carved cloud volutes at opposite ends of the scroll.
  for (const [x, y, s] of [
    [285, 135, 0.7],
    [888, 143, -1.06],
    [75, 159, 0.67],
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(s, Math.abs(s))
    fill('M-98 40C-46 42 -57 2 -27 0C-23 -38 27 -29 24 1C49 2 50 34 22 34H-67Z', b)
    line(
      'M-91 39C-31 34 -59 -2 -21 4C-22 -31 24 -28 21 0C20 21 -10 19 -9 2C-8 -12 11 -8 6 5M21 1C43 -4 51 23 28 26H-2C-31 26 -28 45 -68 45',
      g,
      2.4,
    )
    line(
      'M-74 33C-39 28 -64 -8 -28 -4C-25 -36 26 -34 27 -4Q46 -4 51 13M-40 29C-28 29 -25 19 -9 19H23Q37 20 31 11',
      mint,
      1.6,
    )
    ring(5, 4, 3, g)
    c.restore()
  }
  // Dark rocker and a continuous bronze key fret.
  fill(
    'M-10 226C105 159 171 185 299 202S584 240 751 179Q864 202 1010 152V260H-10Z',
    wash(0, 185, 0, 242, j, deep, ink, b),
  )
  line('M-10 222C105 155 171 181 299 198S584 236 751 175Q864 198 1010 148', foil, 2.7)
  line('M0 218H1000M0 212H1000', foil, 0.9)
  for (let k = 0; k < 100; k++) line(`M${k * 10} 217v-4h7v2h-4m-2 2h8v-4`, g, 0.75)
}

// Jade bi, with four bronze bridges and minute engravings outside the lettering.
function moon(c: Context, p: Paint) {
  const { j, g, w, ink, deep, mint, bronze, wash, fill, line, ring } = brush(c, p)
  const gold = wash(100, 0, 900, 900, bronze, g, w, g, bronze, g, w)
  ring(500, 500, 458, ink)
  ring(500, 500, 439, wash(0, 0, 325, 953, deep, j, deep, ink))
  ring(500, 500, 433, gold, 11)
  ring(500, 500, 391, gold, 5)
  ring(500, 500, 367, wash(440, 95, 541, 934, mint, w, '#fffdf3', w, mint))
  ring(500, 500, 373, g, 11)
  c.translate(500, 500)
  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24)
    if (i % 12 === 0) {
      fill('M-64 -431L-30 -461 0 -497 30 -461 64 -431 0 -423Z', gold)
      fill('M-19 -453L0 -479 19 -453 0 -442Z', deep)
      line('M-33 -371L-13 -396V-417H13V-396L33 -371', gold, 8)
    } else if (i % 3 === 0) {
      fill('M-15 -413L0 -426 15 -413 0 -399Z', g)
      line('M-25 -460L0 -467 25 -460', mint, 4)
    } else {
      line('M-20 -398V-422H16V-408H-6', gold, 5)
    }
  }
}

// A hand-cut SI chop in positive and negative relief. Its own layer prevents
// horizontal reflection from reversing the lettering on the starboard door.
function seal(c: Context, p: Paint) {
  const { g, w, wash, fill, line } = brush(c, p)
  const border =
    'M47 46L241 31 266 44 301 37 666 41 741 25 961 51 951 246 969 392 951 816 944 851 967 1075 718 1094 602 1081 322 1086 46 1075 31 693 47 623 27 270Z'
  fill(border, wash(0, 0, 940, 1010, '#fb572f', '#be1e0f', '#ec3922', '#a41208'))
  line(border, g, 23)
  line('M110 122L887 102 887 1004 119 1010Z', w, 23)
  fill(
    'M555 251Q474 171 368 188Q175 202 177 394Q176 538 327 600C439 646 458 689 413 760Q355 839 198 705L164 845Q301 959 425 899C582 832 624 595 411 493Q257 425 326 338Q383 279 523 379Z',
    w,
  )
  fill(
    'M591 212L824 208 825 301 765 311 766 786 825 796 823 893 589 894 592 802 648 790 647 311 592 304Z',
    w,
  )
  fill(
    'M31 270L92 258 76 321 38 318 M677 1081L706 1032 752 1079 M359 289L364 285 375 319 M920 720L960 649 946 752',
    '#921714',
  )
  line('M175 947L824 942', g, 9)
}

// Front-facing dragon cast like a Chinese bronze mask. The horns reach up
// either side of the windscreen. Eyes, pearl and snout stay inside the hood.
function dragon(c: Context, p: Paint) {
  const { b, j, g, w, ink, deep, mint, bronze, wash, fill, line, ring } = brush(c, p)
  c.fillStyle = wash(0, 158, 0, 733, b, deep, j, deep, b, ink)
  c.fillRect(0, 0, 1000, 750)
  const rim = wash(0, 232, 0, 634, bronze, g, w, g, bronze, g, w)
  ring(500, 446, 194, ink)
  ring(500, 446, 188, wash(418, 291, 495, 624, g, w, mint, j))
  ring(500, 446, 197, rim, 7)
  ring(500, 446, 210, g, 2.5)
  // Broken gold and jade scales run outwards from the cold metal eye.
  for (let i = 0; i < 72; i++) {
    c.save()
    c.translate(500, 446)
    c.rotate((i * Math.PI) / 36)
    if (i % 6 === 0) fill('M-5 -202L0 -225 5 -202 0 -194Z', g)
    else line('M-4 -207V-201H4V-207', i % 2 ? mint : g, 2.2)
    c.restore()
  }
  paired(c, () => {
    fill('M171 199Q218 266 310 221L290 248Q245 288 170 219Z', wash(176, 219, 286, 247, deep, mint, j))
    line('M106 246C221 203 293 277 332 231M216 192Q314 268 370 132', w, 3)
    line('M212 505Q272 431 297 333M148 509Q226 502 254 427', g, 3)
    for (let i = 0; i < 9; i++) {
      c.save()
      const t = i / 8
      c.translate(304 - 89 * t * t, 273 + 211 * t)
      c.rotate(t * 0.85)
      line('M-11 -9Q6 -6 18 -18Q15 2 0 12Z', i % 3 === 0 ? w : g, 3)
      c.restore()
    }
  })

  paired(c, () => {
    const foil = wash(0, 285, 116, 570, bronze, g, w, g, bronze, g, w)
    const jade = wash(0, 300, 64, 512, deep, j, mint, j, deep)
    // Running clouds and the eaves around the mask.
    fill('M383 103Q408 309 160 691L243 688Q464 367 430 208Z', ink)
    fill('M358 149Q377 389 117 647Q294 502 332 381L307 470Q402 269 358 149Z', w)
    line('M350 140C367 362 258 486 103 656 M399 104Q405 416 146 730', rim, 8)
    line('M325 194Q335 324 262 410M437 114Q442 435 146 739', g, 3)
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(i * 8, -i * 7)
      line(
        'M164 473C231 467 285 395 251 372C219 349 193 389 206 406Q227 432 238 397',
        i === 0 ? g : mint,
        i === 0 ? 6 : 2,
      )
      c.restore()
    }
    // Branching antlers and split temple fins.
    const horn = 'M50 368L94 305 175 284 200 213 228 270 302 169 267 291 242 285 188 337 133 332 103 399Z'
    fill(horn, ink)
    line(horn, rim, 7)
    fill(
      'M66 366L106 317 186 294 201 242 207 302 136 323 119 319 94 379Z M205 303L282 213 254 274 244 267Z',
      foil,
    )
    fill('M80 349L124 353 186 328 233 324 297 286 252 362 193 405 80 449Z', ink)
    line('M108 355L206 345 268 315 215 376 130 401', g, 6)
    fill('M125 364L211 353 180 381 103 392Z', jade)
    // Raised brow, gold eyelid and bright mineral eye.
    const cheek = 'M-2 291L46 336 89 319 126 363 194 379 160 455 208 434 178 486 113 520 90 576 28 615H-2Z'
    fill(cheek, ink)
    line('M0 291L46 336 89 319 126 363 194 379 160 455 208 434 178 486 113 520 90 576 28 615H0', foil, 6)
    fill('M0 304L28 346 72 368 35 408 20 476 0 486Z', jade)
    fill('M37 368L86 337 129 379 179 392 119 407 94 387 132 392 84 356Z', foil)
    fill('M24 465L61 403 111 409 176 388 146 421 78 440Z', foil)
    fill('M43 462L79 446 153 426 122 472 74 477Z', w)
    fill('M61 461L85 451 137 437 113 467 81 471Z', mint)
    fill('M85 443L108 438 103 461 93 473Z', ink)
    ring(108, 451, 5, w)
    line('M51 476L104 492 156 469 114 506 89 501 95 520', foil, 6)
    fill('M148 486L224 457 168 507 137 510 115 545Z', jade)
    // Whiskers spiral back towards the front fenders.
    line('M56 539Q161 590 241 491Q105 623 245 631', ink, 16)
    line('M56 539Q161 590 241 491Q105 623 245 631', foil, 6)
    fill('M37 601L98 560 165 557Q118 598 96 613L100 596Q69 626 11 634Z', deep)
    line('M18 620Q123 579 162 570', rim, 5)
    // Snout, flared nostrils and teeth.
    fill('M-1 483L38 462 62 505 97 524 79 565 57 559 34 583H-1Z', foil)
    fill('M-1 502L35 487 57 519 84 530 71 550 54 544 23 566H-1Z', deep)
    fill('M0 554L17 525 50 530 29 545 27 537Z', ink)
    fill('M57 563L82 573 56 604Z', w)
    line('M-1 590L24 590 43 577M-1 658L32 641 103 641 139 617', rim, 4)
    line('M0 679L32 658 113 658 158 623', mint, 3)
  })
  fill('M500 289L538 348 500 437 462 348Z', ink)
  line('M500 289L538 348 500 437 462 348Z', rim, 6)
  fill('M500 309L523 352 500 411 477 352Z', wash(480, 329, 519, 390, w, mint, j, deep))
  fill('M500 323L511 347 500 372 489 347Z', w)
  fill('M500 381L503 478 497 478Z', g)
  fill('M476 605L500 620 524 605 500 648Z', g)
}

function guard(c: Context, p: Paint, rear = false) {
  const { b, j, g, w, ink, deep, mint, bronze, wash, fill, line, ring } = brush(c, p)
  c.fillStyle = wash(0, 65, 0, 456, ink, b, deep, b, ink)
  c.fillRect(0, 0, 1000, 500)
  paired(c, () => {
    const foil = wash(52, 197, 362, 381, bronze, g, w, bronze, g, w)
    fill(
      'M69 346Q255 310 325 70L506 10V501H230Q403 301 417 161L317 271Q288 326 69 346',
      wash(310, 94, 371, 397, b, j, mint, j, deep),
    )
    fill('M155 329Q340 289 376 148L363 229 467 126 394 280 343 290Q260 406 123 384Q238 377 290 304Z', ink)
    line('M31 349Q275 329 329 63M125 385Q351 385 420 163L475 84', foil, 8)
    line('M10 358Q292 329 335 63M116 399Q316 412 375 258L402 221', mint, 3)
    line('M235 421L308 417 375 360 451 359 478 317 M47 50H226L273 99 382 97 450 44', foil, 7)
    fill('M341 255L366 208 332 223 304 264Z', g)
    if (rear) {
      // Twin bronze cloud medallions flank the lower edge of the plate.
      line('M42 79H195L274 131Q278 159 241 204L170 237H67M56 250H167L244 216', foil, 3.5)
      fill('M159 230L213 167 216 189 232 164 220 202Z M280 146L286 108 309 85 296 153 261 191Z', j)
      line('M180 212L220 166 220 182 261 134M272 193Q312 137 295 121', mint, 2)
      fill(
        'M17 292Q108 328 213 212C234 194 289 221 244 268Q157 359 17 292Z',
        wash(33, 306, 192, 272, deep, j, b),
      )
      line('M6 302Q171 327 220 242Q246 207 277 229M8 317Q153 367 253 262', foil, 5)
      ring(283, 244, 48, ink)
      ring(283, 244, 43, foil, 6)
      ring(283, 244, 35, deep, 4)
      line('M254 257H282V236H301V248H294M262 246V224H311V261H294', g, 6)
      line('M199 282L206 284 211 290 203 297 195 290Z M177 295L180 299 178 304 174 300Z', w, 3)
      line('M0 339H111L204 301M0 29H158L213 13H351', foil, 4)
    } else {
      // The painted nose is only 100 design units tall on the original Model 3.
      // The pearl and whiskers stay above the air inlet.
      fill('M-1 261L48 243 101 249 204 227 252 249 342 183 266 273 136 311 57 286 -1 319Z', ink)
      fill('M19 273Q118 225 213 246L164 253Q71 266 19 289Z', wash(38, 280, 220, 251, deep, j, mint))
      fill('M51 286L109 270 157 262 131 280 89 287Z M186 259L229 252 274 239 250 258 201 277Z', foil)
      line(
        'M4 304C149 345 301 220 277 268C274 284 249 279 264 268M27 265L65 242 155 235 204 224',
        foil,
        5.5,
      )
      line('M26 317Q113 342 246 285M139 306Q222 313 307 265', mint, 3)
      line('M0 406H155L219 392 263 403 310 395', g, 4)
    }
    fill('M0 324L66 318 20 335Z', deep)
  })
  const y = rear ? 292 : 272
  const metal = wash(466, y, 536, y, bronze, g, w, g, bronze)
  c.translate(500, y)
  fill('M-58 0L0 -32 58 0 0 36Z', ink)
  line('M-58 0L0 -32 58 0 0 36Z', metal, 4)
  fill('M-36 0L0 -22 36 0 0 24Z', metal)
  fill('M-20 0L0 -15 20 0 0 16Z', deep)
  fill('M-9 0L0 -10 9 0 0 10Z', w)
}

// A coiling dragon chases a jade pearl on a solid roof. The paired inlaid
// tracks stay in the narrow metal gutters on panoramic glass models.
function silk(c: Context, p: Paint) {
  const { b, g, w, ink, deep, j, mint, bronze, wash, fill, line, ring } = brush(c, p)
  const foil = wash(260, 462, 699, 996, bronze, g, w, g, bronze, g, w)
  c.fillStyle = wash(0, 0, 0, 1500, deep, b, ink, b, deep)
  c.fillRect(0, 0, 1000, 1500)
  ring(500, 753, 306, deep)
  ring(500, 753, 298, ink)
  ring(500, 753, 286, foil, 5)
  ring(500, 753, 255, wash(380, 514, 551, 1001, mint, w, '#e9cfad', w, j))
  ring(500, 753, 249, foil, 6)
  for (let i = 0; i < 7; i++) {
    c.save()
    c.translate(500, 753)
    c.rotate((i * (2 * Math.PI)) / 7)
    ring(0, 270, 9, g)
    ring(0, 270, 4, w)
    line('M20 269Q91 269 151 224M92 259L113 263 134 248', g, 3)
    c.restore()
  }
  // The long spine rolls into the crescent behind the dragon's jaw.
  const spine =
    'M598 527C846 632 752 997 505 980C245 965 207 691 409 615L490 707C302 745 396 938 565 898Q771 828 598 527Z'
  fill(spine, wash(278, 609, 507, 967, deep, j, mint, deep, ink))
  line(spine, b, 8)
  line('M600 538C855 739 644 1065 394 927Q190 804 440 633', foil, 8)
  line('M622 574C815 779 605 1021 403 919Q200 809 425 645', g, 3)
  for (let i = 0; i < 15; i++) {
    c.save()
    c.translate(515, 753)
    c.rotate(-0.26 + i * 0.225)
    line('M155 -17L191 0 157 17M170 -16L194 -5', g, 3)
    c.restore()
  }
  // Profile in a single silhouette, with deliberate breaks for the antlers.
  fill(
    'M273 613L399 643 321 551 456 618 443 523 479 599 536 604 576 677 650 687 616 740 540 724 493 756 605 787 539 806 441 782 383 836 395 773 307 812 349 724 287 708 362 680Z',
    ink,
  )
  line(
    'M273 613L399 643 321 551 456 618 443 523 479 599 536 604 576 677 650 687 616 740 540 724 493 756 605 787 539 806 441 782 383 836 395 773 307 812 349 724 287 708 362 680Z',
    foil,
    6,
  )
  fill(
    'M321 633L432 662 360 585 483 645 461 579 496 620 525 622 539 657 472 632 512 682 422 652 385 679Z',
    foil,
  )
  fill('M334 781L408 692 443 715 387 753 436 696 463 726 493 691 541 701 485 735 446 765 398 756Z', j)
  fill('M453 661L541 681 516 701 482 693Z M572 700L633 693 612 714 581 713Z', w)
  fill('M487 668L513 676 510 694Z', deep)
  fill('M501 766L566 790 525 793 493 782Z', g)
  line('M584 720Q649 830 530 851T399 810 M478 605C372 482 277 612 256 547', ink, 10)
  line('M584 720Q649 830 530 851T399 810 M478 605C372 482 277 612 256 547', foil, 4)
  ring(665, 756, 34, ink)
  ring(665, 756, 30, foil, 5)
  ring(665, 756, 24, wash(647, 731, 683, 771, w, mint, j, deep))
  ring(657, 749, 6, w)
  paired(c, () => {
    fill('M346 0H500V1500H395Z', wash(0, 0, 0, 1500, j, deep, ink, deep, j))
    const rail = (y: number) => 367 + (y - 150) ** 2 * 0.00005
    for (const dx of [-30, -9, 0, 9, 31]) {
      const track = Array.from(
        { length: 31 },
        (_, i) => (i ? 'L' : 'M') + (rail(i * 50) + dx) + ' ' + i * 50,
      ).join('')
      line(track, dx === 0 ? j : Math.abs(dx) < 10 ? g : mint, dx === 0 ? 12 : 4)
    }
    for (const y of [140, 430, 720, 1010, 1300]) {
      c.save()
      c.translate(rail(y), y)
      c.rotate(-Math.atan((y - 150) * 0.0001))
      fill('M-17 0L0 -82 17 0 0 82Z', g)
      fill('M-11 0L0 -59 11 0 0 59Z', deep)
      fill('M-6 0L0 -31 6 0 0 31Z', w)
      c.restore()
    }
    line('M0 231L241 143 319 222 324 475 214 530 M0 1258L225 1310 312 1264 338 1076 214 991', foil, 5)
    line('M0 252L237 165 302 230 307 468 203 525M0 1235L221 1294 295 1252 322 1081 198 1004', j, 5)
  })
}

const portrait = { x: 0.564513, y: 0.61976, width: 0.297, rotation: -3.5 }

export default {
  name: '山海留名',
  paint: {
    base: '#092535',
    primary: '#008d87',
    accent: '#f2be68',
    line: '#effae8',
    coat: 0.79,
    metal: 0.35,
    finish: 'gloss',
  },
  wheels: { style: 'split', color: '#ad8c63', finish: 'polished' },
  parts: {
    tide: { name: '鳞光映月', ratio: 4, draw: tide },
    range: { name: '千山石青', ratio: 4, draw: landscape },
    river: { name: '云水回纹', ratio: 4, draw: river },
    moon: { name: '嵌金玉璧', ratio: 1, draw: moon },
    seal: { name: '祀 · 白文朱印', ratio: 0.89, draw: seal },
    dragon: { name: '青铜苍龙', ratio: 4 / 3, draw: dragon },
    guard: { name: '兽面流云', ratio: 2, draw: guard },
    thunder: { name: '金箔云雷纹', ratio: 2, draw: (c, p) => guard(c, p, true) },
    silk: { name: '七曜游龙', ratio: 2 / 3, draw: silk },
  },
  layers: [
    { part: 'tide', x: 0.5, y: 0.5, width: 1 },
    // Keep the eyes at (.610, .554), with both horns just under the beltline.
    { main: true, ...portrait },
    { part: 'range', x: 0.5, y: 0.5, width: 1 },
    { part: 'river', x: 0.5, y: 0.5, width: 1 },
    { part: 'moon', x: 0.356, y: 0.548, width: 0.099, slot: 'title-moon' },
    {
      text: '祀',
      x: 0.357,
      y: 0.556,
      width: 0.0616,
      ratio: 1.015,
      font: 'serif',
      color: '#092431',
      outline: 1,
      stroke: '#092431',
      slot: 'title',
    },
    { part: 'seal', x: 0.401, y: 0.646, width: 0.0289, rotation: 5, readable: true, slot: 'title-seal' },
    { part: 'dragon', face: 'hood', x: 0.5, y: 0.5, width: 1 },
    { part: 'guard', face: 'front', x: 0.5, y: 0.5, width: 1 },
    { part: 'thunder', face: 'rear', x: 0.5, y: 0.5, width: 1 },
    { part: 'silk', face: 'roof', x: 0.5, y: 0.5, width: 1 },
  ],
} satisfies Edition
