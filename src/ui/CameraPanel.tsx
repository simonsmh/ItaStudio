import { useEffect, useRef, useState } from 'react'
import { Aperture, Camera, Check, ChevronDown, Clapperboard, RotateCcw } from 'lucide-react'
import {
  filmLooks,
  filmLabels,
  resolveGrade,
  writeGrade,
  gradeFloats,
  type FilmLook,
  type Grade,
} from '../engine/roads/grading'
import type { CameraSettings, LensSettings } from '../engine/roads/exposure'
import { t as tr } from '../i18n'
import { IconButton, Slider } from './Common'
import './cameraPanel.css'

// Print six stock previews from one neutral, static, in-engine contact image.
// They share the curve coefficients and gamut compression of the two films.
// No extra 3D capture, full-res readback or user artwork enters a thumbnail.
const sw = 156,
  sh = 90
function stockProof(source: ImageData, look: FilmLook) {
  const { width, height, data } = source
  const proof = new ImageData(new Uint8ClampedArray(data), width, height)
  if (look === 'neutral') return proof
  const a = new Float32Array(gradeFloats)
  writeGrade(a, { look })
  const out = proof.data
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255,
      g = data[i + 1] / 255,
      b = data[i + 2] / 255
    const y = Math.min(1, Math.max(0, 0.2126 * r + 0.7152 * g + 0.0722 * b + (r - g) * a[15]))
    const q = 1 - y,
      bell = 4 * y * q,
      v = y + a[4] * q * q * q + bell * (a[6] + a[5] * (2 * y - 1))
    const u = Math.min(1, Math.max(0, (y - 0.2) / 0.6)),
      t = u * u * (3 - 2 * u)
    const delta = (j: number, color: number) =>
      (color - y) * a[7] + (a[j + 8] * (1 - t) + a[j + 12] * t) * bell
    const x = delta(0, r),
      z = delta(1, g),
      w = delta(2, b)
    const edge = Math.max(
      Math.max(x, z, w) / Math.max(1 - v, 0.00001),
      -Math.min(x, z, w) / Math.max(v, 0.00001),
    )
    const gain = edge > 0.9 ? (1 - 0.01 / (edge - 0.8)) / edge : 1
    out[i] = 255 * (v + x * gain)
    out[i + 1] = 255 * (v + z * gain)
    out[i + 2] = 255 * (v + w * gain)
  }
  return proof
}

function StockPicker({
  route,
  grade,
  set,
}: {
  route: string
  grade: Grade
  set: (look: FilmLook) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = root.current,
      source = new Image()
    let alive = true
    source.onload = () => {
      if (!alive || !node) return
      const surface = document.createElement('canvas')
      surface.width = sw
      surface.height = sh
      const ctx = surface.getContext('2d')
      if (!ctx) return
      ctx.drawImage(source, 0, 0, sw, sh)
      const img = ctx.getImageData(0, 0, sw, sh)
      node
        .querySelectorAll('canvas')
        .forEach((c, i) => c.getContext('2d')?.putImageData(stockProof(img, filmLooks[i]), 0, 0))
      surface.width = surface.height = 0
    }
    source.src = './roads/previews/' + route + '.webp?v=200'
    return () => {
      alive = false
      source.onload = null
    }
  }, [route])
  return (
    <div className="film-proofs" role="group" aria-label={tr('胶片风格')} ref={root}>
      {filmLooks.map((look) => (
        <button type="button" aria-pressed={grade.look === look} key={look} onClick={() => set(look)}>
          <canvas width={sw} height={sh} aria-hidden />
          <span>{tr(filmLabels[look])}</span>
          {look === grade.look && (
            <i>
              <Check size={12} strokeWidth={3} />
            </i>
          )}
        </button>
      ))}
    </div>
  )
}

const choices = {
  focalLength: [24, 35, 50, 85, 135],
  aperture: [1.4, 2.8, 4, 8, 16],
  shutter: [30, 60, 125, 500, 2000],
}
const limits = {
  focalLength: { min: 18, max: 135, step: 1, digits: 0, unit: 'mm' },
  aperture: { min: 1.2, max: 22, step: 0.1, digits: 1, unit: '' },
  shutter: { min: 15, max: 2000, step: 1, digits: 0, unit: '' },
}
const labels = { focalLength: '焦距', aperture: '光圈', shutter: '快门' }
type Dial = keyof typeof choices
function format(which: Dial, n: number) {
  return which === 'aperture' ? 'ƒ/' + n : which === 'shutter' ? '1/' + n : n + ' mm'
}
function CameraDial({
  dial,
  lens,
  change,
}: {
  dial: Dial
  lens: LensSettings
  change: (lens: LensSettings) => void
}) {
  const selected = lens[dial]
  const [label, unit] = [
    tr(labels[dial]),
    dial === 'focalLength' ? 'mm' : dial === 'aperture' ? 'ƒ' : '1/s',
  ]
  const options = choices[dial]
  const use = (n?: number) => change({ [dial]: n })
  return (
    <div className={'camera-dial ' + dial}>
      <div>
        <span>
          {label}
          <small> {unit}</small>
        </span>
        <b>{selected === undefined ? tr('自动') : format(dial, selected)}</b>
      </div>
      <div role="group" aria-label={label}>
        <button
          type="button"
          aria-label={tr('自动{0}', label)}
          aria-pressed={selected === undefined}
          onClick={() => use()}
        >
          {tr('自动')}
        </button>
        {options.map((n) => (
          <button
            key={n}
            type="button"
            aria-label={label + ' ' + format(dial, n)}
            title={format(dial, n)}
            aria-pressed={n === selected}
            onClick={() => use(n)}
          >
            {n}
          </button>
        ))}
      </div>
      {selected !== undefined && (
        <Slider label={labels[dial]} percent={false} {...limits[dial]} value={selected} onChange={use} />
      )}
    </div>
  )
}

export function CameraPanel({
  route,
  value,
  clarity,
  live,
  onChange,
}: {
  route: string
  value: CameraSettings
  clarity: boolean
  live: boolean
  onChange: (patch: CameraSettings) => void
}) {
  const [open, expand] = useState(false)
  const lens = value.lens ?? {}
  const grade = resolveGrade(value.grade)
  const update = (patch: Partial<Grade>) => onChange({ grade: patch })
  const setLens = (next: LensSettings) => onChange({ lens: next })
  return (
    <details className="camera-panel" open={open} onToggle={(event) => expand(event.currentTarget.open)}>
      <summary>
        <Camera size={16} />
        <strong>{tr('镜头与色彩')}</strong>
        <small>
          {lens.focalLength ? lens.focalLength + ' mm · ' : ''}
          {tr(filmLabels[grade.look])}
        </small>
        <ChevronDown size={15} />
      </summary>
      {open && (
        <div className="camera-content">
          <header>
            <Aperture size={16} />
            <strong>{tr('摄影镜头')}</strong>
            <IconButton size={16} label="重置镜头参数" icon={RotateCcw} onClick={() => setLens({})} />
          </header>
          <CameraDial dial="focalLength" lens={lens} change={setLens} />
          {clarity ? (
            <p>{tr('全景清晰已开启，光圈和快门效果暂停。')}</p>
          ) : (
            <>
              <CameraDial dial="aperture" lens={lens} change={setLens} />
              {live && route !== 'studio' && <CameraDial dial="shutter" lens={lens} change={setLens} />}
            </>
          )}
          <p>{tr('按全画幅等效焦距取景。空间不足时会放宽视角，保留整车。')}</p>
          {!clarity && (
            <p>
              {tr(
                live && route !== 'studio'
                  ? '小光圈值让远景更柔和。慢快门增强行驶时的拖影。'
                  : '小光圈值让远景更柔和。保持车身清晰，曝光可单独调节。',
              )}
            </p>
          )}
          <header>
            <Clapperboard size={16} />
            <strong>{tr('胶片风格')}</strong>
            <IconButton size={16} label="重置色彩" icon={RotateCcw} onClick={() => update({})} />
          </header>
          <StockPicker route={route} grade={grade} set={(look) => update({ look })} />
          {grade.look !== 'neutral' && (
            <Slider label="胶片强度" value={grade.strength} onChange={(strength) => update({ strength })} />
          )}
          <Slider
            label="色温"
            value={grade.temperature}
            min={2500}
            max={10000}
            step={50}
            percent={false}
            unit="K"
            onChange={(temperature) => update({ temperature })}
          />
          <Slider label="色调" value={grade.tint} min={-1} max={1} onChange={(tint) => update({ tint })} />
          <Slider label="高光压缩" value={grade.shoulder} onChange={(shoulder) => update({ shoulder })} />
          <Slider label="暗角" value={grade.vignette} onChange={(vignette) => update({ vignette })} />
          <Slider label="胶片颗粒" value={grade.grain} onChange={(grain) => update({ grain })} />
          <p>{tr('调色用于预览和照片，贴图与车衣保持原色。')}</p>
        </div>
      )}
    </details>
  )
}
