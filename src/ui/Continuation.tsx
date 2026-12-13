import { useEffect, useRef, useState } from 'react'
import { ChevronDown, FoldHorizontal, Layers2 } from 'lucide-react'
import { t as tr } from '../i18n'
import { drawLayer, loadPrintAssets } from '../engine/print'
import { guideCanvas, planningGuide } from '../engine/guides'
import { type Decal, faceNames, type Face, type Project, printRatios } from '../studio/types'
import { neighbors, type Continuation } from '../studio/continuation'
import { panelWidth } from '../studio/inspection'
import { studio } from '../studio/store'
import { Segments, Slider } from './Common'
import { preserveFace, run, useStudio } from './session'

function proof(canvas: HTMLCanvasElement, p: Project, l: Decal, placement: Continuation) {
  const ctx = canvas.getContext('2d')!,
    W = canvas.width,
    H = canvas.height
  const { seam } = placement
  const across = seam.vertical ? H : W
  const scale = Math.min(
    4600,
    (across * 0.8) / (panelWidth[l.face] * l.width * (seam.vertical ? 1 / l.ratio : 1)),
  )
  ctx.clearRect(0, 0, W, H)
  // Compose the two actual silhouettes as a shared, centred stencil.
  for (const part of ['source', 'target'] as const) {
    const { face } = placement[part]
    const g = planningGuide(p.carId, face, p.zones)
    if (!g) continue
    const a = seam[part]
    const near = seam.positive === (part === 'source')
    const w = panelWidth[face] * scale,
      h = w / printRatios[face]
    ctx.save()
    ctx.beginPath()
    if (seam.vertical) ctx.rect(0, near ? 0 : H / 2, W, H / 2)
    else ctx.rect(near ? 0 : W / 2, 0, W / 2, H)
    ctx.clip()
    ctx.drawImage(guideCanvas(g), W / 2 - a.x * w, H / 2 - a.y * h, w, h)
    ctx.restore()
  }
  const w = panelWidth[l.face] * scale,
    h = w / printRatios[l.face]
  const ink = document.createElement('canvas')
  ink.width = W
  ink.height = H
  const paint = ink.getContext('2d')!
  paint.fillStyle = p.paint.base
  paint.fillRect(0, 0, W, H)
  paint.translate(W / 2 - seam.source.x * w, H / 2 - seam.source.y * h)
  drawLayer(paint, p, { ...l, ...placement.source }, { width: w, height: h })
  ctx.save()
  ctx.globalCompositeOperation = 'source-in'
  ctx.drawImage(ink, 0, 0)
  ctx.restore()
  ctx.beginPath()
  ctx.moveTo(seam.vertical ? 0 : W / 2, seam.vertical ? H / 2 : 0)
  ctx.lineTo(seam.vertical ? W : W / 2, seam.vertical ? H / 2 : H)
  ctx.setLineDash([8, 5])
  ctx.strokeStyle = '#171325b8'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = '#d7b3ff'
  ctx.lineWidth = 2.5
  ctx.stroke()
}
function JoinPreview({ layer: l }: { layer: Decal }) {
  const { project } = useStudio()
  const choices = neighbors[l.face]
  const [to, choose] = useState<Face>(choices[0])
  const [share, setShare] = useState(0.5)
  const [error, warn] = useState('')
  const [ready, setReady] = useState(false)
  const paper = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let active = true
    setReady(false)
    warn('')
    const frame = requestAnimationFrame(() => {
      void Promise.all([studio.continueLayer(l.id, to, share, false), loadPrintAssets(project)])
        .then(([plan]) => {
          if (!active || !paper.current) return
          proof(paper.current, project, l, plan)
          setReady(true)
        })
        .catch((e) => {
          if (active) warn(e instanceof Error ? e.message : String(e))
        })
    })
    return () => {
      active = false
      cancelAnimationFrame(frame)
    }
  }, [project, l, to, share])
  return (
    <div className="fx-body">
      <Segments label="续贴到" value={to} onChange={choose} items={choices.map((v) => [v, faceNames[v]])} />
      <canvas
        width="540"
        height="184"
        className="seam-proof"
        aria-label={tr('接缝预览')}
        ref={paper}
        hidden={!!error}
      />
      <Slider label="原面占比" min={0.1} max={0.9} step={0.01} value={share} onChange={setShare} />
      <p className="hint" role="status">
        {tr(error || '将原图移至接缝，另一面新增可独立调整的副本。弯角请在车上复核。')}
      </p>
      <button
        className="subtle wide"
        disabled={!ready}
        onClick={() =>
          void run(async () => {
            await studio.continueLayer(l.id, to, share, true)
            preserveFace(to)
            studio.notify('已续贴，可单独微调两面')
          })
        }
      >
        <Layers2 size={17} />
        {tr('应用续贴')}
      </button>
    </div>
  )
}

export function ContinuationPanel({ layer }: { layer: Decal }) {
  const [open, toggle] = useState(false)
  if (!neighbors[layer.face].length) return null
  return (
    <div className="seam-section">
      <button className="fx-open" aria-expanded={open} onClick={() => toggle(!open)}>
        <FoldHorizontal size={18} />
        {tr('跨面续贴')}
        <ChevronDown size={17} />
      </button>
      {open && <JoinPreview key={layer.face} layer={layer} />}
    </div>
  )
}
