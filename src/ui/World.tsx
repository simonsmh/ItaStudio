import { t as tr } from '../i18n'
import { useRef, useState } from 'react'
import {
  CarFront,
  ChevronDown,
  ExternalLink,
  Grid2X2,
  Gauge,
  LampDesk,
  MapPin,
  MoveHorizontal,
  RotateCcw,
  SearchX,
  Trash2,
} from 'lucide-react'
import { supportsTeslaUV, teslaTemplates } from '../engine/tesla'
import { cars, carById, supportsSkin, layoutsFor } from '../data/library'
import { brandName, matchVehicle } from '../data/brands'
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
              studio.environment({ ...newScene(s.scene), ...(indoor ? { studio: undefined } : {}) })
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
              <img src={'./roads/previews/' + l.id + '.webp?v=140'} alt="" decoding="async" />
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

export function VehiclePanel() {
  const { project, pendingVehicle } = useStudio()
  const small = useMedia(compactQuery + ', (max-height: 775px)')
  const [filter, search] = useState('')
  const [make, setMake] = useState('')
  const [uv, requireUV] = useState<'studio' | 'native' | 'tesla'>('studio')
  const car = carById(project)
  const all = project.cars.concat(cars)
  const brands = [...new Set(all.map((c) => c.make))].sort((a, b) => a.localeCompare(b, 'en'))
  const catalog = all.filter((c) => (!make || c.make === make) && matchVehicle(c, filter))
  const originals = catalog.filter(supportsSkin)
  const teslas = catalog.filter((c) => supportsTeslaUV(c.id))
  const list = uv === 'tesla' ? teslas : uv === 'native' ? originals : catalog
  if (make === 'Tesla' || uv === 'tesla' || (list.length && list.every((c) => c.make === 'Tesla'))) {
    const position = (id: string) => {
      const i = teslaTemplates.findIndex((t) => t.id === id || t.carId === id)
      return i < 0 ? 100 : i
    }
    list.sort((a, b) => position(a.id) - position(b.id))
  }
  const guideLayout = layoutsFor(car).includes(uv) ? uv : 'studio'
  const previewNote =
    car.id === 'cybertruck'
      ? '早期概念车外观，车身与量产版有差异。'
      : car.id === 'modely-l'
        ? '改型预览。轴距和车顶经过调整，车门与内饰沿用基础模型。'
        : car.derivedFrom
          ? '改型预览。灯组、前后杠及车身比例经过调整，车门与内饰沿用基础模型。'
          : ''
  const name = car.credit.author.split(' (')[0]
  const info = (
    <>
      <Head
        extra={
          <small>
            {(car.triangles / 10000).toFixed(1)} {tr('万三角面')}
          </small>
        }
      >
        {tr(car.model)}
        {car.derivedFrom && ' · ' + tr(car.series)}
      </Head>
      {previewNote && <p className="variant-note">{tr(previewNote)}</p>}
      <p>
        {Math.round(car.length * 1000)} × {Math.round(car.width * 1000)} × {Math.round(car.height * 1000)}{' '}
        mm <span>{tr('· 模型尺寸')}</span>
      </p>
      {car.source ? (
        <button
          className="subtle wide"
          onClick={() => {
            studio.removeCar(car.id)
            search('')
            go('free')
            studio.notify('已移除本地车型并切换到 Model 3，撤销可恢复')
          }}
        >
          <Trash2 size={16} />
          {tr('移除本地车型')}
        </button>
      ) : (
        <small>
          <a href={car.credit.source} target="_blank" rel="noreferrer">
            {tr(name)} <ExternalLink size={12} />
          </a>{' '}
          · CC BY 4.0
        </small>
      )}
    </>
  )
  return (
    <>
      <div className={small ? 'garage-search compact' : 'garage-search'}>
        <SearchBox
          value={filter}
          onChange={(v) => {
            search(v)
            setMake('')
          }}
          placeholder={tr('搜索品牌或车型')}
        />
        <div className="brand-menu">
          <Select
            label="按品牌筛选"
            value={make}
            onChange={(v) => {
              setMake(v)
              search('')
            }}
            items={[
              ['', '全部品牌 · ' + brands.length],
              ...brands.map((b) => {
                const label = brandName(b)
                return [
                  b,
                  (label === b ? b : label + ' ' + b) + ' · ' + all.filter((c) => c.make === b).length,
                ] as const
              }),
            ]}
          />
          <small>
            {list.length} {tr('辆')}
          </small>
        </div>
      </div>
      <div className="segments uv-filter" role="group" aria-label={tr('UV 模板筛选')}>
        <button
          type="button"
          className={uv === 'studio' ? 'on' : ''}
          aria-pressed={uv === 'studio'}
          onClick={() => requireUV('studio')}
        >
          {tr('独立 UV')} <small>{catalog.length}</small>
        </button>
        <button
          type="button"
          className={uv === 'native' ? 'on' : ''}
          aria-label={tr('原车 UV')}
          aria-pressed={uv === 'native'}
          title={tr('仅看可直接套用原车 UV 贴图的车型')}
          onClick={() => requireUV('native')}
        >
          {tr('原车 UV')} <small>{originals.length}</small>
        </button>
        {(teslas.length > 0 || uv === 'tesla') && (
          <button
            type="button"
            className={uv === 'tesla' ? 'on' : ''}
            title="Tesla Paint Shop"
            aria-label="Tesla Paint Shop"
            aria-pressed={uv === 'tesla'}
            onClick={() => requireUV('tesla')}
          >
            Tesla <small>{teslas.length}</small>
          </button>
        )}
      </div>
      <div className="sections garage" key={make + filter + uv}>
        <section className="car-grid">
          {list.map((c) => (
            <button
              className={'garage-card' + (c.id === car.id ? ' chosen' : '')}
              aria-pressed={c.id === car.id}
              aria-busy={pendingVehicle?.id === c.id}
              key={c.id}
              title={[tr(c.make), tr(c.model), tr(c.series), c.derivedFrom ? tr('改型预览') : '']
                .join(' ')
                .trim()}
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
              {(c.derivedFrom || c.id === 'cybertruck') && (
                <span className="model-preview">{tr(c.derivedFrom ? '改型预览' : '概念版')}</span>
              )}
              {c.id === car.id && <Mark />}
              {pendingVehicle?.id === c.id && (
                <span className="check-mark">
                  <Spinner />
                </span>
              )}
            </button>
          ))}
        </section>
        {!list.length && (
          <div className="empty">
            <SearchX />
            <strong>{tr('没有已适配的三维模型')}</strong>
            <button
              onClick={() => {
                search('')
                setMake('')
                requireUV('studio')
              }}
            >
              {tr('清除筛选')}
            </button>
            <button onClick={() => studio.ui({ dialog: 'vehicleImport' })}>{tr('导入本地 GLB')}</button>
          </div>
        )}
      </div>
      <footer className="model-info">
        {small ? (
          <details key={car.id}>
            <summary>
              {tr(car.model)} · {tr(car.derivedFrom ? '改型说明' : '车型详情')} <ChevronDown size={14} />
            </summary>
            <div className="model-more">{info}</div>
          </details>
        ) : (
          info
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
    </>
  )
}
