import { useState, useEffect } from 'react'
import { AlertCircle, Download } from 'lucide-react'
import { t as tr } from '../i18n'
import { teslaHeight } from '../engine/tesla'
import { carById, layoutsFor } from '../data/library'
import { saveBlob } from '../studio/files'
import { uvNames, type UVLayout } from '../studio/types'
import { useStudio, viewport } from './session'
import { Head, Select, Spinner } from './Common'

interface Props {
  layout: UVLayout
  select: (layout: UVLayout) => void
  start: (fn: (signal: AbortSignal) => Promise<void>, cancelable?: boolean) => void
  busy: boolean
  progress: (message: string) => void
}

export function UVPanel({ layout, select, start, busy, progress }: Props) {
  const { project, uvBake } = useStudio()
  const car = carById(project)
  const [preview, show] = useState('')
  const layouts = layoutsFor(car)
  const tesla = layout === 'tesla'
  const [selectedSize, resize] = useState('4096')
  const side = tesla ? '1024' : selectedSize
  const [selectedStyle, change] = useState(uvBake ? 'underlay' : 'mask')
  const canBake = layout === 'studio' && project.skin?.carId === car.id
  const style = tesla || (selectedStyle === 'underlay' && !canBake) ? 'mask' : selectedStyle
  const underlay = style === 'underlay'
  useEffect(() => {
    const controller = new AbortController()
    let url = ''
    show('')
    const draw = async () => {
      const view = viewport.stage
      if (!view) throw Error('三维视图尚未就绪')
      const thumb = underlay
        ? await view.uvUnderlay(project, 384, controller.signal)
        : await view.uvTemplate(project, layout, tesla ? 1024 : 384, false, controller.signal)
      if (!controller.signal.aborted) {
        url = URL.createObjectURL(thumb)
        show(url)
      }
    }
    draw().catch(() => {
      if (!controller.signal.aborted) show('missing')
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [project, layout, underlay])
  const download = () =>
    start(async (signal) => {
      const view = viewport.stage
      if (!view) throw Error('三维视图尚未就绪')
      progress('生成 UV 模板')
      const blob = underlay
        ? await view.uvUnderlay(project, Number(side), signal, (p) =>
            progress(tr('展开当前底图') + ' ' + p + '%'),
          )
        : await view.uvTemplate(project, layout, Number(side), style === 'wire', signal)
      signal.throwIfAborted()
      saveBlob(blob, `ItaStudio-${car.id}-${layout}-${style}-${side}.png`)
    }, true)
  return (
    <div className="uv-panel">
      <Head
        extra={
          layouts.length > 1 ? (
            <Select
              label="UV 类型"
              value={layout}
              onChange={select}
              items={layouts.map((id) => [id, uvNames[id]])}
            />
          ) : (
            <small>{tr('ItaStudio 展开图')}</small>
          )
        }
      >
        {tr(car.make)} {tr(car.model)}
        {car.derivedFrom ? (
          <small>
            {' · '}
            {tr(car.series)}
          </small>
        ) : null}
      </Head>
      <div className="uv-row">
        <div className="uv-swatch">
          {preview === 'missing' ? (
            <AlertCircle />
          ) : preview ? (
            <img src={preview} alt={tr('UV 模板预览')} />
          ) : (
            <Spinner />
          )}
        </div>
        <div className="uv-controls">
          {tesla ? (
            <span className="uv-format">PNG · 1024 × {teslaHeight(car.id)}</span>
          ) : (
            <div>
              <Select
                label="模板样式"
                value={style}
                onChange={change}
                items={[
                  ['mask', '透明蒙版'],
                  ['wire', '三角网格'],
                  ...(canBake ? [['underlay', '当前底图'] as const] : []),
                ]}
              />
              <Select
                label="模板尺寸"
                value={side}
                onChange={resize}
                items={[
                  ['2048', '2K'],
                  ['4096', '4K'],
                  ['8192', '8K'],
                ]}
              />
            </div>
          )}
          <button type="button" className="subtle" disabled={busy} onClick={download}>
            <Download size={16} />
            {tr(underlay ? '下载展开贴图' : '下载 UV 模板')}
          </button>
        </div>
      </div>
      <p className="hint">
        {underlay
          ? tr('左右底图与强度会写入同一张透明 PNG，不含贴花。编辑后按整车导入，强度设为 100%。')
          : layout === 'studio'
            ? tr('从上到下为左侧、右侧和车顶，底部是前后杠。按原尺寸绘制后在下方导入。')
            : tesla
              ? tr('按 Tesla 模板原尺寸绘制。三维预览为近似投影，导出同款车衣时沿用原图。')
              : tr('模型自带的坐标可能重叠。选择「仅左半车」或「仅右半车」可独立替换一侧。')}
      </p>
    </div>
  )
}
