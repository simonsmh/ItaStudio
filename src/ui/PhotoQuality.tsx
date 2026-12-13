import { t } from '../i18n'
import type { PhotoSamples } from '../engine/photo'
import { Segments } from './Common'

export function PhotoQuality({
  samples,
  change,
}: {
  samples: PhotoSamples
  change: (n: PhotoSamples) => void
}) {
  return (
    <div className="photo-sampling">
      <Segments
        value={String(samples)}
        label="摄影采样"
        onChange={(value) => change(Number(value) as PhotoSamples)}
        items={[
          ['1', '快速 · 1×'],
          ['4', '精细 · 4×'],
          ['8', '精修 · 8×'],
        ]}
      />
      {samples > 1 && (
        <p className="hint">
          {t('合成 {0} 次子像素采样，细化轮毂、发丝和文字边缘。渲染期间可取消。', samples)}
        </p>
      )}
    </div>
  )
}
