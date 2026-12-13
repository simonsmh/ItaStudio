import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Trash2, Undo2 } from 'lucide-react'
import { assetById } from '../data/library'
import { drawLayer, loadImage } from '../engine/print'
import { t as tr } from '../i18n'
import {
  gradientAxis,
  maskBox,
  maxMaskStrokes,
  polygonDefault,
  type LayerMask,
  type MaskPoint,
  type MaskShape,
} from '../studio/layerEffects'
import {
  addStroke,
  extendStroke,
  localPoint,
  maskCenter,
  moveMask,
  polygonPick,
  type MaskTool,
} from '../studio/maskEdit'
import { studio } from '../studio/store'
import type { Decal } from '../studio/types'
import { IconButton, NumberBox, Segments, Select, Slider, Toggle } from './Common'

type Props = { layer: Decal; mask: LayerMask; set: (mask: LayerMask) => void }
const shapes = [
  ['ellipse', '椭圆'],
  ['rectangle', '矩形'],
  ['diamond', '菱形'],
  ['polygon', '多边形'],
  ['fade', '渐隐'],
  ['brush', '手绘'],
] as const
const tools = [
  ['move', '编辑'],
  ['erase', '擦除'],
  ['restore', '恢复'],
] as const
const width = 640,
  height = 448

function guides(ctx: CanvasRenderingContext2D, mask: LayerMask, w: number, h: number, index: number) {
  if (mask.shape === 'brush') return
  const box = maskBox(mask)
  const x = box.x * w,
    y = box.y * h,
    a = (box.width * w) / 2,
    b = (box.height * h) / 2
  const points = mask.points ?? polygonDefault
  ctx.beginPath()
  if (mask.shape === 'rectangle') ctx.rect(x - a, y - b, 2 * a, 2 * b)
  if (mask.shape === 'ellipse') ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
  if (mask.shape === 'diamond') {
    ctx.moveTo(x - a, y)
    ctx.lineTo(x, y - b)
    ctx.lineTo(x + a, y)
    ctx.lineTo(x, y + b)
    ctx.closePath()
  }
  if (mask.shape === 'polygon') {
    ctx.moveTo(points[0].x * w, points[0].y * h)
    for (const p of points.slice(1)) ctx.lineTo(p.x * w, p.y * h)
    ctx.closePath()
  }
  if (mask.shape === 'fade') {
    const [x1, y1, x2, y2] = gradientAxis(w, h, mask.angle ?? 0, box)
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
  }
  ctx.lineWidth = 6
  ctx.strokeStyle = '#100820a6'
  ctx.stroke()
  ctx.setLineDash([10, 7])
  ctx.lineWidth = 3
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  ctx.setLineDash([])
  const handles = mask.shape === 'polygon' ? points : [box]
  handles.forEach((point, i) => {
    ctx.beginPath()
    ctx.arc(point.x * w, point.y * h, index === i ? 10 : 8, 0, Math.PI * 2)
    ctx.fillStyle = i === index ? '#a553ff' : '#372449'
    ctx.fill()
    ctx.lineWidth = 3
    ctx.stroke()
  })
}

type Drag = {
  pointer: number
  before: LayerMask
  mask: LayerMask
  vertex: number
  tool: MaskTool
}
export function MaskEditor({ layer, mask, set }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const cursor = useRef<HTMLSpanElement>(null)
  const drag = useRef<Drag | undefined>(undefined)
  const [draft, preview] = useState<LayerMask>()
  const [mode, changeMode] = useState<MaskTool>(mask.shape === 'brush' ? 'erase' : 'move')
  const [radius, diameter] = useState(0.07)
  const [vertex, select] = useState(0)
  const [ready, repaint] = useState(0)
  const project = studio.project
  const src = layer.kind === 'image' ? assetById(layer.assetId, project)?.image : undefined
  const current = draft ?? mask
  const tool = mask.shape === 'brush' && mode === 'move' ? 'erase' : mode
  const moving = tool === 'move'
  const points = current.points ?? polygonDefault
  const polygon = current.shape === 'polygon'
  const index = polygon ? Math.min(points.length - 1, vertex) : 0
  const w = Math.max(0.01, Math.min(width - 40, (height - 40) * layer.ratio)),
    h = Math.min(height - 40, w / layer.ratio)
  const left = (width - w) / 2,
    top = (height - h) / 2
  const [cursorX, cursorY] = [left + w / 2, top + h / 2]
  const keyCursor = useRef<MaskPoint>({ x: 0.5, y: 0.5 })

  useEffect(() => {
    let live = true
    if (src)
      void loadImage(src)
        .then(() => {
          if (live) repaint((v) => v + 1)
        })
        .catch(() => {})
    return () => {
      live = false
    }
  }, [src])

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    try {
      ctx.translate(left, top)
      ctx.imageSmoothingQuality = 'high'
      ctx.fillStyle = '#07060d66'
      ctx.fillRect(0, 0, w, h)
      const local = {
        ...layer,
        x: 0.5,
        y: 0.5,
        width: 1,
        rotation: 0,
        flipX: false,
        flipY: false,
      }
      const size = { width: w, height: h }
      // Dim the hidden original, so restoring erased hair or trim remains possible.
      drawLayer(ctx, project, { ...local, opacity: 0.2, effects: undefined }, size)
      drawLayer(ctx, project, { ...local, opacity: 1, effects: { mask: current } }, size)
      if (moving) guides(ctx, current, w, h, index)
    } finally {
      ctx.restore()
    }
  }, [ready, layer, current, project, moving, index, w, h, left, top])

  const geometry = (shape: MaskShape) => {
    select(0)
    changeMode(shape === 'brush' ? 'erase' : 'move')
    const { invert, feather, strokes } = mask
    const common = { invert, feather, strokes }
    if (shape === 'polygon') set({ ...common, shape, points: polygonDefault })
    else if (shape === 'brush') set({ ...common, shape })
    else set({ ...common, shape, x: 0.5, y: 0.5, width: 0.9, height: 0.9 })
  }
  const location = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return localPoint(
      (((e.clientX - r.left) * width) / r.width - left) / w,
      (((e.clientY - r.top) * height) / r.height - top) / h,
    )
  }
  const showCursor = (pt: MaskPoint) => {
    keyCursor.current = pt
    const node = cursor.current
    if (!node) return
    node.style.left = ((left + w * pt.x) * 100) / width + '%'
    node.style.top = ((top + h * pt.y) * 100) / height + '%'
    node.style.opacity = '1'
  }
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || drag.current || !e.isPrimary) return
    e.preventDefault()
    const pt = location(e)
    const size = e.currentTarget.getBoundingClientRect().width
    const hit =
      polygon && moving
        ? polygonPick(mask, pt, w, h, Math.max(16, (11 * width) / size))
        : { mask, index: 0 }
    if (!moving && (mask.strokes?.length ?? 0) >= maxMaskStrokes) {
      studio.warn(Error(tr('蒙版笔触已满，请撤回部分笔触。')))
      return
    }
    const start = moving ? moveMask(hit.mask, pt, hit.index) : addStroke(mask, tool, radius, pt)
    drag.current = {
      pointer: e.pointerId,
      before: mask,
      mask: start,
      vertex: hit.index,
      tool,
    }
    select(hit.index)
    showCursor(pt)
    preview(start)
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const g = drag.current
    if (g && g.pointer !== e.pointerId) return
    const pt = location(e)
    showCursor(pt)
    if (!g) return
    g.mask = g.tool === 'move' ? moveMask(g.mask, pt, g.vertex) : extendStroke(g.mask, pt, w, h)
    preview(g.mask)
  }
  const end = (cancel = false) => {
    const g = drag.current
    if (!g) return
    drag.current = undefined
    preview(undefined)
    // Never apply a pending stroke to a layer replaced by undo or an agent.
    if (!cancel && studio.selected?.effects?.mask === g.before) set(g.mask)
  }
  const removePoint = () => {
    if (!polygon || points.length <= 3) return
    set({ ...mask, points: points.filter((_, i) => i !== index) })
    select(Math.max(0, index - 1))
  }
  const keyboard = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    const step = e.shiftKey ? 0.05 : 0.01
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
    if (!dx && !dy && !['Escape', 'Delete', 'Backspace', 'Enter', ' '].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') return end(true)
    if (drag.current) return
    if (dx || dy) {
      const pt = moving ? maskCenter(mask, index) : keyCursor.current
      const target = localPoint(pt.x + step * dx, pt.y + step * dy)
      if (moving) set(moveMask(mask, target, index))
      else showCursor(target)
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (moving) select((index + 1) % points.length)
      else if ((mask.strokes?.length ?? 0) < maxMaskStrokes)
        set(addStroke(mask, tool, radius, keyCursor.current))
    } else if (moving) removePoint()
    else if (mask.strokes?.length) set({ ...mask, strokes: mask.strokes.slice(0, -1) })
  }
  const pos = maskCenter(current, index)
  const box = maskBox(current)
  const tip = moving
    ? polygon
      ? '拖动顶点，点空处加点。'
      : '轻点或拖动定位蒙版。'
    : '在原图上涂抹，松手应用。'
  return (
    <>
      <div className="fx-row">
        <span>{tr('蒙版形状')}</span>
        <Select value={mask.shape} items={shapes} label="蒙版形状" onChange={geometry} />
      </div>
      <Segments
        label="蒙版工具"
        value={tool}
        items={mask.shape === 'brush' ? tools.slice(1) : tools}
        onChange={changeMode}
      />
      <div className="fx-mask-pad">
        <canvas
          ref={canvas}
          width={width}
          height={height}
          tabIndex={0}
          aria-label={tr('编辑图层蒙版')}
          title={tr(tip)}
          className={moving ? 'fx-moving' : ''}
          onKeyDown={keyboard}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={(e) => {
            if (e.pointerId === drag.current?.pointer) {
              move(e)
              end()
            }
          }}
          onPointerCancel={() => end(true)}
          onLostPointerCapture={() => end(true)}
          onPointerLeave={() => {
            if (cursor.current) cursor.current.style.opacity = '0'
          }}
        />
        {!moving && (
          <span
            ref={cursor}
            className="fx-brush-ring"
            aria-hidden
            style={{
              width: Math.max(1.4, (200 * radius * Math.min(w, h)) / width) + '%',
              left: (cursorX * 100) / width + '%',
              top: (cursorY * 100) / height + '%',
            }}
          />
        )}
      </div>
      <div className="fx-mask-legend">
        <p className="hint">{tr(tip)}</p>
        {polygon && moving && (
          <IconButton
            size={15}
            label="删除当前顶点"
            icon={Trash2}
            disabled={points.length <= 3}
            onClick={removePoint}
          />
        )}
        {(!moving || !!mask.strokes?.length) && (
          <IconButton
            size={15}
            label="撤回上个笔触"
            icon={Undo2}
            disabled={!mask.strokes?.length}
            onClick={() => set({ ...mask, strokes: mask.strokes?.slice(0, -1) })}
          />
        )}
      </div>
      {!moving && (
        <Slider
          label="笔刷半径"
          value={radius}
          min={0.002}
          max={0.5}
          step={0.001}
          digits={1}
          onChange={diameter}
        />
      )}
      {moving && (
        <div className="fx-coordinates">
          {(['x', 'y'] as const).map((axis) => (
            <span key={axis}>
              <span>{axis.toUpperCase()}</span>
              <NumberBox
                label={axis === 'x' ? '蒙版横坐标' : '蒙版纵坐标'}
                min={0}
                max={100}
                digits={1}
                step={0.1}
                unit="%"
                value={pos[axis] * 100}
                onChange={(value) => set(moveMask(mask, { ...pos, [axis]: value / 100 }, index))}
              />
            </span>
          ))}
        </div>
      )}
      {moving && !polygon && (
        <>
          <Slider
            label="蒙版宽度"
            min={0.005}
            max={2}
            step={0.005}
            digits={1}
            value={box.width}
            onChange={(width) => set({ ...mask, width })}
          />
          <Slider
            label="蒙版高度"
            min={0.005}
            max={2}
            step={0.005}
            digits={1}
            value={box.height}
            onChange={(height) => set({ ...mask, height })}
          />
          {mask.shape === 'fade' && (
            <Slider
              label="渐隐角度"
              min={-360}
              max={360}
              step={1}
              unit="°"
              percent={false}
              value={mask.angle ?? 0}
              onChange={(angle) => set({ ...mask, angle })}
            />
          )}
        </>
      )}
      <Slider
        label="边缘羽化"
        min={0}
        max={0.15}
        step={0.001}
        digits={1}
        value={mask.feather ?? 0}
        onChange={(feather) => set({ ...mask, feather })}
      />
      <Toggle label="反转蒙版" checked={!!mask.invert} onChange={(invert) => set({ ...mask, invert })} />
    </>
  )
}
