import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronDown, RotateCcw } from 'lucide-react'
import { t as tr } from '../i18n'
import { assessWheels, sourceReversed, type WheelSource } from '../engine/wheelCalibration'
import {
  wheelReason,
  type WheelAdjustment,
  type WheelHub,
  type AxleAdjustment,
  type WheelCalibration,
} from '../studio/wheelCalibration'
import { NumberBox, Toggle } from './Common'
import './wheelCalibration.css'

type Props = {
  source: WheelSource
  rotation: number
  length: number
  body: string[]
  value?: WheelAdjustment
  onChange: (value?: WheelAdjustment) => void
}
const status: Record<WheelCalibration['mode'], string> = {
  styles: '可更换轮毂',
  color: '可调整轮毂颜色',
  spin: '可滚动和转向',
  locked: '保留原厂轮组',
}

const controls = [
  ['x', '轮心纵向偏移', 12],
  ['y', '轮心高度偏移', 12],
  ['z', '轮心向外偏移', 14],
  ['radius', '滚动半径修正', 12],
  ['bead', '轮辋半径修正', 12],
  ['depth', '轮辋外沿偏移', 12],
] as const

/** The points are measured vertices in the tyre's frame, not a stock image
 * of an idealised wheel. The two views show the circle and the outer lip. */
function Section({
  sample,
  hub,
  base,
  flip,
}: {
  sample: Float32Array
  hub: WheelHub
  base: WheelHub
  flip: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c) return
    c.clearRect(0, 0, 640, 390)
    c.lineWidth = 1
    c.strokeStyle = '#ddd6ff13'
    c.beginPath()
    for (let x = 0; x <= 640; x += 25) {
      c.moveTo(x, 0)
      c.lineTo(x, 390)
    }
    for (let y = 0; y <= 390; y += 25) {
      c.moveTo(0, y)
      c.lineTo(640, y)
    }
    c.stroke()
    const r = 157,
      x = 186,
      y = 196,
      z = 505
    const scale = r / base.radius
    const cx = x + (hub.x - base.x) * scale
    const cy = y - (hub.y - base.y) * scale
    const cz = z + (hub.z - base.z) * scale
    const radius = hub.radius * scale,
      bead = hub.bead * scale
    // Keep tyre, machined surfaces, brake and hub visually distinct.
    const colors = ['#c8c5da9c', '#ed907cb5', '#aea6c39c', '#e8e2ffcb']
    for (let i = 0; i < sample.length; i += 4) {
      c.fillStyle = colors[sample[i + 3] / 4]
      const u = sample[i] * r * (flip ? -1 : 1),
        v = sample[i + 1] * r,
        d = sample[i + 2] * r
      c.fillRect(x + u - 1.3, y - v - 1.3, 2.6, 2.6)
      c.fillRect(z + d - 1.3, y - v - 1.3, 2.6, 2.6)
    }
    c.lineWidth = 2
    c.strokeStyle = '#e5dbff4d'
    c.beginPath()
    c.moveTo(374, 20)
    c.lineTo(374, 370)
    c.stroke()
    c.strokeStyle = '#bb97ff'
    c.beginPath()
    c.arc(cx, cy, radius, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.moveTo(cx - 22, cy)
    c.lineTo(cx + 22, cy)
    c.moveTo(cx, cy - 22)
    c.lineTo(cx, cy + 22)
    c.moveTo(cz - 22, cy)
    c.lineTo(cz + 22, cy)
    c.moveTo(cz, cy - 22)
    c.lineTo(cz, cy + 22)
    c.stroke()
    c.setLineDash([7, 6])
    c.beginPath()
    c.rect(cz - (hub.width * scale) / 2, cy - radius, hub.width * scale, radius * 2)
    c.stroke()
    c.setLineDash([])
    if (bead) {
      c.strokeStyle = '#7fe7d1'
      c.lineWidth = 2.5
      c.beginPath()
      c.arc(cx, cy, bead, 0, Math.PI * 2)
      c.stroke()
      const lip = cz + hub.depth * scale
      c.beginPath()
      c.moveTo(lip - 15, cy - bead)
      c.lineTo(lip, cy - bead)
      c.lineTo(lip, cy + bead)
      c.lineTo(lip - 15, cy + bead)
      c.stroke()
    }
  }, [sample, hub, base, flip])
  return (
    <figure className="wheel-section">
      <canvas ref={ref} width={640} height={390} role="img" aria-label={tr('轮胎与轮辋实测网格')} />
      <figcaption>
        <span>
          {tr('轮胎外径')} · Ø {Math.round(hub.radius * 2000)} mm
        </span>
        {hub.bead > 0 && (
          <span>
            {tr('轮辋外径')} · Ø {Math.round(hub.bead * 2000)} mm
          </span>
        )}
      </figcaption>
    </figure>
  )
}

function Offset({
  field,
  range,
  label,
  edit,
  set,
}: {
  field: keyof AxleAdjustment
  range: number
  label: string
  edit?: AxleAdjustment
  set: (v: number) => void
}) {
  const value = edit?.[field] ?? 0
  return (
    <div className="wheel-offset">
      <span>{tr(label)}</span>
      <input
        type="range"
        aria-label={tr(label)}
        value={value}
        min={-range}
        max={range}
        step={1}
        style={{ '--progress': ((value + range) * 50) / range + '%' } as CSSProperties}
        onChange={(e) => set(Number(e.currentTarget.value))}
      />
      <NumberBox
        label={tr('{0}数值', tr(label))}
        value={value}
        onChange={(v) => set(Math.round(v))}
        min={-range}
        max={range}
        unit="mm"
      />
    </div>
  )
}

export function WheelCalibrationPanel({ source, rotation, length, body, value, onChange }: Props) {
  const [axle, select] = useState<'front' | 'rear'>('front')
  const origin = assessWheels(source, rotation, length, body)
  const current = assessWheels(source, rotation, length, body, value)
  const flip = sourceReversed(source, rotation)
  const i = axle === 'front' ? 0 : 2
  const wheel = source.hubs[flip ? 3 - i : i]
  const base = origin.hubs[i],
    hub = current.hubs[i]
  const edit = value?.[axle]
  const available = origin.mode !== 'locked'
  const heading = (
    <div className="wheel-status">
      <strong>{tr('轮轴校准')}</strong>
      <span data-active={current.mode !== 'locked'}>{tr(status[current.mode])}</span>
      {current.hubs.length === 4 && (
        <small>
          {tr('识别置信度')} {Math.round(current.confidence * 100)}%
        </small>
      )}
    </div>
  )
  const message = <p className="wheel-reason">{tr(wheelReason(current.reason))}</p>
  if (!available)
    return (
      <div className="wheel-check">
        {heading}
        {message}
      </div>
    )
  return (
    <details className="wheel-check">
      <summary>
        {heading}
        <ChevronDown size={17} />
      </summary>
      <div className="wheel-config">
        <div className="wheel-intro">
          {message}
          <Toggle
            label="启用轮轴适配"
            checked={!value?.disabled}
            onChange={(v) => onChange({ ...value, disabled: !v })}
          />
        </div>
        {!value?.disabled && (
          <>
            <div className="wheel-select">
              <div role="group" aria-label={tr('选择轮轴')}>
                <button type="button" aria-pressed={axle === 'front'} onClick={() => select('front')}>
                  {tr('前轴')}
                </button>
                <button type="button" aria-pressed={axle === 'rear'} onClick={() => select('rear')}>
                  {tr('后轴')}
                </button>
              </div>
              <button
                type="button"
                disabled={!value?.front && !value?.rear}
                onClick={() => onChange(undefined)}
              >
                <RotateCcw size={14} />
                {tr('恢复实测值')}
              </button>
            </div>
            <div className="wheel-grid">
              <div className="wheel-scan">
                <Section sample={wheel.trace} hub={hub ?? base} base={base} flip={flip} />
                <p>
                  {tr('轮胎材质')} <bdi>{origin.tyres.join(' · ')}</bdi>
                </p>
                {!!origin.rims.length && (
                  <p>
                    {tr('轮辋材质')} <bdi>{origin.rims.join(' · ')}</bdi>
                  </p>
                )}
              </div>
              <div className="wheel-controls" key={axle}>
                {controls.map(
                  ([key, label, range]) =>
                    (origin.mode === 'styles' || (key !== 'bead' && key !== 'depth')) && (
                      <Offset
                        key={key}
                        field={key}
                        label={label}
                        range={range}
                        edit={edit}
                        set={(n) => onChange({ ...value, [axle]: { ...edit, [key]: n } })}
                      />
                    ),
                )}
                <p>{tr('同轴左右轮同步微调。紫色为轮胎，薄荷色为轮辋。')}</p>
              </div>
            </div>
          </>
        )}
      </div>
    </details>
  )
}
