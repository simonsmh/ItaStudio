import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Camera,
  CarFront,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Columns2,
  Database,
  Download,
  FileDown,
  GitBranch,
  History,
  Layers,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import { assetName, locale, projectTitle, t } from '../i18n'
import { assetById } from '../data/library'
import { sceneInfo } from '../data/scenes'
import { studio } from '../studio/store'
import {
  faceNames,
  finishNames,
  viewNames,
  type Paint,
  type Project,
  type WheelStyle,
} from '../studio/types'
import { saveBlob, saveProject } from '../studio/files'
import { captureVersion } from '../studio/versionPreview'
import {
  branchVersion,
  cloneVersionProject,
  compareVersions,
  currentReview,
  deleteVersion,
  exportVersion,
  listVersions,
  readVersion,
  reviewVersion,
  saveVersion,
  versionFailure,
  versionNoteLimit,
  versionTitle,
  versionTitleLimit,
  versionVehicle,
  watchVersions,
  type LayerChange,
  type VersionCapture,
  type VersionEntry,
  type VersionField,
  type VersionList,
  type VersionNote,
  type VersionReview,
  type VersionSnapshot,
} from '../studio/versions'
import { Spinner } from './Common'
import { restoreCamera, useMedia, useStudio } from './session'
import './versions.css'

type Action = (signal: AbortSignal) => Promise<void>
export type VersionsProps = {
  start?: (fn: Action, cancelable?: boolean) => void
  busy?: boolean
  /** Optional host extensions. Comparing never installs either project.
   * Opening is called only after the new branch and outgoing draft commit. */
  onCompare?: (left: Readonly<VersionSnapshot>, right: Readonly<VersionSnapshot>) => void | Promise<void>
  onOpen?: (draft: VersionSnapshot) => void | Promise<void>
}
type Mode = 'save' | 'inspect' | 'branch' | 'compare' | 'delete'
type Job = 'save' | 'branch' | 'compare' | 'delete' | 'export'
type Feedback = { message: string; error?: boolean; backup?: boolean }
const current = ':draft'
const phaseText: Record<Job, string> = {
  save: '正在保存版本…',
  branch: '正在保护草稿并创建分支…',
  compare: '正在读取版本…',
  delete: '正在删除版本…',
  export: '正在打包工程…',
}
const failures = {
  unavailable: '无法使用本地存储，请允许此网站保存数据。',
  blocked: '版本库正被另一个窗口占用，关闭其他工作室页面后重试。',
  damaged: '版本数据缺失或已损坏，当前工程未更改。',
  missing: '这个版本已在其他窗口删除，请选择其他版本。',
  quota: '本地空间不足。请先导出备份，释放空间后重试。',
  large: '版本超过 280 MB，请减少导入的素材。',
  empty: '请输入版本名称',
  changed: '草稿已经更新，未切换工程。请查看时间线后重试。',
  read: '无法读取版本，请检查浏览器的存储权限。',
  write: '未能写入版本，请检查浏览器权限和可用空间。',
  media: '导入素材无法读取，请检查图片、字体和车型文件。',
} as const

function message(error: unknown, writing = false): Feedback {
  if (error instanceof Error && error.name !== 'VersionError' && /[\u3400-\u9fff]/.test(error.message))
    return { message: t(error.message), error: true, backup: writing }
  const fault = versionFailure(error, writing ? 'write' : 'read')
  return {
    message: t(failures[fault.code]),
    error: true,
    backup: writing && ['unavailable', 'quota', 'write'].includes(fault.code),
  }
}
const formats = new Map<string, Intl.DateTimeFormat>()
function dateTime(at: number, short = false) {
  const language = locale.current().language
  const key = language + (short ? '-clock' : '-date')
  let formatter = formats.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(
      language,
      short
        ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
        : { year: 'numeric', month: 'short', day: 'numeric' },
    )
    formats.set(key, formatter)
  }
  return formatter.format(at)
}
const dateLabel = (at: number) => dateTime(at)
const clock = (at: number) => dateTime(at, true)
const dateAndTime = (at: number) => dateLabel(at) + ' · ' + clock(at)
function formatBytes(value: number) {
  let n = value,
    k = 0
  while (n >= 1024 && k < 3) {
    n /= 1024
    k++
  }
  return (
    new Intl.NumberFormat(locale.current().language, { maximumFractionDigits: k > 1 ? 1 : 0 }).format(n) +
    ' ' +
    ['B', 'KB', 'MB', 'GB'][k]
  )
}
function suggestedTitle(name: string, entries: VersionEntry[], branch = false) {
  const base = versionTitle(name)
  const taken = new Set(entries.map((e) => e.title))
  for (let i = 0; i <= entries.length; i++) {
    const suffix = (branch ? ' · ' + t('分支') : '') + (i ? ' ' + (i + 1) : '')
    const result = versionTitle(base.slice(0, versionTitleLimit - suffix.length)) + suffix
    if (!taken.has(result)) return result
  }
  return base
}

function Palette({ colors }: { colors: string[] }) {
  return (
    <span className="vr-palette" aria-label={colors.join(' · ')}>
      {colors.map((color, i) => (
        <i key={i} style={{ backgroundColor: color }} title={color.toUpperCase()} />
      ))}
    </span>
  )
}
const swatches = (p: Paint) => [p.base, p.primary, p.accent, p.line]
const entryName = (entry: VersionEntry) =>
  entry.kind === 'safety' ? projectTitle(entry.title) : entry.title

function Cover({
  src,
  colors,
  label,
  compact = false,
}: {
  src?: string
  colors: string[]
  label: string
  compact?: boolean
}) {
  return (
    <div className={compact ? 'vr-thumb' : 'vr-picture'}>
      {src && !compact && (
        <img className="vr-bleed" src={src} alt="" aria-hidden="true" decoding="async" draggable={false} />
      )}
      {src ? (
        <img
          src={src}
          alt={compact ? '' : label}
          loading={compact ? 'lazy' : 'eager'}
          decoding="async"
          draggable={false}
        />
      ) : (
        <div className="vr-fallback">
          <Palette colors={colors} />
        </div>
      )}
    </div>
  )
}
function VersionKind({ entry }: { entry: VersionEntry }) {
  if (entry.kind === 'shared')
    return (
      <>
        <GitBranch />
        {t('分享副本')}
      </>
    )
  if (entry.kind === 'branch')
    return (
      <>
        <GitBranch />
        {t('分支')}
      </>
    )
  if (entry.kind === 'safety')
    return (
      <>
        <ShieldCheck />
        {t('草稿备份')}
      </>
    )
  return (
    <>
      <Bookmark />
      {t('手动版本')}
    </>
  )
}
function FeedbackLine({ value }: { value?: Feedback }) {
  if (!value) return null
  return (
    <div
      className={'vr-message' + (value.error ? ' vr-problem' : '')}
      role={value.error ? 'alert' : 'status'}
    >
      {value.error ? <AlertCircle /> : <Check />}
      <span>{value.message}</span>
      {value.backup && (
        <button type="button" onClick={() => saveProject(studio.project)}>
          {t('下载当前工程')}
        </button>
      )}
    </div>
  )
}
function Waiting({ label = t('正在读取版本…') }: { label?: string }) {
  return (
    <div className="vr-center" role="status">
      <Spinner />
      {label}
    </div>
  )
}

function Storage({ library }: { library: VersionList }) {
  const [open, toggle] = useState(false)
  const [free, space] = useState<number>()
  const id = useId()
  useEffect(() => {
    if (!open || !navigator.storage?.estimate) return
    let live = true
    void navigator.storage
      .estimate()
      .then(({ usage, quota }) => {
        if (live && usage !== undefined && quota !== undefined) space(Math.max(0, quota - usage))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [open, library])
  return (
    <div className="vr-storage">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => toggle(!open)}>
        <Database />
        <span>{t('本地约 {0}', formatBytes(library.bytes))}</span>
        <CircleHelp />
      </button>
      <div hidden={!open} id={id}>
        {library.shared > 0 && <p>{t('共享素材节省约 {0}', formatBytes(library.shared))}</p>}
        {free !== undefined && <p>{t('本站可用约 {0}', formatBytes(free))}</p>}
        <p>{t('版本只保存在此浏览器。清除网站数据前，请先导出 .ita 备份。')}</p>
      </div>
    </div>
  )
}

type TimelineProps = {
  library: VersionList
  selected?: string
  visible: boolean
  feedback?: Feedback
  onSelect: (id: string) => void
  onCreate: () => void
}
function Timeline({ library, selected, visible, feedback, onSelect, onCreate }: TimelineProps) {
  const [query, search] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const chosen = useRef<HTMLButtonElement>(null)
  const items = useMemo(() => {
    const key = query.trim().toLocaleLowerCase()
    return key
      ? library.entries.filter((e) =>
          [entryName(e), e.note, e.projectName, e.vehicle, e.parent?.title]
            .join(' ')
            .toLocaleLowerCase()
            .includes(key),
        )
      : library.entries
  }, [library, query])
  useEffect(() => {
    if (!visible) return
    if (!selected && list.current) list.current.scrollTop = 0
    else chosen.current?.scrollIntoView({ block: 'nearest' })
  }, [visible, selected])
  return (
    <aside className="vr-timeline" aria-label={t('版本时间线')} hidden={!visible}>
      <div className="vr-side-head">
        <h3>
          {t('时间线')} <span>{library.entries.length}</span>
        </h3>
        <button
          type="button"
          className="vr-new"
          onClick={() => {
            search('')
            onCreate()
          }}
        >
          <Plus />
          {t('新建版本')}
        </button>
      </div>
      {(library.entries.length >= 4 || query) && (
        <div className="vr-search">
          <Search />
          <input
            type="search"
            value={query}
            placeholder={t('搜索版本、车型或说明')}
            aria-label={t('搜索版本、车型或说明')}
            onChange={(e) => {
              search(e.target.value)
              if (list.current) list.current.scrollTop = 0
            }}
          />
          {query && (
            <button type="button" aria-label={t('清空搜索')} onClick={() => search('')}>
              <X />
            </button>
          )}
        </div>
      )}
      <div className="vr-rows" ref={list}>
        {!items.length ? (
          <div className="vr-empty">
            {query ? <Search /> : <History />}
            <strong>{query ? t('没有匹配的版本') : t('尚无历史版本')}</strong>
            <p>{query ? t('试试其他名称或车型。') : t('保存一个版本，就能随时回看和继续设计。')}</p>
          </div>
        ) : (
          items.map((e, i) => {
            const date = dateLabel(e.created)
            const heading = !i || dateLabel(items[i - 1].created) !== date
            return (
              <div className="vr-row" key={e.id}>
                {heading && (
                  <time className="vr-date" dateTime={new Date(e.created).toISOString()}>
                    {date}
                  </time>
                )}
                <button
                  type="button"
                  ref={selected === e.id ? chosen : undefined}
                  aria-pressed={selected === e.id}
                  title={entryName(e)}
                  onClick={() => onSelect(e.id)}
                >
                  <Cover src={e.thumbnail} label={entryName(e)} colors={e.colors} compact />
                  <span className="vr-item-copy">
                    <strong>{entryName(e)}</strong>
                    <span>
                      <time>{clock(e.created)}</time>
                      {e.kind !== 'manual' && (
                        <em>
                          <VersionKind entry={e} />
                        </em>
                      )}
                    </span>
                  </span>
                  <ChevronRight className="vr-open" />
                </button>
              </div>
            )
          })
        )}
      </div>
      {library.skipped > 0 && (
        <p className="vr-skipped" role="status">
          {t('有 {0} 条损坏的版本记录已跳过。', library.skipped)}
        </p>
      )}
      <FeedbackLine value={feedback} />
      <Storage library={library} />
    </aside>
  )
}

type Preview = {
  title: string
  design: Pick<VersionCapture, 'project' | 'camera' | 'cover' | 'vehicle'>
}
function PreviewPanel({ title, design }: Preview) {
  const { project: p, camera, cover, vehicle } = design
  return (
    <>
      <div className="vr-stage">
        <Cover src={cover?.image} label={t('版本预览 · {0}', title)} colors={swatches(p.paint)} />
        <div className="vr-frame-meta">
          {cover?.kind === 'camera' && camera ? (
            <>
              <Camera />
              {t(viewNames[camera.view])} · {Math.round(camera.zoom * 100)}%
            </>
          ) : cover?.kind === 'artwork' ? (
            t('平面预览')
          ) : (
            t('配色预览')
          )}
        </div>
      </div>
      <div className="vr-stats">
        <span title={vehicle}>
          <CarFront />
          {vehicle}
        </span>
        <span>
          <Layers />
          {t('{0} 个图层', p.layers.length)}
        </span>
        <span>
          <MapPin />
          {t(sceneInfo(p.scene.scene).name)}
        </span>
        <span>
          <Palette colors={swatches(p.paint)} />
          {t(finishNames[p.paint.finish])}
        </span>
      </div>
    </>
  )
}
function previewOf({ entry, manifest }: VersionReview) {
  return {
    project: manifest.compact,
    camera: manifest.camera,
    cover: manifest.cover,
    vehicle: entry.vehicle,
  }
}

function EntryHeader({ entry }: { entry: VersionEntry }) {
  return (
    <div className="vr-entry-head">
      <h3>{entryName(entry)}</h3>
      <div className="vr-stamp">
        <span>
          <VersionKind entry={entry} />
        </span>
        <time dateTime={new Date(entry.created).toISOString()}>{dateAndTime(entry.created)}</time>
        <span>{formatBytes(entry.bytes)}</span>
      </div>
    </div>
  )
}

function Detail({
  review,
  source,
  select,
}: {
  review: VersionReview
  source?: VersionEntry
  select: (id: string) => void
}) {
  const { entry } = review
  return (
    <>
      <EntryHeader entry={entry} />
      <PreviewPanel title={entryName(entry)} design={previewOf(review)} />
      {entry.note && (
        <p className="vr-note" dir="auto">
          {entry.note}
        </p>
      )}
      <div className="vr-origin">
        {entry.parent ? (
          <span>
            <GitBranch />
            {t('源版本')}
            {source ? (
              <button type="button" onClick={() => select(source.id)}>
                {entryName(source)}
                <ChevronRight />
              </button>
            ) : (
              <strong>{t('{0}（已删除）', entry.parent.title)}</strong>
            )}
          </span>
        ) : entry.projectName !== entry.title ? (
          <span>
            {t('工程名称')} <strong>{projectTitle(entry.projectName)}</strong>
          </span>
        ) : null}
        {entry.kind === 'safety' && <p>{t('切换工程前自动保留的草稿，包含当时的相机位置。')}</p>}
        {entry.kind === 'shared' && <p>{t('从只读分享复制到本机，可独立编辑。')}</p>}
      </div>
    </>
  )
}

function BranchInfo({ from }: { from: VersionEntry }) {
  return (
    <div className="vr-protect">
      <ShieldCheck />
      <div>
        <strong>{t('原版本和当前草稿都会保留')}</strong>
        <p>{t('先备份当前草稿，再从「{0}」打开一份独立副本。', entryName(from))}</p>
      </div>
    </div>
  )
}

type NewProps = {
  source?: VersionReview
  capture?: VersionCapture
  library: VersionList
  onSubmit: (fields: VersionNote) => void
  onCancel: () => void
  feedback?: Feedback
  job?: Job
}
function VersionForm({ source, capture, library, onSubmit, onCancel, feedback, job }: NewProps) {
  const [title, writeTitle] = useState(() =>
    suggestedTitle(
      source ? entryName(source.entry) : projectTitle(studio.project.name),
      library.entries,
      !!source,
    ),
  )
  const [note, writeNote] = useState('')
  const name = source ? t('分支名称') : t('版本名称')
  const touched = useRef(false)
  const hint = useId()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (versionTitle(title)) onSubmit({ title, note })
  }
  const preview = source ? previewOf(source) : capture
  return (
    <form className="vr-stack vr-form" onSubmit={submit}>
      <div className="vr-content">
        <div className="vr-form-title">
          {source ? <GitBranch /> : <Bookmark />}
          <div>
            <h3>{source ? t('创建分支') : t('保存当前设计')}</h3>
            <p>{source ? entryName(source.entry) : projectTitle(studio.project.name)}</p>
          </div>
        </div>
        {preview ? <PreviewPanel title={title} design={preview} /> : <Waiting label={t('正在生成预览…')} />}
        {source && <BranchInfo from={source.entry} />}
        <label className="vr-field">
          <span>{name}</span>
          <input
            required
            autoComplete="off"
            value={title}
            maxLength={versionTitleLimit}
            onChange={(e) => writeTitle(e.target.value)}
            aria-label={name}
            placeholder={name}
            onFocus={(e) => {
              if (!touched.current) e.currentTarget.select()
              touched.current = true
            }}
          />
        </label>
        <label className="vr-field">
          <span>
            {t('版本说明')}
            <small>{t('选填')}</small>
            <small className="vr-limit">
              {note.length} / {versionNoteLimit}
            </small>
          </span>
          <textarea
            aria-label={t('版本说明')}
            rows={2}
            value={note}
            maxLength={versionNoteLimit}
            placeholder={t('记录这次的调整，方便以后查找')}
            onChange={(e) => writeNote(e.target.value)}
          />
        </label>
        {!source && (
          <p className="vr-local" id={hint}>
            <Database />
            {t('仅保存在此浏览器，自动保存仍会照常工作。')}
          </p>
        )}
      </div>
      <FeedbackLine value={feedback} />
      <div className="vr-actions">
        <button type="button" className="vr-secondary vr-cancel" onClick={onCancel}>
          {t('取消')}
        </button>
        <button
          className="vr-primary"
          disabled={!versionTitle(title) || !preview || !!job}
          type="submit"
          aria-describedby={source ? undefined : hint}
        >
          {job ? (
            <>
              <Spinner />
              {t(phaseText[job])}
            </>
          ) : source ? (
            <>
              <GitBranch />
              {t('创建并打开')}
            </>
          ) : (
            <>
              <Save />
              {t('保存版本')}
            </>
          )}
        </button>
      </div>
    </form>
  )
}

const wheelName: Record<WheelStyle, string> = {
  stock: '原厂',
  five: '五辐',
  split: '双五辐',
  mesh: '交叉网辐',
  aero: '空力盘',
  rally: '多辐',
}
const fieldNames: Record<VersionField, string> = {
  name: '工程名称',
  carId: '车型',
  hero: '主图',
  palette: '配色',
  finish: '漆面',
  wheels: '轮毂',
  scene: '场景',
  camera: '相机',
  skin: '车身贴图',
  settings: '布局设置',
  uploads: '导入素材',
  fonts: '工程字体',
  cars: '导入车型',
  zones: '保护区',
  focuses: '焦点',
}

const slotLabels = ['底漆', '主色', '辅色', '描线']
const effectNames = {
  none: '标准漆',
  metallic: '金属闪粉',
  pearl: '珠光',
  chameleon: '变色龙',
  carbon: '碳纤维',
  orangePeel: '橘皮',
}
const wheelSurface = { satin: '缎面', polished: '抛光', matte: '哑光' }
function ColorValues({ values }: { values: string[] }) {
  return (
    <details className="vr-color-values">
      <summary title={values.join(' · ')} aria-label={t('配色') + ' · ' + values.join(' · ')}>
        <Palette colors={values} />
        <ChevronDown />
      </summary>
      {values.map((color, i) => (
        <span key={i}>
          {t(slotLabels[i])}
          <code>{color.toUpperCase()}</code>
        </span>
      ))}
    </details>
  )
}

function fieldValue(field: VersionField, review: VersionReview, peer: VersionReview) {
  const {
    entry,
    manifest: { compact: p, camera },
  } = review
  switch (field) {
    case 'name':
      return projectTitle(p.name)
    case 'carId':
      return entry.vehicle
    case 'hero': {
      const art = assetById(p.hero, p)
      return art ? assetName(art) : '—'
    }
    case 'palette':
      return <ColorValues values={entry.colors} />
    case 'finish': {
      const other = peer.manifest.compact.paint
      return (
        <>
          {t(finishNames[p.paint.finish])}
          {(p.paint.paintEffect || other.paintEffect) &&
            ' · ' + t(effectNames[p.paint.paintEffect ?? 'none'])}
          {p.paint.coat !== other.coat && (
            <small>
              {t('清漆强度')} {Math.round(p.paint.coat * 100)}%
            </small>
          )}
          {p.paint.metal !== other.metal && (
            <small>
              {t('金属质感')} {Math.round(p.paint.metal * 100)}%
            </small>
          )}
        </>
      )
    }
    case 'wheels':
      return (
        <>
          {p.wheels?.color && <i className="vr-wheel-color" style={{ backgroundColor: p.wheels.color }} />}
          {t(wheelName[p.wheels?.style ?? 'stock'])}
          {p.wheels && ' · ' + t(wheelSurface[p.wheels.finish])}
        </>
      )
    case 'scene': {
      const studio = p.scene.scene === 'studio'
      const phase = studio
        ? { day: '标准', dawn: '暖调', night: '冷夜' }
        : { day: '白昼', dawn: '晨昏', night: '夜晚' }
      const variant = studio
        ? { neutral: '柔光', pearl: '高调', noir: '轮廓', split: '双色' }[
            p.scene.studio?.preset ?? 'neutral'
          ]
        : { sun: '晴天', cloud: '多云', rain: '雨天' }[p.scene.weather]
      return (
        <>
          {t(sceneInfo(p.scene.scene).name)}
          <small>
            {p.scene.time && t(phase[p.scene.time]) + ' · '}
            {t(variant)}
          </small>
        </>
      )
    }
    case 'camera': {
      if (!camera) return '—'
      const prev = peer.manifest.camera
      const showPosition =
        prev && camera.view === prev.view && (prev.panX !== camera.panX || prev.panY !== camera.panY)
      const showAngles =
        prev && camera.view === prev.view && (prev.angle !== camera.angle || prev.pitch !== camera.pitch)
      const degrees = (n: number) => Math.round((n * 180) / Math.PI) + '°'
      return (
        <>
          {t(viewNames[camera.view])} · {Math.round(camera.zoom * 100)}%
          {showPosition && (
            <small>
              X {Math.round(camera.panX * 100)}% · Y {Math.round(camera.panY * 100)}%
            </small>
          )}
          {showAngles && (
            <small>
              {degrees(camera.angle)} · {degrees(camera.pitch)}
            </small>
          )}
        </>
      )
    }
    case 'skin':
      return p.skin ? (assetById(p.skin.assetId, p)?.name ?? '—') : '—'
    case 'settings':
      return (
        t(({ flow: '流线', sprint: '竞速', clean: '简约' } as const)[p.settings.mode]) +
        ' · ' +
        t(p.settings.scheme === 'contrast' ? '对比色' : '相近色')
      )
    case 'uploads':
      return p.uploads.length
    case 'fonts':
      return p.fonts?.length ?? 0
    case 'cars':
      return p.cars.length
    case 'zones':
      return p.zones?.length ?? 0
    case 'focuses':
      return p.focuses?.length ?? 0
  }
}

function updateLabel({ layer, previous, type }: LayerChange) {
  if (type === 'added') return t('新增')
  if (type === 'removed') return t('移除')
  if (previous) {
    if (previous.face !== layer.face) return t(faceNames[previous.face]) + ' → ' + t(faceNames[layer.face])
    if (previous.visible !== layer.visible) return layer.visible ? t('显示') : t('隐藏')
    if (previous.locked !== layer.locked) return layer.locked ? t('锁定') : t('解锁')
    if (previous.text !== layer.text || previous.subtitle !== layer.subtitle) return t('文字')
    if (previous.name !== layer.name) return t('重命名')
    if (previous.assetId !== layer.assetId) return t('素材')
    if (previous.color !== layer.color || previous.stroke !== layer.stroke) return t('颜色')
    if (previous.width !== layer.width || previous.ratio !== layer.ratio) return t('尺寸')
    if (previous.rotation !== layer.rotation) return t('旋转')
    if (previous.x !== layer.x || previous.y !== layer.y) return t('位置')
    if (previous.opacity !== layer.opacity) return t('不透明度')
  }
  return t('修改')
}

function Delta({ source, target }: { source: VersionReview; target: VersionReview }) {
  const changes = useMemo(() => compareVersions(source.manifest, target.manifest), [source, target])
  const { fields, layers, reordered } = changes
  const stats = layers.reduce(
    (m, c) => {
      m[c.type]++
      return m
    },
    { added: 0, removed: 0, edited: 0 },
  )
  const same = !(layers.length || reordered.length || fields.length)
  const basics: VersionField[] = ['carId', 'palette', 'finish']
  const rows = [...basics, ...fields.filter((k) => !basics.includes(k))]
  return (
    <div className="vr-delta">
      {layers.length ? (
        <details className="vr-layer-changes">
          <summary className="vr-delta-stats" title={t('查看图层变动（{0}）', layers.length)}>
            <strong>
              <ChevronRight />
              {t('图层变动')}
            </strong>
            <span className="vr-add">{t('新增 {0}', stats.added)}</span>
            <span className="vr-change">{t('修改 {0}', stats.edited)}</span>
            <span className="vr-remove">{t('移除 {0}', stats.removed)}</span>
          </summary>
          <ul>
            {layers.map((change) => (
              <li key={change.layer.id}>
                <span>{t(faceNames[change.layer.face])}</span>
                <strong>
                  {change.layer.generated
                    ? t(change.layer.name)
                    : change.layer.name || change.layer.text || change.layer.assetId}
                </strong>
                <span
                  className={
                    change.type === 'added'
                      ? 'vr-add'
                      : change.type === 'removed'
                        ? 'vr-remove'
                        : 'vr-change'
                  }
                >
                  {updateLabel(change)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        !reordered.length && (
          <div className="vr-delta-stats">
            <span>
              <Check />
              {same ? t('设计和相机一致') : t('图层内容一致')}
            </span>
          </div>
        )
      )}
      {reordered.length > 0 && (
        <p className="vr-order">
          <Layers />
          {t('调序车面 · {0}', reordered.map((face) => t(faceNames[face])).join(' · '))}
        </p>
      )}
      <table className="vr-delta-table">
        <thead>
          <tr>
            <th>{t('项目')}</th>
            <th>{t('所选版本')}</th>
            <th>{t('对照版本')}</th>
          </tr>
        </thead>
        <tbody>
          <tr className={source.entry.layers !== target.entry.layers ? 'vr-different' : ''}>
            <th scope="row">{t('图层')}</th>
            <td>{source.entry.layers}</td>
            <td>{target.entry.layers}</td>
          </tr>
          {rows.map((field) => (
            <tr key={field} className={fields.includes(field) ? 'vr-different' : ''}>
              <th scope="row">{t(fieldNames[field])}</th>
              <td>{fieldValue(field, source, target)}</td>
              <td>{fieldValue(field, target, source)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {fields.length > 0 && (
        <p className="vr-detail-note">{t('高亮行表示内容有变化，包括同名项目的参数调整。')}</p>
      )}
    </div>
  )
}

function useReview(id: string, capture?: VersionCapture) {
  const [value, set] = useState<{ key: unknown; review?: VersionReview; problem?: Feedback }>()
  const key = id === current ? capture : id
  useEffect(() => {
    if (!id || !key) return
    const controller = new AbortController()
    const signal = controller.signal
    const task = id === current && capture ? currentReview(capture, signal) : reviewVersion(id, { signal })
    void task.then(
      (review) => {
        if (!signal.aborted) set({ key, review })
      },
      (error) => {
        if (!signal.aborted) set({ key, problem: message(error) })
      },
    )
    return () => controller.abort()
  }, [key, id, capture])
  return key && value?.key === key ? value : undefined
}

type CompareProps = {
  source: VersionReview
  entries: VersionEntry[]
  goBack: () => void
  compare?: (left: string, right: string, capture?: VersionCapture) => void
  feedback?: Feedback
  job?: Job
}

function Compare({ source, entries, goBack, compare, feedback, job }: CompareProps) {
  const [targetId, choose] = useState(current)
  const { project } = useStudio()
  const target = entries.some((e) => e.id === targetId && e.id !== source.entry.id) ? targetId : current
  const capture = useCapture(project, target === current)
  const result = useReview(target, target === current ? capture : undefined)
  const other = result?.review
  const labels = entries.map(entryName)
  const uniqueTitles = new Set(labels).size === labels.length
  return (
    <div className="vr-stack">
      <div className="vr-content">
        <div className="vr-compare-heading">
          <h3>{t('比较版本')}</h3>
          <span>{t('只读')}</span>
        </div>
        <div className="vr-pair">
          <div>
            <strong title={entryName(source.entry)}>{entryName(source.entry)}</strong>
            <Cover
              src={source.manifest.cover?.image}
              label={entryName(source.entry)}
              colors={source.entry.colors}
            />
            <time>{dateAndTime(source.entry.created)}</time>
          </div>
          <ArrowRight />
          <div>
            <label className="vr-picker">
              <select aria-label={t('对照版本')} value={target} onChange={(e) => choose(e.target.value)}>
                <option value={current}>{t('当前草稿')}</option>
                {entries.map((e) =>
                  e.id !== source.entry.id ? (
                    <option key={e.id} value={e.id}>
                      {entryName(e)}
                      {!uniqueTitles && ' · ' + dateAndTime(e.created)}
                    </option>
                  ) : null,
                )}
              </select>
              <ChevronDown />
            </label>
            {other ? (
              <Cover
                src={other.manifest.cover?.image}
                label={target === current ? t('当前草稿') : entryName(other.entry)}
                colors={other.entry.colors}
              />
            ) : (
              <div className="vr-picture vr-await">{result?.problem ? <AlertCircle /> : <Spinner />}</div>
            )}
            <time>
              {target === current
                ? projectTitle(project.name)
                : other
                  ? dateAndTime(other.entry.created)
                  : ''}
            </time>
          </div>
        </div>
        <FeedbackLine value={result?.problem} />
        {other && <Delta source={source} target={other} />}
      </div>
      <FeedbackLine value={feedback} />
      <div className="vr-actions">
        <button type="button" className="vr-secondary" onClick={goBack}>
          <ArrowLeft />
          {t('返回版本')}
        </button>
        {compare && (
          <button
            type="button"
            className="vr-primary"
            disabled={!other || !!job}
            onClick={() => compare(source.entry.id, target, capture)}
          >
            {job ? <Spinner /> : <Columns2 />}
            {t('打开对比视图')}
          </button>
        )}
      </div>
    </div>
  )
}

function Remove({
  entry,
  onCancel,
  onDelete,
  feedback,
  job,
}: {
  entry: VersionEntry
  onCancel: () => void
  onDelete: () => void
  feedback?: Feedback
  job?: Job
}) {
  const no = useRef<HTMLButtonElement>(null)
  useEffect(() => no.current?.focus(), [])
  return (
    <div className="vr-stack">
      <div className="vr-content vr-delete">
        <div className="vr-warning">
          <Trash2 />
        </div>
        <h3>{t('删除这个版本？')}</h3>
        <div className="vr-delete-row">
          <Cover src={entry.thumbnail} colors={entry.colors} label={entryName(entry)} compact />
          <div>
            <strong>{entryName(entry)}</strong>
            <time>{dateAndTime(entry.created)}</time>
          </div>
        </div>
        <p>{t('删除后无法恢复。当前工程、其他版本和已导出的文件都会保留。')}</p>
      </div>
      <FeedbackLine value={feedback} />
      <div className="vr-actions">
        <button type="button" className="vr-secondary" ref={no} onClick={onCancel}>
          {t('取消')}
        </button>
        <button type="button" className="vr-danger" onClick={onDelete} disabled={!!job}>
          {job ? <Spinner /> : <Trash2 />}
          {t('确认删除')}
        </button>
      </div>
    </div>
  )
}

function useCapture(project: Project, needed: boolean) {
  const [capture, set] = useState<VersionCapture>()
  useEffect(() => {
    if (!needed) return
    let keep = true
    void captureVersion(project)
      .then((value) => {
        if (keep) set(value)
      })
      .catch(() => {
        if (keep) set({ project, vehicle: versionVehicle(project) })
      })
    return () => {
      keep = false
    }
  }, [project, needed])
  return capture?.project === project ? capture : undefined
}

function DetailActions({
  select,
  onExport,
  job,
  loaded,
}: {
  select: (mode: Mode) => void
  onExport: () => void
  job?: Job
  loaded: boolean
}) {
  return (
    <div className="vr-actions vr-detail-actions">
      <button
        type="button"
        className="vr-icon vr-trash"
        aria-label={t('删除版本')}
        title={t('删除版本')}
        onClick={() => select('delete')}
      >
        <Trash2 />
      </button>
      <button
        type="button"
        className="vr-export vr-secondary"
        disabled={!loaded}
        onClick={onExport}
        aria-label={t('导出 .ita')}
        title={t('导出 .ita')}
      >
        {job === 'export' ? <Spinner /> : <Download />}
        <span>{t('导出 .ita')}</span>
      </button>
      <button
        type="button"
        className="vr-secondary vr-compare"
        disabled={!loaded}
        onClick={() => select('compare')}
      >
        <Columns2 />
        {t('比较')}
      </button>
      <button
        type="button"
        className="vr-primary vr-branch"
        disabled={!loaded}
        onClick={() => select('branch')}
      >
        <GitBranch />
        {t('从此版继续')}
      </button>
    </div>
  )
}

type Screen = { mode: Mode; id: string; detail: boolean }
export function Versions({ start, busy = false, onOpen, onCompare }: VersionsProps = {}) {
  const { project } = useStudio()
  const small = useMedia('(max-width: 759px)')
  const [library, setLibrary] = useState<VersionList>()
  const [problem, issue] = useState<Feedback>()
  const [feedback, say] = useState<Feedback>()
  const [screen, navigate] = useState<Screen>()
  const [job, working] = useState<Job>()
  const desk = useRef<HTMLElement>(null)
  const paneEl = useRef<HTMLDivElement>(null)
  const lock = useRef(false)
  const pendingRefresh = useRef(false)
  const life = useRef<AbortController | null>(null)
  const request = useRef(0)
  const id = screen?.id ?? ''
  const mode = screen?.mode ?? 'save'
  const entry = library?.entries.find((e) => e.id === id)
  const visible = !small || !!screen?.detail
  const preview = useCapture(project, mode === 'save' && visible && !!library)
  const result = useReview(mode === 'save' || !visible ? '' : id)
  const selected = result?.review

  const refresh = useCallback(async () => {
    pendingRefresh.current = false
    const token = ++request.current
    const signal = life.current?.signal
    issue(undefined)
    try {
      const list = await listVersions({ signal })
      if (signal?.aborted || token !== request.current) return
      setLibrary(list)
      navigate((prev) => {
        if (prev && (prev.mode === 'save' || list.entries.some((e) => e.id === prev.id))) return prev
        const first = list.entries[0]
        return first
          ? { mode: 'inspect', id: first.id, detail: false }
          : { mode: 'save', id: '', detail: true }
      })
    } catch (error) {
      if (!signal?.aborted && token === request.current) issue(message(error))
    }
  }, [])
  useEffect(() => {
    const active = new AbortController()
    life.current = active
    void refresh()
    const sync = () => {
      if (lock.current) pendingRefresh.current = true
      else void refresh()
    }
    const stop = watchVersions(sync)
    const onVisible = () => {
      if (!document.hidden) sync()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active.abort()
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  function choose(next: Mode, key = id, detail = true) {
    if (lock.current || busy) return
    say(undefined)
    navigate({ mode: next, id: key, detail })
  }
  function back() {
    if (mode === 'save') {
      if (!library?.entries.length) {
        studio.ui({ dialog: null })
        return
      }
      choose('inspect', entry?.id ?? library.entries[0].id, false)
    } else choose('inspect', id, mode !== 'inspect')
  }
  // A button that launched a sheet can unmount, leaving <body> focused.
  // Handle the owning dialog's native cancel event as well as hardware Esc.
  // Never consume events from another modal or a native chooser.
  useEffect(() => {
    const root = desk.current
    if (!root || !library || problem) return
    const dialog = root.closest('dialog')
    const nested =
      mode === 'branch' ||
      mode === 'delete' ||
      mode === 'compare' ||
      (small && visible && library.entries.length > 0)
    if (!nested) return
    const cancel = (e: Event) => {
      if (e.defaultPrevented) return
      e.preventDefault()
      e.stopPropagation()
      back()
    }
    const onCancel = (e: Event) => {
      if (e.target === dialog) cancel(e)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return
      const target = e.target as Node
      if ((dialog ?? root).contains(target) || (dialog?.open && target === document.body)) cancel(e)
    }
    document.addEventListener('cancel', onCancel, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('cancel', onCancel, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [mode, id, small, visible, library, busy, problem])
  useEffect(() => {
    if (!screen || !visible || mode === 'delete' || !paneEl.current) return
    // Keep focus on search and timeline controls while browsing on desktop.
    if (!small && desk.current?.contains(document.activeElement)) return
    paneEl.current.focus({ preventScroll: true })
  }, [screen, visible, small, mode])
  function run(next: Job, action: Action) {
    if (lock.current || busy || !life.current) return
    const signal = life.current.signal
    lock.current = true
    working(next)
    say(undefined)
    const execute = async () => {
      try {
        await action(signal)
      } catch (error) {
        if (!signal.aborted) {
          say(message(error, next === 'save' || next === 'branch'))
          if (
            next === 'branch' ||
            versionFailure(error).code === 'missing' ||
            versionFailure(error).code === 'changed'
          )
            void refresh()
        }
      } finally {
        lock.current = false
        if (!signal.aborted) {
          working(undefined)
          if (pendingRefresh.current) void refresh()
        }
      }
    }
    if (start) start(execute)
    else void execute()
  }
  function save(fields: VersionNote) {
    run('save', async (signal) => {
      studio.finish()
      const capture = await captureVersion()
      const created = await saveVersion(capture, fields, signal)
      if (signal.aborted) return
      await refresh()
      navigate({ mode: 'inspect', id: created.entry.id, detail: true })
      say({ message: t('版本已保存到本机') })
    })
  }
  function branch(fields: VersionNote) {
    run('branch', async (signal) => {
      studio.finish()
      const revision = studio.revision
      const capture = await captureVersion()
      const { branch: copy } = await branchVersion(id, fields, capture, {
        signal,
        isCurrent: () => studio.revision === revision,
      })
      if (signal.aborted) return
      if (onOpen) {
        let failed = false
        try {
          await onOpen(copy)
        } catch {
          failed = true
        }
        if (!signal.aborted) {
          await refresh()
          if (failed) say({ error: true, message: t('副本已保存，未能自动打开。请从时间线重新打开。') })
          navigate({ mode: 'inspect', id: copy.entry.id, detail: true })
        }
        return
      }
      // Reuse the same open, camera and autosave paths as a user .ita file.
      // Undo can return to the outgoing design; its dated backup survives reload.
      studio.replace(copy.project)
      restoreCamera(copy.camera)
      await studio.persist()
      if (studio.project !== copy.project) return
      if (studio.state.save === 'unsaved')
        studio.notify(t('已打开分支，但自动保存不可用。请导出工程备份。'), true)
      else studio.notify(t('已打开新分支，原草稿已备份'))
    })
  }
  function remove() {
    run('delete', async (signal) => {
      await deleteVersion(id, { signal })
      if (signal.aborted) return
      await refresh()
      say({ message: t('已删除版本') })
    })
  }
  function download() {
    run('export', async (signal) => {
      const { file, filename } = await exportVersion(id, signal)
      if (signal.aborted) return
      saveBlob(file, filename)
    })
  }
  function compare(left: string, right: string, draft?: VersionCapture) {
    run('compare', async (signal) => {
      const [a, b] = await Promise.all([
        readVersion(left, signal),
        right === current && draft
          ? currentReview(draft, signal).then(({ entry }) => ({
              entry,
              project: cloneVersionProject(draft.project),
              camera: draft.camera ? { ...draft.camera } : undefined,
            }))
          : readVersion(right, signal),
      ])
      if (!signal.aborted) await onCompare?.(a, b)
    })
  }

  if (problem)
    return (
      <div className="vr-unavailable">
        <AlertCircle />
        <h3>{t('暂时无法打开版本库')}</h3>
        <p>{problem.message}</p>
        <div className="vr-actions">
          <button type="button" className="vr-secondary" onClick={() => saveProject(studio.project)}>
            <FileDown />
            {t('下载当前工程')}
          </button>
          <button type="button" className="vr-primary" onClick={() => void refresh()}>
            <RotateCcw />
            {t('重试')}
          </button>
        </div>
      </div>
    )
  if (!library || !screen) return <Waiting />

  let pane: ReactNode
  if (mode === 'save')
    pane = (
      <VersionForm
        key="save"
        capture={preview}
        library={library}
        onSubmit={save}
        onCancel={back}
        feedback={feedback}
        job={job}
      />
    )
  else if (!entry) pane = <Waiting />
  else if (mode === 'delete')
    pane = <Remove entry={entry} onCancel={back} onDelete={remove} feedback={feedback} job={job} />
  else if (selected && mode === 'branch')
    pane = (
      <VersionForm
        key={'branch-' + id}
        source={selected}
        library={library}
        onSubmit={branch}
        onCancel={back}
        feedback={feedback}
        job={job}
      />
    )
  else if (selected && mode === 'compare')
    pane = (
      <Compare
        key={'compare-' + id}
        source={selected}
        entries={library.entries}
        goBack={back}
        compare={onCompare ? compare : undefined}
        feedback={feedback}
        job={job}
      />
    )
  else
    pane = (
      <div className="vr-stack" key={'detail-' + id}>
        <div className="vr-content">
          {selected ? (
            <Detail
              review={selected}
              source={library.entries.find((e) => e.id === entry.parent?.id)}
              select={(key) => choose('inspect', key)}
            />
          ) : result?.problem ? (
            <>
              <EntryHeader entry={entry} />
              <FeedbackLine value={result.problem} />
            </>
          ) : (
            <Waiting />
          )}
        </div>
        <FeedbackLine value={feedback} />
        <DetailActions loaded={!!selected} job={job} select={choose} onExport={download} />
      </div>
    )
  return (
    <section className="vr-desk" ref={desk} aria-busy={!!job}>
      <Timeline
        library={library}
        selected={mode !== 'save' ? id : undefined}
        feedback={!visible ? feedback : undefined}
        visible={!small || !visible}
        onSelect={(key) => choose('inspect', key)}
        onCreate={() => choose('save')}
      />
      {visible && (
        <div className="vr-main" ref={paneEl} tabIndex={-1} data-mode={mode} inert={!!job && !busy}>
          {small && library.entries.length > 0 && (
            <button type="button" className="vr-back" onClick={back}>
              <ArrowLeft />
              {mode === 'inspect' || mode === 'save' ? t('时间线') : t('返回版本')}
            </button>
          )}
          {pane}
        </div>
      )}
    </section>
  )
}
