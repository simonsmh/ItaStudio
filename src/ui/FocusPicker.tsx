import { t as tr } from '../i18n'
import { useState } from 'react'
import { ChevronDown, Crosshair, RotateCcw } from 'lucide-react'
import { studio } from '../studio/store'
import { clamp, type Asset } from '../studio/types'
import { IconButton, Slider } from './Common'

export function FocusPicker({ asset: a }: { asset: Asset }) {
  const [open, set] = useState(a.type === 'custom')
  const [x, y, width] = a.focus ?? [0.5, 0.5, 0.38]
  const ratio = a.width / a.height
  const edited = studio.project.focuses?.some((f) => f.assetId === a.id)
  const update = (nx: number, ny: number, w = width) => studio.focusImage(a.id, { x: nx, y: ny, width: w })
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect()
    update(clamp((e.clientX - bounds.left) / bounds.width), clamp((e.clientY - bounds.top) / bounds.height))
  }
  const key = (e: React.KeyboardEvent) => {
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    e.stopPropagation()
    const step = e.shiftKey ? 0.05 : 0.005
    update(
      x + step * (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0),
      y + step * (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0),
    )
  }
  return (
    <div className="focus-picker">
      <div className="focus-head">
        <button aria-expanded={open} onClick={() => set(!open)}>
          <Crosshair size={17} />
          {tr('主图焦点')}
          <small>{edited ? tr('已标记') : a.focus ? tr('内置') : tr('图片中心')}</small>
          <ChevronDown size={14} />
        </button>
        {edited && (
          <IconButton
            label="重置主图焦点"
            icon={RotateCcw}
            size={15}
            onClick={() => studio.focusImage(a.id, null)}
          />
        )}
      </div>
      {open && (
        <>
          <div className="focus-box">
            <button
              className="focus-canvas"
              style={{ width: 'min(100%, ' + ratio * 15 + 'rem)', aspectRatio: ratio }}
              aria-label={tr('标记主图焦点')}
              onKeyDown={key}
              onPointerDown={(e) => {
                if (e.button === 0) {
                  studio.begin()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  move(e)
                }
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
              }}
              onLostPointerCapture={() => studio.finish()}
              onPointerCancel={() => studio.finish(true)}
            >
              <img src={a.image} alt="" draggable={false} />
              <i style={{ left: x * 100 + '%', top: y * 100 + '%', width: width * 100 + '%' }} />
              <Crosshair size={18} style={{ left: x * 100 + '%', top: y * 100 + '%' }} />
            </button>
          </div>
          <Slider
            label="焦点宽度"
            value={width}
            min={0.02}
            max={1}
            step={0.01}
            onChange={(v) => update(x, y, v)}
          />
          <p className="hint">
            {tr(
              '点按或拖动十字标记对准双眼。智能布局会优先让这个区域避开门缝和保护区，手动放置的主图保持原位。',
            )}
          </p>
        </>
      )}
    </div>
  )
}
