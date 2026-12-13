// Device preferences. Project files describe the artwork and lighting, never
// the GPU which happened to be displaying them.
export const qualities = ['low', 'adaptive', 'high', 'ultra'] as const
export type Quality = (typeof qualities)[number]
export const qualityNames: Record<Quality, string> = {
  low: '流畅',
  adaptive: '自适应',
  high: '高质量',
  ultra: '极致',
}
export const detailed = (quality: Quality) => quality === 'high' || quality === 'ultra'
export interface GraphicsOptions {
  quality: Quality
  road: Quality | 'follow'
  clarity: boolean
}
export const defaultGraphics: GraphicsOptions = { quality: 'adaptive', road: 'follow', clarity: false }
export const graphicsKey = 'itastudio:graphics:v1'
export function validQuality(input: unknown): input is Quality {
  return qualities.some((q) => input === q)
}
export function readGraphics(raw: string | null, search = ''): GraphicsOptions {
  let data: Partial<GraphicsOptions> | null = null
  try {
    data = raw && JSON.parse(raw)
  } catch {
    /* Old preferences are disposable. */
  }
  const query = new URLSearchParams(search)
  const preset = query.get('quality')
  const focus = query.get('clarity')
  return {
    quality: validQuality(preset)
      ? preset
      : validQuality(data?.quality)
        ? data.quality
        : defaultGraphics.quality,
    road: validQuality(data?.road) ? data.road : 'follow',
    clarity: focus === '1' || (focus !== '0' && data?.clarity === true),
  }
}
function initial() {
  if (typeof window === 'undefined') return { ...defaultGraphics }
  let saved: string | null = null
  try {
    saved = window.localStorage.getItem(graphicsKey)
  } catch {
    /* Private browsing can disable storage. */
  }
  return readGraphics(saved, window.location?.search)
}
class Graphics {
  // Last verified tier of the active view, never a saved preference.
  recommended: Quality = 'adaptive'
  private value = initial()
  private listeners = new Set<() => void>()
  snapshot = () => this.value
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  set(patch: Partial<GraphicsOptions>, persist = true) {
    const next = { ...this.value, ...patch }
    if (
      !validQuality(next.quality) ||
      (next.road !== 'follow' && !validQuality(next.road)) ||
      typeof next.clarity !== 'boolean'
    )
      throw Error('不支持的画质设置')
    if (persist && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(graphicsKey, JSON.stringify(next))
      } catch {
        /* Still applies to this tab. */
      }
      // A test link is an initial override. An explicit selection must also
      // survive reloading that same URL without affecting a shared design.
      try {
        const url = new URL(window.location.href)
        if (url.searchParams.has('quality') || url.searchParams.has('clarity')) {
          url.searchParams.delete('quality')
          url.searchParams.delete('clarity')
          window.history.replaceState(window.history.state, '', url)
        }
      } catch {
        /* A sandboxed tab can disallow URL changes. */
      }
    }
    if (
      next.quality === this.value.quality &&
      next.clarity === this.value.clarity &&
      next.road === this.value.road
    )
      return
    this.value = next
    for (const fn of this.listeners) fn()
  }
  forRoad() {
    const { quality, road } = this.value
    return road === 'follow' ? quality : road
  }
}
export const graphics = new Graphics()
