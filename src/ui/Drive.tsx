import { projectTitle, t as tr, display } from '../i18n'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react'
import {
  Aperture,
  Layers,
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Eye,
  EyeOff,
  Gauge,
  Lightbulb,
  MapPin,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  X,
  type LucideIcon,
} from 'lucide-react'
import { graphics, qualities, qualityNames } from '../studio/graphics'
import { drive, availableAngles, angleLabel, type DriveState } from '../studio/drive'
import { carById } from '../data/library'
import { sceneInfo } from '../data/scenes'
import { PhotoQuality } from './PhotoQuality'
import type { PhotoSamples } from '../engine/photo'
import { LightControls, sceneChoices } from './Lighting'
import { saveBlob } from '../studio/files'
import { clamp, finishes, finishNames } from '../studio/types'
import { TestDrive } from '../engine/roads/testDrive'
import { CpuDrive } from '../engine/roads/cpuDrive'
import { supportsTraffic } from '../engine/roads/trafficMotion'
import { CarFront } from 'lucide-react'
import { speedKmh } from '../engine/roads/simulation'
import { useStudio, openPanel } from './session'
import { studio as editor } from '../studio/store'
import { Head, IconButton, Mark, Segments, Spinner, Toggle } from './Common'
import './drive.css'

type Drawer = 'location' | 'settings' | 'help' | null
type RoadRenderer = 'webgl' | 'cpu'
function roadRenderer(): RoadRenderer {
  const override = new URLSearchParams(location.search).get('roadRenderer')
  if (override === 'cpu' || override === 'webgl') return override
  // Use a disposable probe. A canvas with a GL context can never become a
  // Canvas2D drawing surface, even if the driver subsequently loses context.
  const probe = document.createElement('canvas')
  probe.width = probe.height = 2
  const gl = probe.getContext('webgl2', { powerPreference: 'high-performance' })
  if (!gl) return 'cpu'
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    return /swiftshader|llvmpipe|software raster|lavapipe/i.test(name) ? 'cpu' : 'webgl'
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
const togglePlay = () => drive.change({ paused: !drive.state.paused })
function Readout({ p }: { p: DriveState }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const update = () => {
      const el = box.current
      if (!el) return
      const { speed, travelled, braking, edge } = drive.telemetry
      const value = speedKmh(speed)
      el.querySelector('b')!.textContent = String(value)
      el.querySelector('em')!.textContent = speed < -0.03 ? 'R' : Math.abs(speed) < 0.03 ? 'N' : 'D'
      el.querySelector('small')!.textContent = (travelled / 1000).toFixed(2) + ' km'
      el.querySelector('i')!.style.transform = 'scaleX(' + value / 150 + ')'
      el.dataset.braking = String(braking || edge)
    }
    const id = window.setInterval(update, 90)
    update()
    return () => clearInterval(id)
  }, [])
  return (
    <div className="rd-dials">
      <div className="rd-speed" ref={box}>
        <div>
          <b>0</b>
          <span>km/h</span>
          <em>D</em>
          <small>0.00 km</small>
        </div>
        <div className="rd-groove">
          <i />
        </div>
      </div>
      <div className="rd-mode">
        <button aria-pressed={p.mode === 'cruise'} onClick={() => drive.change({ mode: 'cruise' })}>
          {tr('巡航')}
        </button>
        <button aria-pressed={p.mode === 'manual'} onClick={() => drive.change({ mode: 'manual' })}>
          {tr('手动')}
        </button>
        {p.mode === 'cruise' && (
          <div className="rd-speed-keys">
            <IconButton
              label="降低巡航速度"
              disabled={p.speed <= 10}
              icon={Minus}
              size={16}
              onClick={() => drive.change({ speed: p.speed - 10 })}
            />
            <span aria-label={tr('目标时速')}>{p.speed}</span>
            <IconButton
              label="提高巡航速度"
              disabled={p.speed >= 150}
              icon={Plus}
              size={16}
              onClick={() => drive.change({ speed: p.speed + 10 })}
            />
          </div>
        )}
      </div>
    </div>
  )
}
function sampleFrame() {
  const { fps, frames, width, height, frameMs, frameScale, reflectionFps, probeFps } = drive.telemetry
  const measured = (n?: number) => (n && Number.isFinite(n) && n > 0 ? n : undefined)
  return {
    fps: frames ? measured(fps) : undefined,
    width: measured(width),
    height: measured(height),
    frameMs: measured(frameMs),
    frameScale: measured(frameScale),
    reflectionFps,
    probeFps,
  }
}

// Telemetry updates on every rendered frame. Poll only while this drawer is
// open and isolate updates here, so the rest of the car controls stay still.
function FrameReadout({ paused }: { paused: boolean }) {
  const [sample, setSample] = useState(sampleFrame)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setSample(sampleFrame())
    }, 680)
    return () => window.clearInterval(id)
  }, [])
  const { fps, width, height, frameScale, frameMs, reflectionFps, probeFps } = sample
  return (
    <div className="rd-frame" role="group" aria-label={tr('实时渲染数据')} aria-live="off">
      <span className="rd-fps" data-running={!!fps}>
        <i aria-hidden />
        {fps ? (
          <>
            <strong>{Math.round(fps)}</strong> FPS
          </>
        ) : paused ? (
          tr('已暂停')
        ) : (
          tr('采样中')
        )}
      </span>
      {width && height ? (
        <span title={tr('实际渲染分辨率')}>
          {Math.round(width)} × {Math.round(height)}
        </span>
      ) : null}
      {frameScale && frameScale <= 1 ? (
        <span title={tr('相对于该档位上限的当前动态比例')}>{Math.round(frameScale * 100)}%</span>
      ) : null}
      {frameMs ? <span title={tr('平均帧间隔')}>{frameMs.toFixed(1)} ms</span> : null}
      {fps && reflectionFps != null && probeFps != null ? (
        <div className="rd-reflection" title={tr('每秒更新次数。车身反射分方向轮换，静止时复用上次结果。')}>
          <span>
            {tr('地面倒影')} {reflectionFps} {tr('次/秒')}
          </span>
          <span>
            {tr('车身反射')} {probeFps} {tr('次/秒')}
          </span>
        </div>
      ) : null}
    </div>
  )
}

const qualityText = {
  adaptive: '根据实时负载调整渲染分辨率，优先保持巡航流畅。',
  high: '优先呈现车身反光和远景细节，帧率受设备性能影响。',
  ultra: '使用最高采样和反射精度，适合高性能独显。大屏下会明显增加显存占用。',
  low: '降低渲染负载，适合移动设备或较长时间的驾驶。',
}
function Settings({
  p,
  samples,
  setSamples,
  longSide,
  setLongSide,
}: {
  p: DriveState
  samples: PhotoSamples
  setSamples: (v: PhotoSamples) => void
  longSide: string
  setLongSide: (value: string) => void
}) {
  const { project } = useStudio()
  const finish = p.finish === 'project' ? project.paint.finish : p.finish
  const indoor = p.route === 'studio'
  const software = drive.telemetry.renderer === 'cpu'
  const pref = useSyncExternalStore(graphics.subscribe, graphics.snapshot)
  return (
    <>
      <div className="rd-quality">
        <Head extra={<span className="rd-target">{tr('目标 60 FPS')}</span>}>{tr('画质')}</Head>
        <Segments
          label="路试画质"
          value={p.quality}
          onChange={(quality) => {
            graphics.set({ road: quality })
            drive.change({ quality })
          }}
          items={qualities.map((q) => [q, qualityNames[q]])}
        />
        {p.status === 'ready' && <FrameReadout paused={p.paused} key={p.route + String(p.paused)} />}
        <Toggle
          label="跟随设计画质"
          icon={Layers}
          checked={pref.road === 'follow' && p.quality === pref.quality}
          onChange={(follow) => {
            graphics.set({ road: follow ? 'follow' : p.quality })
            if (follow) drive.change({ quality: pref.quality })
          }}
        />
        <Toggle
          label="全景清晰"
          icon={Aperture}
          checked={!!p.clarity}
          onChange={(clarity) => {
            graphics.set({ clarity })
            drive.change({ clarity })
          }}
        />
        <p>
          {software
            ? tr('当前使用软件渲染，部分光效已简化。开启浏览器硬件加速可改善流畅度。')
            : tr(qualityText[p.quality])}
        </p>
      </div>
      {supportsTraffic(p.route) && p.mode === 'cruise' && (
        <>
          <Head>{tr('巡航车道')}</Head>
          <Segments
            value={p.lane ?? 'hold'}
            label="巡航车道"
            items={[
              ['inner', '内侧车道'],
              ['hold', '保持当前位置'],
              ['outer', '外侧车道'],
            ]}
            onChange={(lane) => drive.change({ lane })}
          />
        </>
      )}
      <Head>{tr('路试摄影')}</Head>
      <Segments
        value={longSide}
        label="路试照片尺寸"
        items={[
          ['1920', 'FHD'],
          ['3840', '4K'],
          ['7680', '8K'],
        ]}
        onChange={setLongSide}
      />
      <PhotoQuality samples={samples} change={setSamples} />
      <Head
        extra={
          <small>
            {tr('原稿 ·')} {display(finishNames[project.paint.finish])}
          </small>
        }
      >
        {tr('试漆')}
      </Head>
      <Segments
        label="路试漆面"
        value={finish}
        onChange={(value) => drive.change({ finish: value === project.paint.finish ? 'project' : value })}
        items={finishes.map((f) => [f, finishNames[f]])}
      />
      {p.finish !== 'project' && (
        <p>
          {tr('当前试用')}
          {display(finishNames[finish])}
          {tr('。选「在此处设计」会保留试漆，直接返回则沿用原稿。')}
        </p>
      )}
      <Head>{indoor ? tr('摄影棚灯光') : tr('光线与天气')}</Head>
      <LightControls
        value={p}
        indoor={indoor}
        live
        clear={p.clarity}
        onChange={(patch) => drive.change(patch)}
      />
      {supportsTraffic(p.route) && (
        <Toggle
          label="对向车流"
          icon={CarFront}
          checked={p.traffic}
          onChange={(traffic) => drive.change({ traffic })}
        />
      )}
      <p>
        {indoor
          ? tr('从左上角切换到室外场景即可继续巡航。')
          : tr('暂停后点「在此处设计」，可将当前道路位置和光照带入编辑器。')}
      </p>
    </>
  )
}

function Steering({ action }: { action: (key: string, on: boolean) => void }) {
  const pad = (key: string, label: string, Icon: LucideIcon) => (
    <button
      key={key}
      aria-label={tr(label)}
      className={'rd-press ' + key}
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        action(key, true)
      }}
      onLostPointerCapture={() => action(key, false)}
      onPointerUp={() => action(key, false)}
      onPointerCancel={() => action(key, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon />
      <span>{tr(label)}</span>
    </button>
  )
  return (
    <div className="rd-touch">
      <div>
        {pad('a', '左转', ChevronLeft)}
        {pad('d', '右转', ChevronRight)}
      </div>
      <div>
        {pad('s', '倒车', ArrowDown)}
        {pad(' ', '刹车', Minus)}
        {pad('w', '加速', ArrowUp)}
      </div>
    </div>
  )
}
const aliases: Record<string, string> = { arrowleft: 'a', arrowright: 'd', arrowup: 'w', arrowdown: 's' }
const keys = ['w', 's', 'a', 'd', ' ']
export default function Drive() {
  const { project: original } = useStudio()
  const p = useSyncExternalStore(drive.subscribe, drive.snapshot)
  const project = useMemo(
    () =>
      p.finish === 'project' ? original : { ...original, paint: { ...original.paint, finish: p.finish } },
    [original, p.finish],
  )
  const [drawer, open] = useState<Drawer>(null)
  const [clear, hide] = useState(false)
  const [shooting, shoot] = useState(false)
  const [samples, setSamples] = useState<PhotoSamples>(1)
  const [longSide, setLongSide] = useState('3840')
  const shootingHandle = useRef<AbortController | null>(null)
  const [photoProgress, setPhotoProgress] = useState('')
  const [tip, setTip] = useState('')
  const instance = drive.generation
  const [backend, switchBackend] = useState<RoadRenderer>(roadRenderer)
  const ref = useRef<HTMLCanvasElement>(null)
  const render = useRef<TestDrive | CpuDrive | undefined>(undefined)
  const pressed = useRef(new Set<string>())
  const pointers = useRef(new Map<number, [number, number]>())
  const studio = p.route === 'studio'
  const car = carById(project)
  const park = () => {
    if (p.status !== 'ready') return
    editor.environment(drive.parking(), p.finish)
    drive.stop()
    openPanel('scene')
  }
  const swapDrawer = (type: Drawer) => open(drawer === type ? null : type)
  const cycle = () => {
    const allowed: readonly DriveState['camera'][] = availableAngles(drive.state.route)
    drive.change({ camera: allowed[(allowed.indexOf(drive.state.camera) + 1) % allowed.length] })
  }
  const shot = async () => {
    const engine = render.current
    if (shootingHandle.current || !engine || p.status !== 'ready') return
    const ctrl = new AbortController()
    shootingHandle.current = ctrl
    setPhotoProgress('')
    shoot(true)
    try {
      const blob = await engine.photo({
        samples,
        longSide: Number(longSide),
        signal: ctrl.signal,
        progress: (done, total, encoding) => {
          if (!ctrl.signal.aborted)
            setPhotoProgress(encoding ? tr('正在编码…') : tr('采样渲染 {0} / {1}', done, total))
        },
      })
      ctrl.signal.throwIfAborted()
      saveBlob(blob, project.name + ' · ' + sceneInfo(p.route).name + '.png')
      setTip('已导出高清路试照片')
    } catch {
      setTip(ctrl.signal.aborted ? '已取消导出' : '导出失败，请检查设备可用内存')
    } finally {
      shootingHandle.current = null
      shoot(false)
    }
  }
  useEffect(() => {
    if (!tip) return
    const id = window.setTimeout(() => setTip(''), 3000)
    return () => clearTimeout(id)
  }, [tip])
  const action = (key: string, on: boolean) => {
    if (drive.state.route === 'studio') return
    const set = pressed.current
    if (on) {
      set.add(key)
      if (drive.state.paused || drive.state.mode !== 'manual') {
        drive.change({ mode: 'manual', paused: false })
      }
    } else set.delete(key)
    drive.keys = {
      throttle: +set.has('w'),
      reverse: +set.has('s'),
      steer: +set.has('a') - +set.has('d'),
      brake: +set.has(' '),
    }
  }
  useLayoutEffect(() => {
    const el = ref.current!
    el.focus({ preventScroll: true })
    try {
      const engine = backend === 'webgl' ? new TestDrive(el) : new CpuDrive(el)
      drive.telemetry.renderer = backend
      render.current = engine
      return () => {
        shootingHandle.current?.abort()
        render.current = undefined
        pressed.current.clear()
        pointers.current.clear()
        engine.dispose()
      }
    } catch (e) {
      if (backend === 'webgl') switchBackend('cpu')
      else drive.fail(e instanceof Error ? e.message : '当前环境不支持三维路试')
    }
  }, [instance, backend])
  useEffect(() => {
    if (render.current && p.status !== 'failed')
      void render.current.update(project, p.clarity ? { ...p, backgroundBlur: 0 } : p)
  }, [
    project,
    p.route,
    p.studio,
    p.lens,
    p.grade,
    p.time,
    p.weather,
    p.wetness,
    p.lights,
    p.intensity,
    p.exposure,
    p.mode,
    p.lane,
    p.camera,
    p.speed,
    p.paused,
    p.quality,
    p.clarity,
    p.traffic,
    p.backgroundBlur,
    instance,
    backend,
  ])
  useEffect(() => {
    const reset = () => {
      pressed.current.clear()
      drive.clear()
    }
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      if (shootingHandle.current) {
        if (e.key === 'Escape') shootingHandle.current.abort()
        return
      }
      if (e.key === 'Escape') {
        if (drawer) open(null)
        else if (clear) hide(false)
        else drive.stop()
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      const k = aliases[e.key.toLowerCase()] || e.key.toLowerCase()
      if (keys.includes(k)) {
        e.preventDefault()
        if (!e.repeat) action(k, true)
        return
      }
      if (e.repeat) return
      if (k === 'c') cycle()
      if (k === 'h') drive.change({ lights: !drive.state.lights })
      if (k === 'p') togglePlay()
      if (k === 'v') hide((s) => !s)
      if (k === 'r') {
        render.current?.lens.reset()
        render.current?.invalidate()
      }
    }
    const up = (e: KeyboardEvent) => {
      const k = aliases[e.key.toLowerCase()] || e.key.toLowerCase()
      if (keys.includes(k)) action(k, false)
    }
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [clear, drawer])
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (drawer) {
      open(null)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, [e.clientX, e.clientY])
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const pts = pointers.current,
      old = pts.get(e.pointerId),
      engine = render.current
    if (!engine || !old) return
    const { clientX: x, clientY: y } = e
    if (pts.size === 1) engine.lens.drag(x - old[0], y - old[1])
    else {
      const [, other] = [...pts].find(([id]) => id !== e.pointerId)!
      engine.lens.zoom(
        Math.hypot(other[0] - old[0], other[1] - old[1]) /
          Math.max(1, Math.hypot(other[0] - x, other[1] - y)),
      )
    }
    pts.set(e.pointerId, [x, y])
    engine.invalidate()
  }
  const resetLens = () => {
    render.current?.lens.reset()
    render.current?.invalidate()
  }
  return (
    <div
      className="road-mode"
      role="dialog"
      aria-modal="true"
      aria-label={tr('三维路试')}
      data-status={p.status}
      data-renderer={backend}
    >
      <canvas
        key={backend + instance}
        ref={ref}
        inert={shooting}
        aria-label={tr('三维道路和当前涂装')}
        tabIndex={-1}
        className="rd-view"
        onPointerDown={down}
        onPointerMove={move}
        onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
        onWheel={(e) => {
          render.current?.lens.zoom(Math.exp(clamp(e.deltaY, -300, 300) * 0.0011))
          render.current?.invalidate()
        }}
        onDoubleClick={resetLens}
        onContextMenu={(e) => e.preventDefault()}
      />
      {p.status === 'failed' && (
        <div className="rd-error">
          <Gauge size={42} />
          <b>{tr('路试暂时不可用')}</b>
          <p>{display(p.error)}</p>
          <div>
            <button className="subtle" onClick={drive.stop}>
              {tr('返回设计')}
            </button>
            <button
              className="primary"
              onClick={() => {
                drive.start(original, { route: p.route, quality: 'low', finish: p.finish })
                if (backend === 'webgl') switchBackend('cpu')
              }}
            >
              {backend === 'webgl' ? tr('切换软件渲染') : tr('重新载入')}
            </button>
          </div>
        </div>
      )}
      {p.status === 'loading' && (
        <>
          <div
            className="rd-splash"
            style={{ backgroundImage: 'url(./roads/previews/' + p.route + '.webp?v=200)' }}
          />
          <div className="rd-busy" role="status">
            <Spinner />
            {tr('正在载入')}
            {tr(sceneInfo(p.route).name)}
          </div>
        </>
      )}
      {p.status !== 'failed' && !clear && !shooting && (
        <>
          <div className="rd-top">
            <div className="rd-pocket">
              <button
                className="rd-back"
                title={tr('返回设计  Esc')}
                aria-label={tr('返回设计')}
                onClick={drive.stop}
              >
                <ArrowLeft />
                <span>{tr('返回设计')}</span>
              </button>
              <i />
              <button
                className="rd-place"
                onClick={() => swapDrawer('location')}
                aria-expanded={drawer === 'location'}
              >
                <MapPin />
                <span>{tr(sceneInfo(p.route).name)}</span>
                <ChevronDown />
              </button>
              {p.paused && p.status === 'ready' && (
                <button
                  className="rd-park"
                  aria-label={tr('在此处设计')}
                  title={tr('带着当前光照和位置返回设计')}
                  onClick={park}
                >
                  <CarFront />
                  <span>{tr('在此处设计')}</span>
                </button>
              )}
            </div>
            <div className="rd-pocket rd-icons">
              <IconButton
                className="rd-lights-button"
                icon={Lightbulb}
                label="切换车灯"
                aria-pressed={p.lights}
                onClick={() => drive.change({ lights: !p.lights })}
              />
              <IconButton
                icon={Settings2}
                label="路试设置"
                aria-expanded={drawer === 'settings'}
                onClick={() => swapDrawer('settings')}
              />
              <IconButton
                className="rd-help-button"
                icon={CircleHelp}
                label="驾驶帮助"
                aria-expanded={drawer === 'help'}
                onClick={() => swapDrawer('help')}
              />
              <i />
              <IconButton
                icon={EyeOff}
                label="隐藏路试界面"
                onClick={() => {
                  open(null)
                  hide(true)
                }}
              />
              <IconButton
                icon={Camera}
                label="拍摄路试照片"
                disabled={shooting || p.status !== 'ready'}
                onClick={() => void shot()}
              />
            </div>
          </div>
          {drawer && (
            <div key={drawer} className={'rd-sheet rd-' + drawer}>
              <Head extra={<IconButton label="关闭路试面板" icon={X} onClick={() => open(null)} />}>
                {drawer === 'location'
                  ? tr('三维场景')
                  : drawer === 'settings'
                    ? tr('路试设置')
                    : tr('驾驶帮助')}
              </Head>
              {drawer === 'location' ? (
                <div className="rd-grid">
                  {sceneChoices.map((s) => (
                    <button
                      key={s.id}
                      className={s.id === p.route ? 'chosen' : ''}
                      aria-pressed={s.id === p.route}
                      onClick={() => {
                        if (s.id !== p.route) drive.change({ route: s.id })
                        open(null)
                      }}
                    >
                      <img src={'./roads/previews/' + s.id + '.webp?v=200'} alt="" />
                      <span>{tr(s.name)}</span>
                      {s.id === p.route && <Mark />}
                    </button>
                  ))}
                </div>
              ) : drawer === 'settings' ? (
                <Settings
                  p={p}
                  samples={samples}
                  setSamples={setSamples}
                  longSide={longSide}
                  setLongSide={setLongSide}
                />
              ) : (
                <>
                  <p>
                    {tr(car.make)} {tr(car.model)} · {projectTitle(project.name)}
                  </p>
                  <p>
                    {tr(
                      '按方向键或下方踏板接管巡航。松开方向键，车轮会跟着弯道回正。重新点「巡航」可保持当前车道。',
                    )}
                  </p>
                  <ul>
                    {[
                      ['W / ↑', '加速'],
                      ['S / ↓', '减速，停下后倒车'],
                      ['A D / ← →', '转向'],
                      ['空格', '刹车'],
                      ['P', '暂停或继续'],
                      ['H', '车灯'],
                      ['C', '下一机位'],
                      ['R', '复位镜头'],
                      ['V', '隐藏或显示界面'],
                      ['Esc', '返回设计'],
                    ].map(([k, v]) => (
                      <li key={k}>
                        <kbd>{tr(k)}</kbd>
                        {tr(v)}
                      </li>
                    ))}
                  </ul>
                  <p>
                    {tr(
                      '拖动绕车查看，滚轮或双指缩放，双击恢复。摄影棚仅用于静态看车。导入的自定义车辆可能无法独立转动车轮。',
                    )}
                  </p>
                </>
              )}
            </div>
          )}
          {!studio && <Readout p={p} />}
          <div className="rd-bar rd-pocket">
            {!studio && (
              <>
                <IconButton
                  className="rd-play"
                  label={p.paused ? '继续路试' : '暂停路试'}
                  icon={p.paused ? Play : Pause}
                  onClick={togglePlay}
                />
                <i />
              </>
            )}
            {availableAngles(p.route).map((camera, i) => (
              <button
                key={camera}
                className={i < 3 ? 'rd-primary-angle' : 'rd-alt-angle'}
                aria-pressed={p.camera === camera}
                onClick={() => {
                  if (p.camera === camera) resetLens()
                  else drive.change({ camera })
                }}
              >
                {tr(angleLabel[camera])}
              </button>
            ))}
            <label
              className="rd-angle-picker"
              data-active={availableAngles(p.route)
                .slice(3)
                .some((a) => a === p.camera)}
            >
              <Aperture size={16} aria-hidden />
              <span>{tr(angleLabel[p.camera])}</span>
              <ChevronDown size={14} aria-hidden />
              <select
                value={p.camera}
                aria-label={tr('选择机位')}
                onChange={(e) => drive.change({ camera: e.currentTarget.value as DriveState['camera'] })}
              >
                {availableAngles(p.route).map((a) => (
                  <option key={a} value={a}>
                    {tr(angleLabel[a])}
                  </option>
                ))}
              </select>
            </label>
            <i />
            <IconButton
              className="rd-reset-button"
              icon={RotateCcw}
              label="复位路试镜头"
              onClick={resetLens}
            />
          </div>
          {!studio && <Steering action={action} />}
          {!studio && (
            <div className="rd-hints">
              <span>
                <kbd>W</kbd>
                <kbd>A</kbd>
                <kbd>S</kbd>
                <kbd>D</kbd> {tr('驾驶')}
              </span>
              <span>
                <kbd>{tr('空格')}</kbd> {tr('刹车')}
              </span>
            </div>
          )}
        </>
      )}
      {clear && !shooting && p.status !== 'failed' && (
        <IconButton className="rd-visible" label="显示路试界面" icon={Eye} onClick={() => hide(false)} />
      )}
      {(tip || shooting) && (
        <div className="rd-tip" role="status">
          {shooting ? (
            <>
              <Spinner />
              {photoProgress || tr('正在渲染高清照片…')}
              <IconButton label="取消导出" icon={X} onClick={() => shootingHandle.current?.abort()} />
            </>
          ) : (
            tr(tip)
          )}
        </div>
      )}
    </div>
  )
}
