import { t as tr } from '../i18n'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, GalleryHorizontalEnd, Grip, ScanLine, Upload, X } from 'lucide-react'
import { studio } from '../studio/store'
import { clamp, type Panel } from '../studio/types'
import { compactQuery, openPanel, panels, useMedia, useStudio } from './session'
import { IconButton } from './Common'
import { Library, AutoPanel } from './Library'

import { TextPanel, LayerPanel } from './Layers'
import { PaintPanel } from './Paint'
import { ScenePanel, VehiclePanel } from './World'
import { AgentPanel, HelpPanel, CreditsPanel } from './Info'

const content: Partial<Record<Panel, React.ComponentType>> = {
  library: Library,
  auto: AutoPanel,
  layers: LayerPanel,
  paint: PaintPanel,
  text: TextPanel,
  scene: ScenePanel,
  vehicles: VehiclePanel,
  agent: AgentPanel,
  help: HelpPanel,
  credits: CreditsPanel,
}
const positions = new Map<Panel, { x: number; y: number }>()
const fit = () => document.querySelector('.render-canvas')?.dispatchEvent(new Event('fitcamera'))
function settleWindow(node: HTMLElement, pos?: { x: number; y: number }) {
  const area = node.parentElement!
  area.style.removeProperty('--dock-on-right')
  node.style.removeProperty('max-height')
  delete node.dataset.edge
  if (!pos) {
    node.style.removeProperty('left')
    node.style.removeProperty('top')
    return
  }
  const width = area.clientWidth,
    height = area.clientHeight
  const rail = area.querySelector('.rail')?.getBoundingClientRect()
  const selectors = area.querySelector('.scene-selectors')?.getBoundingClientRect()
  const dock = area.querySelector('.view-tools')?.getBoundingClientRect()
  let x = pos.x,
    top = 6
  if (rail && selectors && x < width * 0.18) {
    // Leave the mode rail and vehicle selectors usable even on short screens.
    x = Math.max(x, rail.right + 8)
    top = selectors.bottom - area.getBoundingClientRect().top + 8
    node.style.maxHeight = height - top - 6 + 'px'
    node.dataset.edge = 'left'
    if (dock)
      area.style.setProperty(
        '--dock-on-right',
        Math.min(width - 8 - dock.width * 0.5, (width + x + node.offsetWidth) * 0.5) + 'px',
      )
  }
  node.style.left = clamp(x, 6, width - node.offsetWidth - 6) + 'px'
  node.style.top = clamp(pos.y, top, height - node.offsetHeight - 6) + 'px'
}
export function Floating() {
  const { panel } = useStudio()
  const compact = useMedia(compactQuery)
  if (!panel) return null
  // Retain wheel controls, the inspection camera and garage filters on rotation.
  const key = compact && panel !== 'paint' && panel !== 'vehicles' ? panel + '-mobile' : panel
  return <Window key={key} panel={panel} compact={compact} />
}
function Window({ panel, compact }: { panel: Panel; compact: boolean }) {
  const el = useRef<HTMLElement>(null)
  const moving = useRef<{
    x: number
    y: number
    dx: number
    dy: number
    w: number
    h: number
    W: number
    H: number
  } | null>(null)
  const [held, hold] = useState(false)
  const [expanded, expand] = useState(false)
  const Component = content[panel]
  const reset = () => {
    positions.delete(panel)
    if (el.current) settleWindow(el.current)
    fit()
  }
  useLayoutEffect(() => {
    if (!el.current) return
    if (compact) {
      if (panel === 'paint' || panel === 'vehicles') settleWindow(el.current)
      return
    }
    const node = el.current
    const area = node.parentElement
    settleWindow(node, positions.get(panel))
    if (positions.has(panel)) fit()
    return () => {
      area?.style.removeProperty('--dock-on-right')
    }
  }, [panel, compact])
  useEffect(() => {
    const onResize = () => {
      if (!moving.current && !compact) reset()
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  })
  const start = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button') || e.button !== 0 || !el.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = el.current,
      P = p.parentElement!
    moving.current = {
      x: e.clientX,
      y: e.clientY,
      dx: p.offsetLeft,
      dy: p.offsetTop,
      w: p.offsetWidth,
      h: p.offsetHeight,
      W: P.clientWidth,
      H: P.clientHeight,
    }
    hold(true)
  }
  const move = (e: React.PointerEvent) => {
    const m = moving.current
    if (!m || !el.current || compact) return
    const x = clamp(e.clientX - m.x + m.dx, 6, m.W - m.w - 6)
    const y = clamp(e.clientY - m.y + m.dy, 6, m.H - m.h - 6)
    el.current.style.left = x + 'px'
    el.current.style.top = y + 'px'
    positions.set(panel, { x, y })
  }
  const end = (e: React.PointerEvent) => {
    const m = moving.current
    if (!m) return
    if (compact && Math.abs(e.clientY - m.y) > 36) {
      if (e.clientY < m.y) expand(true)
      else if (expanded) expand(false)
      else openPanel(null)
    }
    if (!compact && el.current && positions.has(panel)) settleWindow(el.current, positions.get(panel))
    moving.current = null
    hold(false)
    fit()
  }
  return (
    <aside
      className={'float-panel glass panel-' + panel + (held ? ' held' : '') + (expanded ? ' expanded' : '')}
      aria-label={tr(panels[panel])}
      ref={el}
    >
      <div
        className="panel-head"
        title={compact ? tr('上下滑动以调整面板') : tr('拖动面板，双击复位')}
        onDoubleClick={() => (compact ? expand(!expanded) : reset())}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {panel === 'auto' ? (
          <IconButton label="返回素材库" icon={ArrowLeft} onClick={() => openPanel('library')} />
        ) : (
          <Grip className="grip" />
        )}
        <h2>{tr(panels[panel])}</h2>
        <span className="spacer" />
        {panel === 'library' && (
          <IconButton
            className="preset-trigger"
            label="整车方案库"
            icon={GalleryHorizontalEnd}
            size={18}
            onClick={() => studio.ui({ dialog: 'presets' })}
          />
        )}
        {(panel === 'library' || panel === 'vehicles') && (
          <button
            className="subtle import"
            onClick={() =>
              studio.ui({
                dialog: panel === 'library' ? 'import' : 'vehicleImport',
              })
            }
          >
            <Upload />
            {tr('导入')}
          </button>
        )}
        {panel === 'layers' && (
          <button className="subtle import" onClick={() => studio.ui({ dialog: 'proof' })}>
            <ScanLine />
            {tr('分面校对')}
          </button>
        )}
        <IconButton
          label="关闭面板"
          className="close-panel"
          icon={X}
          onTouchEnd={(e) => {
            const p = e.changedTouches[0]
            if (p && e.currentTarget.contains(document.elementFromPoint(p.clientX, p.clientY))) {
              e.preventDefault()
              openPanel(null)
            }
          }}
          onClick={() => openPanel(null)}
        />
      </div>
      {Component && <Component />}
    </aside>
  )
}
