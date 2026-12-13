import { t as tr } from '../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CarFront,
  ChevronDown,
  Heart,
  History,
  SlidersHorizontal,
  Grid2X2,
  Gauge,
  LampDesk,
  MapPin,
  MoveHorizontal,
  RotateCcw,
  SearchX,
  Trash2,
} from 'lucide-react'
import { cars, carById, layoutsFor } from '../data/library'
import { brandName, matchVehicle } from '../data/brands'
import {
  indexFleet,
  browseFleet,
  favoriteVehicle,
  visitVehicle,
  parseFleetPreferences,
  fleetStorageKey,
  type FleetFilters,
  type FleetPreferences,
} from '../studio/fleet'
import { modelGrades, modelReadiness } from '../studio/modelReadiness'
import { Grade, ModelCredit, VehicleReadiness } from './VehicleReadiness'
import './fleet.css'
import { newScene, sceneInfo } from '../data/scenes'
import { studio } from '../studio/store'
import { drive, parkedOptions } from '../studio/drive'
import { circuit } from '../engine/roads/simulation'
import { Head, IconButton, Mark, SearchBox, Slider, Select, Spinner } from './Common'
import { LightControls, sceneChoices } from './Lighting'
import { compactQuery, useMedia, go, useStudio } from './session'

export function ScenePanel() {
  const { project } = useStudio()
  const panel = useRef<HTMLDivElement>(null)
  const gallery = useRef<HTMLElement>(null)
  const heading = useRef<HTMLButtonElement>(null)
  const s = project.scene
  const info = sceneInfo(s.scene)
  const indoor = s.scene === 'studio'
  function browse() {
    gallery.current?.scrollIntoView({ block: 'start' })
    const active = gallery.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    active?.focus({ preventScroll: true })
    active?.scrollIntoView({ block: 'nearest' })
  }
  function choose(id: string) {
    if (id !== s.scene) studio.environment({ scene: id })
    heading.current?.focus({ preventScroll: true })
    if (panel.current) panel.current.scrollTop = 0
  }
  return (
    <div className="sections scene-panel" ref={panel}>
      <section>
        <div className="scene-control-head">
          <button
            className="scene-active"
            ref={heading}
            onClick={browse}
            title={tr('切换三维场景')}
            aria-label={tr('切换场景，当前为') + tr(info.name)}
            aria-controls="scene-gallery"
          >
            {indoor ? <LampDesk /> : <MapPin />}
            <strong>{tr(info.name)}</strong>
            <ChevronDown />
          </button>
          <button
            className="subtle road-action"
            onClick={() => drive.start(project)}
            title={indoor ? tr('带着当前涂装前往霓虹街区路试') : tr('带着当前涂装在{0}路试', tr(info.name))}
          >
            <Gauge />
            {indoor ? tr('街区路试') : tr('在此路试')}
          </button>
          <IconButton
            icon={RotateCcw}
            size={17}
            label="重置当前场景参数"
            onClick={() =>
              studio.environment({
                ...newScene(s.scene),
                lens: undefined,
                grade: undefined,
                ...(indoor ? { studio: undefined } : {}),
              })
            }
          />
        </div>
        <LightControls
          indoor={indoor}
          value={parkedOptions(s)}
          onChange={(patch) => studio.environment(patch)}
        />
      </section>
      {!indoor && (
        <section className="parking-panel">
          <Head>
            <MoveHorizontal size={17} />
            {tr('停车位置')}
          </Head>
          <Slider
            label="沿路位置"
            value={s.roadPosition ?? 0}
            min={0}
            max={circuit}
            step={0.1}
            unit="m"
            digits={1}
            percent={false}
            onChange={(roadPosition) => studio.environment({ roadPosition })}
          />
          <Slider
            label="横向位置"
            value={s.roadLane ?? -1.59}
            min={-5.5}
            max={5.5}
            step={0.01}
            unit="m"
            digits={2}
            percent={false}
            onChange={(roadLane) => studio.environment({ roadLane })}
          />
        </section>
      )}
      <section id="scene-gallery" ref={gallery} className="scene-gallery">
        <Head
          extra={
            <small>
              {sceneChoices.length} {tr('个场景')}
            </small>
          }
        >
          {tr('切换场景')}
        </Head>
        <div className="locations">
          {sceneChoices.map((l) => (
            <button
              type="button"
              key={l.id}
              className={'scene-card' + (s.scene === l.id ? ' chosen' : '')}
              aria-pressed={s.scene === l.id}
              onClick={() => choose(l.id)}
            >
              <img src={'./roads/previews/' + l.id + '.webp?v=200'} alt="" decoding="async" />
              <span className="tile-name">
                <strong>{tr(l.name)}</strong>
              </span>
              {s.scene === l.id && <Mark />}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

const initialFleet: FleetFilters = { search: '', make: '', scope: 'all', grade: '', uv: 'studio' }
let sessionFleet: FleetPreferences | undefined

function fleetPreferences() {
  if (sessionFleet) return sessionFleet
  try {
    return parseFleetPreferences(localStorage.getItem(fleetStorageKey))
  } catch {
    return parseFleetPreferences(null)
  }
}

export function VehiclePanel() {
  const { project, pendingVehicle } = useStudio()
  const small = useMedia(compactQuery + ', (max-height: 775px)')
  const [filters, setFilters] = useState(initialFleet)
  const patch = (values: Partial<FleetFilters>) => setFilters((current) => ({ ...current, ...values }))
  const { make, search, uv, grade, scope } = filters
  const [more, showMore] = useState(false)
  const [prefs, setPrefs] = useState(fleetPreferences)
  const car = carById(project)
  // Only a successful switch changes the active ID. Never remember pending
  // selections that failed, were superseded or were cancelled.
  useEffect(() => setPrefs((current) => visitVehicle(current, car.id)), [car.id])
  useEffect(() => {
    try {
      localStorage.setItem(fleetStorageKey, JSON.stringify(prefs))
    } catch {
      sessionFleet = prefs
    }
  }, [prefs])
  const { brands, items } = useMemo(() => indexFleet(project.cars.concat(cars)), [project.cars])
  const { list, counts } = useMemo(() => browseFleet(items, filters, prefs), [items, filters, prefs])
  const report = items.find((c) => c.car === car)?.report ?? modelReadiness(car)
  const layouts = layoutsFor(car)
  const guideLayout = layouts.find((layout) => layout === uv) ?? 'studio'
  const previewNote =
    car.id === 'cybertruck'
      ? '早期概念车外观，车身与量产版有差异。'
      : car.id === 'modely-l'
        ? '改型预览。轴距和车顶经过调整，车门与内饰沿用基础模型。'
        : car.derivedFrom
          ? '改型预览。灯组、前后杠及车身比例经过调整，车门与内饰沿用基础模型。'
          : ''
  const favorites = new Set(prefs.favorites)
  const extras = (
    <div className="fleet-tools">
      <Select<FleetFilters['grade']>
        label="按模型准备度筛选"
        value={grade}
        onChange={(value) => patch({ grade: value })}
        items={[
          ['', '准备度'],
          ...modelGrades.map((value) => [value, tr('准备度') + ' ' + value] as const),
        ]}
      />
      {(['favorites', 'recent'] as const).map((key) => {
        const label = tr(key === 'recent' ? '最近使用的车型' : '收藏的车型')
        const Icon = key === 'recent' ? History : Heart
        return (
          <button
            key={key}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={scope === key}
            onClick={() => patch({ scope: scope === key ? 'all' : key })}
          >
            <Icon size={16} />
            {small && tr(key === 'recent' ? '最近车型' : '车型收藏')}
          </button>
        )
      })}
    </div>
  )
  return (
    <div className="fleet-browser">
      <div className="fleet-list">
        <div className={small ? 'garage-search compact' : 'garage-search'}>
          <SearchBox
            value={search}
            onChange={(value) => {
              // Keep a matching brand when refining the query. Explicitly
              // looking up a different brand should still find it in one step.
              const brandMatches =
                !make || items.some(({ car }) => car.make === make && matchVehicle(car, value))
              patch({ search: value, make: brandMatches ? make : '' })
            }}
            placeholder={tr('搜索品牌或车型')}
          />
          <div className="brand-menu">
            <Select
              label="按品牌筛选"
              value={make}
              onChange={(value) => patch({ make: value, search: '' })}
              items={[
                ['', '全部品牌 · ' + brands.length],
                ...brands.map(([b, count]) => {
                  const label = brandName(b)
                  return [b, (label === b ? b : label + ' ' + b) + ' · ' + count] as const
                }),
              ]}
            />
            {!small && extras}
          </div>
          {small && (
            <button
              className="fleet-expand"
              type="button"
              title={tr('更多车型筛选')}
              aria-label={tr('更多车型筛选')}
              aria-expanded={more}
              data-active={scope !== 'all' || grade !== ''}
              onClick={() => showMore(!more)}
            >
              <SlidersHorizontal size={16} />
            </button>
          )}
        </div>
        {small && more && extras}
        <div className="segments uv-filter" role="group" aria-label={tr('UV 模板筛选')}>
          <button
            type="button"
            className={uv === 'studio' ? 'on' : ''}
            aria-pressed={uv === 'studio'}
            onClick={() => patch({ uv: 'studio' })}
          >
            {tr('独立 UV')} <small>{counts.studio}</small>
          </button>
          <button
            type="button"
            className={uv === 'native' ? 'on' : ''}
            aria-label={tr('原车 UV')}
            aria-pressed={uv === 'native'}
            title={tr('仅看可直接套用原车 UV 贴图的车型')}
            onClick={() => patch({ uv: 'native' })}
          >
            {tr('原车 UV')} <small>{counts.native}</small>
          </button>
          {(counts.source > 0 || uv === 'source') && (
            <button
              type="button"
              className={uv === 'source' ? 'on' : ''}
              aria-label={tr('源 UV 重排')}
              title={tr('源 UV 重排')}
              aria-pressed={uv === 'source'}
              onClick={() => patch({ uv: 'source' })}
            >
              {tr('重排')} <small>{counts.source}</small>
            </button>
          )}
          {(counts.tesla > 0 || uv === 'tesla') && (
            <button
              type="button"
              className={uv === 'tesla' ? 'on' : ''}
              title="Tesla Paint Shop"
              aria-label="Tesla Paint Shop"
              aria-pressed={uv === 'tesla'}
              onClick={() => patch({ uv: 'tesla' })}
            >
              Tesla <small>{counts.tesla}</small>
            </button>
          )}
        </div>
        <div className="sections garage" key={JSON.stringify(filters)}>
          <section className="car-grid">
            {list.map(({ car: c, report: r }) => {
              const saved = favorites.has(c.id)
              const vehicle = [tr(c.make), tr(c.model), tr(c.series)].join(' ')
              const variant = c.derivedFrom ? tr('改型预览') : r.kind === 'concept' ? tr('概念版') : ''
              const name = [vehicle, variant, tr('模型准备度 {0}', r.grade)].filter(Boolean).join(' ')
              const favorite = tr(saved ? '取消收藏车型 {0}' : '收藏车型 {0}', vehicle)
              return (
                <div key={c.id} className="fleet-tile">
                  <button
                    type="button"
                    className={'garage-card' + (c.id === car.id ? ' chosen' : '')}
                    aria-pressed={c.id === car.id}
                    aria-busy={pendingVehicle?.id === c.id}
                    title={name}
                    aria-label={name}
                    data-grade={r.grade}
                    onClick={async () => {
                      try {
                        if (!(await studio.selectVehicle(c.id)) || c.id === car.id) return
                        go('free')
                        studio.notify('已切换至 ' + c.make + ' ' + c.model)
                      } catch (error) {
                        studio.warn(error)
                      }
                    }}
                  >
                    {c.source ? (
                      <CarFront />
                    ) : (
                      <img loading="lazy" src={'./vehicles/thumbs/' + c.id + '.webp'} alt="" />
                    )}
                    <span>
                      <strong>
                        {tr(c.make)} {tr(c.model)}
                      </strong>
                      <small>{tr(c.series)}</small>
                    </span>
                    <Grade grade={r.grade} />
                    {variant && <span className="model-preview">{variant}</span>}
                    {pendingVehicle?.id === c.id ? (
                      <span className="check-mark">
                        <Spinner />
                      </span>
                    ) : (
                      c.id === car.id && <Mark />
                    )}
                  </button>
                  <button
                    type="button"
                    className="fleet-save"
                    aria-pressed={saved}
                    aria-label={favorite}
                    title={favorite}
                    onClick={() => setPrefs((current) => favoriteVehicle(current, c.id))}
                  >
                    <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>
              )
            })}
          </section>
          {!list.length && (
            <div className="empty">
              <SearchX />
              <strong>
                {tr(
                  scope === 'favorites' && !items.some((x) => favorites.has(x.car.id))
                    ? '点击车型上的爱心即可收藏'
                    : '没有已适配的三维模型',
                )}
              </strong>
              <button onClick={() => setFilters(initialFleet)}>{tr('清除筛选')}</button>
              <button onClick={() => studio.ui({ dialog: 'vehicleImport' })}>{tr('导入本地 GLB')}</button>
            </div>
          )}
        </div>
      </div>
      <footer className={'model-info fleet-info' + (small ? ' compact' : '')}>
        <details
          key={car.id}
          className="fleet-sheet"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && e.currentTarget.open) {
              e.stopPropagation()
              e.currentTarget.open = false
              e.currentTarget.querySelector('summary')?.focus()
            }
          }}
        >
          <summary>
            <Grade grade={report.grade} />
            <span className="fleet-active">
              {tr(car.model)} · {tr(car.derivedFrom ? '改型说明' : '车型详情')}
            </span>
            <span className="fleet-back">{tr('返回车型库')}</span>
            <ChevronDown size={14} />
          </summary>
          <VehicleReadiness
            car={car}
            report={report}
            sourceUV={layouts.some((layout) => String(layout) === 'source')}
            previewNote={previewNote}
          />
          {car.source && (
            <button
              className="subtle wide"
              onClick={() => {
                studio.removeCar(car.id)
                setFilters(initialFleet)
                go('free')
                studio.notify('已移除本地车型并切换到 Model 3，撤销可恢复')
              }}
            >
              <Trash2 size={16} />
              {tr('移除本地车型')}
            </button>
          )}
        </details>
        {!small && (
          <div className="fleet-brief">
            <p>
              {report.dimensionsMm.join(' × ')} mm <span>{tr('· 模型尺寸')}</span>
            </p>
            <ModelCredit car={car} />
          </div>
        )}
        <button
          type="button"
          className="subtle wide vehicle-uv"
          disabled={!!pendingVehicle}
          onClick={() => studio.ui({ panel: 'paint', dialog: 'import', uvPreset: guideLayout })}
        >
          <Grid2X2 size={15} />
          {tr('查看 UV 模板')}
          <small>{guideLayout === 'tesla' ? 'Paint Shop' : '2K – 8K'}</small>
        </button>
      </footer>
    </div>
  )
}
