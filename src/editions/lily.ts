import { mix } from '../studio/colors'
import type { Paint } from '../studio/types'
import type { Edition } from './spec'

type Ctx = CanvasRenderingContext2D
type Pigment = string | CanvasGradient

// The silk, flowers, fine metallic piping and perfume all use the project palette.
function tools(c: Ctx, { base, primary, accent, line }: Paint) {
  const black = mix(primary, '#080716', 0.64)
  const iris = mix(primary, accent, 0.5)
  const pearl = mix(base, '#fffcff', 0.8)
  const lilac = mix(accent, pearl, 0.58)
  const gold = mix(line, '#fff6cc', 0.52)
  const bronze = mix(line, black, 0.44)
  const grad = (x: number, y: number, u: number, v: number, ...colors: string[]) => {
    const g = c.createLinearGradient(x, y, u, v)
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    return g
  }
  const foil = (x: number, y: number, u: number, v: number) =>
    grad(x, y, u, v, bronze, gold, line, bronze, '#fff4ce', line, gold, bronze)
  const fill = (d: string, color: Pigment) => {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  const trace = (d: string, color: Pigment, size: number) => {
    c.strokeStyle = color
    c.lineWidth = size
    c.stroke(new Path2D(d))
  }
  const gem = (x: number, y: number, size: number, color: Pigment, tilt = 0, ratio = 1) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, size * ratio, size, tilt, 0, Math.PI * 2)
    c.fill()
  }
  return { black, iris, pearl, lilac, gold, bronze, grad, foil, fill, trace, gem }
}

function reflect(c: Ctx, half: () => void) {
  c.save()
  half()
  c.restore()
  c.save()
  c.translate(1000, 0)
  c.scale(-1, 1)
  half()
  c.restore()
}

// Broad folds of satin. One crest follows the front arch, the next cradles the portrait.
function silk(c: Ctx, p: Paint) {
  const { black, iris, pearl, lilac, grad, foil, fill, trace } = tools(c, p)
  const { primary, accent, line } = p
  // The front bumper projection changes direction below the reflector.
  // Stop at a pinched point before the seam, leaving an ivory margin.
  c.clip(new Path2D('M56 0H1000V250H48 Q94 186 83 158 Q58 197 21 209 Q60 168 75 120 Q87 89 185 59Z'))
  const edge = foil(10, 134, 577, 35)
  const velvet = grad(340, 58, 384, 208, iris, primary, black, primary, iris)
  const wave =
    'M-5 192 C85 184 78 81 159 80 C211 79 244 124 291 118 C380 106 421 26 564 38 S773 67 904 14 Q947 0 1010 26'
  const field = wave + 'V260 H-5 Z'
  fill(
    'M154 66 C251 55 260 109 349 75 C289 106 244 93 208 81 Q179 68 154 66Z',
    grad(64, 95, 287, 101, iris, accent, lilac, pearl, lilac),
  )
  fill(
    'M211 80 C353 190 442 -69 674 42 Q498 97 394 141Z',
    grad(253, 90, 483, 50, accent, lilac, pearl, accent, iris),
  )
  trace('M183 66 C329 134 385 4 536 21 S836 57 925 2', edge, 1.3)
  trace('M215 65 C330 115 387 0 535 14', line, 0.55)
  fill(field, velvet)
  c.save()
  c.clip(new Path2D(field))
  fill(
    'M-5 114 Q106 244 254 113 Q315 91 351 110 C214 125 271 199 348 185 Q174 278 -5 242Z',
    grad(223, 102, 268, 204, black, accent, primary, black, iris),
  )
  // Woven striations on the high fold. The title sits on the plain, dark inner fold.
  for (let i = 0; i < 11; i++) {
    c.save()
    c.translate(-i * 0.38, i * 1.7)
    trace(wave, mix(lilac, primary, i / 11), 0.42)
    c.restore()
  }
  fill(
    'M38 233 C122 196 165 164 186 119 C253 -16 354 239 598 171 Q838 115 1000 137 V254 H0Z',
    grad(0, 150, 0, 228, primary + '00', black + '55', black),
  )
  fill(
    'M642 134 Q825 -29 1010 -22 V243 Q885 171 714 243Z',
    grad(832, 16, 932, 218, lilac, iris, primary, accent, black),
  )
  c.restore()
  trace(wave, black, 4.2)
  trace(wave, edge, 2.7)
  trace('M13 209 C116 147 80 87 151 85 C205 83 225 126 276 128 C379 133 432 28 549 51', line, 0.9)

  // The trailing strands of perfume run parallel to the scalloped veil.
  const blush = mix(accent, '#ffcae5', 0.59)
  fill(
    'M262 99 C340 137 401 5 556 4 C444 0 366 131 262 99Z',
    grad(266, 108, 502, 10, pearl, blush, accent, lilac),
  )
  fill(
    'M394 86 C479 69 494 17 657 8 C499 4 481 54 394 86Z',
    grad(397, 75, 581, 8, black, iris, accent, blush, pearl),
  )
  trace('M276 107 C383 126 414 8 575 19 C714 27 844 60 972 -4', edge, 0.82)
  trace('M342 125 C451 86 438 42 576 46', lilac, 0.58)
  fill('M208 104 Q275 147 347 120 Q242 172 208 104Z', grad(202, 108, 338, 116, black, accent, blush, pearl))
  fill('M92 121 Q125 35 240 90 Q124 63 92 121Z', grad(92, 121, 234, 75, black, iris, accent, blush))
  trace('M68 144 C126 53 169 63 223 91', edge, 1.25)
}

// The lifted hem runs along the shoulder and around the rear wheel.
function train(c: Ctx, p: Paint) {
  const { black, iris, pearl, lilac, gold, grad, foil, fill, trace, gem } = tools(c, p)
  const { primary, accent, line } = p
  const border = foil(185, 210, 630, 173)
  const arch = foil(650, 154, 932, 136)
  const satin = grad(310, 178, 316, 222, black, iris, accent, lilac, iris, primary)
  const hem = 'M163 240 Q216 146 331 179 C442 211 475 144 562 216 Q616 258 684 186'
  fill(hem + 'L704 256H151Z', satin)
  trace(hem, black, 4.5)
  trace(hem, border, 2.25)
  trace('M212 205 C287 142 340 204 421 189 S513 195 571 230', gold, 0.84)
  fill(
    'M191 179 C286 276 432 134 507 215 C410 173 358 258 191 179Z',
    grad(274, 226, 488, 201, primary, accent, pearl, lilac, iris),
  )
  fill('M238 231 C310 193 397 203 438 193 Q510 171 548 219 C497 163 380 240 238 231Z', black)
  trace('M189 200 C312 259 411 143 529 204', border, 1.75)
  trace('M231 219 C324 237 430 158 509 200', gold, 0.65)

  // The outermost selvage continues beyond the portrait's crop.
  const sweep = 'M578 239 C719 205 704 70 846 105 C965 134 938 208 1015 106'
  fill(sweep + 'V263 H567Z', grad(817, 103, 890, 204, primary, black, iris, primary, black))
  trace(sweep, black, 4.8)
  trace(sweep, arch, 2.55)
  trace('M628 222 C721 179 731 55 863 116 Q940 148 971 214', lilac, 1.4)
  fill(
    'M736 108 C769 78 834 88 874 106 C931 130 941 79 965 76 C934 85 912 109 876 100 Q782 71 736 108Z',
    grad(742, 95, 928, 98, iris, lilac, pearl, accent, black),
  )
  trace('M714 140 C784 29 866 138 947 81 Q974 61 1000 61', arch, 1.65)
  // Taper the rear panel to the same midnight ink at the bumper join.
  fill('M830 27 H1000 V255 H833Z', grad(861, 132, 915, 126, black + '00', black + '55', black))
  const fold = 'M852 237 C854 186 954 159 896 98 C969 153 877 205 852 237Z'
  fill(fold, grad(876, 205, 915, 102, primary, lilac, pearl, accent, primary))
  trace(fold, arch, 1.5)
  trace('M867 238 C871 194 946 186 917 118', line, 0.95)
  fill('M890 209 Q916 151 918 171 Q920 184 890 209Z', arch)
  trace('M869 211 C881 154 915 174 914 136', lilac, 0.9)
  const pocket = 'M681 3 Q754 94 835 79 Q891 74 952 19 L967 -21 H681Z'
  fill(pocket, grad(734, 43, 911, 23, iris, lilac, pearl, pearl, lilac, iris))
  trace('M677 2 Q757 98 837 80 Q890 76 952 19', arch, 2.2)
  trace('M722 28 Q798 105 920 42', primary, 0.85)
  trace('M729 29 Q846 118 925 18', line, 0.88)

  // Bridge the rear handle and the shoulder with a single diaphanous
  // strip. Its inner edge floats over the last fold of the character's veil.
  const veil = 'M674 6 C751 64 746 84 869 73 C767 121 755 80 674 6Z'
  fill(
    'M681 32 L761 42 825 89 Q731 95 681 32Z',
    grad(681, 35, 759, 69, black + '00', iris + 'ce', accent, iris),
  )
  fill(veil, grad(688, 20, 861, 85, black, iris, accent, lilac, pearl, accent, iris))
  trace('M681 11 C742 57 758 91 867 73', arch, 1.18)
  trace('M691 24 C758 86 761 92 829 89', line, 0.58)
  fill(
    'M706 72 C735 96 801 100 855 80 Q767 118 706 72Z',
    grad(706, 75, 855, 89, black, iris, lilac, accent, black),
  )
  trace('M728 90 Q770 102 819 93', arch, 0.96)
  // Pinstriped stems taper around the front fender.
  fill('M23 209 Q69 177 84 138 Q67 186 23 209Z', grad(24, 212, 88, 139, iris, lilac, accent, black))
  trace('M23 209 Q64 178 76 128', line, 2.5)
  trace('M44 211 Q87 178 89 140', gold, 0.95)
  fill('M43 228 Q93 201 92 139 Q98 189 68 243Z', black)
  trace('M44 227 Q91 205 92 154', line, 1.65)
  // A second ribbon slips between the door handle and the raised hem.
  const blush = mix(accent, '#ffc5e1', 0.66)
  fill(
    'M239 218 C352 188 419 227 503 199 Q438 239 239 218Z',
    grad(238, 218, 512, 203, black, iris, accent, blush, lilac, pearl),
  )
  trace('M292 224 C392 192 479 230 538 194', border, 1.5)
  trace('M328 222 Q430 242 562 211', gold, 0.7)
  for (const [x, y, r, a] of [
    [252, 132, 7, -0.45],
    [264, 141, 3, 0.6],
    [317, 106, 4, -0.4],
    [326, 111, 2.6, -0.8],
    [406, 81, 4, -0.3],
    [438, 94, 2.5, -0.55],
    [451, 81, 6, -0.8],
    [721, 125, 5, -0.77],
    [743, 109, 3, -0.58],
  ]) {
    gem(x, y, r * 0.38, pearl, a, 1.7)
    gem(x - r * 0.3, y, r * 0.19, blush, a, 1.62)
  }
}

// Lily's perfume vial has a petal stopper, a dark bow tied at the neck
// and a meniscus that runs across the curved glass, behind the highlights.
function perfume(c: Ctx, p: Paint) {
  const { black, iris, pearl, lilac, gold, foil, grad, fill, trace, gem } = tools(c, p)
  const edge = foil(302, 291, 692, 642)
  const blush = mix(p.accent, '#ffc2e5', 0.67)
  c.lineJoin = 'round'
  reflect(c, () => {
    const tail = 'M497 212 C289 170 259 433 23 407 Q61 440 104 444 L60 520 C298 517 233 257 497 267Z'
    const lining = grad(89, 440, 360, 243, black, iris, p.accent, lilac, iris, black)
    fill(tail, lining)
    trace(tail, black, 8)
    trace(tail, edge, 4)
    trace('M78 509 C257 490 274 231 462 257', edge, 4)
    fill('M57 424 Q186 457 291 288 Q194 479 57 424Z', pearl)
    fill(
      'M290 310 C234 360 265 519 160 567 Q207 560 251 545 L270 600 Q249 421 333 282Z',
      grad(246, 313, 222, 563, black, iris, p.accent, blush, pearl),
    )
    trace('M288 322 C218 489 292 477 165 564', edge, 3)
  })
  const flask =
    'M426 224 C415 304 278 314 273 469 C265 624 376 704 500 704 C624 704 735 624 727 469 C722 314 585 304 574 224Z'
  const belly = grad(274, 423, 712, 519, black, iris, pearl, lilac, p.accent, pearl, lilac, iris, black)
  fill(flask, belly)
  trace(flask, black, 22)
  trace(flask, edge, 10)
  const inset =
    'M446 267 C424 322 303 351 303 478 C303 599 395 674 500 674 C605 674 697 599 697 478 C697 351 576 322 554 267Z'
  fill(inset, grad(495, 285, 508, 673, black, iris, lilac, pearl, blush, iris, black))
  trace(inset, iris, 6)
  c.save()
  c.clip(new Path2D(inset))
  const scent = 'M293 439 C429 367 507 506 708 405 V719 H290Z'
  fill(scent, grad(517, 421, 476, 657, iris, p.accent, lilac, blush, p.accent, iris))
  trace('M293 440 C429 368 507 507 708 406', pearl, 9)
  trace('M297 434 C455 353 474 493 696 412', blush, 5)
  fill('M314 476 C359 678 555 719 675 512 C623 720 330 709 314 476Z', pearl)
  for (const [x, y, r] of [
    [397, 498, 11],
    [413, 463, 5],
    [402, 477, 4],
    [602, 532, 8],
    [622, 523, 5],
    [588, 551, 4],
    [462, 568, 5],
  ]) {
    gem(x, y, r, pearl)
    gem(x + 2, y + 1, r * 0.67, p.accent)
  }
  c.restore()
  // A lily-shaped glint echoes her eyes. The left and right glints are
  // intentionally unequal to keep the body of the flask transparent.
  flower(c, p, 500, 511, 75, -0.06)
  fill('M307 532 Q276 355 463 306 Q352 359 307 532Z', pearl)
  fill('M623 365 Q688 429 655 554 Q744 455 623 365Z', pearl)
  trace('M358 577 Q331 529 343 461', pearl, 10)
  trace('M369 601 Q462 686 576 641', gold, 6)
  gem(377, 407, 43, pearl, 0.65, 0.35)
  gem(414, 367, 10, pearl, 0.65, 0.7)
  gem(623, 556, 24, pearl, 0.42, 0.33)
  gem(500, 698, 109, edge, Math.PI / 2, 0.23)
  gem(500, 697, 98, black, Math.PI / 2, 0.14)
  gem(520, 695, 57, gold, Math.PI / 2, 0.085)
  // Folded silk edged with one line of gold. The naturally flared bow
  // alludes to a butterfly while leaving room to read the glass profile.
  reflect(c, () => {
    const loop =
      'M485 193 C389 135 317 42 99 63 C157 86 153 183 180 208 Q149 248 128 310 C278 255 388 337 486 247Z'
    fill(loop, grad(267, 52, 218, 271, black, iris, p.primary, black, iris, p.accent, black))
    trace(loop, black, 12)
    trace(loop, foil(138, 97, 452, 261), 6)
    fill(
      'M175 96 C239 103 337 126 446 209 Q227 153 175 96Z',
      grad(169, 90, 441, 202, lilac, p.accent, iris, black),
    )
    fill('M211 217 Q264 164 450 224 Q262 221 197 264Z', black)
    trace('M163 277 Q220 230 299 238 Q394 254 435 233', edge, 3.4)
    trace('M151 78 C279 66 379 157 445 185', gold, 2.8)
    fill(
      'M150 73 Q226 115 209 203 Q160 176 150 73Z',
      grad(150, 76, 208, 206, p.primary, iris, lilac, p.accent),
    )
    trace('M455 193 C277 117 267 -11 62 40', edge, 4.8)
    gem(100, 36, 9, gold)
  })
  fill(
    'M437 96 L563 96 L563 195 Q500 233 437 195Z',
    grad(439, 159, 562, 159, iris, pearl, lilac, pearl, black),
  )
  const neck = 'M401 169 Q487 194 599 169 V272 Q510 306 401 272Z'
  fill(neck, grad(401, 191, 595, 221, black, iris, p.primary, black, iris, black))
  trace(neck, edge, 9)
  trace('M403 218 Q500 248 597 218', edge, 5)
  trace('M421 184 V267 Q454 285 491 278 L491 199 Q457 199 421 184Z', pearl, 5)
  for (const y of [203, 248]) gem(554, y, 8, gold)
  flower(c, p, 500, 105, 101, 0.25)
}

// Jewel clasp: the title and its engraved surround are independently movable.
function clasp(c: Ctx, p: Paint) {
  const { black, pearl, gold, foil, fill, trace, gem } = tools(c, p)
  const { line } = p
  // A velvet lining travels with the word when another car's pillars displace
  // the title over the pale silk behind the letterforms. Its sides feather into the original fold.
  const velvet = mix(p.primary, black, 0.7)
  const lining = c.createLinearGradient(0, 0, 1000, 0)
  for (const x of [0, 0.12, 0.88, 1]) lining.addColorStop(x, velvet + (x === 0 || x === 1 ? '00' : 'f6'))
  fill(
    'M0 104 C180 135 248 41 422 70 Q500 84 578 70 C752 41 820 135 1000 104 V431 Q762 382 594 420 Q500 430 406 420 Q238 382 0 431Z',
    lining,
  )
  reflect(c, () => {
    const edge = foil(0, 100, 500, 32)
    trace('M11 104 C180 135 248 41 422 70 C448 74 454 101 431 100 Q410 94 424 84', edge, 6)
    trace('M73 118 C240 105 245 50 410 89', line, 2)
    fill('M10 104 Q98 95 171 87 Q72 122 10 104Z', edge)
    fill('M190 88 Q286 24 391 57 Q303 40 190 88Z', gold)
    fill('M493 119 C482 74 422 90 418 35 C454 63 484 37 493 119Z', edge)
    fill('M493 117 Q482 70 440 56 Q472 73 493 117Z', black)
    trace('M15 432 Q238 382 406 420 Q446 433 471 421', edge, 6)
    fill('M38 434 C246 403 323 428 439 438 C303 408 129 406 38 434Z', gold)
    fill('M493 418 Q462 382 416 391 Q470 418 493 418Z', line)
    gem(425, 86, 8, pearl)
    gem(469, 429, 7, pearl)
  })
  fill('M500 0 Q461 42 500 107 Q539 42 500 0Z', gold)
  fill('M500 13 Q486 62 500 93 Q514 62 500 13Z', black)
  fill('M500 385 L522 414 L500 451 L478 414Z', line)
  gem(500, 414, 16, pearl, 0, 0.48)
}

// A small woven rosette from the lace on Lily's veil. All bearings are
// taken from the uppermost petal, so stamps follow the seam they sit on.
function rosette(c: Ctx, p: Paint, x: number, y: number, r: number, angle = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(r / 48, r / 48)
  const { black, iris, gold, bronze, pearl, foil, gem, fill } = tools(c, p)
  gem(0, 0, 49, foil(0, -48, 22, 41))
  gem(0, 0, 44, black)
  gem(0, 0, 41, iris)
  for (let i = 0; i < 12; i++) {
    gem(0, -28, 12, i % 2 ? bronze : gold, 0.11, 0.51)
    fill('M0 -37 Q-6 -25 1 -18 Q3 -27 0 -37Z', p.primary)
    c.rotate(Math.PI / 6)
  }
  gem(0, 0, 18, black)
  gem(0, 0, 13, p.line)
  gem(-2, -2, 7, pearl)
  c.restore()
}

// The creamy outer tepals unfurl before the shorter, narrower ones. Bend
// each toward the rim and vary the tip to avoid a radial tile silhouette.
function flower(c: Ctx, p: Paint, x: number, y: number, r: number, tilt = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  c.scale(r / 232, r / 232)
  const { black, pearl, lilac, gold, bronze, grad, foil, gem, fill, trace } = tools(c, p)
  const cream = mix(pearl, '#fff3ce', 0.43)
  const pollen = mix(p.line, '#ddbe54', 0.7)
  for (const i of [1, 3, 5, 0, 2, 4]) {
    c.save()
    c.rotate((i * Math.PI) / 3 + 0.07 * Math.cos(i * 4.5))
    c.scale(i % 2 ? 0.79 : 1, i === 1 ? 0.83 : i === 4 ? 0.97 : 0.934)
    const petal =
      'M2 13 C-23 -46 -117 -90 -76 -157 C-61 -186 -40 -185 -15 -235 C82 -222 97 -152 63 -86 Q24 -25 2 13Z'
    fill(petal, grad(31, -228, -20, -6, lilac, pearl, cream, pearl, cream, pollen))
    trace(petal, black, 6.9)
    trace(petal, foil(-77, -210, 45, -35), 3.9)
    fill('M-15 -225 Q31 -183 10 -88 Q66 -157 -15 -225Z', pearl)
    fill('M64 -174 Q55 -119 10 -19 Q89 -96 64 -174Z', lilac)
    fill('M-13 -222 Q-110 -152 -60 -100 Q-69 -157 -13 -222Z', lilac)
    fill('M-9 -203 Q-15 -114 -62 -106 Q-25 -137 -9 -203Z', pearl)
    trace('M0 -19 Q-9 -97 -13 -213', p.line, 2.2)
    trace('M-10 -31 Q-48 -97 -32 -131', lilac, 3)
    trace('M12 -54 Q53 -123 36 -159', p.line, 1.36)
    c.restore()
  }
  for (let i = 0; i < 6; i++) {
    c.save()
    c.rotate((i - 1.8) * 0.48)
    c.scale(1, 0.84 + 0.17 * Math.cos(i * 1.85))
    const stem = 'M-3 16 Q-10 -33 -37 -90'
    trace(stem, bronze, 7.5)
    trace(stem, gold, 4.9)
    gem(-37, -89, 15, black, -1.03, 0.44)
    gem(-37, -89, 13, pollen, -1.03, 0.37)
    c.restore()
  }
  gem(0, 0, 20, pollen)
  gem(2, -3, 13, gold)
  trace('M2 6 Q5 -35 40 -55', bronze, 7)
  trace('M3 9 Q7 -32 39 -54', gold, 4.1)
  gem(42, -55, 10, bronze, 0.8, 0.6)
  c.restore()
}

function boutonniere(c: Ctx, p: Paint) {
  flower(c, p, 500, 500, 485, 0.3)
}

// Hood meridians echo the shape of the glass and taper towards the nose badge.
function diadem(c: Ctx, p: Paint) {
  const { black, iris, pearl, lilac, grad, foil, fill, trace, gem } = tools(c, p)
  const { accent, line } = p
  reflect(c, () => {
    const edge = foil(160, 181, 479, 655)
    // These small returns link the side arch over the painted lips beneath the lamps.
    // Their position was sampled where the fender turns into the hood projection.
    const lip = 'M-8 372 C42 381 74 419 68 463 Q56 524 35 568 Q17 594 -8 595Z'
    fill(lip, grad(53, 467, 35, 537, iris, accent, iris))
    trace(lip, black, 6)
    trace(lip, foil(54, 424, 40, 552), 3.4)
    trace('M7 420 Q67 486 30 550', line, 1.1)
    // A sweep of Lily's veil behind the perfume bottle. The outermost
    // pinstripe exits towards the same painted edge as the fender.
    const stream = 'M91 98 C235 317 236 124 500 306 V390 Q398 381 348 433 C244 496 166 316 91 98Z'
    fill(stream, grad(185, 162, 281, 418, iris, accent, lilac, pearl, p.accent, iris, black))
    trace('M100 125 Q197 210 266 211 Q391 201 491 301', edge, 3.1)
    fill(
      'M184 289 C233 379 313 414 438 332 Q368 413 345 414 C223 444 195 324 184 289Z',
      grad(201, 284, 399, 373, black, p.primary, iris, p.accent, lilac),
    )
    const hem = 'M135 139 C189 298 130 335 244 466 Q347 597 469 657'
    trace(hem, edge, 4.1)
    trace('M164 259 Q165 454 490 653', line, 2.5)
    fill(
      'M178 334 Q219 475 425 618 C246 552 202 430 178 334Z',
      grad(207, 327, 423, 622, black, iris, p.accent, lilac, iris),
    )
    fill('M183 364 Q254 528 389 592 Q232 509 183 364Z', edge)
    const plume =
      'M177 246 C215 374 305 473 455 415 C394 413 363 403 375 395 Q339 380 338 397 Q284 394 292 376 Q260 374 266 354 Q241 362 240 341 Q207 329 177 246Z'
    fill(plume, grad(219, 286, 363, 429, black, iris, black, iris, accent))
    trace(plume, edge, 2.8)
    trace('M235 408 Q297 495 469 449', edge, 2.3)
    trace('M239 453 Q303 563 452 548', edge, 2.4)
    trace('M200 378 Q257 493 376 526', line, 1.5)
    fill(
      'M247 473 Q324 569 462 549 Q311 587 247 473Z',
      grad(240, 474, 473, 535, p.primary, p.accent, lilac, iris),
    )
    for (const [x, y, r] of [
      [250, 360, 4],
      [275, 378, 3.4],
      [307, 395, 5.3],
      [365, 419, 6.4],
      [399, 425, 4.6],
    ])
      gem(x, y, r, pearl, -0.72, 0.57)
    fill('M336 595 Q363 611 434 622 Q380 602 336 595Z', edge)
    trace('M351 589 Q405 620 471 609 Q500 629 494 652', edge, 2)
    gem(420, 632, 3.5, iris)
    gem(430, 636, 2.8, iris)
  })
  const needle = 'M500 556 C534 572 507 604 500 653 C493 600 466 572 500 556Z'
  fill(needle, black)
  trace(needle, foil(492, 569, 513, 623), 3.3)
  gem(500, 592, 18, pearl, 0, 0.36)
  flower(c, p, 316, 514, 55, -0.57)
  flower(c, p, 686, 510, 46, 0.43)
}

function valance(c: Ctx, p: Paint) {
  const { black, iris, lilac, foil, grad, fill, trace, gem } = tools(c, p)
  reflect(c, () => {
    const edge = foil(209, 354, 371, 412)
    const stave = 'M213 247 C242 341 276 408 500 397 L500 448 Q247 462 213 247Z'
    fill(stave, grad(232, 269, 281, 427, iris, black, p.primary, black))
    fill(
      'M216 311 Q250 390 331 399 Q271 393 237 366Z',
      grad(214, 308, 269, 389, black, p.accent, lilac, iris),
    )
    trace('M213 248 C248 339 294 431 500 403', edge, 3.9)
    trace('M228 276 C246 316 279 355 326 372', edge, 1.7)
    fill('M236 272 Q309 356 411 332 Q299 363 236 272Z', edge)
    // Turn inward along the inlets and curl back beneath each headlamp.
    // Leave a central plate-sized rectangle clear of the ornament.
    const quill = 'M227 254 C254 303 305 313 371 307 C338 306 310 287 292 279 C263 269 244 273 227 254Z'
    fill(quill, grad(243, 257, 352, 312, iris, black, p.primary, iris, p.accent))
    trace(quill, edge, 2.5)
    fill('M251 275 Q295 278 328 299 Q292 294 251 275Z', grad(254, 276, 325, 297, p.accent, lilac, iris))
    trace('M238 261 C272 291 319 304 362 307', edge, 1.8)
    trace('M232 250 C256 274 295 252 324 278 C339 291 321 300 314 289 Q310 282 317 281', edge, 2.5)
    gem(318, 281, 3, iris)
    fill(
      'M215 240 Q235 269 278 268 Q225 255 215 240Z',
      grad(211, 233, 276, 269, iris, p.accent, lilac, iris),
    )
    fill(
      'M218 252 Q235 305 303 333 C249 320 233 307 218 252Z',
      grad(218, 266, 302, 349, black, p.primary, p.accent, lilac, iris),
    )
    trace('M210 253 Q251 330 324 336 Q351 343 378 344', edge, 2.3)
    fill(
      'M254 294 C283 317 335 329 391 326 Q300 341 254 294Z',
      grad(273, 301, 365, 325, p.primary, p.accent, iris),
    )
    trace('M248 285 Q306 337 387 320', edge, 1.4)
    for (const [x, y, r] of [
      [331, 312, 3],
      [346, 313, 2.4],
      [357, 314, 1.6],
    ])
      gem(x, y, r, iris)
    fill('M311 256 Q329 259 348 283 Q318 275 311 256Z', edge)
    // Suspended at the top of the recess, just below the badge.
    const pendant = 'M495 243 C461 219 425 233 381 227 C401 239 453 229 495 243Z'
    fill(pendant, grad(399, 227, 490, 239, iris, p.accent, p.primary))
    trace('M391 222 Q404 227 451 224 Q473 224 497 241', edge, 2.2)
    fill('M487 243 Q461 231 442 242 Q474 240 487 243Z', edge)
    gem(428, 241, 1.8, iris)
    gem(435, 241, 2.7, edge)
    trace('M300 391 Q381 416 491 407', p.line, 1.9)
  })
  flower(c, p, 500, 236, 17, 0.27)
}

function wake(c: Ctx, p: Paint) {
  const { black, pearl, iris, lilac, foil, grad, fill, trace, gem } = tools(c, p)
  reflect(c, () => {
    const edge = foil(144, 78, 412, 340)
    fill('M0 0 H171 Q180 145 198 201 Q272 360 500 349 V419H0Z', black)
    fill(
      'M170 111 Q207 237 262 249 C328 262 337 228 326 215 C386 291 275 305 221 261 Q170 212 170 111Z',
      grad(166, 170, 341, 270, black, iris, p.accent, lilac, iris),
    )
    trace('M170 90 C179 183 191 361 500 349', edge, 5)
    trace('M175 101 C192 184 219 334 500 342', edge, 1.8)
    trace('M181 122 C194 223 289 278 323 239 Q335 230 326 215', edge, 2.5)
    fill('M169 292 C208 321 294 382 490 370 Q291 396 169 292Z', edge)
    // Fine feather inlays lead from the rear lamps to the boot emblem.
    // Keep the deep central recess and the reversing camera free.
    const crest = 'M280 30 C347 5 433 22 476 69 C413 32 326 69 280 30Z'
    fill(crest, grad(295, 29, 451, 68, black, iris, p.accent, lilac, iris, black))
    trace(crest, foil(314, 28, 454, 64), 2.8)
    fill('M308 29 Q393 25 463 61 Q391 39 308 29Z', black)
    trace('M289 28 Q410 22 472 68', edge, 2.2)
    trace('M305 17 Q409 -9 466 45', edge, 1.6)
    fill('M304 54 Q367 61 441 58 Q357 71 304 54Z', edge)
    trace('M345 69 C382 64 415 56 445 74 Q464 89 475 73', edge, 2.3)
    flower(c, p, 437, 57, 17, 0.41)
    // Gilded selvedge below the plate. The corner folds sit inside the
    // dark silk, away from the reversing lights and the reflector strips.
    fill(
      'M137 171 Q147 258 236 326 Q130 263 137 171Z',
      grad(145, 208, 199, 314, iris, p.accent, lilac, iris),
    )
    trace('M154 179 Q165 270 247 321', edge, 2.5)
    trace('M142 208 Q168 296 236 325', p.line, 1.6)
    const inset = 'M213 209 C258 245 288 252 327 220 C312 243 270 273 213 209Z'
    fill(inset, grad(224, 219, 322, 236, iris, p.accent, black))
    trace('M211 207 Q272 270 327 220', edge, 2.3)
    trace('M317 206 C357 224 400 201 444 219 Q417 218 414 232 Q408 244 399 237', edge, 1.9)
    fill('M365 218 C375 239 388 233 410 221 Q385 225 365 218Z', edge)
    fill('M293 269 Q321 271 337 253 Q326 284 293 269Z', black)
    flower(c, p, 333, 257, 16, -0.21)
    fill(
      'M247 270 Q338 332 500 259 C447 319 353 337 247 270Z',
      grad(253, 272, 501, 276, black, iris, p.accent, lilac, pearl, p.accent, iris),
    )
    trace('M282 286 Q359 317 433 277 Q476 262 497 264', edge, 2.4)
    trace('M298 300 Q362 339 445 304', p.line, 1.7)
    trace('M359 325 Q437 334 488 297', edge, 2.1)
    gem(375, 313, 3, iris)
    gem(386, 315, 2.1, p.line)
    trace('M289 356 Q382 390 492 377', edge, 2.3)
  })
}

// The Model 3's glass can only take artwork on the two narrow roof rails.
// The cubic at x=130,127,123,39 follows their sampled centrelines. The
// perfume cloud sits in a separate island of the drawing for solid metal roofs.
function canopy(c: Ctx, p: Paint) {
  const { black, iris, pearl, lilac, gold, grad, foil, fill, trace, gem } = tools(c, p)
  const { primary, accent, line } = p
  reflect(c, () => {
    const stitched = foil(118, 10, 51, 1458)
    // A second strand tracks narrower canopies (e.g. Model Y). It is behind
    // the unpainted glass on Model 3 and frames the flowers on solid roofs.
    const cord =
      'M188 53 Q168 234 168 274 C151 573 145 966 116 1266 Q110 1345 109 1435 Q127 1350 130 1266 C159 966 165 573 182 274 Q188 180 188 53Z'
    fill(cord, grad(180, 25, 118, 1430, black, iris, accent, primary, black, iris, lilac, black))
    trace(cord, stitched, 2.8)
    for (const [x, y] of [
      [175, 270],
      [162, 495],
      [152, 778],
      [137, 1070],
      [123, 1268],
    ]) {
      gem(x, y, 24, stitched, 0.06, 0.44)
      gem(x, y, 17, black, 0.06, 0.41)
      gem(x, y, 9, line, 0.06, 0.38)
    }
    const braid = 'M130 4 C127 500 123 1000 39 1497'
    const tape =
      'M130 39 C120 212 111 469 102 740 Q125 776 96 813 Q68 1279 44 1460 C103 1258 103 967 124 819 Q105 774 128 739 Q152 379 130 39Z'
    trace(braid, stitched, 3.6)
    fill(tape, grad(121, 100, 107, 1394, accent, iris, black, primary, iris, accent, black))
    trace(tape, stitched, 3.7)
    trace('M130 158 Q127 445 114 713 M110 858 Q94 1094 62 1327', gold, 2.3)
    const spindle =
      'M116 669 Q120 739 135 760 C94 818 117 896 103 941 C94 861 112 842 91 769 Q109 751 116 669Z'
    fill(spindle, grad(96, 750, 127, 789, iris, black, iris))
    trace(spindle, stitched, 3.2)
    fill('M116 696 Q113 753 125 764 Q110 800 106 859 Q109 802 101 770 Q114 746 116 696Z', line)
    rosette(c, p, 114, 766, 13)
    for (const [x, y] of [
      [128, 270],
      [123, 490],
      [96, 1060],
      [73, 1265],
    ]) {
      gem(x, y, 15, black, 0.064, 0.42)
      gem(x, y, 12, line, 0.064, 0.32)
      gem(x, y, 6, pearl, 0.064, 0.32)
    }
  })

  // Solid roofs have room for a broad whorl of silk carrying two lilies.
  // The island runs from y=510 to y=1050 to miss the windscreen gaskets.
  const blush = mix(accent, '#ffb5d4', 0.69)
  for (const a of [0, Math.PI]) {
    c.save()
    c.translate(500, 785)
    c.rotate(a)
    const loop =
      'M-298 -254 C-222 -148 153 -401 279 -103 Q343 58 64 144 Q303 -106 64 -130 Q-243 -88 -298 -254Z'
    const edge = foil(-230, -160, 256, 114)
    fill(loop, grad(-123, -215, 5, 134, black, iris, accent, lilac, primary, black))
    trace(loop, black, 8)
    trace(loop, edge, 4.2)
    fill(
      'M-195 -198 C-42 -162 192 -309 264 -102 C122 -251 -73 -138 -195 -198Z',
      grad(-212, -205, 259, -116, lilac, pearl, blush, accent, iris, black),
    )
    trace('M-285 -236 C-177 -118 217 -437 306 -72', edge, 3.2)
    trace('M-229 -181 C-78 -161 148 -275 249 -127', pearl, 2.2)
    const stream = 'M-258 -209 C-94 20 208 -207 279 -96 Q197 -158 48 -61 Q-164 65 -258 -209Z'
    fill(stream, grad(-257, -163, 140, -133, black, iris, p.accent, pearl, lilac, iris, black))
    trace(stream, edge, 2.2)
    trace('M-202 -34 Q-130 20 -29 -52 T185 -123', edge, 3.5)
    fill('M257 -97 Q326 41 92 119 Q301 58 257 -97Z', pearl)
    fill('M295 -151 Q333 -38 289 28 Q321 -31 295 -151Z', edge)
    for (const [x, y, r] of [
      [-41, -226, 10],
      [3, -236, 7],
      [203, -202, 12],
      [268, 24, 6],
    ])
      gem(x, y, r, pearl, -0.9, 1.7)
    c.restore()
  }
  flower(c, p, 557, 805, 202, 0.25)
  flower(c, p, 343, 763, 115, -0.4)
}

const lily: Edition = {
  name: '蝶影鎏金',
  paint: {
    base: '#fcf9fb',
    primary: '#2b2544',
    accent: '#b099e2',
    line: '#e7c792',
    finish: 'gloss',
    coat: 0.94,
    metal: 0.23,
  },
  wheels: { style: 'mesh', finish: 'polished', color: '#b8aec0' },
  parts: {
    silk: { name: '浮香轻纱', ratio: 4, draw: silk },
    train: { name: '烟紫缎带', ratio: 4, draw: train },
    boutonniere: { name: '晨露百合', ratio: 1, draw: boutonniere },
    clasp: { name: '百合领针', ratio: 2.21, draw: clasp },
    perfume: { name: '梦境香水', ratio: 4 / 3, draw: perfume },
    diadem: { name: '风过花间', ratio: 4 / 3, draw: diadem },
    valance: { name: '夜幕流苏', ratio: 2, draw: valance },
    wake: { name: '绸缎尾纱', ratio: 2, draw: wake },
    canopy: { name: '初绽晨光', ratio: 2 / 3, draw: canopy },
  },
  layers: [
    { part: 'silk', x: 0.5, y: 0.5, width: 1 },
    { main: true, x: 0.688, y: 0.553, width: 0.454 },
    { part: 'train', x: 0.5, y: 0.5, width: 1 },
    { part: 'clasp', slot: 'title-clasp', x: 0.382, y: 0.572, width: 0.144, rotation: -4 },
    {
      text: 'LILY',
      color: '#fff6de',
      font: 'serif',
      x: 0.382,
      y: 0.588,
      width: 0.116,
      ratio: 3.46,
      spacing: 12,
      outline: 0,
      rotation: -4,
    },
    { part: 'boutonniere', slot: 'title-flower', x: 0.294, y: 0.681, width: 0.073, rotation: -14 },
    { part: 'perfume', x: 0.82, y: 0.245, width: 0.081, rotation: 7 },
    { part: 'diadem', face: 'hood', x: 0.5, y: 0.5, width: 1 },
    { part: 'perfume', face: 'hood', x: 0.5, y: 0.582, width: 0.496 },
    { part: 'valance', face: 'front', x: 0.5, y: 0.5, width: 1 },
    { part: 'wake', face: 'rear', x: 0.5, y: 0.5, width: 1 },
    { part: 'boutonniere', face: 'rear', x: 0.5, y: 0.538, width: 0.062 },
    { part: 'canopy', face: 'roof', x: 0.5, y: 0.5, width: 1 },
  ],
}

export default lily
