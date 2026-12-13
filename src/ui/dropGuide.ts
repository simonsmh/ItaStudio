import { t } from '../i18n'
import type { Stage } from '../engine/stage'
import { studio } from '../studio/store'
import { clearUnused, loadImage } from '../engine/print'
import { faceNames, type Asset } from '../studio/types'

// The marker follows the pointer without rerendering the library or creating
// transient project layers. Only the release position is used to place art.
export class DropGuide {
  private readonly root = document.createElement('div')
  private readonly badge = document.createElement('div')
  private readonly label = document.createElement('span')
  private frame = 0
  private x = 0
  private y = 0
  private last = ''
  constructor(
    private readonly stage: Stage,
    asset?: Asset,
    private readonly touch = false,
  ) {
    this.root.className = 'drop-target'
    this.root.setAttribute('aria-hidden', 'true')
    this.root.hidden = true
    this.badge.className = 'drop-hint'
    if (asset?.thumb) {
      const image = document.createElement('img')
      image.className = 'drop-thumb'
      image.alt = ''
      image.src = asset.thumb
      this.badge.append(image)
    }
    this.badge.append(this.label)
    this.root.append(this.badge)
    document.body.append(this.root)
    this.stage.holdMotion('drop', true)
    if (asset?.image)
      void loadImage(asset.image)
        .then(() => clearUnused(studio.project))
        .catch(() => {})
  }
  overCanvas(x: number, y: number) {
    return document.elementFromPoint(x, y) === this.stage.canvas
  }
  move(x: number, y: number) {
    this.x = x
    this.y = y
    if (!this.frame) this.frame = requestAnimationFrame(this.paint)
  }
  private paint = () => {
    this.frame = 0
    const { x, y, stage } = this
    const over = this.overCanvas(x, y)
    const loading = stage.canvas.dataset.state === 'loading'
    const hit = over && !loading ? stage.pick(x, y) : null
    const next = !over
      ? '拖至车身'
      : loading
        ? '载入后定位图案'
        : hit
          ? '放置到' + faceNames[hit.face]
          : '请对准车身漆面'
    this.root.hidden = false
    if (next !== this.last) {
      this.last = next
      this.label.textContent = hit ? t('放置到') + t(faceNames[hit.face]) : t(next)
      this.root.classList.toggle('valid', !!hit)
      this.root.classList.toggle('outside', !over)
    }
    this.root.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
    const side = x + 205 > window.innerWidth && x > window.innerWidth / 2 ? 'calc(-100% - 18px)' : '18px'
    const top = this.touch ? y > 100 : y + 80 > window.innerHeight
    const dx = 'clamp(' + (6 - x) + 'px,' + side + ',calc(' + (window.innerWidth - x - 6) + 'px - 100%))'
    this.badge.style.transform = 'translate(' + dx + ',' + (top ? 'calc(-100% - 24px)' : '16px') + ')'
  }
  end() {
    cancelAnimationFrame(this.frame)
    this.root.remove()
    this.stage.holdMotion('drop', false)
  }
}
