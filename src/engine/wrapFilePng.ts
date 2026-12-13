// Tesla's image ceiling is stated in MB. Keep the complete PNG, including
// its palette, checksums and headers, within the decimal limit.
export const byteLimit = 1_000_000
export const validTemplate = (width: number, height: number) =>
  Number.isInteger(width) &&
  Number.isInteger(height) &&
  width >= 512 &&
  width <= 1024 &&
  height >= 512 &&
  height <= 1024 &&
  // The official Cybertruck template and examples have a 4:3 UV layout.
  (width === height || 3 * width === 4 * height)

const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
const table = Uint32Array.from({ length: 256 }, (_, index) => {
  for (let i = 0; i < 8; i++) index = index & 1 ? 0xedb88320 ^ (index >>> 1) : index >>> 1
  return index >>> 0
})
function crc(data: Uint8Array, start: number, end: number) {
  let c = -1
  for (let i = start; i < end; i++) c = table[(c ^ data[i]) & 255] ^ (c >>> 8)
  return ~c >>> 0
}

export type Pixels = { width: number; height: number; rgba: Uint8Array }
export type Encoded = { width: number; height: number; mode: string; bytes: Uint8Array<ArrayBuffer> }
export type Palette = { rgb: Uint8Array; alpha: Uint8Array }

// Reject truncated or malformed PNG containers before writing the USB archive.
export function checkPng(data: Uint8Array, expected?: Pick<Pixels, 'width' | 'height'>) {
  if (data.length < 57 || data.length > byteLimit || !signature.every((b, i) => data[i] === b)) return false
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const width = view.getUint32(16),
    height = view.getUint32(20)
  if (!validTemplate(width, height)) return false
  if (expected && (width !== expected.width || height !== expected.height)) return false
  let image = false,
    palette = false
  for (let i = 8; i + 12 <= data.length;) {
    const length = view.getUint32(i)
    const end = i + 8 + length
    if (end + 4 > data.length || crc(data, i + 4, end) !== view.getUint32(end)) return false
    const tag = String.fromCharCode(...data.subarray(i + 4, i + 8))
    if (i === 8) {
      if (tag !== 'IHDR' || length !== 13 || data[26] || data[27] || data[28] > 1) return false
      const depth = data[24],
        colour = data[25]
      if (![0, 2, 3, 4, 6].includes(colour)) return false
      if (
        depth !== 8 &&
        !(depth === 16 && colour !== 3) &&
        !([1, 2, 4].includes(depth) && (colour === 0 || colour === 3))
      )
        return false
    } else if (tag === 'IHDR' || tag === 'acTL') return false
    if (tag === 'PLTE') palette = length > 0 && length <= 768 && length % 3 === 0
    if (tag === 'IDAT' && length) image = true
    if (tag === 'IEND') return image && (data[25] !== 3 || palette) && !length && end + 4 === data.length
    i = end + 4
  }
  return false
}

export function png(width: number, height: number, type: 2 | 3 | 6, raw: Uint8Array, palette?: Palette) {
  const header = new Uint8Array(13)
  const info = new DataView(header.buffer)
  info.setUint32(0, width)
  info.setUint32(4, height)
  header[8] = 8
  header[9] = type
  const chunks: [string, Uint8Array][] = [
    ['IHDR', header],
    ['sRGB', new Uint8Array([0])],
  ]
  if (palette) {
    chunks.push(['PLTE', palette.rgb])
    if (palette.alpha.length) chunks.push(['tRNS', palette.alpha])
  }
  chunks.push(['IDAT', raw], ['IEND', new Uint8Array(0)])
  const bytes = new Uint8Array(chunks.reduce((n, [, data]) => n + 12 + data.length, signature.length))
  bytes.set(signature)
  const out = new DataView(bytes.buffer)
  let i = signature.length
  for (const [tag, data] of chunks) {
    out.setUint32(i, data.length)
    for (let j = 0; j < 4; j++) bytes[i + 4 + j] = tag.charCodeAt(j)
    bytes.set(data, i + 8)
    out.setUint32(i + 8 + data.length, crc(bytes, i + 4, i + 8 + data.length))
    i += 12 + data.length
  }
  return bytes
}
