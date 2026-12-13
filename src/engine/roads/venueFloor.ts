// Road, sealed concrete, polished stone and pit-lane tarmac respectively.
// The same IDs are consumed by the film shader and the software rasterizer.
export function surfaceId(route: string) {
  return route === 'garage' ? 1 : route === 'showroom' ? 2 : route === 'pits' ? 3 : 0
}
