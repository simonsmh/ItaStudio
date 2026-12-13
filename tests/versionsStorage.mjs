/**
 * Real-browser IndexedDB and failure injection on a LOCAL Vite development
 * server. No workspace account, normal browser profile or editor autosave.
 * URL=http://127.0.0.1:5173/ ENGINE=cpu node tests/versionsStorage.mjs
 */
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

assert.ok(
  process.env.URL && ['localhost', '127.0.0.1', '[::1]'].includes(new URL(process.env.URL).hostname),
  'Set URL to a local Vite development server, with a trailing slash.',
)
const { page, base, log, close, errors } = await launch()
try {
  // Open Vite's HTML shell. Skip the normal UI bootstrap so the editor's
  // 3D renderer and autosave are never involved in a storage test.
  await page.route('**/src/main.tsx*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export {}' }),
  )
  await page.goto(base)
  const evidence = await page.evaluate(async () => {
    const [{ projectTemplate }, api, vault, data] = await Promise.all([
      import('/src/studio/layout.ts'),
      import('/src/studio/versions.ts'),
      import('/src/studio/versionVault.ts'),
      import('/src/studio/versionData.ts'),
    ])
    const {
      saveVersion,
      deleteVersion,
      branchVersion,
      exportVersion,
      listVersions,
      readVersion,
      reviewVersion,
      currentReview,
      compareVersions,
      copySharedVersion,
      saveDraftVersion,
    } = api
    const check = (value, reason) => {
      if (!value) throw Error(reason)
    }
    async function fails(fn, code) {
      try {
        await fn()
      } catch (error) {
        check(error.code === code, 'expected ' + code + ', got ' + error.code + ' ' + error.message)
        return
      }
      throw Error('expected failure ' + code)
    }
    check((await listVersions()).entries.length === 0, 'test context must be isolated')
    const pageBytes = 768 * 1024
    const amount = pageBytes * 16 + 55
    const specimen = new Uint8Array(amount)
    for (let j = 0; j < amount; j += 65536) crypto.getRandomValues(specimen.subarray(j, j + 65536))
    let image = 'data:image/png;base64,'
    for (let j = 0; j < amount; j += 24576)
      image += btoa(String.fromCharCode(...specimen.subarray(j, j + 24576)))
    const project = projectTemplate(true)
    project.uploads.push({
      id: 'qa-large',
      name: 'local',
      width: 2048,
      height: 2048,
      type: 'custom',
      game: 'QA',
      image,
      thumb: 'data:image/webp;base64,AAA=',
    })
    const camera = { view: 'left', angle: 1.15, pitch: 0.23, panX: 0.11, panY: -0.22, zoom: 1.03 }
    const capture = { project, camera, vehicle: 'Roadster' }
    const title = (name) => ({ title: name, note: 'storage QA' })
    const [one, two] = await Promise.all([
      saveVersion(capture, title('A')),
      saveVersion(capture, title('B')),
    ])
    const stored = await listVersions()
    check(stored.entries.length === 2, 'concurrent commits missing')
    check(stored.shared === amount + 2, 'shared byte count')
    check(stored.bytes < amount * 1.01, 'media should only be stored once')
    const unchanged = compareVersions(
      (await reviewVersion(one.entry.id)).manifest,
      (await currentReview(capture)).manifest,
    )
    check(
      !unchanged.fields.length && !unchanged.layers.length,
      'live draft comparison writes or mutates data',
    )
    const change = await readVersion(two.entry.id)
    change.project.name = 'private edit'
    check(
      (await readVersion(two.entry.id)).project.name === project.name,
      'read should return an independent draft',
    )
    const exported = await exportVersion(one.entry.id)
    check(exported.file.size === one.entry.bytes, 'portable size mismatch')
    check(JSON.parse(await exported.file.text()).uploads[0].image === image, 'changed portable content')
    const outgoing = { ...capture, project: { ...project, name: 'other', uploads: [] } }
    await fails(
      () => branchVersion(one.entry.id, title('race'), outgoing, { isCurrent: () => false }),
      'changed',
    )

    // Force quota exhaustion precisely between the recovery and branch
    // writes. Check that the entire transaction, including indexes, aborts.
    const add = IDBObjectStore.prototype.add
    let wroteBackup = false
    try {
      IDBObjectStore.prototype.add = function (value, key) {
        if (this.name === 'entries' && value.kind === 'safety') wroteBackup = true
        if (this.name === 'entries' && ['branch', 'shared'].includes(value.kind))
          throw new DOMException('quota', 'QuotaExceededError')
        return add.call(this, value, key)
      }
      await fails(() => branchVersion(one.entry.id, title('low space'), outgoing), 'quota')
      await fails(() => copySharedVersion(outgoing, title('low space'), outgoing), 'quota')
    } finally {
      IDBObjectStore.prototype.add = add
    }
    check(wroteBackup, 'quota test did not reach second write')
    check(
      JSON.stringify(await listVersions()) === JSON.stringify(stored),
      'failed write left partial records',
    )

    const stale = data.prepareBranch(one, title('lost source'))
    await deleteVersion(one.entry.id)
    await fails(() => vault.commitVersions([stale]), 'missing')
    check((await listVersions()).shared === 0, 'stale branch left dangling references')
    const { branch, safety } = await branchVersion(two.entry.id, title('independent'), outgoing)
    check(branch.entry.parent.id === two.entry.id, 'wrong branch origin')
    check((await readVersion(safety.id)).project.name === 'other', 'lost outgoing draft')
    await Promise.all([deleteVersion(two.entry.id), deleteVersion(safety.id)])
    const restored = await readVersion(branch.entry.id)
    check(restored.project.uploads[0].image === image, 'source deletion damaged branch')
    check(restored.camera.panY === camera.panY, 'camera did not round-trip')
    check((await listVersions()).entries.length === 1, 'unexpected version count')

    // Remove a media page to simulate eviction. Metadata remains readable.
    const key = Array.from(data.partKeys(one.manifest))[0]
    const req = indexedDB.open(vault.versionDatabase)
    const db = await new Promise((ok, no) => {
      req.onsuccess = () => ok(req.result)
      req.onerror = () => no(req.error)
    })
    await new Promise((ok, no) => {
      const tx = db.transaction('pages', 'readwrite')
      tx.objectStore('pages').delete(key)
      tx.oncomplete = ok
      tx.onabort = () => no(tx.error)
    })
    db.close()
    check(
      (await reviewVersion(branch.entry.id)).entry.title === 'independent',
      'summary needs source media',
    )
    await fails(() => readVersion(branch.entry.id), 'damaged')
    await fails(() => exportVersion(branch.entry.id), 'damaged')
    const repaired = await saveVersion(capture, title('repaired'))
    check(
      (await readVersion(branch.entry.id)).project.uploads[0].image === image,
      'matching reupload should repair missing page',
    )
    await Promise.all([deleteVersion(branch.entry.id), deleteVersion(repaired.entry.id)])
    const after = await listVersions()
    check(after.bytes === 0 && after.entries.length === 0 && !after.skipped, 'orphaned bytes or docs')

    // Read-only links never share a parent with an outgoing local draft.
    const imported = {
      project: { ...outgoing.project, name: 'Read only' },
      camera: { ...camera, view: 'right' },
    }
    const fork = await copySharedVersion(imported, title('Local copy'), outgoing)
    check(!fork.branch.entry.parent && !fork.safety.parent, 'share was linked to the local draft')
    check(
      fork.branch.entry.kind === 'shared' && fork.safety.kind === 'safety',
      'incorrect local record kinds',
    )
    const local = await readVersion(fork.branch.entry.id)
    check(
      local.project.name === 'Local copy' && imported.project.name === 'Read only',
      'renamed the source',
    )
    check(
      local.camera.view === 'right' && (await readVersion(fork.safety.id)).camera.view === 'left',
      'mixed the cameras',
    )
    const solo = await copySharedVersion(imported, title('Only copy'))
    check(!solo.safety && solo.branch.entry.kind === 'shared', 'fabricated a backup')
    const backup = await saveDraftVersion(outgoing)
    check(backup.kind === 'safety' && !backup.parent, 'single-draft backup has a parent')
    for (const row of (await listVersions()).entries) await deleteVersion(row.id)
    check((await listVersions()).bytes === 0, 'shared copy references leaked')

    return {
      bytesPerUpload: amount,
      portableBytes: exported.file.size,
      combinedStore: stored.bytes,
      savedBytes: stored.shared,
      afterDelete: after.bytes,
    }
  })
  log(
    'atomic writes, quota rollback, deduplication, export, reupload, branch survival and cleanup',
    evidence,
  )
  assert.equal(errors.length, 0, errors.map(String).join('\n'))
} finally {
  await close()
}
