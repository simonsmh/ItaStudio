import { t as tr, display } from '../i18n'
import { Circle, Plus, RectangleHorizontal, Trash2 } from 'lucide-react'
import { studio } from '../studio/store'
import type { Zone } from '../studio/types'
import { IconButton, NumberBox, Segments, Select } from './Common'
import { safe } from './session'

export function AreaOverlay({ area: z, active }: { area: Zone; active: boolean }) {
  return (
    <span
      aria-hidden
      className={'zone' + (active ? ' highlighted' : '')}
      style={{
        left: (z.x - z.width / 2) * 100 + '%',
        top: (z.y - z.height / 2) * 100 + '%',
        width: z.width * 100 + '%',
        height: z.height * 100 + '%',
        borderRadius: z.shape === 'ellipse' ? '50%' : 0,
      }}
    />
  )
}

type Props = {
  items: Zone[]
  current?: Zone
  shape: Zone['shape']
  onSelect: (id: string) => void
  onShape: (k: Zone['shape']) => void
  onDone: () => void
}
export function AreaControls({ items, current, shape, onSelect, onShape, onDone }: Props) {
  const update = (patch: Partial<Zone>) =>
    current && safe(() => studio.protect({ ...current, ...patch }, current.id))
  const changeShape = (k: Zone['shape']) => {
    onShape(k)
    update({ shape: k })
  }
  return (
    <>
      <div className="area-tools">
        <Segments
          label="保护区形状"
          value={current?.shape || shape}
          items={[
            [
              'rect',
              <>
                <RectangleHorizontal size={16} />
                {tr('矩形')}
              </>,
            ],
            [
              'ellipse',
              <>
                <Circle size={15} />
                {tr('椭圆')}
              </>,
            ],
          ]}
          onChange={changeShape}
        />
        <Select
          label="当前保护区"
          items={[
            ['', '拖动新建保护区'],
            ...items.map(
              (z, i) => [z.id, (z.shape === 'ellipse' ? '椭圆' : '矩形') + '保护区 ' + (i + 1)] as const,
            ),
          ]}
          value={current?.id || ''}
          onChange={onSelect}
        />
        <IconButton label="新建保护区" icon={Plus} onClick={() => onSelect('')} disabled={!current} />
        <IconButton
          label="删除保护区"
          icon={Trash2}
          onClick={() => {
            if (current) {
              studio.unprotect(current.id)
              onSelect('')
            }
          }}
          disabled={!current}
        />
        <button className="subtle" onClick={onDone}>
          {tr('完成')}
        </button>
      </div>
      {current && (
        <div className="proof-values">
          {(
            [
              ['x', 'X'],
              ['y', 'Y'],
              ['width', '宽度'],
              ['height', '高度'],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              {display(label)}
              <NumberBox
                value={current[k] * 100}
                min={k === 'x' || k === 'y' ? 0 : 0.1}
                max={100}
                step={0.1}
                unit="%"
                digits={1}
                label={'保护区' + label}
                onChange={(n) => update({ [k]: n / 100 })}
              />
            </div>
          ))}
        </div>
      )}
      <p className="hint">
        {tr(
          '在车面上拖框，为把手、充电口等位置留白。拖动已有保护区可平移。保护区与车型、车面绑定，只裁切图层和分面导出，底漆与原车 UV 仍会显示。',
        )}
      </p>
    </>
  )
}
