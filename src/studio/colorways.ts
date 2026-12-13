import { editionForHero } from '../editions'
import { featuredColors } from '../editions/colors'
import { assetById, carById } from '../data/library'
import { matchMotifs, type MotifKit } from '../data/motifs'
import { loadGuide } from '../engine/guides'
import { loadPrintAssets, titleInk } from '../engine/print'
import { mix, recommendations, toHsl } from './colors'
import { applyEdition, applyLayout, defaults, projectTemplate } from './layout'
import type { PresetTarget } from './presets'
import type { Asset, Paint, Project } from './types'

export const colorways = ['theme', 'contrast', 'analogous'] as const
export type Colorway = (typeof colorways)[number]
export const colorwayNames = { theme: '主题色', contrast: '对比色', analogous: '相近色' } as const

const flowing = new Set(
  'tide petals mirage plume frost garden bloom velvet orchid mint dawn maple jade nocturne'.split(' '),
)
const dark = new Set('eclipse redline volt alloy club lab rush dusk'.split(' '))
type Description = {
  kit: MotifKit
  tone: string
  mode: 'sprint' | 'flow'
  paints: Record<Colorway, Pick<Paint, 'base' | 'primary' | 'accent' | 'line'>>
}

// Keep the procedural collection stable while allowing the six hand-tuned
// editions to choose colours that suit their own artwork and title plates.
export function describeColorway(asset: Asset): Description {
  const kit = matchMotifs(asset)
  if (!asset.colors?.length) throw Error('这张立绘尚无取色数据')
  const tone =
    asset.colors.find((color) => {
      const [h, s, l] = toHsl(color)
      return s > 0.16 && l > 0.15 && l < 0.79 && !(h < 44 && l > 0.6)
    }) ?? asset.colors[0]
  const edition = editionForHero(asset.id)
  if (edition)
    return {
      kit: {
        ...kit,
        name: edition.name,
        palette: [edition.paint.primary, edition.paint.accent, edition.paint.line],
      },
      tone,
      mode: 'sprint',
      paints: featuredColors(edition),
    }
  const [primary, accent, line] = kit.palette
  const base = dark.has(kit.id) ? mix('#0a0d18', primary, 0.16) : mix('#ffffff', primary, 0.043)
  return {
    kit,
    tone,
    mode: flowing.has(kit.id) ? 'flow' : 'sprint',
    paints: {
      theme: { base, primary, accent, line },
      contrast: recommendations(tone, 'contrast')[0],
      analogous: recommendations(tone, 'analogous')[2],
    },
  }
}

function select(p: Project, id: string, target: PresetTarget) {
  // Exclude user uploads, stickers, patterns and legacy redirects from catalog IDs.
  const asset = assetById(id)
  if (!asset || asset.type !== 'hero' || asset.id !== id) throw Error('找不到这张内置角色立绘')
  const { uploads, cars, zones } = p
  const base: Project = target === 'design' ? { ...projectTemplate(true), uploads, cars, zones } : p
  const hero = assetById(id, base)!
  return { base, hero, target, ...describeColorway(hero) }
}

function layout(choice: ReturnType<typeof select>) {
  const { base, hero, mode, target } = choice
  const edition = editionForHero(hero.id)
  if (
    edition &&
    (target === 'design' || (base.settings.mirror && base.settings.decoration && base.settings.avoid))
  ) {
    const placed = applyEdition(base, edition)
    if (target === 'wrap') {
      placed.name = base.name
      placed.wheels = base.wheels
      placed.paint = { ...base.paint }
      placed.settings.scheme = base.settings.scheme
    }
    return { ...choice, placed }
  }
  const placed = applyLayout(
    base,
    hero,
    {
      ...(target === 'design' ? defaults : base.settings),
      mode,
      kit: 'auto',
      recolor: false,
      kitColors: true,
    },
    'left',
  )
  return { ...choice, placed }
}

function tint(choice: ReturnType<typeof layout>, variant: Colorway): Project {
  const { placed, hero, target, kit, paints } = choice
  if (!Object.hasOwn(paints, variant)) throw Error('找不到这个配色版本')
  return {
    ...placed,
    name: target === 'design' ? hero.name + ' · ' + kit.name + ' · ' + colorwayNames[variant] : placed.name,
    settings:
      variant === 'theme'
        ? placed.settings
        : { ...placed.settings, kitColors: false, recolor: true, scheme: variant },
    paint: { ...placed.paint, ...paints[variant] },
  }
}

export function makeColorway(p: Project, id: string, variant: Colorway, target: PresetTarget): Project {
  return tint(layout(select(p, id, target)), variant)
}

// Guide and image promises belong to shared caches. Cancel only this caller's
// wait, so another preview or the live car can still use the decoded result.
async function waitForShared<T>(job: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return job
  let abort: () => void
  const stopped = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason)
    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })
  })
  try {
    return await Promise.race([job, stopped])
  } finally {
    signal.removeEventListener('abort', abort!)
  }
}

async function prepare(p: Project, id: string, target: PresetTarget, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const choice = select(p, id, target)
  const car = carById(choice.base)
  const guide = await waitForShared(loadGuide(car), signal)
  signal?.throwIfAborted()
  if (!guide && !car.source) throw Error('无法读取车身分区，请重试')
  const plan = layout(choice)
  if (typeof document !== 'undefined') await waitForShared(loadPrintAssets(plan.placed), signal)
  const retained = new Set(choice.base.layers.map((layer) => layer.id))
  return (variant: Colorway) => {
    signal?.throwIfAborted()
    const next = tint(plan, variant)
    if (next.settings.edition) return next
    next.layers = next.layers.map((layer) =>
      layer.slot === 'title' && !retained.has(layer.id) ? { ...layer, ...titleInk(next, layer) } : layer,
    )
    return next
  }
}

export async function prepareColorway(
  p: Project,
  id: string,
  variant: Colorway,
  target: PresetTarget,
  signal?: AbortSignal,
): Promise<Project> {
  const build = await prepare(p, id, target, signal)
  return build(variant)
}

export async function prepareColorwaySet(
  p: Project,
  id: string,
  target: PresetTarget,
  signal?: AbortSignal,
): Promise<Record<Colorway, Project>> {
  const build = await prepare(p, id, target, signal)
  return { theme: build('theme'), contrast: build('contrast'), analogous: build('analogous') }
}

// The editor keeps the user's whole library available after applying a look.
// A downloaded sample needs only the resources actually used by this design.
export function colorwayFile(p: Project): Project {
  const used = new Set([p.hero, ...p.layers.map((l) => l.assetId)])
  const skin = p.skin?.carId === p.carId ? p.skin : undefined
  if (skin) used.add(skin.assetId)
  return {
    ...p,
    skin,
    uploads: p.uploads.filter((a) => used.has(a.id)),
    cars: p.cars.filter((c) => c.id === p.carId),
    zones: p.zones?.filter((z) => z.carId === p.carId),
    focuses: p.focuses?.filter((f) => used.has(f.assetId)),
  }
}
