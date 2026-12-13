// Bound binary and reconstructed sizes *before* letting the browser's font
// sanitizer decode a local font. Font data never becomes CSS or a fetch URL.
export const maxFontBytes = 24 * 1024 * 1024
export const maxSfntBytes = 48 * 1024 * 1024
const bad = () => Error('字体文件损坏或格式不受支持')
const large = () => Error('单个字体不能超过 24 MB，解压后不能超过 48 MB')

const kinds = {
  0x00010000: 'ttf',
  0x4f54544f: 'otf',
  0x774f4646: 'woff',
  0x774f4632: 'woff2',
} as const

// WOFF2 table directory indices. A literal tag follows index 63.
const tags = [
  'cmap',
  'head',
  'hhea',
  'hmtx',
  'maxp',
  'name',
  'OS/2',
  'post',
  'cvt ',
  'fpgm',
  'glyf',
  'loca',
  'prep',
  'CFF ',
  'VORG',
  'EBDT',
  'EBLC',
  'gasp',
  'hdmx',
  'kern',
  'LTSH',
  'PCLT',
  'VDMX',
  'vhea',
  'vmtx',
  'BASE',
  'GDEF',
  'GPOS',
  'GSUB',
  'EBSC',
  'JSTF',
  'MATH',
  'CBDT',
  'CBLC',
  'COLR',
  'CPAL',
  'SVG ',
  'sbix',
  'acnt',
  'avar',
  'bdat',
  'bloc',
  'bsln',
  'cvar',
  'fdsc',
  'feat',
  'fmtx',
  'fvar',
  'gvar',
  'hsty',
  'just',
  'lcar',
  'mort',
  'morx',
  'opbd',
  'prop',
  'trak',
  'Zapf',
  'Silf',
  'Glat',
  'Gloc',
  'Feat',
  'Sill',
]

export function inspectFont(buffer: ArrayBuffer) {
  const size = buffer.byteLength
  if (size > maxFontBytes) throw large()
  if (size < 48) throw bad()
  const view = new DataView(buffer)
  function tagAt(offset: number) {
    if (offset + 4 > size) throw bad()
    return String.fromCharCode(...new Uint8Array(buffer, offset, 4))
  }
  const signature = view.getUint32(0)
  if (!Object.hasOwn(kinds, signature)) throw bad()
  const format = kinds[signature as keyof typeof kinds]
  const web = format === 'woff' || format === 'woff2'
  const total = web ? view.getUint32(16) : size
  const count = view.getUint16(web ? 12 : 4)
  if (count < 6 || count > 128 || !total) throw bad()
  if (total > maxSfntBytes) throw large()
  if (web) {
    const flavour = view.getUint32(4)
    if ((flavour !== 0x10000 && flavour !== 0x4f54544f) || view.getUint32(8) !== size || view.getUint16(14))
      throw bad()
    const metadata = format === 'woff' ? 24 : 28
    if (view.getUint32(metadata + 8) > maxSfntBytes) throw large()
    if (
      view.getUint32(metadata) + view.getUint32(metadata + 4) > size ||
      view.getUint32(metadata + 12) + view.getUint32(metadata + 16) > size
    )
      throw bad()
  }
  const seen = new Set<string>()
  let expanded = 12 + 16 * count
  const add = (tag: string, length: number) => {
    if (!/^[ -~]{4}$/.test(tag) || seen.has(tag) || !length) throw bad()
    if (tag === 'SVG ' || tag === 'sbix' || tag === 'CBDT')
      throw Error('请使用矢量轮廓字体，暂不支持嵌入图片或 SVG 的字体')
    seen.add(tag)
    expanded += Math.ceil(length / 4) * 4
    if (expanded > maxSfntBytes) throw large()
  }
  if (format === 'woff2') {
    let offset = 48
    function next() {
      if (offset >= size) throw bad()
      return view.getUint8(offset++)
    }
    function uintBase128() {
      let n = 0
      for (let i = 0; i < 5; i++) {
        const part = next()
        if ((!i && part === 128) || n >= 0x2000000) throw bad()
        n = n * 128 + (part & 127)
        if (!(part & 128)) return n
      }
      throw bad()
    }
    let transformed = 0
    for (let i = 0; i < count; i++) {
      const flag = next()
      const index = flag & 63
      const tag = index === 63 ? tagAt(offset) : tags[index]
      if (index === 63) offset += 4
      const length = uintBase128()
      add(tag, length)
      const version = flag >> 6
      const outline = tag === 'glyf' || tag === 'loca'
      const changed = outline ? version !== 3 : version !== 0
      if (changed && (outline ? version !== 0 : tag !== 'hmtx' || version !== 1)) throw bad()
      transformed += changed ? uintBase128() : length
      if (transformed > maxSfntBytes) throw large()
    }
    const compressed = view.getUint32(20)
    if (!compressed || offset + compressed > size) throw bad()
    expanded = Math.max(expanded, transformed)
  } else {
    const directory = web ? 44 : 12
    const stride = web ? 20 : 16
    const start = directory + count * stride
    if (start > size) throw bad()
    const ranges: number[][] = []
    for (let i = 0; i < count; i++) {
      const entry = directory + stride * i
      const tag = tagAt(entry)
      const offset = view.getUint32(entry + (web ? 4 : 8))
      const length = view.getUint32(entry + 12)
      const stored = web ? view.getUint32(entry + 8) : length
      add(tag, length)
      if (!stored || stored > length || offset < start || offset % 4 || offset + stored > size) throw bad()
      if (
        tag === 'head' &&
        stored === length &&
        (length < 54 || view.getUint32(offset + 12) !== 0x5f0f3cf5)
      )
        throw bad()
      ranges.push([offset, offset + stored])
    }
    ranges.sort((a, b) => a[0] - b[0])
    for (let i = 1; i < ranges.length; i++) if (ranges[i][0] < ranges[i - 1][1]) throw bad()
  }
  if (
    !['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name'].every((tag) => seen.has(tag)) ||
    (!(seen.has('glyf') && seen.has('loca')) && !seen.has('CFF ') && !seen.has('CFF2'))
  )
    throw bad()
  return { format, expanded: Math.max(total, expanded) }
}
