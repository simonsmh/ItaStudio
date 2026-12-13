import { mix } from '../studio/colors'
import type { Paint } from '../studio/types'
import type { Edition, Part } from './spec'

type Ink = string | CanvasGradient

// One palette for the pearl bodywork, dichroic vanes and fine brass inlay.
// Coordinates stay in decal space, including when a part is used independently.
function inks(c: CanvasRenderingContext2D, p: Paint) {
  const { line: navy, primary: mint, accent: brass, base: pearl } = p
  const foam = mix(mint, '#ffffff', 0.73)
  const sea = mix(navy, mint, 0.57)
  const iris = mix(mint, '#d9b8ff', 0.76)
  const gold = mix(brass, '#fffbe7', 0.6)
  const deep = mix(navy, '#081327', 0.3)
  const glaze = (x: number, y: number, u: number, v: number, ...colours: string[]) => {
    const gradient = c.createLinearGradient(x, y, u, v)
    colours.forEach((colour, i) => gradient.addColorStop(i / (colours.length - 1), colour))
    return gradient
  }
  const line = (d: string, ink: Ink, width = 1) => {
    c.strokeStyle = ink
    c.lineWidth = width
    c.stroke(new Path2D(d))
  }
  const plate = (d: string, ink: Ink, edge?: Ink, width = 1) => {
    const path = new Path2D(d)
    c.fillStyle = ink
    c.fill(path)
    if (edge) {
      c.strokeStyle = edge
      c.lineWidth = width
      c.stroke(path)
    }
  }
  const point = (x: number, y: number, r: number, ink: Ink) => {
    c.fillStyle = ink
    c.beginPath()
    c.arc(x, y, r, 0, 2 * Math.PI)
    c.fill()
  }
  const light = (x: number, y: number, r: number, hue = gold) => {
    const haze = c.createRadialGradient(x, y, 0, x, y, 4 * r)
    haze.addColorStop(0, '#fffedcff')
    haze.addColorStop(0.29, hue + '97')
    haze.addColorStop(1, hue + '00')
    point(x, y, 4 * r, haze)
    point(x, y, r * 0.62, '#ffffff')
    if (r > 3) {
      c.save()
      c.translate(x, y)
      c.scale(r, r)
      c.rotate(0.22)
      plate('M-2.7 0Q0 -.12 0 -3.6Q0 -.12 2.7 0Q0 .12 0 3.6Q0 .12 -2.7 0', '#ffffff')
      c.restore()
    }
  }
  c.lineJoin = 'round'
  return { c, navy, mint, brass, pearl, foam, sea, iris, gold, deep, glaze, line, plate, point, light }
}
type Inks = ReturnType<typeof inks>

// A pair of translucent, folded wings. Their far tips open away from the
// centre jewel. Scale and rotate this mark independently of its host panel.
function wings(a: Inks, x: number, y: number, size: number, angle = 0) {
  const { c, navy, deep, gold, mint, brass, foam, iris, sea, glaze, plate, line, light } = a
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    plate(
      'M1 2L14 -18Q34 -37 68 -41L60 -19L46 -5L21 2L8 1Z',
      glaze(3, 7, 57, -38, deep, sea, mint, foam),
      navy,
      1.1,
    )
    plate('M10 -4Q26 -24 60 -35L50 -20L33 -11Z', glaze(19, 7, 45, -34, navy, mint, iris, foam))
    plate('M1 5C26 1 40 -2 48 -3Q41 18 19 27L6 17Z', glaze(0, 0, 40, 22, deep, sea, mint), navy, 1.1)
    plate('M9 8L39 1L27 14L18 16Z', glaze(6, 7, 40, 14, iris, foam, mint))
    line('M6 -1L28 -13L45 -25L61 -36M6 6Q21 10 41 0M22 -11L33 -28M26 -13L43 -9', gold, 1.25)
    line('M4 -7L11 -24L19 -30M7 16L2 33', brass, 1.6)
    plate('M38 -19L48 -25L44 -17L36 -14Z', gold)
    c.restore()
  }
  plate('M0 -18L7 1L0 29L-7 1Z', navy, brass, 2)
  plate('M0 -9L4 2L0 16L-4 2Z', mint)
  light(0, 1, 4)
  c.restore()
}

function stream(a: Inks) {
  const { plate, line, glaze, foam, mint, brass, gold, sea, navy, pearl, deep, iris } = a
  // The upper edge follows the window line. Let the cool pearl show
  // through around the name, keeping the door handles on quiet paint.
  plate(
    'M0 56Q195 40 342 90L487 21L661 0L1000 0V215Q843 106 700 120Q541 238 209 226L0 172Z',
    glaze(156, 53, 869, 195, pearl, foam, mint, foam, pearl, foam, mint),
  )
  plate(
    'M0 118Q180 16 383 122Q537 202 729 110Q837 52 1000 29V250H0Z',
    glaze(196, 83, 211, 206, foam, mint, sea, navy, deep),
  )
  plate('M0 165Q179 55 321 98L268 103Q117 94 0 214Z', glaze(0, 150, 257, 73, navy, sea, mint, pearl))
  plate(
    'M210 223Q407 205 540 200C737 198 753 85 982 71Q844 181 763 204L610 250H134Z',
    glaze(357, 214, 812, 122, deep, navy, sea, mint, gold),
  )
  plate('M203 235Q615 268 754 141Q702 232 560 250H203Z', mint)
  plate('M206 219Q488 231 665 180Q477 238 206 224Z', brass)
  line('M210 227Q512 262 736 159', foam, 1)
  // A wide, quiet field for both the left and right readable title.
  plate(
    'M411 158Q495 39 687 47L838 16Q751 75 703 144Q661 193 518 179L443 203Z',
    glaze(515, 75, 716, 158, foam, pearl, '#ffffff', pearl, foam),
  )
  plate(
    'M397 180Q595 195 754 132Q711 178 602 190Q474 198 397 180Z',
    glaze(500, 165, 743, 151, mint, foam, iris, pearl),
  )
  line('M480 187Q660 203 766 123', brass, 1.35)
  line('M489 191Q684 205 771 129', navy, 0.75)
}

// The rear and side projections have different vertical scales but share
// a physical edge. Match pigments along its height rather than its UV.
function corner(a: Inks, side: boolean) {
  const { glaze, pearl, foam, mint, sea, navy, deep } = a
  return glaze(0, side ? 92 : 129, 0, side ? 184 : 345, pearl, foam, mint, sea, navy, deep)
}

function vanes(a: Inks) {
  const { c, plate, line, glaze, navy, mint, brass, gold, foam, iris, sea, deep, pearl, light } = a
  // Rear quarter. The two main sweeps meet behind the rear wheel, with a
  // different optical tint on each facet of the long upper vane.
  plate(
    'M523 77Q624 63 705 34L930 3Q783 17 727 66Q652 84 523 77Z',
    glaze(596, 86, 792, 12, foam, mint, sea, navy, deep),
  )
  plate('M560 78Q674 55 744 12L773 22L710 55Z', glaze(605, 67, 759, 12, pearl, mint, foam))
  line('M505 85L634 66L703 53L764 42L836 17', brass, 1.25)
  plate(
    'M679 165C755 58 804 36 965 17C876 70 886 113 761 144L716 145Z',
    glaze(715, 150, 907, 15, navy, deep, sea, mint, foam),
    deep,
    1.6,
  )
  plate('M713 137Q792 42 943 23L863 61L802 85Z', glaze(736, 108, 889, 25, sea, mint, foam, iris, gold))
  plate('M711 140Q807 74 915 41L829 101L797 96L771 113Z', glaze(733, 126, 855, 49, deep, navy, sea, mint))
  plate('M794 86L818 57L862 42L845 67Z', '#ffffffa0')
  plate('M752 115L785 85L802 81L782 105Z', mint)
  line('M702 149Q791 67 957 21M772 99L786 70L837 38M814 75L844 87L899 59', gold, 1.45)
  line('M679 151Q754 48 890 26M657 177Q772 161 861 89', brass, 1)
  plate('M775 157Q869 91 978 88L915 151L808 188L783 177Z', glaze(799, 182, 948, 96, deep, sea, mint, foam))
  plate('M809 160L909 113L963 93L909 139L869 159Z', glaze(872, 124, 934, 145, iris, foam, mint))
  plate('M805 178Q891 136 977 87L934 133L887 163Z', navy)
  line('M824 155L902 128L956 102M861 149L884 151L920 129', gold, 1.4)
  plate('M913 59H1000V250H874L897 218L926 177L921 144L927 115Z', corner(a, true))
  line('M891 197L920 171L917 151M911 88L870 104L839 137', brass, 1)
  plate('M872 185L914 154L881 189L871 194Z', mint)
  // Reflective microfacets ride the same curve as the upper wing.
  for (let i = 0; i < 8; i++) {
    c.save()
    c.translate(728 + 12 * i, 109 - 8 * i + 0.27 * i * i)
    c.rotate(-0.49)
    plate('M-6 0L0 -2.1L6 0L0 2.1Z', i % 3 ? foam : brass)
    c.restore()
  }
  light(803, 76, 5.5)
  light(866, 45, 2.4)
  light(896, 139, 3.5, mint)
  light(719, 105, 2)
}

function armour(a: Inks) {
  const { c, point, plate, line, glaze, mint, navy, brass, sea, foam, deep, iris, gold, light, pearl } = a
  // SAM's pointed shoulder silhouette folds around the forward arch.
  plate(
    'M0 199L84 129L170 89L287 50L315 41L276 110L303 174L258 215L204 162L75 194Z',
    glaze(117, 151, 250, 58, deep, navy, sea, deep),
  )
  plate('M9 179L154 87L241 64L175 98L145 99L57 160Z', glaze(20, 157, 185, 69, mint, navy, sea, foam))
  plate(
    'M74 144L186 79L302 45L266 90L237 111L188 99L151 105Z',
    glaze(183, 67, 207, 111, gold, foam, mint, sea, navy),
  )
  plate('M161 100L298 47L249 77L214 96Z', '#ffffffc9')
  line('M40 157L148 93L292 45L251 80L215 92L191 92', brass, 1.6)
  plate('M174 108L230 105L267 121L306 195L272 171L247 141Z', glaze(229, 105, 289, 171, mint, sea, navy))
  plate('M226 115L266 132L294 187L265 160Z', glaze(254, 122, 267, 174, foam, iris, mint))
  line('M247 109L281 122L296 155L292 163M207 103L226 100L263 109', gold, 1.25)
  plate('M227 202L292 150L322 171L420 239L295 225Z', deep)
  plate('M250 197L303 163L309 181L362 214L297 203Z', glaze(249, 177, 346, 208, mint, sea, navy))
  // Leave a pearl notch at the front return where the body has no UV.
  plate('M0 101L47 123L63 118L45 138L17 141L9 167L14 187L49 222H0Z', pearl)
  plate('M21 142L63 127L46 154L31 183L17 162Z', glaze(29, 137, 33, 174, mint, sea, navy))
  line('M13 181L31 204L63 208', brass, 1.2)
  plate('M203 89L223 82L234 83L261 69L244 85L231 88L229 92L220 87Z', navy, gold, 0.8)
  plate('M222 84L233 85L249 78L241 84L230 89Z', mint)
  light(232, 86, 3.3)
  light(174, 96, 2.3)
  light(256, 139, 1.65)
  // Cool the backdrop immediately around her firefly. Keep the brass
  // armature visible through it near the arch.
  const pool = c.createRadialGradient(270, 132, 4, 270, 132, 50)
  pool.addColorStop(0, deep)
  pool.addColorStop(0.55, navy + 'c0')
  pool.addColorStop(1, sea + '00')
  point(270, 132, 50, pool)
}

function wake(a: Inks) {
  const { plate, line, glaze, navy, deep, mint, sea, brass, gold, foam, iris, light } = a
  // The raised hand and its firefly sit just behind the front arch. Taper
  // the arc before reaching her fingertips and pick it up below the wrist.
  plate(
    'M320 30C262 65 221 117 249 190L219 152L210 101L266 78Z',
    glaze(229, 83, 244, 175, deep, navy, sea, mint),
  )
  plate(
    'M296 50Q183 148 259 195L223 166L219 128L232 102Z',
    glaze(276, 60, 228, 181, mint, foam, iris, mint),
  )
  line('M306 45Q228 100 231 139M243 175Q262 222 355 235', gold, 1.45)
  line('M236 143Q238 123 256 111L282 95', glaze(239, 142, 279, 101, brass, foam, gold + '00'), 1.05)
  light(270, 191, 3)
  light(245, 121, 1.8)
  light(262, 130, 1.95)
  light(270, 121, 1.1)
  light(254, 136, 0.8)
}

// Keep the rim over the suit separate from the hand. The fitting code
// uses its extent as a keep-out area when moving the lettering on coupes.
function rim(a: Inks) {
  const { plate, line, glaze, navy, deep, mint, sea, brass, gold, foam, iris, light } = a
  // Keep the lamp, gold cheek plate and the leading fin of SAM in one
  // unbroken silhouette by curving toward the title.
  plate(
    'M446 219C524 174 562 91 453 8L514 25L531 69Q565 179 446 219Z',
    glaze(514, 47, 529, 187, navy, sea, navy, deep),
  )
  plate(
    'M459 207Q564 131 494 44L515 61L534 102Q539 172 459 207Z',
    glaze(516, 57, 516, 192, mint, foam, mint, sea, iris),
  )
  line('M490 39C561 112 521 185 447 219M515 74Q550 148 466 203', gold, 1.45)
  plate('M431 218Q509 204 540 160L518 185L488 206Z', mint)
  plate(
    'M236 165C282 238 430 254 541 177L513 220L476 250H236Z',
    glaze(246, 189, 539, 191, sea, navy, deep, navy, sea),
  )
  plate('M236 171Q270 210 368 225L292 217L252 190Z', glaze(231, 149, 343, 220, foam, mint, sea))
  plate('M460 215Q514 207 540 177L531 193L510 202Z', glaze(486, 221, 549, 173, iris, mint, foam))
  line('M236 176Q279 228 379 230M485 213L521 206L540 190', gold, 1.2)
  line('M293 210C371 241 497 232 541 172', brass, 1.35)
  light(517, 152, 3.4)
  light(495, 182, 2.1)
  light(468, 204, 2)
}

function insignia(a: Inks) {
  const { line, light, plate, mint, navy, brass } = a
  wings(a, 611, 96, 0.41)
  line('M545 95L572 95L578 97L588 97M634 97L644 97L650 95L677 95', brass, 1.25)
  line('M547 154H580M642 154H675', mint, 1.35)
  for (const x of [543, 679]) plate('M' + x + ' 151l5 3 -5 3 -5 -3Z', navy)
  light(563, 94, 2.2)
  light(653, 95, 2.1)
}

// Distant points and a handful of nearby glints at different offsets from
// the rail. Deterministic positions keep the motif stable at print scale.
function flight(a: Inks) {
  const { line, point, light, glaze, mint, foam, gold, brass } = a
  line('M532 214C704 211 694 91 837 66', glaze(532, 212, 837, 66, foam + '00', gold, brass, foam), 0.72)
  for (let i = 0; i < 32; i++) {
    const t = i / 31,
      u = 1 - t
    const x = 532 * u * u * u + 3 * 704 * u * u * t + 3 * 694 * u * t * t + 837 * t * t * t
    const y = 214 * u * u * u + 3 * 211 * u * u * t + 3 * 91 * u * t * t + 66 * t * t * t
    point(
      x + Math.cos(i * 1.97) * 4,
      y + Math.sin(i * 2.4) * (4 + (i % 9)),
      0.62 + (i % 3) * 0.29,
      i % 4 ? foam : gold,
    )
  }
  light(576, 208, 2.3)
  light(620, 198, 4.2, mint)
  light(656, 173, 1.9)
  light(688, 161, 3.8)
  light(706, 126, 2.2)
  light(760, 93, 2.5)
  light(817, 59, 1.8)
}

function paired(a: Inks, draw: () => void) {
  for (const side of [-1, 1]) {
    a.c.save()
    a.c.translate(500, 0)
    a.c.scale(side, 1)
    draw()
    a.c.restore()
  }
}

function canopy(a: Inks) {
  const { plate, line, point, light, glaze, brass, mint, navy, deep, sea, iris, foam, gold, pearl } = a
  paired(a, () => {
    // On panoramic roofs the painted strip is only 3–4% of the UV width.
    // At height t on Model 3 its centre sits ~369 + 89t³ from the midline.
    const rail = (x: number) => `M${x} 0C${x} 500 ${x} 1000 ${x + 89} 1500`
    line(rail(369), glaze(0, 0, 0, 1500, pearl, mint, sea, navy, deep, mint, pearl), 66)
    line(rail(380), glaze(0, 0, 0, 1500, sea, deep, navy, mint, sea, deep, mint), 21)
    line(rail(373), brass, 4)
    line(rail(365), foam, 3)
    for (let i = 0; i < 17; i++) {
      const t = (i + 1) / 18,
        x = 369 + 89 * t * t * t,
        y = 1500 * t
      if (i % 4 === 1) light(x, y, 5)
      else point(x + 6 * Math.cos(i * 1.8), y, i % 2 ? 2.5 : 1.5, gold)
    }
    // The central diaphanous wing only appears on cars with a solid roof.
    plate(
      'M381 174Q284 290 166 364L31 677L54 742L273 620L336 448Z',
      glaze(354, 220, 47, 707, navy, sea, mint, foam, iris, pearl),
    )
    plate('M12 722Q118 557 316 377L242 552L125 637Z', glaze(7, 722, 330, 387, deep, navy, mint, foam, iris))
    plate('M62 693L315 546L214 683L118 703L129 689Z', glaze(93, 689, 223, 595, sea, mint, pearl))
    plate(
      'M36 760Q212 695 306 622L277 784L173 895L59 861Z',
      glaze(53, 776, 318, 734, navy, sea, mint, iris, foam),
    )
    plate('M119 773L256 709Q168 780 99 814Z', foam)
    plate(
      'M384 660Q221 921 63 877L186 962L321 1119L280 937Z',
      glaze(341, 753, 199, 966, mint, foam, sea, deep),
    )
    plate('M223 925L366 743L323 989L283 886Z', glaze(223, 855, 329, 918, foam, mint, sea, navy))
    line(
      'M48 667L176 464L200 436L284 365L339 235M31 703L263 573L351 454M63 780L234 741L315 641M59 854L178 894L281 761M35 901Q224 1004 369 1205',
      brass,
      4,
    )
    line('M123 601L197 465L267 404M151 625L292 511L332 388M253 924L281 864L387 701', foam, 2.8)
    light(194, 437, 9)
    light(265, 570, 4)
    light(188, 891, 6)
  })
  plate('M500 482L535 695L500 934L465 695Z', glaze(500, 481, 500, 934, sea, deep, navy, mint), brass, 4)
  plate('M500 616L516 701L500 782L484 701Z', mint)
  light(500, 701, 14)
}

function bonnet(a: Inks) {
  const { plate, line, light, glaze, navy, mint, foam, sea, gold, brass, iris, deep, pearl } = a
  paired(a, () => {
    plate('M0 120H396L341 386L173 547L0 673Z', glaze(240, 245, 3, 580, pearl, mint, foam, pearl))
    plate(
      'M17 615Q122 237 443 96L315 367L268 435L166 489Z',
      glaze(334, 221, 72, 506, mint, sea, deep, navy),
    )
    plate('M111 365L275 197L389 149L289 302L220 307Z', glaze(170, 323, 325, 177, sea, mint, foam, iris))
    plate(
      'M37 639L241 379L379 252L317 396L244 484L111 561Z',
      glaze(225, 308, 268, 484, gold, foam, mint, sea, deep),
    )
    plate('M100 562L300 329L260 443L145 512Z', glaze(100, 512, 280, 304, iris, foam, mint))
    line('M27 627L173 391L324 224L363 178M31 644L230 462L301 382L330 314', brass, 4)
    line('M6 662Q169 596 253 507L265 505L340 423', navy, 2)
    line('M0 682Q182 609 261 520L274 516L383 399', brass, 2)
    plate('M78 634Q301 513 435 233L351 408L297 448L301 465L234 535Z', mint)
    plate('M186 449L327 284L290 370L243 401L254 389Z', glaze(240, 426, 303, 292, navy, sea, mint, foam))
    line('M172 475L248 418L274 408L312 337M231 317L272 296L320 236', gold, 3.8)
    for (let i = 0; i < 6; i++) {
      const x = 244 + i * 11,
        y = 371 - i * 16
      plate(`M${x} ${y}l-1 -8 6 -5 1 8Z`, i % 3 ? foam : brass)
    }
    light(288, 319, 9)
    light(223, 483, 6)
    light(127, 583, 4)
    light(189, 537, 2)
  })
}

function keel(a: Inks) {
  const { plate, line, light, glaze, pearl, foam, mint, brass, sea, navy, iris } = a
  // Fold the illustration into the nose, leaving pearl around the Tesla T.
  plate(
    'M144 397Q299 578 500 616Q701 578 856 397L938 747H62Z',
    glaze(500, 416, 500, 648, foam, pearl, pearl),
  )
  paired(a, () => {
    plate(
      'M74 596Q235 548 354 408L301 505L212 559L195 553L143 583Z',
      glaze(75, 576, 354, 427, navy, sea, mint, iris, foam),
    )
    plate('M126 597L244 544L314 500L283 533L231 568Z', glaze(145, 588, 304, 517, foam, mint, sea, navy))
    line('M0 616Q201 578 356 397M136 597L244 544L314 500', brass, 3.6)
    line('M159 570L97 600L49 608M177 588L238 569L248 570L302 541', sea, 2.25)
    light(228, 526, 5)
  })
  light(387, 580, 4.8)
  light(613, 580, 4.8)
}

function valance(a: Inks) {
  const { plate, line, light, glaze, navy, mint, gold, sea, foam, deep, pearl, brass } = a
  paired(a, () => {
    plate('M126 380L223 332L316 206L393 192L375 352L272 416Z', glaze(305, 249, 282, 396, mint, navy, deep))
    plate('M160 365L264 278L346 194L322 285L241 349Z', glaze(197, 327, 337, 252, navy, sea, mint, foam))
    line('M93 397L227 345L280 298L325 198', gold, 4)
    plate('M0 412L275 373L326 392L248 451H0Z', navy)
    plate('M0 402L313 368L247 413H0Z', mint)
    plate('M293 193H410V435H243L285 390L268 348L285 301L266 249Z', pearl)
    line('M274 344L252 361L223 372', gold, 2)
    // Echo the shoulders to either side of a possible front plate.
    plate('M125 298Q204 273 264 237L253 259L168 295Z', glaze(125, 301, 260, 240, foam, mint, sea, navy))
    plate(
      'M118 305L174 302L252 268L234 296L214 303L216 298L174 314Z',
      glaze(125, 308, 236, 285, sea, navy, mint, foam),
    )
    line('M125 301L169 298L257 262M112 318L182 319L215 308', gold, 2.8)
    plate(
      'M0 408L195 385L294 369L278 386L241 393L211 406L169 401Z',
      glaze(0, 408, 272, 374, foam, mint, sea, deep),
    )
    line('M0 409L170 401L207 406L248 392L269 391', brass, 2.1)
    plate('M172 372L232 338L265 311L251 343L229 358Z', glaze(199, 373, 256, 313, navy, sea, mint, foam))
    line('M183 373L231 356L248 339', gold, 1.55)
    light(188, 289, 3)
    light(269, 320, 8)
  })
}

function tail(a: Inks) {
  const { plate, line, light, glaze, navy, mint, pearl, brass, foam, deep, sea } = a
  paired(a, () => {
    plate('M0 346L365 217L450 244V423H0Z', deep)
    plate(
      'M0 330Q218 301 425 106L436 303L264 366H0Z',
      glaze(321, 149, 256, 341, foam, mint, sea, navy, deep),
    )
    plate('M85 302L264 228L405 124L346 232L225 271Z', glaze(113, 309, 383, 135, navy, sea, mint, pearl))
    plate('M39 342Q258 308 435 135L367 245L266 307Z', mint)
    line('M133 314L270 259L343 196L387 132M42 351Q299 313 426 188', brass, 3.5)
    line('M38 334Q265 307 364 206', foam, 2)
    plate('M371 94L446 91V420H193L321 350L348 306L345 264L364 230L355 183Z', corner(a, false))
    // The crest moves with the signature, the wing roots stay under the lamps.
    plate(
      'M160 123L332 108L311 131L298 129L218 161Z',
      glaze(148, 130, 317, 114, pearl, foam, mint, sea, navy),
    )
    plate(
      'M179 187L268 147L323 136L287 170L266 161L239 179Z',
      glaze(182, 180, 317, 129, foam, mint, sea, navy),
    )
    line('M191 139L250 145L310 122M157 197Q280 179 340 141', brass, 2.5)
    light(271, 158, 4)
    light(320, 225, 7)
  })
}

// Author in shared 1000 × 250 body coordinates, but expose tight handles in
// the editor so the owner can select, scale and move small parts precisely.
function detail(
  name: string,
  draw: (a: Inks) => void,
  x: number,
  y: number,
  w: number,
  h: number,
  panelHeight = 250,
) {
  const part: Part = {
    name,
    ratio: w / h,
    draw(c, p) {
      c.scale(1000 / w, 1000 / w)
      c.translate(-x, -y)
      draw(inks(c, p))
    },
  }
  return { part, position: { x: (x + w / 2) / 1000, y: (y + h / 2) / panelHeight, width: w / 1000 } }
}
const glass = detail('炫彩膜 · 叠翼', vanes, 496, 0, 504, 250)
const sam = detail('萨姆 · 肩甲', armour, 0, 22, 425, 225)
const halo = detail('掌心 · 点萤', wake, 204, 25, 156, 214)
const brace = detail('萨姆 · 暮光弧', rim, 234, 3, 308, 247)
const seal = detail('格拉默蝶徽', insignia, 537, 72, 148, 94)
const trail = detail('萤群 · 逐光轨迹', flight, 520, 48, 336, 184)
const prow = detail('前盖 · 翼尖金边', keel, 60, 390, 880, 360, 750)

const edition: Edition = {
  name: '萤海折光',
  paint: {
    base: '#f6fbf5',
    primary: '#57e6cf',
    accent: '#ecc06e',
    line: '#113955',
    coat: 0.89,
    metal: 0.31,
    finish: 'gloss',
  },
  wheels: { style: 'split', finish: 'polished', color: '#e3d4b8' },
  parts: {
    tide: { name: '海盐珠光 · 双层流线', ratio: 4, draw: (c, p) => stream(inks(c, p)) },
    vanes: glass.part,
    armour: sam.part,
    wake: halo.part,
    rim: brace.part,
    crest: seal.part,
    flight: trail.part,
    sky: { name: '晴空翼展', ratio: 4 / 3, draw: (c, p) => bonnet(inks(c, p)) },
    keel: prow.part,
    canopy: { name: '天穹 · 萤轨与翼脉', ratio: 2 / 3, draw: (c, p) => canopy(inks(c, p)) },
    nose: { name: '前唇 · 青色焰流', ratio: 2, draw: (c, p) => valance(inks(c, p)) },
    tail: { name: '尾翼 · 返光', ratio: 2, draw: (c, p) => tail(inks(c, p)) },
    butterfly: { name: '萤光蝶', ratio: 5 / 3, draw: (c, p) => wings(inks(c, p), 500, 300, 7) },
  },
  layers: [
    { part: 'tide', x: 0.5, y: 0.5, width: 1 },
    { part: 'vanes', ...glass.position },
    { part: 'armour', ...sam.position },
    { main: true, x: 0.376, y: 0.659, width: 0.319, rotation: 11 },
    { part: 'wake', slot: 'main-halo', ...halo.position },
    { part: 'rim', slot: 'main-rim', ...brace.position },
    { part: 'flight', ...trail.position },
    { part: 'crest', slot: 'title-crest', ...seal.position },
    {
      text: 'FIREFLY',
      x: 0.611,
      y: 0.507,
      width: 0.139,
      ratio: 5.18,
      font: 'sans',
      color: '#113955',
      spacing: 9,
    },
    {
      text: 'AR-26710',
      slot: 'title-serial',
      x: 0.611,
      y: 0.619,
      width: 0.056,
      ratio: 7.2,
      font: 'sans',
      color: '#156273',
      spacing: 18,
    },
    { face: 'hood', part: 'sky', x: 0.5, y: 0.5, width: 1 },
    { face: 'hood', asset: 'firefly', x: 0.519, y: 0.581, width: 0.598 },
    { face: 'hood', part: 'keel', ...prow.position },
    { face: 'roof', part: 'canopy', x: 0.5, y: 0.5, width: 1 },
    { face: 'front', part: 'nose', x: 0.5, y: 0.5, width: 1 },
    { face: 'front', part: 'butterfly', slot: 'nose-crest', x: 0.5, y: 0.572, width: 0.93 / 7 },
    { face: 'rear', part: 'tail', x: 0.5, y: 0.5, width: 1 },
    { face: 'rear', part: 'butterfly', slot: 'signature-crest', x: 0.5, y: 0.464, width: 0.75 / 7 },
    {
      face: 'rear',
      text: 'FIREFLY',
      slot: 'signature',
      x: 0.5,
      y: 0.559,
      width: 0.175,
      ratio: 7,
      font: 'sans',
      color: '#113955',
      spacing: 22,
    },
  ],
}
export default edition
