import { t as tr, display } from '../i18n'
import { Activity, useEffect, useRef, useState } from 'react'
import {
  Check,
  Copy,
  Disc3,
  Download,
  Split,
  Paintbrush,
  Pipette,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Columns2,
} from 'lucide-react'
import { assetName } from '../i18n'
import { assetById } from '../data/library'
import { hex, rgb, recommendations } from '../studio/colors'
import { paintEffects, type PaintEffect } from '../engine/paintEffect'
import './materials.css'
import { initialPaint } from '../studio/layout'
import {
  clamp,
  faceNames,
  skinOn,
  skinOpacityOn,
  skinLayoutOn,
  uvNames,
  finishNames,
  type Finish,
  type Scheme,
} from '../studio/types'
import { studio } from '../studio/store'
import { Head, IconButton, Segments, Slider } from './Common'
import { activeHero, colorsFor, copyText, useStudio } from './session'
import { schemesText } from './Library'
import { Rims } from './Rims'

type Slot = 'base' | 'primary' | 'accent' | 'line'
const slots: [Slot, string][] = [
  ['base', '底漆'],
  ['primary', '主色'],
  ['accent', '辅色'],
  ['line', '描线'],
]
const finishes = Object.entries(finishNames) as [Finish, string][]
const startColors = ['#6a21d3', '#a273ef', '#d1bcff', '#f8f6ff', '#ef95d1', '#281c50', '#171622']
export function fromHsv(h: number, s: number, v: number) {
  const chan = (n: number) => {
    const k = (n + h / 60) % 6
    return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))
  }
  return hex([chan(5), chan(3), chan(1)])
}
export function toHsv(value: string, prev = 266) {
  const [r, g, b] = rgb(value).map((x) => x / 255)
  const v = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = v - min
  const h = d
    ? ((v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360
    : prev
  return [h, v ? d / v : 0, v]
}
function ColorPicker({
  value,
  label,
  change,
  original = false,
  hexFirst = false,
}: {
  value: string
  label: string
  change: (c: string) => void
  original?: boolean
  hexFirst?: boolean
}) {
  const [[h, s, v], set] = useState(() => toHsv(value))
  const [code, input] = useState<string | null>(null)
  const latest = useRef(value)
  const picker = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (value !== latest.current) {
      set(([h]) => toHsv(value, h))
      latest.current = value
    }
  }, [value])
  const color = (h: number, s: number, v: number) => {
    const c = fromHsv(h, s, v)
    set([h, s, v])
    latest.current = c
    if (original || c !== value) change(c)
  }
  const move = (e: React.PointerEvent) => {
    const el = e.currentTarget,
      r = el.getBoundingClientRect()
    color(h, clamp((e.clientX - r.left) / r.width), clamp((r.bottom - e.clientY) / r.height))
  }
  const finish = () => {
    studio.finish()
    studio.rememberColor(latest.current)
  }
  const submit = (raw: string) => {
    const text = raw.trim().replace('#', '')
    if (!/^[a-fA-F0-9]{6}$/.test(text)) {
      studio.notify('请输入 6 位十六进制颜色值', true)
      input(null)
      return
    }
    const c = '#' + text.toLowerCase()
    if (original || c !== value) {
      change(c)
      studio.rememberColor(c)
    }
    input(null)
  }
  const eyedrop = async () => {
    const Eye = (window as Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } })
      .EyeDropper
    if (!Eye) {
      picker.current?.click()
      return
    }
    try {
      submit((await new Eye().open()).sRGBHex)
    } catch {
      /* picker cancelled */
    }
  }
  const field = (
    <div className="hex-row">
      <label className="field">
        <span>#</span>
        <input
          value={code ?? (original ? '' : value.slice(1).toUpperCase())}
          placeholder={original ? tr('自定义色值') : undefined}
          spellCheck={false}
          maxLength={7}
          aria-label={tr(label) + tr('色值')}
          onFocus={(e) => e.target.select()}
          onChange={(e) => input(e.target.value)}
          onBlur={(e) => {
            if (code !== null) submit(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              e.preventDefault()
              input(null)
            }
          }}
        />
        <IconButton
          icon={Copy}
          label="复制色值"
          disabled={original}
          size={16}
          onClick={() => void copyText(value.toUpperCase())}
        />
      </label>
      <input
        type="color"
        ref={picker}
        className="native-color"
        hidden
        value={value}
        onChange={(e) => submit(e.target.value)}
      />
      <IconButton
        className="subtle"
        icon={Pipette}
        label="从屏幕取色或打开系统选色器"
        size={17}
        onClick={() => void eyedrop()}
      />
    </div>
  )
  return (
    <>
      {hexFirst && field}
      <div
        className="color-square"
        role="application"
        aria-label={tr('调整') + tr(label) + tr('饱和度和明度')}
        style={{ backgroundColor: 'hsl(' + h + ' 100% 50%)' }}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            studio.begin()
            move(e)
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
        }}
        onLostPointerCapture={finish}
      >
        <i style={{ backgroundColor: value, left: s * 100 + '%', top: (1 - v) * 100 + '%' }} />
      </div>
      <input
        type="range"
        className="hue-range"
        min="0"
        max="360"
        step="1"
        value={h}
        aria-label={tr('色相')}
        onChange={(e) => color(Number(e.target.value), s, v)}
        onPointerDown={(e) => {
          studio.begin()
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onLostPointerCapture={finish}
      />
      {!hexFirst && field}
    </>
  )
}
const parts = [
  ['paint', '车漆', Paintbrush],
  ['rims', '轮毂', Disc3],
] as const

export function PaintPanel() {
  const [part, setPart] = useState<'paint' | 'rims'>('paint')
  return (
    <>
      <div role="tablist" className="library-tabs paint-tabs" aria-label={tr('外观部件')}>
        {parts.map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            id={'appearance-' + id}
            tabIndex={part === id ? 0 : -1}
            aria-selected={part === id}
            aria-controls={'panel-' + id}
            onClick={() => setPart(id)}
            onKeyDown={(e) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
              e.preventDefault()
              const target =
                e.key === 'Home' ? 'paint' : e.key === 'End' ? 'rims' : id === 'paint' ? 'rims' : 'paint'
              setPart(target)
              document.getElementById('appearance-' + target)?.focus()
            }}
          >
            <Icon />
            {display(label)}
          </button>
        ))}
      </div>
      <Activity mode={part === 'paint' ? 'visible' : 'hidden'}>
        <BodyPaint />
      </Activity>
      <Activity mode={part === 'rims' ? 'visible' : 'hidden'}>
        <Rims
          picker={(value, change, original) => (
            <ColorPicker label="轮毂" value={value} change={change} original={original} hexFirst />
          )}
        />
      </Activity>
    </>
  )
}

const materialNames: Record<PaintEffect, string> = {
  none: '标准漆',
  metallic: '金属闪粉',
  pearl: '珠光',
  chameleon: '变色龙',
  carbon: '碳纤维',
  orangePeel: '橘皮',
}

function BodyPaint() {
  const { project, recent } = useStudio()
  const { paint, skin } = project
  const [slot, choose] = useState<Slot>('base')
  const [scheme, setScheme] = useState<Scheme>(project.settings.scheme)
  const [colors, put] = useState<string[]>([])
  const [swatch, select] = useState<string>()
  const a = activeHero()
  useEffect(() => {
    let canceled = false
    void colorsFor(a)
      .then((data) => {
        if (!canceled) {
          put(data)
          select(data[0])
        }
      })
      .catch(() => put([paint.primary]))
    return () => {
      canceled = true
    }
  }, [a])
  function change(value: string) {
    studio.paint({ [slot]: value })
  }
  const choices = recommendations(swatch || colors[0] || paint.primary, scheme)
  const current = skin && skin.carId === project.carId ? assetById(skin.assetId, project) : null
  return (
    <div
      className="sections paint-panel"
      role="tabpanel"
      id="panel-paint"
      aria-labelledby="appearance-paint"
    >
      <section>
        <Segments
          value={paint.finish}
          label="漆面质感"
          items={finishes}
          onChange={(finish) => studio.paint({ finish })}
        />
        <div className="substance-swatches" role="group" aria-label={tr('底漆材质')}>
          {paintEffects.map((id) => (
            <button
              key={id}
              aria-pressed={(paint.paintEffect ?? 'none') === id}
              onClick={() => {
                if (id !== (paint.paintEffect ?? 'none')) studio.paint({ paintEffect: id })
              }}
            >
              <i aria-hidden="true" className={'paint-chip ' + id} />
              {tr(materialNames[id])}
            </button>
          ))}
        </div>
        <button className="subtle wide" onClick={() => studio.ui({ dialog: 'compare' })}>
          <Columns2 size={16} />
          {tr('对比漆面')}
        </button>
        <div className="color-slots">
          {slots.map(([key, label]) => (
            <button aria-pressed={slot === key} key={key} onClick={() => choose(key)}>
              <i style={{ background: paint[key] }} />
              {tr(label)}
            </button>
          ))}
        </div>
        <ColorPicker
          key={slot}
          label={slots.find((k) => k[0] === slot)![1]}
          value={paint[slot]}
          change={change}
        />
        <Head
          extra={
            <IconButton
              label="重置车漆"
              size={16}
              icon={RotateCcw}
              onClick={() => studio.paint({ ...initialPaint, paintEffect: 'none' })}
            />
          }
        >
          {recent.length ? tr('最近使用') : tr('常用色')}
        </Head>
        <div className="swatches">
          {[...new Set([...recent, ...startColors])].slice(0, 7).map((c) => (
            <button
              key={c}
              style={{ background: c }}
              title={tr(c)}
              className={paint[slot] === c ? 'used' : ''}
              onClick={() => {
                change(c)
                studio.rememberColor(c)
              }}
            />
          ))}
        </div>
      </section>
      <section>
        <Slider label="清漆强度" value={paint.coat} onChange={(coat) => studio.paint({ coat })} />
        <Slider label="金属质感" value={paint.metal} onChange={(metal) => studio.paint({ metal })} />
      </section>
      <section>
        <Head extra={<Segments label="推荐配色" items={schemesText} value={scheme} onChange={setScheme} />}>
          {tr('配色推荐')}
        </Head>
        <div className="palettes">
          {choices.map((colors, i) => {
            const match =
              paint.primary === colors.primary &&
              paint.accent === colors.accent &&
              paint.base === colors.base
            return (
              <button
                title={tr(['浅色底漆', '深色底漆', '彩色底漆'][i])}
                className={'subtle' + (match ? ' chosen' : '')}
                key={i}
                onClick={() =>
                  studio.change({
                    paint: { ...paint, ...colors },
                    settings: { ...project.settings, scheme },
                  })
                }
              >
                <i style={{ background: colors.primary }} />
                <i style={{ background: colors.accent }} />
                <i className="base" style={{ background: colors.base }} />
                {match && <Check size={13} />}
              </button>
            )
          })}
        </div>
        <div className="source-palette">
          <span>
            <Sparkles size={14} />
            {assetName(a)}
          </span>
          <div className="swatches">
            {colors.map((c) => (
              <button
                key={c}
                style={{ background: c }}
                className={swatch === c ? 'used' : ''}
                title={tr('提取色 ') + tr(c)}
                onClick={() => select(c)}
              />
            ))}
          </div>
        </div>
      </section>
      <section>
        <Head
          extra={
            <IconButton
              label="导入 UV 贴图"
              icon={Upload}
              onClick={() => studio.ui({ dialog: 'import' })}
            />
          }
        >
          {tr('原车 UV 贴图')}
        </Head>
        {current && skin ? (
          <>
            {!skin.side && <p className="hint">{tr(uvNames[skin.layout ?? 'native'])}</p>}
            {skin.side ? (
              (['left', 'right'] as const).map((side) => {
                const id = skinOn(skin, side)
                const asset = id ? assetById(id, project) : null
                const label = tr(faceNames[side])
                return (
                  <div className="skin-half" key={side}>
                    <div className="skin split-skin">
                      <strong>{label}</strong>
                      {asset && <img src={asset.thumb} alt="" />}
                      <span title={asset?.name}>
                        {asset ? tr(asset.name) : tr('底漆')}
                        {asset && <small>{tr(uvNames[skinLayoutOn(skin, side)])}</small>}
                      </span>
                      <IconButton
                        icon={Upload}
                        label={tr('替换{0}贴图', label)}
                        onClick={() => studio.ui({ dialog: 'import', uvTarget: side })}
                      />
                      {asset && (
                        <IconButton
                          icon={Trash2}
                          label={tr('移除{0}贴图', label)}
                          onClick={() => studio.setSkin(undefined, undefined, side)}
                        />
                      )}
                    </div>
                    {asset && (
                      <Slider
                        label={tr('{0}贴图强度', label)}
                        value={skinOpacityOn(skin, side)}
                        onChange={(opacity) => studio.skinOpacity(opacity, side)}
                      />
                    )}
                  </div>
                )
              })
            ) : (
              <>
                <div className="skin">
                  <img src={current.thumb} alt="" />
                  <span>{tr(current.name)}</span>
                  <IconButton icon={Trash2} label="移除原车贴图" onClick={() => studio.setSkin()} />
                </div>
                <button className="subtle wide vehicle-uv" onClick={() => studio.splitSkin()}>
                  <Split size={15} />
                  {tr('拆分左右 UV')}
                </button>
                <Slider
                  label="贴图强度"
                  value={skin.opacity}
                  onChange={(opacity) => studio.skinOpacity(opacity)}
                />
              </>
            )}
            <button
              className="subtle wide vehicle-uv"
              onClick={() => studio.ui({ dialog: 'import', uvPreset: 'studio', uvBake: true })}
            >
              <Download size={15} />
              {tr('展开当前底图')}
            </button>
          </>
        ) : (
          <p className="hint">{tr('导入与当前模型 UV 展开对应的整车贴图，图层将绘制在贴图上方。')}</p>
        )}
      </section>
    </div>
  )
}
