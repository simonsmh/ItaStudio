import { assetName, locale, t as tr, display } from '../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Link2,
  Paintbrush,
  Plus,
  RefreshCcw,
  SearchX,
} from 'lucide-react'
import { editionForHero } from '../editions'
import { heroes, assetById, carById } from '../data/library'
import { matchMotifs, motifKits } from '../data/motifs'
import { clearUnused, renderPrint } from '../engine/print'
import { home } from '../engine/stage'
import {
  colorwayFile,
  colorwayNames,
  colorways,
  prepareColorwaySet,
  type Colorway,
} from '../studio/colorways'
import { saveBlob } from '../studio/files'
import { inspectLayer } from '../studio/inspection'
import { paletteLink } from '../studio/paletteLink'
import type { PresetTarget } from '../studio/presets'
import { studio } from '../studio/store'
import type { Asset, Project } from '../studio/types'
import { IconButton, SearchBox, Segments, Select, Spinner } from './Common'
import { activeHero, go, useStudio } from './session'
import './colorways.css'

const normalize = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[·\s\-/:：]+/g, '')
const games = Array.from(new Set(heroes.map((a) => a.game)))
const perPage = 24
const fields = ['base', 'primary', 'accent', 'line'] as const
const captions = ['底漆', '主色', '辅色', '描线']
function catalog() {
  return heroes.map((asset) => {
    const kit = matchMotifs(asset)
    const featured = editionForHero(asset.id)
    const names = [
      asset.id,
      asset.label,
      asset.name,
      assetName(asset),
      tr(asset.game),
      tr(kit.name),
      tr(featured?.name ?? ''),
      asset.game,
      kit.name,
      featured?.name,
      ...kit.stickers.map((id) => assetById(id)?.name),
    ]
    return { asset, kit: featured ? { ...kit, name: featured.name } : kit, key: normalize(names.join(' ')) }
  })
}
type Candidate = { design: Project; preview: string }
type Result = {
  source: Project
  asset: Asset
  target: PresetTarget
  samples?: Record<Colorway, Candidate>
  error?: string
}
function useSamples(source: Project, asset: Asset | undefined, target: PresetTarget, retry: number) {
  const [result, setResult] = useState<Result>()
  useEffect(() => {
    if (!asset) return
    const handler = new AbortController()
    const { signal } = handler
    const render = async () => {
      try {
        const designs = await prepareColorwaySet(source, asset.id, target, signal)
        signal.throwIfAborted()
        // Work from one placement. Keep the editor canvas and its active prints intact.
        const sheet = document.createElement('canvas')
        const samples = {} as Record<Colorway, Candidate>
        for (const key of colorways) {
          const design = designs[key]
          const preview = renderPrint(design, 'left', 1536, true, sheet).toDataURL('image/webp', 0.93)
          if (preview === 'data:,') throw Error('无法生成色样，请检查浏览器可用内存')
          samples[key] = { design, preview }
        }
        sheet.width = sheet.height = 1
        setResult({ source, asset, target, samples })
        clearUnused({ ...source, layers: [...source.layers, ...designs.theme.layers] })
      } catch (e) {
        if (!signal.aborted)
          setResult({ source, asset, target, error: e instanceof Error ? e.message : '未能加载色样' })
      }
    }
    setResult(undefined)
    // Rapid keyboard search shouldn't start a full-resolution fetch with every keystroke.
    const timer = window.setTimeout(() => void render(), 110)
    return () => {
      window.clearTimeout(timer)
      handler.abort()
    }
  }, [source, asset, target, retry])
  return result?.source === source && result.asset === asset && result.target === target
    ? result
    : undefined
}

export function ColorwayDialog() {
  const { project, paletteEntry } = useStudio()
  const data = useMemo(catalog, [locale.current().language])
  const [id, choose] = useState(() => paletteEntry?.id || activeHero().id)
  const [variant, select] = useState<Colorway>(paletteEntry?.variant || 'theme')
  const [target, setTarget] = useState<PresetTarget>(paletteEntry ? 'design' : 'wrap')
  const [search, find] = useState('')
  const [game, setGame] = useState('')
  const [theme, setTheme] = useState('')
  const [retry, reload] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const [shared, setShared] = useState<{ url: string; copied: boolean }>()
  const choices = useMemo(() => {
    const terms = search.trim().split(/\s+/).map(normalize)
    return data.filter(
      (r) =>
        (!game || r.asset.game === game) &&
        (!theme || r.kit.id === theme) &&
        terms.every((t) => r.key.includes(t)),
    )
  }, [data, game, theme, search])
  const index = Math.max(
    0,
    choices.findIndex((r) => r.asset.id === id),
  )
  const row = choices[index]
  const asset = row?.asset
  const page = Math.floor(index / perPage)
  const pages = Math.ceil(choices.length / perPage)
  const slice = choices.slice(page * perPage, (page + 1) * perPage)
  const current = useSamples(project, asset, target, retry)
  const selected = current?.samples?.[variant].design
  const car = carById(project)
  const shareURL = asset ? paletteLink(window.location.href, asset.id, variant) : ''
  const reset = () => {
    find('')
    setGame('')
    setTheme('')
    choose('')
  }
  useEffect(() => {
    const box = list.current
    if (!box) return
    const active = box.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!active) return
    const a = active.getBoundingClientRect(),
      b = box.getBoundingClientRect()
    if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top - b.top
    if (a.left < b.left || a.right > b.right) box.scrollLeft += a.left - b.left
  }, [asset, choices])
  const placement = useMemo(() => {
    const main = selected?.layers.find((l) => l.visible && l.face === 'left' && l.assetId === asset?.id)
    return selected && main ? inspectLayer(selected, main) : undefined
  }, [asset, selected])
  const share = async () => {
    if (!shareURL) return
    try {
      await navigator.clipboard.writeText(shareURL)
      setShared({ url: shareURL, copied: true })
    } catch {
      setShared({ url: shareURL, copied: false })
    }
  }
  const save = () => {
    if (!selected || !asset) return
    const camera = target === 'design' ? home : studio.cameraProvider?.()
    const bytes = new Blob([JSON.stringify({ ...colorwayFile(selected), camera })], {
      type: 'application/json',
    })
    saveBlob(bytes, [asset.name, row.kit.name, colorwayNames[variant]].join(' · ') + '.ita')
  }
  const apply = () => {
    if (!selected || !asset || project !== studio.project || studio.drafting) return
    if (target === 'design') {
      studio.replace(selected)
      go('free')
    } else {
      studio.change(selected, null)
      studio.ui({ dialog: null })
    }
    studio.notify(
      tr('已应用「{0}」，撤销可恢复原稿', assetName(asset) + ' · ' + tr(colorwayNames[variant])),
    )
  }
  return (
    <>
      <div className="colorway-grid">
        <div className="colorway-filters">
          <SearchBox
            value={search}
            onChange={(v) => {
              find(v)
              choose('')
            }}
            placeholder={tr('搜索角色、英文名或贴纸')}
          />
          <div className="colorway-selects">
            <Select
              value={game}
              label="配色作品"
              items={[['', '全部作品'], ...games.map((g) => [g, g] as const)]}
              onChange={(g) => {
                setGame(g)
                choose('')
              }}
            />
            <Select
              value={theme}
              label="配色主题"
              items={[
                ['', '全部主题'],
                ...motifKits
                  .filter((k) => data.some((r) => r.kit.id === k.id))
                  .map((k) => [k.id, k.name] as const),
              ]}
              onChange={(k) => {
                setTheme(k)
                choose('')
              }}
            />
          </div>
        </div>
        <div className="colorway-catalog">
          <div ref={list} className="colorway-heroes" aria-label={tr('选择角色')}>
            {slice.map(({ asset: a, kit }) => (
              <button
                key={a.id}
                aria-pressed={a.id === asset?.id}
                onClick={() => choose(a.id)}
                title={assetName(a) + ' · ' + tr(a.game) + ' · ' + tr(kit.name)}
              >
                <img src={a.thumb} loading="lazy" alt="" />
                <span>
                  <b>{assetName(a)}</b>
                  <small>
                    {tr(a.game)} · {tr(kit.name)}
                  </small>
                </span>
                {a.id === asset?.id && <Check size={17} />}
              </button>
            ))}
          </div>
          <div className="colorway-pages">
            <span>
              {choices.length.toLocaleString('en-US')} {tr('张')}
            </span>
            <IconButton
              icon={ChevronLeft}
              label="配色上一页"
              disabled={page <= 0}
              onClick={() => choose(choices[(page - 1) * perPage].asset.id)}
            />
            <span>
              {pages ? page + 1 : 0} / {pages}
            </span>
            <IconButton
              icon={ChevronRight}
              label="配色下一页"
              disabled={page + 1 >= pages}
              onClick={() => choose(choices[(page + 1) * perPage].asset.id)}
            />
          </div>
        </div>
        <section className="colorway-proof" aria-label={tr('左侧配色对照')}>
          {asset ? (
            <>
              <div className="colorway-heading">
                <div>
                  <h3 title={assetName(asset) + ' · ' + tr(row.kit.name)}>
                    {assetName(asset)} · {tr(row.kit.name)}
                  </h3>
                  <small>
                    {asset.width} × {asset.height} px
                    {placement?.ppi
                      ? tr('　约 ') + placement.projectedMm[0] + ' mm · ' + placement.ppi + ' PPI'
                      : ''}
                  </small>
                </div>
                <Segments<PresetTarget>
                  label="配色应用方式"
                  value={target}
                  items={[
                    ['wrap', '当前车'],
                    ['design', '新建 Model 3'],
                  ]}
                  onChange={setTarget}
                />
              </div>
              <div
                className="colorway-samples"
                role="group"
                aria-label={tr('三种配色')}
                aria-busy={!current}
              >
                {!current?.samples &&
                  colorways.map((k) => (
                    <div key={k} className="colorway-sample" aria-hidden="true">
                      <div className="colorway-placeholder" />
                      <span>{display(colorwayNames[k])}</span>
                    </div>
                  ))}
                {current?.samples ? (
                  colorways.map((k) => {
                    const candidate = current.samples![k]
                    return (
                      <button
                        key={k}
                        className="colorway-sample"
                        aria-label={display(colorwayNames[k])}
                        aria-pressed={k === variant}
                        onClick={() => select(k)}
                      >
                        <img
                          src={candidate.preview}
                          alt={assetName(asset) + ' · ' + display(colorwayNames[k]) + tr(' 左侧展开')}
                        />
                        <span>
                          <b>
                            {display(colorwayNames[k])}
                            {k === variant && <Check size={16} />}
                          </b>
                          <span className="colorway-dots">
                            {fields.map((key, i) => {
                              const value = candidate.design.paint[key]
                              return (
                                <i
                                  key={key}
                                  style={{ background: value }}
                                  title={tr(captions[i]) + ' ' + value.toUpperCase()}
                                />
                              )
                            })}
                          </span>
                        </span>
                      </button>
                    )
                  })
                ) : current?.error ? (
                  <div className="colorway-empty" role="alert">
                    <p>{tr(current.error)}</p>
                    <button className="subtle" onClick={() => reload(retry + 1)}>
                      <RefreshCcw size={15} />
                      {tr('重试')}
                    </button>
                  </div>
                ) : (
                  <div className="colorway-empty" role="status">
                    <Spinner />
                    {tr('正在排版并取色…')}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="colorway-empty">
              <SearchX />
              <strong>{tr('没有匹配的角色')}</strong>
              <button className="subtle" onClick={reset}>
                {tr('清空配色筛选')}
              </button>
            </div>
          )}
        </section>
      </div>
      <div className="look-footer colorway-footer">
        <div>
          <p>
            {!asset
              ? tr('换一个关键词，或清空筛选。')
              : selected && !placement
                ? tr('当前车保留了原来的主图。解锁后再试，或选择「新建 Model 3」。')
                : target === 'wrap'
                  ? tr('套用到 ') + tr(car.make) + ' ' + tr(car.model) + tr('，保留取景、手动层和锁定层。')
                  : tr('新建 Model 3，替换当前设计与场景。可撤销。')}
          </p>
          {asset && (
            <div className="colorway-share">
              <button onClick={share} title={tr('分享这张内置立绘的标准方案，不含本地素材')}>
                <Link2 size={15} />
                {shared?.url === shareURL && shared.copied
                  ? tr('已复制标准方案链接')
                  : tr('复制标准方案链接')}
              </button>
              {shared?.url === shareURL && !shared.copied ? (
                <input
                  readOnly
                  aria-label={tr('标准方案链接')}
                  onFocus={(e) => e.target.select()}
                  value={shareURL}
                />
              ) : (
                <span>{tr('平面预览含出血，请上车校对。')}</span>
              )}
            </div>
          )}
        </div>
        <div className="look-actions">
          <button className="subtle" disabled={!selected} onClick={save}>
            <Download size={16} />
            {tr('下载色样工程')}
          </button>
          <button className="primary" disabled={!selected} onClick={apply}>
            {target === 'design' ? (
              <>
                <Plus size={18} />
                {tr('以此新建')}
              </>
            ) : (
              <>
                <Paintbrush size={18} />
                {tr('套用到当前车')}
              </>
            )}
          </button>
        </div>
      </div>
    </>
  )
}
