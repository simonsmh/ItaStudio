import { carById } from '../data/library'
import { parseProject } from './files'
import { loadProjectFonts } from './fonts'
import { checkMediaSize, type CameraState, type Project } from './types'
import {
  prepareVersion,
  prepareBranch,
  unpackVersion,
  versionFile,
  versionTitle,
  VersionError,
  type PreparedVersion,
  type VersionEntry,
  type VersionCapture,
  type VersionNote,
  type VersionReview,
  type VersionSnapshot,
} from './versionData'
import { commitVersions, versionWithMedia } from './versionVault'

export {
  cloneVersionProject,
  compareVersions,
  versionTitle,
  versionTitleLimit,
  versionNoteLimit,
  VersionError,
  versionFailure,
} from './versionData'
export { listVersions, reviewVersion, watchVersions, deleteVersion } from './versionVault'
export type {
  VersionSnapshot,
  VersionEntry,
  VersionReview,
  VersionNote,
  VersionCapture,
  VersionList,
  VersionField,
  LayerChange,
} from './versionData'

export function versionVehicle(p: Project) {
  const car = carById(p)
  return [car.make, car.model].filter(Boolean).join(' ')
}

/** Share importers can provide their own preview and optional vehicle label.
 * The current editor, autosave and third-party share metadata stay separate. */
export type VersionInput = Omit<VersionCapture, 'vehicle'> & { vehicle?: string }
function labeled(input: VersionInput): VersionCapture {
  return { ...input, vehicle: input.vehicle ?? versionVehicle(input.project) }
}

function validated(project: Project, camera?: CameraState) {
  // Apply the normal file checks, migrations, and size limits to snapshots,
  // without installing fonts or replacing the editor during inspection.
  checkMediaSize(project)
  const { camera: framing, ...design } = parseProject({ ...project, camera })
  return { project: design, camera: framing }
}

export async function saveVersion(
  capture: VersionInput,
  fields: VersionNote,
  signal?: AbortSignal,
): Promise<VersionReview> {
  validated(capture.project, capture.camera)
  const item = await prepareVersion(labeled(capture), fields, 'manual', signal)
  await commitVersions([item], { signal })
  return { entry: item.entry, manifest: item.manifest }
}

export async function currentReview(capture: VersionCapture, signal?: AbortSignal): Promise<VersionReview> {
  // Compare using content IDs without installing anything or writing to IDB.
  const { entry, manifest } = await prepareVersion(
    capture,
    { title: versionTitle(capture.project.name) || '未命名设计', note: '' },
    'manual',
    signal,
    false,
  )
  return { entry, manifest }
}

async function loadChecked(id: string, signal?: AbortSignal) {
  const { entry, manifest, pool } = await versionWithMedia(id, { signal })
  const snapshot = await unpackVersion({ entry, manifest }, pool, signal)
  const design = validated(snapshot.project, snapshot.camera)
  return { review: { entry, manifest }, snapshot: { entry, ...design } }
}

export async function readVersion(id: string, signal?: AbortSignal): Promise<VersionSnapshot> {
  return (await loadChecked(id, signal)).snapshot
}

export async function exportVersion(id: string, signal?: AbortSignal) {
  const { entry, manifest, pool } = await versionWithMedia(id, { signal })
  return { file: await versionFile({ entry, manifest }, pool, signal), filename: entry.title + '.ita' }
}

export type BranchOptions = {
  signal?: AbortSignal
  /** Recheck after asynchronous media and font work, before committing. */
  isCurrent?: () => boolean
}

function recheck({ signal, isCurrent }: BranchOptions) {
  signal?.throwIfAborted()
  if (isCurrent && !isCurrent()) throw new VersionError('changed')
}

async function prepareSafety(draft: VersionInput, signal?: AbortSignal) {
  signal?.throwIfAborted()
  validated(draft.project, draft.camera)
  return prepareVersion(
    labeled(draft),
    { title: versionTitle(draft.project.name) || '未命名设计', note: '' },
    'safety',
    signal,
  )
}

/** Protect an outgoing draft with its camera. Do not call separately when
 * branching or copying a share: both APIs already include atomic backup. */
export async function saveDraftVersion(draft: VersionInput, signal?: AbortSignal): Promise<VersionEntry> {
  const safety = await prepareSafety(draft, signal)
  await commitVersions([safety], { signal })
  return safety.entry
}

async function commitSwitch(
  next: PreparedVersion,
  safety: PreparedVersion | undefined,
  options: BranchOptions,
) {
  // A concurrent WebMCP edit is never discarded, even if the database write
  // completed while that edit was in flight. Both versions are recoverable.
  recheck(options)
  await commitVersions(safety ? [safety, next] : [next], { signal: options.signal })
  recheck(options)
}

export async function branchVersion(
  source: string,
  fields: VersionNote,
  outgoing: VersionInput,
  options: BranchOptions = {},
) {
  const { signal } = options
  recheck(options)
  const { review, snapshot } = await loadChecked(source, signal)
  recheck(options)
  await loadProjectFonts(snapshot.project, true)
  const safety = await prepareSafety(outgoing, signal)
  const next = prepareBranch(review, fields, Math.max(Date.now(), safety.entry.created + 1))
  await commitSwitch(next, safety, options)
  const branch: VersionSnapshot = {
    entry: next.entry,
    project: { ...snapshot.project, name: next.entry.title },
    camera: snapshot.camera,
  }
  return { branch, safety: safety.entry }
}

/** Detach a read-only share into a local editable copy. Only portable .ita
 * data and previews enter the vault, never a share token, URL or remote ID.
 * Neither record inherits a parent. Only omit outgoing for an empty session.
 * Do not replace the editor unless this promise resolves. */
export async function copySharedVersion(
  source: VersionInput,
  fields: VersionNote,
  outgoing?: VersionInput,
  options: BranchOptions = {},
): Promise<{ branch: VersionSnapshot; safety?: VersionEntry }> {
  recheck(options)
  const name = versionTitle(fields.title)
  if (!name) throw new VersionError('empty')
  const checked = validated(source.project, source.camera)
  const project = { ...checked.project, name }
  await loadProjectFonts(project, true)
  const safety = outgoing ? await prepareSafety(outgoing, options.signal) : undefined
  const capture = labeled({
    project,
    camera: checked.camera,
    cover: source.cover,
    thumbnail: source.thumbnail,
    vehicle: source.vehicle,
  })
  const next = await prepareVersion(capture, fields, 'shared', options.signal)
  if (safety) next.entry.created = Math.max(next.entry.created, safety.entry.created + 1)
  await commitSwitch(next, safety, options)
  return { branch: { entry: next.entry, project, camera: checked.camera }, safety: safety?.entry }
}
