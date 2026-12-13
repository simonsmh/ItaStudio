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

export function defaultTeslaTemplate(carId: string): string {
  return teslaTemplates.find((t) => t.carId === carId || t.id === carId)?.id ?? 'model3'
}

export async function renderTeslaWrap(
  project: Project,
  templateId: string,
  signal?: AbortSignal,
  base?: HTMLCanvasElement,
): Promise<HTMLCanvasElement> {
  signal?.throwIfAborted()
  if (!teslaTemplates.some((t) => t.id === templateId)) throw Error('未知的 Tesla 车衣模板')
  const { renderAtlas } = await import('./teslaRenderer')
  return renderAtlas(project, templateId, signal, base)
}
