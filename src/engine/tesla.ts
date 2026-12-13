import type { Project } from '../studio/types'

// Identifiers match Tesla's published directories. A recommendation does not
// imply firmware support, particularly for S/X projects using the older meshes.
export const teslaTemplates: readonly { id: string; name: string; carId?: string }[] = [
  { id: 'model3', name: 'Model 3 · 2017–2023', carId: 'model3' },
  { id: 'model3-2024-base', name: 'Model 3 · 2024+ 标准版 / 高级版' },
  { id: 'model3-2024-performance', name: 'Model 3 · 2024+ 高性能版' },
  { id: 'modely', name: 'Model Y · 2020–2024', carId: 'modely' },
  { id: 'modely-2025-base', name: 'Model Y · 2025+ 标准版' },
  { id: 'modely-2025-premium', name: 'Model Y · 2025+ 高级版' },
  { id: 'modely-2025-performance', name: 'Model Y · 2025+ 高性能版' },
  { id: 'modely-l', name: 'Model Y L' },
  { id: 'models-2021', name: 'Model S · 2021+', carId: 'models' },
  { id: 'models-2025-plaid', name: 'Model S · 2025+ Plaid' },
  { id: 'modelx-2021', name: 'Model X · 2021+', carId: 'modelx' },
  { id: 'cybertruck', name: 'Cybertruck' },
]

// Link only models with their own matching template. The historic S and X
// meshes remain usable as export suggestions, never as a claimed UV match.
// Several distinct meshes can use the same official Paint Shop layout.
// Always keep the project car ID for calibration, caching and saved skins.
export function paintShopId(carId: string) {
  return carId === 'model3-highland' ? 'model3-2024-base' : carId === 'models-plaid' ? 'models-2021' : carId
}
export const supportsTeslaUV = (carId: string) => teslaTemplates.some((t) => t.id === paintShopId(carId))
export const teslaHeight = (id: string) => (id === 'cybertruck' ? 768 : 1024)
export function checkTeslaUV(id: string, width: number, height: number) {
  if (!supportsTeslaUV(id)) throw Error('当前车型没有匹配的 Tesla Paint Shop 模板')
  if (width !== 1024 || height !== teslaHeight(id))
    throw Error(
      id === 'cybertruck' ? '请使用 1024 × 768 的 Tesla 车衣贴图' : '请使用 1024 × 1024 的 Tesla 车衣贴图',
    )
}

export function defaultTeslaTemplate(carId: string): string {
  return teslaTemplates.find((t) => t.carId === carId || t.id === paintShopId(carId))?.id ?? 'model3'
}

export type ProjectedUnderlay = Pick<ImageData, 'width' | 'height' | 'data'>

export async function renderTeslaWrap(
  project: Project,
  templateId: string,
  signal?: AbortSignal,
  base?: HTMLCanvasElement,
  projected?: ProjectedUnderlay,
): Promise<HTMLCanvasElement> {
  signal?.throwIfAborted()
  if (!teslaTemplates.some((t) => t.id === templateId)) throw Error('未知的 Tesla 车衣模板')
  const { renderAtlas } = await import('./teslaRenderer')
  return renderAtlas(project, templateId, signal, base, projected)
}
