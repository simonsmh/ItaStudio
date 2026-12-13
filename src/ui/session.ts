import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { studio } from '../studio/store'
import { readProject } from '../studio/files'
import { loadImage } from '../engine/print'
import { loadGuide } from '../engine/guides'
import { sample } from '../studio/colors'
import {
  viewFace,
  type CameraState,
  type Asset,
  type Face,
  type Panel,
  type Settings,
  type View,
} from '../studio/types'
import type { Stage } from '../engine/stage'
import { heroes, assetById, carById } from '../data/library'

export const useStudio = () => useSyncExternalStore(studio.subscribe, studio.snapshot)
export const viewport: { stage?: Stage; space: boolean; cancel?: () => void; pendingGLB?: File } = {
  space: false,
}
export const panels: Record<Panel, string> = {
  library: '素材库',
  layers: '图层',
  text: '文字',
  paint: '车漆',
  scene: '场景',
  vehicles: '车型库',
  auto: '智能布局',
  agent: 'WebMCP',
  credits: '素材与授权',
  help: '操作指南',
}
export function openPanel(panel: Panel | null, toggle = false) {
  studio.ui({ panel: toggle && studio.state.panel === panel ? null : panel, preview: false })
}
export function go(view: View) {
  studio.face(viewFace(view))
  viewport.stage?.go(view)
}
export function restoreCamera(camera?: CameraState) {
  if (!camera) {
    go('free')
    return
  }
  studio.face(viewFace(camera.view))
  viewport.stage?.stop()
  viewport.stage?.setCamera(camera)
}
export async function openProjectFile(file: File) {
  const { camera, migrationNotice, ...project } = await readProject(file)
  studio.replace(project)
  restoreCamera(camera)
  studio.notify(migrationNotice || '工程已打开')
}
export function preserveFace(face: Face) {
  studio.face(face)
  if (viewport.stage?.cameraState.view !== face) viewport.stage?.go(face)
}
export function safe<T>(fn: () => T) {
  try {
    return fn()
  } catch (e) {
    studio.warn(e)
  }
}
export async function run<T>(fn: () => Promise<T>) {
  try {
    return await fn()
  } catch (e) {
    studio.warn(e)
  }
}
export function useOutside<T extends HTMLElement>(active: boolean, onClose: () => void) {
  const el = useRef<T>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!active) return
    const outside = (e: PointerEvent) => {
      if (!el.current?.contains(e.target as Node)) close.current()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        close.current()
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', esc, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', esc, true)
    }
  }, [active])
  return el
}
export function useMedia(query: string) {
  const [value, set] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const change = () => set(m.matches)
    m.addEventListener('change', change)
    return () => m.removeEventListener('change', change)
  }, [query])
  return value
}
export const compactQuery =
  '(max-width: 559px), (max-width: 740px) and (min-height: 566px), (max-aspect-ratio: 9/10)'
export const movable = (e: React.PointerEvent | PointerEvent) => e.button === 0
export const assetMime = 'application/x-itastudio-asset'
export const layerMime = 'application/x-itastudio-layer'
const samples = new Map<string, string[]>()
export async function colorsFor(a: Asset) {
  if (a.colors) return a.colors
  if (samples.has(a.id)) return samples.get(a.id)!
  const result = sample(await loadImage(a.image))
  samples.set(a.id, result)
  return result
}
export function activeHero() {
  const { project, selected } = studio
  const choice = assetById(selected?.assetId || '', project)
  return choice && (choice.type === 'custom' || choice.type === 'hero')
    ? choice
    : assetById(studio.mainImage()?.assetId || project.hero, project) || heroes[0]
}
export async function autoLayout(
  settings: Settings,
  hero = activeHero(),
  side = studio.state.face === 'right' ? 'right' : 'left',
) {
  const before = studio.project
  const [colors] = await Promise.all([colorsFor(hero), loadImage(hero.image), loadGuide(carById(before))])
  if (studio.project !== before || studio.drafting) throw Error('设计已修改，请重新应用布局')
  studio.layout(settings, hero.id, side as Face, colors)
  if (studio.state.face !== 'left' && studio.state.face !== 'right') go(side as Face)
}
export async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    studio.notify('已复制到剪贴板')
  } catch {
    studio.notify('请选中文字后手动复制', true)
  }
}
export const saveLocal = async () => {
  await studio.persist()
  if (studio.state.saveConflict) {
    if (!studio.state.dialog) studio.ui({ dialog: 'versions' })
    studio.notify('另一标签页已保存新草稿。本页自动保存已暂停，请另存版本', true)
  } else if (studio.state.save === 'saved') studio.notify('已保存到此浏览器')
  else studio.notify('浏览器存储不可用，请下载工程文件', true)
}
