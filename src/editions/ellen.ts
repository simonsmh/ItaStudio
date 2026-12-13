import { brush, type Brush } from '../data/motifs/ink'
import { labelContrast, mix, rgb } from '../studio/colors'
import type { Edition } from './spec'

// The flags follow the panels and the wake. Each intersection is shared by
// adjacent cells, so the shape stays continuous on the large print plates.
type Grid = (column: number, row: number) => [number, number]
function flag(b: Brush, columns: number, rows: number, grid: Grid) {
  const point = (x: number, y: number) =>
    grid(x, y)
      .map((v) => +v.toFixed(2))
      .join(' ')
  const strip = (row: number) => Array.from({ length: columns + 1 }, (_, x) => point(x, row))
  b.fill('M' + [...strip(0), ...strip(rows).reverse()].join('L') + 'Z', b.white)
  for (let j = 0; j < rows; j++) {
    for (let i = j % 2; i < columns; i += 2) {
      b.fill(
        'M' + [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)].join('L') + 'Z',
        b.black,
      )
    }
  }
}

// A single vector halftone screen, clipped to the fin or panel. Keep the
// spacing in print coordinates so the dots also join up across export tiles.
let screen: Path2D | undefined
function tint(c: CanvasRenderingContext2D, ink: string, x: number, y: number, size: number, angle = 0) {
  if (!screen) {
    screen = new Path2D()
    for (let j = 0; j < 18; j++) {
      for (let i = 0; i < 32; i++) {
        const cx = i * 10 + (j % 2) * 5
        const cy = j * 8.66
        const r = 4.2 - i * 0.115
        screen.moveTo(cx + r, cy)
        screen.arc(cx, cy, r, 0, Math.PI * 2)
      }
    }
  }
  c.save()
  c.translate(x, y)
  c.rotate((angle * Math.PI) / 180)
  c.scale(size, size)
  c.fillStyle = ink
  c.fill(screen)
  c.restore()
}

function caption(
  c: CanvasRenderingContext2D,
  word: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
) {
  c.save()
  c.font = 'italic 800 100px "Barlow Condensed",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.fillStyle = color
  const m = c.measureText(word)
  c.translate(x, y)
  c.scale(width / (m.width || 1), height / (m.actualBoundingBoxAscent || 70))
  c.fillText(word, 0, 0)
  c.restore()
}

// Number 04. The centre of the zero is cut out, not painted over.
function number(b: Brush, ink: string) {
  b.fill(
    'M-30 -14L-22 -20H-5L1 -14L-5 14L-13 20H-30L-36 14ZM-20 -10L-24 10H-16L-12 -10Z M7 -20H20L7 3H15L18 -9H30L27 3H32L30 12H25L23 20H11L13 12H-3L-1 3Z',
    ink,
  )
}

// House crest: a scalloped maid's headdress over crossed fins and a V collar.
function crest(c: CanvasRenderingContext2D, b: Brush) {
  const { fill, stroke, disk, arc, at, A, G, black, white } = b
  disk(0, 0, 87, black)
  arc(0, 0, 85, white, 3)
  arc(0, 0, 79, G, 1.25)
  arc(0, 0, 72, A, 5, 24, 156)
  for (const sign of [-1, 1])
    at(
      0,
      0,
      () => {
        const pleat = 'M0 -47L5 -68Q17 -74 27 -60Q43 -62 45 -46Q57 -45 61 -30L49 -23Q28 -42 0 -40Z'
        fill(pleat, white)
        b.within(pleat, () => tint(c, black, 69, -20, 0.28, -149))
        stroke('M24 -58L20 -47M43 -45L36 -40', G, 2)
        // Two pairs of folded steel teeth join the headband at its red seam.
        fill('M0 -43Q33 -45 51 -25Q26 -38 0 -38Z', A)
        fill(
          'M9 -38L23 -55L24 -40L30 -36L18 -24L18 -35Z M31 -33L42 -44L42 -33L49 -29L36 -18L38 -30Z',
          black,
        )
        fill('M12 -39L21 -50L21 -39L26 -36L20 -29L20 -37Z M34 -34L40 -40L40 -32L45 -29L39 -23L40 -32Z', G)
        stroke('M-41 50L-34 39M-48 45L-41 34M-54 39L-47 28', white, 3)
        fill('M0 91L-51 11L-84 -3L-72 -4L-108 -28Q-56 -25 -32 -14L0 40Z', black)
        fill('M0 76L-44 6L-66 -2L-53 -2L-91 -23L-33 -11L0 44Z', white)
        fill('M0 62L-37 -5L-48 -10L-34 -7L0 45Z', G)
        fill('M3 -12L-26 -26L-22 -7L-14 -2Z', A)
        fill('M32 -16L81 -44L64 -25Z', A)
        fill('M31 30L67 8L47 29Z', G)
      },
      0,
      sign,
      1,
    )
  fill('M0 -35L10 -18L0 -9L-10 -18Z', white)
  fill('M0 -12L11 -4L0 22L-11 -4Z', A)
  fill('M0 -10L5 -4L0 10Z', white)
}

// Roof is viewed from above, with the bonnet at y=1500. The asymmetric
// forked tail and two pectoral fins stay inside a typical solid roof panel.
function shark(c: CanvasRenderingContext2D, b: Brush) {
  const { A, P, G, black, white, fill, stroke, disk, arc, within } = b
  disk(500, 764, 323, black)
  disk(500, 764, 308, A)
  within('M192 764A308 308 0 1 0 808 764A308 308 0 1 0 192 764Z', () => {
    tint(c, b.shade, 211, 566, 2.3, -8)
    fill('M128 740C184 437 604 361 886 667C592 426 282 461 128 740Z', white)
    fill('M143 753Q254 574 387 576Q258 635 143 753Z', G)
    fill('M102 944C367 1101 759 1082 823 672C809 1140 417 1190 102 944Z', P)
    fill('M627 994Q764 902 772 784Q779 939 627 994Z', white)
  })
  arc(500, 764, 338, G, 7, 128, 253)
  arc(500, 764, 338, white, 4, 283, 397)
  arc(500, 764, 349, A, 13, 131, 170)
  // One sweeping turn, the tail thrusting out of the circular wake.
  const fish =
    'M490 1071C407 1045 394 949 415 861Q320 794 247 675Q339 745 446 754Q504 668 596 603Q635 552 570 445Q646 494 663 528Q692 493 770 453Q702 536 691 580Q584 662 565 770Q644 779 751 744Q674 829 582 870C597 959 553 1058 490 1071Z'
  stroke(fish, black, 21)
  fill(fish, white)
  within(fish, () => {
    fill(
      'M773 433Q692 575 629 659Q571 756 616 781L773 744L586 912L533 831C518 919 556 987 469 1089L647 1033L733 616Z',
      G,
    )
    tint(c, P, 697, 674, 1.45, 110)
    fill('M490 1055Q570 979 541 877L562 960L588 899L595 958L525 1069Z', P)
    fill('M454 771Q367 747 293 718L422 839Z', G)
    fill('M406 802L439 772L357 753Z', P)
    fill('M597 838L553 784L701 783Z', P)
    fill('M465 784Q503 666 426 586Q543 633 525 725Z', black)
    fill('M513 733L491 686L488 750Z', G)
    fill('M564 448Q665 594 600 639Q681 584 706 505L655 544Z', P)
    fill('M625 546L651 557L681 529L665 561L680 589L653 572L623 591L641 565Z', G)
    for (let j = 0; j < 4; j++) {
      b.at(488, 851 + j * 19, () =>
        fill('M-86 -15Q-55 8 -16 12Q-45 15 -83 2Z M87 -16Q62 5 29 9Q47 14 87 1Z', black),
      )
    }
    fill('M417 932L458 972L424 960Z M547 971L582 911L579 945Z', black)
    fill('M426 950L442 962L427 958Z M560 952L575 931L571 947Z', A)
    fill('M470 987Q481 1016 510 1002L480 1021Z', black)
  })
}

const design: Edition = {
  name: '赤潮巡鲨',
  paint: {
    base: '#0c1323',
    primary: '#152234',
    accent: '#ee2431',
    line: '#799daf',
    metal: 0.24,
    coat: 0.85,
    finish: 'gloss',
  },
  wheels: { style: 'split', color: '#d8e2e8', finish: 'satin' },
  parts: {
    tide: {
      name: '赤潮 · 车侧涌流',
      ratio: 4,
      draw(c, p) {
        const b = brush(c, p)
        const { P, A, G, white, black, grade, fill, stroke, within, at } = b
        b.rect(95, 0, 720, 250, mix(G, '#fffaf2', 0.91))
        // Scarlet nose and a continuous rolled lip above the front wheel.
        fill('M0 0H468C329 99 251 67 224 176L215 250H0Z', grade(0, 0, 280, 80, A, A, mix(A, black, 0.25)))
        fill('M127 80Q174 43 352 52C291 61 234 75 192 100Z', A)
        fill('M0 82L128 105Q196 76 348 59C288 74 221 121 283 219L319 250H0Z', P)
        fill('M0 103Q55 141 114 90Q66 135 0 121Z', G)
        fill('M34 137C99 94 172 78 237 123L227 191H0V145Z', black)
        fill('M22 141Q75 149 141 105Q103 134 92 173L15 193Z', A)
        stroke('M95 188C99 108 201 69 253 162', white, 5)
        stroke('M92 188C98 98 213 68 257 166', G, 1.6)
        within('M80 112C128 64 207 59 353 52C289 71 252 98 245 123Q180 60 80 112Z', () => {
          flag(b, 15, 4, (i, j) => [
            83 + i * 17.6 - j * 6,
            110 - i * 5.7 + Math.sin(i * 0.4) * 4 + (4 + i * 0.75) * j,
          ])
        })
        fill('M183 67Q300 47 461 33Q392 70 271 84L336 58Z', P)
        fill('M273 76Q393 31 548 30Q457 63 273 76Z', A)
        // The rays above the door fade before they reach the name.
        fill(
          'M247 99Q302 70 575 48Q475 92 247 99Z',
          grade(365, 55, 368, 103, G, mix(G, white, 0.84), white),
        )
        stroke('M263 98Q356 80 550 71', G, 1.2)
        within('M239 107Q318 68 422 78Q315 75 250 125Z', () => tint(c, P, 215, 92, 0.49, -16))
        for (let i = 0; i < 3; i++)
          at(
            243 + i * 9,
            112 - i * 4,
            () => {
              fill('M0 0Q9 12 12 37L15 6L12 -5Z', P)
            },
            -10,
          )
        // Two-colour wake over the rear quarter, with a cut-out dorsal fin.
        fill('M537 0H1000V250H665C837 147 851 92 537 0Z', P)
        fill('M502 38Q744 103 788 9Q784 51 779 56L880 7L785 97Z', G)
        fill('M608 92Q745 31 775 1Q774 25 748 48Q842 -5 946 17L906 171H671Z', A)
        fill('M672 94Q844 -34 1017 59V167L830 171L819 62L685 120Z', white)
        within('M689 76Q851 -18 1000 65V140L888 123Q831 50 689 114Z', () => {
          flag(b, 16, 4, (i, j) => [670 + i * 22.5 - j * 7, 81 - 12.6 * i + 0.83 * i * i + 20 * j])
        })
        fill('M753 112C841 37 914 98 1000 136V250H773Z', grade(785, 87, 937, 214, G, P, black))
        fill('M797 90Q875 58 956 142Q915 118 859 125Z', A)
        fill('M778 91Q895 84 991 228L960 236Q902 137 778 91Z', A)
        fill('M820 108Q883 122 934 188L866 147L904 185Z', white)
        within('M820 108Q883 122 934 188L866 147L904 185Z', () => tint(c, G, 937, 188, 0.51, -153))
        stroke('M879 178Q953 207 1000 165', G, 2.6)
        stroke('M702 164Q795 54 869 180', black, 11)
      },
    },
    fluke: {
      name: '双刃尾鳍 · 侧裙',
      ratio: 4,
      draw(c, p) {
        const b = brush(c, p)
        const { P, A, G, black, white, fill, stroke, within } = b
        // The two tips sit on either side of the rear handle. Do not cross
        // the portrait above the shoulder line.
        fill(
          'M0 189L134 173Q325 220 577 194C702 181 716 102 717 66Q732 84 731 114Q795 64 858 99C771 94 714 179 689 250H0Z',
          white,
        )
        fill(
          'M0 194L127 174C381 237 636 187 670 173Q713 142 722 84L724 126Q781 73 852 99C783 94 723 149 701 222L620 250H0Z',
          P,
        )
        fill('M648 196Q707 165 718 124L715 149Q766 95 811 99Q743 112 704 203L686 213Z', G)
        fill('M0 195L124 186Q421 239 692 188L632 250H0Z', black)
        fill('M0 203Q414 233 720 198L641 238H0Z', A)
        fill('M332 199Q511 196 647 179L611 189Z', A)
        within('M455 221L654 188L645 210Z', () => {
          flag(b, 18, 2, (i, j) => [451 + i * 12 - j * 6, 219 - i * 2 + j * 10])
        })
        stroke('M0 207Q328 233 690 204', white, 1.2)
      },
    },
    swell: {
      name: '赤潮 · 鲨背回浪',
      ratio: 1,
      draw(c, p) {
        const b = brush(c, p)
        const { P, A, black, white, fill, stroke, within } = b
        // The shoulder of the wave sits behind the frilled headband. A
        // broken checker ribbon flows out from under the tail on the right.
        const curl =
          'M102 562C-57 162 433 -88 758 172L678 153Q775 213 889 161Q766 279 639 269L831 410L886 621C576 485 325 460 38 695L109 573L39 611Z'
        fill(curl, A)
        within(curl, () => {
          tint(c, P, -4, 689, 2.4, -79)
          tint(c, b.shade, 714, 160, 1.82, 162)
          fill('M100 362Q171 50 483 70Q225 58 100 362Z M40 444Q39 213 208 139Q94 224 40 444Z', white)
          fill('M170 107Q482 -29 687 165Q393 10 170 107Z', black)
          within('M622 210L871 143L822 420L578 602Z', () => {
            flag(b, 7, 6, (i, j) => [553 + i * 49 + j * 15, 255 - i * i * 4.5 + j * 54])
          })
        })
        fill('M13 458Q12 188 281 72Q73 194 43 386L26 356Z', P)
        stroke('M26 500Q6 434 59 305', white, 8)
        fill('M50 838Q163 598 412 606L334 689L240 682L97 832L181 784L110 877Z', A)
      },
    },
    plate: {
      name: '新艾利都 · GT 04 号牌',
      ratio: 1,
      draw(c, p) {
        const b = brush(c, p)
        const { black, white, A, G, fill, rect, at } = b
        c.scale(10, 10)
        fill('M0 0H100V92L92 100H0Z', black)
        rect(3, 19, 94, 61, white)
        const header = mix(A, black, 0.1)
        rect(3, 3, 94, 15, header)
        caption(c, 'NEW ERIDU', 50, 15, 67, 9, labelContrast(p, [rgb(header)]).color)
        at(52, 49, () => number(b, black), 0, 1.23, 1.27)
        caption(c, 'GT', 19, 95, 21, 11, white)
        rect(34, 84, 1.2, 11, G)
        caption(c, 'V.H.K.', 63, 95, 44, 11, white)
      },
    },
    house: {
      name: '维多利亚家政 · 车队签名',
      ratio: 10,
      draw(c, p) {
        const b = brush(c, p)
        b.fill('M0 100L42 0H1000L958 100Z', b.P)
        b.fill('M45 0H118L76 100H3Z', b.A)
        caption(c, 'VICTORIA HOUSEKEEPING', 540, 80, 810, 62, labelContrast(p, [rgb(p.primary)]).color)
      },
    },
    bonnet: {
      name: '破浪 · 前盖导流线',
      ratio: 4 / 3,
      draw(c, p) {
        const b = brush(c, p)
        const { P, A, G, white, black, grade, rect, fill, at, stroke, within } = b
        rect(0, 0, 1000, 750, A)
        fill('M0 0H1000Q851 518 500 696Q149 518 0 0Z', white)
        for (const sign of [-1, 1])
          at(
            500,
            0,
            () => {
              fill('M0 686Q-311 513 -378 64L-284 204L-249 0H0Z', grade(-300, 238, -30, 596, black, P, G))
              fill('M-328 207Q-237 481 0 642V95L-261 73L-179 404Z', white)
              fill('M-362 148L-206 357L-149 102L-210 458Z', A)
              within('M-330 186L-205 379L-176 212L-180 475L-250 420Z', () => {
                tint(c, black, -239, 449, 0.86, -104)
              })
              within('M-281 255L-200 413Q-101 568 0 613L0 640Q-224 525 -281 255Z', () => {
                flag(b, 13, 3, (i, j) => [
                  -290 + i * 16 + i * i * 0.58 - j * 18,
                  250 + 45 * i - 1.42 * i * i + 11 * j,
                ])
              })
              stroke('M-319 348Q-236 579 -22 670', white, 4)
              fill('M-436 259Q-339 542 -192 640L-333 575Z', P)
              fill('M-226 481Q-194 464 -178 412Q-191 491 -198 499L-152 469L-186 520Z', black)
              fill('M-268 380L-241 424L-256 420Z M-257 420L-237 446L-249 445Z', white)
              stroke('M-160 348L-137 301L-135 315L-108 282', P, 4)
            },
            0,
            sign,
            1,
          )
      },
    },
    crest: {
      name: '维多利亚家政 · 双鳍徽章',
      ratio: 400 / 362,
      draw(c, p) {
        const b = brush(c, p)
        const { at, fill, white, black, A } = b
        c.scale(1000 / 400, 1000 / 400)
        at(200, 136, () => crest(c, b), 0, 1.49)
        fill('M1 264H399L311 361H89Z', white)
        fill('M10 268H390L309 357H91Z', black)
        fill('M23 273H80L77 294Z M377 273H320L323 294Z', A)
        caption(c, 'VICTORIA', 200, 319, 239, 41, white)
        caption(c, 'HOUSEKEEPING', 200, 346, 196, 17, white)
      },
    },
    jaw: {
      name: '赤潮 · 鲨齿前唇',
      ratio: 2,
      draw(c, p) {
        const b = brush(c, p)
        const { A, P, G, black, white, fill, rect, within, stroke } = b
        rect(0, 0, 1000, 500, A)
        fill('M0 210Q500 352 1000 210V500H0Z', P)
        const mouth = 'M187 242Q500 331 813 242Q747 398 500 417Q253 398 187 242Z'
        for (const sign of [-1, 1])
          b.at(
            500,
            0,
            () => {
              const snout = 'M-354 210Q-147 302 0 274L0 293L-321 257Z'
              fill(snout, b.shade)
              within(snout, () => tint(c, A, -40, 281, 0.9, -167))
              fill('M-273 219L-175 252L-244 240Z M-269 232L-206 248L-246 244Z', black)
              fill('M-223 235L-198 245L-216 241Z', white)
            },
            0,
            sign,
            1,
          )
        fill(mouth, black)
        stroke(mouth, G, 5)
        within(mouth, () => {
          // Larger hooks at the corners and a shorter, chipped central row.
          for (let i = -7; i <= 7; i++) {
            const x = 500 + i * 39
            const rise = 286 - (x - 500) ** 2 / 2200
            const depth = [0.8, 0.68, 0.88, 0.76, 1.07, 0.94, 1.32, 0.9][Math.abs(i)]
            b.at(
              x,
              rise,
              () => {
                fill('M-24 -7H24Q9 7 6 39Q-19 16 -24 -7Z', white)
                fill('M-24 -7L6 39Q-19 16 -24 -7Z', G)
                fill('M-26 -9H23L2 8Z', mix(G, white, 0.57))
              },
              (500 - x) * 0.052,
              i > 0 ? -1 : 1,
              depth,
            )
          }
        })
        fill('M269 371Q500 437 731 371C648 432 352 432 269 371Z', A)
        fill(
          'M0 325C151 332 269 453 497 471Q152 458 0 374Z M1000 325C849 332 731 453 503 471Q848 458 1000 374Z',
          white,
        )
      },
    },
    transom: {
      name: '竞速方格 · 终点线',
      ratio: 2,
      draw(c, p) {
        const b = brush(c, p)
        const { P, A, G, white, black, fill, at, rect, within } = b
        rect(0, 0, 1000, 500, P)
        fill('M0 74H1000V128L500 285L0 128Z', white)
        fill('M0 71L500 266L1000 71V158L500 277L0 158Z', A)
        fill('M407 209L500 282L593 209Z', white)
        for (const sign of [-1, 1])
          at(
            500,
            0,
            () => {
              within('M-492 9L-90 230L-471 164Z', () => {
                flag(b, 13, 3, (i, j) => [-523 + 34 * i - 11 * j, 20 + 13 * i + 35 * j])
              })
              const flipper = 'M-458 188Q-276 241 -154 314Q-217 300 -289 308Q-339 260 -458 188Z'
              fill(flipper, G)
              within(flipper, () => tint(c, P, -404, 227, 0.86, 18))
              fill('M-380 223Q-271 264 -198 303Q-247 286 -269 289Z', white)
              fill('M-522 251Q-283 283 -175 366L-325 329Q-289 353 -264 383L-484 300Z', A)
              fill('M-412 270L-344 271L-291 306Q-357 276 -412 270Z', black)
              fill('M-341 338Q-258 354 -163 344L-210 362H-312Z', G)
            },
            0,
            sign,
            1,
          )
        rect(0, 360, 1000, 140, black)
      },
    },
    pennant: {
      name: '04 号车 · 队尾标',
      ratio: 388 / 144,
      draw(c, p) {
        const b = brush(c, p)
        const { P, white, black, fill, at } = b
        c.scale(1000 / 388, 1000 / 388)
        fill('M113 7H275L254 78L194 96L134 78Z', white)
        at(194, 51, () => number(b, black), 0, 1.39, 1.29)
        const panel = mix(P, black, 0.25)
        fill('M0 100H388L375 144H13Z', panel)
        caption(c, 'VICTORIA HOUSEKEEPING', 194, 138, 358, 29, labelContrast(p, [rgb(panel)]).color)
      },
    },
    rails: {
      name: '赤潮 · 穿浪鲨影',
      ratio: 2 / 3,
      draw(c, p) {
        const b = brush(c, p)
        const { fill, stroke, at, within, white, black, G, A, P } = b
        // Separate artwork on both painted cantrails. On a glass roof the
        // renderer masks the central motif, leaving this continuous trim.
        for (const sign of [-1, 1])
          at(
            sign === 1 ? 0 : 1000,
            0,
            () => {
              fill('M0 0H220Q95 448 146 859Q179 1123 415 1500H0Z', P)
              fill('M0 0H186Q139 400 147 656Q158 832 12 1500H0Z', A)
              fill('M0 1131Q120 1165 183 1289L109 1081L63 1197L0 966Z', A)
              fill('M0 680Q154 921 83 1434L16 1500Z', A)
              fill('M30 0H79Q112 154 88 497Z', black)
              within('M18 127Q94 254 191 161L131 438L71 652Z', () => {
                flag(b, 6, 11, (i, j) => [16 + 32 * i + 2 * j, 161 + 37 * j - 15 * i + i * i * 0.94])
              })
              stroke('M190 156Q110 553 149 817Q193 1140 357 1433', G, 7)
              fill('M187 402Q166 526 197 647Q149 534 187 402Z', white)
              fill('M262 1193Q340 1306 476 1310L355 1276L422 1271Q327 1260 262 1193Z', white)
              for (let j = 0; j < 3; j++)
                at(111 - j * 6, 838 + 70 * j, () => {
                  fill('M-62 22L51 -47L17 2L-31 31Z', white)
                  fill('M-54 32L29 3L-4 32Z', black)
                })
            },
            0,
            sign,
            1,
          )
        shark(c, b)
      },
    },
  },
  layers: [
    { part: 'tide', x: 0.5, y: 0.5, width: 1 },
    { part: 'fluke', x: 0.5, y: 0.5, width: 1 },
    { part: 'swell', slot: 'main-rim', x: 0.604, y: 0.522, width: 0.186 },
    { main: true, x: 0.604, y: 0.54, width: 0.166 },
    { part: 'plate', slot: 'title-plate', x: 0.321, y: 0.536, width: 0.066, readable: true },
    {
      text: 'ELLEN',
      font: 'sans',
      color: '#131c2c',
      stroke: '#ffffff',
      outline: 8,
      spacing: -5,
      ratio: 3.33,
      x: 0.43,
      y: 0.478,
      width: 0.138,
      rotation: -6,
    },
    { part: 'house', slot: 'title-house', x: 0.432, y: 0.607, width: 0.144, rotation: -6, readable: true },
    { face: 'hood', part: 'bonnet', x: 0.5, y: 0.5, width: 1 },
    { face: 'hood', part: 'crest', slot: 'hood-crest', x: 0.5, y: 434 / 750, width: 0.4, readable: true },
    { face: 'front', part: 'jaw', x: 0.5, y: 0.5, width: 1 },
    { face: 'rear', part: 'transom', x: 0.5, y: 0.5, width: 1 },
    {
      face: 'rear',
      part: 'pennant',
      slot: 'rear-crest',
      x: 0.5,
      y: 257 / 500,
      width: 0.388,
      readable: true,
    },
    { face: 'roof', part: 'rails', x: 0.5, y: 0.5, width: 1 },
  ],
}
export default design
