import { paintDistrict, panels, type Panel } from './signworks'
import * as T from 'three'
import { randomSource, type DistrictStyle, type Sign } from './style'

// A shop's props, front, side sign and upper floors share a UV atlas. The two
// stock images are upright wall materials inside the shells, never backdrops.
const W = 3072,
  H = 2816
export type UV = readonly [number, number, number, number]
function region(x: number, y: number, w: number, h: number, inset = 3): UV {
  return [(x + inset) / W, 1 - (y + h - inset) / H, (x + w - inset) / W, 1 - (y + inset) / H]
}
export function districtPanel(name: Panel): UV {
  const [x, y, w, h] = panels[name]
  return region(x, y, w, h, 3)
}
function quarterWindow(id: 'cabin' | 'train', index: number): UV {
  const [x, y, w, h] = panels[id]
  return region(x + (index % 2) * w * 0.5, y + Math.floor(index / 2) * h * 0.5, w * 0.5, h * 0.5, 2)
}
export const cabinWindow = (index: number) => quarterWindow('cabin', index)
export const carriageWindow = (index: number) => quarterWindow('train', index)
export const fascia = (i: number) => region((i % 3) * 512, Math.floor(i / 3) * 128, 512, 128)
export const blade = (i: number) => region(1536 + (i % 12) * 128, Math.floor(i / 12) * 512, 128, 512)
export const product = (i: number) =>
  region((i % 3) * 512, 1280 + (Math.floor(i / 3) * 1024) / 3, 512, 1024 / 3, 6)
export const room = (i: number) => region(1536 + (i % 4) * 384, 1280 + Math.floor(i / 4) * 256, 384, 256, 6)
const surface = (i: number) => region(i * 256, 1024, 256, 256, 1)
export const white = region(64, 1088, 128, 128, 63)
const scan = (i: number) => region(i * 512, 2304, 512, 512, 1)
export const grille = surface(1),
  stone = surface(2),
  oak = scan(2),
  brick = scan(4)
export const pavers = scan(0),
  limestone = scan(1),
  bark = scan(3),
  concrete = scan(5)
export const trim = surface(5),
  litWall = surface(6),
  wall = surface(7),
  noren = surface(8),
  menu = surface(9),
  wayfinding = surface(10),
  traffic = surface(11)

type Canvas = CanvasRenderingContext2D
function fill(c: Canvas, color: string | CanvasGradient, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

// Waterfront districts use the space otherwise occupied by blade signs.
// One continuous crop per elevation, aligned to full bays. The extra row and
// column on every side keep the mip chain away from neighbouring materials.
export function officeGlass(cols: number, rows: number, seed: number): UV {
  const random = randomSource(Math.imul(seed, 0x434991f5))
  const width = Math.min(94, cols)
  const height = Math.min(62, rows)
  const u = 1 + Math.floor(random() * (95 - width))
  const v = 1 + Math.floor(random() * (63 - height))
  return region(1536 + u * 16, v * 16, width * 16, height * 16, 0)
}

function officeLights(c: Canvas, night: boolean) {
  const r = randomSource(9157)
  const cool = ['#627fc4', '#8aabd9', '#bcd6f9', '#88a3c6', '#649bd6']
  const warm = ['#ffc071', '#e4a682', '#ffce89', '#ee9367', '#ffc8a1']
  const unlit = night
    ? ['#152546', '#182344', '#0f1628', '#141e34', '#25365a']
    : ['#384c61', '#53657d', '#475b74', '#576d89', '#71849c']
  const daylight = ['#728eaf', '#9eafbd', '#8f9ab2', '#869bb3', '#9caab8']
  fill(c, night ? '#0b1225' : '#384252', 1536, 0, 1536, 1024)
  for (let row = 0; row < 64; row++) {
    const y = row * 16
    const occupancy = 0.08 + 0.49 * r()
    fill(c, night ? '#1c2a45' : '#808b99', 1536, y + 14, 1536, 1)
    // Adjacent rooms often share the same lighting circuit. A few drawn
    // shades, desk silhouettes and ceiling strips break up the repetition.
    for (let col = 0; col < 96;) {
      const count = Math.min(96 - col, 1 + Math.floor(r() * 5))
      const on = r() < occupancy,
        gold = r() < 0.36
      const palette = night ? (gold ? warm : cool) : daylight
      const tint = palette[Math.floor(r() * palette.length)]
      for (let j = 0; j < count; j++) {
        const x = 1536 + col++ * 16
        const lit = on ? r() > 0.12 : r() < 0.055
        fill(c, lit ? tint : unlit[Math.floor(r() * unlit.length)], x + 1, y + 1, 15, 12)
        if (lit) {
          fill(c, gold ? '#ffefcd' : '#d5efff', x + 2, y + 1, 13, 2)
          if (r() < 0.38) fill(c, '#1018327a', x + 1, y + 1, 15, 3 + Math.floor(r() * 5))
          const seat = 2 + Math.floor(r() * 5)
          fill(c, '#0b152697', x + seat, y + 6 + (seat % 4), 3 + seat, 4)
        }
        fill(c, '#0e1c325c', x + 8, y + 1, 1, 12)
        fill(c, '#09132582', x + 1, y + 11, 15, 2)
      }
    }
  }
}

function font(
  c: Canvas,
  text: string,
  size: number,
  weight: number,
  serif: boolean,
  x: number,
  y: number,
  width: number,
) {
  c.font =
    weight +
    ' ' +
    size +
    'px ' +
    (serif
      ? '"Georgia","Noto Serif CJK JP","Songti SC","Yu Mincho",serif'
      : '"Arial","Noto Sans CJK JP","PingFang SC","Microsoft YaHei",sans-serif')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, x, y, width)
}

function paintSign(c: Canvas, sign: Sign, i: number, style: DistrictStyle, vertical: boolean) {
  const w = vertical ? 128 : 512,
    h = vertical ? 512 : 128
  const accent = '#' + sign.hue.toString(16).padStart(6, '0')
  const linen = sign.serif ? '#f9f2de' : '#f1f8ff'
  const west = style.office || style.european || style.garden
  const vibrant = style.neon || style.garage
  const dark = ['#150e25', '#161a1f', '#130f12', '#142126', '#1b121e', '#181728'][i % 6]
  const pastel = vertical ? i % 4 === 2 : i % 5 === 2
  const ink = vertical ? i % 3 === 0 : i % 5 === 1
  const solid = !west && vibrant && i !== 21 && ink
  const fg = pastel ? dark : solid ? linen : accent
  fill(c, pastel ? linen : solid ? accent : dark, 0, 0, w, h)
  const wash = c.createLinearGradient(0, 0, vertical ? w : 0, vertical ? 0 : h)
  wash.addColorStop(0, '#110a1660')
  wash.addColorStop(0.26, '#00000000')
  wash.addColorStop(0.74, '#ffffff08')
  wash.addColorStop(1, '#02001199')
  fill(c, wash, 0, 0, w, h)
  if (i % 3 !== 1) {
    c.strokeStyle = pastel ? accent : fg
    c.lineWidth = 2.4
    c.strokeRect(9, 9, w - 18, h - 18)
    if (sign.serif) {
      c.lineWidth = 0.8
      c.strokeRect(13, 13, w - 26, h - 26)
    }
  } else {
    fill(c, pastel ? accent : fg, 6, 4, w - 12, 3)
    fill(c, pastel ? accent : fg, 6, h - 7, w - 12, 3)
  }
  const glowing = !pastel && !solid && style.night
  const title = vertical ? sign.title.replaceAll(' ', '') : sign.title
  function drawTitle() {
    if (vertical) {
      const step = 408 / title.length
      if (!west && !style.garage) {
        for (let j = 0; j < title.length; j++) {
          const dash = title[j] === 'ー'
          if (dash) {
            c.save()
            c.translate(64, 38 + (j + 0.5) * step)
            c.rotate(Math.PI / 2)
          }
          font(
            c,
            title[j],
            Math.min(step * 0.9, 94),
            sign.serif ? 600 : 800,
            sign.serif,
            dash ? 0 : 64,
            dash ? 0 : 38 + (j + 0.5) * step,
            97,
          )
          if (dash) c.restore()
        }
      } else {
        c.save()
        c.translate(66, 223)
        c.rotate(-Math.PI / 2)
        font(c, sign.title, 66, 700, sign.serif, 0, 0, 382)
        c.restore()
      }
    } else font(c, title, 64, sign.serif ? 600 : 800, sign.serif, 256, 53, 443)
  }
  if (glowing) {
    c.fillStyle = accent
    c.shadowColor = accent
    c.shadowBlur = vertical ? 24 : 14
    drawTitle()
    c.shadowBlur = 5
    drawTitle()
    c.shadowBlur = 0
    c.fillStyle = linen
    c.globalAlpha = 0.58
  } else c.fillStyle = fg
  drawTitle()
  c.globalAlpha = 1
  if (vertical) {
    fill(c, pastel ? accent : fg, 26, 454, 76, 2)
    c.fillStyle = pastel ? dark : linen
    font(c, style.garage ? 'BAY' : i % 3 === 0 ? '1F' : '2F', 23, 800, false, 64, 477, 88)
    for (let j = 0; j < 3; j++) fill(c, fg, 42 + j * 18, 24, 8, 4)
  } else {
    c.fillStyle = pastel ? dark : linen
    font(c, sign.caption, 17, 600, false, 256, 98, 420)
    if (i % 3 === 1) {
      for (const side of [26, 468]) {
        fill(c, fg, side, 48, 19, 2)
        fill(c, fg, side, 56, 19, 2)
      }
    }
  }
}

function wallpaper(c: Canvas, index: number, style: DistrictStyle, r: () => number) {
  fill(c, '#fff', 0, 0, 256, 256)
  if (index === 0) return
  const edge = c.createLinearGradient(0, 0, 0, 256)
  edge.addColorStop(0, '#090716a0')
  edge.addColorStop(0.13, '#1e132900')
  edge.addColorStop(0.84, '#160e2300')
  edge.addColorStop(1, '#110a1380')
  if (index === 1) {
    for (let i = 0; i < 32; i++) {
      fill(c, '#c7c7c8', 0, i * 8, 256, 8)
      fill(c, '#4b4a50', 0, i * 8, 256, 2)
      fill(c, '#f8f8ff', 0, i * 8 + 2, 256, 1)
    }
  } else if (index === 2 || index === 4) {
    const masonry = index === 4
    const w = masonry ? 32 : 64,
      h = masonry ? 12.8 : 32
    fill(c, masonry ? '#98827c' : '#5e6066', 0, 0, 256, 256)
    for (let i = 0; i < 256 / h; i++)
      for (let j = -1; j < 256 / w; j++) {
        const x = j * w + ((i % 2) * w) / 2,
          y = i * h
        const l = Math.floor(196 + r() * 38)
        fill(
          c,
          masonry
            ? 'hsl(' + (12 + r() * 13) + 'deg 24% ' + (33 + r() * 28) + '%)'
            : 'rgb(' + [l, l, l + 1].join(' ') + ')',
          x + 1,
          y + 1,
          w - 1,
          h - 1,
        )
        fill(c, '#fff4', x + 1, y + 1, w - 1, 1)
        fill(c, '#0002', x + 1, y + h - 1, w - 1, 1)
      }
  } else if (index === 3) {
    for (let i = 0; i < 256; i++) {
      const l = Math.floor(55 + 8 * Math.sin(i * 0.4) + r() * 24)
      fill(c, 'hsl(27deg 42% ' + l + '%)', i, 0, 1, 256)
      if (i % 16 === 0) fill(c, '#39241b', i, 0, 1, 256)
      else for (let j = 0; j < 4; j++) fill(c, '#45160e1f', i, r() * 225, 0.7, 8 + r() * 56)
    }
  } else if (index === 5) {
    fill(c, '#a0a0a0', 0, 0, 256, 256)
    for (let i = 0; i < 256; i += 8) {
      fill(c, '#636365', i, 0, 3, 256)
      fill(c, '#ddd', i + 3, 0, 1, 256)
    }
    fill(c, edge, 0, 0, 256, 256)
  } else if (index === 6 || index === 7) {
    const { night } = style
    fill(c, night ? '#141723' : '#36434d', 0, 0, 256, 256)
    for (let y = 0; y < 16; y++) {
      const light = r() * (index === 6 ? 0.74 : 0.32)
      for (let x = 0; x < 16; x++) {
        const inside = r() < light
        const blue = r() < 0.72
        const brightness = night
          ? inside
            ? 36 + r() * 42
            : 13 + r() * 15
          : inside
            ? 45 + r() * 16
            : 31 + r() * 20
        const hue = inside && !blue ? 32 : 213 + r() * 23
        const a = 16 * x + 1,
          b = 16 * y + 1
        fill(c, 'hsl(' + hue + 'deg ' + (night ? 44 : 21) + '% ' + brightness + '%)', a, b, 14, 12)
        if (inside) {
          fill(c, blue ? '#dbf7ffcf' : '#ffefc2e0', a + 1, b, 12, 2)
          if (r() < 0.6) fill(c, '#14132180', a + 4, b, 1, 12)
          for (let j = 0; j < 4; j++) fill(c, '#0104226a', a + r() * 10, b + 6 + r() * 3, 3, 4)
        } else fill(c, '#0f1b3380', a + 5, b, 1, 12)
        fill(c, '#0b0e157f', a, b + 11, 14, 2)
        fill(c, '#afcadf2a', a, b + 13, 14, 1)
      }
    }
  } else if (index === 8) {
    for (let i = 0; i < 256; i++) {
      const l = 22 + 5 * Math.cos(i * 0.143) + 4 * Math.sin(1.7 + i * 0.33) + r() * 2
      fill(c, 'hsl(235deg 42% ' + l + '%)', i, 0, 1, 256)
    }
    c.save()
    c.translate(128, 134)
    for (let i = 0; i < 5; i++) {
      c.rotate(Math.PI * 0.4)
      c.beginPath()
      c.moveTo(0, -7)
      c.quadraticCurveTo(-29, -33, -13, -50)
      c.lineTo(-3, -56)
      c.lineTo(0, -48)
      c.lineTo(3, -56)
      c.quadraticCurveTo(36, -49, 0, -7)
      c.fillStyle = '#ffdae1'
      c.fill()
    }
    c.restore()
    fill(c, '#71687d', 0, 8, 256, 2)
  } else if (index === 9) {
    fill(c, '#1b171a', 0, 0, 256, 256)
    c.strokeStyle = '#e5c394'
    c.lineWidth = 2
    c.strokeRect(6, 6, 244, 244)
    c.fillStyle = '#f6cf9d'
    font(c, style.neon ? 'お品書き' : style.water ? '今日推荐' : 'SPECIALS', 24, 600, true, 128, 36, 224)
    for (let k = 0; k < 5; k++) {
      fill(c, '#e5c394', 20, 69 + k * 37, 76 + r() * 53, 4)
      fill(c, '#fcf3e176', 20, 78 + k * 37, 48 + r() * 86, 2)
      c.fillStyle = '#edd4aa'
      font(c, k + 6 + '.00', 13, 400, false, 205, 73 + k * 37, 45)
    }
  } else if (index === 10) {
    fill(c, style.water ? '#087263' : '#16418c', 0, 0, 256, 256)
    c.strokeStyle = '#fff'
    c.lineWidth = 3
    c.strokeRect(5, 7, 246, 242)
    c.fillStyle = '#fff'
    const roads = style.water
      ? ['外滩', 'The Bund', '浦东', 'Pudong']
      : style.european || style.office
        ? ['Centre', 'CITY CENTRE', 'Gare', 'STATION']
        : ['新宿', 'Shinjuku', '渋谷', 'Shibuya']
    font(c, roads[0], 36, 700, false, 126, 52, 150)
    font(c, roads[1], 21, 600, false, 128, 95, 147)
    font(c, roads[2], 36, 700, false, 121, 173, 145)
    font(c, roads[3], 21, 600, false, 120, 213, 145)
    fill(c, '#fff', 5, 125, 246, 2)
    c.beginPath()
    c.moveTo(27, 100)
    c.lineTo(27, 34)
    c.moveTo(15, 54)
    c.lineTo(27, 34)
    c.lineTo(39, 54)
    c.moveTo(189, 183)
    c.lineTo(239, 183)
    c.moveTo(223, 166)
    c.lineTo(239, 183)
    c.lineTo(223, 200)
    c.lineWidth = 5
    c.stroke()
  } else {
    fill(c, '#efefea', 0, 0, 256, 256)
    c.strokeStyle = '#d62431'
    c.lineWidth = 24
    c.beginPath()
    c.arc(128, 128, 110, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = '#19274c'
    font(c, '50', 121, 700, false, 128, 139, 142)
  }
  if (index <= 5)
    for (let j = 0; j < 2300; j++)
      fill(c, j % 2 ? '#42374020' : '#fff4', r() * 256, r() * 256, r() * 2, 0.8)
}

export function createAtlas(style: DistrictStyle) {
  // Begin local asset decoding while the vector signs are typeset.
  const images = ['stock', 'rooms', 'surfaces'].map(async (name) => {
    const image = new Image()
    image.decoding = 'async'
    image.src = import.meta.env.BASE_URL + 'roads/city/' + name + '.webp'
    try {
      await image.decode()
      return image
    } catch {
      return null
    }
  })
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
  fill(c, '#251b22', 0, 0, W, H)
  const r = randomSource(4711)
  style.signs.forEach((sign, i) => {
    c.save()
    c.translate((i % 3) * 512, Math.floor(i / 3) * 128)
    paintSign(c, sign, i, style, false)
    c.restore()
    if (style.neon) {
      c.save()
      c.translate(1536 + (i % 12) * 128, Math.floor(i / 12) * 512)
      paintSign(c, sign, i, style, true)
      c.restore()
    }
  })
  // A separate small canvas avoids an expensive full atlas snapshot on
  // platforms where a same-canvas drawImage triggers a GPU readback.
  const cell = document.createElement('canvas')
  cell.width = cell.height = 256
  const tile = cell.getContext('2d', { alpha: false, willReadFrequently: true })!
  const fallback = [2, 2, 3, 3, 4, 2]
  for (let i = 0; i < 12; i++) {
    tile.save()
    wallpaper(tile, i, style, r)
    tile.restore()
    c.drawImage(cell, i * 256, 1024)
    for (let j = 0; j < fallback.length; j++)
      if (i === fallback[j]) c.drawImage(cell, j * 512, 2304, 512, 512)
  }
  if (style.water) officeLights(c, style.night)
  const texture = new T.CanvasTexture(canvas)
  texture.name = 'District · architecture and lightboxes'
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  let alive = true
  const ready = Promise.all(images).then((maps) => {
    if (!alive) return
    maps.forEach((map, i) => {
      if (map) c.drawImage(map, i === 2 ? 0 : 1536 * i, i === 2 ? 2304 : 1280)
    })
    paintDistrict(c, style)
    texture.needsUpdate = true
  })
  return {
    texture,
    ready,
    dispose() {
      alive = false
      texture.dispose()
      canvas.width = canvas.height = 1
    },
  }
}
