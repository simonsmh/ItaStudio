import { useEffect, useState, useSyncExternalStore } from 'react'
import { Aperture, Check, Cpu, Gauge, Monitor, MonitorCog, Scan, Sparkles, X, Zap } from 'lucide-react'
import { graphics, qualities, qualityNames } from '../studio/graphics'
import { useOutside, viewport } from './session'
import { Toggle } from './Common'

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
    const timer = window.setInterval(update, 600)
    const canvas = viewport.stage?.canvas
    canvas?.addEventListener('framepaint', update)
    return () => {
      canvas?.removeEventListener('framepaint', update)
      window.clearInterval(timer)
    }
  }, [])
  const soft = info?.renderer === 'cpu' || info?.device === 'emulated'
  const Icon = soft ? Cpu : Monitor
  return (
    <div className="gfx-readout">
      <div className="gfx-output">
        <Icon size={16} />
        <span>{soft ? '软件渲染' : 'WebGL 2'}</span>
        <strong>{info && info.width > 1 ? `${info.width} × ${info.height}` : '正在渲染'}</strong>
      </div>
      <p>
        {soft
          ? '开启浏览器硬件加速可提高流畅度。'
          : info?.capped
            ? '已达到当前设备或档位的渲染上限。'
            : '拖动画面时暂时降低采样，松手恢复。'}
      </p>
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
        aria-label="画质设置"
        aria-expanded={open}
        aria-controls={open ? 'graphics-settings' : undefined}
        title={`画质设置 · ${qualityNames[state.quality]}`}
        onClick={() => setOpen(!open)}
      >
        <MonitorCog />
        <span>{state.quality === 'adaptive' ? '画质' : qualityNames[state.quality]}</span>
      </button>
      {open && (
        <section className="gfx-panel glass" id="graphics-settings" aria-label="画质与性能">
          <div className="gfx-title">
            <strong>画质与性能</strong>
            <button aria-label="关闭画质设置" onClick={() => setOpen(false)}>
              <X size={17} />
            </button>
          </div>
          <div role="group" aria-label="设计画质" className="gfx-presets">
            {qualities.map((quality) => {
              const [Icon, caption] = profiles[quality]
              const active = quality === state.quality
              return (
                <button
                  key={quality}
                  data-quality={quality}
                  type="button"
                  aria-label={qualityNames[quality]}
                  aria-pressed={active}
                  onClick={() => graphics.set({ quality })}
                >
                  <Icon size={19} />
                  <span>
                    {qualityNames[quality]}
                    <small>{caption}</small>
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
            <p>关闭景深和运动模糊，保留工程里的镜头参数。</p>
          </div>
          <FrameSize />
        </section>
      )}
    </div>
  )
}
