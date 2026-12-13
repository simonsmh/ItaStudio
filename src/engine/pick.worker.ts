import { BufferAttribute, BufferGeometry } from 'three'
import { MeshBVH, type SerializedBVH } from 'three-mesh-bvh'

export interface PickGeometry {
  position: Float32Array
  index?: Uint32Array | Uint16Array
}

// Build off the UI thread. Only copies of local-space positions and triangle
// indices cross the worker boundary, never textures or a user file URL.
self.onmessage = (event: MessageEvent<PickGeometry[]>) => {
  const transfers: Transferable[] = []
  const trees = event.data.map(({ position, index }): SerializedBVH => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(position, 3))
    if (index) g.setIndex(new BufferAttribute(index, 1))
    // Preserve the GLB's exact triangle order and _region attribute indices.
    const bvh = new MeshBVH(g, { indirect: true, targetLeafSize: 12, setBoundingBox: false })
    const data = MeshBVH.serialize(bvh, { cloneBuffers: false })
    data.index = null
    transfers.push(...data.roots, data.indirectBuffer!.buffer as ArrayBuffer)
    return data
  })
  self.postMessage(trees, { transfer: transfers })
}
