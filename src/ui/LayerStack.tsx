import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignHorizontalSpaceBetween,
  AlignVerticalSpaceBetween,
  ArrowDown,
  ArrowUp,
  BringToFront,
  CheckSquare,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  GripVertical,
  Group,
  ListChecks,
  Lock,
  LockOpen,
  ScanSearch,
  SendToBack,
  Square,
  Trash2,
  Ungroup,
  X,
} from 'lucide-react'
import { t as tr } from '../i18n'
import { expandGroups, selectionBounds, selectionUnits, type BatchCommand } from '../studio/batch'
import { studio } from '../studio/store'
import type { Decal } from '../studio/types'
import { Head, IconButton, LayerThumb, NumberBox, Segments, Slider } from './Common'
import { layerMime, openPanel, safe, viewport } from './session'

const apply = (command: BatchCommand) => safe(() => studio.batch(command))

type RowProps = {
  layer: Decal
  active: boolean
  primary: boolean
  multi: boolean
  group?: number
  frozen: boolean
  choose: (event: MouseEvent<HTMLButtonElement>) => void
}
function Row({ layer: l, active, primary, multi, group, frozen, choose }: RowProps) {
  const node = useRef<HTMLDivElement>(null)
  const [drop, setDrop] = useState<'above' | 'below'>()
  const title = l.generated ? tr(l.name) : l.name
  useEffect(() => {
    const el = node.current
    if (!primary || !el) return
    const list = el.parentElement!
    const bottom = el.offsetTop + el.offsetHeight
    if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop - 4
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 4
  }, [primary])
  function position(y: number) {
    const box = node.current!.getBoundingClientRect()
    return y < box.top + box.height / 2 ? 'above' : 'below'
  }
  return (
    <div
      className={['layer', active && 'chosen', primary && 'lead', drop && 'drop-' + drop]
        .filter(Boolean)
        .join(' ')}
      ref={node}
      draggable={!l.locked && !frozen}
      onDragStart={(e) => {
        if (!active) studio.select(l.id)
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData(layerMime, l.id)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(layerMime)) return
        e.preventDefault()
        if (!active) setDrop(position(e.clientY))
      }}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
          setDrop(undefined)
      }}
      onDrop={(e) => {
        setDrop(undefined)
        const id = e.dataTransfer.getData(layerMime)
        if (!id) return
        e.preventDefault()
        e.stopPropagation()
        if (id !== l.id && studio.selectedIds.includes(id))
          apply({
            action: 'reorder',
            target: l.id,
            where: position(e.clientY),
          })
      }}
    >
      {group && (
        <button
          className="layer-member"
          aria-label={tr('单独编辑第 {0} 组中的「{1}」', group, title)}
          title={tr('单独编辑第 {0} 组中的「{1}」', group, title)}
          onClick={() => studio.selectMany([l.id])}
        >
          <Group size={14} />
          {group}
        </button>
      )}
      <button
        className="layer-select"
        onClick={choose}
        aria-pressed={active}
        title={title}
        onDoubleClick={() => {
          studio.selectMany([l.id])
          if (l.kind === 'text') openPanel('text')
        }}
      >
        {multi ? (
          active ? (
            <CheckSquare size={16} />
          ) : (
            <Square size={16} />
          )
        ) : (
          !group && <GripVertical size={16} />
        )}
        <LayerThumb layer={l} />
        <span style={{ opacity: l.visible ? 1 : 0.6 }}>{title}</span>
      </button>
      <IconButton
        icon={l.visible ? Eye : EyeOff}
        label={tr(l.visible ? '隐藏{0}' : '显示{0}', title)}
        size={17}
        onClick={() => safe(() => studio.update(l.id, { visible: !l.visible }))}
      />
      <IconButton
        icon={l.locked ? Lock : LockOpen}
        label={tr(l.locked ? '解锁{0}' : '锁定{0}', title)}
        size={16}
        className={l.locked ? 'accent' : ''}
        onClick={() => safe(() => studio.update(l.id, { locked: !l.locked }))}
      />
    </div>
  )
}

// The panel lists the front layer first. Keep the Shift anchor outside
// application history, but keep all actual selection state in the store.
export function LayerStack({ layers, selected }: { layers: Decal[]; selected: Decal[] }) {
  const [multi, setMulti] = useState(false)
  const anchor = useRef<string | null>(null)
  const ids = new Set(selected.map((l) => l.id))
  const groups = new Map<string, number>()
  for (const l of layers) if (l.group && !groups.has(l.group)) groups.set(l.group, groups.size + 1)
  const primary = studio.selected
  const all = ids.size === layers.length
  const frozen = selected.some((l) => l.locked)
  const up = layers.some((l, i) => i > 0 && ids.has(l.id) && !ids.has(layers[i - 1].id))
  const down = layers.some((l, i) => i + 1 < layers.length && ids.has(l.id) && !ids.has(layers[i + 1].id))
  const clear = () => {
    anchor.current = null
    studio.select(null)
  }
  const choose = (l: Decal, event: MouseEvent<HTMLButtonElement>) => {
    const extend = event.metaKey || event.ctrlKey || multi
    const from = anchor.current && ids.has(anchor.current) ? anchor.current : primary?.id
    const start = layers.findIndex((d) => d.id === from)
    if (event.shiftKey && start !== -1 && primary) {
      const end = layers.indexOf(l)
      const range = layers.slice(Math.min(start, end), Math.max(start, end) + 1).map((d) => d.id)
      anchor.current = layers[start].id
      studio.selectMany(expandGroups(layers, extend ? range.concat([...ids]) : range), l.id)
      return
    }
    anchor.current = l.id
    if (event.altKey) studio.selectMany([l.id])
    else if (!extend && ids.size === 1 && ids.has(l.id) && !l.group) clear()
    else studio.select(l.id, extend)
  }
  return (
    <section className="layer-stack">
      <div className="layer-chooser">
        <span aria-live="polite">
          {ids.size ? tr('已选 {0}/{1}', ids.size, layers.length) : tr('{0} 个图层', layers.length)}
        </span>
        <button
          className={'subtle' + (multi ? ' chosen' : '')}
          aria-pressed={multi}
          onClick={() => setMulti(!multi)}
          title={tr('点按可增减选区，也可按 Shift 连选或按 Ctrl / ⌘ 多选')}
        >
          <ListChecks size={16} />
          {tr('多选')}
        </button>
        <button
          className="subtle"
          onClick={() => {
            if (all) clear()
            else {
              const id = primary?.id ?? layers[0].id
              anchor.current = id
              studio.selectMany(
                layers.map((l) => l.id),
                id,
              )
            }
          }}
        >
          {all ? tr('取消全选') : tr('全选')}
        </button>
        {!all && ids.size > 0 && <IconButton label="清空选区" size={16} onClick={clear} icon={X} />}
      </div>
      <div className="layer-list">
        {layers.map((l) => (
          <Row
            key={l.id}
            layer={l}
            active={ids.has(l.id)}
            primary={primary?.id === l.id}
            group={l.group ? groups.get(l.group) : undefined}
            multi={multi}
            frozen={frozen && ids.has(l.id)}
            choose={(e) => safe(() => choose(l, e))}
          />
        ))}
      </div>
      {primary && (
        <div className="layer-actions">
          <IconButton
            icon={ArrowUp}
            size={17}
            label="上移一层"
            disabled={!up || frozen}
            onClick={() => apply({ action: 'forward' })}
          />
          <IconButton
            icon={ArrowDown}
            size={17}
            label="下移一层"
            disabled={!down || frozen}
            onClick={() => apply({ action: 'backward' })}
          />
          {ids.size === 1 && (
            <IconButton
              icon={ScanSearch}
              size={17}
              label="放大查看图层"
              onClick={() => safe(() => viewport.stage?.focusLayer(primary))}
            />
          )}
          <span className="spacer" />
          <button
            onClick={() =>
              ids.size === 1 ? safe(() => studio.duplicate(primary.id)) : apply({ action: 'duplicate' })
            }
          >
            <Copy />
            {tr('复制')}
          </button>
          <button disabled={frozen} onClick={() => apply({ action: 'delete' })}>
            <Trash2 />
            {tr('删除')}
          </button>
        </div>
      )}
      {primary?.group && ids.size === 1 && (
        <button className="subtle wide" onClick={() => studio.select(primary.id)}>
          <Group size={16} />
          {tr('选中整个组')}
        </button>
      )}
    </section>
  )
}

const alignment = [
  ['left', '左对齐', AlignHorizontalJustifyStart],
  ['centerX', '水平居中', AlignHorizontalJustifyCenter],
  ['right', '右对齐', AlignHorizontalJustifyEnd],
  ['top', '顶对齐', AlignVerticalJustifyStart],
  ['centerY', '垂直居中', AlignVerticalJustifyCenter],
  ['bottom', '底对齐', AlignVerticalJustifyEnd],
] as const

export function BatchPanel({ layers, primary }: { layers: Decal[]; primary: Decal }) {
  const [target, setTarget] = useState<'selection' | 'face'>('selection')
  const gesture = useRef<Decal[] | null>(null)
  const box = selectionBounds(layers)
  const units = selectionUnits(layers).length
  const grouped = units === 1
  const visible = layers.every((l) => l.visible)
  const frozen = layers.some((l) => l.locked)
  const mixed = layers.some((l) => l.opacity !== primary.opacity)
  const to = grouped ? 'face' : target
  // Recompute from the gesture start throughout a drag. An asymmetric
  // selection's AABB centre changes during rotation and cannot be the
  // pivot for the next incremental sample without causing visible drift.
  function transform(field: 'width' | 'rotation', value: number) {
    const initial = gesture.current ?? layers
    const original = initial.find((l) => l.id === primary.id)
    if (!original) return
    const change =
      field === 'width'
        ? { scale: value / selectionBounds(initial).width }
        : { rotation: value - original.rotation }
    safe(() => studio.batch({ action: 'transform', ...change }, initial))
  }
  return (
    <section className="batch-panel">
      <div className="batch-actions">
        <button
          className="subtle"
          disabled={frozen}
          onClick={() => apply({ action: grouped ? 'ungroup' : 'group' })}
        >
          {grouped ? <Ungroup size={16} /> : <Group size={16} />}
          {tr(grouped ? '解组' : '成组')}
        </button>
        <IconButton
          icon={visible ? Eye : EyeOff}
          label={visible ? '隐藏选区' : '显示选区'}
          onClick={() => apply({ action: visible ? 'hide' : 'show' })}
        />
        <IconButton
          icon={frozen ? Lock : LockOpen}
          label={frozen ? '解锁选区' : '锁定选区'}
          className={frozen ? 'accent' : ''}
          onClick={() => apply({ action: frozen ? 'unlock' : 'lock' })}
        />
        <IconButton
          icon={BringToFront}
          label="置于顶层"
          disabled={frozen}
          onClick={() => apply({ action: 'front' })}
        />
        <IconButton
          icon={SendToBack}
          label="置于底层"
          disabled={frozen}
          onClick={() => apply({ action: 'back' })}
        />
      </div>
      {frozen ? (
        <button className="subtle wide" onClick={() => apply({ action: 'unlock' })}>
          <LockOpen size={16} />
          {tr('解锁选区以批量编辑')}
        </button>
      ) : (
        <>
          {grouped && <p className="hint">{tr('已成组。点按组号可单独编辑成员。')}</p>}
          <Head
            extra={
              grouped ? (
                <small>{tr('相对车面')}</small>
              ) : (
                <Segments
                  label="对齐基准"
                  items={[
                    ['selection', '选区'],
                    ['face', '车面'],
                  ]}
                  value={to}
                  onChange={setTarget}
                />
              )
            }
          >
            {tr('对齐')}
          </Head>
          <div className="batch-align">
            {alignment.map(([edge, label, icon]) => (
              <IconButton
                size={17}
                key={edge}
                label={label}
                icon={icon}
                onClick={() => apply({ action: 'align', edge, to })}
              />
            ))}
          </div>
          {!grouped && (
            <div className="two-buttons batch-distribute">
              <button
                className="subtle"
                disabled={units < 3}
                title={units < 3 ? tr('等距分布需要至少三个独立图层或组') : undefined}
                onClick={() => apply({ action: 'distribute', axis: 'x' })}
              >
                <AlignHorizontalSpaceBetween />
                {tr('水平等距')}
              </button>
              <button
                className="subtle"
                disabled={units < 3}
                title={units < 3 ? tr('等距分布需要至少三个独立图层或组') : undefined}
                onClick={() => apply({ action: 'distribute', axis: 'y' })}
              >
                <AlignVerticalSpaceBetween />
                {tr('垂直等距')}
              </button>
            </div>
          )}
          <Head extra={<small>{tr('以选区中心为轴')}</small>}>{tr('批量变换')}</Head>
          <div className="xy">
            <span>X</span>
            <NumberBox
              label="水平位置"
              value={box.x * 100}
              min={-100}
              max={200}
              digits={1}
              step={0.1}
              unit="%"
              onChange={(v) => apply({ action: 'transform', dx: v / 100 - box.x })}
            />
            <span>Y</span>
            <NumberBox
              label="垂直位置"
              value={box.y * 100}
              min={-200}
              max={300}
              digits={1}
              step={0.1}
              unit="%"
              onChange={(v) => apply({ action: 'transform', dy: v / 100 - box.y })}
            />
          </div>
          <div
            className="batch-sliders"
            onPointerDownCapture={(e) => {
              if (e.target instanceof HTMLInputElement && e.target.type === 'range')
                gesture.current = layers
            }}
            onLostPointerCapture={() => {
              gesture.current = null
            }}
          >
            <Slider
              label="选区宽度"
              value={box.width}
              min={0.001}
              step={0.001}
              max={Math.max(3, box.width)}
              digits={1}
              onChange={(v) => transform('width', v)}
            />
            <Slider
              label="旋转"
              value={primary.rotation}
              min={-180}
              max={180}
              percent={false}
              step={1}
              unit="°"
              onChange={(v) => transform('rotation', v)}
            />
          </div>
          <Slider
            label={mixed ? '不透明度（混合）' : '不透明度'}
            value={primary.opacity}
            onChange={(opacity) => apply({ action: 'opacity', opacity })}
          />
          <div className="two-buttons">
            <button className="subtle" onClick={() => apply({ action: 'flipX' })}>
              <FlipHorizontal2 />
              {tr('水平翻转')}
            </button>
            <button className="subtle" onClick={() => apply({ action: 'flipY' })}>
              <FlipVertical2 />
              {tr('垂直翻转')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
