import {
  checkMediaSize,
  faces,
  maxFileBytes,
  uid,
  views,
  type CameraState,
  type Decal,
  type Face,
  type Project,
} from './types'

/** Snapshots are local, immutable milestones. Their titles need not be file
 * names. Only opening a branch renames the editable copy of the design. */
export type VersionKind = 'manual' | 'branch' | 'safety' | 'shared'
export type VersionCover = { image: string; kind: 'camera' | 'artwork' | 'colors' }
export type VersionEntry = {
  id: string
  kind: VersionKind
  title: string
  note: string
  created: number
  parent?: { id: string; title: string }
  projectName: string
  vehicle: string
  layers: number
  thumbnail?: string
  colors: string[]
  /** Size of the portable design, including its original camera. */
  bytes: number
  /** Index, cover and manifest only. Shared media are accounted separately. */
  metadataBytes: number
}
export type VersionSnapshot = {
  entry: VersionEntry
  project: Project
  camera?: CameraState
}

export const versionTitleLimit = 70
export const versionNoteLimit = 360
export function versionTitle(text: string) {
  const clean = text.replace(/[\r\n\t]+/g, ' ').trim()
  // Avoid cutting the first half of an emoji at the project name limit.
  return clean
    .slice(0, versionTitleLimit)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trim()
}

export class VersionError extends Error {
  constructor(
    readonly code:
      | 'unavailable'
      | 'blocked'
      | 'damaged'
      | 'missing'
      | 'quota'
      | 'large'
      | 'empty'
      | 'changed'
      | 'read'
      | 'write'
      | 'media',
    cause?: unknown,
  ) {
    super(code, { cause })
    this.name = 'VersionError'
  }
}
export function versionFailure(cause: unknown, fallback: VersionError['code'] = 'read') {
  if (cause instanceof VersionError) return cause
  const name = (cause as { name?: string })?.name
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED')
    return new VersionError('quota', cause)
  if (
    name === 'SecurityError' ||
    name === 'InvalidStateError' ||
    name === 'NotAllowedError' ||
    name === 'VersionError'
  )
    return new VersionError('unavailable', cause)
  return new VersionError(fallback, cause)
}

type FileDescriptor = { header: string; parts: string[]; length: number }
export type VersionManifest = {
  schema: 1
  compact: Project
  camera?: CameraState
  files: Record<string, FileDescriptor>
  cover?: VersionCover
}
export type VersionReview = { entry: VersionEntry; manifest: VersionManifest }
export type VersionCapture = {
  project: Project
  camera?: CameraState
  thumbnail?: string
  cover?: VersionCover
  vehicle: string
}
export type VersionNote = Pick<VersionEntry, 'title' | 'note'>
export type VersionList = { entries: VersionEntry[]; bytes: number; shared: number; skipped: number }
type MediaPool = Map<string, Blob>
export type PreparedVersion = VersionReview & { pool: MediaPool }

// One megabyte of base64 at a time. Each complete page decodes to 768 KiB,
// ending on a multiple of three bytes. A 95 MB image never becomes one IDB
// request, one JS argument list, or a second giant ArrayBuffer on export.
const pageLength = 1 << 20
const fileTypes =
  /^data:(?:image\/(?:png|jpeg|webp|avif)|font\/(?:ttf|otf|woff|woff2)|model\/gltf-binary);base64,$/
const encoder = new TextEncoder()
const pageSize = (pageLength * 3) / 4
const mib = 1024 * 1024
function decode(encoded: string): Uint8Array<ArrayBuffer> {
  const modern = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> })
    .fromBase64
  if (modern) return modern.call(Uint8Array, encoded)
  const chars = atob(encoded)
  const raw = new Uint8Array(chars.length)
  for (let j = 0; j < chars.length; j++) raw[j] = chars.charCodeAt(j)
  return raw
}
function encode(raw: Uint8Array): string {
  const modern = (raw as Uint8Array & { toBase64?: () => string }).toBase64
  if (modern) return modern.call(raw)
  const parts: string[] = []
  for (let i = 0; i < raw.length; i += 24576)
    parts.push(btoa(String.fromCharCode(...raw.subarray(i, i + 24576))))
  return parts.join('')
}
async function digest(data: Uint8Array<ArrayBuffer>) {
  // On an insecure LAN WebCrypto can be unavailable. Use a unique namespace
  // for the page instead of trusting a weak hash to merge unrelated media.
  if (!globalThis.crypto?.subtle) return 'local-' + uid()
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}

function replaceMedia(p: Project, fn: (value: string) => string): Project {
  return {
    ...p,
    uploads: p.uploads.map((a) => ({ ...a, image: fn(a.image), thumb: fn(a.thumb) })),
    cars: p.cars.map((c) => (c.source ? { ...c, source: fn(c.source) } : { ...c })),
    ...(p.fonts ? { fonts: p.fonts.map((f) => ({ ...f, data: fn(f.data) })) } : {}),
  }
}

export function partKeys(manifest: VersionManifest) {
  return new Set(Object.values(manifest.files).flatMap((file) => file.parts))
}

function detachedFields(project: Project) {
  const urls = new Map<string, string>()
  // Snapshot synchronously, before hashing can yield. Replace only media
  // fields with small integer tokens, so structuredClone never copies a
  // 200 MB data URL and edits during hashing cannot alter this snapshot.
  const detached = structuredClone(
    replaceMedia(project, (url) => {
      let index = urls.get(url)
      if (index === undefined) {
        index = String(urls.size)
        urls.set(url, index)
      }
      return index
    }),
  )
  return { detached, urls }
}

/** For a host's optional compare view. Clone mutable state, reusing the
 * already immutable media strings of the current draft. */
export function cloneVersionProject(project: Project) {
  const { detached, urls } = detachedFields(project)
  const values = Array.from(urls.keys())
  return replaceMedia(detached, (index) => values[Number(index)])
}

async function pack(project: Project, signal: AbortSignal | undefined, retainMedia: boolean) {
  checkMediaSize(project)
  const { detached, urls } = detachedFields(project)
  const ids: string[] = []
  const files: VersionManifest['files'] = {}
  const pool: MediaPool = new Map()
  let work = 0
  for (const [url, index] of urls) {
    signal?.throwIfAborted()
    const start = url.indexOf(',') + 1
    const header = url.slice(0, start)
    const n = url.length - start
    if (!start || !fileTypes.test(header) || !n || n % 4) throw new VersionError('media')
    const parts: string[] = []
    for (let offset = start; offset < url.length; offset += pageLength) {
      signal?.throwIfAborted()
      const slice = url.slice(offset, offset + pageLength)
      let data: Uint8Array<ArrayBuffer>
      try {
        if (
          !/^[A-Za-z\d+/]+={0,2}$/.test(slice) ||
          (offset + pageLength < url.length && slice.endsWith('='))
        )
          throw new Error()
        data = decode(slice)
        // Reject noncanonical padding instead of silently changing the
        // serialized data URL when the user reopens or exports the version.
        if (
          slice.endsWith('=') &&
          encode(data.subarray(slice.endsWith('==') ? -1 : -2)) !== slice.slice(-4)
        )
          throw new Error()
      } catch (cause) {
        throw new VersionError('media', cause)
      }
      const hash = await digest(data)
      if (retainMedia && !pool.has(hash)) pool.set(hash, new Blob([data]))
      parts.push(hash)
      work += slice.length
      if (work >= 4 * mib) {
        work = 0
        // Give the modal, cancel handler and renderer a chance to paint on
        // engines whose crypto implementation resolves in a single task.
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
    }
    const key = 'content-' + (await digest(encoder.encode(header + parts.join('/'))))
    files[key] = { header, parts, length: url.length }
    ids[Number(index)] = key
  }
  const compact = replaceMedia(detached, (index) => ids[Number(index)])
  return { compact, files, pool }
}

function portableSize(manifest: VersionManifest) {
  const { compact, camera, files } = manifest
  let bytes = encoder.encode(JSON.stringify({ ...compact, camera })).length
  replaceMedia(compact, (id) => {
    const record = Object.hasOwn(files, id) ? files[id] : undefined
    if (!record) throw new VersionError('damaged')
    bytes += record.length - id.length
    return id
  })
  return bytes
}

function makeEntry(
  manifest: VersionManifest,
  meta: VersionNote,
  kind: VersionKind,
  vehicle: string,
  thumbnail?: string,
  parent?: VersionEntry,
  created = Date.now(),
): VersionEntry {
  const title = versionTitle(meta.title)
  if (!title) throw new VersionError('empty')
  const { compact: p } = manifest
  const bytes = portableSize(manifest)
  if (bytes > maxFileBytes) throw new VersionError('large')
  const entry: VersionEntry = {
    id: uid(),
    kind,
    title,
    note: meta.note
      .trim()
      .slice(0, versionNoteLimit)
      .replace(/[\uD800-\uDBFF]$/, ''),
    created,
    ...(parent ? { parent: { id: parent.id, title: parent.title } } : {}),
    projectName: p.name,
    vehicle,
    layers: p.layers.length,
    thumbnail,
    colors: [p.paint.base, p.paint.primary, p.paint.accent, p.paint.line],
    bytes,
    metadataBytes: 0,
  }
  entry.metadataBytes =
    encoder.encode(JSON.stringify(manifest)).length + encoder.encode(JSON.stringify(entry)).length
  return entry
}

export async function prepareVersion(
  capture: VersionCapture,
  meta: VersionNote,
  kind: Exclude<VersionKind, 'branch'> = 'manual',
  signal?: AbortSignal,
  retainMedia = true,
): Promise<PreparedVersion> {
  signal?.throwIfAborted()
  const { project, vehicle, thumbnail } = capture
  const { title, note } = meta
  if (!versionTitle(title)) throw new VersionError('empty')
  const camera = capture.camera ? { ...capture.camera } : undefined
  // A missing, oversized or external preview must not keep a good design
  // from being saved or introduce remote image requests into local history.
  const cover =
    capture.cover && isCover(capture.cover)
      ? { kind: capture.cover.kind, image: capture.cover.image }
      : undefined
  const { compact, files, pool } = await pack(project, signal, retainMedia)
  signal?.throwIfAborted()
  const manifest: VersionManifest = { schema: 1, compact, files, camera, cover }
  const entry = makeEntry(
    manifest,
    { title, note },
    kind,
    vehicle,
    isPicture(thumbnail) ? thumbnail : undefined,
  )
  return { manifest, entry, pool }
}

/** Share all of the source's media pages, while the new document gets an
 * independent identity, project name and parent even if the source is deleted. */
export function prepareBranch(
  source: VersionReview,
  meta: VersionNote,
  created = Date.now(),
): PreparedVersion {
  const manifest = structuredClone(source.manifest)
  manifest.compact.name = versionTitle(meta.title)
  const entry = makeEntry(
    manifest,
    meta,
    'branch',
    source.entry.vehicle,
    source.entry.thumbnail,
    source.entry,
    created,
  )
  return { entry, manifest, pool: new Map() }
}

export function assertEntry(value: unknown): asserts value is VersionEntry {
  const e = value as VersionEntry
  if (
    !e ||
    typeof e.id !== 'string' ||
    !e.id ||
    !['branch', 'manual', 'safety', 'shared'].includes(e.kind) ||
    typeof e.title !== 'string' ||
    !e.title.trim() ||
    e.title.length > versionTitleLimit ||
    typeof e.note !== 'string' ||
    e.note.length > versionNoteLimit ||
    typeof e.vehicle !== 'string' ||
    typeof e.projectName !== 'string' ||
    !Number.isSafeInteger(e.created) ||
    e.created < 0 ||
    e.created > 8.64e15 ||
    !Number.isSafeInteger(e.layers) ||
    e.layers < 0 ||
    !Array.isArray(e.colors) ||
    e.colors.length !== 4 ||
    !e.colors.every((s) => /^#[0-9a-f]{6}$/i.test(s)) ||
    !Number.isSafeInteger(e.bytes) ||
    e.bytes <= 0 ||
    e.bytes > maxFileBytes ||
    !Number.isSafeInteger(e.metadataBytes) ||
    e.metadataBytes < 0 ||
    (e.thumbnail !== undefined && !isPicture(e.thumbnail)) ||
    (e.kind === 'branch') !== Boolean(e.parent) ||
    (e.parent && (typeof e.parent.id !== 'string' || typeof e.parent.title !== 'string'))
  )
    throw new VersionError('damaged')
}
function isPicture(url: unknown) {
  return (
    typeof url === 'string' &&
    url.length <= 2 * mib &&
    /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(url)
  )
}

function isCover(cover: VersionCover) {
  return ['camera', 'artwork', 'colors'].includes(cover.kind) && isPicture(cover.image)
}

export function assertReview(review: VersionReview) {
  const { entry, manifest } = review
  assertEntry(entry)
  const p = manifest?.compact
  if (
    !p ||
    p.version !== 1 ||
    manifest.schema !== 1 ||
    !p.paint ||
    !p.scene ||
    !p.settings ||
    !manifest.files ||
    !Array.isArray(p.uploads) ||
    !Array.isArray(p.cars) ||
    !Array.isArray(p.layers) ||
    p.layers.length !== entry.layers ||
    p.name !== entry.projectName ||
    (p.zones !== undefined && !Array.isArray(p.zones)) ||
    (p.focuses !== undefined && !Array.isArray(p.focuses)) ||
    entry.colors.join('/') !== [p.paint.base, p.paint.primary, p.paint.accent, p.paint.line].join('/') ||
    p.layers.some(
      (l) =>
        !l ||
        typeof l.id !== 'string' ||
        typeof l.name !== 'string' ||
        typeof l.assetId !== 'string' ||
        !faces.includes(l.face),
    ) ||
    p.uploads.some((a) => !a || typeof a.name !== 'string') ||
    p.cars.some((c) => !c) ||
    (p.fonts !== undefined && (!Array.isArray(p.fonts) || p.fonts.some((f) => !f))) ||
    (manifest.camera &&
      (!views.includes(manifest.camera.view) ||
        ![
          manifest.camera.angle,
          manifest.camera.pitch,
          manifest.camera.zoom,
          manifest.camera.panX,
          manifest.camera.panY,
        ].every(Number.isFinite))) ||
    (manifest.cover && !isCover(manifest.cover))
  )
    throw new VersionError('damaged')
  let total = 0
  for (const [id, file] of Object.entries(manifest.files)) {
    if (
      !file ||
      !/^content-([a-f0-9]{64}|local-[0-9a-z-]{1,80})$/.test(id) ||
      typeof file.header !== 'string' ||
      !fileTypes.test(file.header) ||
      !Number.isSafeInteger(file.length) ||
      file.length <= file.header.length ||
      !Array.isArray(file.parts) ||
      file.parts.length !== Math.ceil((file.length - file.header.length) / pageLength) ||
      file.parts.some((s) => !/^([a-f0-9]{64}|local-[0-9a-z-]{1,80})$/.test(s))
    )
      throw new VersionError('damaged')
    total += file.length
    if (total > maxFileBytes) throw new VersionError('damaged')
  }
  const used = new Set<string>()
  replaceMedia(p, (key) => {
    used.add(key)
    return key
  })
  if (used.size !== Object.keys(manifest.files).length || portableSize(manifest) !== entry.bytes)
    throw new VersionError('damaged')
}

async function* encodedParts(id: string, file: FileDescriptor, pool: MediaPool, signal?: AbortSignal) {
  // Checking page hashes alone cannot detect swapped pages of equal length.
  if (
    !id.startsWith('content-local-') &&
    id !== 'content-' + (await digest(encoder.encode(file.header + file.parts.join('/'))))
  )
    throw new VersionError('damaged')
  let n = file.header.length
  yield file.header
  for (const [i, key] of file.parts.entries()) {
    signal?.throwIfAborted()
    const value = pool.get(key)
    if (
      !value ||
      !value.size ||
      value.size > pageSize ||
      (i < file.parts.length - 1 && value.size !== pageSize)
    )
      throw new VersionError('damaged')
    const data = new Uint8Array(await value.arrayBuffer())
    if (!key.startsWith('local-') && key !== (await digest(data))) throw new VersionError('damaged')
    const text = encode(data)
    n += text.length
    yield text
  }
  if (n !== file.length) throw new VersionError('damaged')
}
export async function unpackVersion(
  review: VersionReview,
  pool: MediaPool,
  signal?: AbortSignal,
): Promise<VersionSnapshot> {
  assertReview(review)
  const {
    entry,
    manifest: { files, compact, camera },
  } = review
  const urls = new Map<string, string>()
  for (const [id, file] of Object.entries(files)) {
    let url = ''
    for await (const part of encodedParts(id, file, pool, signal)) url += part
    urls.set(id, url)
  }
  signal?.throwIfAborted()
  return { entry, project: replaceMedia(compact, (id) => urls.get(id)!), camera }
}

/** Assemble the ordinary .ita JSON file from small Blob slices. No full
 * design string or duplicate data URLs in memory, and the editor's live
 * camera is never substituted for the version's framing. */
export async function versionFile(review: VersionReview, pool: MediaPool, signal?: AbortSignal) {
  assertReview(review)
  const {
    manifest: { compact, files, camera },
    entry,
  } = review
  const original = JSON.stringify({ ...compact, camera })
  // A user can paste any string into a layer. Prove this delimiter does not
  // occur there, then insert it exclusively in the known media fields.
  let marker = '@ita-media-'
  while (original.includes(marker)) marker += uid() + '-'
  const refs: string[] = []
  const shell = replaceMedia(compact, (id) => marker + (refs.push(id) - 1) + ';')
  const [first, ...groups] = JSON.stringify({ ...shell, camera }).split(marker)
  const parts: BlobPart[] = [first]
  const blobs = new Map<string, Blob>()
  for (const group of groups) {
    signal?.throwIfAborted()
    const end = group.indexOf(';')
    const id = refs[Number(group.slice(0, end))]
    let blob = blobs.get(id)
    if (!blob) {
      const pages: Blob[] = []
      for await (const part of encodedParts(id, files[id], pool, signal)) pages.push(new Blob([part]))
      blob = new Blob(pages)
      blobs.set(id, blob)
    }
    parts.push(blob, group.slice(end + 1))
  }
  signal?.throwIfAborted()
  const file = new Blob(parts, { type: 'application/json' })
  if (file.size !== entry.bytes) throw new VersionError('damaged')
  return file
}

function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => same(item, b[i]))
    )
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>
  const keys = new Set([...Object.keys(x), ...Object.keys(y)])
  for (const k of keys) if (!same(x[k], y[k])) return false
  return true
}
const fields = [
  'name',
  'carId',
  'hero',
  'palette',
  'finish',
  'wheels',
  'scene',
  'camera',
  'skin',
  'settings',
  'uploads',
  'fonts',
  'cars',
  'zones',
  'focuses',
] as const
export type VersionField = (typeof fields)[number]
export type LayerChange = { type: 'added' | 'removed' | 'edited'; layer: Decal; previous?: Decal }
export type VersionDelta = {
  layers: LayerChange[]
  reordered: Face[]
  fields: VersionField[]
}
function comparable(view: Pick<VersionManifest, 'compact' | 'camera'>): Record<VersionField, unknown> {
  const { compact: p, camera } = view
  const { base, primary, accent, line, ...finish } = p.paint
  return {
    name: p.name,
    carId: p.carId,
    hero: p.hero,
    palette: [base, primary, accent, line].map((s) => s.toLowerCase()),
    finish,
    wheels: p.wheels,
    scene: p.scene,
    camera,
    skin: p.skin,
    settings: p.settings,
    uploads: p.uploads,
    fonts: p.fonts ?? [],
    cars: p.cars,
    zones: p.zones ?? [],
    focuses: p.focuses ?? [],
  }
}

/** Compare compact projects directly, so reading two past versions does not
 * fetch their GLBs, fonts or art. Additions must not count as reordering. */
export function compareVersions(
  before: Pick<VersionManifest, 'compact' | 'camera'>,
  after: Pick<VersionManifest, 'compact' | 'camera'>,
): VersionDelta {
  const a = before.compact.layers,
    b = after.compact.layers
  const start = new Map(a.map((l) => [l.id, l])),
    end = new Map(b.map((l) => [l.id, l]))
  const layers: LayerChange[] = []
  for (const layer of b) {
    const previous = start.get(layer.id)
    if (!previous) layers.push({ type: 'added', layer })
    else if (!same(previous, layer)) layers.push({ type: 'edited', layer, previous })
  }
  for (const layer of a) if (!end.has(layer.id)) layers.push({ type: 'removed', layer })
  const reordered = faces.filter((face) => {
    const was = a.filter((l) => l.face === face && end.get(l.id)?.face === face)
    const now = b.filter((l) => l.face === face && start.get(l.id)?.face === face)
    return was.some((item, i) => item.id !== now[i]?.id)
  })
  const one = comparable(before),
    two = comparable(after)
  return { layers, reordered, fields: fields.filter((id) => !same(one[id], two[id])) }
}
