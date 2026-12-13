import { t as tr } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Crosshair, Eye, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { studio } from '../studio/store'
import { focusFromEyes, suggestAssetFocus, type FocusSuggestion } from '../studio/subject'
import { clamp, type Asset } from '../studio/types'
import { IconButton, Slider } from './Common'
import './focusPicker.css'

type Point = { x: number; y: number }
export function FocusPicker({ asset: a }: { asset: Asset }) {
  const custom = a.type === 'custom'
  const [open, set] = useState(custom)
  const [advice, suggest] = useState<FocusSuggestion | null>()
  const [zoom, magnify] = useState<Point>()
  const [pair, mark] = useState<{ cursor: Point; first?: Point }>()
  const dragging = useRef<number | null>(null)
  const canvas = useRef<HTMLButtonElement>(null)
  const ratio = a.width / a.height
  const edited = studio.project.focuses?.some((f) => f.assetId === a.id)
  const preview = !a.focus && advice
  const [x, y, width] = a.focus ?? (advice ? [advice.x, advice.y, advice.width] : [0.5, 0.5, 0.38])
  const cursor = pair?.cursor ?? { x, y }
  const scale = zoom ? 4 : 1
  const left = zoom ? clamp(zoom.x - 0.125, 0, 0.75) : 0
  const top = zoom ? clamp(zoom.y - 0.125, 0, 0.75) : 0
  const position = (u: number, v: number) => ({
    left: (u - left) * scale * 100 + '%',
    top: (v - top) * scale * 100 + '%',
  })

  // A new asset remounts this component. Do not reanalyse on every pointer
  // sample, and never write an asynchronous result to the project or undo log.
  useEffect(() => {
    if (!custom || !open || advice !== undefined || edited) return
    let active = true
    const frame = requestAnimationFrame(() => {
      void suggestAssetFocus({ type: a.type, thumb: a.thumb }).then((p) => {
        if (active) suggest(p ?? null)
      })
    })
    return () => {
      active = false
      cancelAnimationFrame(frame)
    }
  }, [a.thumb, a.type, advice, custom, edited, open])

  const update = (nx: number, ny: number, w = width) => studio.focusImage(a.id, { x: nx, y: ny, width: w })
  function point(e: React.PointerEvent<HTMLButtonElement>) {
    const bounds = e.currentTarget.getBoundingClientRect()
    return {
      x: clamp(left + (e.clientX - bounds.left) / (bounds.width * scale)),
      y: clamp(top + (e.clientY - bounds.top) / (bounds.height * scale)),
    }
  }
  function finish(id: number, cancel = false) {
    if (dragging.current !== id) return
    dragging.current = null
    studio.finish(cancel)
  }
  function pick(p: Point) {
    if (!pair) return update(p.x, p.y)
    if (!pair.first) return mark({ first: p, cursor: p })
    const f = focusFromEyes(pair.first, p, ratio)
    if (!f) return
    update(f.x, f.y, f.width)
    mark(undefined)
  }
  function key(e: React.KeyboardEvent) {
    if (pair && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') mark(undefined)
      else pick(cursor)
      return
    }
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    e.stopPropagation()
    const step = (e.shiftKey ? 0.05 : 0.005) / scale
    const p = {
      x: clamp(cursor.x + step * (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)),
      y: clamp(cursor.y + step * (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)),
    }
    if (zoom && (p.x < left || p.x > left + 0.25 || p.y < top || p.y > top + 0.25)) magnify(p)
    if (pair) mark({ ...pair, cursor: p })
    else update(p.x, p.y)
  }
  return (
    <div className="focus-picker">
      <div className="focus-head">
        <button
          aria-expanded={open}
          onClick={() => {
            mark(undefined)
            set(!open)
          }}
        >
          <Crosshair size={17} />
          {tr('主图焦点')}
          <small>
            {edited
              ? tr('已标记')
              : a.eyes
                ? tr('内置眼位')
                : a.focus
                  ? tr('内置')
                  : preview
                    ? tr('待采纳')
                    : tr('图片中心')}
          </small>
          <ChevronDown size={14} />
        </button>
        {edited && (
          <IconButton
            label="重置主图焦点"
            icon={RotateCcw}
            size={15}
            onClick={() => {
              mark(undefined)
              magnify(undefined)
              studio.focusImage(a.id, null)
            }}
          />
        )}
      </div>
      {open && (
        <>
          <div className="focus-box">
            <button
              ref={canvas}
              className={'focus-canvas' + (preview && !pair ? ' is-preview' : '')}
              style={{ width: 'min(100%, ' + ratio * 15 + 'rem)', aspectRatio: ratio }}
              aria-label={tr('标记主图焦点')}
              onKeyDown={key}
              onPointerDown={(e) => {
                if (e.button !== 0 || !e.isPrimary || dragging.current !== null) return
                const p = point(e)
                if (!pair) {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  dragging.current = e.pointerId
                  studio.begin()
                }
                pick(p)
              }}
              onPointerMove={(e) => {
                if (dragging.current === e.pointerId) pick(point(e))
              }}
              onLostPointerCapture={(e) => finish(e.pointerId)}
              onPointerCancel={(e) => finish(e.pointerId, true)}
            >
              <img
                src={a.image}
                alt=""
                draggable={false}
                style={{ ...position(0, 0), width: scale * 100 + '%', height: scale * 100 + '%' }}
              />
              {!pair && <i style={{ ...position(x, y), width: width * scale * 100 + '%' }} />}
              {!pair &&
                a.eyes?.map(([u, v], i) => <span className="focus-eye" key={i} style={position(u, v)} />)}
              {pair?.first && <span className="focus-eye" style={position(pair.first.x, pair.first.y)} />}
              <Crosshair size={18} style={position(cursor.x, cursor.y)} />
            </button>
          </div>
          <div className="focus-toolbar">
            <span>
              X {(cursor.x * 100).toFixed(1)}% · Y {(cursor.y * 100).toFixed(1)}%
            </span>
            <button
              type="button"
              aria-pressed={!!pair}
              onClick={() => {
                mark(pair ? undefined : { cursor: { x, y } })
                canvas.current?.focus({ preventScroll: true })
              }}
            >
              <Eye size={15} />
              {pair ? tr('取消') : tr('双眼取中')}
            </button>
            <IconButton
              label={zoom ? '查看完整主图' : '放大焦点 4 倍'}
              icon={zoom ? ZoomOut : ZoomIn}
              size={16}
              onClick={() => magnify(zoom ? undefined : cursor)}
              aria-pressed={!!zoom}
            />
          </div>
          {pair ? (
            <p role="status" className="hint">
              {pair.first
                ? tr('再点另一只眼睛，按中点和眼距设置焦点。')
                : tr('先点一只眼睛。也可以用方向键移动，按回车确认。')}
            </p>
          ) : (
            <>
              {preview ? (
                <div className="focus-advice" role="status">
                  <span>
                    {preview.method === 'contrast'
                      ? preview.confidence === 'distinct'
                        ? tr('本机建议 · 疑似眼部')
                        : tr('粗略建议 · 局部明暗')
                      : preview.method === 'upper-body'
                        ? tr('本机建议 · 轮廓上部')
                        : tr('本机建议 · 可见区域中心')}
                  </span>
                  <button type="button" onClick={() => update(x, y)}>
                    {tr('采用建议')}
                  </button>
                </div>
              ) : custom && !edited && advice === null ? (
                <p className="hint" role="status">
                  {tr('无法可靠定位，请手动标记。')}
                </p>
              ) : null}
              <Slider
                label="焦点宽度"
                value={width}
                min={0.02}
                max={1}
                step={0.01}
                onChange={(v) => update(x, y, v)}
              />
              <p className="hint">
                {preview
                  ? tr('建议仅在本机计算。请核对标记，采纳或手动调整后才会用于布局。')
                  : tr(
                      '点按或拖动十字标记对准双眼。智能布局会优先让这个区域避开门缝和保护区，手动放置的主图保持原位。',
                    )}
              </p>
            </>
          )}
        </>
      )}
    </div>
  )
}
