import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import { FileWarning, Move3d, RotateCcw, Plus, Minus } from 'lucide-react'
import { Stage, home } from '../engine/stage'
import { loadPrintAssets, renderPrint } from '../engine/print'
import { loadMask, clipToPaint } from '../engine/guides'
import { carById } from '../data/library'
import type { Project, Face, CameraState, View } from '../studio/types'
import { viewNames, views, faceNames, faces } from '../studio/types'
import { t } from '../i18n'
import { Spinner } from './Common'
import { viewerOrbit } from './viewerOrbit'

type Ref = MutableRefObject<Stage | undefined>
type State = 'loading' | 'ready' | 'failed'
function PaintedFace({ project, face }: { project: Project; face: Face }) {
  const node = useRef<HTMLCanvasElement>(null)
  // Associate readiness with the exact edit and face. A second click can
  // arrive before fonts or the paint mask for a previous edit have loaded.
  const [painted, set] = useState<{ project: Project; face: Face; ok: boolean }>()
  const status: State =
    painted?.project === project && painted.face === face ? (painted.ok ? 'ready' : 'failed') : 'loading'
  const keepFrame = status === 'loading' && painted?.face === face && painted.ok
  useLayoutEffect(() => {
    const canvas = node.current!
    let active = true
    void Promise.all([loadPrintAssets(project), loadMask(carById(project), face), document.fonts.ready])
      .then(([, mask]) => {
        if (!active) return
        if (!mask) throw Error('No model mask')
        renderPrint(project, face, face === 'roof' ? 1024 : 2048, true, canvas)
        clipToPaint(canvas, mask)
        set({ project, face, ok: true })
      })
      .catch(() => {
        if (active) set({ project, face, ok: false })
      })
    return () => {
      active = false
    }
  }, [face, project])
  return (
    <div className="read-flat" aria-busy={status === 'loading'}>
      <canvas
        hidden={status !== 'ready' && !keepFrame}
        ref={node}
        data-face={face}
        data-state={status}
        aria-label={t('可贴区域预览')}
      />
      {status === 'loading' && !keepFrame && <Spinner />}
      {status === 'failed' && <span>{t('当前车面暂时无法预览')}</span>}
    </div>
  )
}
interface Props {
  stage: Ref
  project: Project
  camera?: CameraState
  flat: boolean
  face: Face
  changeFace: (face: Face) => void
  focus?: string
  clear: () => void
  onReady: (ready: boolean) => void
}
export function ReadCamera({
  stage,
  project,
  camera,
  flat,
  face,
  changeFace,
  focus,
  clear,
  onReady,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<State>('loading')
  const [view, select] = useState<View>(camera?.view ?? 'free')
  const [cpu, useCpu] = useState(false)
  const callbacks = useRef({ onReady, clear })
  callbacks.current = { onReady, clear }
  const first = useRef(project)
  const reset = () => {
    stage.current?.stop()
    stage.current?.setCamera(camera ?? home)
    callbacks.current.clear()
  }
  useLayoutEffect(() => {
    const el = canvas.current!
    let alive = true
    let instance: Stage
    const status = (state: State) => {
      if (!alive) return
      setStatus(state)
      callbacks.current.onReady(state === 'ready')
    }
    status('loading')
    try {
      instance = new Stage(
        el,
        {
          status,
          camera: (next) => {
            if (alive) select(next.view)
          },
        },
        cpu ? 'cpu' : undefined,
      )
    } catch {
      status('failed')
      return
    }
    stage.current = instance
    const fit = () => instance.resize(el.clientWidth, el.clientHeight, 0, 0)
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    fit()
    if (camera) instance.setCamera(camera)
    const release = viewerOrbit(instance, reset)
    return () => {
      alive = false
      observer.disconnect()
      stage.current = undefined
      release()
      instance.dispose()
    }
  }, [cpu, camera, stage])
  useLayoutEffect(() => {
    if (!stage.current) return
    first.current = project
    stage.current.update(project)
  }, [project, stage, cpu])
  useEffect(() => {
    stage.current?.holdMotion('dialog', flat)
  }, [stage, flat, cpu])
  useEffect(() => {
    const s = stage.current
    if (!s || !focus || flat || status !== 'ready') return
    const item = first.current.layers.find((l) => l.id === focus)
    if (!item) return
    // The selected technique might be a small trim, not a portrait.
    try {
      s.focusLayer(item, false)
    } catch {
      s.go(item.face, false)
    }
  }, [status, focus, stage, cpu, flat])
  const go = (v: View) => {
    callbacks.current.clear()
    if (flat) changeFace(v as Face)
    else stage.current?.go(v)
  }
  return (
    <>
      <div className="read-picture">
        <canvas
          key={String(cpu)}
          tabIndex={flat ? -1 : 0}
          ref={canvas}
          className="read-canvas"
          aria-hidden={flat}
          data-state={status}
          aria-label={t('三维车辆。可拖动旋转、滚轮或双指缩放、双击还原。')}
        />
        {flat ? (
          <PaintedFace project={project} face={face} />
        ) : (
          status !== 'ready' && (
            <div className="read-loading" role="status">
              {status === 'loading' ? (
                <>
                  <Spinner />
                  {t('正在载入三维设计…')}
                </>
              ) : (
                <>
                  <FileWarning />
                  {t('三维预览暂时不可用')}
                  <button className="subtle" onClick={() => (cpu ? location.reload() : useCpu(true))}>
                    {t(cpu ? '重新载入' : '切换软件渲染')}
                  </button>
                </>
              )}
            </div>
          )
        )}
        {!flat && status === 'ready' && (
          <div className="read-zoom">
            <button
              aria-label={t('缩小')}
              onClick={() => {
                const s = stage.current
                if (s) {
                  s.stop()
                  s.zoom(s.cameraState.zoom / 1.22)
                }
              }}
            >
              <Minus size={16} />
            </button>
            <button aria-label={t('还原取景')} title={t('还原取景')} onClick={reset}>
              <RotateCcw size={16} />
            </button>
            <button
              aria-label={t('放大')}
              onClick={() => {
                const s = stage.current
                if (s) {
                  s.stop()
                  s.zoom(s.cameraState.zoom * 1.22)
                }
              }}
            >
              <Plus size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="read-cameras" role="group" aria-label={t('选择机位')}>
        {(flat ? faces : views).map((v) => (
          <button
            key={v}
            type="button"
            data-view={v}
            aria-pressed={(flat ? face : view) === v}
            disabled={!flat && status !== 'ready'}
            title={t(viewNames[v])}
            onClick={() => go(v)}
          >
            {v === 'free' && <Move3d size={15} aria-hidden />}
            {t(v === 'free' ? '自由' : v === 'backCorner' ? '后侧' : faceNames[v])}
          </button>
        ))}
      </div>
    </>
  )
}
