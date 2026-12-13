import { t as tr, display } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  MapPin,
  Image as ImageIcon,
  Paintbrush,
  Plus,
  Download,
  Link2,
  Expand,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import { editionById, editionLink, editions } from '../editions'
import { studio } from '../studio/store'
import { saveProject } from '../studio/files'
import { presets, preparePreset, type PresetTarget } from '../studio/presets'
import { assetById, carById } from '../data/library'
import { finishNames } from '../studio/types'
import { copyText, go, useStudio } from './session'
import { Select, Spinner } from './Common'
import './presets.css'

type Props = {
  start: (operation: (signal: AbortSignal) => Promise<void>, cancelable?: boolean) => void
  busy: boolean
}
const angles = [
  ['', '棚拍'],
  ['-side', '正侧'],
  ['-right', '右侧'],
  ['-front', '前杠'],
  ['-rear', '后杠'],
  ['-hood', '前盖'],
  ['-roof', '顶盖'],
  ['-solid', '实顶'],
  ['-night', '雨夜'],
  ['-art', '立绘'],
] as const
function InspectPhoto({
  title,
  url,
  angle,
  choose,
  close,
}: {
  title: string
  url: string
  angle: string
  choose: (key: string) => void
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(false)
  const [loaded, setLoaded] = useState('')
  const drag = useRef<{ x: number; y: number; scrollX: number; scrollY: number; moved: boolean } | null>(
    null,
  )
  const index = Math.max(
    0,
    angles.findIndex(([key]) => key === angle),
  )
  const next = (delta: number) => choose(angles[(index + delta + angles.length) % angles.length][0])
  const at = useRef({ x: 0.5, y: 0.5 })
  const toggle = (x = 0.5, y = 0.5) => {
    at.current = { x, y }
    setZoom(!zoom)
  }
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  useEffect(() => {
    const box = area.current!
    if (loaded !== url || !zoom) return
    box.scrollLeft = at.current.x * box.scrollWidth - box.clientWidth / 2
    box.scrollTop = at.current.y * box.scrollHeight - box.clientHeight / 2
    at.current = { x: 0.5, y: 0.5 }
  }, [zoom, url, loaded])
  return (
    <dialog
      ref={ref}
      aria-label={tr('高清预览')}
      className="inspect-photo"
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          next(e.key === 'ArrowLeft' ? -1 : 1)
        }
        e.stopPropagation()
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === ref.current) close()
      }}
    >
      <header>
        <b>{title}</b>
        <button
          aria-label={tr(zoom ? '适应窗口' : '原始尺寸')}
          title={tr(zoom ? '适应窗口' : '原始尺寸')}
          onClick={() => toggle()}
        >
          {zoom ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
        </button>
        <a
          href={url}
          aria-label={tr('下载原图')}
          title={tr('下载原图')}
          download={url.split('/').at(-1)?.split('?')[0]}
        >
          <Download size={19} />
        </a>
        <button aria-label={tr('关闭高清预览')} onClick={close}>
          <X size={21} />
        </button>
      </header>
      <div
        ref={area}
        className={'photo-scroll' + (zoom ? ' native' : '')}
        onPointerDown={(e) => {
          drag.current = null
          if (!zoom || e.pointerType !== 'mouse' || e.button !== 0) return
          const box = e.currentTarget
          box.setPointerCapture(e.pointerId)
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            scrollX: box.scrollLeft,
            scrollY: box.scrollTop,
            moved: false,
          }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y
          if (Math.hypot(dx, dy) > 3) d.moved = true
          e.currentTarget.scrollTo(d.scrollX - dx, d.scrollY - dy)
        }}
        onClick={(e) => {
          if (drag.current?.moved) return
          const b = e.currentTarget.querySelector('img')?.getBoundingClientRect()
          if (b && b.width && b.height)
            toggle((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)
        }}
      >
        {loaded !== url && <Spinner />}
        <img key={url} alt={title} src={url} onLoad={() => setLoaded(url)} draggable={false} />
      </div>
      <footer>
        <button aria-label={tr('上一张')} onClick={() => next(-1)}>
          <ChevronLeft />
        </button>
        <span>
          {index + 1} / {angles.length}　{tr(angles[index][1])} ·{' '}
          {angle === '-art' ? 'WebP' : angle === '-solid' ? 'AE86' : 'Model 3'}
        </span>
        <button aria-label={tr('下一张')} onClick={() => next(1)}>
          <ChevronRight />
        </button>
      </footer>
    </dialog>
  )
}
const games = [...new Set(presets.map((look) => look.game))]
export function PresetsDialog({ start, busy }: Props) {
  const { project, presetEntry } = useStudio()
  const [selection, select] = useState(
    () => presets.find((p) => p.id === (presetEntry || project.settings.edition)) ?? presets[0],
  )
  const [filter, setFilter] = useState(presetEntry ? 'featured' : '')
  const [angle, setAngle] = useState('')
  const [inspecting, setInspecting] = useState(false)
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = rail.current
    const active = box?.querySelector('button[aria-pressed=true]')
    if (!box || !active) return
    const rect = active.getBoundingClientRect(),
      bounds = box.getBoundingClientRect()
    if (rect.left < bounds.left || rect.right > bounds.right)
      box.scrollBy((rect.left + rect.right - bounds.left - bounds.right) / 2, 0)
  }, [angle, selection])
  const featured = editionById(selection.id)
  const [target, setTarget] = useState<PresetTarget>('wrap')
  const list = useRef<HTMLDivElement>(null)
  const match = (game: string) => (p: (typeof presets)[number]) =>
    !game || (game === 'featured' ? !!editionById(p.id) : p.game === game)
  const picks = presets.filter(match(filter))
  useEffect(() => {
    // A native dialog has no size until its parent calls showModal(). Also
    // track rotation between the horizontal and vertical versions of the rail.
    const rail = list.current!
    const target = rail.querySelector('[aria-pressed="true"]')
    if (!target) return
    const observer = new ResizeObserver(() => {
      const box = target.getBoundingClientRect()
      const visible = rail.getBoundingClientRect()
      const delta = (start: number, end: number) => (start < 0 ? start : Math.max(0, end))
      rail.scrollBy(
        delta(box.left - visible.left, box.right - visible.right),
        delta(box.top - visible.top, box.bottom - visible.bottom),
      )
    })
    observer.observe(rail)
    return () => observer.disconnect()
  }, [selection, filter])
  const previewSuffix = featured ? angle : ''
  const portrait = featured && angle === '-art' ? assetById(featured.artId) : undefined
  const picture = portrait?.image ?? selection.thumb.replace('.webp', previewSuffix + '.webp') + '?v=140'
  const carName = previewSuffix === '-solid' ? 'Toyota AE86' : selection.vehicle
  const car = carById(project)
  const choose = (option: PresetTarget) => {
    setTarget(option)
    start(async (signal) => {
      const next = await preparePreset(project, selection.id, option)
      signal.throwIfAborted()
      if (project !== studio.project || studio.drafting) throw Error('当前设计有变化，请重新选择方案')
      if (option === 'design') {
        studio.replace(next)
        go('free')
      } else {
        studio.change(next, null)
        studio.ui({ dialog: null, presetEntry: undefined })
      }
      studio.notify(tr('已应用「{0}」，撤销可恢复原稿', tr(selection.name)))
    }, true)
  }
  return (
    <>
      <div className="look-browser">
        <div className="look-preview">
          <div className={'look-frame' + (portrait ? ' look-art' : '')}>
            <img
              src={picture}
              alt={
                portrait
                  ? tr('{0}的透明主图', tr(selection.character))
                  : tr('{0} · {1} 的三维效果', tr(selection.character), tr(carName))
              }
              onClick={featured ? () => setInspecting(true) : undefined}
            />
            <span className="look-place">
              {portrait ? <ImageIcon size={14} /> : <MapPin size={14} />}
              {portrait
                ? portrait.width + ' × ' + portrait.height
                : previewSuffix === '-solid'
                  ? 'Toyota AE86'
                  : previewSuffix === '-night'
                    ? tr('霓虹街区')
                    : tr(selection.location)}
            </span>
            {featured && (
              <button
                className="look-full"
                aria-label={tr('高清预览')}
                title={tr('高清预览')}
                onClick={() => setInspecting(true)}
              >
                <Expand size={18} />
              </button>
            )}
          </div>
          {featured && (
            <div ref={rail} className="look-angles" role="group" aria-label={tr('查看不同角度')}>
              {angles.map(([key, caption]) => (
                <button key={key} aria-pressed={angle === key} onClick={() => setAngle(key)}>
                  {tr(caption)}
                </button>
              ))}
            </div>
          )}
          {featured && inspecting && (
            <InspectPhoto
              title={tr(selection.character) + ' · ' + tr(selection.name)}
              url={portrait?.image ?? picture.replace('/presets/', '/presets/full/')}
              angle={angle}
              choose={setAngle}
              close={() => setInspecting(false)}
            />
          )}
          <div className="look-info" aria-live="polite">
            <section>
              <h3>{tr(selection.name)}</h3>
              <span>
                {tr(selection.character)} · {tr(selection.game)}
              </span>
            </section>
            <div className="look-palette">
              <span>{display(finishNames[selection.finish])}</span>
              {[selection.base, ...selection.palette].map((color, index) => (
                <i key={index} style={{ background: color }} title={tr(color)} />
              ))}
            </div>
          </div>
        </div>
        <div className="look-index">
          <Select
            label="筛选方案作品"
            value={filter}
            items={[
              ['', tr('全部作品 · {0} 套', presets.length)],
              ['featured', tr('首屏精选 · {0} 套', editions.length)],
              ...games.map((g) => [g, g] as const),
            ]}
            onChange={(filter) => {
              setFilter(filter)
              select(presets.find(match(filter))!)
              if (list.current) list.current.scrollTo(0, 0)
            }}
          />
          <div
            className={'look-list' + (filter === 'featured' ? ' featured-list' : '')}
            ref={list}
            aria-label={tr('整车方案')}
          >
            {picks.map((p) => (
              <button key={p.id} aria-pressed={p === selection} onClick={() => select(p)}>
                <img src={p.thumb + '?v=140'} alt="" loading="lazy" />
                <span>
                  <b>{tr(p.name)}</b>
                  <small>{editionById(p.id) ? tr(p.character) + ' · Model 3' : tr(p.vehicle)}</small>
                </span>
                {p === selection && <Check size={16} />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="look-footer">
        <div>
          <p>
            {tr('套用到')} {tr(car.make)} {tr(car.model)}{' '}
            {tr('会保留当前取景、手动图层和锁定图层。以整车方案新建会替换当前设计。两种操作均可撤销。')}
          </p>
          <div className="look-links">
            {featured && (
              <button
                className="look-save"
                title={tr('仅分享内置示例')}
                onClick={() => void copyText(editionLink(location.href, selection.id))}
              >
                <Link2 size={14} />
                {tr('复制示例链接')}
              </button>
            )}
            <button className="look-save" onClick={() => saveProject(project)}>
              <Download size={14} />
              {tr('下载当前工程')}
            </button>
          </div>
        </div>
        <div className="look-actions">
          <button className="subtle" onClick={() => choose('design')}>
            {busy && target === 'design' ? <Spinner /> : <Plus size={18} />}
            {tr('以整车方案新建')}
          </button>
          <button className="primary" onClick={() => choose('wrap')}>
            {busy && target === 'wrap' ? <Spinner /> : <Paintbrush size={18} />}
            {tr('套用到当前车')}
          </button>
        </div>
      </div>
    </>
  )
}
