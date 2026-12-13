export function group(a: { game: string; name: string; label?: string }) {
  const key = a.game + '#' + a.name.split(' · ')[0]
  let id = 0
  for (const c of key) id = (Math.imul(31, id) + c.charCodeAt(0)) >>> 0
  return id % 5
}
