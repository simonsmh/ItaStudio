import { z } from 'zod'
import { inspectArtwork } from './inspection'
import { zonesOn } from './zones'
import { loadGuide, planningGuide, seams, guideDepth } from '../engine/guides'
import { carById, cars, heroes, patterns, stickers, supportsSkin } from '../data/library'
import { allScenes } from '../data/scenes'
import {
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
import { safeAnchor } from './layout'
import { loadImage, locateLayer } from '../engine/print'
import type { Stage } from '../engine/stage'
const key = z.string().min(1).max(100)
const pct = z.number().min(0).max(1)
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const face = z.enum(faces)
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
const letters = {
  font: z.enum(['race', 'sans', 'serif', 'narrow']).optional(),
  color: hexColor.optional(),
  stroke: hexColor.optional(),
  outline: z.number().min(0).max(18).optional(),
  spacing: z.number().min(-6).max(24).optional(),
}
const editSchema = z.strictObject({
  id: key,
  face: face.optional(),
  x: z.number().min(-1).max(2).optional(),
  y: z.number().min(-2).max(3).optional(),
  ...shape,
  ...letters,
  text: z.string().trim().min(1).max(96).optional(),
  subtitle: z.string().max(60).optional(),
  name: key.optional(),
  visible: z.boolean().optional(),
  locked: z.boolean().optional(),
})
const assetInfo = ({ id, name, game, type, width, height, label, colors, focus }: Asset) => ({
  id,
  name,
  game,
  type,
  width,
  height,
  label,
  colors,
  focus,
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
function tool<S extends z.ZodObject>(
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
    return {
      name: p.name,
      carId: p.carId,
      mainAsset: store.mainImage()?.assetId || p.hero,
      paint: p.paint,
      scene: p.scene,
      activeFace: store.state.face,
      selected: store.state.selection,
      layout: p.settings,
      skin: p.skin,
      customFocus: p.focuses || [],
      protectedAreas: zonesOn(p),
      layers: p.layers.map(plain),
      canUndo: store.state.canUndo,
      canRedo: store.state.canRedo,
      camera: stage()?.cameraState,
      units:
        '图层按从底到顶排序。x、y 是所在面的相对中心，左上角为 0,0，右下角为 1,1。width 是占该面宽度的比例，rotation 为顺时针角度。图层只覆盖可绘制的钣金。',
    }
  }
  const applyEdit = ({ id, ...patch }: z.infer<typeof editSchema>) => {
    if (patch.text !== undefined && store.layer(id).kind !== 'text') throw Error('只有文字层可以修改文本')
    if (!Object.keys(patch).length) throw Error('请指定需要修改的属性')
    return store.update(id, patch)
  }
  return [
    tool(
      'get_design',
      '读取设计',
      'Inspect the current vehicle, visible camera, paint, weather and all layer IDs. Use before editing. Returns object metadata without user file contents.',
      z.strictObject({}),
      inspect,
      true,
    ),
    tool(
      'list_library',
      '查找素材与车型',
      'List supported cars, scenes and graphic asset IDs. Search by Chinese name, game, label or ID, for example 莉莉 or lily.',
      z.strictObject({
        query: z.string().max(80).optional(),
        kind: z.enum(['cars', 'scenes', 'assets', 'all']).optional(),
      }),
      ({ query, kind }) => {
        const q = query?.trim().toLowerCase() || ''
        const match = (item: object) =>
          Object.values(item).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))
        const all = !kind || kind === 'all'
        return {
          cars:
            all || kind === 'cars'
              ? [...cars, ...store.project.cars]
                  .map((c) => ({
                    id: c.id,
                    make: c.make,
                    model: c.model,
                    series: c.series,
                    nativeUV: supportsSkin(c),
                  }))
                  .filter(match)
              : undefined,
          scenes:
            all || kind === 'scenes'
              ? allScenes(store.project)
                  .map(({ id, name }) => ({ id, name }))
                  .filter(match)
              : undefined,
          assets:
            all || kind === 'assets'
              ? [...heroes, ...stickers, ...patterns, ...store.project.uploads]
                  .map((a) => assetInfo(store.asset(a.id)))
                  .filter(match)
              : undefined,
        }
      },
      true,
    ),
    tool(
      'get_surface',
      '查询可贴区域',
      'Read measured horizontal paintable intervals in normalized coordinates on a car face, excluding glass, wheels and trim. Supply x,y together to suggest a position. A measured guide is available on supported models after loading. Seams are inferred from depth valleys.',
      z.strictObject({
        face,
        x: pct.optional(),
        y: pct.optional(),
        width: z.number().min(0.005).max(1).optional(),
        ratio: z.number().min(0.05).max(12).optional(),
      }),
      async ({ face, x, y, width, ratio }) => {
        const project = store.project
        const car = carById(project)
        await loadGuide(car)
        const map = planningGuide(car.id, face, project.zones)
        const p = { face, x: x ?? 0.5, y: y ?? 0.5 }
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
          nativeUV: supportsSkin(car),
          intervals,
          atPoint: map && x !== undefined && y !== undefined ? guideDepth(map, x, y) > 0 : undefined,
          suggested: safeAnchor(car.id, p, width, ratio, project.zones),
          protectedAreas: zonesOn(project, face),
          note: '水平区间由模型投影采样。范围外仍可放置图层，实际只在车身材质上显现。',
        }
      },
      true,
    ),
    tool(
      'check_layout',
      '校对图层与投影',
      'Check image placement and text for possible panel clipping or door gaps. Returns estimated projected dimensions in mm, effective PPI and focus coverage. These estimates are not a cutting template.',
      z.strictObject({ face: face.optional() }),
      async ({ face }) => {
        await loadGuide(carById(store.project))
        return inspectArtwork(store.project, face)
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
      'Read dominant colors of a character or imported image. Returns three paint profiles each for contrast and analogous colors. Each profile can be used with set_paint. No changes are made.',
      z.strictObject({ assetId: key.optional(), source: hexColor.optional() }),
      async ({ assetId, source }, signal) => {
        const a = store.asset(assetId || store.mainImage()?.assetId || store.project.hero || 'lily')
        if (!a.image) throw Error('请指定一张包含颜色的图片')
        const colors = a.colors ?? sample(await loadImage(a.image))
        signal?.throwIfAborted()
        const hue = source || colors[0]
        return {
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
      'place_asset',
      '放置图案',
      'Add a built-in illustration, sticker, pattern or previously imported image at a point on a paintable face. Width is a fraction of that face. The center of each door is near y=0.5.',
      z.strictObject({ assetId: key, face, ...position, ...shape }),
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
      'Move, resize, rotate, recolor, hide or lock a layer by its ID. Provide only changed fields. Unlock a locked layer in a separate step.',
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
      'mirror_side',
      '复制或镜像两侧',
      'Copy layers from the left or right side to the opposite side. Default: mirror the graphics, keep text legible and append to the target. Set replace to replace unlocked target layers. Optionally copy only one layer.',
      z.strictObject({
        from: z.enum(['left', 'right']),
        mirror: z.boolean().optional(),
        replace: z.boolean().optional(),
        layerId: key.optional(),
        readableText: z.boolean().optional(),
      }),
      (a) =>
        store.copySide(a.from, a.mirror ?? true, a.replace ?? false, a.layerId, a.readableText ?? true),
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
      }),
      async ({ assetId, from, ...patch }, signal) => {
        const current = store.project
        const a = store.asset(assetId || store.mainImage(from)?.assetId || store.project.hero || 'lily')
        if (!a.image) throw Error('请指定角色或导入图片')
        const [image] = await Promise.all([loadImage(a.image), loadGuide(carById(current))])
        const colors = a.colors ?? sample(image)
        ensureCurrent(current, signal)
        store.layout({ ...store.project.settings, ...patch }, a.id, from, colors)
        return inspect()
      },
    ),
    tool(
      'set_vehicle',
      '切换车辆',
      'Switch the actual 3D car using an ID from itasha_list_library, keeping the current layout.',
      z.strictObject({ id: key }),
      async ({ id }, signal) => {
        const current = store.project
        const car = [...cars, ...current.cars].find((c) => c.id === id)
        if (car) await loadGuide(car)
        ensureCurrent(current, signal)
        store.vehicle(id)
        return { carId: id }
      },
    ),
    tool(
      'set_uv',
      '套用原车贴图',
      'Use a previously imported skin asset ID on the current vehicle. Requires usable native UV coordinates. Pass null to remove the active skin. All decals remain above the skin.',
      z.strictObject({ assetId: key.nullable(), opacity: pct.optional() }),
      ({ assetId, opacity }) => ({ skin: store.setSkin(assetId ?? undefined, opacity) }),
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
        coat: pct.optional(),
        metal: pct.optional(),
      }),
      (patch) => {
        store.paint(patch)
        return store.project.paint
      },
    ),
    tool(
      'set_scene',
      '设置环境',
      'Change the scene ID and weather, lighting, exposure, road wetness or headlights. For panoramic scenes, rotation is in degrees and cameraHeight in meters. Selecting a new scene loads its defaults before explicit overrides.',
      z.strictObject({
        scene: key.optional(),
        weather: z.enum(weathers).optional(),
        rotation: z.number().min(-180).max(180).optional(),
        backgroundBlur: pct.optional(),
        cameraHeight: z.number().min(0.6).max(4).optional(),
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
      'Check the current rendered frame and camera. Optionally pass a point normalized to the canvas (0,0 top left). Raycast returns its paintable face, normalized placement coordinates, and editable layer ID. No pixels or files leave the page.',
      z.strictObject({ point: z.strictObject({ x: pct, y: pct }).optional() }),
      async ({ point }, signal) => {
        const engine = stage()
        if (!engine) throw Error('渲染器尚未就绪')
        const project = store.project
        await engine.settled(project, signal)
        ensureCurrent(project, signal)
        const { left, top, width, height } = engine.canvas.getBoundingClientRect()
        const hit = point ? engine.pick(left + width * point.x, top + height * point.y) : undefined
        const layer = hit ? locateLayer(project, hit) : undefined
        return {
          carId: project.carId,
          canvas: { left, top, width, height },
          renderer: engine.software ? 'wasm' : 'webgl2',
          camera: engine.cameraState,
          hit,
          layerId: layer?.id ?? null,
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
export async function connectMCP(store: Studio, stage: () => Stage | undefined) {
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
        const result =
          stage()?.isExporting && !tool.annotations.readOnlyHint
            ? { ok: false, error: '正在导出照片，请稍后重试' }
            : store.drafting && !tool.annotations.readOnlyHint
              ? { ok: false, error: '用户正在拖动，请稍后重试' }
              : ((await tool.execute(args, opts)) as { ok: boolean })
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
    } else if (ctx.provideContext) ctx.provideContext({ tools: defs })
    else throw Error('missing WebMCP context')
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
