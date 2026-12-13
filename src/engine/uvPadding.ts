// Half-texel bilinear footprints, filtering at lower mip levels and PNG tile
// seams all need colour outside a UV island. Scale the gutter with the sheet.
export const uvMargin = (size: number) => Math.max(1, Math.round(size / 1024))

// Given an expanded tile, select the nearest covered texel in a bounded disc.
// Entries in depth are finite for rasterized pixels, including transparent
// artwork or a deliberately empty side. Those pixels are protected just like
// opaque ones. Reuse the depth allocation for squared horizontal distances.
// The final vertical pass reads those distances unmodified, so a clipped tile
// edge cannot change the result. If depth is omitted, this is a white mask.
export function cropUV(
  data: Uint32Array<ArrayBuffer>,
  w: number,
  h: number,
  margin: number,
  depth?: Float32Array,
) {
  const stride = w + 2 * margin,
    height = h + 2 * margin
  if (!margin) return new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength)
  const distance = depth ?? new Float32Array(data.length)
  const empty = (margin + 1) ** 2
  for (let y = 0; y < height; y++) {
    const start = y * stride,
      end = start + stride
    let previous = start - margin - 1
    for (let i = start; i < end; i++) {
      const covered = depth ? depth[i] !== -Infinity : data[i] !== 0
      if (covered) {
        distance[i] = 0
        previous = i
      } else if (i - previous <= margin) {
        distance[i] = (i - previous) ** 2
        data[i] = data[previous]
      } else distance[i] = empty
    }
    let next = end + margin
    for (let i = end - 1; i >= start; i--) {
      if (!distance[i]) next = i
      else if ((next - i) ** 2 < distance[i]) {
        distance[i] = (next - i) ** 2
        data[i] = data[next]
      }
    }
  }
  const result = new Uint32Array(w * h)
  const radius = (margin + 0.5) ** 2
  for (let y = 0; y < h; y++) {
    const start = (y + margin) * stride + margin
    for (let x = 0; x < w; x++) {
      const i = start + x
      let best = distance[i],
        source = i
      for (let k = 1; k <= margin && k * k < best; k++) {
        const lo = i - k * stride,
          hi = i + k * stride
        if (distance[lo] + k * k < best) {
          source = lo
          best = distance[lo] + k * k
        }
        if (distance[hi] + k * k < best) {
          source = hi
          best = distance[hi] + k * k
        }
      }
      if (best <= radius) result[y * w + x] = data[source]
    }
  }
  return new Uint8ClampedArray(result.buffer)
}
