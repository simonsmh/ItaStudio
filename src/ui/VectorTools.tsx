import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Brush,
  Check,
  ChevronDown,
  Circle,
  CircleDashed,
  Diamond,
  Eraser,
  Eye,
  EyeOff,
  Hexagon,
  Orbit,
  PenTool,
  RotateCcw,
  Shapes,
  SlidersHorizontal,
  Spline,
  Square,
  Star,
  Trash2,
  Undo2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { t as tr } from '../i18n'
import { studio } from '../studio/store'
import { clamp } from '../studio/types'
import { closedShape, vectorInk, vectorNames, vectorShapes, type VectorShape } from '../studio/vector'
import type { VectorDesk } from './vectorDesk'
import './vector.css'

export { useVectorDesk } from './vectorDesk'
export { VectorOverlay } from './VectorOverlay'

type ButtonProps = {
  label: string
  onClick: () => void
  icon?: LucideIcon
  active?: boolean
  disabled?: boolean
  children?: ReactNode
  className?: string
}
function Tool({ label, onClick, icon: Icon, active, disabled, children, className = '' }: ButtonProps) {
  return (
    <button
      type="button"
      className={'vt-tool ' + className}
      disabled={disabled}
      title={tr(label)}
      aria-pressed={active}
      aria-label={tr(label)}
      onClick={onClick}
    >
      {Icon && <Icon size={17} strokeWidth={1.85} />}
      {children}
    </button>
  )
}

function Range({
  label,
  value,
  min,
  max,
  change,
  unit = '',
}: {
  label: string
  value: number
  min: number
  max: number
  change: (v: number) => void
  unit?: string
}) {
  const editing = useRef(false)
  function finish(cancel = false) {
    if (!editing.current) return
    editing.current = false
    studio.finish(cancel)
  }
  useEffect(() => () => finish(), [])
  return (
    <label className="vt-range">
      <span>{tr(label)}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={Math.round(value)}
        aria-label={tr(label)}
        style={{ '--progress': 100 * clamp((value - min) / (max - min)) + '%' } as CSSProperties}
        onChange={(e) => change(Number(e.target.value))}
        onPointerDown={(e) => {
          if (e.button === 0 && !studio.drafting) {
            e.currentTarget.setPointerCapture(e.pointerId)
            editing.current = true
            studio.begin()
          }
        }}
        onPointerCancel={() => finish(true)}
        onLostPointerCapture={() => finish()}
        onBlur={() => finish()}
      />
      <output>
        {Math.round(value)}
        {unit}
      </output>
    </label>
  )
}

function Color({
  label,
  value,
  change,
  toggle,
}: {
  label: string
  value?: string
  change: (c: string) => void
  toggle?: () => void
}) {
  const [text, set] = useState<string>()
  return (
    <div className="vt-color">
      <span>{tr(label)}</span>
      <label className={'vt-sample' + (value ? '' : ' off')} style={{ backgroundColor: value }}>
        <input
          type="color"
          value={value ?? '#ffffff'}
          aria-label={tr(label)}
          disabled={!value}
          onChange={(e) => change(e.currentTarget.value)}
        />
      </label>
      <input
        type="text"
        aria-label={tr('{0}色值', tr(label))}
        spellCheck={false}
        autoCapitalize="off"
        value={text ?? value?.toUpperCase() ?? '—'}
        disabled={!value}
        maxLength={7}
        onFocus={(e) => e.target.select()}
        onBlur={() => set(undefined)}
        onChange={(e) => {
          const raw = e.currentTarget.value
          set(raw)
          if (/^#?[a-f\d]{6}$/i.test(raw)) change('#' + raw.replace('#', ''))
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') set(undefined)
          if (e.key === 'Enter' || e.key === 'Escape') {
            e.stopPropagation()
            e.currentTarget.blur()
          }
        }}
      />
      {toggle && (
        <Tool
          icon={value ? Eye : EyeOff}
          label={value ? tr('关闭{0}', tr(label)) : tr('启用{0}', tr(label))}
          active={!!value}
          onClick={toggle}
        />
      )}
    </div>
  )
}

const shapeIcon: Partial<Record<VectorShape, LucideIcon>> = {
  rect: Square,
  ellipse: Circle,
  polygon: Hexagon,
  star: Star,
  bolt: Zap,
}
function Form({ desk: d }: { desk: VectorDesk }) {
  const s = d.style!
  if (s.shape === 'path' || s.shape === 'brush') return null
  return (
    <div className="vt-group">
      <div className="vt-forms" role="group" aria-label={tr('绘制形状')}>
        {vectorShapes.map((shape) => (
          <Tool
            key={shape}
            label={vectorNames[shape]}
            icon={shapeIcon[shape]}
            active={shape === s.shape}
            onClick={() => d.apply({ shape, sides: shape === 'star' ? 5 : 6 })}
          >
            {shape === 'wing' && (
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden>
                <path
                  fill="currentColor"
                  d="M1 18Q12 15 23 4Q21 9 13 12L19 10Q17 13 8 16L14 15Q10 19 3 20Z"
                />
              </svg>
            )}
            {shape === 'ribbon' && (
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden>
                <path fill="currentColor" d="M1 17C10 17 13 4 23 5Q18 7 10 16L15 13Q8 20 2 19L5 17Z" />
              </svg>
            )}
          </Tool>
        ))}
      </div>
      {s.shape === 'rect' && (
        <Range
          label="圆角"
          value={(s.radius ?? 0) * 100}
          unit="%"
          min={0}
          max={50}
          change={(v) => d.apply({ radius: v / 100 })}
        />
      )}
      {(s.shape === 'star' || s.shape === 'polygon') && (
        <Range
          label={s.shape === 'star' ? '星角数量' : '边数'}
          value={s.sides ?? (s.shape === 'star' ? 5 : 6)}
          min={3}
          max={24}
          change={(v) => d.apply({ sides: v })}
        />
      )}
      {s.shape === 'star' && (
        <Range
          label="内径"
          value={(s.inner ?? 0.44) * 100}
          min={8}
          max={94}
          unit="%"
          change={(v) => d.apply({ inner: v / 100 })}
        />
      )}
    </div>
  )
}

function Style({ desk: d }: { desk: VectorDesk }) {
  const s = d.style!
  const { fill, stroke, width } = vectorInk(s)
  const closed = closedShape(s) || (s.shape === 'path' && d.mode === 'pen')
  const base = closed ? (s.fill ?? fill) : undefined
  const palette = studio.project.paint
  const current = base ?? stroke!
  const swatches = Array.from(
    new Set([palette.primary, palette.accent, palette.line, palette.base, '#ffffff', '#151120']),
  )
  const gradient = s.gradient
  const factor = 4096 * (d.target?.width ?? 1)
  return (
    <>
      <Form desk={d} />
      <div className="vt-group">
        {closed && (
          <Color
            label="填充"
            value={base}
            change={(fill) => d.apply({ fill })}
            toggle={stroke ? () => d.apply({ fill: base ? undefined : palette.primary }) : undefined}
          />
        )}
        <Color
          label={s.shape === 'brush' ? '笔色' : '描边'}
          value={stroke}
          change={(stroke) => d.apply({ stroke })}
          toggle={
            base && d.mode !== 'pen'
              ? () => d.apply({ stroke: stroke ? undefined : palette.line })
              : undefined
          }
        />
        <div className="vt-swatches" role="group" aria-label={tr('车漆取色')}>
          {swatches.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              aria-label={tr('选用 {0}', c)}
              aria-pressed={current?.toLowerCase() === c.toLowerCase()}
              style={{ backgroundColor: c }}
              onClick={() => d.apply(base ? { fill: c } : { stroke: c })}
            />
          ))}
        </div>
        <div className="vt-segment" role="group" aria-label={tr('渐变方式')}>
          {(
            [
              ['solid', '纯色'],
              ['linear', '线性渐变'],
              ['radial', '径向渐变'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={k === (gradient ? (gradient.kind ?? 'linear') : 'solid')}
              onClick={() =>
                d.apply({
                  gradient:
                    k === 'solid'
                      ? undefined
                      : {
                          kind: k,
                          angle: gradient?.angle ?? 0,
                          to: gradient?.to ?? (current === palette.line ? palette.accent : palette.line),
                        },
                })
              }
            >
              {tr(label)}
            </button>
          ))}
        </div>
        {gradient && (
          <>
            <Color
              label="渐变终点"
              value={gradient.to}
              change={(to) => d.apply({ gradient: { ...gradient, to } })}
            />
            <Range
              label="渐变角度"
              value={gradient.angle ?? 0}
              min={-180}
              max={180}
              unit="°"
              change={(angle) => d.apply({ gradient: { ...gradient, angle } })}
            />
          </>
        )}
      </div>
      {stroke && (
        <div className="vt-group">
          <Range
            label="笔宽"
            value={width * factor}
            unit="px"
            min={1}
            max={Math.max(2, Math.min(256, Math.floor(factor * 2)))}
            change={(n) => d.setWidth(n / 4096)}
          />
          {s.shape !== 'brush' && (
            <div className="vt-segment vt-dash" role="group" aria-label={tr('线型')}>
              {(
                [
                  ['solid', '实线', 'none'],
                  ['dashed', '虚线', '8 7'],
                  ['dots', '点线', '.05 7'],
                ] as const
              ).map(([dash, name, value]) => (
                <button
                  type="button"
                  key={dash}
                  aria-label={tr(name)}
                  title={tr(name)}
                  aria-pressed={dash === (s.dash ?? 'solid')}
                  onClick={() => d.apply({ dash })}
                >
                  <svg width="36" height="12" aria-hidden>
                    <path
                      d="M1.5 6H35"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeDasharray={value}
                      strokeWidth="2.4"
                    />
                  </svg>
                </button>
              ))}
            </div>
          )}
          {d.mode === 'brush' && (
            <>
              <Range
                label="平滑度"
                value={d.smooth * 100}
                min={0}
                max={100}
                unit="%"
                change={(v) => d.setSmooth(v / 100)}
              />
              <button
                type="button"
                className="vt-pressure"
                role="switch"
                aria-checked={d.pressure}
                onClick={() => d.setPressure(!d.pressure)}
              >
                {tr('手写笔压感')}
                <span />
              </button>
            </>
          )}
        </div>
      )}
    </>
  )
}
function EraserStyle({ desk: d }: { desk: VectorDesk }) {
  return (
    <div className="vt-group">
      <Range
        label="橡皮直径"
        min={2}
        max={384}
        unit="px"
        value={d.size * 4096}
        change={(v) => d.setSize(v / 4096)}
      />
      <button
        className="vt-reset"
        type="button"
        disabled={!d.erasable}
        onClick={() => d.apply({ erasers: undefined })}
      >
        <RotateCcw size={15} />
        {tr('重置擦除')}
      </button>
    </div>
  )
}
function hint(d: VectorDesk) {
  if (d.mode === 'pen') return tr('点按落点，拖动拉出手柄。点起点闭合，点末点完成。')
  if (d.mode === 'brush') return tr('拖动绘制。笔宽以 4096 像素画板为基准。')
  if (d.mode === 'shape') return tr('拖动框出形状，按住 Shift 等比绘制。')
  if (d.mode === 'erase') return tr('只擦除当前矢量图层。直径以 4096 像素画板为基准。')
  if (d.mode === 'node') return tr('点线段插入节点，按住 Alt 单独调整手柄。')
  return tr('笔宽以 4096 像素画板为基准。')
}

function Options({ desk: d }: { desk: VectorDesk }) {
  const pop = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = pop.current!
    const fit = () => {
      const right = el.parentElement!.getBoundingClientRect().right
      el.style.right =
        Math.min(right - el.offsetWidth - 10, Math.max(0, right - window.innerWidth + 10)) + 'px'
      el.style.maxHeight = clamp(el.parentElement!.getBoundingClientRect().top - 26, 120, 465) + 'px'
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el.parentElement!)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])
  return (
    <div
      ref={pop}
      className="vt-options"
      role="group"
      aria-label={tr('矢量样式')}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="vt-heading">
        <strong>{d.mode === 'erase' ? tr('橡皮擦') : tr(vectorNames[d.style!.shape])}</strong>
        <Tool label="关闭" icon={X} onClick={() => d.expand(false)} />
      </div>
      {d.mode === 'erase' ? <EraserStyle desk={d} /> : <Style desk={d} />}
      <p>{hint(d)}</p>
    </div>
  )
}

export function VectorTools({ desk: d }: { desk: VectorDesk }) {
  const host = useRef<HTMLDivElement>(null)
  const s = d.style
  const style = s && vectorInk(s)
  const ink = style?.fill ?? style?.stroke
  const pen = d.mode === 'pen' && d.pen.length > 0
  const nodes = d.mode === 'node' && d.layer
  const closePath = nodes && s?.shape === 'path' && s.nodes!.length > 2
  const erasing = d.mode === 'erase'
  useEffect(() => {
    if (!d.expanded) return
    const dismiss = (e: PointerEvent) => {
      if (!host.current?.contains(e.target as Node)) d.expand(false)
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [d.expanded])
  const title =
    d.mode === 'pen'
      ? '钢笔路径'
      : d.mode === 'brush'
        ? '自由笔迹'
        : d.mode === 'shape'
          ? '绘制形状'
          : nodes
            ? '编辑节点'
            : erasing
              ? '橡皮擦'
              : '矢量绘制'
  return (
    <div ref={host} className="vector-tools">
      <div className="vt-strip" role="group" aria-label={tr('矢量绘制')}>
        <span className="vt-label">{tr(title)}</span>
        {pen ? (
          <>
            <Tool label="取消路径" icon={X} onClick={d.cancel} />
            <Tool label="撤回上一点" icon={Undo2} onClick={d.undoNode} />
            <span className="vt-count">{d.pen.length}</span>
            <Tool
              label="闭合路径"
              icon={Orbit}
              disabled={d.pen.length < 3}
              onClick={() => d.finish(true)}
            />
          </>
        ) : nodes ? (
          <>
            <Tool
              label={d.node?.in || d.node?.out ? '转为尖角' : '转为平滑点'}
              icon={d.node?.in || d.node?.out ? Diamond : Spline}
              disabled={!d.node}
              onClick={d.toggleSmooth}
            />
            <Tool label="删除节点" icon={Trash2} disabled={!d.canRemove} onClick={d.removeNode} />
            {closePath && (
              <Tool
                label={s?.closed ? '打开路径' : '闭合路径'}
                icon={s?.closed ? CircleDashed : Circle}
                onClick={d.toggleClosed}
              />
            )}
            <Tool label="橡皮擦" icon={Eraser} onClick={() => d.select('erase')} />
          </>
        ) : erasing ? (
          <>
            <Tool label="橡皮擦" icon={Eraser} active onClick={d.cancel} />
            <Tool
              label="重置擦除"
              icon={RotateCcw}
              disabled={!d.erasable}
              onClick={() => d.apply({ erasers: undefined })}
            />
            <Tool label="编辑节点" icon={Spline} disabled={!d.editable} onClick={() => d.select('node')} />
          </>
        ) : (
          <>
            <Tool
              label="钢笔工具"
              icon={PenTool}
              active={d.mode === 'pen'}
              onClick={() => d.select('pen')}
            />
            <Tool
              label="自由画笔"
              icon={Brush}
              active={d.mode === 'brush'}
              onClick={() => d.select('brush')}
            />
            <Tool
              label="绘制形状"
              icon={Shapes}
              active={d.mode === 'shape'}
              onClick={() => d.select('shape')}
            />
            {!d.active && (
              <Tool
                label="编辑节点"
                icon={Spline}
                disabled={!d.editable}
                onClick={() => d.select('node')}
              />
            )}
            {(!d.active || d.mode === 'brush') && (
              <Tool label="橡皮擦" icon={Eraser} disabled={!d.layer} onClick={() => d.select('erase')} />
            )}
          </>
        )}
        {!!s && (
          <Tool
            className="vt-style"
            label={erasing ? '橡皮设置' : '矢量样式'}
            active={d.expanded}
            onClick={() => d.expand(!d.expanded)}
          >
            {erasing ? (
              <SlidersHorizontal size={16} />
            ) : (
              <span
                style={{ background: s.gradient ? `linear-gradient(115deg,${ink},${s.gradient.to})` : ink }}
              />
            )}
            <ChevronDown size={12} />
          </Tool>
        )}
        {d.active && (
          <Tool
            label={pen ? '完成路径' : '完成编辑'}
            icon={Check}
            className="vt-accept"
            disabled={pen && d.pen.length < 2}
            onClick={() => (pen ? d.finish(false) : d.cancel())}
          />
        )}
      </div>
      {d.expanded && !!s && <Options desk={d} />}
    </div>
  )
}
