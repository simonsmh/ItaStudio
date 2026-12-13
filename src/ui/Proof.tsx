import { t as tr, display } from '../i18n'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Maximize, Minus, Plus, Redo2, Undo2, MousePointer2, Move, ShieldPlus } from 'lucide-react'
import { inspectArtwork } from '../studio/inspection'
import { carById } from '../data/library'
import { clipToPaint, drawSeams, guideDepth, findGuide, loadMask, type Mask } from '../engine/guides'
import { loadPrintAssets, locateLayer, renderPrint } from '../engine/print'
import { boundZone, encloses, zonesOn, protectedAt } from '../studio/zones'
import { AreaControls, AreaOverlay } from './ProtectedAreas'
import { studio } from '../studio/store'
import { clamp, faceNames, printRatios, type Decal, type Face, type Zone } from '../studio/types'
import { FaceStrip, IconButton, NumberBox, Select, Toggle } from './Common'
import { preserveFace, safe, useStudio } from './session'

type Gesture = {
  kind: 'move' | 'pan' | 'draw' | 'area'
  x: number
  y: number
  dx: number
  dy: number
  layer?: Decal
  area?: Zone
}
type Scroll = { x: number; y: number; fx: number; fy: number }
export function ProofDialog() {
  const { project, face, canRedo, canUndo, selection } = useStudio()
  const sheet = useRef<HTMLDivElement>(null),
    view = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<Gesture | null>(null),
    anchor = useRef<Scroll | null>(null)
  const [mask, changeMask] = useState<Mask | null>()
  const [bleed, show] = useState(true)
  const [pan, move] = useState(false)
  const [protect, maskMode] = useState(false)
  const [shape, changeShape] = useState<Zone['shape']>('rect')
  const [areaId, pickArea] = useState('')
  const [outline, drawOutline] = useState<Zone>()
  const areas = zonesOn(project, face)
  const activeArea = areas.find((z) => z.id === areaId)
  const selectArea = (id: string) => {
    pickArea(id)
    const target = areas.find((z) => z.id === id)
    if (target) changeShape(target.shape)
  }
  function switchTool(tool: 'layer' | 'pan' | 'protect') {
    move(tool === 'pan')
    maskMode(tool === 'protect')
    pickArea('')
    drawOutline(undefined)
  }
  const [zoom, magnify] = useState(1)
  const [bounds, measure] = useState({ width: 720, height: 290 })
  const [pointer, probe] = useState<{ x: number; y: number } | null>(null)
  const [fail, error] = useState('')
  const [ready, loaded] = useState(false)
  const car = carById(project),
    aspect = printRatios[face]
  const width = Math.max(1, Math.min(bounds.width - 24, (bounds.height - 26) * aspect)) * zoom
  const items = project.layers.filter((l) => l.face === face).reverse()
  const selected = studio.selected
  const g = findGuide(car.id)?.[face]
  const review = useMemo(() => inspectArtwork(project, face), [project, face, g])
  const flagged = review.layers.filter((item) => item.issues.length)
  const info = review.layers.find((item) => item.layerId === selection)
  const next = flagged[(flagged.findIndex((item) => item.layerId === selection) + 1) % flagged.length]
  const canPlace = !!(
    pointer &&
    guideDepth(g, pointer.x, pointer.y) &&
    !protectedAt(project, { face, ...pointer })
  )
  useLayoutEffect(() => {
    const el = view.current!
    const check = () => measure({ width: el.clientWidth, height: el.clientHeight })
    const watch = new ResizeObserver(check)
    watch.observe(el)
    check()
    return () => {
      watch.disconnect()
      if (drag.current?.layer) studio.finish()
    }
  }, [])
  useLayoutEffect(() => {
    const scroll = anchor.current
    if (!scroll) return
    const v = view.current!,
      s = sheet.current!
    v.scrollLeft = scroll.x * s.clientWidth + s.offsetLeft - scroll.fx
    v.scrollTop = scroll.y * s.clientHeight + s.offsetTop - scroll.fy
    anchor.current = null
  }, [width])
  function setZoom(to: number, fx?: number, fy?: number) {
    const value = clamp(to, 1, 8)
    if (value === zoom) return
    const v = view.current!,
      s = sheet.current!
    fx ??= v.clientWidth / 2
    fy ??= v.clientHeight / 2
    anchor.current = {
      x: clamp((v.scrollLeft + fx - s.offsetLeft) / s.clientWidth),
      y: clamp((v.scrollTop + fy - s.offsetTop) / s.clientHeight),
      fx,
      fy,
    }
    magnify(value)
  }
  useEffect(() => {
    const el = view.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      setZoom(
        zoom * Math.exp(-clamp(e.deltaY, -240, 240) * 0.0027),
        e.clientX - box.left,
        e.clientY - box.top,
      )
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })
  useLayoutEffect(() => {
    let active = true
    changeMask(undefined)
    loaded(false)
    error('')
    void loadMask(car, face).then((next) => {
      if (active) changeMask(next ?? null)
    })
    return () => {
      active = false
    }
  }, [car, face])
  useEffect(() => {
    if (mask === undefined) return
    let stop = false
    const draw = async () => {
      await Promise.all([loadPrintAssets(project), document.fonts.ready])
      if (stop) return
      const target = canvas.current!
      const size =
        Math.min(studio.drafting ? 1450 : 4608, Math.max(1380, Math.round(width * 1.7))) *
        Math.min(1, aspect)
      renderPrint(project, face, Math.round(size), true, target)
      if (mask) {
        if (bleed) {
          const ctx = target.getContext('2d')!
          ctx.save()
          ctx.globalCompositeOperation = 'destination-in'
          // White silhouette with low-alpha bleed around it. Both regions are editable.
          const matte = document.createElement('canvas')
          matte.width = target.width
          matte.height = target.height
          const fill = matte.getContext('2d')!
          fill.fillStyle = 'rgba(255,255,255,.22)'
          fill.fillRect(0, 0, matte.width, matte.height)
          fill.drawImage(mask, 0, 0, matte.width, matte.height)
          ctx.drawImage(matte, 0, 0)
          ctx.restore()
          matte.width = matte.height = 1
        } else clipToPaint(target, mask)
      }
      drawSeams(target, g)
      loaded(true)
    }
    void draw().catch(() => {
      if (!stop) error('无法读取图层，请检查导入图片。')
    })
    return () => {
      stop = true
    }
  }, [face, project, mask, width, aspect, bleed, g, studio.drafting])
  function choose(f: Face) {
    if (f === face) return
    magnify(1)
    move(false)
    probe(null)
    pickArea('')
    drawOutline(undefined)
    preserveFace(f)
  }
  function point(e: React.PointerEvent) {
    const rect = sheet.current!.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width,
      y = (e.clientY - rect.top) / rect.height
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { face, x, y } : null
  }
  function start(e: React.PointerEvent) {
    if (drag.current || e.button > 1 || !ready) return
    const pt = point(e)
    const v = view.current!
    v.setPointerCapture(e.pointerId)
    if (protect && pt && !e.shiftKey && !e.button) {
      const hit = [...areas].reverse().find((z) => encloses(z, pt.x, pt.y))
      selectArea(hit?.id || '')
      const area = hit ?? { id: '', carId: car.id, ...pt, width: 0, height: 0, shape }
      drag.current = { kind: hit ? 'area' : 'draw', x: e.clientX, y: e.clientY, dx: pt.x, dy: pt.y, area }
      return
    }
    const l =
      pt && !pan && !protect && !e.shiftKey && !e.button
        ? e.altKey && !selected?.locked
          ? selected
          : locateLayer(project, pt)
        : undefined
    const { clientX: x, clientY: y } = e
    if (l) {
      studio.select(l.id)
      studio.begin()
      drag.current = { kind: 'move', x, y, dx: l.x, dy: l.y, layer: l }
    } else {
      if (!protect && !pan && !e.shiftKey && !e.button) studio.select(null)
      drag.current = { kind: 'pan', x, y, dx: v.scrollLeft, dy: v.scrollTop }
    }
  }
  function update(e: React.PointerEvent) {
    const state = drag.current,
      pt = point(e)
    probe(pt)
    if (!state) return
    const dx = e.clientX - state.x,
      dy = e.clientY - state.y
    const v = view.current!,
      s = sheet.current!
    if (state.area) {
      const z = state.area
      if (state.kind === 'area') {
        drawOutline(boundZone({ ...z, x: z.x + dx / s.clientWidth, y: z.y + dy / s.clientHeight }))
      } else {
        const x = clamp(state.dx + dx / s.clientWidth),
          y = clamp(state.dy + dy / s.clientHeight)
        drawOutline({
          ...z,
          x: (state.dx + x) / 2,
          y: (state.dy + y) / 2,
          width: Math.abs(x - state.dx),
          height: Math.abs(y - state.dy),
        })
      }
    } else if (state.kind === 'move' && state.layer) {
      studio.update(state.layer.id, { x: state.dx + dx / s.clientWidth, y: state.dy + dy / s.clientHeight })
    } else {
      v.scrollLeft = state.dx - dx
      v.scrollTop = state.dy - dy
    }
  }
  function stop(cancel = false) {
    if (drag.current?.layer) studio.finish(cancel)
    if (
      drag.current?.area &&
      !cancel &&
      outline &&
      outline.face === face &&
      car.id === outline.carId &&
      outline.width >= 0.001 &&
      outline.height >= 0.001
    ) {
      const next = safe(() => studio.protect(outline, outline.id || undefined))
      if (next) pickArea(next.id)
    }
    drag.current = null
    drawOutline(undefined)
  }
  const edit = (patch: Partial<Decal>) => {
    if (selected) safe(() => studio.update(selected.id, patch))
  }
  return (
    <>
      <div className="proof-bar">
        <FaceStrip value={face} onChange={choose} />
        <div className="proof-tools">
          <IconButton label="校对撤销" icon={Undo2} disabled={!canUndo} onClick={() => studio.undo()} />
          <IconButton label="校对重做" icon={Redo2} disabled={!canRedo} onClick={() => studio.redo()} />
          <i className="sep" />
          <IconButton
            icon={MousePointer2}
            label="选择和拖动图层"
            aria-pressed={!pan && !protect}
            onClick={() => switchTool('layer')}
          />
          <IconButton icon={Move} label="平移画布" aria-pressed={pan} onClick={() => switchTool('pan')} />
          <IconButton
            icon={ShieldPlus}
            label="编辑保护区"
            aria-pressed={protect}
            onClick={() => switchTool(protect ? 'layer' : 'protect')}
          />
          <i className="sep" />
          <IconButton
            icon={Minus}
            label="缩小校对画布"
            onClick={() => setZoom(zoom / 1.45)}
            disabled={zoom === 1}
          />
          <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
          <IconButton
            icon={Plus}
            label="放大校对画布"
            onClick={() => setZoom(zoom * 1.45)}
            disabled={zoom === 8}
          />
          <IconButton icon={Maximize} label="适应窗口" onClick={() => setZoom(1)} />
        </div>
      </div>
      <div
        ref={view}
        className={'proof-view' + (pan ? ' panning' : protect ? ' protecting' : '')}
        onPointerDown={start}
        onPointerMove={update}
        onPointerUp={() => stop()}
        onLostPointerCapture={() => stop()}
        onPointerCancel={() => stop(true)}
        onPointerLeave={() => probe(null)}
      >
        <div className="proof-sheet" ref={sheet} style={{ width, height: width / aspect }}>
          <canvas
            ref={canvas}
            aria-label={display(faceNames[face]) + tr('校对画布')}
            style={{ visibility: ready ? 'visible' : 'hidden' }}
          />
          {areas
            .filter((z) => z.id !== outline?.id)
            .map((z) => (
              <AreaOverlay key={z.id} area={z} active={protect && areaId === z.id} />
            ))}
          {outline && <AreaOverlay area={outline} active />}
          {!protect && selected?.visible && (
            <i
              style={{
                left: selected.x * 100 + '%',
                top: selected.y * 100 + '%',
                width: selected.width * 100 + '%',
                height: ((selected.width * aspect) / selected.ratio) * 100 + '%',
                transform: 'translate(-50%,-50%) rotate(' + selected.rotation + 'deg)',
              }}
            />
          )}
        </div>
        {!ready && <span className="proof-load">{tr(fail) || tr('正在校对图层…')}</span>}
      </div>
      <div className="proof-foot">
        <Toggle label="显示出血图案" checked={bleed} disabled={!mask} onChange={show} />
        {next && (
          <button
            className="review-flag subtle"
            onClick={() => studio.select(next.layerId)}
            title={tr(next.issues.join('，'))}
          >
            {flagged.length} {tr('项待复核')}
          </button>
        )}
        <span>
          <span className="proof-detail">
            {pointer
              ? 'X ' + (pointer.x * 100).toFixed(1) + '%　Y ' + (pointer.y * 100).toFixed(1) + '%'
              : tr(car.make) + ' ' + tr(car.model)}
            　
          </span>
          {pointer && g ? (canPlace ? tr('可贴区') : tr('保护区')) : mask ? tr('钣金投影') : tr('平面稿')}
        </span>
      </div>
      {protect ? (
        <AreaControls
          items={areas}
          current={activeArea}
          shape={shape}
          onShape={changeShape}
          onSelect={selectArea}
          onDone={() => switchTool('layer')}
        />
      ) : (
        <>
          <div className="proof-values">
            <Select
              label="校对图层"
              value={selection ?? ''}
              onChange={(v) => studio.select(v || null)}
              items={[
                ['', items.length ? '选择图层' : '此面尚无图层'],
                ...items.map(
                  (l) => [l.id, l.name + (l.locked ? ' · 锁定' : !l.visible ? ' · 隐藏' : '')] as const,
                ),
              ]}
            />
            {selected && !selected.locked && (
              <>
                <div>
                  X
                  <NumberBox
                    label="校对水平位置"
                    min={-100}
                    max={200}
                    digits={1}
                    step={0.1}
                    onChange={(n) => edit({ x: n / 100 })}
                    value={selected.x * 100}
                    unit="%"
                  />
                </div>
                <div>
                  Y
                  <NumberBox
                    label="校对垂直位置"
                    min={-200}
                    max={300}
                    digits={1}
                    step={0.1}
                    onChange={(n) => edit({ y: n / 100 })}
                    value={selected.y * 100}
                    unit="%"
                  />
                </div>
                <div>
                  {tr('宽度')}
                  <NumberBox
                    label="校对宽度"
                    min={0.5}
                    max={300}
                    digits={1}
                    step={0.1}
                    onChange={(n) => edit({ width: n / 100 })}
                    value={selected.width * 100}
                    unit="%"
                  />
                </div>
                <div>
                  {tr('角度')}
                  <NumberBox
                    label="校对角度"
                    min={-360}
                    max={360}
                    digits={1}
                    step={1}
                    onChange={(rotation) => edit({ rotation })}
                    value={selected.rotation}
                    unit="°"
                  />
                </div>
              </>
            )}
            {selected?.locked && (
              <button className="subtle" onClick={() => edit({ locked: false })}>
                {tr('解锁图层')}
              </button>
            )}
          </div>
          {info && (
            <div className="layer-measure">
              <span>
                {tr('投影约')} {tr(info.projectedMm.join(' × '))} mm
              </span>
              {info.ppi != null && (
                <span>
                  {tr('原图')} {display(info.sourcePixels?.join(' × '))} {tr('px · 约')} {info.ppi} PPI
                </span>
              )}
              {info.issues.map((text) => (
                <span className="risk" key={text}>
                  {tr(text)}
                </span>
              ))}
              {info.resolutionAdvice && <span className="risk">{tr(info.resolutionAdvice)}</span>}
            </div>
          )}
          <p className="hint">
            {mask
              ? tr('亮区对应可贴钣金。拖动图案调整位置，滚轮缩放，按住 Shift 拖动平移。')
              : tr('当前车型没有可用的轮廓数据，图层以完整平面稿显示。')}
            {tr(
              '门缝为模型深度估计，投影尺寸未补偿曲面。施工前请按实车模板校准。用盾牌工具划出自定义保护区。原车 UV 底图请在三维视图查看。',
            )}
          </p>
        </>
      )}
    </>
  )
}
