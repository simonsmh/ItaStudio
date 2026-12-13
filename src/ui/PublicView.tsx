import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  CopyPlus,
  Eye,
  EyeOff,
  Grid2x2,
  Layers,
  Link,
  Maximize2,
  Minimize2,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
  Unlink,
  X,
} from 'lucide-react'
import { carById } from '../data/library'
import { sceneInfo } from '../data/scenes'
import { home, type Stage } from '../engine/stage'
import { t } from '../i18n'
import { faces, faceNames, finishNames, type Project, type Face } from '../studio/types'
import type { PublicActions, PublicRoute } from '../studio/publicRoute'
import { decodeShareLink, type SharedDesign } from '../studio/shareLink'
import { localWork } from '../studio/galleryIndex'
import { showcases, workCamera, type Showcase } from '../studio/showcase'
import { showcaseLink } from '../studio/showcaseLink'
import { Spinner } from './Common'
import { ReadCamera } from './ReadCamera'
import { CopyShared } from './CopyShared'
import './publicView.css'

type Source = SharedDesign & { work?: Showcase; tip?: number }
type Props = { route: Exclude<PublicRoute, { kind: 'gallery' }>; actions: PublicActions }
async function read(route: Props['route']): Promise<Source> {
  if (route.kind === 'link') {
    const share = decodeShareLink(route.hash)
    if (share) return share
  }
  if (route.kind === 'work') {
    const work = showcases.find((w) => w.id === route.id)
    if (work && (route.tip === undefined || work.tips[route.tip])) {
      const project = await localWork(work.id)
      const title = project.name
      return {
        project,
        title,
        description: t(work.description),
        work,
        camera: workCamera(work),
        tip: route.tip,
      }
    }
  }
  throw Error('分享链接不完整或内容无效，请重新获取链接')
}

function Header({ exit, label, children }: { exit: () => void; label: string; children?: ReactNode }) {
  return (
    <header className="read-header">
      <button
        className="read-back"
        onClick={exit}
        data-action={label === '返回精选展' ? 'gallery' : 'editor'}
        aria-label={t(label)}
      >
        <ArrowLeft size={18} />
        <span>{t(label)}</span>
      </button>
      <img src="./ui/logo.webp" alt="ItaStudio" draggable={false} />
      <span className="read-chip">
        <ShieldCheck size={15} />
        {t('只读预览')}
      </span>
      <div className="read-header-tools">{children}</div>
    </header>
  )
}

function Audience({ source, actions }: { source: Source; actions: PublicActions }) {
  const { project, work, title, description, author } = source
  const car = carById(project)
  const colors =
    work?.colors ??
    Array.from(
      new Set([project.paint.base, project.paint.primary, project.paint.accent, project.paint.line]),
    )
  const stage = useRef<Stage | undefined>(undefined)
  const [flat, plan] = useState(false)
  const [face, surface] = useState<Face>(work?.tips[source.tip ?? 0]?.face ?? 'left')
  const [index, choose] = useState<number | undefined>(source.tip)
  const [focus, setFocus] = useState<string | undefined>(work?.tips[source.tip ?? -1]?.layerId)
  const [clean, clear] = useState(false)
  const [omitted, omit] = useState<string>()
  const [immersive, fullscreen] = useState(false)
  const [ready, loaded] = useState(false)
  const [message, notify] = useState('')
  const [manual, manualCopy] = useState('')
  const [prompt, confirm] = useState(false)
  const selectedLesson = useRef<HTMLDivElement>(null)
  const [list, expand] = useState(!work)
  const tip = index !== undefined ? work?.tips[index] : undefined
  useEffect(() => {
    if (immersive || !tip) return
    const reveal = () => selectedLesson.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const frame = requestAnimationFrame(reveal)
    window.addEventListener('resize', reveal)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', reveal)
    }
  }, [tip, immersive])
  const focusItem = project.layers.find((l) => l.id === focus)
  const layers = useMemo(() => project.layers.filter((l) => l.visible).reverse(), [project])
  const shown = useMemo<Project>(() => {
    if (clean) return { ...project, skin: undefined, layers: [] }
    if (omitted) return { ...project, layers: project.layers.filter((l) => l.id !== omitted) }
    return project
  }, [project, clean, omitted])
  const current = layers.filter((l) => l.face === face)
  const exit = () => (work ? actions.gallery(work.id) : actions.editor())
  const label = work ? '返回精选展' : '打开编辑器'
  const restore = () => {
    const s = stage.current
    if (!s) return
    s.stop()
    if (source.camera) s.setCamera(source.camera)
    else s.go('free')
  }
  const reset = () => {
    choose(undefined)
    setFocus(undefined)
    clear(false)
    omit(undefined)
  }
  function focusOn(id: string, surfaceId: Face, i?: number) {
    clear(false)
    omit(undefined)
    choose(i)
    surface(surfaceId)
    if (focus === id && !flat) {
      try {
        stage.current?.focusLayer(
          project.layers.find((l) => l.id === id)!,
          false,
        )
      } catch {
        stage.current?.go(surfaceId)
      }
    }
    setFocus(id)
  }
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => notify(''), 2500)
    return () => clearTimeout(timer)
  }, [message])
  async function copy(text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text)
      notify(t(success))
      manualCopy('')
    } catch {
      manualCopy(text)
    }
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || prompt) return
      if (manual) manualCopy('')
      else if (immersive) fullscreen(false)
      else if (index !== undefined || focus || clean) {
        restore()
        reset()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [prompt, manual, immersive, index, focus, clean])
  const link = work
    ? showcaseLink(location.href, work.id) + (index === undefined ? '' : '&tip=' + (index + 1))
    : new URL('.', location.href).href + location.hash
  const takeCover = () => {
    const s = stage.current
    if (!s || clean || omitted) return
    // A close-up of a tutorial step would misrepresent the saved camera.
    const view = source.camera ?? home
    for (const k of ['angle', 'pitch', 'zoom', 'panX', 'panY'] as const)
      if (Math.abs(s.cameraState[k] - view[k]) > 0.0001) return
    return s.poster(project)
  }
  return (
    <div
      className="shared-viewer"
      data-mode={flat ? 'flat' : 'model'}
      data-immersive={immersive}
      data-work={work?.id}
    >
      {!immersive && (
        <Header exit={exit} label={label}>
          <button
            className="read-link"
            onClick={() => void copy(link, '只读链接已复制')}
            aria-label={t('复制只读链接')}
          >
            <Link size={16} />
            <span>{t('复制链接')}</span>
          </button>
          <button className="primary read-remix" data-action="remix" onClick={() => confirm(true)}>
            <CopyPlus size={17} />
            {t('创建副本')}
          </button>
        </Header>
      )}
      <main className="read-body">
        <section className="read-stage" aria-label={t('查看设计')}>
          <div className="read-toptools">
            {!immersive && (
              <>
                <div className="read-tabs" role="group" aria-label={t('查看模式')}>
                  <button aria-pressed={!flat} onClick={() => plan(false)}>
                    <Box size={16} />
                    3D
                  </button>
                  <button
                    aria-pressed={flat}
                    onClick={() => {
                      if (focusItem) surface(focusItem.face)
                      plan(true)
                    }}
                  >
                    <Grid2x2 size={16} />
                    {t('平面')}
                  </button>
                </div>
                <button
                  className="read-bare"
                  aria-pressed={clean}
                  onClick={() => {
                    omit(undefined)
                    clear(!clean)
                  }}
                >
                  {clean ? <EyeOff size={16} /> : <Eye size={16} />}
                  {t(clean ? '显示涂装' : '只看底漆')}
                </button>
              </>
            )}
            <button
              className="read-expand"
              title={t(immersive ? '退出全屏查看' : '全屏查看')}
              aria-label={t(immersive ? '退出全屏查看' : '全屏查看')}
              onClick={() => fullscreen(!immersive)}
            >
              {immersive ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          </div>
          <ReadCamera
            stage={stage}
            flat={flat}
            face={face}
            changeFace={surface}
            focus={focus}
            clear={reset}
            project={shown}
            camera={source.camera}
            onReady={loaded}
          />
        </section>
        {!immersive && (
          <aside className="read-info">
            <div className="read-details">
              {work && (
                <span className="read-category">
                  <BookOpen size={15} />
                  {t(work.style)}
                </span>
              )}
              <h1 dir="auto">{title}</h1>
              {author && (
                <p className="read-author" dir="auto">
                  {author}
                </p>
              )}
              <div className="read-spec">
                <strong>
                  {t(car.make)} {t(car.model)}
                </strong>
                <span>
                  {t(sceneInfo(project.scene.scene).name)} · {t(finishNames[project.paint.finish])}
                </span>
              </div>
              {description && (
                <p className="read-description" dir="auto">
                  {description}
                </p>
              )}
              <div className="read-colorbar" aria-label={t('车身配色')}>
                {colors.map((color, i) => (
                  <button
                    key={i}
                    style={{ backgroundColor: color }}
                    title={color}
                    aria-label={t('复制色值 {0}', color)}
                    onClick={() => void copy(color, '色值已复制')}
                  >
                    <span>{color}</span>
                  </button>
                ))}
              </div>
            </div>
            {work && (
              <div className="read-lessons">
                <h2>
                  <ScanLine size={17} />
                  {t('技法拆解')}
                </h2>
                {work.tips.map((mark, i) => (
                  <div
                    className="read-lesson"
                    key={mark.layerId}
                    ref={index === i ? selectedLesson : null}
                    data-current={index === i}
                  >
                    <button
                      data-step={i}
                      aria-expanded={index === i}
                      onClick={() => {
                        if (index === i) {
                          reset()
                          restore()
                        } else focusOn(mark.layerId, mark.face, i)
                      }}
                    >
                      <span>0{i + 1}</span>
                      <strong>{t(mark.title)}</strong>
                      <small>{t(faceNames[mark.face])}</small>
                      {index === i ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </button>
                    {index === i && tip && (
                      <>
                        <p>{t(mark.text)}</p>
                        <button
                          className="read-isolate"
                          aria-pressed={omitted === mark.layerId}
                          onClick={() => {
                            clear(false)
                            omit(omitted ? undefined : mark.layerId)
                          }}
                        >
                          {omitted ? <Eye size={15} /> : <EyeOff size={15} />}
                          {t(omitted ? '恢复这一层' : '隐藏这一层')}
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="read-structure">
              <button className="read-structure-title" aria-expanded={list} onClick={() => expand(!list)}>
                <Layers size={17} />
                {t('查看图层')}
                <small>{layers.length}</small>
                <ChevronDown size={15} />
              </button>
              {list && (
                <>
                  <div className="read-faces">
                    {faces.map((f) => (
                      <button
                        key={f}
                        aria-pressed={face === f}
                        onClick={() => {
                          reset()
                          surface(f)
                          if (!flat) stage.current?.go(f)
                        }}
                      >
                        {t(faceNames[f])}
                      </button>
                    ))}
                  </div>
                  <div className="read-layers">
                    {current.map((layer, i) => (
                      <button
                        key={layer.id}
                        data-layer={layer.id}
                        disabled={!ready && !flat}
                        aria-pressed={focus === layer.id}
                        onClick={() => focusOn(layer.id, layer.face)}
                      >
                        <small>{String(current.length - i).padStart(2, '0')}</small>
                        <span dir="auto">
                          {layer.kind === 'text' ? layer.text : layer.name || t('图层')}
                        </span>
                        <ScanLine size={15} />
                      </button>
                    ))}
                    {!current.length && <p>{t('此面没有可见图层')}</p>}
                  </div>
                </>
              )}
            </div>
            <p className="read-foot">
              <SlidersHorizontal size={15} />
              {t('拖动旋转，双击还原取景。创建副本后可编辑每一层。')}
            </p>
          </aside>
        )}
      </main>
      {message && (
        <div className="read-toast" role="status">
          <Check size={15} />
          {message}
        </div>
      )}
      {manual && (
        <div className="read-toast read-manual">
          <label>
            {t('请手动复制')}
            <input readOnly autoFocus onFocus={(e) => e.target.select()} value={manual} />
          </label>
          <button aria-label={t('关闭')} onClick={() => manualCopy('')}>
            <X size={17} />
          </button>
        </div>
      )}
      {prompt && (
        <CopyShared item={source} actions={actions} close={() => confirm(false)} image={takeCover} />
      )}
    </div>
  )
}

export function PublicView({ route, actions }: Props) {
  const [source, set] = useState<Source>()
  const [error, fail] = useState('')
  useEffect(() => {
    let alive = true
    void read(route)
      .then((value) => {
        if (alive) set(value)
      })
      .catch((err) => {
        if (alive)
          fail(
            err instanceof Error && err.message.startsWith('分享链接')
              ? t(err.message)
              : t('暂时无法载入分享，请重新获取链接'),
          )
      })
    return () => {
      alive = false
    }
  }, [route])
  if (source) return <Audience source={source} actions={actions} />
  return (
    <div className="shared-viewer read-pending">
      <Header label="打开编辑器" exit={actions.editor} />
      <section>
        {error ? (
          <>
            <Unlink size={34} />
            <h1>{t('无法打开分享')}</h1>
            <p role="alert">{error}</p>
            <p>{t('没有读取或更改本机草稿。')}</p>
            <button className="subtle" onClick={() => actions.gallery()}>
              <BookOpen size={17} />
              {t('精选展')}
            </button>
          </>
        ) : (
          <>
            <Spinner />
            {t('正在载入三维设计…')}
          </>
        )}
      </section>
    </div>
  )
}
