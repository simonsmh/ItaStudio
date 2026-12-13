import { useState } from 'react'
import { Timer } from 'lucide-react'
import type { EditorTiming, PerformanceSnapshot } from '../engine/performance'
import { frameTarget } from '../engine/roads/budget'
import { t as tr } from '../i18n'
import { Segments, Toggle } from './Common'
import './performance.css'

const labels = { camera: '镜头操作', layer: '图层变换', rain: '实时雨景', edit: '静态渲染' }
function advice(timing: EditorTiming, software: boolean) {
  if (timing.frames < 8) return timing.kind === 'rain' ? undefined : tr('持续拖动约两秒，再查看结果。')
  if (timing.gpuSamples >= 3 && (timing.gpuMs ?? 0) > frameTarget)
    return tr('GPU 绘制超过 16.7 ms，建议降低一档画质。')
  if (timing.cpuMs > frameTarget) {
    if (software) return tr('软件渲染偏慢，可试用「流畅」画质。')
    if (timing.kind === 'layer') return tr('CPU 提交偏慢，可先隐藏暂时不用的图层。')
    return tr('CPU 提交偏慢，可关闭占用资源的后台标签页。')
  }
  if ((timing.inputMs ?? 0) - timing.cpuMs > frameTarget * 2)
    return tr('输入等待较长，可关闭占用资源的后台标签页。')
  if ((timing.p95 ?? 0) > frameTarget * 2) return tr('帧间隔较长，可用场景测速对照。')
}

const ms = (value?: number) => (value === undefined ? '—' : value < 0.1 ? '<0.1' : value.toFixed(1))

function Readings({ sample, gpu }: { sample: EditorTiming; gpu: PerformanceSnapshot['gpu'] }) {
  const tip = advice(sample, gpu === 'software')
  const row = (label: string, count: number, time?: number, p95?: number) => (
    <tr>
      <th scope="row">{tr(label)}</th>
      <td>{count || '—'}</td>
      <td>{ms(time)}</td>
      <td>{ms(p95)}</td>
    </tr>
  )
  return (
    <>
      <div className="gfx-output">
        <span>
          {tr(labels[sample.kind])} · {tr('{0} 帧', sample.frames)}
        </span>
        {sample.fps !== undefined && <strong>{sample.fps.toFixed(1)} FPS</strong>}
      </div>
      <table aria-label={tr('逐帧耗时')}>
        <thead>
          <tr>
            <th scope="col">{tr('测量项')}</th>
            <th scope="col">{tr('样本')}</th>
            <th scope="col">{tr('耗时 (ms)')}</th>
            <th scope="col">P95</th>
          </tr>
        </thead>
        <tbody>
          {row('帧间隔', sample.intervals, sample.frameMs, sample.p95)}
          {row('CPU 提交', sample.frames, sample.cpuMs, sample.cpuP95)}
          {row('GPU 绘制', sample.gpuSamples, sample.gpuMs, sample.gpuP95)}
          {!!sample.inputSamples && (
            <>
              {row('输入到提交', sample.inputSamples, sample.inputMs, sample.inputP95)}
              {row('输入到刷新（估）', sample.presentSamples, sample.presentMs, sample.presentP95)}
            </>
          )}
        </tbody>
      </table>
      {gpu === 'unavailable' && <p>{tr('浏览器未提供 GPU 计时。')}</p>}
      {gpu === 'software' && <p>{tr('软件渲染无独立 GPU 计时。')}</p>}
      {tip && <p className="perf-tip">{tip}</p>}
      <details>
        <summary>{tr('如何解读耗时')}</summary>
        <p>
          {tr(
            '最多保留连续 120 帧。帧间隔取平均值，其余取中位数。P95 表示 95% 的样本不超过该值。横线表示暂无数据。',
          )}
        </p>
        <p>{tr('CPU 记录渲染调用耗时，GPU 异步抽样。两项可能重叠，不能相加。')}</p>
        <p>
          {tr('从每帧最后一次有效输入计时。刷新估算到下一次浏览器绘帧回调，实际屏幕显示时间可能不同。')}
        </p>
      </details>
    </>
  )
}

export function PerformancePanel({
  stats,
  onChange,
}: {
  stats: PerformanceSnapshot
  onChange: (enabled: boolean) => void
}) {
  const [view, setView] = useState<'drag' | 'latest'>('drag')
  const sample = (view === 'drag' && stats.drag) || stats.latest
  return (
    <div className="gfx-speed perf-monitor">
      <Toggle label="性能诊断" icon={Timer} checked={stats.enabled} onChange={onChange} />
      {!stats.enabled ? (
        <p>{tr('记录实际渲染和拖动耗时，仅在本页保留。')}</p>
      ) : !sample ? (
        <p>{tr('拖动车辆或图层，再打开画质面板查看耗时。')}</p>
      ) : (
        <>
          {stats.drag && stats.drag !== stats.latest && (
            <Segments<'drag' | 'latest'>
              label="查看采样"
              items={[
                ['drag', '最近拖动'],
                ['latest', '最新渲染'],
              ]}
              value={view}
              onChange={setView}
            />
          )}
          <Readings sample={sample} gpu={stats.gpu} />
        </>
      )}
    </div>
  )
}
