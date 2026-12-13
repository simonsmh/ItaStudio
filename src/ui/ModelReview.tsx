import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDot,
  Crosshair,
  FlipHorizontal2,
  Lock,
  RotateCcw,
  Search,
  X,
} from 'lucide-react'
import { dimensions, type MaterialFact, type PartRole, type UVStatus } from '../engine/modelInspection'
import {
  directions,
  hubMarker,
  materialMask,
  orientedProjection,
  paintProjection,
  pickMaterial,
  type Angle,
  type Direction,
  type PreviewRole,
} from '../engine/modelPreview'
import { assessWheels } from '../engine/wheelCalibration'
import { t as tr } from '../i18n'
import type { ModelInspection } from '../studio/files'
import type { WheelAdjustment } from '../studio/wheelCalibration'
import { IconButton, Segments, Select } from './Common'
import { WheelCalibrationPanel } from './WheelCalibrationPanel'
import './modelReview.css'

const roleLabels: Record<PartRole, string> = {
  paint: '车漆',
  shell: '疑似外壳',
  glass: '玻璃或镜面',
  plate: '车牌',
  wheel: '车轮或橡胶',
  lamp: '灯具',
  trim: '饰件',
  interior: '内饰',
  ground: '地面或布景',
  other: '待确认',
  mixed: '共用保护材质',
}
const uvLabels: Record<UVStatus, string> = {
  ok: '有 UV',
  absent: '缺少 UV',
  invalid: 'UV 坐标无效',
  flat: 'UV 无有效面积',
  partial: '部分 UV 面积为零',
  outside: 'UV 超出 0–1',
  overlap: 'UV 可能重叠',
}
const views: Record<Direction, string> = {
  left: '左侧',
  right: '右侧',
  front: '前视',
  rear: '后视',
  roof: '俯视',
}
const headingLabels = {
  parts: '车头依据部件位置推测，请核对箭头。',
  profile: '车头依据轮廓高低推测，请核对箭头。',
  axis: '仅识别出长轴，请手动确认车头。',
}
const units = {
  m: '按米读取，请核对实车长度。',
  cm: '推测原单位为厘米，请核对换算结果。',
  mm: '推测原单位为毫米，请核对换算结果。',
  unknown: '模型比例不明，请填写实车长度。',
}
const reverse = (a: Angle): Angle => (a === 0 ? 180 : a === 180 ? 0 : a === 90 ? -90 : 90)
type Props = {
  info: ModelInspection
  body: string[]
  choose: (next: string[]) => void
  rotation: Angle
  turn: (value: Angle) => void
  length: string
  size: (value: string) => void
  adjustment?: WheelAdjustment
  setAdjustment: (value?: WheelAdjustment) => void
  children: ReactNode
}
type Inspect = Pick<Props, 'info' | 'body' | 'rotation' | 'length' | 'adjustment'> & {
  focused?: MaterialFact
  focus: (id?: number) => void
}
function colour(m: MaterialFact, body: string[], focus?: number): PreviewRole {
  if (m.id === focus) return 'focus'
  if (body.includes(m.name)) return 'paint'
  if (m.role === 'glass' || m.role === 'wheel') return m.role
  return m.blocked ? 'protected' : 'other'
}
function ProjectionPreview({ info, rotation, length, body, focused, focus, adjustment }: Inspect) {
  const [view, setView] = useState<Direction>('left')
  const [axles, showAxles] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const raw = useMemo(() => orientedProjection(info.projections, rotation, view), [info, rotation, view])
  const buffer = useMemo(() => new ImageData(raw.width, raw.height), [raw])
  const hubs = useMemo(
    () =>
      +length >= 1 && +length <= 20
        ? assessWheels(info.wheelSource, rotation, +length, body, adjustment).hubs
        : [],
    [info, rotation, length, body, adjustment],
  )
  const { width, height } = dimensions(info.size, rotation, +length)
  const id = focused?.id
  const missing = useMemo(() => !!id && !raw.pixels.some((p) => (p & materialMask) === id), [raw, id])
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const roles: PreviewRole[] = []
    for (const m of info.materials) roles[m.id] = colour(m, body, id)
    paintProjection(raw, roles, buffer.data)
    ctx.putImageData(buffer, 0, 0)
    if (!axles || !hubs.length) return
    ctx.save()
    for (const hub of hubs) {
      const mark = hubMarker(hub, view, +length, width, height)
      if (!mark) continue
      const x = mark.x * raw.width,
        y = mark.y * raw.height,
        rx = mark.rx * raw.width,
        ry = mark.ry * raw.height
      ctx.beginPath()
      if (mark.round) ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      else ctx.rect(x - rx, y - ry, rx * 2, ry * 2)
      ctx.moveTo(x - 10, y)
      ctx.lineTo(x + 10, y)
      ctx.moveTo(x, y - 10)
      ctx.lineTo(x, y + 10)
      ctx.lineWidth = 5
      ctx.strokeStyle = '#14102ee1'
      ctx.stroke()
      ctx.lineWidth = 2.4
      ctx.strokeStyle = '#85fff3'
      ctx.stroke()
    }
    ctx.restore()
  }, [body, buffer, id, info, raw, axles, hubs, view, length, width, height])

  return (
    <section className="model-preview" aria-label={tr('材质投影')}>
      <Segments
        value={view}
        items={directions.map((key) => [key, views[key]] as const)}
        label="模型视角"
        onChange={setView}
      />
      <div className="model-screen">
        {(view === 'left' || view === 'roof') && (
          <b>
            <ArrowLeft size={15} />
            {tr('车头')}
          </b>
        )}
        {view === 'right' && (
          <b className="model-forward">
            {tr('车头')}
            <ArrowRight size={15} />
          </b>
        )}
        {hubs.length > 0 && (
          <IconButton
            label="显示轮心和轮胎范围"
            icon={CircleDot}
            aria-pressed={axles}
            onClick={() => showAxles(!axles)}
          />
        )}
        <canvas
          ref={canvas}
          width={raw.width}
          height={raw.height}
          data-facing={view}
          aria-label={tr('{0}材质投影', tr(views[view]))}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const hit = pickMaterial(raw, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
            focus(hit && hit !== id ? hit : undefined)
          }}
        />
      </div>
      <div className="model-legend">
        <span className="paint">{tr('可涂')}</span>
        <span className="protected">{tr('已保护')}</span>
        <span>{tr('未选择')}</span>
        <span className="focus">{tr('定位')}</span>
      </div>
      <p className="hint">
        {missing
          ? tr('此视角未见该材质，请切换视角检查。')
          : tr('点击投影定位材质。示意色不代表实际车漆。')}
      </p>
    </section>
  )
}

function reason(m: MaterialFact) {
  if (m.name.length > 240) return tr('材质名超过 240 个字符')
  if (m.triangles === m.degenerate) return tr('没有有效三角面')
  return tr(roleLabels[m.role])
}
function Materials({
  info,
  body,
  choose,
  focused,
  focus,
  query,
  search,
}: Pick<Props, 'info' | 'body' | 'choose'> & {
  focused?: MaterialFact
  focus: (id?: number) => void
  query: string
  search: (q: string) => void
}) {
  const list = useRef<HTMLDivElement>(null)
  const shown = info.materials.filter((m) =>
    [m.name, reason(m), ...m.nodes].some((k) => k.toLowerCase().includes(query.trim().toLowerCase())),
  )
  useLayoutEffect(() => {
    if (!focused) return
    const node = list.current?.querySelector<HTMLElement>('[data-focused=true]')
    if (node && list.current) {
      const el = list.current
      if (
        node.offsetTop < el.scrollTop ||
        node.offsetTop + node.offsetHeight > el.scrollTop + el.clientHeight
      )
        el.scrollTop = node.offsetTop - (el.clientHeight - node.offsetHeight) / 2
    }
  }, [focused, query])
  const suggested = info.materials.filter((m) => m.recommend)
  return (
    <section className="model-materials" aria-label={tr('指定可贴图的车漆材质')}>
      <div className="model-picks">
        <strong>
          {tr('可涂材质')}{' '}
          <em>
            {body.length} / {info.materials.length}
          </em>
        </strong>
        <button
          type="button"
          className="subtle"
          disabled={!suggested.length}
          onClick={() => {
            choose(suggested.map((m) => m.name))
            search('')
            focus()
          }}
        >
          {tr('恢复推荐')}
        </button>
        <button
          type="button"
          className="subtle"
          disabled={!body.length}
          onClick={() => {
            choose([])
            focus()
          }}
        >
          {tr('清空选择')}
        </button>
      </div>
      <label className="field model-query">
        <Search size={15} />
        <input
          type="search"
          aria-label={tr('查找材质或部件')}
          placeholder={tr('查找材质或部件')}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="model-list" ref={list}>
        {!shown.length && <p className="hint">{tr('没有匹配的材质')}</p>}
        {shown.map((m) => {
          const selected = body.includes(m.name)
          const role = reason(m)
          return (
            <div
              className="model-row"
              key={m.id}
              data-material={m.name}
              data-chosen={selected}
              data-focused={focused === m}
            >
              <label className="model-check" title={m.blocked ? tr('已保护') : tr('可涂材质')}>
                <input
                  type="checkbox"
                  aria-label={m.name}
                  disabled={m.blocked}
                  checked={selected}
                  onChange={(e) => {
                    choose(e.currentTarget.checked ? [...body, m.name] : body.filter((n) => n !== m.name))
                    focus()
                  }}
                />
                {m.blocked ? <Lock size={13} /> : <i>{selected && <Check size={12} />}</i>}
              </label>
              <button
                type="button"
                title={m.name + ' · ' + role}
                aria-pressed={focused === m}
                onClick={() => focus(focused === m ? undefined : m.id)}
              >
                <i style={{ backgroundColor: m.colour }} />
                <span>
                  <bdi>{m.name}</bdi>
                  <small>
                    {role} · {tr(uvLabels[m.uvStatus])}
                  </small>
                </span>
                <Crosshair size={15} />
              </button>
            </div>
          )
        })}
      </div>
      {focused ? (
        <div className="model-focus">
          <div>
            <strong>
              <bdi>{focused.name}</bdi>
            </strong>
            <IconButton label="取消定位" size={14} icon={X} onClick={() => focus()} />
          </div>
          <p>
            {reason(focused)} · {tr('{0} 个网格', focused.meshes)} ·{' '}
            {tr('{0} 个三角面', focused.triangles.toLocaleString())}
          </p>
          <p>
            {focused.uvChecks.map((s) => tr(uvLabels[s])).join(' · ')}
            {focused.nodes.filter(Boolean).length > 0 && ' · ' + focused.nodes.filter(Boolean).join(' / ')}
          </p>
          {(focused.meshes > 1 || focused.duplicate) && <p>{tr('同名或共用材质的部件会一起变更。')}</p>}
        </div>
      ) : (
        <p className="hint">{tr('勾选要贴图的钣金，点击名称查看对应部件。锁定项不参与涂装。')}</p>
      )}
    </section>
  )
}

function ReviewNotes({
  info,
  body,
  rotation,
  length,
}: Pick<Props, 'info' | 'body' | 'rotation' | 'length'>) {
  const selected = info.materials.filter((m) => body.includes(m.name))
  const { width, height } = dimensions(info.size, rotation, +length)
  const notes: string[] = []
  if (!body.length) notes.push(tr('请填写车型并指定车身材质'))
  if (info.materials.length === 1 || info.materials.some((m) => m.role === 'mixed'))
    notes.push(tr('车窗、车牌若与车身共用材质，请先在建模软件中拆分。'))
  if (info.materials.some((m) => m.role === 'ground'))
    notes.push(tr('疑似包含地面或布景，可能影响车辆尺寸和车轮定位。'))
  if (
    +length >= 1 &&
    (width > +length * 0.82 || height > +length * 0.7 || width < +length * 0.18 || height < +length * 0.1)
  )
    notes.push(tr('长宽高比例异常，请确认车头方向和 Y 轴向上。'))
  if (selected.some((m) => m.role === 'shell'))
    notes.push(tr('外壳根据可见范围推测，请确认未包含玻璃和车轮。'))
  if (selected.some((m) => !m.uv)) notes.push(tr('所选材质缺少有效 UV，仍可用分面贴图和工作室展开图。'))
  if (selected.some((m) => m.uv && m.uvStatus !== 'ok'))
    notes.push(tr('原车 UV 可能存在退化、越界或重叠，请检查展开图。'))
  if (info.degenerate) notes.push(tr('检测到 {0} 个零面积三角面。', info.degenerate.toLocaleString()))
  if (info.triangles > 1_000_000) notes.push(tr('网格较密，低性能设备的预览和导出可能较慢。'))
  if (info.partial) notes.push(tr('投影计算量过大，仅显示部分网格。请先简化模型。'))
  if (!notes.length) return null
  return (
    <details className="model-warnings">
      <summary>
        <AlertTriangle size={15} />
        <strong>{tr('{0} 项需复核', notes.length)}</strong>
        <span>{notes[0]}</span>
      </summary>
      <ul>
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </details>
  )
}

export function ModelReview(props: Props) {
  const { info, rotation, length, turn, size, body, children, adjustment, setAdjustment } = props
  const [id, setFocused] = useState<number>()
  const [query, search] = useState('')
  const active = info.materials.find((m) => m.id === id)
  const meters = Number(length)
  const valid = meters >= 1 && meters <= 20
  const { width, height } = dimensions(info.size, rotation, meters)
  return (
    <>
      <div className="model-review">
        <div className="model-primary">
          <ProjectionPreview
            {...props}
            focused={active}
            focus={(id) => {
              search('')
              setFocused(id)
            }}
          />
          <div className="model-stats">
            <span>{tr('{0} 个网格', info.meshes.toLocaleString())}</span>
            <span>{tr('{0} 个顶点', info.vertices.toLocaleString())}</span>
            <span>{tr('{0} 个三角面', info.triangles.toLocaleString())}</span>
          </div>
          {children}
          <div className="pair">
            <label>
              {tr('实际车长（米）')}
              <input
                type="number"
                className="field"
                aria-label={tr('实际车长')}
                value={length}
                min={1}
                max={20}
                step=".001"
                placeholder="1 – 20"
                aria-invalid={!valid}
                onChange={(e) => size(e.target.value)}
              />
            </label>
            <div className="model-axis">
              <span>{tr('原模型车头朝向')}</span>
              <span className="model-direction">
                <Select
                  value={String(rotation)}
                  label="原模型车头朝向"
                  onChange={(v) => turn(Number(v) as Angle)}
                  items={[
                    ['-90', '+Z'],
                    ['90', '−Z'],
                    ['0', '−X'],
                    ['180', '+X'],
                  ]}
                />
                <IconButton
                  icon={FlipHorizontal2}
                  label="调转车头"
                  onClick={() => turn(reverse(rotation))}
                />
              </span>
            </div>
          </div>
          <div className="model-dimensions">
            <span>{tr('长 × 宽 × 高')}</span>
            <strong>
              {valid
                ? [meters, width, height].map((n) => n.toFixed(3)).join(' × ') + ' m'
                : tr('车长范围为 1 到 20 米')}
            </strong>
            <IconButton
              size={15}
              icon={RotateCcw}
              label="恢复建议尺寸和朝向"
              onClick={() => {
                size(String(info.estimate.length ?? ''))
                turn(info.heading.angle)
              }}
            />
          </div>
          <p className="hint">
            {(!valid || meters === info.estimate.length) && tr(units[info.estimate.unit])}{' '}
            {rotation === info.heading.angle && tr(headingLabels[info.heading.method])}
          </p>
        </div>
        <Materials {...props} focused={active} focus={setFocused} query={query} search={search} />
      </div>
      <ReviewNotes {...props} />
      {valid && (
        <WheelCalibrationPanel
          source={info.wheelSource}
          rotation={rotation}
          length={meters}
          body={body}
          value={adjustment}
          onChange={setAdjustment}
        />
      )}
    </>
  )
}
