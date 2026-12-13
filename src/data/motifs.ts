import { atelierStickers } from './motifs/atelier/catalog'
import catalog from './motifs/catalog.json'
import type { Asset } from '../studio/types'
import { toHsl } from '../studio/colors'
import { themes, type Theme, type MotifKit } from './motifs/kits'
import { characterDirection } from './motifs/characters'
export { extraPatterns, wrapPatterns } from './motifs/patterns'
export { motifKits, type MotifKit } from './motifs/kits'

export const extraStickers: Asset[] = [
  ...catalog.map((item): Asset => ({
    ...item,
    type: 'sticker',
    image: './stickers/' + item.id + '.svg',
    thumb: './stickers/' + item.id + '.webp',
  })),
  ...atelierStickers,
]

const gameThemes: Record<string, Theme[]> = {
  鸣潮: ['echo', 'atlas', 'tide', 'orchid', 'mint', 'nocturne', 'pulse', 'bloom', 'flame'],
  原神: ['petals', 'gilded', 'garden', 'frost', 'abyss', 'volt', 'jade', 'maple'],
  '崩坏：星穹铁道': ['atlas', 'eclipse', 'plume', 'mirage', 'dawn', 'echo', 'opera', 'mint'],
  绝区零: ['redline', 'rush', 'club', 'pulse', 'velvet', 'dusk', 'alloy'],
  崩坏3: ['volt', 'plume', 'mirage', 'frost', 'blaze', 'flame', 'garden', 'lab'],
  明日方舟: ['alloy', 'rush', 'alpine', 'summit', 'lab', 'blaze', 'dusk', 'eclipse', 'opera', 'club'],
  '明日方舟：终末地': ['summit', 'alloy', 'frost', 'mint', 'blaze', 'lab', 'pulse', 'jade'],
}
const factionThemes: Record<string, Theme[]> = {
  'ak-logo-abyssal': ['abyss', 'tide'],
  'ak-logo-egir': ['tide', 'abyss', 'mint'],
  'ak-logo-rhine': ['lab', 'mint', 'pulse'],
  'ak-logo-penguin': ['redline', 'rush', 'club'],
  'ak-logo-karlan': ['alpine', 'frost', 'summit'],
  'ak-logo-ursus': ['alpine', 'frost', 'blaze'],
  'ak-logo-sui': ['gilded', 'jade', 'maple'],
  'ak-logo-yan': ['jade', 'gilded', 'bloom'],
  'ak-logo-laterano': ['plume', 'dawn', 'rush'],
  'ak-logo-leithanien': ['opera', 'echo', 'atlas'],
  'ak-logo-kazimierz': ['dawn', 'plume', 'redline'],
  'ak-logo-sami': ['alpine', 'frost', 'eclipse'],
  'ak-logo-siracusa': ['rush', 'redline', 'eclipse'],
  'ak-logo-iberia': ['abyss', 'tide', 'alpine'],
  'ak-logo-lungmen': ['jade', 'rush', 'gilded'],
  'ak-logo-babel': ['eclipse', 'blaze', 'pulse'],
  'ak-logo-higashi': ['petals', 'gilded', 'bloom'],
}
const allThemes = Object.keys(themes) as Theme[]

// Weight the principal illustrated colour, avoiding skin and paper highlights
// when a saturated costume colour is available. Use the nearest theme hue;
// its secondary colours are kept together so a hand-tuned palette survives.
function colorDirection(asset: Asset): Theme {
  const matching =
    asset.motif && Object.hasOwn(factionThemes, asset.motif)
      ? factionThemes[asset.motif]
      : Object.hasOwn(gameThemes, asset.game)
        ? gameThemes[asset.game]
        : allThemes
  const samples = (asset.colors ?? []).filter((color) => /^#[0-9a-f]{6}$/i.test(color)).map(toHsl)
  const hue =
    samples.find(([h, s, l]) => s > 0.16 && l > 0.15 && l < 0.79 && !(h < 44 && l > 0.6))?.[0] ??
    samples[0]?.[0]
  if (hue === undefined) return matching[0]
  const distance = (theme: Theme) => {
    const [h] = toHsl(themes[theme].palette[0])
    return Math.min(Math.abs(h - hue), 360 - Math.abs(h - hue))
  }
  return matching.reduce((best, theme) => (distance(theme) < distance(best) ? theme : best))
}

export function matchMotifs(asset: Asset): MotifKit {
  const direction = characterDirection(asset)
  const id = direction?.id ?? colorDirection(asset)
  const theme = themes[id]
  const stickers = direction?.stickers?.split(' ').map((name) => 'ita-' + name) ?? [...theme.stickers]
  stickers[1] = asset.motif || direction?.crest || stickers[1]
  return {
    id,
    name: theme.name,
    pattern: theme.pattern,
    stickers,
    palette: [...(direction?.palette ?? theme.palette)],
  }
}
