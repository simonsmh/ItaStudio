import { t as tr } from '../i18n'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircle, Check, LoaderCircle, Move, X } from 'lucide-react'
import { drive } from '../studio/drive'
import { Stage } from '../engine/stage'
import { locateLayer } from '../engine/print'
import { clamp, faceNames, halfAt, type SurfacePoint, type CameraState, type Decal } from '../studio/types'
import { studio } from '../studio/store'
import { importImages } from '../studio/files'
import { assetMime, openProjectFile, restoreCamera, openPanel, run, useStudio, viewport } from './session'
import { IconButton, LayerThumb } from './Common'
import { LayerTransform, selectedLayers } from './transform'
import { DropGuide } from './dropGuide'

export function attachGestures(canvas: HTMLCanvasElement, stage: Stage) {
  const pointer = new Map<number, { x: number; y: number }>()
  let gesture: {
    x: number
    y: number
    start: CameraState
    pan: boolean
    hit: SurfacePoint | null
    layer?: Decal
    mode: 'waiting' | 'orbit' | 'pan' | 'move' | 'pinch'
    distance?: number
    transform?: LayerTransform
    insets?: ReturnType<typeof viewportInsets>
  } | null = null
  const clear = (cancel = false) => {
    gesture?.transform?.finish(cancel)
    gesture = null
    pointer.clear()
    canvas.style.cursor = ''
    canvas.classList.remove('dragging')
  }
  viewport.cancel = () => clear(true)
  const down = (e: PointerEvent) => {
    if (e.button > 2 || pointer.size > 1 || (studio.drafting && !gesture)) return
    e.preventDefault()
    stage.stop()
    canvas.setPointerCapture(e.pointerId)
    const x = e.clientX,
      y = e.clientY
    pointer.set(e.pointerId, { x, y })
    if (pointer.size === 2) {
      gesture?.transform?.finish()
      const [a, b] = Array.from(pointer.values())
      gesture = {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        start: stage.cameraState,
        pan: true,
        hit: null,
        mode: 'pinch',
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      }
      return
    }
    const pan = !!(e.button || e.shiftKey || viewport.space)
    const hit = studio.state.preview || pan ? null : stage.pick(x, y)
    const layer = hit ? locateLayer(studio.project, hit) : undefined
    gesture = { x, y, start: stage.cameraState, pan, hit, layer, mode: 'waiting' }
  }
  const move = (e: PointerEvent) => {
    const g = gesture
    if (!g || !pointer.has(e.pointerId)) return
    pointer.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    if (g.mode === 'pinch') {
      const [a, b] = Array.from(pointer.values())
      if (!a || !b) return
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      stage.perf.input('camera', e.timeStamp)
      stage.setCamera(
        {
          zoom: (g.start.zoom * d) / g.distance!,
          panX: g.start.panX + ((a.x + b.x) * 0.5 - g.x) / w,
          panY: g.start.panY + ((a.y + b.y) * 0.5 - g.y) / h,
        },
        true,
      )
      return
    }
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y
    if (g.mode === 'waiting') {
      if (Math.abs(dx) + Math.abs(dy) < 4) return
      const selected = studio.selected
      if (
        g.hit &&
        selected &&
        !selected.locked &&
        selected.visible &&
        ((g.layer && studio.selectedIds.includes(g.layer.id)) || e.altKey) &&
        !selectedLayers().some((l) => l.locked)
      ) {
        g.mode = 'move'
        g.layer = selected
        g.transform = new LayerTransform(stage, selected)
      } else g.mode = g.pan ? 'pan' : 'orbit'
      if (g.mode === 'pan') g.insets = viewportInsets(canvas)
      canvas.classList.add('dragging')
      canvas.style.cursor = g.mode === 'orbit' ? 'grabbing' : 'move'
    }
    if (g.mode === 'move' && g.layer && g.hit) {
      const { layer, hit } = g
      const { clientX: x, clientY: y } = e
      g.transform?.move(() => {
        const point = stage.pick(x, y)
        if (!point || point.face !== hit.face) return
        return { x: clamp(layer.x + point.x - hit.x, -1, 2), y: clamp(layer.y + point.y - hit.y, -2, 3) }
      }, e.timeStamp)
    } else if (g.mode === 'pan') {
      const insets = g.insets!
      stage.perf.input('camera', e.timeStamp)
      stage.setCamera(
        {
          panX: g.start.panX + dx / Math.max(w * 0.33, w - insets.left - insets.right),
          panY: g.start.panY + dy / Math.max(h * 0.25, h - insets.bottom),
        },
        true,
      )
    } else if (g.mode === 'orbit') {
      const scale = 3.8 / Math.min(w, Math.max(560, h * 1.18))
      stage.perf.input('camera', e.timeStamp)
      stage.setCamera(
        { angle: g.start.angle + dx * scale, pitch: g.start.pitch + dy * scale * 0.66, view: 'free' },
        true,
      )
    }
  }
  const up = (e: PointerEvent) => {
    const g = gesture
    if (!g || !pointer.has(e.pointerId)) return
    const latest = pointer.get(e.pointerId)!
    if (latest.x !== e.clientX || latest.y !== e.clientY) move(e)
    if (g.mode === 'waiting' && !g.pan && !studio.state.preview) {
      if (g.hit && g.hit.face !== studio.state.face) studio.face(g.hit.face)
      studio.select(g.layer?.id ?? null, e.shiftKey || e.ctrlKey || e.metaKey)
    } else if (g.mode === 'orbit' && !studio.selected) {
      const { angle, pitch } = stage.cameraState
      if (pitch > 1) studio.face('roof')
      else if (Math.abs(Math.sin(angle)) > 0.94) studio.face(Math.sin(angle) > 0 ? 'front' : 'rear')
      else studio.face(Math.cos(angle) < 0 ? 'right' : 'left')
    }
    clear()
  }
  const wheel = (e: WheelEvent) => {
    e.preventDefault()
    const delta = clamp(e.deltaY * (e.deltaMode === 1 ? 15 : 1), -250, 250)
    stage.perf.input('camera', e.timeStamp)
    stage.zoom(stage.cameraState.zoom * Math.exp(-delta * 0.00134), e.clientX, e.clientY)
  }
  const double = (e: MouseEvent) => {
    const pt = stage.pick(e.clientX, e.clientY)
    if (pt && !studio.state.preview) {
      const layer = locateLayer(studio.project, pt)
      if (layer) {
        studio.select(layer.id)
        openPanel(layer.kind === 'text' ? 'text' : 'layers')
        return
      }
    }
    if (stage.cameraState.zoom > 1.5) stage.zoom(1)
    else stage.zoom(2, e.clientX, e.clientY)
  }
  const cancel = () => clear(true)
  const lost = (e: PointerEvent) => {
    if (pointer.has(e.pointerId)) cancel()
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && gesture) {
      e.preventDefault()
      cancel()
    }
  }
  const context = (e: MouseEvent) => e.preventDefault()
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', cancel)
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('dblclick', double)
  canvas.addEventListener('contextmenu', context)
  window.addEventListener('blur', cancel)
  window.addEventListener('keydown', key, true)
  canvas.addEventListener('lostpointercapture', lost)
  return () => {
    cancel()
    viewport.cancel = undefined
    canvas.removeEventListener('pointerdown', down)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', up)
    canvas.removeEventListener('pointercancel', cancel)
    canvas.removeEventListener('wheel', wheel)
    canvas.removeEventListener('dblclick', double)
    canvas.removeEventListener('contextmenu', context)
    window.removeEventListener('blur', cancel)
    window.removeEventListener('keydown', key, true)
    canvas.removeEventListener('lostpointercapture', lost)
  }
}
function viewportInsets(canvas: HTMLCanvasElement) {
  const p = canvas.getBoundingClientRect()
  if (studio.state.dialog === 'concepts') {
    const slot = document.querySelector('.concept-viewport')?.getBoundingClientRect()
    if (slot && slot.width > 0 && slot.height > 0)
      return {
        left: Math.max(0, slot.left - p.left),
        top: Math.max(0, slot.top - p.top),
        right: Math.max(0, p.right - slot.right),
        bottom: Math.max(0, p.bottom - slot.bottom),
      }
  }
  const rail = document.querySelector('.rail')?.getBoundingClientRect()
  const windowNode = document.querySelector<HTMLElement>('.float-panel')
  const panel = windowNode?.getBoundingClientRect()
  const tools = document.querySelector('.view-tools')?.getBoundingClientRect()
  let left = rail ? rail.right + 3 : 0,
    right = 20,
    bottom = 0,
    top = 0
  if (studio.state.preview) return { left: p.width * 0.045, right: p.width * 0.045, bottom, top }
  const compact = rail && rail.width > rail.height
  if (compact) {
    bottom = p.bottom - (tools?.top ?? rail.top)
    top = 50
    left = right = 10
  } else if (panel && windowNode?.dataset.edge === 'left') {
    left = panel.right + 10
    right = p.width * 0.035
  } else if (panel && panel.right > p.width * 0.88)
    right = clamp(p.width - panel.left + 10, 0, p.width * 0.36)
  else right = p.width * 0.045
  const desk = document.querySelector('.flat-desk')?.getBoundingClientRect()
  if (desk && desk.height > 1) {
    const limit = tools && tools.height > 0 ? Math.min(tools.top, desk.top) : desk.top
    bottom = Math.max(0, p.bottom - limit + 6)
    top = Math.min(54, Math.max(0, (p.height - bottom) * 0.13))
  }
  return { left, right, bottom, top }
}
function guardDrop(hit: SurfacePoint | null) {
  if (!hit) throw Error('请放到车身漆面上，车窗、车轮和车牌等区域已保护')
  return hit
}
async function resolveDrop(x: number, y: number) {
  const stage = viewport.stage
  if (!stage) throw Error('请等待模型加载完成')
  if (stage.canvas.dataset.state === 'loading') {
    const id = studio.project.carId
    studio.notify('正在载入模型，将按落点贴图')
    let pending
    do {
      pending = stage.ready
      await pending
      await new Promise(requestAnimationFrame)
    } while (stage === viewport.stage && pending !== stage.ready)
    if (stage !== viewport.stage || studio.project.carId !== id)
      throw Error('车型已切换，请在新车身上重新放置')
  }
  if (stage.canvas.dataset.state === 'failed') throw Error('模型尚未载入，请重试后再放置')
  return guardDrop(stage.pick(x, y))
}
export function dropAsset(id: string, x: number, y: number) {
  void run(async () => {
    const point = await resolveDrop(x, y)
    if (studio.asset(id).type === 'skin') {
      const p = studio.project
      const split = p.skin?.carId === p.carId && p.skin.side
      if (split || point.face === 'left' || point.face === 'right') {
        const side = halfAt(point)
        studio.setSkin(id, undefined, side)
        studio.notify(tr('已更新{0}贴图，另一侧保持不变', tr(faceNames[side])))
      } else studio.choose(id)
      openPanel('paint')
      return
    }
    const d = studio.place(id, point)
    studio.notify(tr('已贴到{0}，拖动图案可调整位置', tr(faceNames[d.face])))
  })
}
function Opening() {
  const { project } = useStudio()
  const poster = studio.firstFrame
  if (studio.resumed) {
    const src = poster?.image || './roads/previews/' + project.scene.scene + '.webp?v=200'
    return (
      <img className={'opening' + (poster ? '' : ' opening-muted')} draggable={false} src={src} alt="" />
    )
  }
  return (
    <picture>
      <source media="(max-width:559px) and (max-height:720px)" srcSet="./ui/opening-short.webp?v=140" />
      <source media="(max-width:559px)" srcSet="./ui/opening-phone.webp?v=140" />
      <source media="(max-height:565px) and (max-width:875px)" srcSet="./ui/opening-landscape.webp?v=140" />
      <source media="(max-aspect-ratio:9/10), (max-width:740px)" srcSet="./ui/opening-tablet.webp?v=140" />
      <source media="(max-aspect-ratio:29/20)" srcSet="./ui/opening-compact.webp?v=140" />
      <source media="(min-aspect-ratio:41/20)" srcSet="./ui/opening-wide.webp?v=140" />
      <img
        className="opening"
        src="./ui/opening.webp?v=140"
        alt=""
        draggable={false}
        fetchPriority="high"
      />
    </picture>
  )
}
export function Viewport({ onCamera }: { onCamera: (camera: CameraState) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { panel, preview, project, selection, dialog, flat, conceptPreview } = useStudio()
  const shown = dialog === 'concepts' && conceptPreview ? conceptPreview : project
  const [state, status] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [message, setMessage] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [slow, setSlow] = useState(false)
  const dropGuide = useRef<DropGuide | null>(null)
  const leaveDrop = () => {
    dropGuide.current?.end()
    dropGuide.current = null
  }
  const [retry, attempt] = useState(0)
  const draft = studio.drafting
  useLayoutEffect(() => {
    const el = canvas.current!
    let stage: Stage
    try {
      stage = new Stage(el, {
        camera: onCamera,
        status: (state, msg) => {
          status(state)
          setMessage(msg || '')
          if (state === 'ready') setLoaded(true)
        },
      })
    } catch {
      status('failed')
      setMessage('三维预览需要 WebGL 2 硬件加速')
      return
    }
    viewport.stage = stage
    window.addEventListener('blur', leaveDrop)
    window.addEventListener('dragend', leaveDrop)
    studio.cameraProvider = () => ({ ...stage.cameraState })
    if (studio.restoreView) {
      restoreCamera(studio.restoreView)
      studio.restoreView = undefined
    }
    studio.previewProvider = (p) => stage.poster(p)
    const remove = attachGestures(el, stage)
    const pauseRain = () => stage.holdMotion('road', drive.state.active)
    const unwatch = drive.subscribe(pauseRain)
    pauseRain()
    const measure = () => {
      const { left, right, top, bottom } = viewportInsets(el)
      stage.resize(el.clientWidth, el.clientHeight, left, right, top, bottom)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    measure()
    window.addEventListener('resize', measure)
    el.addEventListener('fitcamera', measure)
    return () => {
      leaveDrop()
      window.removeEventListener('blur', leaveDrop)
      window.removeEventListener('dragend', leaveDrop)
      unwatch()
      remove()
      observer.disconnect()
      window.removeEventListener('resize', measure)
      el.removeEventListener('fitcamera', measure)
      stage.dispose()
      viewport.stage = undefined
      studio.previewProvider = undefined
      studio.cameraProvider = undefined
    }
  }, [onCamera, retry])
  useLayoutEffect(() => {
    if (viewport.stage) viewport.stage.update(shown, draft)
  }, [draft, shown, retry])
  useLayoutEffect(() => {
    viewport.stage?.holdMotion('dialog', Boolean(dialog))
  }, [dialog, retry])
  useLayoutEffect(() => {
    // Measure the committed panel before the first render with its new
    // camera. An extra RAF here can leave a stale hit projection for a frame.
    canvas.current?.dispatchEvent(new Event('fitcamera'))
  }, [panel, preview, selection, retry, flat])
  useEffect(() => {
    if (state !== 'loading') {
      setSlow(false)
      return
    }
    const handle = window.setTimeout(() => setSlow(true), loaded ? 250 : 1800)
    return () => clearTimeout(handle)
  }, [state, loaded])
  function dragOver(e: React.DragEvent) {
    e.preventDefault()
    if (!e.dataTransfer.types.includes(assetMime) && !e.dataTransfer.types.includes('Files')) return
    e.dataTransfer.dropEffect = 'copy'
    if (!viewport.stage) return
    const guide = (dropGuide.current ??= new DropGuide(viewport.stage))
    guide.move(e.clientX, e.clientY)
  }
  function drop(e: React.DragEvent) {
    e.preventDefault()
    leaveDrop()
    const id = e.dataTransfer.getData(assetMime)
    const files = Array.from(e.dataTransfer.files)
    if (id) dropAsset(id, e.clientX, e.clientY)
    else if (files.length) {
      const { clientX: x, clientY: y } = e
      void run(async () => {
        if (/\.ita$/i.test(files[0].name)) {
          await openProjectFile(files[0])
          return
        }
        if (/\.glb$/i.test(files[0].name)) {
          viewport.pendingGLB = files[0]
          studio.ui({ dialog: 'vehicleImport' })
          return
        }
        const pt = await resolveDrop(x, y)
        await importImages(files, pt)
      })
    }
  }
  return (
    <div className="viewport" onDragOver={dragOver} onDragLeave={leaveDrop} onDrop={drop}>
      {!loaded && <Opening />}
      <canvas
        key={retry}
        className={'render-canvas' + (loaded ? ' loaded' : '')}
        ref={canvas}
        data-state={state}
        aria-label={tr('三维车辆。拖动旋转，滚轮缩放，按住 Shift 拖动平移。把图片拖到车身即可添加贴纸。')}
      />
      {state === 'loading' && slow && (
        <span className="loading-hint" role="status">
          <LoaderCircle className="spin" size={15} />
          {loaded ? tr('切换资源') : tr('载入 3D')}
        </span>
      )}
      {state === 'failed' && (
        <div className="render-error glass" role="alert">
          <AlertCircle size={18} />
          <span>{tr(message.slice(0, 85))}</span>
          <button
            onClick={() => {
              status('loading')
              setLoaded(false)
              attempt((r) => r + 1)
            }}
          >
            {tr('重试')}
          </button>
          {studio.state.canUndo && <button onClick={() => studio.undo()}>{tr('撤销')}</button>}
        </div>
      )}
    </div>
  )
}
export function SelectionTools() {
  const { preview, panel, selection } = useStudio()
  const layer = studio.selected
  if (preview || !selection || !layer || panel === 'layers' || panel === 'text') return null
  const count = studio.selectedIds.length
  return (
    <div className="selection-tools glass">
      <button onClick={() => openPanel(count === 1 && layer.kind === 'text' ? 'text' : 'layers')}>
        <LayerThumb layer={layer} />
        <span>{count > 1 ? tr('已选 {0} 层', count) : layer.generated ? tr(layer.name) : layer.name}</span>
        <Move size={15} />
      </button>
      <i className="sep" />
      <IconButton label="取消选择" size={16} icon={X} onClick={() => studio.select(null)} />
    </div>
  )
}
export function Notice() {
  const { notice } = useStudio()
  return notice ? (
    <div className={'toast glass' + (notice.error ? ' error' : '')} role="status" key={notice.serial}>
      {notice.error ? <AlertCircle /> : <Check />}
      {tr(notice.message)}
    </div>
  ) : null
}
