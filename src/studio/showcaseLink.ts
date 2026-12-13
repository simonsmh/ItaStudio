/** Share only the curated ID. Discard editor parameters, credentials and any
 * previous fragment, and preserve the app's deployment directory. */
export function showcaseLink(base: string, id: string) {
  const hash = '#showcase=' + encodeURIComponent(id)
  const origin = new URL(base)
  if (origin.protocol !== 'https:' && origin.protocol !== 'http:') return hash
  const url = new URL('.', origin)
  url.username = url.password = ''
  url.hash = hash
  return url.href
}
