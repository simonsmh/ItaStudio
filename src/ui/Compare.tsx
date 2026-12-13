import { t as tr, display } from '../i18n'
import { useEffect, useState } from 'react'
import { Check, ChevronsLeftRight, ZoomIn, ZoomOut } from 'lucide-react'
import { finishNames, finishes, type Finish } from '../studio/types'
import { studio } from '../studio/store'
import { IconButton, Spinner, Segments } from './Common'
import { useStudio, viewport } from './session'

type Frames = Partial<Record<Finish, string>>

export function CompareDialog() {
  const { project } = useStudio()
  const left = project.paint.finish
  const choices = finishes.filter((f) => f !== left).reverse()
  const first = left === 'gloss' ? 'matte' : 'gloss'
  const [other, select] = useState<Finish>(first)
  const right = other === left ? first : other
  const [images, show] = useState<Frames>({})
  const [status, progress] = useState('')
  const [error, warn] = useState('')
  const [divider, slide] = useState(50)
  const [zoom, inspect] = useState(false)
  const [serial, retry] = useState(0)
  useEffect(() => {
    const stage = viewport.stage
    const controller = new AbortController()
    const frames: Frames = {}
    const order = [left, first, ...finishes.filter((f) => f !== left && f !== first)] as Finish[]
    warn('')
    show({})
    progress('正在渲染' + finishNames[left] + ' · 1 / 3')
    const capture = async () => {
      if (!stage) throw Error('画面尚未载入')
      await stage.compareFinishes(
        project,
        order,
        (finish, frame) => {
          frames[finish] = URL.createObjectURL(frame)
          show({ ...frames })
          const index = Object.keys(frames).length
          if (index < order.length)
            progress('正在渲染' + finishNames[order[index]] + ' · ' + (index + 1) + ' / 3')
        },
        controller.signal,
      )
    }
    void capture()
      .catch((e) => {
        if (!controller.signal.aborted) warn(e instanceof Error ? e.message : '渲染失败，请重试')
      })
      .finally(() => {
        if (!controller.signal.aborted) progress('')
      })
    return () => {
      controller.abort()
      Object.values(frames).forEach((url) => URL.revokeObjectURL(url))
    }
  }, [project, serial, left, first])
  const valid = !!(images[left] && images[right])
  const apply = () => {
    if (!valid || status || studio.project !== project) return
    studio.paint({ finish: right })
    studio.ui({ dialog: null })
    studio.notify(tr('已应用{0}漆面', tr(finishNames[right])))
  }
  return (
    <>
      <div className={'split-view' + (zoom ? ' enlarged' : '')} aria-busy={!!status}>
        {images[left] && (
          <img
            className="finish-original"
            alt={tr('当前') + display(finishNames[left])}
            src={images[left]}
            draggable={false}
          />
        )}
        {valid && (
          <>
            <div className="finish-other" style={{ clipPath: 'inset(0 0 0 ' + divider + '%)' }}>
              <img alt={tr('备选') + display(finishNames[right])} src={images[right]} draggable={false} />
            </div>
            <span className="finish-rule" style={{ left: divider + '%' }}>
              <i>
                <ChevronsLeftRight size={21} />
              </i>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="0.1"
              value={divider}
              aria-label={tr('漆面对比分界线')}
              aria-valuetext={
                finishNames[left] +
                ' ' +
                Math.round(divider) +
                '%，' +
                finishNames[right] +
                ' ' +
                Math.round(100 - divider) +
                '%'
              }
              onChange={(e) => slide(+e.currentTarget.value)}
            />
            {divider > 13 && <span className="finish-label current">{display(finishNames[left])}</span>}
            {divider < 87 && (
              <span className="finish-label alternative">{display(finishNames[right])}</span>
            )}
          </>
        )}
        {!valid && !!status && (
          <span className="split-wait" role="status">
            <Spinner />
            {tr(status)}
          </span>
        )}
        {valid && (
          <IconButton
            className="finish-loupe"
            label={zoom ? '查看全车' : '放大漆面'}
            icon={zoom ? ZoomOut : ZoomIn}
            onClick={() => inspect(!zoom)}
          />
        )}
      </div>
      {error ? (
        <div className="finish-actions">
          <span role="alert" className="error-message">
            {tr(error)}
          </span>
          <button className="subtle" onClick={() => retry(serial + 1)}>
            {tr('重试')}
          </button>
        </div>
      ) : (
        <div className="finish-actions">
          <p className="hint" aria-live="polite">
            {tr(status) || tr('拖动分界线对比，左侧为当前') + display(finishNames[left]) + tr('。')}
          </p>
          <Segments
            label="右侧漆面"
            value={right}
            items={choices.map((f) => [f, finishNames[f]] as const)}
            onChange={select}
          />
          <button className="primary" disabled={!valid || !!status} onClick={apply}>
            <Check size={16} />
            {tr('应用')}
            {display(finishNames[right])}
          </button>
        </div>
      )}
    </>
  )
}
