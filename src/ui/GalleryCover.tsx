import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import { t as tr } from '../i18n'
import type { GalleryEntry } from '../studio/galleryIndex'

// The same uncropped exposure appears in the feature, archive and case study.
// A missing cached image must leave the metadata and walkthrough accessible.
export function GalleryCover({ entry, featured = false }: { entry: GalleryEntry; featured?: boolean }) {
  const [unavailable, setUnavailable] = useState(false)
  return (
    <span className="gallery-photo">
      {unavailable ? (
        <span className="gallery-missing">
          <ImageOff aria-hidden="true" />
          {tr('封面暂不可用')}
        </span>
      ) : (
        <img
          width={1280}
          height={720}
          src={entry.work.cover}
          loading={featured ? 'eager' : 'lazy'}
          fetchPriority={featured ? 'high' : 'auto'}
          decoding="async"
          draggable={false}
          alt={tr('{0}，{1} 整车涂装', entry.name, entry.vehicle)}
          onError={() => setUnavailable(true)}
        />
      )}
    </span>
  )
}
