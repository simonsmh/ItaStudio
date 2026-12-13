import { createStore, get } from 'idb-keyval'
import { readAutosave } from './sceneMigration'
import type { CameraState, Project } from './types'

// Keep the original IndexedDB database, store and both migration keys.
// A small separate token avoids cloning every image and GLB a second time
// just to detect another tab's write. The store does not open until read().
const data = createStore('keyval-store', 'keyval')
const tokenKey = 'itastudio:active:revision:v1'
type RecordData = {
  project: Project
  favorites: string[]
  recent: string[]
  poster?: { image: string; aspect: number }
  camera?: CameraState
}
type Session = { key: string; token: number | undefined }
export async function readDraft() {
  // Detect a writer between the old-slot lookup and the current-slot read.
  // The last check may race a later writer, which the write transaction covers.
  for (let attempt = 0; attempt < 3; attempt++) {
    const token = await get<number>(tokenKey, data)
    const value = await readAutosave((key) => get(key, data))
    if (token === (await get<number>(tokenKey, data))) {
      return { session: { key: value.key, token }, design: value.design }
    }
  }
  throw Error('当前草稿已在另一标签页更改')
}
export type DraftSession = Session
export function writeDraft(session: Session, record: RecordData): Promise<boolean> {
  return data(
    'readwrite',
    (store) =>
      new Promise<boolean>((resolve, reject) => {
        const tx = store.transaction
        const request = store.get(tokenKey)
        const token = (session.token ?? 0) + 1
        let stored = false
        request.onsuccess = () => {
          if (request.result !== session.token) return
          try {
            store.put(record, session.key)
            store.put(token, tokenKey)
            stored = true
          } catch (error) {
            tx.abort()
            reject(error)
          }
        }
        tx.onabort = () => reject(tx.error ?? Error('Autosave aborted'))
        tx.oncomplete = () => {
          if (stored) session.token = token
          resolve(stored)
        }
      }),
  )
}
