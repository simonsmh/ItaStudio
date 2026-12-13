import { t as tr, display } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { Archive, Check, ChevronRight, Download, FolderPlus, ImagePlus, Maximize2, X } from 'lucide-react'
import { defaultTeslaTemplate, teslaTemplates, paintShopId } from '../engine/tesla'
import { wrapFilename } from '../engine/wrapFile'
import {
  composeTeslaFile,
  defaultWrapName,
  teslaDownload,
  type TeslaFile,
  type TeslaFormat,
} from '../studio/teslaExport'
import { saveBlob } from '../studio/files'
import { studio } from '../studio/store'
import { Segments, Select, Spinner } from './Common'
import { useStudio, viewport } from './session'
import type { Project } from '../studio/types'
import './tesla.css'

const options = teslaTemplates.map((t) => [t.id, t.name] as const)
type Result = { project: Project; base?: File; template: string; retry: number } & (
  { error: string } | { file: TeslaFile; src: string }
)
type SidePreview = { file: TeslaFile; src?: string; error?: string }
function message(error: unknown) {
  return error instanceof Error ? error.message : '生成失败，请重试'
}

function ImagePreview({ src, label }: { src: string; label: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [full, zoom] = useState(false)
  return (
    <>
      <button
        type="button"
        className="tw-picture"
        onClick={() => dialog.current?.showModal()}
        aria-label={tr('放大') + tr(label)}
      >
        <img draggable={false} src={src} alt={tr(label)} />
        <span>
          <Maximize2 size={16} />
        </span>
      </button>
      <dialog
        className="tw-inspect"
        ref={dialog}
        aria-label={tr(label) + tr('大图')}
        onCancel={(event) => event.stopPropagation()}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
      >
        <header>
          <strong>{tr(label)}</strong>
          <button aria-pressed={full} onClick={() => zoom(!full)}>
            {full ? tr('适应窗口') : tr('原始尺寸')}
          </button>
          <button aria-label={tr('关闭大图')} onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </header>
        <div className="tw-large" data-full={full}>
          <img alt={tr(label) + tr('大图')} src={src} draggable={false} onClick={() => zoom(!full)} />
        </div>
      </dialog>
    </>
  )
}
function Proof({ file, src }: { file: TeslaFile; src: string }) {
  const [mode, show] = useState<'wrap' | 'sides'>('wrap')
  const [side, setSide] = useState<SidePreview>()
  useEffect(() => {
    if (mode !== 'sides') return
    let url = ''
    const task = new AbortController()
    void import('../engine/teslaSides')
      .then(({ previewTeslaSides }) => previewTeslaSides(file.blob, file.templateId, task.signal))
      .then((image) => {
        if (task.signal.aborted) return
        url = URL.createObjectURL(image)
        setSide({ file, src: url })
      })
      .catch((e) => {
        if (!task.signal.aborted) setSide({ file, error: message(e) })
      })
    return () => {
      task.abort()
      if (url) URL.revokeObjectURL(url)
      setSide(undefined)
    }
  }, [file, mode])
  const picture = mode === 'wrap' ? src : side?.file === file ? side.src : undefined
  return (
    <>
      <Segments
        label="车衣预览"
        value={mode}
        items={[
          ['wrap', '展开图'],
          ['sides', '左右侧'],
        ]}
        onChange={show}
      />
      <div className="tw-checker">
        {picture ? (
          <ImagePreview label={mode === 'wrap' ? '车衣展开图' : '左右门板'} src={picture} />
        ) : side?.error ? (
          <p role="alert">{tr(side.error)}</p>
        ) : (
          <Spinner />
        )}
        {picture && mode === 'sides' && <span className="tw-side-key">{tr('上图为左侧，下图为右侧')}</span>}
      </div>
      <div className="tw-stat">
        <span>
          <Check size={15} />
          {file.width} × {file.height}
        </span>
        <span>{Math.ceil(file.blob.size / 1000)} KB</span>
        <span>{tr(file.mode)}</span>
      </div>
    </>
  )
}

export function TeslaExport() {
  const { project, exportTemplate } = useStudio()
  const [template, change] = useState(() => exportTemplate ?? defaultTeslaTemplate(project.carId))
  const [name, rename] = useState<string>()
  const [base, underlay] = useState<File>()
  const [result, setResult] = useState<Result>()
  const [retry, refresh] = useState(0)
  const [extras, bundle] = useState<File[]>([])
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const more = useRef<HTMLInputElement>(null)
  const filename = name ?? defaultWrapName(project, template)
  const finalName = wrapFilename(filename)
  useEffect(() => {
    const task = new AbortController()
    let src = ''
    const current = { project, base, template, retry }
    setResult(undefined)
    void composeTeslaFile(project, template, task.signal, base, viewport.stage)
      .then((file) => {
        if (task.signal.aborted) return
        src = URL.createObjectURL(file.blob)
        setResult({ ...current, file, src })
      })
      .catch((e) => {
        if (!task.signal.aborted) setResult({ ...current, error: message(e) })
      })
    return () => {
      task.abort()
      if (src) URL.revokeObjectURL(src)
    }
  }, [project, template, base, retry])
  const current =
    result?.project === project &&
    result.template === template &&
    result.base === base &&
    result.retry === retry
      ? result
      : undefined
  const ready = current && 'file' in current ? current : undefined
  const downloading = useRef(false)
  useEffect(
    () => () => {
      downloading.current = false
    },
    [],
  )
  const save = async (format: TeslaFormat) => {
    if (!ready || busy || downloading.current) return
    downloading.current = true
    wait(true)
    warn('')
    try {
      const output = await teslaDownload(ready.file, finalName, format, extras)
      if (!downloading.current) return
      saveBlob(output.blob, output.filename)
      studio.notify(format === 'usb' ? '已生成 USB 车衣包，解压到 U 盘根目录' : '已生成 Tesla 车衣 PNG')
    } catch (e) {
      if (downloading.current) warn(message(e))
    } finally {
      downloading.current = false
      wait(false)
    }
  }
  const exact = paintShopId(project.carId) === template
  const skin = project.skin?.carId === project.carId ? project.skin : null
  const nativeUV = skin && ((skin.layout ?? 'native') === 'native' || skin.oppositeLayout === 'native')
  return (
    <div className="tw-export">
      <div className="tw-left">
        {ready ? (
          <Proof file={ready.file} src={ready.src} />
        ) : (
          <div className="tw-checker tw-progress" role="status">
            {current && 'error' in current ? (
              <>
                <span role="alert">{tr(current.error)}</span>
                <button onClick={() => refresh((n) => n + 1)}>{tr('重新生成')}</button>
              </>
            ) : (
              <>
                <Spinner />
                {tr('正在合成车衣…')}
              </>
            )}
          </div>
        )}
      </div>
      <div className="tw-controls">
        <label className="tw-input">
          {tr('车型模板')}
          <Select
            label="Tesla 车型模板"
            items={options}
            value={template}
            onChange={(next) => {
              if (next !== template) {
                change(next)
                underlay(undefined)
                bundle([])
                warn('')
              }
            }}
          />
        </label>
        <p className={'tw-note' + (!exact ? ' tw-alert' : '')}>
          {exact
            ? tr('合成底漆与六面可见图层，保留车窗留白。')
            : tr('按所选模板重新布局，下载前请核对年款与车门接缝。')}
          {skin && ' '}
          {skin &&
            (base
              ? tr('手动选择的车衣底图优先。')
              : !exact
                ? tr('跨车型导出不包含 UV 底图。')
                : nativeUV
                  ? tr('模型自带 UV 会按车身重投影，请核对接缝。')
                  : tr('将合成当前左右贴图与各自的强度。'))}
        </p>
        <div className="tw-attach">
          <input
            type="file"
            hidden
            ref={input}
            accept="image/png,.png"
            aria-label={tr('已有车衣底图')}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) underlay(file)
            }}
          />
          <button
            disabled={busy}
            onClick={() => input.current?.click()}
            title={tr(base?.name ?? '使用同款 Tesla 模板 PNG 作为底图，再叠加当前图层')}
          >
            <ImagePlus size={17} />
            <span>{display(base?.name) || tr('叠加已有车衣底图')}</span>
            {!base && <small>PNG</small>}
          </button>
          {base && (
            <button disabled={busy} aria-label={tr('移除车衣底图')} onClick={() => underlay(undefined)}>
              <X size={16} />
            </button>
          )}
        </div>
        <label className="tw-input">
          {tr('文件名')}
          <span className="tw-name">
            <input
              aria-label={tr('车衣文件名')}
              type="text"
              value={filename}
              maxLength={80}
              spellCheck={false}
              onChange={(e) => rename(e.target.value)}
            />
            <span>.png</span>
          </span>
        </label>
        {filename + '.png' !== finalName && (
          <p className="tw-note tw-alert" role="status">
            {tr('将保存为')} {tr(finalName)}
          </p>
        )}
        <div className="tw-actions">
          <button className="primary" disabled={!ready || busy} onClick={() => void save('png')}>
            <Download size={17} />
            {tr('下载 PNG')}
          </button>
          <button className="tw-usb" disabled={!ready || busy} onClick={() => void save('usb')}>
            <Archive size={17} />
            {tr('USB 包')}
            {extras.length ? ' · ' + (extras.length + 1) : ''}
          </button>
        </div>
        {error && (
          <p role="alert" className="tw-note tw-alert">
            {tr(error)}
          </p>
        )}
        <details className="tw-help">
          <summary>
            <ChevronRight size={16} />
            {tr('导入车辆与 USB 打包')}
          </summary>
          <p>
            <b>Tesla App 4.59.0+</b>　{tr('Creations → Wrap → Upload，选择下载的 PNG。')}
          </p>
          <p>
            <b>USB</b>　{tr('把 ZIP 解压到 U 盘根目录，保留 Wraps 文件夹。每组最多 10 张。')}
          </p>
          <input
            type="file"
            accept="image/png,.png"
            multiple
            hidden
            ref={more}
            aria-label={tr('追加车衣到 USB 包')}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (!files.length) return
              if (files.length + extras.length > 9) {
                warn('加上当前车衣，一个 USB 包最多 10 张')
                return
              }
              bundle([...extras, ...files])
              warn('')
            }}
          />
          <button
            className="tw-add"
            disabled={busy || extras.length >= 9}
            onClick={() => more.current?.click()}
          >
            <FolderPlus size={16} />
            {tr('追加同款车衣 PNG')}
          </button>
          {extras.map((f, i) => (
            <div className="tw-extra" key={i}>
              <span>{tr(f.name)}</span>
              <button
                disabled={busy}
                aria-label={tr('移除 ') + tr(f.name)}
                onClick={() => {
                  bundle(extras.filter((_, k) => k !== i))
                  warn('')
                }}
              >
                <X size={15} />
              </button>
            </div>
          ))}
          <p>
            <b>{tr('车机')}</b>　{tr('Toybox → Paint Shop → Wraps。')}
            <a href="https://github.com/teslamotors/custom-wraps" target="_blank" rel="noreferrer">
              {tr('查看官方说明')}
            </a>
          </p>
        </details>
      </div>
      <p className="tw-foot">
        {tr('用于 Tesla 车机的 3D 车辆外观。车身分片按官方模板近似对位，轮毂、光影和反射不写入图片。')}
      </p>
    </div>
  )
}
