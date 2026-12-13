import { t as tr, display } from '../i18n'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AlertCircle,
  Camera,
  CarFront,
  Check,
  CloudUpload,
  Download,
  FileDown,
  FlipHorizontal2,
  Layers,
  Plus,
  X,
} from 'lucide-react'
import type { Angle } from '../engine/modelPreview'
import type { WheelAdjustment } from '../studio/wheelCalibration'
import { photoSize } from '../studio/photography'
import { PhotoQuality } from './PhotoQuality'
import type { PhotoSamples } from '../engine/photo'
import { UVPanel } from './UVPanel'
import { studio } from '../studio/store'
import {
  faceNames,
  opposite,
  faces,
  printRatios,
  type Dialog as EditorDialog,
  type Face,
  type Asset,
  type UVLayout,
  skinLayoutOn,
  type UVSide,
} from '../studio/types'
import { carById, layoutsFor } from '../data/library'
import {
  acceptImages,
  carFromModel,
  inspectCar,
  fromFile,
  saveBlob,
  saveProject,
  type ModelInspection,
} from '../studio/files'
import { exportFlat, printWidth } from '../studio/output'
import { panelWidth } from '../studio/inspection'
import { makeLayer } from '../studio/layout'
import { FaceSelect, Head, IconButton, Segments, Select, Spinner, Toggle } from './Common'
import { go, preserveFace, useStudio, viewport } from './session'

// Loading an optional panel must never unmount the active 3D editor. Keep
// file import and the project save action available without another request.
function unavailable() {
  return {
    default: () => (
      <p role="alert" className="error-message">
        {tr('面板加载失败，请下载工程后刷新页面。')}
      </p>
    ),
  }
}
const TeslaExport = lazy(() =>
  import('./TeslaExport').then((m) => ({ default: m.TeslaExport })).catch(unavailable),
)
const ProofDialog = lazy(() =>
  import('./Proof').then((m) => ({ default: m.ProofDialog })).catch(unavailable),
)
const CompareDialog = lazy(() =>
  import('./Compare').then((m) => ({ default: m.CompareDialog })).catch(unavailable),
)
const PresetsDialog = lazy(() =>
  import('./Presets').then((m) => ({ default: m.PresetsDialog })).catch(unavailable),
)
const ColorwayDialog = lazy(() =>
  import('./Colorways').then((m) => ({ default: m.ColorwayDialog })).catch(unavailable),
)

const VersionsDialog = lazy(() =>
  import('./Versions').then((m) => ({ default: m.Versions })).catch(unavailable),
)
const ShareDialog = lazy(() =>
  import('./ShareDialog').then((m) => ({ default: m.ShareDialog })).catch(unavailable),
)

type Dialog = Exclude<EditorDialog, 'concepts' | 'gallery'>
const titles: Record<Dialog, string> = {
  versions: '工程版本库',
  share: '分享三维设计',
  presets: '整车方案库',
  palette: '角色配色册',
  export: '导出设计',
  import: '导入素材',
  vehicleImport: '导入车辆',
  new: '新建设计',
  rename: '重命名工程',
  transfer: '双侧布局',
  proof: '分面校对',
  compare: '对比漆面',
}
type Props = {
  start: (fn: (signal: AbortSignal) => Promise<void>, cancelable?: boolean) => void
  busy: boolean
  progress: (s: string) => void
  loading: string
}
function close() {
  studio.ui({
    dialog: null,
    presetEntry: undefined,
    paletteEntry: undefined,
    exportTemplate: undefined,
  })
}
function FileArea({
  label,
  caption,
  accept,
  multiple = false,
  onFiles,
  disabled = false,
}: {
  label: string
  caption: ReactNode
  accept: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  disabled?: boolean
}) {
  const [drag, set] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        aria-label={tr(label)}
        hidden
        type="file"
        multiple={multiple}
        accept={accept}
        ref={ref}
        onChange={(e) => {
          const a = Array.from(e.target.files || [])
          if (a.length) onFiles(a)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        className={'file-area' + (drag ? ' over' : '')}
        disabled={disabled}
        onClick={() => ref.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          set(true)
        }}
        onDragLeave={() => set(false)}
        onDrop={(e) => {
          e.preventDefault()
          set(false)
          if (e.dataTransfer.files.length && !disabled) onFiles(Array.from(e.dataTransfer.files))
        }}
      >
        <CloudUpload />
        <strong>{tr(label)}</strong>
        <span>{display(caption)}</span>
      </button>
    </>
  )
}
type ImportMode = 'assets' | 'flat' | 'skin'
const imports: [ImportMode, string][] = [
  ['assets', '图片素材'],
  ['flat', '分面贴图'],
  ['skin', '原车 UV'],
]
function ImportDialog({ start, busy, progress }: Props) {
  const { project, face: active, panel, uvTarget, uvPreset, uvExisting } = useStudio()
  const [target, aim] = useState<UVSide | 'both'>(uvTarget ?? 'both')
  const [mode, choose] = useState<ImportMode>(panel === 'paint' ? 'skin' : 'assets')
  const [face, set] = useState<Face>(active)
  const car = carById(project)
  const [preferred, pickLayout] = useState<UVLayout>(
    uvPreset ??
      (project.skin?.carId === car.id
        ? uvTarget
          ? skinLayoutOn(project.skin, uvTarget)
          : (project.skin.layout ?? 'native')
        : car.source
          ? 'native'
          : 'studio'),
  )
  const layout = layoutsFor(car).includes(preferred) ? preferred : 'studio'
  const [chosen, chooseExisting] = useState(uvExisting ?? '')
  const stored = project.uploads.filter(
    (a) => a.type === 'skin' && (!a.uvCarId || a.uvCarId === car.id) && (a.uvLayout ?? 'native') === layout,
  )
  const existing = stored.find((a) => a.id === chosen)
  const reuse = () =>
    start(async () => {
      if (!existing || studio.project.carId !== car.id) throw Error('贴图与车型或 UV 模板不匹配')
      studio.setSkin(existing.id, undefined, target === 'both' ? undefined : target)
      studio.ui({ dialog: null, panel: 'paint' })
      if (target !== 'both') studio.notify(tr('已更新{0}贴图，另一侧保持不变', tr(faceNames[target])))
    })
  const select = (files: File[]) =>
    start(async () => {
      if (mode !== 'assets' && files.length > 1) throw Error('请选择一张贴图')
      if (files.length > 24 || files.reduce((n, f) => n + f.size, 0) > 150 * 1024 ** 2)
        throw Error('单次最多 24 张，总计不超过 150 MB')
      if (files.length + studio.project.uploads.length > 500) throw Error('请先移除不再使用的素材')
      const assets: Asset[] = []
      for (const f of files) {
        progress('读取素材 ' + (assets.length + 1) + ' / ' + files.length)
        const asset = await fromFile(f, mode === 'skin')
        if (mode === 'skin') {
          if (studio.project.carId !== car.id) throw Error('车型已切换，请重新选择放置位置')
          asset.uvLayout = layout
          asset.uvCarId = car.id
        }
        assets.push(asset)
      }
      if (mode === 'flat') {
        const a = assets[0]
        if (studio.project.layers.length >= 240) throw Error('已达 240 层上限，请先移除部分图层')
        const l = makeLayer({
          name: a.name,
          assetId: a.id,
          face,
          width: 1,
          ratio: printRatios[face],
          x: 0.5,
          y: 0.5,
        })
        studio.insert(l, { uploads: [a, ...studio.project.uploads] })
        studio.ui({ dialog: null, panel: 'layers', tab: 'uploads' })
        preserveFace(face)
        studio.notify(tr('已适配到{0}整个投影面', tr(faceNames[face])))
      } else
        studio.upload(
          assets,
          undefined,
          mode === 'skin',
          mode === 'skin' && target !== 'both' ? target : undefined,
        )
    })
  const desc =
    mode === 'assets'
      ? '保留透明通道和原图分辨率。导入后从「我的素材」拖到车身，或在智能布局中选作主图。'
      : mode === 'flat'
        ? tr(
            '图片会铺满当前投影面，车窗、轮胎等区域由模型遮罩保护。建议使用 {0} × {1} px。',
            printWidth(face, 4096),
            Math.round(printWidth(face, 4096) / printRatios[face]),
          )
        : target === 'both'
          ? tr('UV 底图位于涂装图层下方，可在车漆面板调整强度。')
          : tr('以车身中线为界，另一侧保留原贴图或底漆。')
  return (
    <>
      <Segments value={mode} items={imports} onChange={choose} label="素材用途" />
      {mode === 'skin' && (
        <>
          <UVPanel layout={layout} select={pickLayout} busy={busy} progress={progress} start={start} />
          <Segments
            label="UV 应用范围"
            value={target}
            onChange={aim}
            items={[
              ['both', '整车'],
              ['left', '仅左半车'],
              ['right', '仅右半车'],
            ]}
          />
          {stored.length > 0 && (
            <div className="uv-existing">
              {existing && <img src={existing.thumb} alt="" />}
              <Select
                label="已有 UV 贴图"
                value={existing?.id ?? ''}
                onChange={chooseExisting}
                items={[['', '从已有贴图中选'], ...stored.map((a) => [a.id, a.name] as const)]}
              />
              <button type="button" className="subtle" onClick={reuse} disabled={busy || !existing}>
                {tr('套用到{0}', tr(target === 'both' ? '整车' : faceNames[target]))}
              </button>
            </div>
          )}
        </>
      )}
      {mode === 'flat' && <Head extra={<FaceSelect face={face} onChange={set} />}>{tr('车身区域')}</Head>}
      <FileArea
        accept={acceptImages}
        label={mode === 'assets' ? '点选或拖入透明 PNG' : '点选或拖入贴图'}
        caption={
          <>
            PNG、JPG、WebP、AVIF、TGA、DDS
            <br />
            {mode === 'assets' ? tr('支持多选 · ') : ''}
            {tr('单个文件最大 95 MB')}
          </>
        }
        multiple={mode === 'assets'}
        disabled={busy}
        onFiles={select}
      />
      <p className="hint">{tr(desc)}</p>
      <p className="fine-print">{tr('仅处理本机文件。请使用有权使用的素材。')}</p>
    </>
  )
}
type Kind = 'photo' | 'flat' | 'tesla' | 'project'
const outputs: [Kind, string][] = [
  ['photo', '渲染照片'],
  ['flat', '分面图'],
  ['tesla', 'Tesla 车衣'],
  ['project', '工程文件'],
]
const aspectOptions = [
  ['16:9', '16∶9  横屏'],
  ['3:2', '3∶2  摄影'],
  ['1:1', '1∶1  方形'],
  ['4:5', '4∶5  竖幅'],
  ['9:16', '9∶16  手机壁纸'],
] as const
const widths = [
  ['1920', '全高清 · 1920'],
  ['2560', '2K · 2560'],
  ['3840', '4K · 3840'],
  ['7680', '8K · 7680'],
  ['15360', '16K · 15360 (PNG)'],
] as const
const flatWidths = [
  ['2048', '2K · 2048'],
  ['4096', '4K · 4096'],
  ['8192', '8K · 8192'],
  ['16384', '16K · 16384'],
  ['32768', '32K · 32768'],
] as const
function maxFlat(face: Face | 'all') {
  return face === 'all' ? 8192 : face === 'left' || face === 'right' ? 32768 : 16384
}
function ExportDialog({ start, progress, loading, busy }: Props) {
  const { project, face: active, exportTemplate } = useStudio()
  const [kind, tab] = useState<Kind>(exportTemplate ? 'tesla' : 'photo')
  const [aspect, shape] = useState<string>('16:9')
  const [size, quality] = useState<string>('3840')
  const [samples, setSamples] = useState<PhotoSamples>(1)
  const [flat, res] = useState<string>('4096')
  const [format, mime] = useState<'png' | 'jpg'>('png')
  const [face, set] = useState<Face | 'all'>(active)
  const [paint, include] = useState(false)
  const [clip, contour] = useState(false)
  const { width: W, height: H } = photoSize(+size, aspect)
  const width = face === 'all' ? 0 : printWidth(face, +flat)
  const dpi =
    face === 'all' ? 0 : Math.round((width * 0.0254) / (carById(project).length * panelWidth[face]))
  const tabs = <Segments value={kind} items={outputs} onChange={tab} label="导出类型" />
  if (kind === 'tesla')
    return (
      <>
        {tabs}
        <TeslaExport />
      </>
    )
  const run = () =>
    start(
      async (signal) => {
        if (kind === 'photo') {
          const stage = viewport.stage
          if (!stage) throw Error('三维视图尚未就绪')
          progress('正在渲染 ' + W + ' × ' + H + '…')
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          const result = await stage.snapshot(
            W,
            H,
            format === 'png' ? 'image/png' : 'image/jpeg',
            progress,
            samples,
            signal,
          )
          signal.throwIfAborted()
          saveBlob(result, project.name + '-' + W + 'x' + H + '.' + format)
        } else if (kind === 'flat') {
          await exportFlat(project, face, +flat, paint, progress, clip, signal)
        } else saveProject(project)
        close()
        studio.notify(
          kind === 'photo'
            ? tr('已生成 {0} × {1} 照片', W, H)
            : kind === 'flat'
              ? '分面图已生成'
              : '工程已打包',
        )
      },
      kind === 'flat' || kind === 'photo',
    )
  return (
    <>
      {tabs}
      {kind === 'photo' ? (
        <>
          <label className="labeled">
            {tr('画面比例')}
            <Select label="画面比例" items={aspectOptions} value={aspect} onChange={shape} />
          </label>
          <label className="labeled">
            {tr('最长边')}
            <Select
              label="渲染尺寸"
              items={widths}
              value={size}
              onChange={(value) => {
                quality(value)
                if (+value > 8192) mime('png')
              }}
            />
          </label>
          <label className="labeled">
            {tr('图片格式')}
            <Segments
              label="图片格式"
              items={
                +size > 8192
                  ? [['png', 'PNG']]
                  : [
                      ['png', 'PNG'],
                      ['jpg', 'JPEG'],
                    ]
              }
              value={format}
              onChange={mime}
            />
          </label>
          <PhotoQuality samples={samples} change={setSamples} />
          <div className="output-total">
            <Camera size={23} />
            <strong>
              {W} × {H}
            </strong>
            px
          </div>
          <p className="hint">
            {tr('保留当前视角和缩放，自动去除界面并按所选比例重新构图。')}
            {Number(size) > 8192
              ? tr('16K 按块渲染为 PNG，可能耗时数分钟。请保留足够内存。')
              : Number(size) > 3840
                ? tr('8K 导出占用较多显存，建议使用桌面显卡。')
                : ''}
          </p>
        </>
      ) : kind === 'flat' ? (
        <>
          <label className="labeled">
            {tr('车身区域')}
            <Select
              value={face}
              onChange={(next) => {
                set(next)
                res(String(Math.min(+flat, maxFlat(next))))
              }}
              label="要导出的区域"
              items={[['all', '全部六面 · ZIP'], ...faces.map((f) => [f, faceNames[f]] as const)]}
            />
          </label>
          <label className="labeled">
            {tr('最长边')}
            <Select
              label="分面尺寸"
              value={flat}
              onChange={res}
              items={flatWidths.filter(([n]) => +n <= maxFlat(face))}
            />
          </label>
          <Toggle
            checked={paint}
            label="包含底漆"
            onChange={include}
            caption={paint ? '图层铺在当前底漆上' : '保留透明背景'}
          />
          <Toggle
            checked={clip}
            label="按可贴区域裁切"
            onChange={contour}
            caption={clip ? '根据当前车型的投影轮廓保留钣金图案' : '保留图层的全部出血区域'}
          />
          <div className="output-total">
            <Layers size={23} />
            <strong>
              {face === 'all'
                ? tr('6 张 PNG + 布局信息')
                : width + ' × ' + Math.round(width / printRatios[face]) + ' px'}
            </strong>
          </div>
          {face !== 'all' && (
            <p className="hint">
              {tr('按模型投影尺寸估算约')} {dpi} {tr('PPI。')}
              {+flat > 8192
                ? tr('分块绘制后合成一张 PNG，建议使用桌面浏览器。')
                : tr('图像细节受原始素材分辨率限制。')}
            </p>
          )}
          <p className="hint">
            {tr('原车 UV、光影和漆面反射不参与平面导出。投影轮廓仅供校对，施工前需按实车模板调整。')}
          </p>
        </>
      ) : (
        <>
          <div className="output-total">
            <FileDown />
            <strong>{project.name}.ita</strong>
          </div>
          <p className="hint">
            {tr('工程文件包含')} {project.layers.length} {tr('个图层、')}
            {project.uploads.length} {tr('张导入图片、')}
            {project.cars.length}{' '}
            {tr('个本地模型、当前视角，以及车漆、轮毂和环境设置。内置资源按编号引用。')}
          </p>
          <p className="hint">{tr('点击顶部工程名，选择「打开工程」可继续编辑。')}</p>
        </>
      )}
      <button className="primary wide" disabled={busy} onClick={run}>
        {busy ? (
          <>
            <Spinner />
            {tr(loading) || tr('生成中…')}
          </>
        ) : (
          <>
            <Download size={18} />
            {tr('导出')}
            {kind === 'photo'
              ? format.toUpperCase()
              : kind === 'flat'
                ? face === 'all'
                  ? ' ZIP'
                  : ' PNG'
                : tr('工程')}
          </>
        )}
      </button>
    </>
  )
}
function MirrorDialog({ start }: Props) {
  const { face } = useStudio(),
    l = studio.selected
  const [scope, setScope] = useState<'all' | 'one'>(l ? 'one' : 'all')
  const [mirror, toggle] = useState(true)
  const [replace, setReplace] = useState(false)
  const [readable, read] = useState(true)
  const other = opposite(face)
  const submit = () =>
    start(async () => {
      studio.copySide(
        face,
        mirror,
        scope === 'all' && replace,
        scope === 'one' ? studio.selectedIds : undefined,
        readable,
      )
      close()
      go(other)
    })
  return (
    <>
      <div className="output-total">
        <strong>{display(faceNames[face])}</strong>
        <FlipHorizontal2 />
        <strong>{display(faceNames[other])}</strong>
      </div>
      {l && (
        <Segments
          label="复制范围"
          value={scope}
          items={[
            ['one', '选中图层'],
            ['all', '整侧图层'],
          ]}
          onChange={setScope}
        />
      )}
      <Toggle
        checked={mirror}
        onChange={toggle}
        label="镜像图案"
        caption={mirror ? '翻转水平位置、图案和角度' : '复制原有位置、图案和角度'}
      />
      {mirror && (
        <Toggle checked={readable} onChange={read} label="保持文字正读" caption="仅适用于可编辑的文字层" />
      )}
      {scope === 'all' && (
        <Toggle
          checked={replace}
          onChange={setReplace}
          label={'替换' + faceNames[other] + '已有图层'}
          caption="已锁定的图层将会保留"
        />
      )}
      <button className="primary wide" onClick={submit}>
        {mirror ? tr('镜像') : tr('复制')}
        {scope === 'all' ? tr('整侧') : tr('所选图层')}
        {tr('到')}
        {display(faceNames[other])}
      </button>
    </>
  )
}
const ModelReview = lazy(() =>
  import('./ModelReview').then((m) => ({ default: m.ModelReview })).catch(unavailable),
)
function VehicleImportDialog({ start, busy, progress, loading }: Props) {
  const [catalog, setCatalog] = useState<Record<string, string[]>>({})
  const [info, put] = useState<ModelInspection>()
  const [make, brand] = useState(''),
    [model, name] = useState('')
  const [length, size] = useState('')
  const [rotation, turn] = useState<Angle>(0)
  const [body, choose] = useState<string[]>([])
  const [adjustment, setAdjustment] = useState<WheelAdjustment>()
  const previousName = useRef('')
  function files(raw: File[]) {
    start(async () => {
      if (raw.length !== 1) throw Error('请每次选择一个模型')
      progress('正在检查模型、材质和 UV…')
      const result = await inspectCar(raw[0])
      put(result)
      if (!model.trim() || model === previousName.current) name(result.name)
      previousName.current = result.name
      turn(result.heading.angle)
      size(String(result.estimate.length ?? ''))
      choose(result.materials.filter((m) => m.recommend).map((m) => m.name))
      setAdjustment(undefined)
    })
  }
  useEffect(() => {
    let stop = false
    fetch('./vehicles/catalog.json')
      .then((r) => r.json())
      .then((catalog) => {
        if (!stop) setCatalog(catalog)
      })
      .catch(() => {})
    if (viewport.pendingGLB) {
      const f = viewport.pendingGLB
      viewport.pendingGLB = undefined
      files([f])
    }
    return () => {
      stop = true
    }
  }, [])
  const submit = () =>
    start(async () => {
      if (!info) return
      const car = carFromModel(
        info,
        model,
        Number(length),
        rotation,
        body,
        make.trim() || '自定义',
        adjustment,
      )
      studio.addCar(car)
      studio.ui({ panel: 'vehicles', dialog: null })
      go('free')
      studio.notify(tr('已导入 {0}，请确认车头朝向和保护区域', car.model))
    })
  const matches = Object.entries(catalog).find(([k]) => k.toLowerCase() === make.toLowerCase())?.[1] || []
  const metadata = (
    <>
      <div className="pair">
        <label>
          {tr('品牌')}
          <input
            className="field"
            maxLength={60}
            list="vehicle-makes"
            placeholder={tr('输入或选择品牌')}
            aria-label={tr('品牌')}
            value={make}
            onChange={(e) => brand(e.target.value)}
          />
        </label>
        <label>
          {tr('车型')}
          <input
            className="field"
            maxLength={80}
            list="vehicle-models"
            placeholder={tr('输入或选择车型')}
            aria-label={tr('车型')}
            value={model}
            onChange={(e) => name(e.target.value)}
          />
        </label>
      </div>
      <datalist id="vehicle-makes">
        {Object.keys(catalog)
          .sort()
          .map((k) => (
            <option key={k} value={k} />
          ))}
      </datalist>
      <datalist id="vehicle-models">
        {matches.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
    </>
  )
  return (
    <>
      {info ? (
        <button className="subtle wide model-file" onClick={() => put(undefined)}>
          <CarFront size={18} />
          <span className="file-label">{info.name}.glb</span> · {(info.bytes / 1048576).toFixed(1)} MB ·{' '}
          {tr('更换')}
        </button>
      ) : (
        <FileArea
          label="点选或拖入 .glb 文件"
          caption={
            <>
              {tr('GLB 2.0 · 内嵌纹理 · Y 轴向上')}
              <br />
              {tr('支持 Meshopt 或未压缩网格，最大 110 MB')}
            </>
          }
          accept=".glb,model/gltf-binary"
          onFiles={files}
          disabled={busy}
        />
      )}
      {busy && (
        <p className="result">
          <Spinner />
          {tr(loading)}
        </p>
      )}
      {info ? (
        <>
          <ModelReview
            info={info}
            body={body}
            choose={choose}
            length={length}
            size={size}
            rotation={rotation}
            turn={(angle) => {
              turn(angle)
              setAdjustment(undefined)
            }}
            adjustment={adjustment}
            setAdjustment={setAdjustment}
          >
            {metadata}
          </ModelReview>
          <button
            className="primary wide"
            disabled={!body.length || !model.trim() || busy || !(+length >= 1 && +length <= 20)}
            onClick={submit}
          >
            <Plus size={18} />
            {tr('添加并切换车型')}
          </button>
        </>
      ) : (
        <>
          {metadata}
          <p className="hint">
            {tr('品牌和型号支持手动输入。')}
            {Object.keys(catalog).length > 0
              ? tr('内置 NHTSA vPIC 的 ') +
                Object.keys(catalog).length +
                tr(' 个品牌索引，用于填写车型信息。')
              : ''}
            {tr('三维网格由你导入的模型提供。')}
          </p>
        </>
      )}
    </>
  )
}
function RenameDialog() {
  const [name, input] = useState(studio.project.name)
  return (
    <form
      className="form-stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) {
          studio.change({ name: name.trim() })
          close()
        }
      }}
    >
      <input
        className="field"
        aria-label={tr('工程名称')}
        autoFocus
        onFocus={(e) => e.target.select()}
        value={name}
        maxLength={56}
        onChange={(e) => input(e.target.value)}
      />
      <button type="submit" disabled={!name.trim()} className="primary wide">
        <Check size={17} />
        {tr('保存名称')}
      </button>
    </form>
  )
}
function NewDialog() {
  const create = (blank: boolean) => {
    studio.reset(blank)
    go('free')
    studio.notify('已新建设计，撤销可返回上一个工程')
  }
  return (
    <>
      <p className="hint">
        {tr('新的设计会替换本机的自动保存。已导入的素材和车型会保留。切换前可以先下载当前工程。')}
      </p>
      <button className="subtle wide" onClick={() => saveProject(studio.project)}>
        <FileDown size={18} />
        {tr('下载当前工程')}
      </button>
      <div className="two-buttons">
        <button className="subtle" onClick={() => create(false)}>
          {tr('从莉莉示例开始')}
        </button>
        <button className="primary" onClick={() => create(true)}>
          <Plus />
          {tr('新建空白设计')}
        </button>
      </div>
    </>
  )
}
const components: Partial<Record<Dialog, React.ComponentType<Props>>> = {
  share: ShareDialog,
  versions: VersionsDialog,
  presets: PresetsDialog,
  palette: ColorwayDialog,
  proof: ProofDialog,
  compare: CompareDialog,
  vehicleImport: VehicleImportDialog,
  import: ImportDialog,
  export: ExportDialog,
  transfer: MirrorDialog,
  rename: RenameDialog,
  new: NewDialog,
}
function Surface({ kind }: { kind: Dialog }) {
  const [busy, wait] = useState(false),
    [loading, progress] = useState(''),
    [error, warn] = useState('')
  const node = useRef<HTMLDialogElement>(null)
  const task = useRef<AbortController | null>(null)
  const Panel = components[kind]
  const closeDialog = () => {
    if (!busy) close()
  }
  useEffect(() => {
    const d = node.current!
    d.showModal()
    return () => {
      task.current?.abort()
      d.close()
    }
  }, [])
  function start(fn: (signal: AbortSignal) => Promise<void>, cancelable = false) {
    if (busy) return
    const handle = new AbortController()
    task.current = cancelable ? handle : null
    warn('')
    wait(true)
    void fn(handle.signal)
      .catch((e) => {
        if (handle.signal.aborted) studio.notify(kind === 'presets' ? '已取消载入' : '已取消导出')
        else warn(e instanceof Error ? e.message : '处理失败，请检查文件内容并重试')
      })
      .finally(() => {
        task.current = null
        wait(false)
        progress('')
      })
  }
  return (
    <dialog
      className={'modal modal-' + kind}
      ref={node}
      aria-label={tr(titles[kind])}
      onCancel={(e) => {
        e.preventDefault()
        if (task.current) {
          task.current.abort()
          return
        }
        closeDialog()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDialog()
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <h2>{tr(titles[kind])}</h2>
          {kind === 'export' && (
            <button
              type="button"
              className="book-switch"
              disabled={busy}
              onClick={() => studio.ui({ dialog: 'share' })}
            >
              {tr('分享三维设计')}
            </button>
          )}
          {(kind === 'presets' || kind === 'palette') && (
            <button
              className="book-switch"
              disabled={busy}
              onClick={() =>
                studio.ui({
                  dialog: kind === 'presets' ? 'palette' : 'presets',
                  presetEntry: undefined,
                  paletteEntry: undefined,
                })
              }
            >
              {kind === 'presets' ? tr('角色配色册') : tr('整车方案库')}
            </button>
          )}
          <IconButton disabled={busy} label="关闭对话框" icon={X} onClick={closeDialog} />
        </div>
        <fieldset className="form-stack" disabled={busy}>
          <Suspense
            fallback={
              <div role="status" className="result">
                <Spinner />
              </div>
            }
          >
            {Panel && <Panel start={start} busy={busy} progress={progress} loading={loading} />}
          </Suspense>
        </fieldset>
        {busy && task.current && (
          <button type="button" className="subtle wide" onClick={() => task.current?.abort()}>
            {kind === 'presets' ? tr('取消载入') : tr('取消导出')}
          </button>
        )}
        {busy && kind === 'import' && (
          <p className="result">
            <Spinner />
            {tr(loading)}
          </p>
        )}
        {error && (
          <p role="alert" className="error-message">
            <AlertCircle size={17} />
            {tr(error)}
          </p>
        )}
      </div>
    </dialog>
  )
}
export function Dialogs() {
  const { dialog } = useStudio()
  return dialog && dialog !== 'concepts' && dialog !== 'gallery' ? (
    <Surface key={dialog} kind={dialog} />
  ) : null
}
