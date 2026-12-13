// Decode the highest-resolution 2D surface. The editor keeps straight alpha throughout.
export type Pixels = { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }
export function checkSize(width: number, height: number) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    Math.max(width, height) > 16384 ||
    width * height > 72 * 1024 * 1024
  )
    throw Error('图片尺寸超出范围，单边最多 16384，建议使用 8192 × 8192 以内的图片')
}
function target(width: number, height: number): Pixels {
  checkSize(width, height)
  return { width, height, data: new Uint8ClampedArray(width * height * 4) }
}
export function decodeTga(buffer: ArrayBuffer): Pixels {
  const input = new Uint8Array(buffer)
  if (input.length < 18) throw Error('TGA 文件不完整')
  const view = new DataView(buffer),
    w = view.getUint16(12, true),
    h = view.getUint16(14, true)
  const kind = input[2],
    bpp = input[16] / 8,
    desc = input[17]
  const grey = kind === 3 || kind === 11
  if (input[1] || (!grey && kind !== 2 && kind !== 10) || (grey ? bpp !== 1 : bpp !== 3 && bpp !== 4))
    throw Error('支持灰度、24 位或 32 位真彩 TGA，包括 RLE 压缩')
  const result = target(w, h)
  const rgba = result.data
  let at = 18 + input[0],
    n = 0
  while (n < w * h) {
    const packet = kind >= 9 ? input[at++] : 0,
      same = packet & 128,
      count = (packet & 127) + 1
    if (at + (same ? 1 : count) * bpp > input.length || n + count > w * h) throw Error('TGA 像素数据损坏')
    for (let j = 0; j < count; j++, n++) {
      const pos = same ? at : at + j * bpp
      const u = n % w,
        v = Math.floor(n / w)
      const i = ((desc & 32 ? v : h - 1 - v) * w + (desc & 16 ? w - 1 - u : u)) * 4
      rgba[i] = input[pos + (grey ? 0 : 2)]
      rgba[i + 1] = input[pos + (grey ? 0 : 1)]
      rgba[i + 2] = input[pos]
      rgba[i + 3] = bpp === 4 ? input[pos + 3] : 255
    }
    at += (same ? 1 : count) * bpp
  }
  return result
}
function rgb565(n: number) {
  return [((n >>> 11) * 255) / 31, (((n >>> 5) & 63) * 255) / 63, ((n & 31) * 255) / 31, 255]
}
function component(mask: number) {
  const shift = mask ? Math.clz32(mask & -mask) ^ 31 : 0
  const mul = 255 / (mask >>> shift)
  return (v: number) => (mask ? ((v & mask) >>> shift) * mul : 255)
}
export function decodeDds(buffer: ArrayBuffer): Pixels {
  const src = new Uint8Array(buffer),
    reader = new DataView(buffer)
  const u32 = (i: number) => reader.getUint32(i, true)
  if (src.length < 128 || u32(0) !== 0x20534444 || u32(4) !== 124) throw Error('无法识别的 DDS 文件')
  const w = u32(16),
    h = u32(12)
  const code = String.fromCharCode(...src.subarray(84, 88))
  const dx10 = code === 'DX10'
  if (dx10 && src.length < 148) throw Error('DDS 文件头不完整')
  if (u32(112) & 0x200) throw Error('请导入 2D 贴图，暂不支持立方体贴图')
  const format = dx10 ? u32(128) : 0
  const bc =
    code === 'DXT1' || format === 71 || format === 72
      ? 1
      : code === 'DXT3' || format === 74 || format === 75
        ? 2
        : code === 'DXT5' || format === 77 || format === 78
          ? 3
          : 0
  let offset = dx10 ? 148 : 128
  const result = target(w, h),
    rgba = result.data
  if (!bc) {
    const masks =
      format === 28 || format === 29
        ? [255, 65280, 16711680, 4278190080]
        : format === 87 || format === 91
          ? [16711680, 65280, 255, 4278190080]
          : u32(80) & 64 && u32(88) === 32
            ? [u32(92), u32(96), u32(100), u32(104)]
            : null
    if (!masks) throw Error('请导出为 BC1 / BC2 / BC3 或 RGBA8 格式的 DDS')
    if (offset + rgba.length > src.length) throw Error('DDS 像素数据不完整')
    const [red, green, blue, alpha] = masks.map(component)
    for (let i = 0; i < rgba.length; i += 4) {
      const color = u32(offset + i)
      rgba[i] = red(color)
      rgba[i + 1] = green(color)
      rgba[i + 2] = blue(color)
      rgba[i + 3] = alpha(color)
    }
    return result
  }
  const block = bc === 1 ? 8 : 16
  if (offset + Math.ceil(w / 4) * Math.ceil(h / 4) * block > src.length) throw Error('DDS 压缩块不完整')
  for (let by = 0; by < h; by += 4)
    for (let bx = 0; bx < w; bx += 4, offset += block) {
      const pos = offset + block - 8,
        n0 = reader.getUint16(pos, true),
        n1 = reader.getUint16(pos + 2, true)
      const c0 = rgb565(n0),
        c1 = rgb565(n1),
        bits = u32(pos + 4)
      const third = bc !== 1 || n0 > n1
      const palette = [
        c0,
        c1,
        c0.map((c, i) => (third ? (2 * c + c1[i]) / 3 : (c + c1[i]) / 2)),
        third ? c0.map((c, i) => (c + 2 * c1[i]) / 3) : [0, 0, 0, 0],
      ]
      const a = [src[offset], src[offset + 1]]
      if (bc === 3) {
        const d = a[0] > a[1] ? 7 : 5
        for (let i = 1; i < d; i++) a.push(((d - i) * a[0] + i * a[1]) / d)
        if (d === 5) a.push(0, 255)
      }
      for (let i = 0; i < 16; i++) {
        const x = bx + (i % 4),
          y = by + (i >> 2)
        if (x >= w || y >= h) continue
        const dst = (y * w + x) * 4,
          c = palette[(bits >>> (2 * i)) & 3]
        rgba[dst] = c[0]
        rgba[dst + 1] = c[1]
        rgba[dst + 2] = c[2]
        if (bc === 1) rgba[dst + 3] = c[3]
        if (bc === 2) rgba[dst + 3] = ((src[offset + (i >> 1)] >>> ((i % 2) * 4)) & 15) * 17
        if (bc === 3) {
          const idx = offset + 2 + ((i * 3) >> 3)
          rgba[dst + 3] = a[(reader.getUint16(idx, true) >>> ((i * 3) & 7)) & 7]
        }
      }
    }
  return result
}
