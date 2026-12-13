import { blocksFocus } from '../engine/openings'
import { carById, assetById } from '../data/library'
import { findGuide, planningGuide, seamScore, rangeCoverage } from '../engine/guides'
import { eyeRelief, focusBox, layerBounds } from './layout'
import type { Face, Project, Decal } from './types'

export const panelWidth: Record<Face, number> = {
  left: 1,
  right: 1,
  hood: 0.408,
  roof: 0.33,
  front: 0.426,
  rear: 0.426,
}
export function inspectLayer(p: Project, l: Decal, minimumPpi = 40) {
  const car = carById(p),
    a = assetById(l.assetId, p)
  const width = 1000 * car.length * panelWidth[l.face] * l.width
  const widthMm = Math.round(width)
  const heightMm = Math.round(width / l.ratio)
  const density = l.kind === 'image' && a ? (a.width * 25.4) / Math.max(1, width) : undefined
  const ppi = density == null ? undefined : Math.round(density)
  const faceMap = planningGuide(car.id, l.face, p.zones)
  const subject = !!a && (a.type === 'hero' || l.slot === 'main' || p.hero === l.assetId)
  const bounds = layerBounds(subject ? focusBox(a!, l) : l)
  const coverage = faceMap
    ? rangeCoverage(faceMap, bounds.x0, bounds.y0, bounds.x1 - bounds.x0, bounds.y1 - bounds.y0)
    : undefined
  const gap = seamScore(faceMap, bounds) > 0.15
  const relief = subject && faceMap && a?.eyes ? eyeRelief(faceMap, a, l) : undefined
  const obstruction = (subject || l.kind === 'text') && blocksFocus(faceMap, bounds, subject)
  const check = subject || l.kind === 'text' || (!l.generated && l.kind === 'image')
  const issues: string[] = []
  if (check && l.visible && l.opacity > 0) {
    if (coverage != null && coverage < 0.86) issues.push(subject ? '主图焦点可能被裁切' : '图案可能被裁切')
    if (obstruction) issues.push(subject ? '主图焦点可能被门把手或饰件遮挡' : '文字可能被门把手或饰件遮挡')
    if (!obstruction && relief !== undefined && relief >= 0.8) issues.push('眼部可能落在开孔或凹凸处')
    if (gap) issues.push(subject ? '主图焦点可能跨门缝' : '图案可能跨门缝')
  }
  return {
    layerId: l.id,
    name: l.name,
    face: l.face,
    visible: l.visible,
    subject,
    issues,
    covered: coverage == null ? undefined : Math.round(coverage * 1000) / 1000,
    eyeRisk: relief,
    obstruction: faceMap ? obstruction : undefined,
    focusCenter: subject ? [(bounds.x0 + bounds.x1) / 2, (bounds.y0 + bounds.y1) / 2] : undefined,
    seam: faceMap ? gap : undefined,
    projectedMm: [widthMm, heightMm],
    sourcePixels: l.kind === 'image' && a ? [a.width, a.height] : undefined,
    ppi,
    ppiExact: density,
    resolutionAdvice:
      l.visible && l.opacity > 0 && density != null && density < minimumPpi
        ? '放大后可能模糊，建议缩小图案或原位替换高清图'
        : undefined,
  }
}
export function inspectArtwork(p: Project, face?: Face, minimumPpi = 40) {
  const layers = p.layers
    .filter((l) => l.visible && l.opacity > 0 && (!face || l.face === face))
    .map((l) => inspectLayer(p, l, minimumPpi))
  const warnings = layers.filter((l) => l.issues.length > 0)
  return {
    vehicle: p.carId,
    measured: !!findGuide(p.carId),
    needReview: warnings.length,
    minimumPpi,
    lowResolution: layers.filter((l) => l.resolutionAdvice).length,
    layers,
    note: 'needReview 只统计裁切、接缝和车身饰件，低分辨率、字色与文字上层遮挡另外统计。主图按焦点区域、其他图层按外接框估算。门缝按模型深度推测，门把手等小饰件按车漆内的镂空估计。毫米和有效 PPI 仅指投影，未补偿曲面。请在导出前复核刻意出血和遮挡。',
  }
}
