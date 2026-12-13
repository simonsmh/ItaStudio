import { t as tr, display } from '../i18n'
import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  Activity,
  Aperture,
  Check,
  Cpu,
  Gauge,
  Monitor,
  MonitorCog,
  Scan,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import { studio } from '../studio/store'
import { graphics, qualities, qualityNames } from '../studio/graphics'
import { useOutside, viewport } from './session'
import { Toggle } from './Common'
import { PerformancePanel } from './Performance'

const profiles = {
  low: [Zap, '降低分辨率和反射精度，适合低功耗设备'],
  adaptive: [Gauge, '按负载调整雨景和路试，目标 60 FPS'],
  high: [Scan, '提高采样率，增强阴影和车漆反射'],
  ultra: [Sparkles, '最高 2 倍线性采样，适合放大检查细节'],
} as const

const sample = () => viewport.stage?.graphicsInfo()

function FrameSize() {
  const [info, setInfo] = useState(sample)
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setInfo(sample())
    }
    // Avoid rebuilding diagnostics and rendering React on every measured frame.
    const timer = window.setInterval(update, 350)
    return () => window.clearInterval(timer)
  }, [])
  const soft = info?.renderer === 'cpu' || info?.device === 'emulated'
  const Icon = soft ? Cpu : Monitor
  const bench = info?.benchmark
  const running = bench?.state === 'running'
  const last = bench?.measured
  return (
    <div className="gfx-readout">
      <div className="gfx-output">
        <Icon size={16} />
        <span>{soft ? tr('软件渲染') : 'WebGL 2'}</span>
        <strong>{info && info.width > 1 ? tr(`${info.width} × ${info.height}`) : tr('正在渲染')}</strong>
      </div>
      <p>
        {soft
          ? tr('开启浏览器硬件加速可提高流畅度。')
          : info?.capped
            ? tr('已达到当前设备或档位的渲染上限。')
            : tr('拖动画面时暂时降低采样，松手恢复。')}
      </p>
      {info && bench && bench.state !== 'unavailable' && (
        <div className="gfx-speed">
          <div className="gfx-output">
            <Activity size={16} aria-hidden />
            <span>{tr('场景测速')}</span>
            <button
              type="button"
              onClick={() => {
                if (!viewport.stage?.runBenchmark()) studio.notify('请等待场景就绪后测速')
                setInfo(sample())
              }}
            >
              {running ? tr('停止测速') : last ? tr('重新测速') : tr('开始测速')}
            </button>
          </div>
          <p role="status" aria-live="polite">
            {running && bench.testing ? (
              <>
                {tr('测试中 ·')} {tr(qualityNames[bench.testing])}
              </>
            ) : last ? (
              <>
                {info.quality === 'adaptive' ? tr('自动选择') : tr('当前画质')} ·{' '}
                <b>{last.quality === 'adaptive' ? tr('标准') : tr(qualityNames[last.quality])}</b> ·{' '}
                <b>{last.fps.toFixed(1)} FPS</b>
              </>
            ) : bench.state === 'stopped' ? (
              tr('测速已停止，保留当前画质。')
            ) : info.quality === 'adaptive' && !soft ? (
              tr('空闲时逐档测试，目标 60 FPS。')
            ) : (
              tr('测量当前场景，不更改手选画质。')
            )}
          </p>
          {last && (
            <details>
              <summary>
                P95 {last.p95.toFixed(1)} ms
                {last.gpuMs !== undefined && ` · GPU ${last.gpuMs.toFixed(1)} ms`}
              </summary>
              <table aria-label={tr('各档实测结果')}>
                <thead>
                  <tr>
                    <th>{tr('画质')}</th>
                    <th>{tr('采样帧')}</th>
                    <th>FPS</th>
                    <th>P95</th>
                    <th>GPU</th>
                  </tr>
                </thead>
                <tbody>
                  {bench.trials?.map((t) => (
                    <tr key={t.quality} className={last === t ? 'picked' : ''}>
                      <th>{t.quality === 'adaptive' ? tr('标准') : tr(qualityNames[t.quality])}</th>
                      <td>{t.frames}</td>
                      <td>{t.fps.toFixed(1)}</td>
                      <td>{t.p95.toFixed(1)}</td>
                      <td>{t.gpuMs?.toFixed(1) ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {last.frames < 20 && <p>{tr('当前样本较少，待场景稳定后可重新测速。')}</p>}
              <p>{tr('95% 的帧耗时不超过 P95。时间单位为毫秒，横线表示浏览器未提供 GPU 计时。')}</p>
              <p>{bench.cached ? tr('已复用本机同类场景的记录。') : tr('数据仅用于本机画质选择。')}</p>
            </details>
          )}
        </div>
      )}
      {info && (
        <PerformancePanel
          stats={info.performance}
          onChange={(enabled) => {
            viewport.stage?.perf.setEnabled(enabled)
            setInfo(sample())
          }}
        />
      )}
    </div>
  )
}
export function GraphicsButton() {
  const state = useSyncExternalStore(graphics.subscribe, graphics.snapshot)
  const [open, setOpen] = useState(false)
  const area = useOutside<HTMLDivElement>(open, () => setOpen(false))
  return (
    <div ref={area} className="gfx-menu">
      <button
        type="button"
        className="gfx-trigger"
        aria-label={tr('画质设置')}
        aria-expanded={open}
        aria-controls={open ? 'graphics-settings' : undefined}
        title={tr(`画质设置 · ${qualityNames[state.quality]}`)}
        onClick={() => setOpen(!open)}
      >
        <MonitorCog />
        <span>{state.quality === 'adaptive' ? tr('画质') : tr(qualityNames[state.quality])}</span>
      </button>
      {open && (
        <section className="gfx-panel glass" id="graphics-settings" aria-label={tr('画质与性能')}>
          <div className="gfx-title">
            <strong>{tr('画质与性能')}</strong>
            <button aria-label={tr('关闭画质设置')} onClick={() => setOpen(false)}>
              <X size={17} />
            </button>
          </div>
          <div role="group" aria-label={tr('设计画质')} className="gfx-presets">
            {qualities.map((quality) => {
              const [Icon, caption] = profiles[quality]
              const active = quality === state.quality
              return (
                <button
                  key={quality}
                  data-quality={quality}
                  type="button"
                  aria-label={tr(qualityNames[quality])}
                  aria-pressed={active}
                  onClick={() => graphics.set({ quality })}
                >
                  <Icon size={19} />
                  <span>
                    {tr(qualityNames[quality])}
                    <small>{display(caption)}</small>
                  </span>
                  {active && <Check size={17} aria-hidden />}
                </button>
              )
            })}
          </div>
          <div className="gfx-lens">
            <Toggle
              label="全景清晰"
              icon={Aperture}
              checked={state.clarity}
              onChange={(clarity) => graphics.set({ clarity })}
            />
            <p>{tr('关闭景深和运动模糊，保留工程里的镜头参数。')}</p>
          </div>
          <FrameSize />
        </section>
      )}
    </div>
  )
}
