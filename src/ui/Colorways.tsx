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
    const names = [
      asset.id,
      asset.label,
      asset.name,
      asset.game,
      kit.name,
      ...kit.stickers.map((id) => assetById(id)?.name),
    ]
    return { asset, kit, key: normalize(names.join(' ')) }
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
  const data = useMemo(catalog, [])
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
    studio.notify('已套用「' + asset.name + ' · ' + colorwayNames[variant] + '」，撤销可恢复原稿')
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
            placeholder="搜索角色、英文名或贴纸"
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
              items={[['', '全部主题'], ...motifKits.map((k) => [k.id, k.name] as const)]}
              onChange={(k) => {
                setTheme(k)
                choose('')
              }}
            />
          </div>
        </div>
        <div className="colorway-catalog">
          <div ref={list} className="colorway-heroes" aria-label="选择角色">
            {slice.map(({ asset: a, kit }) => (
              <button
                key={a.id}
                aria-pressed={a.id === asset?.id}
                onClick={() => choose(a.id)}
                title={a.name + ' · ' + a.game + ' · ' + kit.name}
              >
                <img src={a.thumb} loading="lazy" alt="" />
                <span>
                  <b>{a.name}</b>
                  <small>
                    {a.game} · {kit.name}
                  </small>
                </span>
                {a.id === asset?.id && <Check size={17} />}
              </button>
            ))}
          </div>
          <div className="colorway-pages">
            <span>{choices.length.toLocaleString('en-US')} 张</span>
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
        <section className="colorway-proof" aria-label="左侧配色对照">
          {asset ? (
            <>
              <div className="colorway-heading">
                <div>
                  <h3 title={asset.name + ' · ' + row.kit.name}>
                    {asset.name} · {row.kit.name}
                  </h3>
                  <small>
                    {asset.width} × {asset.height} px
                    {placement?.ppi
                      ? '　约 ' + placement.projectedMm[0] + ' mm · ' + placement.ppi + ' PPI'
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
              <div className="colorway-samples" role="group" aria-label="三种配色" aria-busy={!current}>
                {!current?.samples &&
                  colorways.map((k) => (
                    <div key={k} className="colorway-sample" aria-hidden="true">
                      <div className="colorway-placeholder" />
                      <span>{colorwayNames[k]}</span>
                    </div>
                  ))}
                {current?.samples ? (
                  colorways.map((k) => {
                    const candidate = current.samples![k]
                    return (
                      <button
                        key={k}
                        className="colorway-sample"
                        aria-label={colorwayNames[k]}
                        aria-pressed={k === variant}
                        onClick={() => select(k)}
                      >
                        <img
                          src={candidate.preview}
                          alt={asset.name + ' · ' + colorwayNames[k] + ' 左侧展开'}
                        />
                        <span>
                          <b>
                            {colorwayNames[k]}
                            {k === variant && <Check size={16} />}
                          </b>
                          <span className="colorway-dots">
                            {fields.map((key, i) => {
                              const value = candidate.design.paint[key]
                              return (
                                <i
                                  key={key}
                                  style={{ background: value }}
                                  title={captions[i] + ' ' + value.toUpperCase()}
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
                    <p>{current.error}</p>
                    <button className="subtle" onClick={() => reload(retry + 1)}>
                      <RefreshCcw size={15} />
                      重试
                    </button>
                  </div>
                ) : (
                  <div className="colorway-empty" role="status">
                    <Spinner />
                    正在排版并取色…
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="colorway-empty">
              <SearchX />
              <strong>没有匹配的角色</strong>
              <button className="subtle" onClick={reset}>
                清空配色筛选
              </button>
            </div>
          )}
        </section>
      </div>
      <div className="look-footer colorway-footer">
        <div>
          <p>
            {!asset
              ? '换一个关键词，或清空筛选。'
              : selected && !placement
                ? '当前车保留了原来的主图。解锁后再试，或选择「新建 Model 3」。'
                : target === 'wrap'
                  ? '套用到 ' + car.make + ' ' + car.model + '，保留取景、手动层和锁定层。'
                  : '新建 Model 3，替换当前设计与场景。可撤销。'}
          </p>
          {asset && (
            <div className="colorway-share">
              <button onClick={share} title="分享这张内置立绘的标准方案，不含本地素材">
                <Link2 size={15} />
                {shared?.url === shareURL && shared.copied ? '已复制标准方案链接' : '复制标准方案链接'}
              </button>
              {shared?.url === shareURL && !shared.copied ? (
                <input
                  readOnly
                  aria-label="标准方案链接"
                  onFocus={(e) => e.target.select()}
                  value={shareURL}
                />
              ) : (
                <span>平面预览含出血，请上车校对。</span>
              )}
            </div>
          )}
        </div>
        <div className="look-actions">
          <button className="subtle" disabled={!selected} onClick={save}>
            <Download size={16} />
            下载色样工程
          </button>
          <button className="primary" disabled={!selected} onClick={apply}>
            {target === 'design' ? (
              <>
                <Plus size={18} />
                以此新建
              </>
            ) : (
              <>
                <Paintbrush size={18} />
                套用到当前车
              </>
            )}
          </button>
        </div>
      </div>
    </>
  )
}
