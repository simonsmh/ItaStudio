import { useState } from 'react'
import {
  Box,
  Camera,
  CarFront,
  Cloud,
  CloudRain,
  CloudSun,
  ExternalLink,
  Gauge,
  Lightbulb,
  Moon,
  RotateCcw,
  SearchX,
  Sun,
  Sunset,
  Orbit,
  Trash2,
} from 'lucide-react'
import { cars, carById, supportsSkin } from '../data/library'
import { brandName, matchVehicle } from '../data/brands'
import { newScene, allScenes, sceneInfo, scenes } from '../data/scenes'
import { studio } from '../studio/store'
import { drive } from '../studio/drive'
import { circuit } from '../engine/roads/simulation'
import type { Weather } from '../studio/types'
import { Head, IconButton, Mark, SearchBox, Segments, Slider, Toggle, Select } from './Common'
import { loadGuide } from '../engine/guides'
import { go, useStudio } from './session'

const weather: [Weather, React.ReactNode][] = [
  [
    'sun',
    <>
      <Sun />
      晴天
    </>,
  ],
  [
    'cloud',
    <>
      <Cloud />
      阴天
    </>,
  ],
  [
    'rain',
    <>
      <CloudRain />
      雨天
    </>,
  ],
]
export function ScenePanel() {
  const { project } = useStudio()
  const s = project.scene
  const world = project.worlds?.find((i) => i.id === s.scene)
  const info = sceneInfo(s.scene, project)
  const modeled = !world && s.setting === 'model'
  const indoor = modeled && s.scene === 'studio'
  const time = s.time ?? (info.time === 'studio' ? 'day' : info.time)
  return (
    <div className="sections scene-panel">
      <Segments
        label="置景方式"
        value={modeled ? 'model' : 'photo'}
        items={[
          [
            'photo',
            <>
              <Camera />
              摄影背景
            </>,
          ],
          [
            'model',
            <>
              <Box />
              三维场景
            </>,
          ],
        ]}
        onChange={(setting) =>
          studio.environment({ setting, ...(world && setting === 'model' ? { scene: 'neon' } : {}) })
        }
      />
      <button className="subtle road-action" onClick={() => drive.start(project)}>
        <Gauge size={19} />
        {world
          ? '进入霓虹街区路试'
          : s.scene === 'studio'
            ? '进入三维摄影棚'
            : '在「' + info.name + '」路试'}
      </button>
      <section className="locations">
        {(modeled ? scenes : allScenes(project)).map((l) => (
          <button
            key={l.id}
            className={'scene-card' + (s.scene === l.id ? ' chosen' : '')}
            aria-pressed={s.scene === l.id}
            onClick={() => studio.environment({ scene: l.id })}
          >
            <img
              src={
                'thumb' in l
                  ? l.thumb
                  : (modeled ? './roads/previews/' : './scenes/thumbs/') + l.id + '.webp'
              }
              alt=""
            />
            <span className="tile-name">
              <strong>{l.name}</strong>
            </span>
            {s.scene === l.id && <Mark />}
          </button>
        ))}
      </section>
      {modeled && (
        <section>
          <Head
            extra={
              <IconButton
                icon={RotateCcw}
                size={17}
                label="重置三维环境"
                onClick={() =>
                  studio.environment({
                    ...newScene(s.scene),
                    setting: 'model',
                    time: undefined,
                    roadPosition: 0,
                    roadLane: -1.59,
                  })
                }
              />
            }
          >
            <Orbit size={18} />
            {indoor ? '棚内光线' : '街景与光线'}
          </Head>
          <Segments
            label="三维场景时段"
            value={time}
            onChange={(time) => studio.environment({ time })}
            items={[
              [
                'day',
                <>
                  <Sun />
                  白昼
                </>,
              ],
              [
                'dawn',
                <>
                  <Sunset />
                  晨昏
                </>,
              ],
              [
                'night',
                <>
                  <Moon />
                  夜晚
                </>,
              ],
            ]}
          />
          <Slider
            label="景深虚化"
            value={s.backgroundBlur ?? 0.32}
            onChange={(backgroundBlur) => studio.environment({ backgroundBlur })}
          />
          {!indoor && (
            <>
              <Slider
                label="沿路位置"
                value={s.roadPosition ?? 0}
                min={0}
                max={circuit}
                step={0.1}
                digits={1}
                unit="m"
                percent={false}
                onChange={(roadPosition) => studio.environment({ roadPosition })}
              />
              <Slider
                label="横向位置"
                value={s.roadLane ?? -1.59}
                min={-4.9}
                max={4.9}
                step={0.01}
                digits={2}
                unit="m"
                percent={false}
                onChange={(roadLane) => studio.environment({ roadLane })}
              />
            </>
          )}
        </section>
      )}
      <section>
        <Head
          extra={
            <IconButton
              icon={RotateCcw}
              size={17}
              label="重置当前场景参数"
              onClick={() => studio.environment(newScene(s.scene, project))}
            />
          }
        >
          <CloudSun size={20} />
          {indoor ? '光照' : '天气'}
        </Head>
        {!indoor && (
          <Segments
            items={weather}
            label="天气"
            value={s.weather}
            onChange={(weather) => studio.environment({ weather })}
          />
        )}
        <Slider
          label="曝光"
          value={s.exposure}
          min={-2}
          max={2}
          step={0.05}
          percent={false}
          digits={2}
          onChange={(exposure) => studio.environment({ exposure })}
        />
        {!indoor && (
          <Slider
            label="地面湿度"
            value={s.wetness}
            onChange={(wetness) => studio.environment({ wetness })}
          />
        )}
        <Slider
          label="环境光"
          value={s.intensity}
          min={0.1}
          max={2}
          onChange={(intensity) => studio.environment({ intensity })}
        />
      </section>
      {!modeled && (
        <section>
          <Head>
            <Orbit size={18} />
            {s.scene === 'neon' ? '街景镜头' : '全景镜头'}
          </Head>
          {s.scene !== 'neon' && (
            <>
              <Slider
                label="背景方向"
                value={s.rotation ?? 0}
                min={-180}
                max={180}
                step={1}
                percent={false}
                unit="°"
                onChange={(rotation) => studio.environment({ rotation })}
              />
              <Slider
                label="拍摄高度"
                value={s.cameraHeight ?? info.height}
                min={0.6}
                max={4}
                step={0.05}
                percent={false}
                digits={2}
                unit="m"
                onChange={(cameraHeight) => studio.environment({ cameraHeight })}
              />
            </>
          )}
          <Slider
            label="背景虚化"
            value={s.backgroundBlur ?? 0}
            onChange={(backgroundBlur) => studio.environment({ backgroundBlur })}
          />
          {s.scene === 'neon' && (
            <p className="hint">此街景采用固定背景。其余场景和导入的全景可以独立旋转环境方向。</p>
          )}
          {world && (
            <>
              <p className="hint">
                {world.width} × {world.height} · 本地 {world.hdr ? 'HDR' : '全景图片'}
              </p>
              <button
                className="subtle wide"
                onClick={() => {
                  studio.removeWorld(world.id)
                  studio.notify('已移除本地场景，撤销可恢复')
                }}
              >
                <Trash2 size={16} />
                移除本地场景
              </button>
            </>
          )}
        </section>
      )}
      <section>
        <Toggle
          label="开启车灯"
          icon={Lightbulb}
          checked={s.lights}
          onChange={(lights) => studio.environment({ lights })}
        />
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
        placeholder="搜索品牌或车型"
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
        <button aria-pressed={uv} title="仅看可直接套用原车 UV 贴图的车型" onClick={() => requireUV(!uv)}>
          原车 UV
        </button>
        <small>{list.length} 辆</small>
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
                  {c.make} {c.model}
                </strong>
                <small>{c.series}</small>
              </span>
              {c.id === car.id && <Mark />}
            </button>
          ))}
        </section>
        {!list.length && (
          <div className="empty">
            <SearchX />
            <strong>没有已适配的三维模型</strong>
            <button
              onClick={() => {
                search('')
                setMake('')
                requireUV(false)
              }}
            >
              清除筛选
            </button>
            <button onClick={() => studio.ui({ dialog: 'vehicleImport' })}>导入本地 GLB</button>
          </div>
        )}
      </div>
      <footer className="model-info">
        <Head extra={<small>{(car.triangles / 10000).toFixed(1)} 万三角面</small>}>{car.model}</Head>
        <p>
          {Math.round(car.length * 1000)} × {Math.round(car.width * 1000)} × {Math.round(car.height * 1000)}{' '}
          mm <span>· 模型尺寸</span>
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
            移除本地车型
          </button>
        ) : (
          <small>
            <a href={car.credit.source} target="_blank" rel="noreferrer">
              {name} <ExternalLink size={12} />
            </a>{' '}
            · CC BY 4.0
          </small>
        )}
      </footer>
    </>
  )
}
