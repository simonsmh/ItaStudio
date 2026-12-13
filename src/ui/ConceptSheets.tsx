import { useEffect, useRef, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { t as tr } from '../i18n'
import {
  clipToPaint,
  drawSeams,
  guideCanvas,
  loadGuide,
  loadMask,
  shape,
  type Mask,
} from '../engine/guides'
import { loadPrintAssets, renderPrint } from '../engine/print'
import { faceNames, type Car, type Face, type Project } from '../studio/types'
import { viewport } from './session'
import { Spinner } from './Common'

/** Per-dialog cache. Keep only the inspected face's full-size mask. The
 * side cards and the six overview thumbnails use the measured depth raster.
 * No toDataURL, retained screenshots or automatic writes to the project. */
export class ConceptSheets {
  private masks = new Map<Face, Promise<Mask | undefined>>()
  private full?: { face: Face; job: Promise<Mask | undefined> }
  private turn = Promise.resolve()
  constructor(private readonly car: Car) {}

  private async outline(face: Face, detail: boolean) {
    if (this.car.source) await viewport.stage?.ready
    const guide = (await loadGuide(this.car))?.[face]
    if (detail && !this.car.source) {
      if (this.full?.face !== face) this.full = { face, job: loadMask(this.car, face) }
      const mask = await this.full.job
      if (mask) return { guide, mask }
    }
    let pending = this.masks.get(face)
    if (!pending) {
      pending = guide ? Promise.resolve(guideCanvas(guide)) : loadMask(this.car, face)
      this.masks.set(face, pending)
    }
    const mask = await pending
    if (!mask) {
      this.masks.delete(face)
      this.full = undefined
      throw Error('无法读取车身遮罩')
    }
    return { guide, mask }
  }

  async draw(
    project: Project,
    face: Face,
    target: HTMLCanvasElement,
    detail: boolean,
    signal: AbortSignal,
  ) {
    const { mask, guide } = await this.outline(face, detail)
    signal.throwIfAborted()
    // Limit synchronous 2D compositing to one sheet per animation frame.
    // Dropping a selection cancels queued work before allocating a canvas.
    this.turn = this.turn.then(() =>
      signal.aborted ? undefined : new Promise<void>((done) => requestAnimationFrame(() => done())),
    )
    await this.turn
    signal.throwIfAborted()
    // The stage can evict unused 8K imports between frames. Re-establish
    // this proposal's inputs immediately before painting its own sheet.
    await Promise.all([loadPrintAssets(project), document.fonts.ready])
    signal.throwIfAborted()
    let width = shape[face][0] * (detail ? 4 : 1)
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    if (detail && width > 3072 && memory !== undefined && memory <= 4) width = 3072
    renderPrint(project, face, width, true, target)
    clipToPaint(target, mask)
    drawSeams(target, guide)
  }
}

export function ConceptSheet({
  book,
  project,
  face,
  detail = false,
}: {
  book: ConceptSheets
  project: Project
  face: Face
  detail?: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, again] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const target = canvas.current!
    setStatus('loading')
    void book
      .draw(project, face, target, detail, controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setStatus('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error')
      })
    return () => {
      controller.abort()
      target.width = target.height = 1
    }
  }, [book, project, face, detail, retry])
  const unavailable = tr('分面预览加载失败')
  return (
    <span className="concept-sheet" data-sheet={face} data-state={status}>
      <canvas ref={canvas} width="1" height="1" aria-label={tr(faceNames[face])} />
      {status === 'loading' && <Spinner />}
      {status === 'error' &&
        (detail ? (
          <button type="button" className="subtle" onClick={() => again((x) => x + 1)}>
            <AlertCircle size={15} />
            {unavailable} · {tr('重试')}
          </button>
        ) : (
          <span role="img" aria-label={unavailable} title={unavailable}>
            <AlertCircle size={15} />
          </span>
        ))}
    </span>
  )
}
