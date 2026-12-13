import { useRef, useState } from 'react'
import { Check, MapPin, Paintbrush, Plus, Download } from 'lucide-react'
import { studio } from '../studio/store'
import { saveProject } from '../studio/files'
import { presets, preparePreset, type PresetTarget } from '../studio/presets'
import { carById } from '../data/library'
import { finishNames } from '../studio/types'
import { go, useStudio } from './session'
import { Select, Spinner } from './Common'
import './presets.css'

type Props = {
  start: (operation: (signal: AbortSignal) => Promise<void>, cancelable?: boolean) => void
  busy: boolean
}
const games = [...new Set(presets.map((look) => look.game))]
export function PresetsDialog({ start, busy }: Props) {
  const { project } = useStudio()
  const [selection, select] = useState(presets[0])
  const [filter, setFilter] = useState('')
  const [target, setTarget] = useState<PresetTarget>('wrap')
  const list = useRef<HTMLDivElement>(null)
  const picks = presets.filter((p) => !filter || p.game === filter)
  const car = carById(project)
  const choose = (option: PresetTarget) => {
    setTarget(option)
    start(async (signal) => {
      const next = await preparePreset(project, selection.id, option)
      signal.throwIfAborted()
      if (project !== studio.project || studio.drafting) throw Error('当前设计有变化，请重新选择方案')
      if (option === 'design') {
        studio.replace(next)
        go('free')
      } else {
        studio.change(next, null)
        studio.ui({ dialog: null })
      }
      studio.notify('已应用「' + selection.name + '」，撤销可恢复原稿')
    }, true)
  }
  return (
    <>
      <div className="look-browser">
        <div className="look-preview">
          <div className="look-frame">
            <img
              src={selection.thumb + '?v=120'}
              alt={selection.character + ' · ' + selection.vehicle + ' 的三维效果'}
            />
            <span>
              <MapPin size={14} />
              {selection.location}
            </span>
          </div>
          <div className="look-info" aria-live="polite">
            <section>
              <h3>{selection.name}</h3>
              <span>
                {selection.character} · {selection.game}
              </span>
            </section>
            <div className="look-palette">
              <span>{finishNames[selection.finish]}</span>
              {[selection.base, ...selection.palette].map((color, index) => (
                <i key={index} style={{ background: color }} title={color} />
              ))}
            </div>
          </div>
        </div>
        <div className="look-index">
          <Select
            label="筛选方案作品"
            value={filter}
            items={[['', '全部作品 · ' + presets.length + ' 套'], ...games.map((g) => [g, g] as const)]}
            onChange={(filter) => {
              setFilter(filter)
              select(presets.find((p) => !filter || p.game === filter)!)
              if (list.current) list.current.scrollTo(0, 0)
            }}
          />
          <div className="look-list" ref={list} aria-label="整车方案">
            {picks.map((p) => (
              <button key={p.id} aria-pressed={p === selection} onClick={() => select(p)}>
                <img src={p.thumb + '?v=120'} alt="" loading="lazy" />
                <span>
                  <b>{p.name}</b>
                  <small>{p.vehicle}</small>
                </span>
                {p === selection && <Check size={16} />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="look-footer">
        <div>
          <p>
            套用到 {car.make} {car.model}{' '}
            会保留当前取景、手动图层和锁定图层。以整车方案新建会替换当前设计。两种操作均可撤销。
          </p>
          <button className="look-save" onClick={() => saveProject(project)}>
            <Download size={14} />
            下载当前工程
          </button>
        </div>
        <div className="look-actions">
          <button className="subtle" onClick={() => choose('design')}>
            {busy && target === 'design' ? <Spinner /> : <Plus size={18} />}以整车方案新建
          </button>
          <button className="primary" onClick={() => choose('wrap')}>
            {busy && target === 'wrap' ? <Spinner /> : <Paintbrush size={18} />}套用到当前车
          </button>
        </div>
      </div>
    </>
  )
}
