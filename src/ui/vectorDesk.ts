import { useEffect, useRef, useState } from 'react'
import { studio } from '../studio/store'
import { clamp, type Decal, type Face } from '../studio/types'
import { closedShape, vectorInk, type VectorNode, type VectorSpec } from '../studio/vector'
import {
  boardNodes,
  drawnPath,
  editedNodes,
  moveNode,
  smoothNode,
  type VectorLayer,
} from '../studio/vectorEdit'
import { safe, useStudio } from './session'

export type VectorMode = 'select' | 'pen' | 'brush' | 'shape' | 'node' | 'erase'
type Tool = 'pen' | 'brush' | 'shape'

function initialTools(): Record<Tool, VectorSpec> {
  const paint = studio.project.paint
  return {
    pen: { shape: 'path', stroke: paint.accent, strokeWidth: 10 / 4096 },
    brush: { shape: 'brush', stroke: paint.accent, strokeWidth: 23 / 4096 },
    shape: { shape: 'rect', fill: paint.accent, strokeWidth: 7 / 4096, radius: 0.06 },
  }
}

export function useVectorDesk(face: Face) {
  const { selection, project } = useStudio()
  const current = project.layers.find((l) => l.id === selection)
  const layer =
    current?.vector && current.face === face && !current.locked && current.visible
      ? (current as VectorLayer)
      : undefined
  const [mode, setMode] = useState<VectorMode>('select')
  const [drafts, setDrafts] = useState(initialTools)
  const [pen, setPen] = useState<VectorNode[]>([])
  const [redo, setRedo] = useState<VectorNode[]>([])
  const [smooth, setSmooth] = useState(0.58)
  const [pressure, setPressure] = useState(true)
  const [size, setSize] = useState(54 / 4096)
  const [nodeId, choose] = useState<number>()
  const [expanded, expand] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const tool = mode === 'pen' || mode === 'brush' || mode === 'shape' ? mode : undefined
  const target = tool ? undefined : layer
  const style = tool ? drafts[tool] : target?.vector
  const active = mode !== 'select'
  const points = mode === 'node' && layer ? boardNodes(layer) : []
  const node = nodeId !== undefined ? points[nodeId] : undefined
  const erasable = !!layer?.vector.erasers?.length
  const editable = !!layer && !(layer.vector.shape === 'brush' && layer.vector.nodes!.length < 2)
  const canRemove = !!node && !!layer && points.length > (closedShape(layer.vector) ? 3 : 2)

  function reset() {
    setPen([])
    setRedo([])
    choose(undefined)
    expand(false)
  }
  function cancel() {
    stop.current?.()
    reset()
    setMode('select')
  }
  useEffect(() => {
    cancel()
  }, [face])
  useEffect(() => {
    choose(undefined)
    if ((mode === 'node' && !editable) || (mode === 'erase' && !layer)) {
      cancel()
    }
  }, [selection, editable, !!layer])

  function apply(patch: Partial<VectorSpec>) {
    if (tool) {
      setDrafts((d) => ({ ...d, [tool]: { ...d[tool], ...patch } }))
    } else if (target) safe(() => studio.update(target.id, { vector: { ...target.vector, ...patch } }))
  }
  function setWidth(width: number) {
    apply({ strokeWidth: clamp(width / (target?.width ?? 1), 0.00001, 2) })
  }
  function commit(l: Decal, after: VectorMode) {
    const inserted = safe(() => studio.insert(l))
    if (!inserted) return false
    reset()
    setMode(after)
    return true
  }
  function finish(close: boolean, ns = pen) {
    if (ns.length < (close ? 3 : 2)) return false
    const style = drafts.pen
    const spec: VectorSpec = { ...style, closed: close }
    if (close && !spec.fill && !spec.stroke) spec.fill = project.paint.accent
    return !!safe(() => commit(drawnPath(face, spec, ns), 'node'))
  }
  function select(next: VectorMode) {
    if (next === 'select' || next === mode) {
      cancel()
      return
    }
    if (mode === 'pen' && pen.length > 1 && tool && next !== 'erase' && next !== 'node') {
      if (!finish(false)) return
    }
    stop.current?.()
    reset()
    setMode(next)
    if (next === 'shape') expand(true)
  }
  function addNode(n: VectorNode) {
    setPen((p) => [...p, n])
    setRedo([])
  }
  function undoNode() {
    if (!pen.length) return
    setRedo((r) => [...r, pen[pen.length - 1]])
    setPen((p) => p.slice(0, -1))
  }
  function redoNode() {
    if (!redo.length) return
    setPen((p) => [...p, redo[redo.length - 1]])
    setRedo((r) => r.slice(0, -1))
  }
  function mutateNode(change: (ns: VectorNode[], i: number) => VectorNode[]) {
    if (!layer || nodeId === undefined || !node) return
    const ns = change(boardNodes(layer), nodeId)
    safe(() => studio.update(layer.id, editedNodes(layer, ns)))
  }
  function removeNode() {
    if (!canRemove) return
    mutateNode((ns, i) => ns.filter((_, j) => i !== j))
    choose(undefined)
  }
  function toggleSmooth() {
    mutateNode((ns, i) => {
      ns[i] =
        ns[i].in || ns[i].out
          ? { ...ns[i], in: undefined, out: undefined }
          : smoothNode(ns, i, closedShape(layer!.vector))
      return ns
    })
  }
  function toggleClosed() {
    if (!layer || layer.vector.shape !== 'path' || layer.vector.nodes!.length < 3) return
    const opening = layer.vector.closed
    const { stroke, fill } = vectorInk(layer.vector)
    apply({ closed: !opening, ...(opening && !stroke ? { stroke: fill } : {}) })
  }

  useEffect(() => {
    if (!active && !expanded) return
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || e.defaultPrevented || studio.state.dialog) return
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input,textarea,select,[contenteditable=true]')
      )
        return
      const k = e.key.toLowerCase(),
        command = e.ctrlKey || e.metaKey
      if (k === 'escape') {
        if (expanded) expand(false)
        else if (stop.current) stop.current()
        else cancel()
      } else if (!active) return
      else if (
        k === 'enter' &&
        mode === 'pen' &&
        pen.length >= 2 &&
        !(e.target instanceof HTMLButtonElement)
      )
        finish(false)
      else if (command && (k === 'z' || k === 'y') && mode === 'pen' && (pen.length || redo.length)) {
        if (e.shiftKey || k === 'y') redoNode()
        else undoNode()
      } else if (k === 'backspace' || k === 'delete') {
        if (mode === 'pen') undoNode()
        if (mode === 'node') removeNode()
      } else if (node && k.startsWith('arrow')) {
        const px = (e.shiftKey ? 10 : 1) / 4096
        mutateNode((ns, i) => {
          ns[i] = moveNode(node, {
            x: node.x + (k === 'arrowleft' ? -px : k === 'arrowright' ? px : 0),
            y: node.y + (k === 'arrowup' ? -px : k === 'arrowdown' ? px : 0),
          })
          return ns
        })
      } else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  })
  return {
    face,
    layer,
    mode,
    tool,
    style,
    target,
    active,
    editable,
    erasable,
    node,
    nodeId,
    canRemove,
    stop,
    expanded,
    expand,
    pen,
    smooth,
    setSmooth,
    pressure,
    setPressure,
    size,
    setSize,
    apply,
    setWidth,
    choose,
    cancel,
    select,
    addNode,
    undoNode,
    finish,
    commit,
    removeNode,
    toggleSmooth,
    toggleClosed,
  }
}
export type VectorDesk = ReturnType<typeof useVectorDesk>
