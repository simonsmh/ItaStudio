import { z } from 'zod'
import type { Car, WheelSpec } from './types'

/** Fine adjustments are saved in millimetres and applied to both wheels of one axle. */
const mm = (n: number) => z.number().int().min(-n).max(n).optional()
const axle = z.strictObject({
  x: mm(12),
  y: mm(12),
  z: mm(14),
  radius: mm(12),
  bead: mm(12),
  depth: mm(12),
})
const adjustments = z.strictObject({
  disabled: z.boolean().optional(),
  front: axle.optional(),
  rear: axle.optional(),
})
export type WheelAdjustment = z.infer<typeof adjustments>
export type AxleAdjustment = z.infer<typeof axle>

const reasons = {
  approved: '已识别独立轮胎与轮辋，可换色和更换样式。',
  bead: '轮辋边界不够清晰，可调整原厂轮毂颜色和质感。',
  merged: '轮胎与轮辋无法可靠分离。路试时车轮会转动，保留原厂外观。',
  incomplete: '未找到四个完整轮胎，请检查模型是否包含独立车轮。',
  geometry: '车轮轮廓或左右位置不匹配，已保留原厂轮组。',
  body: '车轮和所选车身材质重叠，请检查钣金材质选择。',
  alignment: '车头方向与长轴不符，请检查朝向。',
  dimensions: '轮径或轮距超出可校准范围，请核对车长。',
  unsupported: '车轮包含骨骼、实例或动态网格，已保留原厂轮组。',
  limit: '模型过于复杂，已跳过自动轮轴识别。',
  off: '已关闭车轮适配，保留原厂轮组。',
  legacy: '该模型尚未校准轮轴。重新导入 GLB 可检测车轮。',
} as const
export type WheelReason = keyof typeof reasons
export function wheelReason(reason: WheelReason) {
  return reasons[reason]
}
const label = z.string().max(128)
const hub = z.strictObject({
  x: z.number().min(-10).max(10),
  y: z.number().min(0).max(4),
  z: z.number().min(-10).max(10),
  radius: z.number().positive().max(3),
  width: z.number().positive().max(3),
  yaw: z.number().min(-0.7).max(0.7),
  camber: z.number().min(-0.27).max(0.27),
  /** Bead radius and outboard lip depth in the hub's own frame. */
  bead: z.number().nonnegative().max(3),
  depth: z.number().min(-1).max(2),
})
export type WheelHub = z.infer<typeof hub>
export const wheelCalibrationSchema = z
  .strictObject({
    mode: z.enum(['locked', 'spin', 'color', 'styles']),
    reason: z.enum(Object.keys(reasons) as [WheelReason, ...WheelReason[]]),
    confidence: z.number().min(0).max(1),
    /** Front +Z, front −Z, rear +Z, rear −Z. Metres, nose towards −X. */
    hubs: z.array(hub).max(4),
    tyres: z.array(label).max(12),
    rims: z.array(label).max(12),
    adjustment: adjustments.optional(),
  })
  .refine((c) => {
    const expected = { styles: 'approved', color: 'bead', spin: 'merged' } as const
    if (c.mode === 'locked')
      return (
        !Object.values<string>(expected).includes(c.reason) && (c.hubs.length === 0 || c.hubs.length === 4)
      )
    if (
      c.reason !== expected[c.mode] ||
      c.adjustment?.disabled ||
      c.confidence < (c.mode === 'styles' ? 0.85 : 0.78) ||
      c.hubs.length !== 4 ||
      !c.tyres.length
    )
      return false
    if (c.mode !== 'spin' && !c.rims.length) return false
    return c.hubs.every(
      (h, i) =>
        (i < 2 ? -h.x : h.x) > 0 &&
        (i % 2 ? -h.z : h.z) > 0 &&
        h.radius >= 0.1 &&
        h.radius <= 1.2 &&
        Math.abs(h.y - h.radius) < 0.35 * h.radius &&
        h.width < h.radius * 1.45 &&
        (c.mode !== 'styles' || (h.bead > 0.4 * h.radius && h.bead < 0.96 * h.radius && h.depth > 0)),
    )
  })
export type WheelCalibration = z.infer<typeof wheelCalibrationSchema>

export function wheelCapabilities(car: Car) {
  if (!car.source) return { animate: true, color: true, styles: true, reason: '', confidence: 1 }
  const c = car.wheelCalibration
  const mode = c?.mode ?? 'locked'
  return {
    animate: mode !== 'locked',
    color: mode === 'styles' || mode === 'color',
    styles: mode === 'styles',
    reason: reasons[c?.reason ?? 'legacy'],
    confidence: c?.confidence ?? 0,
  }
}

/** A preset made on another car must never force an unverified wheel replacement. */
export function compatibleWheels(car: Car, spec?: WheelSpec) {
  if (!spec || !car.source) return spec
  const { color, styles } = wheelCapabilities(car)
  if (!color) return undefined
  if (styles || spec.style === 'stock') return spec
  return spec.color || spec.finish !== 'satin' ? { ...spec, style: 'stock' as const } : undefined
}
