import { t as tr } from '../i18n'
import { useSyncExternalStore } from 'react'
import { graphics } from '../studio/graphics'
import { Cloud, CloudRain, Lightbulb, Moon, Sun, Sunset } from 'lucide-react'
import { scenes } from '../data/scenes'
import type { RoadOptions } from '../studio/drive'
import { Segments, Slider, Toggle } from './Common'

export const sceneChoices = [
  ...scenes.filter((scene) => scene.id === 'studio'),
  ...scenes.filter((scene) => scene.id !== 'studio'),
]

type Lighting = Pick<
  RoadOptions,
  'time' | 'weather' | 'wetness' | 'exposure' | 'intensity' | 'backgroundBlur' | 'lights'
>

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
  const clarity = live ? clear : prefs.clarity
  return (
    <div className="lighting-block">
      <Segments
        className={indoor ? 'lamp-presets' : ''}
        label={indoor ? '摄影棚灯光' : live ? '时段' : '三维场景时段'}
        value={value.time}
        onChange={(time) => onChange(indoor ? { time, lights: value.lights } : { time })}
        items={indoor ? lighting() : times()}
      />
      {!indoor && (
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
    </div>
  )
}
