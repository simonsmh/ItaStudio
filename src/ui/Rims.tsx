import { compatibleWheels, wheelCapabilities } from '../studio/wheelCalibration'
import { t as tr, display } from '../i18n'
import { memo, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CarFront, Check, RotateCcw, Undo2, ZoomIn } from 'lucide-react'
import { carById } from '../data/library'
import { mix } from '../studio/colors'
import { studio } from '../studio/store'
import {
  wheelStyles,
  wheelFinishes,
  type CameraState,
  type WheelFinish,
  type WheelSpec,
  type WheelStyle,
} from '../studio/types'
import { Head, Mark, Segments } from './Common'
import { go, openPanel, restoreCamera, safe, useStudio, viewport } from './session'
import './rims.css'

const defaultWheel: WheelSpec = { style: 'stock', finish: 'satin' }
const silver = '#aab0bb'
const finishNames: Record<WheelFinish, string> = { satin: '缎面', polished: '抛光', matte: '哑光' }
const finishes = wheelFinishes.map((f) => [f, finishNames[f]] as const)
const colors = [
  ['白银', '#e0e3e8'],
  ['缎银灰', silver],
  ['枪灰', '#515866'],
  ['曜石黑', '#181a21'],
  ['锻造金', '#d8a343'],
  ['赤铜', '#b96c45'],
  ['赛道红', '#eb3439'],
  ['日落橙', '#ff7a25'],
  ['荧光黄', '#c5ec41'],
  ['冰川蓝', '#43ccef'],
  ['电光紫', '#9652f9'],
  ['霓虹粉', '#ff4ba1'],
] as const

// One blade per profile. The three paths describe the front plane, undercut
// and a narrow machined edge. Counts and forks follow the corresponding meshes.
type Profile = { name: string; count: number; blade: string; bevel: string; edge: string }
const profiles: Record<WheelStyle, Profile> = {
  stock: {
    name: '原厂',
    count: 10,
    blade: 'M-6 -17 Q-2 -43 -12 -80 L12 -80 Q2 -43 6 -17 Z',
    bevel: 'M-6 -17 Q-2 -43 -12 -80 L-5 -76 L-1 -29 Z',
    edge: 'M-3 -21 Q0 -47 -7 -79 M4 -22 Q1 -44 10 -78',
  },
  five: {
    name: '五辐',
    count: 5,
    blade: 'M-14 -15 Q-11 -28 -9 -64 L-12 -81 L12 -81 L9 -64 Q11 -28 14 -15 Z',
    bevel: 'M-14 -15 L-10 -65 L-12 -81 L-6 -72 L-8 -19 Z M3 -29 L3 -68 L6 -72 L7 -32 Z',
    edge: 'M-8 -21 L-6 -72 L-10 -80 M11 -21 L9 -62 L11 -79',
  },
  split: {
    name: '双五辐',
    count: 5,
    blade: 'M-11 -17 L-9 -37 L-25 -78 L-14 -80 L0 -44 L14 -80 L25 -78 L9 -37 L11 -17 Z',
    bevel: 'M-11 -17 L-9 -37 L-25 -78 L-20 -76 L-5 -37 L-6 -20 Z M4 -43 L15 -79 L19 -77 L5 -36 Z',
    edge: 'M-6 -22 L-5 -36 L-21 -77 M1 -42 L15 -79 M9 -19 L7 -36 L23 -76',
  },
  mesh: {
    name: '交叉网辐',
    count: 10,
    blade: 'M-5 -18 L-5 -32 L-37 -73 L-29 -77 L0 -40 L29 -77 L37 -73 L5 -32 L5 -18 Z',
    bevel: 'M-5 -19 L-5 -32 L-37 -73 L-33 -74 L-2 -34 L-2 -20 Z M3 -39 L29 -77 L31 -75 L3 -34 Z',
    edge: 'M-2 -20 L-2 -33 L-33 -74 M4 -34 L33 -74',
  },
  aero: {
    name: '空力盘',
    count: 10,
    blade: 'M-11 -24 Q-17 -37 -8 -62 L3 -82 L37 -73 Q6 -51 4 -26 L4 -22 Z',
    bevel:
      'M-11 -27 Q-17 -39 -8 -62 L3 -82 L9 -80 Q-12 -44 -7 -28 Z M-1 -39 Q10 -64 23 -74 L35 -73 Q12 -56 3 -33 Z',
    edge: 'M-8 -35 Q-9 -53 8 -80 M4 -35 Q13 -57 31 -73',
  },
  rally: {
    name: '多辐',
    count: 16,
    blade: 'M-4.8 -17 Q-2.1 -48 -5.4 -81 L5.4 -81 Q2.1 -48 4.8 -17 Z',
    bevel: 'M-4.8 -17 Q-2.1 -48 -5.4 -81 L-2 -76 L-1.4 -19 Z',
    edge: 'M-1.3 -21 L-1.6 -78',
  },
}

function radial(count: number, id: string, offset = 0) {
  return Array.from({ length: count }, (_, i) => (
    <use href={'#' + id} key={i} transform={`rotate(${offset + (i * 360) / count})`} />
  ))
}

// SVG previews share geometry between colours and stay sharp at high DPR. A
// local id prefix keeps the six independent material gradients from colliding.
const Preview = memo(function Preview({ style, color, finish }: Required<WheelSpec>) {
  const id = useId()
  const ref = (key: string) => `url(#${id}${key})`
  const profile = profiles[style]
  const polished = finish === 'polished',
    matte = finish === 'matte'
  const specular = polished ? 0.89 : matte ? 0.16 : 0.42
  const highlight = mix(color, '#ffffff', specular)
  const shadow = mix(color, '#02040b', matte ? 0.3 : 0.64)
  const bevel = mix(color, '#060810', matte ? 0.36 : 0.54)
  const edge = mix(color, '#ffffff', matte ? 0.25 : polished ? 0.97 : 0.68)
  return (
    <svg className="rim-preview" viewBox="-101 -101 202 202" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={id + 'tyre'}>
          <stop offset=".86" stopColor="#040508" />
          <stop offset=".92" stopColor="#24252d" />
          <stop offset=".955" stopColor="#14151a" />
          <stop offset="1" stopColor="#08080e" />
        </radialGradient>
        <linearGradient id={id + 'lip'} x1="0" y1=".08" x2=".79" y2="1">
          <stop stopColor={edge} />
          <stop offset=".16" stopColor={color} />
          <stop offset=".29" stopColor={highlight} />
          <stop offset=".52" stopColor={shadow} />
          <stop offset=".73" stopColor={color} />
          <stop offset=".91" stopColor={edge} />
          <stop offset="1" stopColor={bevel} />
        </linearGradient>
        <linearGradient id={id + 'blade'} x1=".17" y1="0" x2=".82" y2="1">
          <stop stopColor={shadow} />
          <stop offset=".1" stopColor={color} />
          <stop offset=".29" stopColor={highlight} />
          <stop offset=".52" stopColor={color} />
          <stop offset=".64" stopColor={polished ? shadow : mix(color, bevel, 0.47)} />
          <stop offset=".88" stopColor={color} />
          <stop offset="1" stopColor={bevel} />
        </linearGradient>
        <linearGradient id={id + 'disc'} x1=".2" y1="0" x2=".8" y2="1">
          <stop stopColor="#20232d" />
          <stop offset=".29" stopColor="#737885" />
          <stop offset=".57" stopColor="#282c35" />
          <stop offset=".83" stopColor="#585c65" />
          <stop offset="1" stopColor="#1a1f27" />
        </linearGradient>
        <linearGradient id={id + 'light'} x1=".23" y1="0" x2=".58" y2="1">
          <stop stopColor="#fff" stopOpacity={specular * 0.8} />
          <stop offset=".45" stopColor="#eef2ff" stopOpacity="0" />
          <stop offset="1" stopColor="#020719" stopOpacity=".4" />
        </linearGradient>
        <g id={id + 'spoke'} strokeLinejoin="round">
          <path d={profile.blade} fill={ref('blade')} stroke={bevel} strokeWidth="2.4" />
          <path d={profile.bevel} fill={bevel} />
          <path d={profile.edge} fill="none" stroke={edge} strokeWidth="1.25" />
        </g>
        <g id={id + 'drill'} fill="#11141c">
          <circle cy="-56" r="1.85" />
          <circle cx="4" cy="-48" r="1.6" />
        </g>
        <g id={id + 'lug'}>
          <circle cy="-14" r="4.55" fill={shadow} stroke={edge} strokeWidth=".65" />
          <path d="M0 -17 L2.6 -15.5 L2.6 -12.5 L0 -11 L-2.6 -12.5 L-2.6 -15.5 Z" fill={ref('lip')} />
        </g>
      </defs>
      <circle r="99" fill={ref('tyre')} stroke="#565764" strokeWidth="1.3" />
      <circle r="95" fill="none" stroke="#373a44" strokeWidth="3" strokeDasharray=".8 3.2" />
      <circle r="89" fill={ref('lip')} stroke="#06070a" strokeWidth="1.6" />
      <circle r="83" fill="#0c0e16" stroke={shadow} strokeWidth="3" />
      <circle r="73" fill="none" stroke="#2d303c" strokeWidth="6" />
      <circle r="63" fill={ref('disc')} stroke="#0d1017" strokeWidth="2" />
      <circle r="59" fill="none" stroke="#dce8fc" opacity=".26" />
      <circle r="40" fill="#1e2028" stroke="#838690" strokeWidth=".8" />
      {radial(22, id + 'drill')}
      <g transform="rotate(86)">
        <path
          d="M-15 -47 Q-21 -56 -20 -65 Q-15 -73 15 -69 L21 -60 L13 -47 Z"
          fill="#b92a2e"
          stroke="#641920"
          strokeWidth="2"
        />
        <path d="M-14 -64 L13 -64 M-12 -59 L11 -59" stroke="#ff8780" strokeWidth="1.7" />
      </g>
      {radial(profile.count, id + 'spoke', 90)}
      {style === 'aero' && <circle r="42" fill={ref('blade')} />}
      <circle r="81" fill="none" stroke={ref('lip')} strokeWidth="3.5" />
      <circle r="87" fill="none" stroke={edge} strokeWidth={polished ? 2.1 : 0.9} />
      {style === 'mesh' && (
        <circle
          r="84"
          fill="none"
          stroke="#ecedf2"
          strokeWidth="2.7"
          strokeDasharray=".1 17.5"
          strokeLinecap="round"
        />
      )}
      <circle r="25" fill={ref('lip')} stroke={bevel} strokeWidth="1.7" />
      <circle r="22" fill={ref('blade')} />
      <g transform="scale(1.12)">{radial(5, id + 'lug', 126)}</g>
      <circle r="8.5" fill="#11121c" stroke={edge} strokeWidth="1.2" />
      <path d="M-5 3.5 L0 -3.5 M-.5 3.5 L4.5 -3.5" stroke="#f4f3fb" strokeWidth="1.8" />
      <circle r="88" fill={ref('light')} />
    </svg>
  )
})

type Inspection = { angle: 'side' | 'front'; previous: CameraState }
function WheelTools({ canReset }: { canReset: boolean }) {
  const [inspection, setInspection] = useState<Inspection>()
  const detail = useRef<CameraState>(undefined)
  const view = (angle: Inspection['angle']) =>
    safe(() => {
      const stage = viewport.stage
      if (!stage) throw Error('请等待车辆加载完成')
      if (inspection?.angle === angle) {
        restoreCamera(inspection.previous)
        setInspection(undefined)
        return
      }
      const previous = inspection?.previous ?? stage.cameraState
      if (angle === 'front') {
        detail.current = stage.focusWheel()
        studio.face('left')
      } else go('left')
      setInspection({ angle, previous })
    })
  const side = inspection?.angle === 'side'
  const front = inspection?.angle === 'front'
  useEffect(() => {
    if (!front) return
    // Refit the close-up after the viewport has measured the new phone layout.
    // A subsequent pan or zoom replaces cameraState and releases this lock.
    let frame = 0
    const refit = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const stage = viewport.stage
        if (!stage || stage.cameraState !== detail.current || stage.isExporting) return
        if (stage.canvas.dataset.state === 'ready') detail.current = safe(() => stage.focusWheel())
      })
    }
    window.addEventListener('resize', refit)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', refit)
    }
  }, [front])
  return (
    <div className="rim-toolbar">
      <button
        aria-label={side ? tr('返回原视角') : tr('整车侧视')}
        title={side ? tr('返回原视角') : tr('整车侧视')}
        onClick={() => view('side')}
      >
        {side ? <Undo2 /> : <CarFront />}
        {side ? tr('返回') : tr('侧视')}
      </button>
      <button onClick={() => view('front')}>
        {front ? <Undo2 /> : <ZoomIn />}
        {front ? tr('返回原视角') : tr('前轮特写')}
      </button>
      <button
        disabled={!canReset}
        onClick={() => studio.setWheels()}
        title={tr('恢复原车轮毂的款式、颜色和质感')}
      >
        <RotateCcw />
        {tr('恢复原厂')}
      </button>
    </div>
  )
}

type Picker = (color: string, change: (color: string) => void, original: boolean) => ReactNode
export function Rims({ picker }: { picker: Picker }) {
  const { project } = useStudio()
  const car = carById(project)
  const caps = wheelCapabilities(car)
  const spec = compatibleWheels(car, project.wheels) ?? defaultWheel
  const { style, finish } = spec
  const color = spec.color?.toLowerCase()
  const original = style === 'stock' && !color
  const tone = original ? undefined : (color ?? silver)
  const colorName = original ? '原厂色' : (colors.find(([, c]) => c === tone)?.[0] ?? '自定义')
  const change = (patch: Partial<WheelSpec>) => studio.setWheels({ ...spec, ...patch })
  if (!caps.color) {
    return (
      <div
        className="sections rims-panel"
        role="tabpanel"
        id="panel-rims"
        aria-labelledby="appearance-rims"
      >
        <section className="rim-unavailable">
          <Preview style="stock" finish="satin" color={silver} />
          <Head>{tr(caps.animate ? '原厂车轮 · 支持动态路试' : '该车型暂不支持轮毂定制')}</Head>
          <p>{tr(caps.reason)}</p>
          {caps.animate && <WheelTools canReset={Boolean(project.wheels)} key={project.carId} />}
          <button className="subtle wide" onClick={() => studio.ui({ dialog: 'vehicleImport' })}>
            {tr('导入本地 GLB')}
          </button>
          <button className="subtle wide" onClick={() => openPanel('vehicles')}>
            <CarFront size={17} />
            {tr('选择内置车型')}
          </button>
        </section>
      </div>
    )
  }
  return (
    <div className="sections rims-panel" role="tabpanel" id="panel-rims" aria-labelledby="appearance-rims">
      <section>
        <WheelTools canReset={Boolean(project.wheels)} key={project.carId} />
        {car.source && <p className="hint">{tr(caps.reason)}</p>}
        <div role="group" aria-label={tr('轮毂样式')} className="rim-styles">
          {wheelStyles.map((id) => (
            <button
              key={id}
              aria-pressed={id === style}
              disabled={id !== 'stock' && !caps.styles}
              onClick={() => change({ style: id })}
              title={
                id === 'stock'
                  ? tr('原厂样式以当前车型为准')
                  : !caps.styles
                    ? tr(caps.reason)
                    : tr(profiles[id].name)
              }
            >
              <Preview style={id} color={color ?? (id === 'stock' ? '#646976' : silver)} finish={finish} />
              <span>{tr(profiles[id].name)}</span>
              {id === style && <Mark />}
            </button>
          ))}
        </div>
        <Segments
          label="轮毂质感"
          items={finishes}
          value={finish}
          onChange={(finish) => change({ finish })}
        />
      </section>
      <section className="rim-colors">
        <Head
          extra={
            color && (
              <button className="rim-clear" onClick={() => change({ color: undefined })}>
                <RotateCcw size={13} />
                {style === 'stock' ? tr('原厂色') : tr('默认银灰')}
              </button>
            )
          }
        >
          {tr('轮毂色')} <small>{display(colorName)}</small>
        </Head>
        <div className="rim-swatches" role="group" aria-label={tr('轮毂色卡')}>
          {colors.map(([name, c]) => (
            <button
              key={name}
              style={{ backgroundColor: c }}
              aria-label={display(name)}
              title={name + ' · ' + c.toUpperCase()}
              aria-pressed={tone === c}
              onClick={() => change({ color: c })}
            >
              {tone === c && <Check />}
            </button>
          ))}
        </div>
        <div className="rim-body-colors" role="group" aria-label={tr('沿用车身配色')}>
          {(
            [
              ['base', '底漆'],
              ['primary', '主色'],
              ['accent', '辅色'],
              ['line', '描线'],
            ] as const
          ).map(([key, label]) => {
            const c = project.paint[key]
            return (
              <button
                key={key}
                aria-label={tr('沿用车身') + display(label)}
                aria-pressed={tone === c.toLowerCase()}
                onClick={() => change({ color: c })}
              >
                <i style={{ backgroundColor: c }} />
                {display(label)}
              </button>
            )
          })}
        </div>
        {display(picker(color ?? silver, (c) => change({ color: c }), original))}
      </section>
    </div>
  )
}
