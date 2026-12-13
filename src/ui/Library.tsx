import { t as tr, display } from '../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PanelsTopLeft,
  Check,
  Heart,
  ImagePlus,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { assetName, locale } from '../i18n'
import { editionForHero, editionById, editionPatterns } from '../editions'
import { heroes, patterns, stickers, assetById, gameLabels } from '../data/library'
import { matchMotifs, motifKits } from '../data/motifs'
import { designKit } from '../studio/layout'
import { compact } from '../data/brands'
import { studio } from '../studio/store'
import { importImages } from '../studio/files'
import { type Asset, type State, type Settings, type Scheme, type Layout } from '../studio/types'
import { Head, IconButton, Mark, PatternArt, SearchBox, Segments, Select, Spinner, Toggle } from './Common'
import { viewport, activeHero, autoLayout, openPanel, run, safe, useOutside, useStudio } from './session'
import { FocusPicker } from './FocusPicker'
import { CompositionReview } from './CompositionReview'
import { dropAsset } from './Viewport'
import { DropGuide } from './dropGuide'

type Tab = State['tab']
const tabs: [Tab, string][] = [
  ['characters', '角色立绘'],
  ['stickers', '装饰贴纸'],
  ['uploads', '我的素材'],
]
const allDecor = [...stickers, ...patterns]
const works = Object.keys(gameLabels)
const batch = 36
const searchable = (a: Asset, q: string) => {
  const text = compact(
    [
      a.name,
      assetName(a),
      a.game,
      tr(a.game),
      tr(editionForHero(a.id)?.name ?? ''),
      a.label,
      editionForHero(a.id)?.name,
      a.id,
      gameLabels[a.game],
      a.variant === 'chibi' ? 'Q版 表情' : '',
      a.variant === 'emblem' ? '徽记 阵营' : '',
    ].join(' '),
  )
  return q
    .trim()
    .split(/\s+/)
    .every((k) => text.includes(compact(k)))
}
function Card({ a, selected, favorite }: { a: Asset; selected: boolean; favorite: boolean }) {
  const edition = editionForHero(a.id)
  const drag = useRef<{
    id: number
    x: number
    y: number
    touch: boolean
    time?: number
    target: HTMLButtonElement
    guide?: DropGuide
    cleanup: () => void
  } | null>(null)
  const suppress = useRef(false)
  const cancel = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    clearTimeout(d.time)
    d.cleanup()
    d.guide?.end()
    if (d.target.hasPointerCapture(d.id)) d.target.releasePointerCapture(d.id)
  }
  useEffect(() => cancel, [])
  const activate = (x: number, y: number) => {
    const d = drag.current
    if (!d || d.guide || !viewport.stage) return
    suppress.current = true
    d.guide = new DropGuide(viewport.stage, a, d.touch)
    d.guide.move(x, y)
  }
  const down = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !e.isPrimary || drag.current) return
    suppress.current = false
    const { clientX: x, clientY: y, pointerId: id, currentTarget: target } = e
    const touch = e.pointerType === 'touch'
    target.setPointerCapture(id)
    // Keep ordinary swipes available to scroll the gallery until a long press.
    const take = (event: TouchEvent) => {
      if (drag.current?.guide && event.cancelable) event.preventDefault()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        suppress.current = true
        cancel()
      }
    }
    if (touch) target.addEventListener('touchmove', take, { passive: false })
    window.addEventListener('blur', cancel)
    window.addEventListener('keydown', escape, true)
    const cleanup = () => {
      target.removeEventListener('touchmove', take)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('keydown', escape, true)
    }
    drag.current = {
      id,
      x,
      y,
      touch,
      target,
      cleanup,
      time: touch ? window.setTimeout(() => activate(x, y), 310) : undefined,
    }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (!d.guide) {
      const distance = Math.hypot(e.clientX - d.x, e.clientY - d.y)
      if (d.touch) {
        if (distance > 7) {
          suppress.current = true
          cancel()
        }
      } else if (distance > 4) activate(e.clientX, e.clientY)
      return
    }
    d.guide.move(e.clientX, e.clientY)
  }
  const up = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (d.guide) {
      e.preventDefault()
      if (d.guide.overCanvas(e.clientX, e.clientY)) dropAsset(a.id, e.clientX, e.clientY)
    }
    cancel()
  }
  const choose = (e: React.MouseEvent) => {
    if (suppress.current && e.detail !== 0) {
      suppress.current = false
      return
    }
    safe(() => {
      if (a.type !== 'skin') {
        studio.choose(a.id)
        return
      }
      const p = studio.project
      if (a.uvCarId && a.uvCarId !== p.carId) throw Error('这张贴图属于其他车型，请先切回对应车辆')
      const split = p.skin?.carId === p.carId && p.skin.side
      const face = studio.state.face
      studio.ui({
        dialog: 'import',
        panel: 'paint',
        uvExisting: a.id,
        uvPreset: a.uvLayout ?? 'native',
        uvTarget: split ? (face === 'right' || face === 'left' ? face : split) : undefined,
      })
    })
  }
  return (
    <article className={'asset-card ' + a.type + (selected ? ' selected' : '')}>
      <button
        className="asset-tile"
        title={
          edition
            ? tr(edition.name) + ' · ' + tr('点选套用整车，拖动单独贴图')
            : a.type === 'pattern'
              ? assetName(a)
              : assetName(a) + ' · ' + a.width + ' × ' + a.height + ' px'
        }
        aria-label={assetName(a) + ' · ' + tr(a.game)}
        aria-pressed={selected}
        draggable={false}
        onClick={choose}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {a.type === 'pattern' ? (
          <PatternArt asset={a} />
        ) : (
          <img
            alt=""
            className={edition ? 'edition-thumb' : undefined}
            data-character={edition ? a.id : undefined}
            src={a.thumb}
            loading="lazy"
            draggable={false}
            decoding="async"
          />
        )}
        <span className="tile-name">
          <strong>{assetName(a)}</strong>
          <small>
            {tr(a.game)}
            {a.type === 'sticker' && Math.max(a.width, a.height) < 400 ? tr(' · 小图') : ''}
          </small>
        </span>
        {selected && <Mark />}
      </button>
      <button
        className={'heart' + (favorite ? ' favorite' : '')}
        aria-pressed={favorite}
        aria-label={tr(favorite ? '取消收藏{0}' : '收藏{0}', assetName(a))}
        onClick={() => studio.toggleFavorite(a.id)}
      >
        <Heart fill={favorite ? 'currentColor' : 'none'} />
      </button>
      {edition && (
        <button
          className="edition-swatch"
          aria-label={tr('预览{0}整车方案', assetName(a))}
          title={tr('预览「') + tr(edition.name) + tr('」整车方案')}
          onClick={() => studio.ui({ dialog: 'presets', presetEntry: edition.id })}
        >
          {[edition.paint.primary, edition.paint.accent, edition.paint.line].map((color, i) => (
            <i key={i} style={{ backgroundColor: color }} />
          ))}
        </button>
      )}
      {(a.type === 'custom' || a.type === 'skin') && (
        <IconButton
          icon={Trash2}
          className="remove-asset"
          size={15}
          label={tr('删除{0}', assetName(a))}
          onClick={() => safe(() => studio.removeAsset(a.id))}
        />
      )}
    </article>
  )
}
export function Library() {
  const { tab, project, favorites, selection } = useStudio()
  const [search, setSearch] = useState('')
  const [work, setWork] = useState('')
  const [favoritesOnly, setFav] = useState(false)
  const [group, setGroup] = useState('')
  const [count, setCount] = useState(batch)
  const [filters, setFilters] = useState(false)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const filter = useOutside<HTMLDivElement>(filters, () => setFilters(false))
  const list = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLDivElement>(null)
  const mainId = studio.mainImage()?.assetId || project.hero
  const suggested = useMemo(() => {
    const main = assetById(mainId, project)
    if (!main) return []
    const edition = editionForHero(main.id)
    if (edition) return editionPatterns.filter((part) => part.id.startsWith(edition.id + '-'))
    const match = matchMotifs(main)
    return [match.pattern, ...match.stickers].map((id) => assetById(id)).filter((a): a is Asset => !!a)
  }, [mainId, project.uploads])
  const data = tab === 'characters' ? heroes : tab === 'stickers' ? allDecor : project.uploads
  const choices = tab === 'characters' ? works : [...new Set(data.map((a) => a.game))]
  const groups =
    tab === 'stickers'
      ? [
          ['matched', '主图搭配'],
          ['chibi', 'Q 版表情'],
          ['emblem', '阵营徽记'],
          ['pattern', '可调色图案'],
          ['art', '原创车贴'],
        ]
      : []
  const items = useMemo(
    () =>
      (group === 'matched' ? suggested : data).filter(
        (a) =>
          (!group ||
            group === 'matched' ||
            (group === 'art'
              ? a.id.startsWith('ita-') && a.type === 'sticker'
              : group === a.type ||
                group === a.variant ||
                (group === 'chibi' && a.id.endsWith('-chibi')))) &&
          (!work || a.game === work) &&
          (!favoritesOnly || favorites.includes(a.id)) &&
          (!search || searchable(a, search)),
      ),
    [data, suggested, group, work, search, favoritesOnly, favorites, locale.current().language],
  )
  const change = (tab: Tab) => {
    setSearch('')
    setWork('')
    setGroup('')
    setFav(false)
    setFilters(false)
    studio.ui({ tab })
  }
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
    setCount(batch)
  }, [search, tab, work, favoritesOnly, group])
  useEffect(() => {
    if (!list.current || !more.current || count >= items.length) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setCount((n) => n + batch)
      },
      { root: list.current, rootMargin: '240px' },
    )
    observer.observe(more.current)
    return () => observer.disconnect()
  }, [items, count])
  const start = () => {
    setBusy(true)
    void run(() => autoLayout(project.settings)).finally(() => setBusy(false))
  }
  const selectedAsset = studio.selected?.assetId
  const empty = tab === 'uploads' && !data.length
  return (
    <>
      <div className="library-tabs" role="tablist" aria-label={tr('素材分类')}>
        {tabs.map(([v, label]) => (
          <button role="tab" aria-selected={tab === v} key={v} onClick={() => change(v)}>
            {tr(label)}
          </button>
        ))}
      </div>
      <SearchBox
        value={search}
        onChange={setSearch}
        placeholder={
          tab === 'characters'
            ? tr('搜索角色或作品')
            : tab === 'stickers'
              ? tr('搜索贴纸或图形')
              : tr('搜索我的素材')
        }
      >
        <div ref={filter} className="filter">
          <IconButton
            label="筛选素材"
            icon={SlidersHorizontal}
            size={23}
            className={work || favoritesOnly || group ? 'filtering' : ''}
            aria-expanded={filters}
            onClick={() => setFilters(!filters)}
          />
          {filters && (
            <div className="glass menu filter-menu">
              <Toggle checked={favoritesOnly} label="只看收藏" icon={Heart} onChange={setFav} />
              {groups.map(([k, label]) => (
                <button
                  key={k}
                  className={k === group ? 'chosen' : ''}
                  onClick={() => {
                    setGroup(group === k ? '' : k)
                    setWork('')
                    setFilters(false)
                  }}
                >
                  {tr(label)}
                  {k === group && <Check size={16} />}
                </button>
              ))}
              {tab !== 'uploads' &&
                ['', ...choices].map((q) => (
                  <button
                    key={q}
                    className={!group && q === work ? 'chosen' : ''}
                    onClick={() => {
                      setWork(q)
                      setGroup('')
                      setFilters(false)
                    }}
                  >
                    {tr(q) || (tab === 'characters' ? tr('全部作品') : tr('全部类别'))}
                    {!group && q === work ? (
                      <Check size={16} />
                    ) : (
                      <small>{q ? data.filter((a) => a.game === q).length : data.length}</small>
                    )}
                  </button>
                ))}
            </div>
          )}
        </div>
      </SearchBox>
      {(work || favoritesOnly || group || search) && (
        <div className="active-filter">
          <span>
            {tr(
              [favoritesOnly ? '已收藏' : '', work, groups.find(([k]) => k === group)?.[1]]
                .filter(Boolean)
                .join(' · '),
            ) || tr('搜索结果')}
          </span>
          <small>
            {items.length} {tr('项')}
          </small>
          <IconButton label="重置筛选" icon={X} size={15} onClick={() => change(tab)} />
        </div>
      )}
      {tab === 'stickers' && !group && !work && !search && !favoritesOnly && (
        <div className="decor-quick">
          {groups.map(([k, label]) => (
            <button key={k} onClick={() => setGroup(k)}>
              {tr(label)}
            </button>
          ))}
        </div>
      )}
      <div
        className={'asset-grid' + (drag ? ' file-over' : '')}
        ref={list}
        role="tabpanel"
        aria-label={display(tabs.find((t) => t[0] === tab)?.[1])}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDrag(true)
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
        }}
        onDrop={(e) => {
          setDrag(false)
          if (e.dataTransfer.files.length) {
            e.preventDefault()
            const files = Array.from(e.dataTransfer.files)
            change('uploads')
            void run(() => importImages(files))
          }
        }}
      >
        {items.slice(0, count).map((a) => (
          <Card
            key={a.id}
            a={a}
            favorite={favorites.includes(a.id)}
            selected={
              a.type === 'hero'
                ? mainId === a.id
                : a.type === 'skin'
                  ? (project.skin?.assetId === a.id || project.skin?.oppositeId === a.id) &&
                    project.skin.carId === project.carId
                  : (!!selection && selectedAsset === a.id) || a.id === mainId
            }
          />
        ))}
        {count < items.length && (
          <div ref={more} className="catalog-next">
            <button onClick={() => setCount((n) => n + batch)}>
              {tr('继续加载 ·')} {items.length - count}
            </button>
          </div>
        )}
        {!items.length &&
          (empty ? (
            <button className="drop-zone" onClick={() => studio.ui({ dialog: 'import' })}>
              <ImagePlus />
              <strong>{tr('导入你的素材')}</strong>
              <span>
                {tr('把透明 PNG 拖到车身')}
                <br />
                {tr('或拖到这里加入素材库')}
              </span>
            </button>
          ) : (
            <div className="empty">
              <SearchX />
              <strong>{tr('没有匹配的素材')}</strong>
              <button onClick={() => change(tab)}>{tr('清除筛选')}</button>
            </div>
          ))}
      </div>
      <div className="split primary library-arrange">
        <button disabled={busy} onClick={start}>
          {busy ? <Spinner /> : <Sparkles />}
          {tr('智能布局')}
        </button>
        <button
          type="button"
          className="arrange-ideas"
          title={tr('整车提案')}
          aria-label={tr('整车提案')}
          disabled={busy}
          onClick={() =>
            studio.ui({
              dialog: 'concepts',
              conceptAsset: activeHero().id,
              conceptFace: studio.state.face === 'right' ? 'right' : 'left',
            })
          }
        >
          <PanelsTopLeft size={17} />
          {tr('三套提案')}
        </button>
        <IconButton label="智能布局设置" icon={SlidersHorizontal} onClick={() => openPanel('auto')} />
      </div>
    </>
  )
}
const modes: [Layout, string][] = [
  ['sprint', '疾速'],
  ['flow', '流线'],
  ['clean', '极简'],
]
export const schemesText: [Scheme, string][] = [
  ['contrast', '对比色'],
  ['analogous', '相近色'],
]
export function AutoPanel() {
  const { project, face } = useStudio()
  const [settings, set] = useState<Settings>(project.settings)
  const [id, setId] = useState(() => activeHero().id)
  const [side, choose] = useState<'left' | 'right'>(face === 'right' ? 'right' : 'left')
  const [busy, wait] = useState(false)
  const [search, find] = useState('')
  const a = assetById(id, project) || heroes[0]
  const match = matchMotifs(a)
  const kit = designKit(a, { kit: settings.kit ?? 'auto' })
  const feature = editionForHero(id)
  const curated = feature && feature === editionById(settings.edition)
  const patch = (patch: Partial<Settings>) => set({ ...settings, edition: undefined, ...patch })
  const options = project.uploads
    .filter((a) => a.type === 'custom')
    .concat(heroes)
    .filter((asset) => !search || asset.id === a.id || searchable(asset, search))
    .map((a) => [a.id, assetName(a) + ' · ' + tr(a.game)] as const)
  return (
    <>
      <div className="sections">
        <CompositionReview />
        <section>
          <Head
            extra={
              <button className="subtle preset-link" onClick={() => studio.ui({ dialog: 'presets' })}>
                {tr('整车方案库')}
              </button>
            }
          >
            {tr('主图')}
          </Head>
          <SearchBox value={search} onChange={find} placeholder={tr('搜索主图或作品')} />
          <div className="main-asset">
            <img src={a.thumb} alt="" />
            <Select
              value={a.id}
              onChange={(id) => {
                setId(id)
                patch({})
              }}
              items={options}
              label="选择主图"
            />
          </div>
          <FocusPicker key={a.id} asset={a} />
          <Head>{tr('起始面')}</Head>
          <Segments
            label="起始面"
            items={[
              ['left', '左侧'],
              ['right', '右侧'],
            ]}
            value={side}
            onChange={choose}
          />
          <Head>{tr('布局风格')}</Head>
          <div className="layout-modes">
            {modes.map(([key, label]) => (
              <button
                key={key}
                className={settings.mode === key ? 'chosen' : ''}
                onClick={() => patch({ mode: key, ...(key === 'clean' ? { kitColors: false } : {}) })}
              >
                <span className={'mini-wrap ' + key}>
                  <img src={a.thumb} alt="" />
                  <i />
                  <i />
                  <i />
                </span>
                {tr(label)}
              </button>
            ))}
          </div>
        </section>
        <section>
          <Toggle
            label="从主图提取配色"
            checked={settings.recolor && !settings.kitColors}
            onChange={(recolor) => patch({ recolor, kitColors: false })}
          />
          {settings.recolor && !settings.kitColors && (
            <Segments
              label="配色策略"
              value={settings.scheme}
              items={schemesText}
              onChange={(scheme) => patch({ scheme })}
            />
          )}
          <Toggle
            label="自动装饰"
            caption="搭配标题、图形和点缀贴纸"
            checked={settings.decoration}
            onChange={(decoration) => patch({ decoration, kitColors: decoration && settings.kitColors })}
          />
          {settings.decoration && settings.mode !== 'clean' && (
            <div className="kit-box">
              <Select
                label="选择装饰套装"
                value={curated ? feature.id : (settings.kit ?? 'auto')}
                onChange={(kit) =>
                  feature && kit === feature.id
                    ? patch({
                        kit: 'auto',
                        edition: feature.id,
                        mode: 'sprint',
                        kitColors: true,
                        mirror: true,
                        recolor: false,
                        avoid: true,
                      })
                    : patch({ kit, kitColors: kit === 'classic' ? false : settings.kitColors })
                }
                items={[
                  ...(feature ? [[feature.id, '专属整车 · ' + feature.name] as const] : []),
                  ['auto', '角色推荐 · ' + match.name],
                  ['classic', '经典花饰'],
                  ...motifKits.map((k) => [k.id, k.name] as const),
                ]}
              />
              {curated && (
                <button
                  className="kit-edition"
                  onClick={() => studio.ui({ dialog: 'presets', presetEntry: feature.id })}
                >
                  <img src={'./presets/' + feature.id + '.webp?v=140'} alt="" />
                  <span>{tr('预览整车方案')}</span>
                </button>
              )}
              {!curated && kit && (
                <>
                  <div className="kit-preview">
                    {kit.stickers
                      .map((id) => assetById(id))
                      .map(
                        (item) =>
                          item && (
                            <img key={item.id} title={tr(item.name)} alt={tr(item.name)} src={item.thumb} />
                          ),
                      )}
                    <span>
                      {kit.palette.map((c) => (
                        <i key={c} style={{ background: c }} />
                      ))}
                    </span>
                  </div>
                  <Toggle
                    label="使用套装配色"
                    checked={!!settings.kitColors}
                    onChange={(kitColors) => patch({ kitColors, recolor: false })}
                  />
                </>
              )}
            </div>
          )}
          <Toggle
            label="避开已有图案"
            caption="减少主图和标题与手动贴纸的重叠"
            checked={settings.avoid}
            onChange={(avoid) => patch({ avoid })}
          />
          <Toggle
            label="同步镜像到另一侧"
            caption="保持文字正读"
            checked={settings.mirror}
            onChange={(mirror) => patch({ mirror })}
          />
        </section>
        <p className="hint">
          {tr('应用后会重新排列自动生成的图层，保留手动添加和锁定的图层。')}
          {!settings.mirror && tr('另一侧的图层保持原样。')}
        </p>
      </div>
      <div className="arrange-actions">
        <button
          type="button"
          className="subtle panel-action"
          disabled={busy}
          onClick={() => studio.ui({ dialog: 'concepts', conceptAsset: a.id, conceptFace: side })}
        >
          <PanelsTopLeft size={17} />
          {tr('整车提案')}
        </button>
        <button
          className="primary panel-action"
          disabled={busy}
          onClick={() => {
            wait(true)
            void run(async () => {
              await autoLayout(settings, a, side)
              openPanel('library')
            }).finally(() => wait(false))
          }}
        >
          {busy ? <Spinner /> : <Sparkles />}
          {tr('应用布局')}
        </button>
      </div>
    </>
  )
}
