import { t as tr, display } from '../i18n'
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react'
import { Check, ChevronDown, Search, X, LoaderCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { studio } from '../studio/store'
import { faceNames, faces, clamp, type Face, type Asset, type Decal } from '../studio/types'
import { assetById } from '../data/library'
import { pattern, drawLetters } from '../engine/graphics'
import { drawVector } from '../studio/vector'
import { preserveFace, useStudio } from './session'

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> & {
  icon: LucideIcon
  label: string
  size?: number
}
export function IconButton({ icon: Icon, label, size = 19, className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={'icon-button ' + className}
      aria-label={tr(label)}
      title={tr(label)}
      {...props}
    >
      <Icon size={size} />
    </button>
  )
}
export function Spinner() {
  return <LoaderCircle className="spin" size={18} />
}
export function Mark() {
  return (
    <span className="check-mark">
      <Check size={15} strokeWidth={2.7} />
    </span>
  )
}
export function Head({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="section-title">
      <strong>{display(children)}</strong>
      {display(extra)}
    </div>
  )
}
export function Segments<T extends string>({
  value,
  items,
  onChange,
  label,
  className = '',
}: {
  value: T
  items: readonly (readonly [T, ReactNode])[]
  onChange: (k: T) => void
  label: string
  className?: string
}) {
  return (
    <div className={'segments ' + className} role="group" aria-label={tr(label)}>
      {items.map(([k, text]) => (
        <button
          type="button"
          key={k}
          className={k === value ? 'on' : ''}
          aria-pressed={k === value}
          onClick={() => onChange(k)}
        >
          {display(text)}
        </button>
      ))}
    </div>
  )
}
export function Toggle({
  label,
  checked,
  onChange,
  caption,
  icon: Icon,
  disabled,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  caption?: string
  icon?: LucideIcon
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={tr(label)}
      aria-checked={checked}
      disabled={disabled}
      className={'toggle-row' + (checked ? ' checked' : '')}
      onClick={() => onChange(!checked)}
    >
      <span>
        {Icon && <Icon size={18} />}
        {tr(label)}
        {caption && <small>{tr(caption)}</small>}
      </span>
      <i />
    </button>
  )
}
export function SearchBox({
  value,
  onChange,
  placeholder,
  children,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  children?: ReactNode
}) {
  return (
    <div className="search-row">
      <label className="search">
        <Search size={19} />
        <input
          type="search"
          placeholder={tr(placeholder)}
          aria-label={tr(placeholder)}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && <IconButton label="清空搜索" size={15} icon={X} onClick={() => onChange('')} />}
      </label>
      {display(children)}
    </div>
  )
}
export function Select<T extends string>({
  value,
  onChange,
  label,
  items,
}: {
  value: T
  onChange: (v: T) => void
  label: string
  items: readonly (readonly [T, string])[]
}) {
  return (
    <span className="select-box">
      <select aria-label={tr(label)} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {items.map(([id, name]) => (
          <option key={id} value={id}>
            {tr(name)}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </span>
  )
}
export function FaceSelect({
  face,
  onChange = preserveFace,
}: {
  face: Face
  onChange?: (f: Face) => void
}) {
  return (
    <Select value={face} onChange={onChange} label="车身区域" items={faces.map((f) => [f, faceNames[f]])} />
  )
}
export function FaceStrip({
  value,
  onChange = preserveFace,
}: {
  value: Face
  onChange?: (f: Face) => void
}) {
  return (
    <Segments
      label="车身区域"
      className="faces"
      value={value}
      items={faces.map((f) => [f, faceNames[f]])}
      onChange={onChange}
    />
  )
}
export function NumberBox({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = '',
  digits = 0,
  disabled = false,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  min: number
  max: number
  step?: number
  unit?: string
  digits?: number
  disabled?: boolean
}) {
  const [local, set] = useState<string | null>(null)
  const commit = (s: string) => {
    if (s.trim() && Number.isFinite(Number(s))) {
      const next = clamp(Number(s), min, max)
      if (next !== value) onChange(next)
    }
    set(null)
  }
  return (
    <label className="number-box">
      <input
        type="number"
        aria-label={tr(label)}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={local ?? value.toFixed(digits)}
        onChange={(e) => set(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={(e) => {
          if (local !== null) commit(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            e.preventDefault()
            set(null)
          }
        }}
      />
      {unit && <span>{tr(unit)}</span>}
    </label>
  )
}
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  percent = true,
  digits = 0,
  unit = percent ? '%' : '',
  disabled = false,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number
  percent?: boolean
  digits?: number
  unit?: string
  disabled?: boolean
}) {
  const scale = percent ? 100 : 1
  return (
    <div className="slider-row">
      <span>{tr(label)}</span>
      <input
        type="range"
        aria-label={tr(label)}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={value}
        style={
          {
            '--progress': clamp((value - min) / (max - min)) * 100 + '%',
          } as CSSProperties
        }
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={(e) => {
          if (e.button === 0) {
            studio.begin()
            e.currentTarget.setPointerCapture(e.pointerId)
          }
        }}
        onLostPointerCapture={() => studio.finish()}
        onBlur={() => studio.finish()}
      />
      <NumberBox
        value={value * scale}
        min={min * scale}
        max={max * scale}
        step={step * scale}
        digits={digits}
        onChange={(value) => onChange(value / scale)}
        unit={unit}
        disabled={disabled}
        label={tr('{0}数值', tr(label))}
      />
    </div>
  )
}
export function PatternArt({ asset }: { asset: Asset }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { paint } = useStudio().project
  useEffect(() => {
    const el = canvas.current!
    el.width = 460
    el.height = Math.round((el.width * asset.height) / asset.width)
    const ctx = el.getContext('2d')!
    ctx.clearRect(0, 0, el.width, el.height)
    pattern(ctx, asset.id, paint, el.width, el.height)
  }, [asset, paint])
  return <canvas ref={canvas} className="pattern-image" aria-hidden="true" />
}
export function LayerThumb({ layer }: { layer: Decal }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { project } = useStudio()
  const a = assetById(layer.assetId, project)
  useEffect(() => {
    if (layer.kind !== 'text' && !layer.vector) return
    const el = canvas.current!
    el.width = 240
    el.height = clamp(Math.round(240 / layer.ratio), 1, 320)
    const ctx = el.getContext('2d')!
    if (layer.vector) drawVector(ctx, layer.vector, el.width, el.height)
    else drawLetters(ctx, layer, el.width, el.height)
    // Repositioning a group leaves all thumbnail pixels unchanged.
  }, [
    layer.kind,
    layer.vector,
    layer.ratio,
    layer.font,
    layer.fontId,
    layer.curve,
    layer.text,
    layer.subtitle,
    layer.color,
    layer.stroke,
    layer.outline,
    layer.spacing,
  ])
  return (
    <span className="layer-thumb">
      {layer.kind === 'text' || layer.vector ? (
        <canvas ref={canvas} />
      ) : a?.thumb ? (
        <img draggable={false} src={a.thumb} alt="" />
      ) : a ? (
        <PatternArt asset={a} />
      ) : null}
    </span>
  )
}
