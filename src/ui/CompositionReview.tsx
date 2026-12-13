import { useEffect, useRef, useState } from 'react'
import { ChevronRight, LocateFixed, ScanLine, WandSparkles } from 'lucide-react'
import { t as tr } from '../i18n'
import { studio } from '../studio/store'
import { faceNames, type Project } from '../studio/types'
import type { evaluateComposition } from '../studio/composition'
import { safe, useStudio, viewport } from './session'
import { Spinner } from './Common'
import './compositionReview.css'

type Report = ReturnType<typeof evaluateComposition>
type Audit = { source: Project; read: Report; proposed: Project; next: Report; changes: number }
export function CompositionReview() {
  const { project } = useStudio()
  const [result, show] = useState<Audit>()
  const [busy, wait] = useState(false)
  const [more, expand] = useState(false)
  const pending = useRef<AbortController>(null)
  useEffect(() => {
    wait(false)
    expand(false)
    return () => {
      pending.current?.abort()
    }
  }, [project])
  const report = result?.source === project ? result : undefined
  async function inspect() {
    pending.current?.abort()
    const c = (pending.current = new AbortController())
    wait(true)
    try {
      const [{ prepareComposition }, { evaluateComposition, improveComposition }] = await Promise.all([
        import('../studio/proposals'),
        import('../studio/composition'),
      ])
      await prepareComposition(project, c.signal)
      if (studio.project !== project || studio.drafting) return
      const read = evaluateComposition(project)
      const proposed = improveComposition(project)
      const changes = proposed.layers.filter((l, i) => l !== project.layers[i]).length
      const next = changes ? evaluateComposition(proposed) : read
      show({ source: project, read, proposed, next, changes })
    } catch (e) {
      if (!c.signal.aborted) studio.warn(e)
    } finally {
      if (!c.signal.aborted) wait(false)
    }
  }
  function commit() {
    if (!report || studio.project !== report.source || studio.drafting || !report.changes) return
    studio.change({ layers: report.proposed.layers })
    const source = studio.project
    show({ source, read: report.next, next: report.next, proposed: source, changes: 0 })
    studio.notify(tr('已优化 {0} 个自动图层，可撤销', report.changes))
  }
  function locate(issue: Report['issues'][number]) {
    if (studio.project !== project) return
    const l = studio.layer(issue.layerId)
    studio.select(l.id)
    viewport.stage?.focusLayer(
      {
        ...l,
        x: issue.at[0],
        y: issue.at[1],
        width: Math.min(0.36, Math.max(0.22, l.width)),
        ratio: 1.8,
        rotation: 0,
      },
      false,
    )
  }
  const issues = report?.read.issues ?? []
  return (
    <div className="composition-review">
      <button
        type="button"
        className="subtle wide review-current"
        onClick={inspect}
        disabled={busy || !project.layers.length}
      >
        {busy ? <Spinner /> : <ScanLine size={16} />}
        {tr('检查当前构图')}
        {report && (
          <b>
            {report.read.score}
            <small>/100</small>
          </b>
        )}
      </button>
      {report && (
        <div className="composition-body">
          <div className="composition-bars">
            {(
              [
                ['构图', report.read.details.placement],
                ['可读性', report.read.details.legibility],
                ['覆盖度', report.read.details.coverage],
              ] as const
            ).map(([label, value]) => (
              <span key={label}>
                {tr(label)}
                <strong>{value}</strong>
              </span>
            ))}
          </div>
          <p role="status">{tr(issues.length ? '{0} 项待复核' : '未发现风险', issues.length)}</p>
          {(more ? issues : issues.slice(0, 3)).map((issue, i) => (
            <button
              className="composition-jump"
              type="button"
              key={i}
              onClick={() => safe(() => locate(issue))}
            >
              <LocateFixed size={15} />
              <span>
                <small>
                  {tr(faceNames[issue.face])} · {tr('图层')}{' '}
                  {1 + project.layers.findIndex((l) => l.id === issue.layerId)}
                </small>
                {tr(issue.message)}
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
          {issues.length > 3 && (
            <button className="composition-more" type="button" onClick={() => expand(!more)}>
              {tr(more ? '收起' : '查看全部')}
            </button>
          )}
          {report.read.warnings
            .filter((message) => !issues.some((i) => i.message === message))
            .map((message) => (
              <p key={message}>{tr(message)}</p>
            ))}
          {report.changes > 0 && (
            <>
              <p>{tr('仅调整未手动修改的自动图层，保留锁定和编组。')}</p>
              <button type="button" className="subtle wide composition-fix" onClick={() => safe(commit)}>
                <WandSparkles size={15} />
                {tr('优化 {0} 层', report.changes)}{' '}
                <b>
                  {report.read.score} → {report.next.score}
                </b>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
