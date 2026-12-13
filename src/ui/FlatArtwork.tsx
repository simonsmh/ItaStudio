import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { t as tr } from '../i18n'
import { carById } from '../data/library'
import { clipToPaint, drawSeams, guideCanvas, loadGuide, loadMask, type Mask } from '../engine/guides'
import { loadPrintAssets, renderPrint } from '../engine/print'
import { studio } from '../studio/store'
import { printRatios, type Decal, type Face, type Project } from '../studio/types'
import { maskZones, zonesOn } from '../studio/zones'
import { AreaOverlay } from './ProtectedAreas'
import { viewport } from './session'

// Cache the silhouette and seams separately from the moving artwork. The mask
// is a guide only: it must never alter the design stored in the project.
export function useSilhouette(project: Project, face: Face) {
  const car = carById(project)
  const [mask, setMask] = useState<Mask | null>()
  const [seams, setSeams] = useState<HTMLCanvasElement>()
  useEffect(() => {
    let live = true
    void (async () => {
      if (car.source) await viewport.stage?.ready
      const [art, map] = await Promise.all([loadMask(car, face), loadGuide(car)])
      if (!live) return
      const guide = map?.[face]
      setMask(art ?? (guide && guideCanvas(guide)) ?? null)
      if (guide && guide.w / guide.h === 4) {
        const seam = document.createElement('canvas')
        seam.width = guide.w * 2
        seam.height = guide.h * 2
        drawSeams(seam, guide)
        setSeams(seam)
      }
    })().catch(() => {
      if (live) setMask(null)
    })
    return () => {
      live = false
    }
  }, [car, face])
  return { mask, seams }
}

function fadedMask(mask: Mask) {
  const matte = document.createElement('canvas')
  matte.width = mask.width
  matte.height = mask.height
  const ctx = matte.getContext('2d')!
  ctx.fillStyle = 'rgba(255,255,255,0.21)'
  ctx.fillRect(0, 0, matte.width, matte.height)
  ctx.drawImage(mask, 0, 0)
  return matte
}

type Props = {
  project: Project
  face: Face
  width: number
  mask?: Mask | null
  seams?: HTMLCanvasElement
  bleed: boolean
  grid: boolean
  transient?: Decal
}

export function FlatArtwork({ project, face, width, mask, seams, bleed, grid, transient }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState(false)
  const [ready, setReady] = useState(false)
  const [matte, setMatte] = useState<Mask | null>()
  const ratio = printRatios[face]
  const draft = studio.drafting
  const pixels = Math.min(
    4608,
    Math.floor(Math.sqrt(5_500_000 * ratio)),
    Math.max(576, Math.ceil((width * Math.min(2, Math.max(1.4, window.devicePixelRatio))) / 128) * 128),
  )
  const [printed, setPrinted] = useState(pixels)
  useLayoutEffect(() => {
    setMatte(mask && bleed ? fadedMask(mask) : mask)
  }, [mask, bleed])
  // Zoom and splitter drags only transform the existing paper. Re-rasterize
  // once the viewport settles, at the resolution needed by the new zoom.
  useEffect(() => {
    if (printed === pixels) return
    const timer = setTimeout(() => setPrinted(pixels), 120)
    return () => clearTimeout(timer)
  }, [pixels, printed])
  useLayoutEffect(() => {
    const target = canvas.current!
    if (matte === undefined) return
    let live = true
    function decorate() {
      if (matte) clipToPaint(target, matte)
      if (seams) target.getContext('2d')!.drawImage(seams, 0, 0, target.width, target.height)
      setReady(true)
      setError(false)
    }
    // The editor already composed the current transient layer(s), including
    // effects, above and below the selection. Copy those pixels only once.
    const source = viewport.stage?.prints.textures[face].image as HTMLCanvasElement | undefined
    if (transient && source && source.width > 1) {
      if (target.width !== source.width || target.height !== source.height) {
        target.width = source.width
        target.height = source.height
      }
      const ctx = target.getContext('2d')!
      ctx.fillStyle = project.paint.base
      ctx.fillRect(0, 0, target.width, target.height)
      ctx.drawImage(source, 0, 0)
      maskZones(ctx, project, face)
      decorate()
      return
    }
    void loadPrintAssets(project)
      .then(() => {
        if (!live) return
        renderPrint(
          project,
          face,
          draft ? Math.min(printed, ratio === 4 ? 1536 : 1024) : printed,
          true,
          target,
        )
        decorate()
      })
      .catch(() => {
        if (live) setError(true)
      })
    return () => {
      live = false
    }
  }, [project, face, printed, draft, matte, seams, transient])
  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden
        className="flat-art"
        style={{ visibility: ready && !error ? 'visible' : 'hidden' }}
      />
      {grid && <div className="flat-grid" aria-hidden />}
      {zonesOn(project, face).map((area) => (
        <AreaOverlay key={area.id} area={area} active={false} />
      ))}
      {(!ready || error) && (
        <span role="status" className="flat-wait">
          {error ? tr('无法读取图层，请检查导入图片。') : tr('正在校对图层…')}
        </span>
      )}
    </>
  )
}
