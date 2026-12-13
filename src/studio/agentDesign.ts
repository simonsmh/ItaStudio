import { z } from 'zod'
import { assetById, carById } from '../data/library'
import { loadGuide, guideCanvas, clipToPaint } from '../engine/guides'
import { loadPrintAssets, renderPrint } from '../engine/print'
import { suggestAssetFocus, subjectBounds } from './subject'
import { drive } from './drive'
import { readData } from './files'
import { faces, printRatios, uid, type Project } from './types'
import { waitForShared } from './waitForShared'
import type { Stage } from '../engine/stage'
import type { ConceptPlan } from './proposals'
import type { Studio } from './store'
import type { tool as defineTool } from './webmcp'

const key = z.string().min(1).max(100)
const currentError = '设计正在更改，请重新读取后再试'
const permissionError = '请先在「Agent 控制」中开启预览图授权'
const selectionError = '提案已失效，请重新生成整车提案'
function current(store: Studio, p: Project, signal?: AbortSignal, revision = store.revision) {
  signal?.throwIfAborted()
  if (store.revision !== revision || store.project !== p || store.state.pendingVehicle || store.drafting)
    throw Error(currentError)
}
function editable(store: Studio) {
  if (store.state.dialog || drive.state.active) throw Error('请先返回设计界面并等待车辆就绪')
}
function defaultAsset(store: Studio) {
  const a = assetById(store.selected?.assetId ?? '', store.project)
  return a && (a.type === 'hero' || a.type === 'custom')
    ? a.id
    : (store.mainImage()?.assetId ?? store.project.hero)
}

// A tool can select a proposal, never set preview permission. Keep only the
// last batch, identified by the exact project revision used for measurement.
export function designTools(tool: typeof defineTool, store: Studio, stage: () => Stage | undefined) {
  let batch = new WeakMap<Project, { revision: number; ids: Map<string, ConceptPlan> }>()
  let planning = 0
  const getPlan = (id: string) => {
    const entry = batch.get(store.project)
    const plan = entry?.revision === store.revision ? entry.ids.get(id) : undefined
    if (!plan) throw Error(selectionError)
    return plan
  }
  return [
    tool(
      'plan_concepts',
      '生成整车提案',
      'Compare circuit, gallery and asymmetric wraps for the current car. Optional assetId must be a character or uploaded image. The default uses the selected portrait, then the current main art. Read-only. Returns scores, paint, warnings and temporary proposal IDs. No images are sent. Use apply_concept with a returned proposalId before editing the project.',
      z.strictObject({ assetId: key.optional(), from: z.enum(['left', 'right']).optional() }),
      async (
        { assetId = defaultAsset(store), from = store.state.face === 'right' ? 'right' : 'left' },
        signal,
      ) => {
        const source = store.project,
          revision = store.revision,
          request = ++planning
        current(store, source, signal)
        const { planConcepts } = await import('./proposals')
        const plans = await planConcepts(source, assetId, from, signal)
        current(store, source, signal, revision)
        if (request !== planning) throw Error(selectionError)
        const ids = new Map(plans.map((plan) => [uid(), plan]))
        batch = new WeakMap([[source, { revision, ids }]])
        const proposals = Array.from(ids, ([proposalId, { project, ...summary }]) => ({
          ...summary,
          proposalId,
          paint: project.paint,
          wheels: project.wheels,
          layersByFace: Object.fromEntries(
            faces.map((f) => [f, project.layers.filter((l) => l.face === f && l.visible).length]),
          ),
        }))
        return { carId: source.carId, assetId, from, proposals }
      },
      true,
    ),
    tool(
      'apply_concept',
      '应用整车提案',
      'Apply one proposal returned by the latest plan_concepts for this unchanged project. Keeps locked, grouped, hand-adjusted and manually added layers. One undo step. Never guesses a new plan when the ID is stale.',
      z.strictObject({ proposalId: key }),
      ({ proposalId }, signal) => {
        const source = store.project
        current(store, source, signal)
        editable(store)
        const plan = getPlan(proposalId)
        store.change(plan.project, null)
        batch.delete(source)
        return {
          id: plan.id,
          score: plan.score,
          carId: store.project.carId,
          layers: store.project.layers.length,
        }
      },
    ),
    tool(
      'review_composition',
      '检查整车构图',
      'Review the current design, or one uncommitted proposal, on six measured faces. Scores are 0–100 estimates for unlit artwork. Read the sampling mode and warnings. Each issue has a layerId and a normalized point on that face. Never edits the project or returns pixels.',
      z.strictObject({ proposalId: key.optional() }),
      async ({ proposalId }, signal) => {
        const source = store.project,
          revision = store.revision
        current(store, source, signal)
        const p = proposalId ? getPlan(proposalId).project : source
        const [{ prepareComposition }, { evaluateComposition }] = await Promise.all([
          import('./proposals'),
          import('./composition'),
        ])
        await prepareComposition(p, signal)
        current(store, source, signal, revision)
        return { carId: source.carId, proposalId, ...evaluateComposition(p) }
      },
      true,
    ),
    tool(
      'improve_composition',
      '优化自动图层',
      'Estimate small position, size or contrast corrections to unlocked generated artwork. Preserves groups, manually edited and imported layers. Defaults to a dry run. Pass apply=true to accept an improvement as one undoable edit. Returns before/after scores and the changed layer IDs.',
      z.strictObject({ apply: z.boolean().default(false) }),
      async ({ apply }, signal) => {
        if (apply) editable(store)
        const p = store.project,
          revision = store.revision
        current(store, p, signal)
        const [{ prepareComposition }, { evaluateComposition, improveComposition }] = await Promise.all([
          import('./proposals'),
          import('./composition'),
        ])
        await prepareComposition(p, signal)
        current(store, p, signal, revision)
        if (apply) editable(store)
        const before = evaluateComposition(p),
          next = improveComposition(p)
        const changed = next.layers.filter((l, i) => l !== p.layers[i]).map((l) => l.id)
        const after = changed.length ? evaluateComposition(next) : before
        if (changed.length && apply) store.change({ layers: next.layers })
        return {
          applied: apply && !!changed.length,
          changed,
          before: before.score,
          after: after.score,
          warnings: after.warnings,
          details: after.details,
        }
      },
    ),
    tool(
      'suggest_focus',
      '建议人物焦点',
      'Read the stored focus and visible landmarks for a character, or estimate a subject region on the local thumbnail of an uploaded image. Coordinates are relative to the unflipped image. Only metadata is returned. Never changes the project. To accept a suggestion, call set_focus with assetId and focus: {x, y, width}.',
      z.strictObject({ assetId: key }),
      async ({ assetId }, signal) => {
        const p = store.project,
          a = assetById(assetId, p)
        if (!a || (a.type !== 'custom' && a.type !== 'hero')) throw Error('请选择人物主图或已导入的图片')
        const original = assetById(assetId)?.focus
        const suggested =
          a.type === 'custom'
            ? await waitForShared(suggestAssetFocus(a), signal)
            : original
              ? {
                  x: original[0],
                  y: original[1],
                  width: original[2],
                  method: 'catalog',
                  bounds: subjectBounds(a),
                }
              : undefined
        current(store, p, signal)
        return { assetId, focus: a.focus, eyes: a.eyes, suggested: suggested ?? null }
      },
      true,
    ),
    tool(
      'render_preview',
      '读取车身预览图',
      'Only after the user enables preview sharing in the Agent panel for five minutes. Returns a small dataUrl of the current vehicle only, never UI, original files or downloads. Omit face for a 16:9 JPEG from the 3D camera. With face, returns a masked flat PNG (base paint and decals without imported UV underlay) and optionally a proposalId for an uncommitted plan. No tool can grant access.',
      z.strictObject({
        face: z.enum(faces).optional(),
        proposalId: key.optional(),
        size: z.union([z.literal(480), z.literal(960)]).default(960),
      }),
      async ({ face, proposalId, size }, signal) => {
        const grant = store.agentPreviewAccess
        if (!grant) throw Error(permissionError)
        if (proposalId && !face) throw Error('预览未应用的提案时请选择车面')
        const source = store.project,
          revision = store.revision
        const engine = stage()
        const assertReady = () => {
          current(store, source, signal, revision)
          editable(store)
          if (store.agentPreviewAccess !== grant) throw Error(permissionError)
          if (!engine || stage() !== engine || engine.isExporting)
            throw Error('请先返回设计界面并等待车辆就绪')
        }
        assertReady()
        let width: number = size,
          height: number = Math.round((size * 9) / 16),
          dataUrl: string
        if (face) {
          const p = proposalId ? getPlan(proposalId).project : source
          const [guides] = await waitForShared(
            Promise.all([loadGuide(carById(p)), loadPrintAssets(p)]),
            signal,
          )
          assertReady()
          const guide = guides?.[face]
          if (!guide) throw Error('无法读取车身遮罩')
          const canvas = document.createElement('canvas')
          width = Math.round(size * Math.min(1, printRatios[face]))
          renderPrint(p, face, width, true, canvas)
          clipToPaint(canvas, guideCanvas(guide))
          height = canvas.height
          dataUrl = canvas.toDataURL('image/png')
          canvas.width = canvas.height = 0
        } else {
          await engine!.settled(source, signal)
          assertReady()
          const photo = await engine!.snapshot(width, height, 'image/jpeg', undefined, 1, signal)
          dataUrl = await readData(photo, signal)
        }
        assertReady()
        return {
          dataUrl,
          width,
          height,
          face,
          proposalId,
          carId: source.carId,
          format: face ? 'png' : 'jpeg',
          underlayIncluded: !face,
        }
      },
    ),
  ]
}
