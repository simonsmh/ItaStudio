import { t as tr, display } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  GripVertical,
  ImageUp,
  Layers,
  Lock,
  LockOpen,
  Plus,
  Scan,
  ScanSearch,
  Trash2,
  Type,
  WandSparkles,
} from 'lucide-react'
import { titleInk } from '../engine/print'
import { inspectLayer } from '../studio/inspection'
import { acceptImages, fromFile } from '../studio/files'
import { studio } from '../studio/store'
import { textDecal, focusBox } from '../studio/layout'
import { isSide, faceNames, opposite, type Decal, type Face } from '../studio/types'
import { FaceSelect, FaceStrip, Head, IconButton, LayerThumb, NumberBox, Slider, Toggle } from './Common'
import { layerMime, openPanel, preserveFace, run, safe, useStudio, viewport } from './session'

function SourceImage({ layer: l }: { layer: Decal }) {
  const { project } = useStudio()
  const input = useRef<HTMLInputElement>(null)
  const [all, together] = useState(false)
  const [busy, mark] = useState(false)
  const count = project.layers.filter((d) => !d.locked && d.assetId === l.assetId).length
  const { ppi, sourcePixels, resolutionAdvice } = inspectLayer(project, l)
  function take(file: File) {
    mark(true)
    void run(async () => {
      const asset = await fromFile(file)
      if (studio.project !== project) throw Error('设计已更改，请重新选择要替换的图层')
      const changed = studio.replaceAsset(l.id, asset, all)
      studio.notify(tr('已替换 {0} 个图层，保留位置、宽度和旋转', changed.length))
    }).finally(() => mark(false))
  }
  return (
    <div className="source-image">
      <Head
        extra={
          <small>
            {display(sourcePixels?.join(' × '))} {tr('px · 约')} {ppi} PPI
          </small>
        }
      >
        {tr('原图')}
      </Head>
      {count > 1 && (
        <Toggle label={'同步未锁定的同图层（' + count + '）'} checked={all} onChange={together} />
      )}
      <input
        ref={input}
        type="file"
        aria-label={tr('选择替换图片')}
        accept={acceptImages}
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0]
          if (f) take(f)
          e.currentTarget.value = ''
        }}
      />
      <button className="subtle wide" disabled={busy} onClick={() => input.current?.click()}>
        <ImageUp size={17} />
        {busy ? tr('读取中…') : tr('原位替换图片')}
      </button>
      {resolutionAdvice && (
        <p className="hint">
          {tr(resolutionAdvice)}
          {tr('。')}
        </p>
      )}
      <p className="hint">{tr('保留位置、宽度、旋转与翻转。高度按新图比例调整，PPI 按车身投影估算。')}</p>
    </div>
  )
}
function Transform({ layer: l }: { layer: Decal }) {
  const inspection = inspectLayer(studio.project, l)
  const asset = l.kind === 'image' ? studio.asset(l.assetId) : undefined
  const pivot = studio.focusAnchor(l)
  const position = pivot ? focusBox(pivot, l) : l
  const patch = (changes: Partial<Decal>) =>
    safe(() => studio.update(l.id, changes, pivot ? 'focus' : 'center'))
  if (l.locked)
    return (
      <button className="subtle wide" onClick={() => patch({ locked: false })}>
        <LockOpen size={16} />
        {tr('解锁以调整图层')}
      </button>
    )
  return (
    <section className="transform">
      <Head
        extra={
          <FaceSelect
            face={l.face}
            onChange={(f) => {
              patch({ face: f })
              preserveFace(f)
            }}
          />
        }
      >
        <Scan size={18} />
        {tr('变换')}
      </Head>
      {inspection.issues.length > 0 && (
        <button
          className="subtle review-flag"
          title={tr('打开分面校对')}
          onClick={() => studio.ui({ dialog: 'proof' })}
        >
          {tr(inspection.issues[0])} {tr('· 校对')}
        </button>
      )}
      {asset?.focus && (
        <Toggle
          label="围绕焦点变换"
          checked={!!pivot}
          caption={pivot ? '坐标、缩放和旋转以人物焦点为准' : '坐标和变换以原图中心为准'}
          onChange={(enabled) => studio.ui({ focusPivot: { id: l.id, enabled } })}
        />
      )}
      <div className="xy">
        <span>X</span>
        <NumberBox
          label="水平位置"
          value={position.x * 100}
          min={-100}
          max={200}
          digits={1}
          step={0.1}
          unit="%"
          onChange={(v) => patch({ x: v / 100 })}
        />
        <span>Y</span>
        <NumberBox
          label="垂直位置"
          value={position.y * 100}
          min={-200}
          max={300}
          digits={1}
          step={0.1}
          unit="%"
          onChange={(v) => patch({ y: v / 100 })}
        />
      </div>
      <Slider
        label="宽度"
        min={0.005}
        max={pivot || l.width > 1.2 ? 3 : 1.2}
        step={0.001}
        value={l.width}
        digits={1}
        onChange={(width) => patch({ width })}
      />
      <Slider
        label="旋转"
        min={-180}
        max={180}
        step={1}
        percent={false}
        value={l.rotation}
        unit="°"
        onChange={(rotation) => patch({ rotation })}
      />
      <Slider label="不透明度" value={l.opacity} onChange={(opacity) => patch({ opacity })} />
      <div className="two-buttons">
        <button
          className={l.flipX ? 'active' : 'subtle'}
          aria-pressed={l.flipX}
          onClick={() => patch({ flipX: !l.flipX })}
        >
          <FlipHorizontal2 />
          {tr('水平翻转')}
        </button>
        <button
          className={l.flipY ? 'active' : 'subtle'}
          aria-pressed={l.flipY}
          onClick={() => patch({ flipY: !l.flipY })}
        >
          <FlipVertical2 />
          {tr('垂直翻转')}
        </button>
      </div>
      {l.kind === 'image' && <SourceImage layer={l} />}
      {l.kind === 'text' && (
        <button className="subtle wide" onClick={() => openPanel('text')}>
          <Type size={17} />
          {tr('编辑文字')}
        </button>
      )}
    </section>
  )
}
function Row({ l }: { l: Decal }) {
  const { selection } = useStudio()
  const node = useRef<HTMLDivElement>(null)
  const [over, set] = useState(false)
  const selected = selection === l.id
  useEffect(() => {
    const el = node.current
    if (!selected || !el) return
    const list = el.parentElement!
    if (
      el.offsetTop < list.scrollTop ||
      el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight
    )
      list.scrollTop = el.offsetTop - 4
  }, [selected])
  return (
    <div
      className={'layer' + (selected ? ' chosen' : '') + (over ? ' over' : '')}
      ref={node}
      draggable={!l.locked}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData(layerMime, l.id)
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(layerMime)) {
          e.preventDefault()
          set(true)
        }
      }}
      onDragLeave={() => set(false)}
      onDrop={(e) => {
        set(false)
        const id = e.dataTransfer.getData(layerMime)
        if (id && id !== l.id) {
          e.preventDefault()
          safe(() => studio.reorder(id, studio.project.layers.indexOf(l)))
        }
      }}
    >
      <button
        className="layer-select"
        onClick={() => studio.select(selected ? null : l.id)}
        aria-pressed={selected}
        title={l.generated ? tr(l.name) : l.name}
        onDoubleClick={() => {
          studio.select(l.id)
          if (l.kind === 'text') openPanel('text')
        }}
      >
        <GripVertical size={16} />
        <LayerThumb layer={l} />
        <span style={{ opacity: l.visible ? 1 : 0.6 }}>{l.generated ? tr(l.name) : l.name}</span>
      </button>
      <IconButton
        icon={l.visible ? Eye : EyeOff}
        label={tr(l.visible ? '隐藏{0}' : '显示{0}', l.generated ? tr(l.name) : l.name)}
        size={17}
        onClick={() => studio.update(l.id, { visible: !l.visible })}
      />
      <IconButton
        icon={l.locked ? Lock : LockOpen}
        label={tr(l.locked ? '解锁{0}' : '锁定{0}', l.generated ? tr(l.name) : l.name)}
        size={16}
        className={l.locked ? 'accent' : ''}
        onClick={() => studio.update(l.id, { locked: !l.locked })}
      />
    </div>
  )
}
export function LayerPanel() {
  const { project, face } = useStudio()
  const l = studio.selected
  const list = project.layers.filter((d) => d.face === face).reverse()
  const idx = l ? list.indexOf(l) : -1
  const shift = (delta: number) => {
    if (l && list[idx + delta]) safe(() => studio.reorder(l.id, project.layers.indexOf(list[idx + delta])))
  }
  return (
    <>
      <FaceStrip value={face} />
      <div className="sections layer-content">
        {list.length ? (
          <section>
            <div className="layer-list" key={face}>
              {list.map((l) => (
                <Row key={l.id} l={l} />
              ))}
            </div>
            {l && (
              <div className="layer-actions">
                <IconButton
                  icon={ArrowUp}
                  size={17}
                  label="上移一层"
                  disabled={idx <= 0 || l.locked}
                  onClick={() => shift(-1)}
                />
                <IconButton
                  icon={ArrowDown}
                  size={17}
                  label="下移一层"
                  disabled={idx === list.length - 1 || l.locked}
                  onClick={() => shift(1)}
                />
                <IconButton
                  icon={ScanSearch}
                  size={17}
                  label="放大查看图层"
                  onClick={() => safe(() => viewport.stage?.focusLayer(l))}
                />
                <span className="spacer" />
                <button onClick={() => safe(() => studio.duplicate(l.id))}>
                  <Copy />
                  {tr('复制')}
                </button>
                <button disabled={l.locked} onClick={() => safe(() => studio.remove(l.id))}>
                  <Trash2 />
                  {tr('删除')}
                </button>
              </div>
            )}
          </section>
        ) : (
          <div className="empty">
            <Layers />
            <strong>
              {display(faceNames[face])}
              {tr('尚无图层')}
            </strong>
            <button onClick={() => openPanel('library')}>{tr('添加素材')}</button>
          </div>
        )}
        {l ? (
          <Transform key={l.id} layer={l} />
        ) : (
          !!list.length && (
            <p className="hint">{tr('选择图层调整位置和大小，拖动列表里的图层可以改变叠放顺序。')}</p>
          )
        )}
        {l && (
          <p className="hint">
            {tr('X、Y 为相对当前车面的中心位置。')}
            {l.generated ? tr('锁定后，智能布局会保留此图层。') : ''}
          </p>
        )}
      </div>
      {isSide(face) && !!list.length && (
        <button className="panel-action primary" onClick={() => studio.ui({ dialog: 'transfer' })}>
          <FlipHorizontal2 />
          {tr('镜像到')}
          {display(faceNames[opposite(face)])}
        </button>
      )}
    </>
  )
}
const fonts = [
  ['sans', '现代黑体'],
  ['race', '竞速斜体'],
  ['serif', '经典衬线'],
  ['narrow', '紧凑体'],
] as const
export function TextPanel() {
  const { project, face } = useStudio()
  const selected = studio.selected
  const text = selected?.kind === 'text' ? selected : null
  const [draft, set] = useState(() => textDecal('', face))
  const l = text || draft
  const update = (patch: Partial<Decal>) => {
    if (patch.text !== undefined) {
      const value = patch.text.trim()
      patch.name = value || '文字'
      const temp = textDecal(value || ' ', face)
      patch.ratio = temp.ratio
      if (!text) patch.width = temp.width
    }
    if (text) safe(() => studio.update(text.id, patch))
    else set({ ...draft, ...patch })
  }
  const focus = () => {
    if (text) studio.begin()
  }
  const blur = () => studio.finish()
  function create() {
    if (text) {
      studio.select(null)
      set(textDecal('', face))
      return
    }
    safe(() => {
      if (!draft.text?.trim()) throw Error('请先输入文字')
      const { id, x, y, ...parameters } = draft
      studio.addText(draft.text, face, { ...parameters, face, name: draft.text.trim() })
      studio.notify(tr('文字已添加到{0}', tr(faceNames[face])))
    })
  }
  const changeFace = (f: Face) => {
    if (text) update({ face: f })
    preserveFace(f)
  }
  const available = project.layers.filter((d) => d.kind === 'text' && d.face === face)
  return (
    <>
      <div className="sections text-panel">
        {available.length > 0 && (
          <div className="text-chips">
            {available.map((t) => (
              <button
                key={t.id}
                aria-pressed={l.id === t.id}
                className={'subtle' + (l.id === t.id ? ' chosen' : '')}
                onClick={() => studio.select(t.id === text?.id ? null : t.id)}
              >
                {t.generated ? tr(t.name) : t.name}
              </button>
            ))}
          </div>
        )}
        {text?.locked ? (
          <button className="subtle wide" onClick={() => studio.update(text.id, { locked: false })}>
            <LockOpen size={17} />
            {tr('解锁以编辑文字')}
          </button>
        ) : (
          <>
            <section>
              <Head extra={<FaceSelect face={face} onChange={changeFace} />}>
                {text ? tr('编辑文字') : tr('添加文字')}
              </Head>
              <input
                className="field"
                value={l.text || ''}
                onFocus={focus}
                onBlur={blur}
                maxLength={96}
                aria-label={tr('车身文字')}
                placeholder={tr('输入文字，例如 LILY')}
                onChange={(e) => update({ text: e.target.value })}
              />
              <input
                className="field"
                value={l.subtitle || ''}
                onFocus={focus}
                onBlur={blur}
                maxLength={60}
                aria-label={tr('副标题')}
                placeholder={tr('副标题（可选）')}
                onChange={(e) => update({ subtitle: e.target.value })}
              />
              <Head>{tr('字体')}</Head>
              <div className="font-options">
                {fonts.map(([id, name]) => (
                  <button
                    className={'subtle ' + id + (id === l.font ? ' chosen' : '')}
                    key={id}
                    onClick={() => update({ font: id })}
                  >
                    <b>Aa</b>
                    {display(name)}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <div className="paint-inputs">
                <label>
                  {tr('文字颜色')}
                  <input type="color" value={l.color} onChange={(e) => update({ color: e.target.value })} />
                </label>
                <label>
                  {tr('描边颜色')}
                  <input
                    type="color"
                    value={l.stroke}
                    onChange={(e) => update({ stroke: e.target.value })}
                  />
                </label>
              </div>
              {text && (
                <button
                  className="subtle wide"
                  title={tr('按当前位置下方的底漆和图层调整文字及描边颜色')}
                  onClick={() =>
                    safe(() => {
                      update(titleInk(project, text))
                      studio.notify('已根据文字下方的配色调整字色和描边')
                    })
                  }
                >
                  <WandSparkles size={16} />
                  {tr('根据背景调整字色')}
                </button>
              )}
              <Slider
                label="描边宽度"
                value={l.outline ?? 0}
                max={18}
                step={1}
                percent={false}
                onChange={(outline) => update({ outline })}
              />
              <Slider
                label="字间距"
                value={l.spacing ?? 0}
                min={-6}
                max={24}
                step={1}
                percent={false}
                onChange={(spacing) => update({ spacing })}
              />
              <Slider
                label="宽度"
                value={l.width}
                min={0.01}
                max={1}
                onChange={(width) => update({ width })}
              />
              <Slider
                label="旋转"
                value={l.rotation}
                min={-180}
                max={180}
                step={1}
                percent={false}
                unit="°"
                onChange={(rotation) => update({ rotation })}
              />
              {text && (
                <button className="subtle wide" onClick={() => openPanel('layers')}>
                  <Scan size={16} />
                  {tr('位置和更多变换')}
                </button>
              )}
            </section>
          </>
        )}
      </div>
      <button className="primary panel-action" disabled={!text && !l.text?.trim()} onClick={create}>
        <Plus />
        {text ? tr('新建文字') : tr('添加到') + display(faceNames[face])}
      </button>
    </>
  )
}
