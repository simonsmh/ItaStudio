import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GitPullRequest,
  Search,
  X,
} from 'lucide-react'
import { locale, t as tr } from '../i18n'
import { showcases } from '../studio/showcase'
import { faces, faceNames, type Face } from '../studio/types'
import { IconButton } from './Common'
import {
  filterGallery,
  catalog,
  unfiltered,
  type GalleryEntry,
  type GalleryFilter,
  type GalleryKind,
  type GalleryResult,
} from '../studio/galleryIndex'
import { GalleryCover } from './GalleryCover'
import { GalleryDetail } from './GalleryDetail'
import './gallery.css'

export type GalleryView = (id: string, tipIndex?: number) => void
type GalleryProps = {
  initialId?: string
  onView: GalleryView
  onClose: () => void
}

const contributionURL = 'https://github.com/simonsmh/ItaStudio/blob/main/docs/contributing-designs.md'
const kinds: readonly [GalleryKind, string][] = [
  ['all', '全部设计'],
  ['hero', '角色痛车'],
  ['graphic', '图形涂装'],
]
const available = faces.filter((face) =>
  showcases.some((item) => item.tips.some((tip) => tip.face === face)),
)

function Filters({ value, change }: { value: GalleryFilter; change: (filter: GalleryFilter) => void }) {
  const search = useRef<HTMLInputElement>(null)
  const clear = () => {
    change({ ...value, query: '' })
    search.current?.focus()
  }
  return (
    <div className="gallery-filters">
      <div className="gallery-kinds" role="group" aria-label={tr('作品类型')}>
        {kinds.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value.kind === key}
            onClick={() => change({ ...value, kind: key })}
          >
            {tr(label)}
          </button>
        ))}
      </div>
      <label className="gallery-face">
        <span aria-hidden="true">{tr(value.face === 'all' ? '所有部位' : faceNames[value.face])}</span>
        <ChevronDown aria-hidden="true" size={16} />
        <select
          aria-label={tr('按车身部位查找技法')}
          value={value.face}
          onChange={(e) => change({ ...value, face: e.currentTarget.value as Face | 'all' })}
        >
          <option value="all">{tr('所有部位')}</option>
          {available.map((key) => (
            <option key={key} value={key}>
              {tr(faceNames[key])}
            </option>
          ))}
        </select>
      </label>
      <div className="gallery-query">
        <Search size={17} aria-hidden="true" />
        <input
          ref={search}
          type="search"
          spellCheck={false}
          value={value.query}
          aria-label={tr('搜索作品、车型或技法')}
          placeholder={tr('搜索作品、车型或技法')}
          onChange={(e) => change({ ...value, query: e.currentTarget.value })}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && value.query && !e.nativeEvent.isComposing) {
              e.preventDefault()
              clear()
            }
          }}
        />
        {value.query && <IconButton size={16} icon={X} label="清空搜索" onClick={clear} />}
      </div>
    </div>
  )
}

function Colors({ entry }: { entry: GalleryEntry }) {
  return (
    <span className="gallery-colors" aria-hidden="true">
      {entry.work.colors.map((hex, i) => (
        <i key={i} style={{ backgroundColor: hex }} />
      ))}
    </span>
  )
}

type ResultProps = {
  result: GalleryResult
  open: (trigger: HTMLButtonElement) => void
}

function Feature({ result, open, onView }: ResultProps & { onView: GalleryView }) {
  const { entry, matches, contextual } = result
  const { work, name, vehicle, style, description } = entry
  const tip = contextual ? entry.tips[matches[0]] : undefined
  return (
    <article className="gallery-feature" data-work={work.id}>
      <button
        className="gallery-feature-cover"
        type="button"
        data-gallery-entry={work.id}
        onClick={(e) => open(e.currentTarget)}
        aria-label={tr('查看《{0}》的设计拆解', name)}
      >
        <GalleryCover entry={entry} featured />
      </button>
      <div className="gallery-feature-info">
        <h3>{name}</h3>
        <p className="gallery-meta">
          <span>{vehicle}</span>
          <span>{style}</span>
        </p>
        <Colors entry={entry} />
        {tip ? (
          <div className="gallery-hit">
            <strong>{tip.label}</strong>
            <p>{tip.text}</p>
          </div>
        ) : (
          <p className="gallery-description">{description}</p>
        )}
        <div className="gallery-controls">
          <button className="gallery-primary" onClick={(e) => open(e.currentTarget)} type="button">
            <BookOpen size={17} aria-hidden="true" />
            {tr('设计拆解')}
          </button>
          <button
            className="gallery-secondary"
            type="button"
            onClick={() => onView(work.id, tip?.sourceIndex)}
          >
            <Box size={17} aria-hidden="true" />
            {tr(tip ? '在 3D 中定位' : '3D 查看')}
          </button>
        </div>
      </div>
    </article>
  )
}

function Card({ result, open }: ResultProps) {
  const { entry, contextual, matches } = result
  const tip = contextual ? entry.tips[matches[0]] : undefined
  return (
    <li data-work={entry.work.id}>
      <button
        type="button"
        className="gallery-card"
        onClick={(e) => open(e.currentTarget)}
        data-gallery-entry={entry.work.id}
        aria-label={tr('查看《{0}》的设计拆解', entry.name)}
      >
        <GalleryCover entry={entry} />
        <span className="gallery-caption">
          <strong>{entry.name}</strong>
          <Colors entry={entry} />
        </span>
        <span className="gallery-caption-extra">{tip ? tip.label : entry.vehicle}</span>
      </button>
    </li>
  )
}

function Contribution() {
  return (
    <aside className="gallery-contribution">
      <GitPullRequest aria-hidden="true" size={21} />
      <div>
        <h3>{tr('贡献设计')}</h3>
        <p>{tr('在 GitHub 提交可编辑的工程、封面和技法说明。')}</p>
      </div>
      <a href={contributionURL} target="_blank" rel="noopener noreferrer">
        {tr('查看贡献指南')}
        <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </aside>
  )
}

export function Gallery({ initialId, onView, onClose }: GalleryProps) {
  const { language } = useSyncExternalStore(locale.subscribe, locale.current)
  const entries = useMemo(catalog, [language])
  const [filter, setFilter] = useState<GalleryFilter>(unfiltered)
  const [selected, select] = useState(initialId)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const savedScroll = useRef(0)
  const pressedOutside = useRef(false)
  const returnFocus = useRef(false)
  const results = filterGallery(entries, filter)
  const current = results.findIndex(({ entry }) => entry.work.id === selected)
  const selectedWork = results[current]
  const selectedId = selectedWork?.entry.work.id
  const total = results.reduce((total, result) => total + result.matches.length, 0)

  // This small built-in set is under 1 MB. Keep native image handles for
  // this visit so switching filters does not evict already loaded covers on
  // a server without HTTP cache headers. No persistent or project storage.
  useEffect(() => {
    const covers = showcases.map(({ cover }) => {
      const image = new Image()
      image.fetchPriority = 'low'
      image.decoding = 'async'
      image.src = cover
      return image
    })
    return () => covers.forEach((image) => image.removeAttribute('src'))
  }, [])

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => {
      element.close()
      // The original menu item disappears on activation. The outgoing card
      // is still focused during layout cleanup, so let React detach it first.
      // Opening the viewer must not steal focus back into the editor.
      if (returnFocus.current)
        queueMicrotask(() => {
          if (document.activeElement === document.body)
            document.querySelector<HTMLButtonElement>('.file-name')?.focus({ preventScroll: true })
        })
    }
  }, [])

  useLayoutEffect(() => {
    if (selectedId) {
      // Focus after showModal(), including a direct return from the viewer.
      // A filtered tip can be below the fold on a phone. Reveal just enough
      // of the sheet for the reader to see it, preserving the paging controls.
      const target = dialog.current?.querySelector<HTMLButtonElement>('[data-matched] button')
      if (!document.activeElement?.closest('.gallery-turns')) {
        const destination =
          target ?? dialog.current?.querySelector<HTMLHeadingElement>('.gallery-detail h2')
        destination?.focus({ preventScroll: true })
      }
      target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    } else if (list.current) {
      list.current.scrollTop = savedScroll.current
      if (trigger.current?.isConnected) {
        trigger.current.focus({ preventScroll: true })
      } else {
        // Returning from the separate 3D viewer remounts this dialog. When
        // no opener survives, reveal that work instead of losing one's place.
        const source =
          initialId &&
          Array.from(list.current.querySelectorAll<HTMLButtonElement>('[data-gallery-entry]')).find(
            (button) => button.dataset.galleryEntry === initialId,
          )
        if (source) source.focus()
        else heading.current?.focus({ preventScroll: true })
      }
      trigger.current = null
    }
  }, [selectedId, initialId])

  const browse = (next: GalleryFilter) => {
    if (list.current) list.current.scrollTop = 0
    savedScroll.current = 0
    setFilter(next)
  }
  const open = (id: string, button: HTMLButtonElement) => {
    savedScroll.current = list.current?.scrollTop ?? 0
    trigger.current = button
    select(id)
  }
  const dismiss = () => {
    returnFocus.current = true
    onClose()
  }
  const back = () => select(undefined)
  const move = (step: number) => {
    if (current < 0 || results.length < 2) return
    select(results[(current + results.length + step) % results.length].entry.work.id)
  }
  function keys(e: KeyboardEvent<HTMLDialogElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || e.nativeEvent.isComposing) return
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if (selectedWork && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      move(e.key === 'ArrowLeft' ? -1 : 1)
    } else if (!selectedWork && e.key === '/') {
      e.preventDefault()
      dialog.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
    }
  }
  return (
    <dialog
      ref={dialog}
      className="gallery-dialog"
      aria-label={tr('精选展')}
      data-view={selectedWork ? 'detail' : 'browse'}
      onKeyDown={keys}
      onCancel={(e) => {
        e.preventDefault()
        if (selectedWork) back()
        else dismiss()
      }}
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        if (pressedOutside.current && e.target === e.currentTarget) dismiss()
      }}
    >
      <div className="gallery-shell">
        <header className="gallery-top">
          {selectedWork ? (
            <>
              <button className="gallery-back" type="button" onClick={back}>
                <ArrowLeft aria-hidden="true" size={18} />
                {tr('返回精选展')}
              </button>
              <div className="gallery-turns">
                <IconButton
                  label="上一件作品"
                  icon={ChevronLeft}
                  disabled={results.length < 2}
                  onClick={() => move(-1)}
                />
                <span aria-live="polite">
                  {current + 1} / {results.length}
                </span>
                <IconButton
                  label="下一件作品"
                  icon={ChevronRight}
                  disabled={results.length < 2}
                  onClick={() => move(1)}
                />
              </div>
            </>
          ) : (
            <>
              <h2 tabIndex={-1} ref={heading}>
                {tr('精选展')}
              </h2>
              <p role="status" className="gallery-count">
                {tr('{0} 件作品 · {1} 条技法', results.length, total)}
              </p>
              <a
                className="gallery-source"
                href={contributionURL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={tr('在 GitHub 查看贡献指南')}
                title={tr('在 GitHub 查看贡献指南')}
              >
                <GitPullRequest aria-hidden="true" size={16} />
                <span>{tr('贡献设计')}</span>
                <ArrowUpRight aria-hidden="true" size={15} />
              </a>
            </>
          )}
          <IconButton label="关闭精选展" icon={X} onClick={dismiss} />
        </header>
        <div className="gallery-browse" hidden={!!selectedWork}>
          <Filters value={filter} change={browse} />
          <div className="gallery-scroll" ref={list} tabIndex={0} role="region" aria-label={tr('浏览作品')}>
            {results.length ? (
              <>
                <Feature
                  key={results[0].entry.work.id}
                  result={results[0]}
                  open={(button) => open(results[0].entry.work.id, button)}
                  onView={onView}
                />
                {results.length > 1 && (
                  <ul className="gallery-grid">
                    {results.slice(1).map((r) => (
                      <Card
                        key={r.entry.work.id}
                        result={r}
                        open={(button) => open(r.entry.work.id, button)}
                      />
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <div className="gallery-empty">
                <Search size={27} aria-hidden="true" />
                <h3>{tr('没有符合条件的作品')}</h3>
                <button type="button" className="gallery-secondary" onClick={() => browse(unfiltered)}>
                  {tr('重置筛选')}
                </button>
              </div>
            )}
            <Contribution />
          </div>
        </div>
        {selectedWork && (
          <GalleryDetail key={selectedWork.entry.work.id} result={selectedWork} onView={onView} />
        )}
      </div>
    </dialog>
  )
}
