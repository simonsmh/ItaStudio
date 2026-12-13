import { Mesh, type BufferGeometry } from 'three'
import { MeshBVH, acceleratedRaycast, type SerializedBVH } from 'three-mesh-bvh'
import type { PickGeometry } from './pick.worker'

// Keep protection occluders in the query. Filtering to paint before raycasting
// lets the ray pass straight through a windscreen to the door on the far side.
function candidates(meshes: Mesh[]) {
  return meshes.filter((mesh) => {
    const g = mesh.geometry
    const position = g.getAttribute('position')
    return (
      mesh.raycast === Mesh.prototype.raycast &&
      !Array.isArray(mesh.material) &&
      !g.groups.length &&
      position &&
      !g.morphAttributes.position &&
      (g.index?.count ?? position.count) >= 3 * 64 &&
      g.drawRange.start === 0 &&
      g.drawRange.count >= (g.index?.count ?? position.count)
    )
  })
}

function snapshot(g: BufferGeometry, transfers: Transferable[]): PickGeometry {
  const p = g.getAttribute('position')
  let position: Float32Array
  if (p.array instanceof Float32Array && !('isInterleavedBufferAttribute' in p) && p.itemSize === 3)
    position = p.array.slice()
  else {
    position = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      position[3 * i] = p.getX(i)
      position[3 * i + 1] = p.getY(i)
      position[3 * i + 2] = p.getZ(i)
    }
  }
  const index = g.index?.array
  const copy = index ? (index instanceof Uint16Array ? index.slice() : new Uint32Array(index)) : undefined
  transfers.push(position.buffer as ArrayBuffer)
  if (copy) transfers.push(copy.buffer)
  return { position, index: copy }
}

export async function indexVehicle(meshes: Mesh[], signal: AbortSignal) {
  const targets = candidates(meshes)
  const shapes = [...new Set(targets.map((o) => o.geometry))]
  if (!shapes.length || signal.aborted) return
  let worker: Worker | undefined
  try {
    worker = new Worker(new URL('./pick.worker.ts', import.meta.url), { type: 'module' })
    const w = worker
    const trees = await new Promise<SerializedBVH[] | undefined>((resolve, reject) => {
      const abort = () => {
        done()
        resolve(undefined)
      }
      const timer = window.setTimeout(() => {
        done()
        reject(Error('pick worker timeout'))
      }, 12000)
      const done = () => {
        clearTimeout(timer)
        signal.removeEventListener('abort', abort)
      }
      signal.addEventListener('abort', abort, { once: true })
      w.onmessage = (e) => {
        done()
        resolve(e.data)
      }
      w.onerror = w.onmessageerror = () => {
        done()
        reject(Error('pick worker failed'))
      }
      const transfers: Transferable[] = []
      try {
        w.postMessage(
          shapes.map((g) => snapshot(g, transfers)),
          transfers,
        )
      } catch (error) {
        done()
        reject(error)
      }
    })
    if (!trees || signal.aborted) return
    for (const [i, g] of shapes.entries())
      g.boundsTree = MeshBVH.deserialize(trees[i], g, { setIndex: false })
  } catch {
    if (signal.aborted) return
    // Browsers that block module workers can still prepare the index once.
    for (const g of shapes)
      try {
        g.boundsTree = new MeshBVH(g, { indirect: true, targetLeafSize: 12 })
      } catch {
        // Unusual imported meshes retain their original Three.js raycaster.
      }
  } finally {
    worker?.terminate()
  }
  for (const mesh of targets) if (mesh.geometry.boundsTree) mesh.raycast = acceleratedRaycast
}
