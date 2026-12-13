import { useRef, useState } from 'react'
import { Blend, ChevronDown, CircleDashed, Contrast, Droplet, RotateCcw, Sparkles } from 'lucide-react'
import { t as tr } from '../i18n'
import { studio } from '../studio/store'
import { hasLayerEffects, type LayerBlend, type LayerEffects } from '../studio/layerEffects'
import type { Decal } from '../studio/types'
import { IconButton, Select, Segments, Slider, Toggle } from './Common'
import { safe } from './session'
import { MaskEditor } from './MaskEditor'
import './layer-effects.css'

const modes = [
  ['normal', '正常'],
  ['multiply', '正片叠底'],
  ['screen', '滤色'],
  ['overlay', '叠加'],
  ['soft-light', '柔光混合'],
  ['hard-light', '强光'],
  ['darken', '变暗'],
  ['lighten', '变亮'],
  ['color-dodge', '颜色减淡'],
  ['color-burn', '颜色加深'],
  ['difference', '差值'],
  ['exclusion', '排除'],
  ['hue', '色相'],
  ['saturation', '饱和度'],
  ['color', '颜色'],
  ['luminosity', '明度'],
] as const satisfies readonly (readonly [LayerBlend, string])[]

const tabs = [
  ['mask', '蒙版', Contrast, '图层蒙版'],
  ['gradient', '渐变', Blend, '渐变叠色'],
  ['outline', '描边', CircleDashed, '外描边'],
  ['shadow', '投影', Droplet, '图层投影'],
] as const

type Tab = (typeof tabs)[number][0]
const defaults: Required<Omit<LayerEffects, 'blend'>> = {
  mask: { shape: 'ellipse', width: 0.9, height: 0.9 },
  gradient: {
    kind: 'linear',
    from: '#8851fe',
    to: '#ffc6df',
    angle: 40,
    opacity: 0.72,
  },
  outline: { color: '#ffffff', width: 0.015, opacity: 1 },
  shadow: { color: '#150d24', x: 0.02, y: 0.035, blur: 0.022, opacity: 0.56 },
}

function Tint({ label, color, set }: { label: string; color: string; set: (v: string) => void }) {
  return (
    <label className="fx-color">
      <span>{tr(label)}</span>
      <input
        type="color"
        value={color}
        aria-label={tr(label)}
        onFocus={() => studio.begin()}
        onBlur={() => studio.finish()}
        onChange={(e) => set(e.currentTarget.value)}
      />
    </label>
  )
}

function Panel({ layer }: { layer: Decal }) {
  const fx = layer.effects ?? {}
  const [open, show] = useState(false)
  const [tab, select] = useState<Tab>(() => tabs.find(([id]) => fx[id])?.[0] ?? 'mask')
  const memory = useRef<LayerEffects>({})
  const active = hasLayerEffects(fx)
  const count = tabs.filter(([id]) => fx[id]).length + Number(!!fx.blend && fx.blend !== 'normal')
  const patch = (change: LayerEffects) =>
    safe(() => {
      const l = studio.layer(layer.id)
      const next = { ...l.effects, ...change }
      for (const name of Object.keys(next) as (keyof LayerEffects)[]) {
        if (next[name] === undefined || (name === 'blend' && next[name] === 'normal')) delete next[name]
      }
      studio.update(layer.id, {
        effects: Object.keys(next).length ? next : undefined,
      })
    })
  const reset = () => {
    memory.current = {}
    safe(() => studio.update(layer.id, { effects: undefined }))
  }
  function toggle(on: boolean) {
    if (!on) memory.current = { ...memory.current, [tab]: fx[tab] }
    const fallback =
      tab === 'gradient'
        ? {
            ...defaults.gradient,
            from: studio.project.paint.primary,
            to: studio.project.paint.accent,
          }
        : defaults[tab]
    patch({ [tab]: on ? (memory.current[tab] ?? fallback) : undefined })
  }
  const { mask, gradient, shadow, outline } = fx
  const caption = tabs.find(([id]) => id === tab)![3]
  return (
    <div className="fx-panel">
      <div className="fx-heading">
        <button type="button" className="fx-open" aria-expanded={open} onClick={() => show(!open)}>
          <Sparkles size={17} />
          <strong>{tr('图层效果')}</strong>
          {count > 0 && (
            <span className="fx-count" aria-hidden>
              {count}
            </span>
          )}
          <ChevronDown size={16} />
        </button>
        {open && (
          <IconButton icon={RotateCcw} label="重置图层效果" size={15} disabled={!count} onClick={reset} />
        )}
      </div>
      {open && (
        <div className="fx-body">
          <div className="fx-row">
            <span>{tr('混合模式')}</span>
            <Select
              label="混合模式"
              items={modes}
              value={fx.blend ?? 'normal'}
              onChange={(blend) => patch({ blend })}
            />
          </div>
          {fx.blend && fx.blend !== 'normal' && <p className="hint">{tr('与同一车面下方的图层混合。')}</p>}
          <div className="fx-tabs" role="group" aria-label={tr('效果类型')}>
            {tabs.map(([id, title, Icon]) => (
              <button
                type="button"
                key={id}
                aria-pressed={tab === id}
                onClick={() => select(id)}
                data-enabled={!!fx[id]}
              >
                <Icon size={17} />
                <span>{tr(title)}</span>
              </button>
            ))}
          </div>
          <Toggle label={caption} checked={!!fx[tab]} onChange={toggle} />
          {tab === 'mask' && mask && (
            <MaskEditor layer={layer} mask={mask} set={(mask) => patch({ mask })} />
          )}
          {tab === 'gradient' && gradient && (
            <>
              <Segments
                label="渐变类型"
                value={gradient.kind ?? 'linear'}
                items={[
                  ['linear', '线性'],
                  ['radial', '径向'],
                ]}
                onChange={(kind) => patch({ gradient: { ...gradient, kind } })}
              />
              <div
                className="fx-swatch"
                aria-hidden
                style={{
                  background:
                    gradient.kind === 'radial'
                      ? 'radial-gradient(ellipse,' + gradient.from + ',' + gradient.to + ')'
                      : 'linear-gradient(' +
                        (90 + (gradient.angle ?? 0)) +
                        'deg,' +
                        gradient.from +
                        ',' +
                        gradient.to +
                        ')',
                }}
              />
              <div className="fx-pair">
                <Tint
                  color={gradient.from}
                  label="起始色"
                  set={(from) => patch({ gradient: { ...gradient, from } })}
                />
                <Tint
                  color={gradient.to}
                  label="结束色"
                  set={(to) => patch({ gradient: { ...gradient, to } })}
                />
              </div>
              {gradient.kind !== 'radial' && (
                <Slider
                  label="渐变角度"
                  min={-360}
                  max={360}
                  step={1}
                  unit="°"
                  percent={false}
                  value={gradient.angle ?? 0}
                  onChange={(angle) => patch({ gradient: { ...gradient, angle } })}
                />
              )}
              <Slider
                label="渐变强度"
                value={gradient.opacity ?? 1}
                onChange={(opacity) => patch({ gradient: { ...gradient, opacity } })}
              />
            </>
          )}
          {tab === 'outline' && outline && (
            <>
              <Tint
                color={outline.color}
                label="描边颜色"
                set={(color) => patch({ outline: { ...outline, color } })}
              />
              <Slider
                label="描边宽度"
                min={0}
                max={0.1}
                step={0.001}
                digits={1}
                value={outline.width}
                onChange={(width) => patch({ outline: { ...outline, width } })}
              />
              <Slider
                label="描边强度"
                value={outline.opacity ?? 1}
                onChange={(opacity) => patch({ outline: { ...outline, opacity } })}
              />
            </>
          )}
          {tab === 'shadow' && shadow && (
            <>
              <Tint
                color={shadow.color}
                label="投影颜色"
                set={(color) => patch({ shadow: { ...shadow, color } })}
              />
              <Slider
                label="水平偏移"
                min={-0.5}
                max={0.5}
                step={0.001}
                digits={1}
                value={shadow.x}
                onChange={(x) => patch({ shadow: { ...shadow, x } })}
              />
              <Slider
                label="垂直偏移"
                min={-0.5}
                max={0.5}
                step={0.001}
                digits={1}
                value={shadow.y}
                onChange={(y) => patch({ shadow: { ...shadow, y } })}
              />
              <Slider
                label="投影模糊"
                min={0}
                max={0.15}
                step={0.001}
                digits={1}
                value={shadow.blur}
                onChange={(blur) => patch({ shadow: { ...shadow, blur } })}
              />
              <Slider
                label="投影强度"
                value={shadow.opacity ?? 0.5}
                onChange={(opacity) => patch({ shadow: { ...shadow, opacity } })}
              />
            </>
          )}
          {active && ((tab === 'outline' && outline) || (tab === 'shadow' && shadow)) && (
            <p className="hint">{tr('尺寸与偏移以图层短边为基准。')}</p>
          )}
        </div>
      )}
    </div>
  )
}

export function LayerEffectsPanel({ layer }: { layer: Decal }) {
  return layer.locked ? null : <Panel key={layer.id} layer={layer} />
}
