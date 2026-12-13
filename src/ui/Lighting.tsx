import { t as tr } from '../i18n'
import { useSyncExternalStore } from 'react'
import { graphics } from '../studio/graphics'
import { resolveStudio, studioStyles, type StudioStyle } from '../engine/roads/studioRig'
import './materials.css'
import {
  ChevronDown,
  SlidersHorizontal,
  Cloud,
  CloudRain,
  Lightbulb,
  Moon,
  Sun,
  Sunset,
} from 'lucide-react'
import { dryVenue, scenes } from '../data/scenes'
import { CameraPanel } from './CameraPanel'
import type { RoadOptions } from '../studio/drive'
import { Segments, Slider, Toggle } from './Common'

export const sceneChoices = [
  ...scenes.filter((scene) => scene.id === 'studio'),
  ...scenes.filter((scene) => scene.id !== 'studio'),
]

type Lighting = Pick<
  RoadOptions,
  | 'time'
  | 'weather'
  | 'wetness'
  | 'exposure'
  | 'intensity'
  | 'backgroundBlur'
  | 'lights'
  | 'studio'
  | 'lens'
  | 'grade'
  | 'route'
>

const styles: Record<StudioStyle, string> = { neutral: '柔光', pearl: '高调', noir: '轮廓', split: '双色' }
function BoxLights({ value, onChange }: { value: Lighting; onChange: (patch: Partial<Lighting>) => void }) {
  const rig = resolveStudio(value.studio)
  const change = (next: Lighting['studio']) => onChange({ studio: next })
  return (
    <>
      <div className="studio-swatches" role="group" aria-label={tr('布光方案')}>
        {studioStyles.map((preset) => (
          <button key={preset} aria-pressed={rig.preset === preset} onClick={() => change({ preset })}>
            <i aria-hidden="true" className={'studio-chip ' + preset} />
            {tr(styles[preset])}
          </button>
        ))}
      </div>
      <details className="softbox-rig">
        <summary>
          <SlidersHorizontal size={15} />
          {tr('调整灯位与反射')}
          <ChevronDown size={16} />
        </summary>
        <Slider
          label="主灯角度"
          min={-180}
          max={180}
          step={1}
          percent={false}
          unit="°"
          value={rig.angle}
          onChange={(angle) => change({ angle })}
        />
        <Slider label="柔光宽度" value={rig.width} onChange={(width) => change({ width })} />
        <Slider label="反光板" value={rig.fill} onChange={(fill) => change({ fill })} />
        <Slider label="地面倒影" value={rig.floor} onChange={(floor) => change({ floor })} />
      </details>
    </>
  )
}

const times = () =>
  [
    [
      'day',
      <>
        <Sun />
        {tr('白昼')}
      </>,
    ],
    [
      'dawn',
      <>
        <Sunset />
        {tr('晨昏')}
      </>,
    ],
    [
      'night',
      <>
        <Moon />
        {tr('夜晚')}
      </>,
    ],
  ] as const
const lighting = () =>
  [
    [
      'day',
      <>
        <i className="lamp-day" aria-hidden />
        {tr('标准')}
      </>,
    ],
    [
      'dawn',
      <>
        <i className="lamp-dawn" aria-hidden />
        {tr('暖调')}
      </>,
    ],
    [
      'night',
      <>
        <i className="lamp-night" aria-hidden />
        {tr('冷夜')}
      </>,
    ],
  ] as const
const weather = () =>
  [
    [
      'sun',
      <>
        <Sun />
        {tr('晴天')}
      </>,
    ],
    [
      'cloud',
      <>
        <Cloud />
        {tr('多云')}
      </>,
    ],
    [
      'rain',
      <>
        <CloudRain />
        {tr('雨天')}
      </>,
    ],
  ] as const

/** The editor and road test expose the same light rig and numeric ranges.
 * Changing a studio light must leave the car's own lamps alone. */
export function LightControls({
  value,
  indoor,
  live = false,
  clear,
  onChange,
}: {
  value: Lighting
  indoor: boolean
  live?: boolean
  clear?: boolean
  onChange: (patch: Partial<Lighting>) => void
}) {
  const prefs = useSyncExternalStore(graphics.subscribe, graphics.snapshot)
  const clarity = !!(live ? clear : prefs.clarity)
  const dry = dryVenue(value.route)
  return (
    <div className="lighting-block">
      <Segments
        className={dry ? 'lamp-presets' : ''}
        label={indoor ? '摄影棚灯光' : live ? '时段' : '三维场景时段'}
        value={value.time}
        onChange={(time) => onChange(indoor ? { time, lights: value.lights } : { time })}
        items={dry ? lighting() : times()}
      />
      {indoor && <BoxLights value={value} onChange={onChange} />}
      {!dry && (
        <>
          <Segments
            label={live ? '路试天气' : '天气'}
            value={value.weather}
            onChange={(weather) => onChange({ weather })}
            items={weather()}
          />
          <Slider label="积水" value={value.wetness} onChange={(wetness) => onChange({ wetness })} />
        </>
      )}
      <Slider
        label="曝光"
        min={-2}
        max={2}
        step={0.01}
        percent={false}
        unit="EV"
        digits={2}
        value={value.exposure}
        onChange={(exposure) => onChange({ exposure })}
      />
      <Slider
        label="亮度"
        min={0.1}
        max={2}
        value={value.intensity}
        onChange={(intensity) => onChange({ intensity })}
      />
      {clarity ? (
        <p className="light-clarity">{tr('全景清晰已开启，景深虚化暂停。')}</p>
      ) : value.lens?.aperture !== undefined ? (
        <p className="light-clarity">{tr('景深由光圈控制，ƒ/{0}', value.lens.aperture)}</p>
      ) : (
        <Slider
          label="景深虚化"
          value={value.backgroundBlur}
          onChange={(backgroundBlur) => onChange({ backgroundBlur })}
        />
      )}
      <Toggle
        label={live ? '车辆灯光' : '开启车灯'}
        icon={Lightbulb}
        checked={value.lights}
        onChange={(lights) => onChange({ lights })}
      />
      <CameraPanel clarity={clarity} route={value.route} value={value} live={live} onChange={onChange} />
    </div>
  )
}
