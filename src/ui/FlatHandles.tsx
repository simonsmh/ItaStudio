import { Maximize2, RotateCw } from 'lucide-react'
import { t as tr } from '../i18n'
import { selectionBounds } from '../studio/batch'
import { focusBox, layerBounds } from '../studio/layout'
import { studio } from '../studio/store'
import { clamp, printRatios, type Decal } from '../studio/types'
import { corners, screenPoint, type Frame, type Guides, type Edges, type Size } from './flatGeometry'
import type { Point } from './handles'

export type Operation = 'move' | 'scale' | 'rotate'

function boxFor(l: Decal) {
  return { x: l.x, y: l.y, width: l.width, height: (l.width * printRatios[l.face]) / l.ratio }
}
export function selectionShape(layers: readonly Decal[]) {
  if (layers.length === 1) {
    const layer = layers[0]
    const pivot = studio.focusAnchor(layer)
    const target = pivot ? focusBox(pivot, layer) : layer
    return { box: boxFor(target), rotation: layer.rotation, edges: layerBounds(target), pivot }
  }
  const box = selectionBounds(layers)
  const edges = { x0: box.left, x1: box.right, y0: box.top, y1: box.bottom }
  return { box, rotation: 0, edges, pivot: undefined }
}

const points = (vertices: Point[]) => vertices.map((v) => v.x + ',' + v.y).join(' ')

function grips(area: Size, corners: Point[], center: Point) {
  const xs = corners.map((p) => p.x),
    ys = corners.map((p) => p.y)
  if (
    Math.min(...xs) > area.width ||
    Math.max(...xs) < 0 ||
    Math.min(...ys) > area.height ||
    Math.max(...ys) < 0
  )
    return []
  const pad = 16
  const handles = [corners[1], corners[2]].map((p) => ({
    x: clamp(p.x, pad, area.width - pad),
    y: clamp(p.y, pad, area.height - pad),
  }))
  const [a, b] = handles
  if (
    Math.hypot(a.x - b.x, a.y - b.y) < 34 ||
    handles.some((p) => Math.hypot(p.x - center.x, p.y - center.y) < 26)
  ) {
    // Keep tiny decals movable and keep an accessible pair of controls even
    // when most of a large illustration extends beyond the printable face.
    const x =
      center.x > area.width - 48
        ? clamp(Math.min(center.x - 32, ...xs), pad, area.width - pad)
        : clamp(Math.max(center.x + 32, ...xs), pad, area.width - pad)
    const mid = clamp((a.y + b.y) / 2, pad + 18, area.height - pad - 18)
    return [
      { x, y: mid - 18 },
      { x, y: mid + 18 },
    ]
  }
  return handles
}

type Props = {
  frame: Frame
  area: Size
  selected: Decal[]
  guides: Guides
  marquee?: Edges
  edit: boolean
  onStep: (mode: Operation, amount: number) => void
}
export function FlatHandles({ frame, area, selected, guides, marquee, edit, onStep }: Props) {
  const selection =
    selected.length && selected.some((l) => l.visible) ? selectionShape(selected) : undefined
  const locked = selected.some((l) => l.locked)
  const outline = selection && corners(frame, selection.box, selection.rotation)
  const center = selection && screenPoint(frame, selection.box)
  const knobs = edit && !locked && center && outline ? grips(area, outline, center) : []
  const x = guides.x === undefined ? undefined : frame.left + frame.width * guides.x
  const y = guides.y === undefined ? undefined : frame.top + frame.height * guides.y
  return (
    <>
      <svg className="flat-lines" aria-hidden width="100%" height="100%">
        {selected.length > 1 &&
          selected.map(
            (layer) =>
              layer.visible && (
                <polygon
                  className="flat-member"
                  key={layer.id}
                  points={points(corners(frame, boxFor(layer), layer.rotation))}
                />
              ),
          )}
        {outline && (
          <>
            <polygon className="flat-back" points={points(outline)} />
            <polygon className={locked ? 'flat-locked' : 'flat-stroke'} points={points(outline)} />
            {outline.map((p, i) => (
              <rect key={i} className="flat-corner" x={p.x - 2.4} y={p.y - 2.4} width={4.8} height={4.8} />
            ))}
            {knobs.map((p, i) => (
              <line
                key={i}
                className="flat-leader"
                x1={p.x}
                y1={p.y}
                x2={outline[i + 1].x}
                y2={outline[i + 1].y}
              />
            ))}
            {center && (
              <circle cx={center.x} cy={center.y} r={selection?.pivot ? 4 : 2.5} className="flat-origin" />
            )}
          </>
        )}
        {x !== undefined && <line className="flat-guide" x1={x} x2={x} y1={0} y2={area.height} />}
        {y !== undefined && <line className="flat-guide" y1={y} y2={y} x1={0} x2={area.width} />}
        {marquee && (
          <rect
            className="flat-marquee"
            x={marquee.x0}
            y={marquee.y0}
            width={marquee.x1 - marquee.x0}
            height={marquee.y1 - marquee.y0}
          />
        )}
      </svg>
      {center && edit && !locked && (
        <i
          className="flat-drag-center"
          aria-hidden
          data-flat-mode="move"
          style={{ left: center.x, top: center.y }}
          title={tr('选择和拖动图层')}
        />
      )}
      {knobs.map((p, i) => {
        const mode = i ? 'scale' : 'rotate'
        const Icon = i ? Maximize2 : RotateCw
        const label = tr(i ? '拖动缩放图层' : '拖动旋转图层')
        return (
          <button
            type="button"
            className="flat-grip"
            data-flat-mode={mode}
            key={mode}
            style={{ left: p.x, top: p.y }}
            title={i ? label : tr('拖动旋转，Shift 吸附 15°')}
            aria-label={label}
            aria-keyshortcuts="ArrowUp ArrowRight ArrowDown ArrowLeft"
            onClick={(e) => {
              if (e.detail === 0) onStep(mode, 1)
            }}
            onKeyDown={(e) => {
              if (!['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].includes(e.key)) return
              e.preventDefault()
              e.stopPropagation()
              const sign = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1
              onStep(mode, sign * (e.shiftKey ? (i ? 10 : 15) : 1))
            }}
          >
            <Icon size={14} aria-hidden />
          </button>
        )
      })}
    </>
  )
}
