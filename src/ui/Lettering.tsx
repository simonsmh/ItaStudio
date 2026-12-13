import { ChevronDown, FileUp, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { drawLetters } from '../engine/graphics'
import { letteringRatio } from '../engine/lettering'
import { t as tr } from '../i18n'
import {
  acceptFonts,
  loadProjectFonts,
  maxProjectFonts,
  readProjectFont,
  validateProjectFonts,
  type ProjectFont,
} from '../studio/fonts'
import { studio } from '../studio/store'
import type { Decal } from '../studio/types'
import { IconButton, Slider, Spinner } from './Common'
import { run, safe, useStudio } from './session'
import './lettering.css'

type Props = { layer: Decal; onChange?: (patch: Partial<Decal>) => void }

function ArcIcon({ value }: { value: number }) {
  const direction = Math.sign(value)
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="20"
      viewBox="0 0 24 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
    >
      <path
        d={'M2 ' + (11 + direction * 4) + ' Q12 ' + (11 - direction * 12) + ' 22 ' + (11 + direction * 4)}
      />
      <path d={'M12 ' + (11 - direction * 4) + ' v-4'} />
      <path
        d={
          'M5 ' +
          (11 + direction * 0.2) +
          ' l' +
          -direction * 2 +
          ' -3 M19 ' +
          (11 + direction * 0.2) +
          ' l' +
          direction * 2 +
          ' -3'
        }
      />
    </svg>
  )
}

function Sample({ layer }: { layer: Decal }) {
  const { project } = useStudio()
  const ref = useRef<HTMLCanvasElement>(null)
  const { text, subtitle, font, fontId, curve, outline, spacing, ratio } = layer
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let stale = false
    const sample = { ...layer, text: text?.trim() || 'ItaStudio', color: '#f6eeff', stroke: '#7237bd' }
    function draw() {
      if (stale || !ctx || !canvas) return
      const aspect = text?.trim() ? ratio : letteringRatio(sample)
      const w = Math.min(canvas.width - 24, (canvas.height - 18) * aspect),
        h = w / aspect
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.translate((canvas.width - w) * 0.5, (canvas.height - h) * 0.5)
      drawLetters(ctx, sample, w, h)
      ctx.restore()
    }
    draw()
    if (fontId)
      void loadProjectFonts({ fonts: project.fonts, layers: [{ ...sample, visible: true }] }).then(
        draw,
        () => {},
      )
    else if (document.fonts?.status === 'loading') void document.fonts.ready.then(draw)
    return () => {
      stale = true
    }
  }, [text, subtitle, font, fontId, curve, outline, spacing, ratio, project.fonts])
  return <canvas ref={ref} width={480} height={138} role="img" aria-label={tr('文字排版预览')} />
}

export function Lettering({ layer, onChange }: Props) {
  const { project } = useStudio()
  const fonts = project.fonts ?? []
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(layer)
  latest.current = layer
  const [busy, setBusy] = useState(false)
  const current = fonts.find((f) => f.id === layer.fontId)
  const selectedElsewhere =
    !!current && project.layers.some((d) => d.id !== layer.id && d.fontId === current.id)
  const disabled = busy || layer.locked
  const curve = layer.curve ?? 0
  const presets = [
    [75, tr('向上弯曲')],
    [0, tr('拉直文字')],
    [-75, tr('向下弯曲')],
  ] as const
  // An undo can remove a just-imported font before a draft is committed.
  useEffect(() => {
    if (layer.fontId && !current && !project.layers.some((d) => d.id === layer.id))
      onChange?.({ fontId: undefined })
  }, [layer.id, layer.fontId, current, project.layers, onChange])

  function change(patch: Partial<Decal>) {
    if (onChange) onChange(patch)
    else safe(() => studio.update(layer.id, patch))
  }

  // Add/remove the file and change the selected label atomically. Drafts
  // live only in TextPanel until the user explicitly adds them to the car.
  function apply(collection: ProjectFont[], fontId?: string) {
    if (studio.project !== project || layer !== latest.current || studio.drafting || layer.locked)
      throw Error('设计已修改，请重新选择字体')
    const saved = project.layers.find((d) => d.id === layer.id)
    const next = { ...layer, fontId }
    next.ratio = letteringRatio(next)
    if (next.ratio !== layer.ratio) delete next.fitOrigin
    const layers = saved ? project.layers.map((d) => (d === saved ? next : d)) : project.layers
    validateProjectFonts({ fonts: collection, layers })
    studio.change({ fonts: collection, layers })
    if (!saved) change({ fontId })
  }

  async function take(file: File) {
    setBusy(true)
    try {
      await run(async () => {
        const loaded = await readProjectFont(file)
        if (!input.current) return
        if (fonts.some((f) => f.id === loaded.id)) {
          if (studio.project !== project || latest.current !== layer)
            throw Error('设计已修改，请重新选择字体')
          change({ fontId: loaded.id })
          studio.notify('已选用工程中已有的字体')
          return
        }
        apply([...fonts, loaded], loaded.id)
        studio.notify(tr('已导入字体「{0}」', loaded.name))
      })
    } finally {
      setBusy(false)
    }
  }

  const pick = () => input.current?.click()
  const full = fonts.length >= maxProjectFonts
  return (
    <div className="lettering-editor">
      <input
        type="file"
        ref={input}
        hidden
        accept={acceptFonts}
        aria-label={tr('导入字体')}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (file) void take(file)
        }}
      />
      <div className="lettering-files" aria-busy={busy}>
        {fonts.length ? (
          <>
            <span className="select-box">
              <select
                aria-label={tr('工程字体')}
                value={current?.id ?? ''}
                disabled={disabled}
                onChange={(e) => change({ fontId: e.currentTarget.value || undefined })}
              >
                <option value="">{tr('内置字体')}</option>
                {fonts.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </span>
            {busy ? (
              <Spinner />
            ) : (
              <IconButton
                icon={FileUp}
                label={full ? '一个工程最多使用 8 款导入字体' : '导入字体'}
                onClick={pick}
                disabled={disabled || full}
              />
            )}
            <IconButton
              icon={Trash2}
              className="danger"
              label={selectedElsewhere ? '其他图层正在使用该字体' : '移除所选字体'}
              disabled={disabled || !current || selectedElsewhere}
              onClick={() => safe(() => apply(fonts.filter((f) => f.id !== current?.id)))}
            />
          </>
        ) : (
          <button type="button" className="subtle lettering-import" onClick={pick} disabled={disabled}>
            {busy ? <Spinner /> : <FileUp size={16} />}
            {busy ? tr('正在载入字体') : tr('导入字体')}
            <span>TTF · OTF · WOFF · WOFF2</span>
          </button>
        )}
      </div>
      <small className="lettering-note">{tr('字体随工程保存，请使用允许嵌入的字体。')}</small>
      <div className="lettering-curve">
        <Sample layer={layer} />
        <div className="lettering-presets" role="group" aria-label={tr('文字路径')}>
          {presets.map(([value, label]) => {
            return (
              <button
                type="button"
                key={value}
                disabled={disabled}
                title={label}
                aria-label={label}
                aria-pressed={Math.sign(value) === Math.sign(curve)}
                onClick={() => change({ curve: value })}
              >
                <ArcIcon value={value} />
              </button>
            )
          })}
        </div>
      </div>
      <Slider
        label="弯曲角度"
        value={curve}
        min={-180}
        max={180}
        step={1}
        percent={false}
        unit="°"
        disabled={disabled}
        onChange={(value) => change({ curve: value })}
      />
    </div>
  )
}
