import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsLeftRight,
  Maximize,
  Minus,
  Plus,
  Rotate3D,
  ScanLine,
  ShieldCheck,
  X,
} from 'lucide-react'
import { assetName, t as tr } from '../i18n'
import { assetById, carById } from '../data/library'
import { clearUnused } from '../engine/print'
import { home } from '../engine/stage'
import { planConcepts } from '../studio/proposals'
import { studio } from '../studio/store'
import { clamp, faceNames, faces, type Face, type Project } from '../studio/types'
import { activeHero, useStudio, viewport } from './session'
import { IconButton, Select, Spinner } from './Common'
import { ConceptSheet, ConceptSheets } from './ConceptSheets'
import { fitConceptCamera, useConceptCamera } from './conceptCamera'
import './concepts.css'

type Plan = Awaited<ReturnType<typeof planConcepts>>[number]
type Side = 'left' | 'right'
type Mode = 'live' | 'proof'
const count = 3
const score = (value: number) => Math.round(clamp(value, 0, 100))
const metricNames = { placement: '构图', legibility: '可读性', coverage: '覆盖度' } as const
const grades = Object.keys(metricNames) as Array<keyof typeof metricNames>

function usePlans(source: Project, assetId: string, from: Side) {
  const [plans, setPlans] = useState<Plan[]>()
  const [failure, warn] = useState('')
  const [trial, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    warn('')
    setPlans(undefined)
    const launch = async () => {
      const candidates = await planConcepts(source, assetId, from, signal)
      signal.throwIfAborted()
      if (
        candidates.length !== count ||
        new Set(candidates.map((x) => x.id)).size !== count ||
        candidates.some((candidate) => candidate.project.carId !== source.carId)
      )
        throw Error('整车提案未能生成')
      setPlans(candidates)
    }
    // Opening and immediately closing the dialog should do no expensive work.
    const frame = requestAnimationFrame(
      () =>
        void launch().catch((error) => {
          if (!signal.aborted) warn(error instanceof Error ? error.message : '整车提案未能生成')
        }),
    )
    return () => {
      controller.abort()
      cancelAnimationFrame(frame)
    }
  }, [source, assetId, from, trial])
  return { plans, failure, retry: () => retry((n) => n + 1) }
}

/**
 * The editor and its undo stack always retain the source project. Viewport
 * alone consumes conceptPreview. Releasing it also covers external dismissals.
 */
function useTrial(source: Project, preview: Project | undefined, suspended: boolean) {
  const [state, update] = useState<'working' | 'ready' | 'failed'>('ready')
  useLayoutEffect(() => {
    if (
      !suspended &&
      studio.state.dialog === 'concepts' &&
      studio.project === source &&
      studio.state.conceptPreview !== preview
    )
      studio.ui({ conceptPreview: preview })
  }, [preview, source, suspended])
  useEffect(() => {
    if (suspended || studio.project !== source) return
    const controller = new AbortController()
    const frame = requestAnimationFrame(() => {
      const stage = viewport.stage
      if (!stage) {
        update('failed')
        return
      }
      void stage
        .settled(preview ?? source, controller.signal)
        .then(() => {
          if (!controller.signal.aborted) update('ready')
        })
        .catch(() => {
          if (!controller.signal.aborted) update('failed')
        })
    })
    update('working')
    return () => {
      controller.abort()
      cancelAnimationFrame(frame)
    }
  }, [preview, source, suspended])
  return state
}

function Cards({
  plans,
  book,
  side,
  index,
  onChange,
}: {
  plans?: Plan[]
  book: ConceptSheets
  side: Side
  index: number
  onChange: (index: number) => void
}) {
  return (
    <div className="concept-cards" role="group" aria-label={tr('选择整车提案')}>
      {Array.from({ length: count }, (_, i) => {
        const item = plans?.[i]
        if (!item)
          return (
            <div key={i} className="concept-card placeholder" aria-hidden="true">
              <i>0{i + 1}</i>
            </div>
          )
        const { paint } = item.project
        return (
          <button
            key={item.id}
            type="button"
            className="concept-card"
            data-plan-id={item.id}
            aria-pressed={i === index}
            aria-label={tr(item.name)}
            aria-keyshortcuts={String(i + 1)}
            onClick={() => onChange(i)}
          >
            <span className="concept-card-caption">
              <i>{i === index ? <Check size={13} /> : i + 1}</i>
              <b>{tr(item.name)}</b>
              <small>
                {score(item.score)} <span>/ 100</span>
              </small>
            </span>
            <ConceptSheet book={book} project={item.project} face={side} />
            <span className="concept-swatch" aria-hidden="true">
              {[paint.base, paint.primary, paint.accent, paint.line].map((color, j) => (
                <i key={j} style={{ backgroundColor: color }} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Report({
  plan,
  face,
  onInspect,
  book,
  expanded,
  onToggle,
}: {
  plan: Plan
  face: Face
  onInspect: (face: Face, issue?: Plan['issues'][number]) => void
  book: ConceptSheets
  expanded: boolean
  onToggle: () => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
  }, [plan.id])
  const risks = plan.warnings
  const indicator = risks.length ? (
    <span className="concept-advisory">
      <AlertTriangle size={14} />
      {tr('{0} 项待复核', risks.length)}
    </span>
  ) : (
    <span className="concept-safe">
      <ShieldCheck size={15} />
      {tr('未发现风险')}
    </span>
  )
  return (
    <aside className="concept-info" aria-label={tr('方案详情')}>
      <button
        type="button"
        className="concept-more"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls="concept-report"
      >
        <b>
          {score(plan.score)}
          <small>/100</small>
        </b>
        {indicator}
        <span>
          {tr(expanded ? '收起详情' : '方案详情')}
          <ChevronDown size={15} />
        </span>
      </button>
      <div className="concept-report" id="concept-report" ref={scroll}>
        <section>
          <header>
            <h2>{tr(plan.name)}</h2>
            <strong aria-label={tr('综合评分 {0}', score(plan.score))}>
              {score(plan.score)}
              <small>/100</small>
            </strong>
          </header>
          <p>{tr(plan.description)}</p>
          <dl className="concept-metrics">
            {grades.map((key) => {
              const rating = score(plan.details[key])
              return (
                <div key={key}>
                  <dt>{tr(metricNames[key])}</dt>
                  <dd>
                    <span>
                      <i style={{ width: rating + '%' }} />
                    </span>
                    {rating}
                  </dd>
                </div>
              )
            })}
          </dl>
          {risks.length ? (
            <div className="concept-warnings">
              {indicator}
              <ul>
                {risks.map((message, i) => (
                  <li key={i}>
                    {tr(message)}
                    {plan.issues
                      .filter((issue) => issue.message === message)
                      .map((issue, j) => (
                        <button
                          type="button"
                          key={j}
                          className="concept-risk"
                          title={tr('定位到{0}', tr(faceNames[issue.face]))}
                          onClick={() => onInspect(issue.face, issue)}
                        >
                          {tr(faceNames[issue.face])}
                          <ChevronRight size={12} />
                        </button>
                      ))}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            indicator
          )}
        </section>
        <section>
          <header>
            <h3>{tr('六面校对')}</h3>
            <small>{tr('点按查看细节')}</small>
          </header>
          <div className="concept-faces">
            {faces.map((key) => (
              <button
                type="button"
                data-side={key}
                key={key}
                title={tr('查看{0}展开图', tr(faceNames[key]))}
                aria-label={tr('查看{0}展开图', tr(faceNames[key]))}
                aria-pressed={key === face}
                onClick={() => onInspect(key)}
              >
                <ConceptSheet book={book} project={plan.project} face={key} />
                <span>
                  {tr(faceNames[key])}
                  <ChevronRight size={12} />
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </aside>
  )
}

function Divider({ position, slide }: { position: number; slide: (n: number) => void }) {
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.parentElement!.getBoundingClientRect()
    slide(clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100, 2, 98))
  }
  return (
    <div
      className="concept-divider"
      style={{ left: position + '%' }}
      role="slider"
      tabIndex={0}
      aria-label={tr('原稿与提案分界线')}
      aria-valuemin={2}
      aria-valuemax={98}
      aria-valuenow={Math.round(position)}
      aria-valuetext={tr('原稿 {0}%，提案 {1}%', Math.round(position), 100 - Math.round(position))}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        slide(50)
      }}
      onKeyDown={(e) => {
        const delta = e.shiftKey ? 10 : 2
        const jump: Record<string, number> = {
          ArrowLeft: position - delta,
          ArrowRight: position + delta,
          ArrowDown: position - delta,
          ArrowUp: position + delta,
          Home: 2,
          End: 98,
          PageUp: position + 10,
          PageDown: position - 10,
        }
        if (Object.hasOwn(jump, e.key)) {
          e.preventDefault()
          slide(clamp(jump[e.key], 2, 98))
        }
      }}
    >
      <i>
        <ChevronsLeftRight size={19} />
      </i>
    </div>
  )
}

function showThreeQuarter(from: Side) {
  const stage = viewport.stage
  stage?.stop()
  stage?.setCamera({ ...home, angle: from === 'left' ? 0.48 : Math.PI - 0.48, pitch: 0.132 })
}

export function Concepts() {
  const state = useStudio()
  const [source] = useState(state.project)
  const [id] = useState(() => state.conceptAsset ?? activeHero().id)
  const [from] = useState<Side>(() => state.conceptFace ?? (state.face === 'right' ? 'right' : 'left'))
  const asset = assetById(id, source)
  const car = carById(source)
  const node = useRef<HTMLDialogElement>(null)
  const closing = useRef(false)
  const [mode, setMode] = useState<Mode>('live')
  const [expanded, expand] = useState(false)
  const [face, setFace] = useState<Face>(from)
  const [view, setView] = useState<Face | 'free'>('free')
  const [index, select] = useState(0)
  const [compare, toggle] = useState(false)
  const [slider, slide] = useState(50)
  const [risk, pin] = useState<Plan['issues'][number]>()
  const [error, problem] = useState('')
  const { plans, failure, retry } = usePlans(source, id, from)
  const plan = plans?.[index]
  const proof = mode === 'proof'
  const book = useMemo(() => new ConceptSheets(car), [car])
  const reviewing = proof ? face : view === 'free' ? from : view
  const side = reviewing === 'left' || reviewing === 'right' ? reviewing : from
  const trial = useTrial(source, compare ? undefined : plan?.project, proof)
  const camera = useConceptCamera(proof, face, () => setView('free'))
  function close() {
    if (studio.state.dialog !== 'concepts') return
    closing.current = true
    studio.ui({ dialog: null, conceptAsset: undefined, conceptFace: undefined, conceptPreview: undefined })
  }
  useLayoutEffect(() => {
    const dialog = node.current!
    const stage = viewport.stage
    const start = stage && { ...stage.cameraState }
    dialog.showModal()
    showThreeQuarter(from)
    fitConceptCamera()
    return () => {
      dialog.close()
      if (studio.state.conceptPreview) studio.ui({ conceptPreview: undefined })
      if (stage && viewport.stage === stage && start) {
        stage.stop()
        stage.setCamera(start)
      }
      queueMicrotask(() => {
        fitConceptCamera()
        clearUnused(studio.project)
      })
    }
  }, [from])
  useLayoutEffect(() => {
    if (!closing.current && state.project !== source) {
      close()
      studio.notify('工程已更改，已结束试穿')
    }
  }, [state.project, source])
  function choose(i: number) {
    if (!plans?.[i]) return
    select(i)
    pin(undefined)
    if (!proof) toggle(false)
    problem('')
  }
  function inspect(next: Face, issue?: Plan['issues'][number]) {
    pin(issue)
    if (issue) {
      camera.reset()
      toggle(false)
    }
    setFace(next)
    setMode('proof')
    expand(false)
  }
  function look(next: Face | 'free') {
    pin(undefined)
    if (proof && next !== 'free') {
      setFace(next)
      return
    }
    if (next === 'free') showThreeQuarter(from)
    else viewport.stage?.go(next)
    setView(next)
  }
  function reset() {
    if (proof) camera.reset()
    else look('free')
  }
  function switchMode(next: Mode) {
    if (!proof && view !== 'free') setFace(view)
    setMode(next)
    toggle(false)
    expand(false)
  }
  function apply() {
    if (!plan || closing.current || studio.project !== source || studio.state.dialog !== 'concepts') return
    if (studio.drafting || studio.state.pendingVehicle) {
      problem('设计正在更改，请重新读取后再试')
      return
    }
    try {
      closing.current = true
      studio.change(plan.project, null)
      close()
      studio.notify(tr('已应用{0}，可撤销还原', tr(plan.name)))
    } catch (e) {
      closing.current = false
      problem(e instanceof Error ? e.message : '未能应用提案')
    }
  }
  const failed = failure || error
  return (
    <dialog
      ref={node}
      className="concept-surface"
      aria-label={tr('整车提案')}
      data-mode={mode}
      data-expanded={expanded}
      data-plan={plan?.id}
      data-comparing={compare}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => {
        if (
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          /^[123]$/.test(e.key) &&
          !(e.target instanceof HTMLSelectElement)
        ) {
          e.preventDefault()
          choose(Number(e.key) - 1)
        }
      }}
    >
      <header className="concept-top">
        <div className="concept-name">
          <IconButton label="关闭整车提案" icon={X} onClick={close} />
          <div>
            <h1>{tr('整车提案')}</h1>
            <span>
              {asset ? assetName(asset) : id} · {tr(car.make)} {tr(car.model)}
            </span>
          </div>
        </div>
        <div className="concept-modes" role="group" aria-label={tr('提案查看方式')}>
          <button type="button" aria-pressed={!proof} onClick={() => switchMode('live')}>
            <Box size={16} />
            {tr('3D 试穿')}
          </button>
          <button type="button" aria-pressed={proof} onClick={() => switchMode('proof')}>
            <ScanLine size={16} />
            {tr('六面校对')}
          </button>
        </div>
        <div className="concept-actions">
          <button
            className="subtle concept-compare"
            type="button"
            disabled={!plan}
            aria-pressed={compare}
            aria-label={tr('对比原稿')}
            title={tr(compare ? (proof ? '结束对比' : '返回提案') : '对比原稿')}
            onClick={() => {
              toggle(!compare)
              expand(false)
            }}
          >
            <ArrowLeftRight size={16} />
            <span>{tr(compare ? (proof ? '结束对比' : '返回提案') : '对比原稿')}</span>
          </button>
          <button
            className="primary concept-apply"
            type="button"
            disabled={!plan || (!!compare && !proof) || !!state.pendingVehicle}
            onClick={apply}
          >
            <Check size={17} />
            {tr('应用提案')}
          </button>
        </div>
      </header>
      <main className="concept-main">
        <div
          className="concept-viewport"
          ref={camera.container}
          {...camera.controls}
          onDoubleClick={reset}
          data-trial={trial}
          aria-label={tr(proof ? '分面预览' : '整车试穿')}
        >
          {plan && proof && (
            <>
              <div className="concept-print" style={camera.style}>
                <ConceptSheet book={book} project={plan.project} face={face} detail />
                {risk?.face === face && (
                  <span
                    role="img"
                    aria-label={tr(risk.message)}
                    className="concept-pin"
                    style={{ left: risk.at[0] * 100 + '%', top: risk.at[1] * 100 + '%' }}
                  />
                )}
              </div>
              {compare && (
                <>
                  <div className="concept-original" style={{ clipPath: `inset(0 ${100 - slider}% 0 0)` }}>
                    <div className="concept-print" style={camera.style}>
                      <ConceptSheet book={book} project={source} face={face} detail />
                    </div>
                  </div>
                  {slider > 14 && <span className="concept-label">{tr('原稿')}</span>}
                  {slider < 86 && <span className="concept-label alternative">{tr(plan.name)}</span>}
                  <Divider position={slider} slide={slide} />
                </>
              )}
              {(plan.project.skin || source.skin) && (
                <small className="concept-underlay">
                  {tr('展开图显示彩绘图层，UV 底图请在 3D 中查看。')}
                </small>
              )}
            </>
          )}
          {plan && !proof && (
            <span className="concept-label" role="status">
              {trial === 'working' && <Spinner />}
              {tr(compare ? '正在查看原稿' : plan.name)}
            </span>
          )}
          {!proof && trial === 'failed' && plan && (
            <button className="concept-message" type="button" onClick={() => inspect(face)}>
              {tr('3D 加载失败，查看分面图')}
              <ChevronRight size={16} />
            </button>
          )}
        </div>
        <div className="concept-camera" role="group" aria-label={tr('提案视角')}>
          <div className="concept-shots">
            {!proof && (
              <IconButton
                label="前侧视角"
                icon={Rotate3D}
                size={17}
                aria-pressed={view === 'free'}
                onClick={() => look('free')}
              />
            )}
            {faces.map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={key === (proof ? face : view)}
                onClick={() => look(key)}
              >
                {tr(faceNames[key])}
              </button>
            ))}
          </div>
          <div className="concept-select">
            <Select<Face | 'free'>
              label="提案视角"
              value={proof ? face : view}
              onChange={look}
              items={[
                ...(proof ? [] : [['free', '前侧视角'] as const]),
                ...faces.map((f) => [f, faceNames[f]] as const),
              ]}
            />
          </div>
          <div className="concept-zoom">
            <IconButton label="缩小" icon={Minus} size={16} onClick={() => camera.zoom(1 / 1.3)} />
            <IconButton label="适应画面" icon={Maximize} size={15} onClick={reset} />
            <IconButton label="放大" icon={Plus} size={16} onClick={() => camera.zoom(1.3)} />
          </div>
        </div>
        <Cards plans={plans} index={index} side={side} book={book} onChange={choose} />
        {plan ? (
          <Report
            plan={plan}
            face={reviewing}
            book={book}
            expanded={expanded}
            onToggle={() => expand(!expanded)}
            onInspect={inspect}
          />
        ) : (
          <aside className="concept-info loading" aria-busy={!failure}>
            {failure ? (
              <span>
                <AlertTriangle size={16} />
                {tr('整车提案未能生成')}
              </span>
            ) : (
              <span role="status">
                <Spinner />
                {tr('正在生成三款提案')}
              </span>
            )}
          </aside>
        )}
        {failed && (
          <div className="concept-alert" role="alert">
            <AlertTriangle size={17} />
            <span>{tr(failed)}</span>
            {failure ? (
              <button type="button" className="subtle" onClick={retry}>
                {tr('重试')}
              </button>
            ) : (
              <IconButton label="关闭" icon={X} onClick={() => problem('')} />
            )}
          </div>
        )}
      </main>
    </dialog>
  )
}
