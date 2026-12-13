import { t as tr } from '../i18n'
import { useRef, useState } from 'react'
import {
  CarFront,
  ChevronDown,
  ExternalLink,
  Gauge,
  LampDesk,
  MapPin,
  MoveHorizontal,
  RotateCcw,
  SearchX,
  Trash2,
} from 'lucide-react'
import { cars, carById, supportsSkin } from '../data/library'
import { brandName, matchVehicle } from '../data/brands'
import { newScene, sceneInfo } from '../data/scenes'
import { studio } from '../studio/store'
import { drive, parkedOptions } from '../studio/drive'
import { circuit } from '../engine/roads/simulation'
import { Head, IconButton, Mark, SearchBox, Slider, Select } from './Common'
import { LightControls, sceneChoices } from './Lighting'
import { loadGuide } from '../engine/guides'
import { go, useStudio } from './session'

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
            onClick={() => studio.environment(newScene(s.scene))}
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
  const { project } = useStudio()
  const [filter, search] = useState('')
  const [make, setMake] = useState('')
  const [uv, requireUV] = useState(false)
  const car = carById(project)
  const all = project.cars.concat(cars)
  const brands = [...new Set(all.map((c) => c.make))].sort((a, b) => a.localeCompare(b, 'en'))
  const list = all.filter(
    (c) => (!make || c.make === make) && (!uv || supportsSkin(c)) && matchVehicle(c, filter),
  )
  const name = car.credit.author.split(' (')[0]
  return (
    <>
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
        <button
          aria-pressed={uv}
          title={tr('仅看可直接套用原车 UV 贴图的车型')}
          onClick={() => requireUV(!uv)}
        >
          {tr('原车 UV')}
        </button>
        <small>
          {list.length} {tr('辆')}
        </small>
      </div>
      <div className="sections garage" key={make + filter + uv}>
        <section className="car-grid">
          {list.map((c) => (
            <button
              className={'garage-card' + (c.id === car.id ? ' chosen' : '')}
              aria-pressed={c.id === car.id}
              key={c.id}
              onClick={async () => {
                if (c.id !== car.id) {
                  await loadGuide(c)
                  studio.vehicle(c.id)
                  go('free')
                  studio.notify('已切换至 ' + c.make + ' ' + c.model)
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
              {c.id === car.id && <Mark />}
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
                requireUV(false)
              }}
            >
              {tr('清除筛选')}
            </button>
            <button onClick={() => studio.ui({ dialog: 'vehicleImport' })}>{tr('导入本地 GLB')}</button>
          </div>
        )}
      </div>
      <footer className="model-info">
        <Head
          extra={
            <small>
              {(car.triangles / 10000).toFixed(1)} {tr('万三角面')}
            </small>
          }
        >
          {tr(car.model)}
        </Head>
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
      </footer>
    </>
  )
}
