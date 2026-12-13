import { checkSourceUV, sourceUVInfo } from './uvTools'
import { designTools } from './agentDesign'
import { assetName, locale, t } from '../i18n'
import { editionById, editionForHero, readablePatterns } from '../editions'
import { trimOpenings } from '../engine/openings'
import { z } from 'zod'
import { paintEffects } from '../engine/paintEffect'
import { batchSchema } from './batch'
import { vectorDecal, vectorSchema } from './vector'
import { layerEffectsSchema } from './layerEffects'
import { fontIdSchema, readProjectFont } from './fonts'
import { photoOptions, photoPlan } from './photography'
import { gradeSchema, lensSchema, rigSchema } from './sceneMigration'
import { inspectArtwork } from './inspection'
import { protectedAt, zonesOn } from './zones'
import { assetFile, oneSource, sourceError, sourceFields } from './assetImport'
import { fromFile, saveBlob } from './files'
import { graphics, qualities } from './graphics'
import { modelReadiness, modelGrades } from './modelReadiness'
import { wheelCapabilities, compatibleWheels } from './wheelCalibration'
import { defaultTeslaTemplate, teslaTemplates, teslaHeight, supportsTeslaUV } from '../engine/tesla'
import { loadGuide, planningGuide, seams, guideDepth } from '../engine/guides'
import { carById, cars, heroes, patterns, stickers, supportsSkin, layoutsFor } from '../data/library'
import { brandName, matchVehicle } from '../data/brands'
import { matchMotifs, motifKits } from '../data/motifs'
import { scenes } from '../data/scenes'
import { drive, angles, daylight } from './drive'
import { presets, preparePreset } from './presets'
import { colorways, describeColorway, prepareColorway } from './colorways'
import {
  wheelStyles,
  uvLayouts,
  skinOn,
  skinLayoutOn,
  skinOpacityOn,
  type UVSide,
  wheelFinishes,
  isSide,
  viewFace,
  faces,
  finishes,
  layouts,
  schemes,
  views,
  weathers,
  type Asset,
  type Decal,
  type CameraState,
} from './types'
import type { Studio } from './store'
import { recommendations, sample } from './colors'
import { cruiseLanes } from '../engine/roads/simulation'
import { character, fitCharacter, focusBox, safeAnchor } from './layout'
import { hitLayers, inspectLettering, loadPrintAssets, loadImage, locateLayer } from '../engine/print'
import type { Stage } from '../engine/stage'
const key = z.string().min(1).max(100)
const pct = z.number().min(0).max(1)
const captureSettings = {
  lens: lensSchema
    .optional()
    .describe(
      'Full-frame equivalent focalLength 18–135 mm, aperture f/1.2–22, shutter denominator 15–2000. Set {} for automatic framing, legacy blur and default motion.',
    ),
  grade: gradeSchema
    .optional()
    .describe(
      'Film look, strength 0–1, temperature 2500–10000 K, tint -1–1, shoulder/vignette/grain 0–1. Use {} to reset. Does not alter exported paint textures.',
    ),
}
const studioRig = rigSchema
  .optional()
  .describe(
    'Studio lighting. New preset resets all four controls. Otherwise update individual width, fill, floor (0–1) or key azimuth angle in degrees.',
  )
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const face = z.enum(faces)
const screenPoint = z.strictObject({ x: pct, y: pct })
const position = {
  x: pct.describe('横向中心，0 左边界，1 右边界'),
  y: pct.describe('纵向中心，0 顶边，1 底边'),
}
const shape = {
  width: z.number().min(0.005).max(3).optional(),
  rotation: z.number().min(-360).max(360).optional(),
  opacity: pct.optional(),
  flipX: z.boolean().optional(),
  flipY: z.boolean().optional(),
}
const placement = z.strictObject({ face, ...position, ...shape })
const importSchema = z
  .strictObject({
    ...sourceFields.shape,
    uvLayout: z
      .enum(uvLayouts)
      .optional()
      .describe(
        'Import and apply a whole-car UV underlay instead of a decal. Match the downloaded template. Mutually exclusive with place.',
      ),
    uvSide: z
      .enum(['left', 'right'])
      .optional()
      .describe(
        'Replace only this half of the vehicle. Requires uvLayout. Omit to apply the entire texture.',
      ),
    place: placement
      .optional()
      .describe('可选落点 / Place and select a new editable layer in the same undo step.'),
  })
  .refine(oneSource, sourceError)
  .meta({
    oneOf: [{ required: ['dataUrl'] }, { required: ['base64', 'mimeType'] }, { required: ['url'] }],
    dependencies: { mimeType: ['base64'], base64: ['mimeType'] },
  })
const letters = {
  curve: z
    .number()
    .min(-180)
    .max(180)
    .optional()
    .describe('Text on an arc, in degrees. Positive bends up, negative down.'),
  fontId: fontIdSchema.optional().describe('Previously imported project font ID.'),
  effects: layerEffectsSchema.optional(),
  font: z.enum(['race', 'sans', 'serif', 'narrow']).optional(),
  color: hexColor.optional(),
  stroke: hexColor.optional(),
  outline: z.number().min(0).max(18).optional(),
  spacing: z.number().min(-6).max(24).optional(),
}
const editSchema = z.strictObject({
  id: key,
  pivot: z
    .enum(['center', 'focus'])
    .optional()
    .describe(
      'For images with a calibrated focus use focus to hold the eye position through resize, rotation or flips. In focus mode x and y target the eyes on the face. Omitted axes stay put. The default center uses the image center.',
    ),
  face: face.optional(),
  x: z.number().min(-1).max(2).optional(),
  y: z.number().min(-2).max(3).optional(),
  ...shape,
  ...letters,
  fontId: fontIdSchema
    .nullable()
    .optional()
    .describe('Set a project font by ID. Use null to revert to a built-in font.'),
  vector: vectorSchema
    .optional()
    .describe('Replace the complete vector path or primitive on an existing vector layer.'),
  text: z.string().trim().min(1).max(96).optional(),
  subtitle: z.string().max(60).optional(),
  name: key.optional(),
  visible: z.boolean().optional(),
  locked: z.boolean().optional(),
})
const assetInfo = ({
  id,
  name,
  game,
  type,
  width,
  height,
  label,
  colors,
  focus,
  eyes,
  variant,
  motif,
  uvLayout,
  uvCarId,
}: Asset) => ({
  id,
  name,
  game,
  type,
  width,
  height,
  label,
  colors,
  focus,
  eyes,
  variant,
  motif,
  ...(uvLayout ? { uvLayout, uvCarId } : {}),
  ...(locale.current().language !== 'zh-CN'
    ? { localizedName: assetName({ name, game, type }), localizedGame: t(game) }
    : {}),
  presetId: editionForHero(id)?.id,
  readable: readablePatterns.has(id) || undefined,
})
const plain = (d: Decal) => ({ ...d })
const textOf = (error: unknown) => (error instanceof Error ? error.message : '无法执行这项操作')
export interface ToolDefinition {
  name: string
  title: string
  description: string
  inputSchema: object
  annotations: { readOnlyHint: boolean; untrustedContentHint: boolean }
  execute: (args: unknown, options?: { signal?: AbortSignal }) => Promise<unknown>
}
export function tool<S extends z.ZodObject>(
  name: string,
  title: string,
  description: string,
  validator: S,
  fn: (args: z.infer<S>, signal?: AbortSignal) => unknown,
  readonly = false,
): ToolDefinition {
  const json = z.toJSONSchema(validator, { target: 'draft-7', io: 'input' })
  delete json.$schema
  return {
    name: 'itasha_' + name,
    title,
    description,
    inputSchema: json,
    annotations: { readOnlyHint: readonly, untrustedContentHint: true },
    execute: async (input, opts) => {
      opts?.signal?.throwIfAborted()
      const args = validator.safeParse(input ?? {})
      if (!args.success)
        return {
          ok: false,
          error: args.error.issues.map((i) => i.path.toString() + ' ' + i.message).join(', '),
        }
      try {
        return { ok: true, data: await fn(args.data, opts?.signal) }
      } catch (e) {
        opts?.signal?.throwIfAborted()
        return { ok: false, error: textOf(e) }
      }
    },
  }
}
export function toolsFor(store: Studio, stage: () => Stage | undefined) {
  const ensureCurrent = (original: Studio['project'], signal?: AbortSignal) => {
    signal?.throwIfAborted()
    if (store.drafting || store.project !== original) throw Error('设计正在更改，请重新读取后再试')
  }
  const inspect = () => {
    const p = store.project
    const assigned = (side: UVSide) => {
      const skin = p.skin?.carId === p.carId ? p.skin : null
      if (!skin) return null
      const assetId = skinOn(skin, side)
      return assetId
        ? { assetId, layout: skinLayoutOn(skin, side), opacity: skinOpacityOn(skin, side) }
        : null
    }
    return {
      name: p.name,
      language: locale.current().language,
      agentPreview: { enabled: !!store.agentPreviewAccess, expiresAt: store.agentPreviewAccess?.until },
      carId: p.carId,
      pendingCarId: store.state.pendingVehicle?.id ?? null,
      mainAsset: store.mainImage()?.assetId || p.hero,
      paint: p.paint,
      wheels: compatibleWheels(carById(p), p.wheels) ?? { style: 'stock', finish: 'satin' },
      canCustomizeWheels: wheelCapabilities(carById(p)).color,
      wheelCapabilities: wheelCapabilities(carById(p)),
      readiness: modelReadiness(carById(p)),
      rendering: graphics.snapshot(),
      teslaTemplate: defaultTeslaTemplate(p.carId),
      scene: p.scene,
      activeFace: store.state.face,
      selected: store.state.selection,
      selectedIds: store.selectedIds,
      workspace: store.state.flat ? 'split' : '3d',
      fonts: p.fonts?.map(({ id, name }) => ({ id, name })) ?? [],
      layout: p.settings,
      presetId: editionById(p.settings.edition)?.id,
      skin: p.skin,
      uv: {
        layouts: layoutsFor(carById(p)),
        ...sourceUVInfo(carById(p)),
        left: assigned('left'),
        right: assigned('right'),
      },
      customFocus: p.focuses || [],
      protectedAreas: zonesOn(p),
      layers: p.layers.map(plain),
      canUndo: store.state.canUndo,
      canRedo: store.state.canRedo,
      camera: stage()?.cameraState,
      drive: drive.summary(),
      units:
        '图层按从底到顶排序。x、y 是所在面的相对中心，左上角为 0,0，右下角为 1,1。width 是占该面宽度的比例，rotation 为顺时针角度。图层只覆盖可绘制的钣金。',
    }
  }
  const applyEdit = ({ id, pivot, ...patch }: z.infer<typeof editSchema>) => {
    const layer = store.layer(id)
    if (
      ['text', 'subtitle', 'fontId', 'curve', 'font'].some((prop) => prop in patch) &&
      layer.kind !== 'text'
    )
      throw Error('只有文字层可以修改文本')
    if (patch.vector && !layer.vector) throw Error('请先选择矢量图层')
    if (!Object.keys(patch).length) throw Error('请指定需要修改的属性')
    const { fontId, ...other } = patch
    return store.update(id, 'fontId' in patch ? { ...other, fontId: fontId ?? undefined } : other, pivot)
  }
  return [
    tool(
      'get_design',
      '读取设计',
      'Inspect the current vehicle, visible camera, paint, weather and all layer IDs. Use before editing. When pendingCarId is set, wait for the switch and read again before applying a UV. Returns object metadata without user file contents. Set checkShare to inspect link eligibility at the current camera with no title or credits. Never creates a public post or returns a share link.',
      z.strictObject({ checkShare: z.boolean().optional() }),
      async ({ checkShare }, signal) => {
        if (!checkShare) return inspect()
        const original = store.project
        const { createShareLink } = await import('./shareLink')
        ensureCurrent(original, signal)
        const report = createShareLink(original, { camera: stage()?.cameraState })
        const { layers, hidden, cars, fonts, uploads, reason, chars } = report
        return {
          ...inspect(),
          sharing: { linkEligible: !!report.url, layers, hidden, cars, fonts, uploads, reason, chars },
        }
      },
      true,
    ),
    tool(
      'list_library',
      '查找素材与车型',
      '查找已有素材，新图用 itasha_import_asset 导入。Find 3D cars by brand, scenes, graphics, kits or presets. The first six hero assets have a curated car presetId. Use itasha_apply_preset to apply the character, matching panels, paint and wheels. Drag a single asset with itasha_place_asset. For imports use kind=assets and assetType=custom, then pass an ID to itasha_place_asset. Use kind=showcases to search public examples and find tutorial tips, fragment links and their editable layer IDs. Use kind=colorways for character palettes by name, game, English label, ID or theme. Pass nextOffset as offset to continue. No file contents are returned.',
      z.strictObject({
        query: z.string().max(80).optional(),
        kind: z
          .enum(['cars', 'scenes', 'assets', 'kits', 'presets', 'colorways', 'showcases', 'all'])
          .optional(),
        grade: z
          .enum(modelGrades)
          .optional()
          .describe(
            'Filter car previews by measured readiness S, A, B or C. Grades describe the model and masks, not vehicle manufacturing accuracy.',
          ),
        uvLayout: z.enum(uvLayouts).optional().describe('Filter cars by supported UV template.'),
        assetType: z.enum(['hero', 'sticker', 'pattern', 'skin', 'custom']).optional(),
        group: key.optional().describe('Exact work name or sticker category.'),
        offset: z.number().int().min(0).max(100000).optional(),
        limit: z.number().int().min(1).max(100).optional(),
      }),
      ({ query, kind, offset = 0, limit = 36, assetType, group, grade, uvLayout }) => {
        const q = query?.trim().toLowerCase() || ''
        const match = (item: object) =>
          Object.values(item).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))
        if (kind === 'showcases') return import('./galleryIndex').then((m) => m.findWorks(q, offset, limit))
        if (kind === 'colorways') {
          const found = heroes.filter((hero) => {
            const { id, name, game, label } = hero
            if (group && game !== group && t(game) !== group) return false
            if (
              !q ||
              match({ id, name, game, label, localizedName: assetName(hero), localizedGame: t(game) })
            )
              return true
            const kit = matchMotifs(hero)
            return match({ id: kit.id, name: kit.name, feature: editionForHero(id)?.name })
          })
          return {
            colorways: found.slice(offset, offset + limit).map((hero) => {
              const { id, name, game, label } = hero
              const { kit, mode, tone, paints } = describeColorway(hero)
              return { id, name, game, label, kitId: kit.id, kitName: kit.name, mode, tone, paints }
            }),
            totalColorways: found.length,
            nextOffset: found.length > offset + limit ? offset + limit : undefined,
          }
        }
        const all = !kind || kind === 'all'
        const found =
          all || kind === 'assets'
            ? [...heroes, ...stickers, ...patterns, ...store.project.uploads].filter(
                (a) =>
                  (!assetType || a.type === assetType) &&
                  (!group || a.game === group || t(a.game) === group) &&
                  (!q || match(assetInfo(a))),
              )
            : undefined
        const current = store.mainImage()?.assetId || store.project.hero
        return {
          cars:
            all || kind === 'cars'
              ? [...cars, ...store.project.cars]
                  .filter(
                    (c) =>
                      matchVehicle(c, q) &&
                      (!grade || modelReadiness(c).grade === grade) &&
                      (!uvLayout || layoutsFor(c).includes(uvLayout)),
                  )
                  .map((c) => ({
                    id: c.id,
                    make: c.make,
                    brand: brandName(c.make),
                    model: c.model,
                    series: c.series,
                    ...(c.derivedFrom
                      ? { approximate: true, derivedFrom: c.derivedFrom }
                      : c.id === 'cybertruck'
                        ? { approximate: true, concept: true }
                        : {}),
                    independentSides: true,
                    grade: modelReadiness(c).grade,
                    wheelCapabilities: wheelCapabilities(c),
                    ...(supportsTeslaUV(c.id) ? { teslaTemplate: defaultTeslaTemplate(c.id) } : {}),
                    nativeUV: supportsSkin(c),
                    uvLayouts: layoutsFor(c),
                    ...sourceUVInfo(c),
                  }))
              : undefined,
          scenes:
            all || kind === 'scenes'
              ? scenes
                  .map(({ id, name }) => ({
                    id,
                    name,
                    localizedName: t(name),
                    drive: id !== 'studio',
                    studio: id === 'studio',
                  }))
                  .filter(match)
              : undefined,
          kits: kind === 'kits' ? motifKits.filter(match) : undefined,
          presets:
            kind === 'presets'
              ? presets.filter(
                  (p) =>
                    (!group || p.game === group || t(p.game) === group) &&
                    (match(p) || match({ name: t(p.name), character: t(p.character), game: t(p.game) })),
                )
              : undefined,
          recommended: kind === 'kits' && current ? matchMotifs(store.asset(current)) : undefined,
          assets: found?.slice(offset, offset + limit).map((a) => assetInfo(store.asset(a.id))),
          totalAssets: found?.length,
          nextOffset: found && found.length > offset + limit ? offset + limit : undefined,
        }
      },
      true,
    ),
    tool(
      'apply_preset',
      '套用整车方案',
      'Apply a preset ID from list_library (kind=presets), or pass a colorway and a character ID from kind=colorways. Choose wrap to keep the current vehicle, location, manual and locked layers. Choose design only to replace the entire design, vehicle and location. To open a curated example from kind=showcases, pass source=showcase, target=design and its id. Then focus_layer on a tip layerId. These actions keep local imports and may be undone in one step.',
      z.strictObject({
        id: key,
        target: z.enum(['wrap', 'design']),
        source: z
          .enum(['preset', 'showcase'])
          .optional()
          .describe('A showcase requires target=design and cannot be used with colorway.'),
        colorway: z
          .enum(colorways)
          .optional()
          .describe('Use id as a built-in character ID and apply this palette.'),
      }),
      async ({ id, target, colorway, source }, signal) => {
        if (store.state.dialog || drive.state.active || store.drafting)
          throw Error('请先结束当前操作，返回设计界面')
        const current = store.project
        let next: typeof current
        if (source === 'showcase') {
          if (target !== 'design' || colorway) throw Error('精选作品只支持整车套用，不能同时更换色板')
          const { localWork } = await import('./galleryIndex')
          const work = await localWork(id)
          ensureCurrent(current, signal)
          if (typeof document !== 'undefined') {
            const guide = await loadGuide(carById(work))
            if (!guide) throw Error('无法读取车身分区，请重试')
            await loadPrintAssets(work)
          }
          next = { ...work, uploads: current.uploads, cars: current.cars, fonts: current.fonts }
        } else
          next = colorway
            ? await prepareColorway(current, id, colorway, target, signal)
            : await preparePreset(current, id, target)
        ensureCurrent(current, signal)
        if (store.state.dialog || drive.state.active) throw Error('请先返回设计界面')
        if (stage()?.isExporting) throw Error('正在导出照片，请稍后重试')
        if (target === 'design') {
          store.replace(next)
          stage()?.go('free', false)
        } else store.change(next, null)
        return inspect()
      },
    ),
    tool(
      'drive',
      '三维路试',
      'Start, change, inspect or stop the full 3D test drive. Uses the current vehicle, wrap and paint. Only park saves the road position, lights and optional trial finish as one undoable edit, then exits. Stop exits without editing. Use get_design for read-only telemetry. Positive steering is left. A driver command switches to manual and is held for at most 3 seconds. Release by setting steer, throttle, reverse or brake to 0.',
      z.strictObject({
        action: z.enum(['start', 'set', 'status', 'stop', 'park']),
        route: key
          .optional()
          .describe(
            'Built-in scene ID. From the studio, omit route to drive in neon. Explicit studio is stationary.',
          ),
        camera: z.enum(angles).optional(),
        studio: studioRig,
        ...captureSettings,
        mode: z.enum(['cruise', 'manual']).optional(),
        lane: z
          .enum(cruiseLanes)
          .optional()
          .describe(
            'Cruise on traffic-capable roads. Inner and outer guide the car smoothly into a lane. Hold keeps the current lateral position. Manual control returns to hold.',
          ),
        speed: z.number().int().min(10).max(150).optional().describe('Cruise target in km/h'),
        paused: z.boolean().optional(),
        time: z.enum(daylight).optional(),
        weather: z.enum(weathers).optional(),
        lights: z.boolean().optional(),
        wetness: pct.optional(),
        exposure: z.number().min(-2).max(2).optional(),
        intensity: z.number().min(0.1).max(2).optional(),
        quality: z.enum(qualities).optional(),
        clarity: z
          .boolean()
          .optional()
          .describe('Disable background defocus and speed blur without changing the project.'),
        finish: z
          .enum(['project', ...finishes])
          .optional()
          .describe(
            'Test a paint finish while driving. Set project to restore the design finish, or park to apply the preview.',
          ),
        traffic: z
          .boolean()
          .optional()
          .describe('Oncoming traffic on supported outdoor roads. Disable to reduce rendering load.'),
        backgroundBlur: pct.optional().describe('Depth dependent optical background blur.'),
        input: z
          .strictObject({
            steer: z.number().min(-1).max(1).optional(),
            throttle: pct.optional(),
            brake: pct.optional(),
            reverse: pct.optional(),
            durationMs: z.number().int().min(50).max(3000).optional(),
          })
          .optional(),
      }),
      ({ action, input, ...patch }, signal) => {
        if (action === 'stop') drive.stop()
        if (action === 'park') {
          if (store.state.dialog || store.drafting) throw Error('请先结束当前编辑或关闭对话框')
          store.environment(drive.parking(), drive.state.finish)
          drive.stop()
        }
        if (action === 'start' || action === 'set') {
          if (store.state.dialog || store.drafting) throw Error('请先结束当前编辑或关闭对话框')
          if (input) {
            patch.mode = 'manual'
            patch.paused = false
          }
          if (action === 'start') drive.start(store.project, patch)
          else drive.change(patch)
          if (input) {
            const held = {
              steer: input.steer ?? 0,
              throttle: input.throttle ?? 0,
              brake: input.brake ?? 0,
              reverse: input.reverse ?? 0,
            }
            drive.keys = held
            const clear = () => {
              if (drive.keys === held) drive.clear()
            }
            const timer = setTimeout(clear, input.durationMs ?? 650)
            signal?.addEventListener(
              'abort',
              () => {
                clearTimeout(timer)
                clear()
              },
              { once: true },
            )
          }
        }
        return drive.summary()
      },
    ),
    tool(
      'get_surface',
      '查询可贴区域',
      'For side portraits supply assetId to return a focus-aware suggestedLayer usable by place_asset. Read measured horizontal paintable intervals in normalized coordinates on a car face, excluding glass, wheels and trim. Supply x,y together to suggest a position. A measured guide is available on supported models after loading. Seams are inferred from depth valleys. obstructions lists estimated normalized x0,y0,x1,y1 bounds of door handles and trim to keep clear of eyes and lettering.',
      z.strictObject({
        face,
        x: pct.optional(),
        y: pct.optional(),
        assetId: key.optional(),
        rotation: shape.rotation,
        flipX: shape.flipX,
        flipY: shape.flipY,
        width: shape.width,
        ratio: z.number().min(0.05).max(12).optional(),
      }),
      async ({ face, x, y, width, ratio, assetId, rotation, flipX, flipY }, signal) => {
        const project = store.project
        const car = carById(project)
        await loadGuide(car)
        ensureCurrent(project, signal)
        const map = planningGuide(car.id, face, project.zones)
        const p = { face, x: x ?? 0.5, y: y ?? 0.5 }
        let suggestion
        if (assetId) {
          if (!isSide(face)) throw Error('按人物焦点推荐位置仅适用于左右车身')
          const source = store.asset(assetId)
          if (source.type !== 'hero' && source.type !== 'custom') throw Error('请指定角色或自定义图片')
          const base = character(source, project.settings.mode, face)
          const portrait = fitCharacter(
            source,
            {
              ...base,
              x: x ?? base.x,
              y: y ?? base.y,
              width: width ?? base.width,
              rotation: rotation ?? base.rotation,
              flipX: flipX ?? base.flipX,
              flipY: flipY ?? base.flipY,
            },
            car.id,
            project.layers.filter(
              (l) => l.face === face && l.kind === 'text' && l.visible && l.opacity > 0,
            ),
            project.zones,
          )
          const layer = {
            ...portrait,
            x: Math.max(0, Math.min(1, portrait.x)),
            y: Math.max(0, Math.min(1, portrait.y)),
          }
          const focus = focusBox(source, layer)
          suggestion = {
            suggestedLayer: {
              assetId,
              face,
              x: layer.x,
              y: layer.y,
              width: layer.width,
              rotation: layer.rotation,
              flipX: layer.flipX,
              flipY: layer.flipY,
            },
            suggestedFocus: { x: focus.x, y: focus.y },
          }
        }
        const rows = y === undefined ? Array.from({ length: 17 }, (_, i) => 0.1 + i * 0.05) : [y]
        const intervals = map
          ? rows.map((v) => {
              const ranges: number[][] = []
              let start = -1
              for (let i = 0; i <= 200; i++) {
                const canUse = i < 200 && guideDepth(map, i / 200, v) > 0
                if (canUse && start < 0) start = i
                if (!canUse && start >= 0) {
                  if (i - start > 1) ranges.push([start / 200, i / 200])
                  start = -1
                }
              }
              return {
                y: +v.toFixed(4),
                ranges,
                seams: seams(map)[Math.floor(v * map.h)]?.map((u) => +u.toFixed(4)) ?? [],
              }
            })
          : undefined
        return {
          carId: car.id,
          face,
          measured: !!map,
          independentSides: true,
          nativeUV: supportsSkin(car),
          uvLayouts: layoutsFor(car),
          ...sourceUVInfo(car),
          intervals,
          obstructions: map
            ? trimOpenings(map).map(({ x0, y0, x1, y1 }) => ({
                x0: +x0.toFixed(5),
                y0: +y0.toFixed(5),
                x1: +x1.toFixed(5),
                y1: +y1.toFixed(5),
              }))
            : undefined,
          atPoint: map && x !== undefined && y !== undefined ? guideDepth(map, x, y) > 0 : undefined,
          suggested: suggestion
            ? { face, x: suggestion.suggestedLayer.x, y: suggestion.suggestedLayer.y }
            : safeAnchor(car.id, p, width, ratio, project.zones),
          ...suggestion,
          protectedAreas: zonesOn(project, face),
          note: '水平区间由模型投影采样。范围外仍可放置图层，实际只在车身材质上显现。',
        }
      },
      true,
    ),
    ...designTools(tool, store, stage),
    tool(
      'check_layout',
      '校对图层与投影',
      'Check image placement and text for possible panel clipping, door gaps and trim across the face or lettering. Use focusCenter, eyeRisk (0–1 on calibrated portraits) and obstruction with get_surface. Returns estimated projected dimensions in mm, effective PPI and focus coverage. Pass minimumPpi to flag small sources and checkText to sample lettering contrast against the unlit background (median ratio, fraction below 3:1, excluding outlines) and coverage of actual glyphs by later layers (coveredFraction from 0 to 1, obscured when over 13%). These estimates are not a cutting template.',
      z.strictObject({
        face: face.optional(),
        minimumPpi: z.number().min(1).max(1200).optional(),
        checkText: z.boolean().optional(),
      }),
      async ({ face, minimumPpi, checkText }, signal) => {
        const p = store.project
        await loadGuide(carById(p))
        if (checkText && typeof document !== 'undefined') await loadPrintAssets(p)
        ensureCurrent(p, signal)
        const report = inspectArtwork(p, face, minimumPpi)
        if (!checkText) return report
        const textSamples = p.layers
          .filter((l) => l.kind === 'text' && l.visible && l.opacity > 0 && (!face || face === l.face))
          .map((l) => ({ layerId: l.id, face: l.face, name: l.name, ...inspectLettering(p, l) }))
        return {
          ...report,
          textSamples,
          lowContrast: textSamples.filter((t) => t.contrast?.review).length,
          obscuredText: textSamples.filter((t) => t.obscured).length,
        }
      },
      true,
    ),
    tool(
      'set_focus',
      '标记主图焦点',
      'Mark the eye center or important area within the original unflipped character or custom image for auto_layout and check_layout. Width is the subject width relative to the source image. Pass null to reset. Does not move the layer.',
      z.strictObject({
        assetId: key,
        focus: z.strictObject({ ...position, width: pct.min(0.02) }).nullable(),
      }),
      ({ assetId, focus }) => store.focusImage(assetId, focus),
    ),
    tool(
      'recommend_paint',
      '提取配色建议',
      'Read dominant colors of a character or imported image. Returns three paint profiles each for contrast and analogous colors. The six featured heroes also have a separate curated paint and wheel combination in featured. Each paint profile can be used with set_paint.',
      z.strictObject({ assetId: key.optional(), source: hexColor.optional() }),
      async ({ assetId, source }, signal) => {
        const a = store.asset(assetId || store.mainImage()?.assetId || store.project.hero || 'lily')
        if (!a.image) throw Error('请指定一张包含颜色的图片')
        const colors = a.colors ?? sample(await loadImage(a.image))
        signal?.throwIfAborted()
        const hue = source || colors[0]
        const featured = editionForHero(a.id)
        return {
          featured: featured
            ? { presetId: featured.id, name: featured.name, paint: featured.paint, wheels: featured.wheels }
            : undefined,
          assetId: a.id,
          colors,
          source: hue,
          contrast: recommendations(hue, 'contrast'),
          analogous: recommendations(hue, 'analogous'),
        }
      },
      true,
    ),
    tool(
      'replace_asset',
      '原位替换图片',
      'Replace one image layer with an existing image asset ID. Keep center, width, rotation, opacity and flips. Height follows the new aspect ratio. Set all to replace all unlocked uses of the same original image across faces.',
      z.strictObject({ layerId: key, assetId: key, all: z.boolean().optional() }),
      ({ layerId, assetId, all }) => store.replaceAsset(layerId, assetId, all),
    ),
    tool(
      'protect_area',
      '添加或调整保护区',
      'Mask a rectangular or elliptical area from all graphic layers on one face of this vehicle. Coordinates and dimensions are relative to that face. x and y mark the center, clamped so the area stays inside the face. Pass an existing id to modify. Does not change paint or UV skin.',
      z.strictObject({
        id: key.optional(),
        face,
        ...position,
        width: pct.min(0.001),
        height: pct.min(0.001),
        shape: z.enum(['rect', 'ellipse']),
      }),
      ({ id, ...area }) => store.protect(area, id),
    ),
    tool(
      'unprotect_area',
      '移除自定义保护区',
      'Remove a user-defined exclusion from the current car, by area ID. Built-in geometry protections stay enabled.',
      z.strictObject({ id: key }),
      ({ id }) => store.unprotect(id),
    ),
    tool(
      'import_asset',
      '导入图片素材',
      '导入 PNG、JPEG、WebP 或 AVIF 到「我的素材」，可一步贴到车身。Import one image (up to 95 MiB) using exactly one source: dataUrl, base64 with mimeType, or a direct public HTTPS url with CORS. Optional place adds and selects a layer. Alternatively uvLayout=studio, native, source (repacked original islands) or tesla (an exact-size Paint Shop image for the current car) imports a matching UV template as a whole-car underlay. Specify uvSide=left or right for independent replacement even on a mirrored GLB. Omit both for library only. Returns assetId, asset metadata and layer or null. Undo removes the import and its optional layer together. No file paths.',
      importSchema,
      async ({ place, uvLayout, uvSide, ...source }, signal) => {
        const current = store.project
        const ensureEditable = () => {
          ensureCurrent(current, signal)
          if (store.state.dialog || drive.state.active) throw Error('请先结束当前操作，返回设计界面')
          if (stage()?.isExporting) throw Error('正在导出照片，请稍后重试')
        }
        ensureEditable()
        if (uvSide && !uvLayout) throw Error('指定半侧时请选择 UV 类型')
        if (uvLayout && place) throw Error('UV 贴图不能指定贴花落点')
        if (uvLayout === 'tesla' && !supportsTeslaUV(current.carId))
          throw Error('当前车型没有匹配的 Tesla Paint Shop 模板')
        checkSourceUV(carById(current), uvLayout)
        if (uvLayout === 'native' && !supportsSkin(carById(current))) throw Error('此模型没有可用的原始 UV')
        store.checkUpload(1, !!place)
        if (place) {
          const car = carById(current)
          await loadGuide(car)
          ensureEditable()
          const guide = planningGuide(car.id, place.face, current.zones)
          if (protectedAt(current, place) || (guide && !guideDepth(guide, place.x, place.y)))
            throw Error('落点不在可贴区域，请用 itasha_get_surface 查询合适的坐标')
        }
        const file = await assetFile(source, signal)
        ensureEditable()
        const asset = await fromFile(file, !!uvLayout, { signal, requireVisible: true })
        if (uvLayout) {
          asset.uvLayout = uvLayout
          asset.uvCarId = current.carId
        }
        ensureEditable()
        const layer = store.upload([asset], place, !!uvLayout, uvSide)
        return {
          assetId: asset.id,
          asset: assetInfo(asset),
          layer: layer ? plain(layer) : null,
          ...(uvLayout ? { skin: store.project.skin } : {}),
        }
      },
    ),
    tool(
      'place_asset',
      '放置图案',
      '按素材 ID 贴到车身，新图请用 itasha_import_asset。Place an existing illustration, sticker, pattern or imported image by ID from itasha_list_library or itasha_import_asset. Width is a fraction of that face. The center of each door is near y=0.5.',
      z.strictObject({ assetId: key, ...placement.shape }),
      ({ assetId, face, x, y, width, ...transform }) => {
        store.asset(assetId)
        store.begin()
        try {
          const d = store.place(assetId, { face, x, y }, width)
          const next = store.update(d.id, transform)
          store.finish()
          return next
        } catch (e) {
          store.finish(true)
          throw e
        }
      },
    ),
    tool(
      'set_workspace',
      '切换编辑视图',
      'Show the linked flat artwork and 3D workspaces (split) or the 3D editor only (3d). Optionally switch to one face. Does not edit the project.',
      z.strictObject({ mode: z.enum(['3d', 'split']), face: face.optional() }),
      ({ mode, face }) => {
        if (drive.state.active || store.state.dialog) throw Error('请先返回设计界面')
        const compact =
          typeof matchMedia !== 'undefined' &&
          matchMedia(
            '(max-width: 559px), (max-width: 740px) and (min-height: 566px), (max-aspect-ratio: 9/10)',
          ).matches
        store.ui({
          preview: false,
          flat: mode === 'split',
          ...(mode === 'split' && compact ? { panel: null } : {}),
        })
        if (face) {
          store.face(face)
          stage()?.go(face)
        }
        return { mode, face: store.state.face }
      },
    ),
    tool(
      'add_vector',
      '添加矢量图形',
      'Create an editable vector shape or path. Path anchor and control coordinates are local to the unrotated layer. Stroke width is a fraction of layer width. Gradient starts at fill and ends at gradient.to. Center x and y default to 0.5.',
      z.strictObject({
        face,
        x: pct.optional(),
        y: pct.optional(),
        ...shape,
        ratio: z.number().min(0.005).max(200).optional(),
        name: key.optional(),
        vector: vectorSchema,
        effects: layerEffectsSchema.optional(),
      }),
      ({ face, vector, rotation, flipX, flipY, opacity, effects, ...box }) => {
        const layer = vectorDecal(face, vector, box)
        return store.insert({
          ...layer,
          rotation: rotation ?? 0,
          flipX: !!flipX,
          flipY: !!flipY,
          opacity: opacity ?? 1,
          ...(effects ? { effects } : {}),
        })
      },
    ),
    tool(
      'batch_layers',
      '批量操作图层',
      'Select exact layer IDs on one face, optionally transform, align, distribute, reorder, group, duplicate or change them together. If ids is absent use the current selection. A transform moves the group by normalized dx/dy, rotates clockwise in degrees and scales about its center or the supplied origin. Each change is a single undo step. Omit command to select only.',
      z.strictObject({
        ids: z.array(key).max(240).optional(),
        primary: key.optional(),
        command: batchSchema.optional(),
      }),
      ({ ids, primary, command }) => {
        if (!ids && (!command || primary)) throw Error('请指定需要修改的属性')
        const prior = { selection: store.state.selection, face: store.state.face, multi: store.state.multi }
        try {
          if (ids) store.selectMany(ids, primary)
          if (command) store.batch(command)
          const selectedIds = store.selectedIds
          return {
            selectedIds,
            selected: store.state.selection,
            layers: store.project.layers.filter((l) => selectedIds.includes(l.id)),
          }
        } catch (error) {
          if (ids) store.ui(prior)
          throw error
        }
      },
    ),
    tool(
      'import_font',
      '导入工程字体',
      'Import a user-supplied TTF, OTF, WOFF or WOFF2 font from an inline data URL. No remote fetch. Returns its local font ID and name, never the font data. Use fontId in add_text or edit_layer. Existing identical files are reused.',
      z.strictObject({
        name: key,
        dataUrl: z
          .string()
          .max(33554464)
          .regex(/^data:font\/(?:ttf|otf|woff2?);base64,[A-Za-z0-9+/]+={0,2}$/),
      }),
      async ({ name, dataUrl }, signal) => {
        const original = store.project
        const raw = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
        const bytes = new Uint8Array(raw.length)
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
        const imported = await readProjectFont(new File([bytes], name))
        ensureCurrent(original, signal)
        const existing = original.fonts?.find((f) => f.id === imported.id)
        if (!existing) store.change({ fonts: [...(original.fonts ?? []), imported] })
        return { id: imported.id, name: existing?.name ?? imported.name, reused: !!existing }
      },
    ),
    tool(
      'add_text',
      '添加车身文字',
      'Add a text layer. A race font with subtitle creates a motorsport wordmark. Use a CSS hex color like #FFFFFF.',
      z.strictObject({
        text: z.string().trim().min(1).max(96),
        face,
        ...position,
        ...letters,
        ...shape,
        subtitle: z.string().max(60).optional(),
      }),
      ({ text, face, ...args }) => store.addText(text, face, args),
    ),
    tool(
      'edit_layer',
      '调整图层',
      'Move, resize, rotate, recolor, hide or lock a layer by its ID. Use pivot=focus for portrait eye coordinates. Provide only changed fields. Unlock a locked layer in a separate step.',
      editSchema,
      (args) => applyEdit(args),
    ),
    tool(
      'edit_layout',
      '批量排版',
      'Edit multiple layers together. All changes are validated and committed as one undoable action. Failure rolls the entire batch back.',
      z.strictObject({ changes: z.array(editSchema).min(1).max(80) }),
      ({ changes }) => {
        store.begin()
        try {
          const result = changes.map(applyEdit)
          store.finish()
          return result
        } catch (e) {
          store.finish(true)
          throw e
        }
      },
    ),
    tool(
      'manage_layer',
      '管理图层',
      'Select, duplicate, delete or reorder one layer. Index 0 is the back. All document changes can be undone.',
      z.strictObject({
        id: key,
        operation: z.enum(['select', 'copy', 'delete', 'reorder']),
        index: z.number().int().min(0).optional(),
      }),
      ({ id, operation, index }) => {
        store.layer(id)
        if (operation === 'delete') {
          store.remove(id)
          return { deleted: id }
        }
        if (operation === 'copy') return store.duplicate(id)
        if (operation === 'reorder') {
          if (index === undefined) throw Error('需要 index 参数')
          store.reorder(id, index)
        }
        store.select(id)
        return store.selected
      },
    ),
    tool(
      'continue_layer',
      '跨面续贴',
      'Align an ungrouped visible layer across a measured paint boundary. From the left/right, choose front or rear, or vice versa. Front and hood can also be joined. Check returns two proposed placements and seam points. Apply moves the source and appends a separate editable layer in one undo step. The share on the source is 0.1–0.9 (default 0.5). Projection is approximate. Inspect curved corners after placement.',
      z.strictObject({
        id: key,
        to: face,
        action: z.enum(['check', 'apply']),
        share: z.number().min(0.1).max(0.9).optional(),
      }),
      ({ id, to, action, share }, signal) =>
        store.continueLayer(id, to, share ?? 0.5, action === 'apply', signal),
    ),
    tool(
      'mirror_side',
      '复制或镜像两侧',
      'Copy layers from the left or right side to the opposite side. Default: mirror the graphics, keep text legible and append to the target. Set replace to replace unlocked target layers. Optionally choose one layerId or multiple ids.',
      z.strictObject({
        from: z.enum(['left', 'right']),
        mirror: z.boolean().optional(),
        replace: z.boolean().optional(),
        layerId: key.optional(),
        ids: z.array(key).min(1).max(240).optional(),
        readableText: z.boolean().optional(),
      }),
      (a) => {
        if (a.ids && a.layerId) throw Error('请在同一车面选择图层')
        if (a.ids?.some((id) => store.layer(id).face !== a.from)) throw Error('请在同一车面选择图层')
        return store.copySide(
          a.from,
          a.mirror ?? true,
          a.replace ?? false,
          a.ids ?? a.layerId,
          a.readableText ?? true,
        )
      },
    ),
    tool(
      'auto_layout',
      '智能布局',
      'Arrange a character with optional graphics, a title adapted to the underlying colors, and matching paint. Rebuilds generated layers, keeping manual and locked layers. Uses main asset if omitted.',
      z.strictObject({
        assetId: key.optional(),
        from: z.enum(['left', 'right']).optional(),
        mode: z.enum(layouts).optional(),
        scheme: z.enum(schemes).optional(),
        mirror: z.boolean().optional(),
        avoid: z.boolean().optional(),
        decoration: z.boolean().optional(),
        recolor: z.boolean().optional(),
        kit: key.optional().describe('auto, classic or a kit ID from list_library with kind=kits'),
        kitColors: z
          .boolean()
          .optional()
          .describe('Choose the kit palette instead of extracting a palette from the main illustration.'),
      }),
      async ({ assetId, from, ...patch }, signal) => {
        const current = store.project
        if (patch.kit && !['auto', 'classic', ...motifKits.map((k) => k.id)].includes(patch.kit))
          throw Error('没有这个装饰套装')
        const a = store.asset(assetId || store.mainImage(from)?.assetId || store.project.hero || 'lily')
        if (!a.image) throw Error('请指定角色或导入图片')
        const [image] = await Promise.all([loadImage(a.image), loadGuide(carById(current))])
        const colors = a.colors ?? sample(image)
        ensureCurrent(current, signal)
        store.layout(
          {
            ...store.project.settings,
            ...patch,
            edition: Object.keys(patch).length ? undefined : current.settings.edition,
          },
          a.id,
          from,
          colors,
        )
        return inspect()
      },
    ),
    tool(
      'set_vehicle',
      '切换车辆',
      'Switch the actual 3D car using an ID from itasha_list_library, keeping the current layout.',
      z.strictObject({ id: key }),
      async ({ id }, signal) => {
        if (!(await store.selectVehicle(id, signal))) throw Error('设计正在更改，请重新读取后再试')
        const car = carById(store.project)
        return {
          carId: id,
          readiness: modelReadiness(car),
          wheelCapabilities: wheelCapabilities(car),
          uvLayouts: layoutsFor(car),
          ...sourceUVInfo(car),
          ...(supportsTeslaUV(id) ? { teslaTemplate: defaultTeslaTemplate(id) } : {}),
        }
      },
    ),
    tool(
      'export_uv_template',
      '下载 UV 模板',
      'Download a PNG guide for the current paint mesh. studio uses separate left, right, top, front and rear islands. native uses unchanged model UVs, which may repeat. source (源 UV 重排) reorients and packs original islands on audited vehicles for independent lettering. Check uvLayouts first, then import with the exact same layout. tesla downloads the matching Paint Shop mask at its fixed 1024-pixel width without wireframe. Use import_asset with the same uvLayout to apply the edited image. By default the guide is empty. Use underlay=true with layout=studio and wire=false to transfer the currently applied textures and side opacities to one editable PNG without decals or lighting.',
      z.strictObject({
        layout: z.enum(uvLayouts).default('studio'),
        size: z
          .union([z.literal(1024), z.literal(2048), z.literal(4096), z.literal(8192)])
          .optional()
          .describe('Width. 1024 for Tesla only. Other templates support 2048, 4096 (default) and 8192.'),
        wire: z.boolean().default(false),
        underlay: z
          .boolean()
          .default(false)
          .describe(
            'Include both current underlays in an independent studio sheet. Studio only, no wireframe.',
          ),
      }),
      async ({ layout, size: requested, wire, underlay }, signal) => {
        const size = requested ?? (layout === 'tesla' ? 1024 : 4096)
        const current = store.project
        const engine = stage()
        if (!engine || drive.state.active) throw Error('请先结束当前操作，返回设计界面')
        checkSourceUV(carById(current), layout)
        if (underlay && (layout !== 'studio' || wire))
          throw Error('已有底图只能展开到 ItaStudio 模板，不能叠加网格')
        const blob = underlay
          ? await engine.uvUnderlay(current, size, signal)
          : await engine.uvTemplate(current, layout, size, wire, signal)
        ensureCurrent(current, signal)
        const filename = `ItaStudio-${current.carId}-${layout}-${underlay ? 'underlay' : wire ? 'wire' : 'mask'}-${size}.png`
        saveBlob(blob, filename)
        return {
          carId: current.carId,
          filename,
          layout,
          size,
          width: size,
          height: layout === 'tesla' ? teslaHeight(current.carId) : size,
          wire,
          underlay,
          bytes: blob.size,
        }
      },
    ),
    tool(
      'set_uv',
      '套用原车贴图',
      'Use a previously imported skin asset ID on the current vehicle. Matches the layout and vehicle from import_asset. Native layouts require usable original UV coordinates. Optional side=left or right changes only one half, preserving the opposite texture, opacity and UV layout. Pass null to remove the specified half or, without side, the entire active skin. All decals remain above the skin.',
      z.strictObject({
        assetId: key.nullable(),
        opacity: pct.optional(),
        side: z.enum(['left', 'right']).optional(),
      }),
      ({ assetId, opacity, side }) => ({ skin: store.setSkin(assetId ?? undefined, opacity, side) }),
    ),
    tool(
      'set_paint',
      '设置车漆',
      'Set the paint base, racing graphic primary and accent colors, line color, finish, clearcoat and metalness. Colors must be #RRGGBB.',
      z.strictObject({
        base: hexColor.optional(),
        primary: hexColor.optional(),
        accent: hexColor.optional(),
        line: hexColor.optional(),
        finish: z.enum(finishes).optional(),
        paintEffect: z
          .enum(paintEffects)
          .optional()
          .describe('Independent material effect. none keeps the standard paint.'),
        coat: pct.optional(),
        metal: pct.optional(),
      }),
      (patch) => {
        store.paint(patch)
        return store.project.paint
      },
    ),
    tool(
      'set_wheels',
      '设置轮毂',
      'Change the rims on built-in or calibrated GLB vehicles. Inspect wheelCapabilities first. When only color is supported, leave the style as stock. Supply any subset of style, color and finish. Omitted values are preserved. A null color restores the material color. Use reset by itself for the stock wheels. Set focus to inspect the front wheel. One undo step.',
      z.strictObject({
        style: z.enum(wheelStyles).optional(),
        finish: z.enum(wheelFinishes).optional(),
        color: hexColor.nullable().optional(),
        reset: z.boolean().optional(),
        focus: z.boolean().optional(),
      }),
      async ({ style, finish, color, reset, focus }, signal) => {
        const engine = stage()
        if (reset && (style || finish || color !== undefined)) throw Error('恢复原厂时请勿同时设置轮毂参数')
        if (store.drafting || engine?.isExporting) throw Error('请等待当前操作完成')
        const car = carById(store.project),
          cap = wheelCapabilities(car)
        if (focus && (!engine || drive.state.active || !cap.animate))
          throw Error(cap.reason || '请先返回设计界面')
        const before = compatibleWheels(car, store.project.wheels)
        if (reset) store.setWheels()
        else if (style || finish || color !== undefined)
          store.setWheels({
            style: style ?? before?.style ?? 'stock',
            finish: finish ?? before?.finish ?? 'satin',
            color: color === undefined ? before?.color : color?.toLowerCase(),
          })
        const current = store.project
        if (focus && engine) {
          await engine.settled(current, signal)
          ensureCurrent(current, signal)
          engine.focusWheel()
          await engine.settled(current, signal)
          ensureCurrent(current, signal)
        }
        return {
          wheels: compatibleWheels(car, current.wheels) ?? { style: 'stock', finish: 'satin' },
          wheelCapabilities: cap,
          camera: engine?.cameraState,
        }
      },
    ),
    tool(
      'set_rendering',
      '画质与性能',
      'Adjust local rendering quality. Presets low, adaptive, high and ultra. Clarity disables depth of field and motion blur. Road can follow the editor or use a separate tier. No project change. Settings last for this tab, unless persist is explicitly true. Set benchmark to start or stop a local WebGL scene measurement. Read graphics.benchmark in itasha_inspect_view to check its progress and measured tiers. Returns actual buffer sizes when an editor frame is available.',
      z.strictObject({
        quality: z.enum(qualities).optional(),
        clarity: z.boolean().optional(),
        road: z.enum(['follow', ...qualities]).optional(),
        persist: z.boolean().optional(),
        benchmark: z.enum(['start', 'stop']).optional(),
        monitor: z
          .boolean()
          .optional()
          .describe(
            'Opt into local frame and input timing for this session. Read graphics.performance in inspect_view.',
          ),
      }),
      async ({ persist, benchmark, monitor, ...patch }, signal) => {
        const engine = stage()
        if (engine?.isExporting || store.drafting) throw Error('请等待当前操作完成')
        if (benchmark && (drive.state.active || !engine || engine.software))
          throw Error('请在 WebGL 设计场景中测速')
        if (Object.keys(patch).length) graphics.set(patch, persist === true)
        if (monitor !== undefined) engine?.perf.setEnabled(monitor)
        if (drive.state.active) {
          const options: Partial<typeof drive.state> = {}
          if (patch.road !== undefined || (patch.quality && graphics.snapshot().road === 'follow'))
            options.quality = graphics.forRoad()
          if (patch.clarity !== undefined) options.clarity = patch.clarity
          if (Object.keys(options).length) drive.change(options)
        } else if (engine) await engine.settled(store.project, signal)
        if (benchmark && engine && !engine.runBenchmark(benchmark)) throw Error('请等待当前操作完成')
        return { ...graphics.snapshot(), frame: engine?.graphicsInfo(), drive: drive.summary() }
      },
    ),
    tool(
      'export_photo',
      '导出渲染照片',
      'Render a clean photo of the editor camera. Use check to calculate dimensions without rendering. Download saves the image in the browser, returning only metadata. No files or image data are sent to a server. End the test drive before requesting a download.',
      photoOptions,
      async (args, signal) => {
        const plan = photoPlan(args)
        if (args.action === 'check') return { ...plan, downloadRequested: false }
        const engine = stage(),
          original = store.project
        if (
          !engine ||
          drive.state.active ||
          store.state.pendingVehicle ||
          store.drafting ||
          engine.isExporting
        )
          throw Error('请先返回设计界面并等待车辆就绪')
        await engine.settled(original, signal)
        ensureCurrent(original, signal)
        if (drive.state.active) throw Error('请先返回设计界面并等待车辆就绪')
        const blob = await engine.snapshot(
          plan.width,
          plan.height,
          'image/' + plan.format,
          undefined,
          plan.samples,
          signal,
        )
        ensureCurrent(original, signal)
        if (blob.type !== 'image/' + plan.format) throw Error('当前浏览器不支持该图片格式')
        saveBlob(blob, plan.filename)
        return { ...plan, bytes: blob.size, downloadRequested: true }
      },
    ),
    tool(
      'export_tesla_wrap',
      '合成 Tesla 车衣',
      'Compose visible body layers and paint into one Tesla Paint Shop PNG. Use check to validate the export without a download. png and usb request a local browser download (ZIP contains Wraps/). Optionally use a matching previously imported PNG as a Tesla template underlay. For matching trims, includes the current UV skins with independent side opacities unless a manual underlay is supplied. Studio and original GLB UV skins are reprojected approximately. Wheels and lighting are excluded. Returns metadata only.',
      z.strictObject({
        templateId: z
          .enum(teslaTemplates.map((t) => t.id))
          .optional()
          .describe(
            'Defaults to the matching template, or model3 for unsupported vehicle IDs. Confirm the year and trim.',
          ),
        name: z.string().trim().min(1).max(100).optional(),
        format: z.enum(['check', 'png', 'usb']),
        baseAssetId: key
          .optional()
          .describe('PNG in the current uploads library with a matching Tesla UV layout.'),
      }),
      async ({ templateId, name, format, baseAssetId }, signal) => {
        const current = store.project
        ensureCurrent(current, signal)
        const template = templateId ?? defaultTeslaTemplate(current.carId)
        const base = baseAssetId ? current.uploads.find((a) => a.id === baseAssetId) : undefined
        if (baseAssetId && !base?.image.startsWith('data:image/png;base64,'))
          throw Error('请选择已导入的 PNG 车衣底图')
        const underlay = base ? await assetFile({ dataUrl: base.image }, signal) : undefined
        const { composeTeslaFile, describeTeslaFile, teslaDownload, defaultWrapName } =
          await import('./teslaExport')
        const file = await composeTeslaFile(current, template, signal, underlay, stage())
        ensureCurrent(current, signal)
        const info = describeTeslaFile(file, name ?? defaultWrapName(current, template))
        if (format === 'check') return { ...info, format, downloadRequested: false }
        const output = await teslaDownload(file, info.filename, format)
        ensureCurrent(current, signal)
        saveBlob(output.blob, output.filename)
        return {
          ...info,
          format,
          downloadRequested: true,
          downloadName: output.filename,
          downloadBytes: output.blob.size,
        }
      },
    ),
    tool(
      'set_scene',
      '设置环境',
      'Choose a built-in 3D environment, time and lighting. Studio, garage and showroom are dry indoors. On roads set roadPosition (metres along the loop) and roadLane (lateral metres). Switching scenes applies their defaults before explicit overrides.',
      z.strictObject({
        scene: key.optional(),
        setting: z.enum(['model']).optional(),
        studio: studioRig,
        ...captureSettings,
        time: z.enum(daylight).optional(),
        roadPosition: z.number().min(0).max(384).optional(),
        roadLane: z.number().min(-5.6).max(5.6).optional(),
        weather: z.enum(weathers).optional(),
        backgroundBlur: pct.optional(),
        wetness: pct.optional(),
        intensity: z.number().min(0.1).max(2).optional(),
        exposure: z.number().min(-2).max(2).optional(),
        lights: z.boolean().optional(),
      }),
      (patch) => {
        store.environment(patch)
        return store.project.scene
      },
    ),
    tool(
      'inspect_view',
      '检查渲染与落点',
      'Check the current rendered frame and camera. Pass point or points (up to 48) normalized to the canvas, with (0,0) top left. Each hit returns a paintable face, placement coordinates and editable layer ID. includeLayers adds IDs top to bottom including locked artwork. Text uses its layout rectangle. No pixels or files leave the page.',
      z.strictObject({
        point: screenPoint.optional(),
        points: z.array(screenPoint).min(1).max(48).optional(),
        includeLayers: z.boolean().optional(),
      }),
      async ({ point, points, includeLayers }, signal) => {
        const engine = stage()
        if (!engine) throw Error('渲染器尚未就绪')
        const project = store.project
        await engine.settled(project, signal)
        ensureCurrent(project, signal)
        const { left, top, width, height } = engine.canvas.getBoundingClientRect()
        const trace = (pt: z.infer<typeof screenPoint>) => {
          const hit = engine.pick(left + width * pt.x, top + height * pt.y)
          const layers = includeLayers && hit ? [...hitLayers(project, hit, true)] : undefined
          const layer = layers ? layers.find((l) => !l.locked) : hit ? locateLayer(project, hit) : undefined
          return { hit, layerId: layer?.id ?? null, layerIds: layers?.map((l) => l.id) }
        }
        return {
          carId: project.carId,
          canvas: { left, top, width, height },
          renderer: engine.software ? 'wasm' : 'webgl2',
          graphics: engine.graphicsInfo(),
          camera: engine.cameraState,
          ...(point ? trace(point) : { layerId: null }),
          samples: points?.map((point) => ({ point, ...trace(point) })),
        }
      },
      true,
    ),
    tool(
      'focus_layer',
      '放大查看图层',
      'Center the camera on a layer, using the original image focal point if present. Set subject to false to fit the whole layer instead. Use set_camera with view free to reset.',
      z.strictObject({ id: key, subject: z.boolean().optional() }),
      ({ id, subject }) => {
        const engine = stage()
        if (!engine) throw Error('渲染器尚未就绪')
        const l = store.layer(id)
        const camera = engine.focusLayer(l, subject)
        store.select(id)
        return camera
      },
    ),
    tool(
      'set_camera',
      '调整视角',
      'Inspect the livery from a preset view or set precise camera azimuth/elevation in degrees. Zoom 1 is 100%. Pan offsets are fractions of the workspace, increasing right and down. Preview hides floating controls.',
      z.strictObject({
        view: z.enum(views).optional(),
        azimuth: z.number().min(-360).max(360).optional(),
        elevation: z.number().min(-3).max(90).optional(),
        zoom: z.number().min(0.42).max(5).optional(),
        panX: z.number().min(-2.5).max(2.5).optional(),
        panY: z.number().min(-2.5).max(2.5).optional(),
        preview: z.boolean().optional(),
      }),
      (a) => {
        const engine = stage()
        if (!engine) throw Error('渲染器尚未就绪')
        engine.stop()
        if (a.view) {
          store.face(viewFace(a.view))
          engine.go(a.view, false)
        }
        const state: Partial<CameraState> = {}
        if (a.azimuth != null) {
          state.angle = (a.azimuth * Math.PI) / 180
          state.view = 'free'
        }
        if (a.elevation != null) {
          state.pitch = (a.elevation * Math.PI) / 180
          state.view = 'free'
        }
        if (a.zoom != null) state.zoom = a.zoom
        if (a.panX != null) state.panX = a.panX
        if (a.panY != null) state.panY = a.panY
        if (a.preview !== undefined) store.ui({ preview: a.preview })
        engine.setCamera(state)
        return engine.cameraState
      },
    ),
    tool(
      'history',
      '撤销或重做',
      'Undo or redo one manual or agent edit on the shared project history.',
      z.strictObject({ action: z.enum(['undo', 'redo']) }),
      (a) => {
        if (!store[a.action]()) throw Error('没有可用的历史记录')
        return inspect()
      },
    ),
  ]
}
type Context = {
  registerTool?: (def: ToolDefinition, options?: { signal: AbortSignal }) => void | Promise<void>
  unregisterTool?: (name: string) => void
  provideContext?: (input: { tools: ToolDefinition[] }) => void
}
export async function connectMCP(
  store: Studio,
  stage: () => Stage | undefined,
  active: () => boolean = () => true,
) {
  const tools = toolsFor(store, stage)
  const registration = new AbortController()
  const signal = registration.signal
  const legacy = (navigator as Navigator & { modelContext?: Context }).modelContext
  const native = !!document.modelContext?.registerTool
  if (!native && window.isSecureContext) await import('@w3c/webmcp-polyfill/auto')
  const current = document.modelContext as unknown as Context | undefined
  const modes: string[] = []
  const cleanup: (() => void)[] = []
  async function register(ctx: Context, compat = false) {
    const defs = tools.map((tool) => ({
      ...tool,
      execute: async (args: unknown, opts?: { signal?: AbortSignal }) => {
        if (signal.aborted || !active()) {
          const error = JSON.stringify({ ok: false, error: '当前为只读预览' })
          return compat ? { content: [{ type: 'text', text: error }], isError: true } : JSON.parse(error)
        }
        const result =
          stage()?.isExporting && !tool.annotations.readOnlyHint
            ? { ok: false, error: '正在导出照片，请稍后重试' }
            : store.drafting && !tool.annotations.readOnlyHint
              ? { ok: false, error: '用户正在拖动，请稍后重试' }
              : ((await tool.execute(args, {
                  signal: opts?.signal ? AbortSignal.any([signal, opts.signal]) : signal,
                })) as { ok: boolean })
        signal.throwIfAborted()
        if (!active()) throw new DOMException('Read-only view', 'AbortError')
        if (result.ok && !tool.annotations.readOnlyHint) store.notify('Agent · ' + tool.title)
        if (compat)
          return { content: [{ type: 'text', text: JSON.stringify(result) }], isError: !result.ok }
        return result
      },
    }))
    if (ctx.registerTool) {
      await Promise.all(defs.map((d) => ctx.registerTool!(d, { signal })))
      if (ctx.unregisterTool)
        cleanup.push(() => {
          for (const d of defs)
            try {
              ctx.unregisterTool?.(d.name)
            } catch {
              /* already removed */
            }
        })
    } else if (ctx.provideContext) {
      ctx.provideContext({ tools: defs })
      cleanup.push(() => ctx.provideContext?.({ tools: [] }))
    } else throw Error('missing WebMCP context')
  }
  if (current) {
    try {
      await register(current)
      modes.push(native ? '浏览器原生' : 'WebMCP 兼容模式')
    } catch (e) {
      console.warn('WebMCP document', e)
    }
  }
  if (legacy && legacy !== current) {
    try {
      await register(legacy, true)
      modes.push('Navigator')
    } catch (e) {
      if (!modes.length) console.warn('WebMCP navigator', e)
    }
  }
  store.ui({ mcp: modes.length ? modes.join(' / ') : '不可用，请使用 HTTPS 或 localhost' })
  return () => {
    registration.abort()
    cleanup.forEach((fn) => fn())
  }
}
