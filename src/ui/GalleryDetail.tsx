import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { Box, Check, ChevronRight, Link as LinkIcon, X } from 'lucide-react'
import { t as tr } from '../i18n'
import { showcaseLink } from '../studio/showcaseLink'
import { IconButton } from './Common'
import { GalleryCover } from './GalleryCover'
import type { GalleryView } from './Gallery'
import type { GalleryResult } from '../studio/galleryIndex'

type Feedback = { manual: boolean; value: string; notice: string }

// A modal sits above ordinary workspace notices. Keep feedback here, including
// a selectable text fallback when clipboard access isn't available.
function useCopy() {
  const [feedback, show] = useState<Feedback>()
  const focus = useRef<HTMLButtonElement | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const revision = useRef(0)
  const timer = useRef<number>(undefined)
  useLayoutEffect(
    () => () => {
      revision.current++
      window.clearTimeout(timer.current)
    },
    [],
  )
  useLayoutEffect(() => {
    if (feedback?.manual) {
      input.current?.focus()
      input.current?.select()
    }
  }, [feedback])
  const copy = async (e: MouseEvent<HTMLButtonElement>, value: string, notice: string) => {
    const token = ++revision.current
    window.clearTimeout(timer.current)
    focus.current = e.currentTarget
    try {
      await navigator.clipboard.writeText(value)
      if (token !== revision.current) return
      show({ manual: false, value, notice })
      timer.current = window.setTimeout(() => show(undefined), 2200)
    } catch {
      if (token === revision.current) show({ manual: true, value, notice: tr('请选中文字后手动复制') })
    }
  }
  const dismiss = () => {
    show(undefined)
    focus.current?.focus({ preventScroll: true })
  }
  const response = (
    <div className="gallery-response" role="status" aria-live="polite">
      {feedback?.manual ? (
        <div
          className="gallery-manual"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              dismiss()
            }
          }}
        >
          <label>
            {feedback.notice}
            <input value={feedback.value} readOnly ref={input} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <IconButton label="关闭" icon={X} size={17} onClick={dismiss} />
        </div>
      ) : feedback ? (
        <span>
          <Check size={16} aria-hidden="true" />
          {feedback.notice}
        </span>
      ) : null}
    </div>
  )
  return { copy, response }
}

export function GalleryDetail({ result, onView }: { result: GalleryResult; onView: GalleryView }) {
  const { entry, matches, contextual } = result
  const { work, vehicle, style, name, description, tips } = entry
  const { copy, response } = useCopy()
  const view = () => onView(work.id)
  const viewTitle = tr('在 3D 中查看《{0}》', name)
  return (
    <div className="gallery-detail" data-showcase={work.id}>
      <div className="gallery-scroll">
        <article className="gallery-study">
          <div className="gallery-about">
            <button
              type="button"
              className="gallery-detail-cover"
              title={viewTitle}
              aria-label={viewTitle}
              onClick={view}
            >
              <GalleryCover entry={entry} featured />
            </button>
            <h2 tabIndex={-1}>{name}</h2>
            <p className="gallery-meta">
              <span>{vehicle}</span>
              <span>{style}</span>
            </p>
            <p className="gallery-description">{description}</p>
            <div className="gallery-palette" role="group" aria-label={tr('作品配色')}>
              {work.colors.map((color, i) => {
                const hex = color.toUpperCase()
                const label = tr('复制色值 {0}', hex)
                return (
                  <button
                    type="button"
                    key={i}
                    aria-label={label}
                    title={label}
                    onClick={(e) => void copy(e, hex, tr('已复制色值 {0}', hex))}
                  >
                    <i style={{ backgroundColor: hex }} aria-hidden="true" />
                    <span>{hex}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <section className="gallery-methods" aria-labelledby="gallery-tip-title">
            <h3 id="gallery-tip-title">{tr('设计技法')}</h3>
            <p>{tr('选择一项，在 3D 中查看对应图层。')}</p>
            <ol>
              {tips.map(({ title, text, label, faceName, sourceIndex }) => {
                const active = contextual && matches.includes(sourceIndex)
                const jump = tr('在 3D 中查看{0}的{1}', faceName, title)
                const tipId = 'gallery-tip-' + sourceIndex
                return (
                  <li key={sourceIndex} data-matched={active || undefined}>
                    <button
                      type="button"
                      data-tip={sourceIndex}
                      aria-label={jump}
                      aria-describedby={tipId}
                      onClick={() => onView(work.id, sourceIndex)}
                    >
                      <span className="gallery-number" aria-hidden="true">
                        {String(sourceIndex + 1).padStart(2, '0')}
                      </span>
                      <span className="gallery-tip">
                        <span>
                          <strong>{title}</strong>
                          {label !== title && <small>{faceName}</small>}
                        </span>
                        <span id={tipId}>{text}</span>
                      </span>
                      <ChevronRight size={17} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        </article>
      </div>
      <div className="gallery-dock">
        {response}
        <button
          className="gallery-secondary"
          type="button"
          onClick={(e) => void copy(e, showcaseLink(document.baseURI, work.id), tr('已复制作品链接'))}
        >
          <LinkIcon size={16} aria-hidden="true" />
          {tr('复制作品链接')}
        </button>
        <button className="gallery-primary" type="button" onClick={view}>
          <Box size={17} aria-hidden="true" />
          {tr('3D 查看整车')}
        </button>
      </div>
    </div>
  )
}
