import {
  assertEntry,
  assertReview,
  partKeys,
  versionFailure,
  VersionError,
  type PreparedVersion,
  type VersionEntry,
  type VersionList,
  type VersionManifest,
  type VersionReview,
} from './versionData'

/** A separate database deliberately leaves the editor's idb-keyval autosave,
 * migration backup, favorites and settings untouched. */
export const versionDatabase = 'itastudio:versions:v1'
const tables = ['entries', 'manifests', 'pages', 'references'] as const
type Table = (typeof tables)[number]
type Reference = { uses: number; bytes: number }
type ReadOptions = { signal?: AbortSignal }
type Operation<T> = {
  table: (name: Table) => IDBObjectStore
  get: <V>(req: IDBRequest<V>, receive: (value: V) => void) => void
  done: (result: T) => void
}

function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new VersionError('unavailable'))
    const req = indexedDB.open(versionDatabase, 1)
    let blocked = false
    req.onblocked = () => {
      blocked = true
      reject(new VersionError('blocked'))
    }
    req.onupgradeneeded = () => {
      const db = req.result
      for (const name of tables) db.createObjectStore(name)
    }
    req.onerror = () => reject(versionFailure(req.error, 'unavailable'))
    req.onsuccess = () => {
      const db = req.result
      if (blocked) {
        db.close()
        return
      }
      db.onversionchange = () => db.close()
      resolve(db)
    }
  })
}

// Do not await arbitrary promises inside the transaction. Safari can close
// an idle IDB transaction before the next microtask. Every dependent request
// is enqueued directly inside a request success event.
async function transact<T>(
  stores: Table[],
  mode: IDBTransactionMode,
  task: (op: Operation<T>) => void,
  { signal }: ReadOptions = {},
): Promise<T> {
  signal?.throwIfAborted()
  const reason = mode === 'readonly' ? 'read' : 'write'
  let db: IDBDatabase | undefined
  try {
    db = await connect()
    signal?.throwIfAborted()
    const tx = db.transaction(stores, mode, { durability: mode === 'readwrite' ? 'strict' : 'default' })
    return await new Promise<T>((resolve, reject) => {
      let result: T
      let failure: unknown
      const abort = (error: unknown) => {
        failure ??= error
        try {
          tx.abort()
        } catch {
          /* The transaction is already completing. */
        }
      }
      const cancel = () => abort(signal?.reason)
      signal?.addEventListener('abort', cancel, { once: true })
      tx.onerror = (event) => {
        const error = (event.target as IDBRequest | undefined)?.error
        if (error && !failure) failure = error
      }
      tx.onabort = () => {
        signal?.removeEventListener('abort', cancel)
        // Some engines report only AbortError on pending requests when
        // the quota error is attached to the transaction itself.
        if (tx.error?.name === 'QuotaExceededError') reject(tx.error)
        else reject(failure ?? tx.error ?? new VersionError(reason))
      }
      tx.oncomplete = () => {
        signal?.removeEventListener('abort', cancel)
        resolve(result)
      }
      try {
        task({
          table: (name) => tx.objectStore(name),
          get(req, receive) {
            req.onsuccess = () => {
              if (failure) return
              try {
                receive(req.result)
              } catch (error) {
                abort(error)
              }
            }
          },
          done: (value) => {
            result = value
          },
        })
      } catch (error) {
        abort(error)
      }
    })
  } catch (error) {
    signal?.throwIfAborted()
    throw versionFailure(error, reason)
  } finally {
    db?.close()
  }
}

function validReference(r: Reference) {
  return r && Number.isSafeInteger(r.uses) && r.uses > 0 && Number.isSafeInteger(r.bytes) && r.bytes > 0
}

export async function listVersions(options?: ReadOptions): Promise<VersionList> {
  return transact(
    ['entries', 'references'],
    'readonly',
    ({ table, get, done }) => {
      // The browser only clones short index rows and tiny previews here. Source
      // media and the 3D geometry are not read while browsing the library.
      const entries: VersionEntry[] = []
      let bytes = 0,
        shared = 0,
        skipped = 0
      get(table('entries').getAll(), (rows) => {
        for (const row of rows) {
          try {
            assertEntry(row)
          } catch {
            skipped++
            continue
          }
          entries.push(row)
          bytes += row.metadataBytes
        }
        entries.sort((a, b) => b.created - a.created || b.id.localeCompare(a.id))
        get(table('references').getAll(), (refs: Reference[]) => {
          for (const ref of refs) {
            if (!validReference(ref)) continue
            bytes += ref.bytes
            shared += ref.bytes * (ref.uses - 1)
          }
          done({ entries, bytes, shared, skipped })
        })
      })
    },
    options,
  )
}

function read(id: string, includeMedia: boolean, options?: ReadOptions): Promise<PreparedVersion> {
  return transact(
    includeMedia ? ['entries', 'manifests', 'pages'] : ['entries', 'manifests'],
    'readonly',
    ({ table, get, done }) => {
      get(table('entries').get(id), (entry: VersionEntry | undefined) => {
        if (!entry) throw new VersionError('missing')
        get(table('manifests').get(id), (manifest: VersionManifest | undefined) => {
          if (!manifest || entry.id !== id) throw new VersionError('damaged')
          const pool = new Map<string, Blob>()
          const review = { entry, manifest, pool }
          assertReview(review)
          if (includeMedia) {
            for (const key of partKeys(manifest)) {
              get(table('pages').get(key), (value: Blob | undefined) => {
                if (!(value instanceof Blob)) throw new VersionError('damaged')
                pool.set(key, value)
              })
            }
          }
          done(review)
        })
      })
    },
    options,
  )
}
export async function reviewVersion(id: string, options?: ReadOptions): Promise<VersionReview> {
  const { entry, manifest } = await read(id, false, options)
  return { entry, manifest }
}
export function versionWithMedia(id: string, options?: ReadOptions) {
  return read(id, true, options)
}

const channelName = versionDatabase + ':changed'
function broadcast() {
  // A failure to signal another tab is not a failed commit.
  try {
    const channel = new BroadcastChannel(channelName)
    channel.postMessage('changed')
    channel.close()
  } catch {
    /* Some private browsing modes block BroadcastChannel. */
  }
}

export function watchVersions(handler: () => void): () => void {
  try {
    const channel = new BroadcastChannel(channelName)
    channel.onmessage = handler
    return () => channel.close()
  } catch {
    return () => {}
  }
}

/** A branch and the recovery copy of the outgoing draft are indivisible.
 * Reference counts are per document, not per occurrence inside one file. */
export async function commitVersions(versions: PreparedVersion[], options?: ReadOptions) {
  if (!versions.length) return
  const pages = new Map<string, { uses: number; data?: Blob }>()
  for (const item of versions) {
    assertReview(item)
    for (const key of partKeys(item.manifest)) {
      const old = pages.get(key)
      pages.set(key, { uses: (old?.uses ?? 0) + 1, data: old?.data ?? item.pool.get(key) })
    }
  }
  await transact<void>(
    [...tables],
    'readwrite',
    ({ get, table }) => {
      const index = table('entries')
      const refs = table('references')
      const assets = table('pages')
      for (const { manifest, entry } of versions) {
        // If a different tab deleted the source while we were loading it,
        // abort both writes. Nothing in the open editor has changed yet.
        if (entry.parent)
          get(index.getKey(entry.parent.id), (key) => {
            if (!key) throw new VersionError('missing')
          })
        index.add(entry, entry.id)
        table('manifests').add(manifest, entry.id)
      }
      for (const [key, { uses, data }] of pages) {
        get(refs.get(key), (old: Reference | undefined) => {
          if (old !== undefined && !validReference(old)) throw new VersionError('damaged')
          if (!old) {
            if (!data) throw new VersionError('damaged')
            assets.add(data, key)
            refs.add({ uses, bytes: data.size }, key)
            return
          }
          if (data && old.bytes !== data.size) throw new VersionError('damaged')
          get(assets.getKey(key), (found) => {
            // A valid, identical upload can repair a missing page. A branch
            // without the original bytes must never invent missing content.
            if (found === undefined) {
              if (!data) throw new VersionError('damaged')
              assets.add(data, key)
            }
            refs.put({ ...old, uses: old.uses + uses }, key)
          })
        })
      }
    },
    options,
  )
  broadcast()
}

export async function deleteVersion(id: string, options?: ReadOptions) {
  await transact<void>(
    [...tables],
    'readwrite',
    ({ table, get }) => {
      const refs = table('references')
      const index = table('entries')
      const docs = table('manifests')
      get(index.get(id), (entry: VersionEntry | undefined) => {
        if (!entry) throw new VersionError('missing')
        get(docs.get(id), (manifest: VersionManifest | undefined) => {
          if (!manifest || entry.id !== id) throw new VersionError('damaged')
          assertReview({ entry, manifest })
          for (const part of partKeys(manifest)) {
            get(refs.get(part), (ref: Reference) => {
              if (!validReference(ref)) throw new VersionError('damaged')
              if (ref.uses === 1) {
                table('pages').delete(part)
                refs.delete(part)
              } else refs.put({ ...ref, uses: ref.uses - 1 }, part)
            })
          }
          docs.delete(id)
          index.delete(id)
        })
      })
    },
    options,
  )
  broadcast()
}
