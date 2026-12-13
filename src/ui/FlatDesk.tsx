import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  BoxSelect,
  ChevronDown,
  Focus,
  Grid2X2,
  Hand,
  Layers,
  Lock,
  Magnet,
  Minus,
  MousePointer2,
  Plus,
  ScanLine,
  ScanSearch,
  X,
} from 'lucide-react'
import { t as tr } from '../i18n'
import { studio } from '../studio/store'
import { clamp, faceNames, type Decal, type Face, type Project } from '../studio/types'
import { FaceSelect, FaceStrip, IconButton } from './Common'
import { FlatArtwork, useSilhouette } from './FlatArtwork'
import { FlatHandles } from './FlatHandles'
import { gridSpacing, maxZoom } from './flatGeometry'
import { selectedOn, useFlatInput, type Mode } from './flatInput'
import { compactQuery, preserveFace, useMedia, useStudio, viewport } from './session'
import { VectorOverlay, VectorTools, useVectorDesk } from './VectorTools'
import './flat.css'

function Divider() {
  const min = Math.floor(Math.min(132, window.innerHeight * 0.4))
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; height: number; y: number } | undefined>(undefined)
  const [height, measure] = useState(0)
  const desk = () => ref.current!.parentElement!
  useLayoutEffect(() => {
    const panel = desk()
    const workspace = panel.parentElement!
    const observer = new ResizeObserver(() => measure(panel.offsetHeight))
    observer.observe(panel)
    measure(panel.offsetHeight)
    return () => {
      observer.disconnect()
      workspace.style.removeProperty('--flat-preferred')
    }
  }, [])
  function adjust(next?: number) {
    const workspace = desk().parentElement!
    if (next === undefined) workspace.style.removeProperty('--flat-preferred')
    else
      workspace.style.setProperty(
        '--flat-preferred',
        Math.round(clamp(next, min, window.innerHeight * 0.65)) + 'px',
      )
  }
  return (
    <div
      ref={ref}
      className="flat-divider"
      role="separator"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-valuenow={height}
      aria-valuemin={min}
      aria-valuemax={Math.round(window.innerHeight * 0.65)}
      aria-label={tr('调整平面编辑区高度')}
      title={tr('拖动调整高度，双击还原')}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { id: e.pointerId, y: e.clientY, height: desk().offsetHeight }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.id === e.pointerId) adjust(d.height + d.y - e.clientY)
      }}
      onLostPointerCapture={() => {
        drag.current = undefined
      }}
      onDoubleClick={() => adjust()}
      onKeyDown={(e) => {
        if (e.key === 'Home') adjust()
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
          adjust(height + (e.key === 'ArrowUp' ? 18 : -18))
        else return
        e.preventDefault()
        e.stopPropagation()
      }}
    />
  )
}

function useLiveLayers(face: Face) {
  const stage = viewport.stage
  const [moving, setMoving] = useState<readonly Decal[]>()
  useLayoutEffect(() => {
    if (!stage) return
    function refresh() {
      const layer = stage?.transient
      if (layer?.face === face) setMoving(stage?.transients ?? [layer])
      else setMoving(undefined)
    }
    refresh()
    stage.canvas.addEventListener('framepaint', refresh)
    return () => stage.canvas.removeEventListener('framepaint', refresh)
  }, [stage, face])
  const live = studio.drafting ? moving : undefined
  const layers = selectedOn(face).map((l) => live?.find((d) => d.id === l.id) ?? l)
  return { layers, transient: live?.[0] }
}

function LayerSelection({ items, selected }: { items: Decal[]; selected: Decal[] }) {
  const many = selected.length > 1
  return (
    <label className="flat-layer">
      {selected.some((l) => l.locked) ? <Lock size={14} /> : <Layers size={14} />}
      <select
        aria-label={tr('平面图层')}
        value={many ? 'selected' : (selected[0]?.id ?? '')}
        disabled={!items.length}
        onChange={(e) => studio.select(e.target.value || null)}
      >
        {many && (
          <option disabled value="selected">
            {tr('已选 {0} 层', selected.length)}
          </option>
        )}
        <option value="">{items.length ? tr('选择图层') : tr('此面尚无图层')}</option>
        {items.map((l) => (
          <option key={l.id} value={l.id}>
            {l.generated ? tr(l.name) : l.name}
            {l.locked ? tr(' · 锁定') : !l.visible ? tr(' · 隐藏') : ''}
          </option>
        ))}
      </select>
      <ChevronDown size={13} />
    </label>
  )
}

type Tool = { mode: Mode; snap: boolean; grid: boolean; bleed: boolean }
const defaults: Tool = { mode: 'pick', snap: true, grid: false, bleed: true }

export function FlatDesk() {
  const { project, face } = useStudio()
  const [tool, set] = useState(defaults)
  const compact = useMedia(compactQuery)
  // When rotating the device, keep the work surface in front. A subsequent
  // explicit panel choice may cover it until the sheet is closed.
  useLayoutEffect(() => {
    if (compact && studio.state.panel) studio.ui({ panel: null })
  }, [compact])
  return (
    <section className="flat-desk glass" aria-label={tr('平面编辑')}>
      <Divider />
      <Editor
        key={project.carId + '-' + face}
        project={project}
        face={face}
        tool={tool}
        change={(next) => set((current) => ({ ...current, ...next }))}
      />
    </section>
  )
}

type Props = { project: Project; face: Face; tool: Tool; change: (next: Partial<Tool>) => void }
function Editor({ project, face, tool, change }: Props) {
  const { mask, seams } = useSilhouette(project, face)
  const vectors = useVectorDesk(face)
  const [area, measure] = useState({ width: 1, height: 1 })
  const input = useFlatInput({
    face,
    area,
    ...tool,
    vector: vectors.active,
    onBox: () => change({ mode: 'pick' }),
  })
  const { board, camera, frame, pan, editable, marquee, guides, drop, zoom, focus, step } = input
  const { layers, transient } = useLiveLayers(face)
  const active = layers.find((l) => l.id === studio.state.selection)
  const items = project.layers.filter((l) => l.face === face).reverse()
  const choose = (mode: Mode) => {
    vectors.cancel()
    change({ mode })
    board.current?.focus({ preventScroll: true })
  }
  const switchFace = (next: Face) => {
    if (next === face) return
    vectors.cancel()
    preserveFace(next)
  }
  useLayoutEffect(() => {
    const el = board.current!
    function update() {
      const width = el.clientWidth,
        height = el.clientHeight
      if (!width || !height) return
      measure((prev) => (width === prev.width && height === prev.height ? prev : { width, height }))
      viewport.stage?.canvas.dispatchEvent(new Event('fitcamera'))
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    update()
    return () => observer.disconnect()
  }, [board])
  useEffect(() => {
    // Escape from a vector tool should restore ordinary layer selection.
    if (vectors.active && tool.mode !== 'pick') change({ mode: 'pick' })
  }, [vectors.active, tool.mode, change])
  const cell = gridSpacing(frame.width)
  const ready = area.width > 1
  return (
    <>
      <div className="flat-top">
        <strong>
          <b>2D</b>
          <span>{tr('平面编辑')}</span>
        </strong>
        <FaceStrip value={face} onChange={switchFace} />
        <FaceSelect face={face} onChange={switchFace} />
        <div className="flat-actions">
          <IconButton
            size={16}
            icon={Magnet}
            label="智能吸附，按住 Alt 暂停"
            aria-pressed={tool.snap}
            onClick={() => change({ snap: !tool.snap })}
          />
          <IconButton
            size={16}
            icon={Grid2X2}
            label="显示方格网"
            aria-pressed={tool.grid}
            onClick={() => change({ grid: !tool.grid })}
          />
          <IconButton
            size={16}
            icon={ScanLine}
            label="显示出血图案"
            disabled={!mask}
            aria-pressed={tool.bleed && !!mask}
            onClick={() => change({ bleed: !tool.bleed })}
          />
          <i />
          <IconButton
            size={15}
            icon={Minus}
            label="缩小平面图"
            disabled={camera.zoom <= 1}
            onClick={() => zoom(1 / 1.4)}
          />
          <button
            className="flat-zoom"
            aria-label={tr('适应窗口')}
            title={tr('适应窗口')}
            onClick={() => zoom(0)}
          >
            {Math.round(camera.zoom * 100)}%
          </button>
          <IconButton
            size={15}
            icon={Plus}
            label="放大平面图"
            disabled={camera.zoom >= maxZoom}
            onClick={() => zoom(1.4)}
          />
          <IconButton
            size={16}
            icon={Focus}
            label="缩放至所选图层"
            disabled={!layers.length}
            onClick={focus}
          />
          <i />
          <IconButton size={17} icon={X} label="关闭平面编辑" onClick={() => studio.ui({ flat: false })} />
        </div>
      </div>
      <div
        className={'flat-board' + (pan ? ' pan' : tool.mode === 'box' ? ' box' : '')}
        ref={board}
        {...input.handlers}
        tabIndex={0}
        role="group"
        aria-label={tr('{0}平面画板', tr(faceNames[face]))}
        aria-description={tr('滚轮缩放，空格拖动平移。框选或按住 Shift 多选，方向键微调。')}
      >
        {ready && (
          <>
            <div className="flat-paper" style={{ ...frame, backgroundSize: cell + 'px ' + cell + 'px' }}>
              <FlatArtwork
                project={project}
                face={face}
                width={frame.width}
                mask={mask}
                seams={seams}
                bleed={tool.bleed}
                grid={tool.grid}
                transient={transient}
              />
              <VectorOverlay desk={vectors} enabled={!pan} />
            </div>
            {!vectors.active && (
              <FlatHandles
                frame={frame}
                area={area}
                selected={layers}
                guides={guides}
                marquee={marquee}
                edit={editable && tool.mode === 'pick'}
                onStep={step}
              />
            )}
            {drop && (
              <i
                aria-hidden
                className={'flat-drop' + (drop.valid ? '' : ' invalid')}
                style={{ left: drop.x, top: drop.y }}
              />
            )}
          </>
        )}
      </div>
      <div className={'flat-bottom' + (vectors.active ? ' drawing' : '')}>
        <div className="flat-tools">
          <IconButton
            size={16}
            icon={MousePointer2}
            label="选择和拖动图层"
            aria-pressed={editable && tool.mode === 'pick'}
            onClick={() => choose('pick')}
          />
          <IconButton
            size={16}
            icon={BoxSelect}
            label="框选图层"
            aria-pressed={editable && tool.mode === 'box'}
            onClick={() => choose('box')}
          />
          <IconButton
            size={16}
            icon={Hand}
            label="平移画布"
            aria-pressed={pan}
            onClick={() => choose('pan')}
          />
          <i />
        </div>
        <div className="flat-vector">
          <VectorTools desk={vectors} />
        </div>
        <div className="flat-context">
          <LayerSelection items={items} selected={layers} />
          {active && layers.length === 1 ? (
            <span className="flat-xy">
              X {(active.x * 100).toFixed(1)}%　Y {(active.y * 100).toFixed(1)}%　
              {active.rotation.toFixed(1)}°
            </span>
          ) : (
            <span className="flat-tip">
              {mask === null
                ? tr('当前车型没有可用的轮廓数据，图层以完整平面稿显示。')
                : tr('空格平移 · Shift 多选')}
            </span>
          )}
        </div>
        <IconButton
          size={17}
          icon={ScanSearch}
          label="打开施工校对"
          onClick={() => studio.ui({ dialog: 'proof' })}
        />
      </div>
    </>
  )
}
