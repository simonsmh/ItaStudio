import { assetById, carById } from '../data/library'
import { loadGuide } from '../engine/guides'
import { loadImage, loadPrintAssets } from '../engine/print'
import { sample } from './colors'
import { evaluateComposition, improveComposition } from './composition'
import { conceptIds, conceptNames, makeConcept, type ConceptId } from './concepts'
import type { Project, UVSide } from './types'
import { waitForShared } from './waitForShared'

export interface ConceptPlan {
  id: ConceptId
  name: string
  description: string
  project: Project
  score: number
  details: { placement: number; legibility: number; coverage: number }
  warnings: string[]
  issues: ReturnType<typeof evaluateComposition>['issues']
}

const descriptions: Record<ConceptId, string> = {
  circuit: '用对比色带连接前后翼子板，给主图和赛车号码留出独立位置。',
  gallery: '用邻近色和柔和珠光衬托主图，减少文字，保留车漆留白。',
  asymmetric: '一侧突出人物，另一侧重排文字与细节。两面分别构图，文字保持正读。',
}

export async function prepareComposition(p: Project, signal?: AbortSignal) {
  signal?.throwIfAborted()
  await waitForShared(Promise.all([loadGuide(carById(p)), loadPrintAssets(p)]), signal)
  signal?.throwIfAborted()
}

// Yield between plans. Even cached guides and decoded artwork can take a
// frame or more to sample. Never pin an aborted preview to the shared cache.
const yieldForPaint = async (signal?: AbortSignal) => {
  signal?.throwIfAborted()
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  signal?.throwIfAborted()
}
export async function planConcepts(
  p: Project,
  assetId: string,
  from: UVSide,
  signal?: AbortSignal,
): Promise<ConceptPlan[]> {
  signal?.throwIfAborted()
  const source = assetById(assetId, p)
  if (!source || (source.type !== 'hero' && source.type !== 'custom'))
    throw Error('请选择人物主图或已导入的图片')
  const [, portrait] = await waitForShared(
    Promise.all([loadGuide(carById(p)), loadImage(source.image)]),
    signal,
  )
  signal?.throwIfAborted()
  const asset = source.colors?.length ? source : { ...source, colors: sample(portrait) }
  const result: ConceptPlan[] = []
  for (const id of conceptIds) {
    await yieldForPaint(signal)
    const draft = makeConcept(p, asset, id, from)
    await waitForShared(loadPrintAssets(draft), signal)
    await yieldForPaint(signal)
    const project = improveComposition(draft)
    const { score, details, warnings, issues } = evaluateComposition(project)
    result.push({
      id,
      name: conceptNames[id],
      description: descriptions[id],
      project,
      score,
      details,
      warnings,
      issues,
    })
  }
  return result
}
