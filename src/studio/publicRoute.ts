/** Fragment-only navigation keeps the payload off the HTTP request line.
 * Recognize the envelope before any saved design or API client is opened.
 * Do not fall through to the editor for malformed public links. */
export type PublicRoute =
  | { kind: 'link'; hash: string }
  | { kind: 'work'; id: string; tip?: number }
  | { kind: 'gallery'; id?: string }
  | { kind: 'invalid' }
const idPattern = /^[a-z0-9][a-z0-9_-]{0,63}$/
export function publicRoute(hash: string): PublicRoute | undefined {
  if (!/^#(?:ita|showcase|gallery)(?![a-z0-9_-])/i.test(hash)) return
  if (hash.length > 4096) return { kind: 'invalid' }
  if (hash.startsWith('#ita=')) return { kind: 'link', hash }
  if (hash === '#gallery') return { kind: 'gallery' }
  const work = /^#(showcase|gallery)=([a-z0-9_-]+)(?:&tip=([1-9]))?$/.exec(hash)
  if (!work || !idPattern.test(work[2])) return { kind: 'invalid' }
  const id = work[2]
  if (work[1] === 'gallery') return work[3] ? { kind: 'invalid' } : { kind: 'gallery', id }
  return { kind: 'work', id, ...(work[3] && { tip: Number(work[3]) - 1 }) }
}
export function workHash(id: string, tip?: number) {
  if (!idPattern.test(id) || (tip !== undefined && (!Number.isInteger(tip) || tip < 0 || tip > 8)))
    throw Error('Unknown exhibit')
  return '#showcase=' + id + (tip === undefined ? '' : '&tip=' + (tip + 1))
}
export type PublicActions = {
  view: (id: string, tip?: number) => void
  gallery: (id?: string) => void
  editor: () => void
  prepare: () => Promise<void>
}
