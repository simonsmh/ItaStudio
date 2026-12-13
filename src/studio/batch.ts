import { z } from 'zod'
import { layerBounds } from './layout'
import { clamp, printRatios, uid, type Decal } from './types'

const transform = z.strictObject({
  dx: z.number().min(-8).max(8).optional(),
  dy: z.number().min(-8).max(8).optional(),
  scale: z.number().positive().max(3000).optional(),
  rotation: z.number().min(-3600).max(3600).optional(),
  origin: z.strictObject({ x: z.number(), y: z.number() }).optional(),
})
export type BatchTransform = z.infer<typeof transform>
export const batchSchema = z.discriminatedUnion('action', [
  transform.extend({ action: z.literal('transform') }),
  z.strictObject({
    action: z.literal('align'),
    edge: z.enum(['left', 'centerX', 'right', 'top', 'centerY', 'bottom']),
    to: z.enum(['selection', 'face']).optional(),
  }),
  z.strictObject({ action: z.literal('distribute'), axis: z.enum(['x', 'y']) }),
  z.strictObject({
    action: z.literal('opacity'),
    opacity: z.number().min(0).max(1),
  }),
  z.strictObject({
    action: z.literal('reorder'),
    target: z.string().min(1).max(100),
    where: z.enum(['above', 'below']),
  }),
  z.strictObject({
    action: z.enum([
      'group',
      'ungroup',
      'delete',
      'duplicate',
      'hide',
      'show',
      'lock',
      'unlock',
      'flipX',
      'flipY',
      'front',
      'forward',
      'backward',
      'back',
    ]),
  }),
])
export type BatchCommand = z.infer<typeof batchSchema>

// A group is local to a single body face. Old imports can contain the same
// token on different faces, and layer IDs must never collide with group IDs.
const groupKey = (l: Decal) => l.face + '/' + l.group

export function expandGroups(layers: readonly Decal[], ids: readonly string[]): string[] {
  const selected = new Set(ids)
  const groups = new Set(layers.filter((l) => l.group && selected.has(l.id)).map(groupKey))
  return layers.filter((l) => selected.has(l.id) || (l.group && groups.has(groupKey(l)))).map((l) => l.id)
}

export function selectionUnits(layers: readonly Decal[]) {
  const units = new Map<string, Decal[]>()
  for (const l of layers) {
    const key = l.group ? groupKey(l) : '/' + l.id
    const unit = units.get(key)
    if (unit) unit.push(l)
    else units.set(key, [l])
  }
  return Array.from(units.values())
}

function withoutGroup(l: Decal) {
  const copy = { ...l }
  delete copy.group
  return copy
}

// Splitting a group or deleting all but one member should not leave an
// invisible one-element group which might reattach after a later import.
export function tidyGroups(layers: Decal[]) {
  if (!layers.some((l) => l.group)) return layers
  const singletons = new Set(
    selectionUnits(layers)
      .filter((g) => g.length === 1 && g[0].group)
      .flat(),
  )
  return singletons.size ? layers.map((l) => (singletons.has(l) ? withoutGroup(l) : l)) : layers
}

// The caller assigns the new layer IDs and face. Only the group membership
// of the copied subset is retained, never a reference back to the originals.
export function relinkCopies(copies: Decal[]) {
  const byGroup = new Map<string, string>()
  return tidyGroups(copies).map((l) => {
    if (!l.group) return l
    const key = groupKey(l)
    const group = byGroup.get(key) ?? uid()
    byGroup.set(key, group)
    return { ...l, group }
  })
}

function sameFace(layers: readonly Decal[]) {
  if (!layers.length) throw Error('请先选择图层')
  const face = layers[0].face
  if (layers.some((l) => l.face !== face)) throw Error('请在同一车面选择图层')
  return face
}

// x/y and width/height are normalized independently, just like Decal.x/y.
// Each layer is measured after the exact same print-space rotation as the
// renderer. This matters on the long doors and on the tall roof template.
export function selectionBounds(layers: readonly Decal[]) {
  sameFace(layers)
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const l of layers) {
    const { x0, x1, y0, y1 } = layerBounds(l)
    left = Math.min(left, x0)
    top = Math.min(top, y0)
    right = Math.max(right, x1)
    bottom = Math.max(bottom, y1)
  }
  const width = right - left,
    height = bottom - top
  if (!Number.isFinite(width + height)) throw Error('图层尺寸超出范围')
  return {
    left,
    top,
    right,
    bottom,
    width,
    height,
    x: left + width / 2,
    y: top + height / 2,
  }
}

const wrap = (deg: number) => (deg >= -180 && deg <= 180 ? deg : ((((deg + 180) % 360) + 360) % 360) - 180)
function geometry(l: Decal, patch: Partial<Decal>) {
  if (l.locked) throw Error('选区含锁定图层，请先解锁')
  const result = { ...l, ...patch }
  if (
    result.x < -4 ||
    result.x > 4 ||
    result.y < -4 ||
    result.y > 4 ||
    !Number.isFinite(result.x + result.y + result.width + result.rotation)
  )
    throw Error('变换超出车面范围')
  if (
    result.flipX === l.flipX &&
    result.flipY === l.flipY &&
    Math.abs(result.x - l.x) +
      Math.abs(result.y - l.y) +
      Math.abs(result.width - l.width) +
      Math.abs(result.rotation - l.rotation) <
      1e-12
  )
    return l
  delete result.fitOrigin
  return result
}

function limits(layers: readonly Decal[]) {
  const x = layers.map((l) => l.x),
    y = layers.map((l) => l.y)
  // Imported artwork with extra bleed can always be moved back in.
  return {
    left: Math.min(-1, ...x),
    right: Math.max(2, ...x),
    top: Math.min(-2, ...y),
    bottom: Math.max(3, ...y),
  }
}

// Pure and stable in the caller's layer order, for pointer previews on both
// the 3D model and the flat desk. Clamp the whole rigid transform once, never
// members independently, so a large drag cannot squash a design at the edge.
export function transformLayers(layers: readonly Decal[], change: BatchTransform): Decal[] {
  const aspect = printRatios[sameFace(layers)]
  const { dx = 0, dy = 0, rotation = 0, scale = 1 } = change
  const origin = change.origin ?? selectionBounds(layers)
  const a = (rotation * Math.PI) / 180
  const c = Math.cos(a),
    s = Math.sin(a)
  const offsets = layers.map((l) => {
    const x = l.x - origin.x,
      y = (l.y - origin.y) / aspect
    return { x: x * c - y * s, y: (y * c + x * s) * aspect }
  })
  const x = offsets.map((p) => p.x),
    y = offsets.map((p) => p.y)
  const x0 = Math.min(...x),
    x1 = Math.max(...x),
    y0 = Math.min(...y),
    y1 = Math.max(...y)
  const box = limits(layers)
  const min = Math.max(...layers.map((l) => 0.001 / l.width))
  const max = Math.min(
    ...layers.map((l) => 3 / l.width),
    (box.right - box.left) / (x1 - x0 || 1e-12),
    (box.bottom - box.top) / (y1 - y0 || 1e-12),
  )
  if (!(scale > 0) || min > max + 1e-10) throw Error('变换超出车面范围')
  const k = clamp(scale, min, max)
  const anchorX = clamp(origin.x + dx, box.left - x0 * k, box.right - x1 * k)
  const anchorY = clamp(origin.y + dy, box.top - y0 * k, box.bottom - y1 * k)
  return layers.map((l, i) =>
    geometry(l, {
      x: clamp(anchorX + offsets[i].x * k, box.left, box.right),
      y: clamp(anchorY + offsets[i].y * k, box.top, box.bottom),
      width: clamp(l.width * k, 0.001, 3),
      rotation: rotation ? wrap(l.rotation + rotation) : l.rotation,
    }),
  )
}

function arrange(layers: Decal[], command: Extract<BatchCommand, { action: 'align' | 'distribute' }>) {
  const units = selectionUnits(layers).map((items) => ({
    items,
    box: selectionBounds(items),
  }))
  const move = (unit: (typeof units)[number], dx: number, dy: number) =>
    unit.items.map((l) => geometry(l, { x: l.x + dx, y: l.y + dy }))
  if (command.action === 'align') {
    if (command.to !== 'face' && units.length < 2) throw Error('请选择至少两个独立图层或组')
    const target =
      command.to === 'face'
        ? { left: 0, top: 0, right: 1, bottom: 1, x: 0.5, y: 0.5 }
        : selectionBounds(layers)
    const key = command.edge === 'centerX' ? 'x' : command.edge === 'centerY' ? 'y' : command.edge
    const horizontal = key === 'left' || key === 'right' || key === 'x'
    return units.flatMap((unit) => {
      const d = target[key] - unit.box[key]
      return move(unit, horizontal ? d : 0, horizontal ? 0 : d)
    })
  }
  if (units.length < 3) throw Error('等距分布需要至少三个独立图层或组')
  const horizontal = command.axis === 'x'
  const start = horizontal ? 'left' : 'top',
    end = horizontal ? 'right' : 'bottom'
  units.sort((a, b) => a.box[command.axis] - b.box[command.axis])
  const range = units[units.length - 1].box[end] - units[0].box[start]
  const gap = (range - units.reduce((sum, { box }) => sum + box[end] - box[start], 0)) / (units.length - 1)
  let cursor = units[0].box[start]
  return units.flatMap((unit) => {
    const d = cursor - unit.box[start]
    cursor += unit.box[end] - unit.box[start] + gap
    return move(unit, horizontal ? d : 0, horizontal ? 0 : d)
  })
}

// Reorder only the current face's slots. Other faces keep both their order
// and indices, even when the document interleaves six surface stacks.
function stack(all: Decal[], selected: Decal[], command: BatchCommand) {
  const face = selected[0].face
  const active = new Set(selected)
  const list = all.filter((l) => l.face === face)
  if (command.action === 'forward' || command.action === 'backward') {
    const d = command.action === 'forward' ? 1 : -1
    for (let i = d === 1 ? list.length - 2 : 1; i >= 0 && i < list.length; i -= d) {
      if (active.has(list[i]) && !active.has(list[i + d])) [list[i], list[i + d]] = [list[i + d], list[i]]
    }
  } else {
    const rest = list.filter((l) => !active.has(l))
    let index = command.action === 'front' ? rest.length : 0
    if (command.action === 'reorder') {
      if (selected.some((l) => l.id === command.target)) return all
      index = rest.findIndex((l) => l.id === command.target)
      if (index === -1) throw Error('请在同一车面选择图层')
      if (command.where === 'above') index++
    }
    list.splice(0, list.length, ...rest.slice(0, index), ...selected, ...rest.slice(index))
  }
  let i = 0
  return all.map((l) => (l.face === face ? list[i++] : l))
}

export function applyBatch(
  all: Decal[],
  ids: readonly string[],
  input: BatchCommand,
  initial?: readonly Decal[],
) {
  const parsed = batchSchema.safeParse(input)
  if (!parsed.success) throw Error('批量操作参数无效')
  const cmd = parsed.data
  const active = new Set(ids)
  const selected = all.filter((l) => active.has(l.id))
  if (selected.length !== active.size) throw Error('图层不存在')
  const face = sameFace(selected)
  if (
    selected.some((l) => l.locked) &&
    !['lock', 'unlock', 'hide', 'show', 'duplicate'].includes(cmd.action)
  )
    throw Error('选区含锁定图层，请先解锁')

  let changed: Decal[]
  switch (cmd.action) {
    case 'delete':
      return {
        layers: tidyGroups(all.filter((l) => !active.has(l.id))),
        ids: [],
      }
    case 'duplicate': {
      if (selected.length + all.length > 240) throw Error('添加后将超过 240 层，请先移除部分图层')
      const bounds = selectionBounds(selected)
      const originals = selected.map((l) => ({ ...l, locked: false }))
      const copies = relinkCopies(
        transformLayers(originals, {
          dx: bounds.right > 0.95 ? -0.025 : 0.025,
          dy: bounds.bottom > 0.92 ? -0.04 : 0.04,
        }).map((l) => ({
          ...l,
          id: uid(),
          name: l.name.slice(0, 197) + ' 副本',
          generated: false,
          slot: undefined,
          fitOrigin: undefined,
        })),
      )
      const newIds = new Map(selected.map((l, i) => [l.id, copies[i].id]))
      return {
        layers: all.concat(copies),
        ids: ids.map((id) => newIds.get(id)!),
      }
    }
    case 'front':
    case 'back':
    case 'forward':
    case 'backward':
    case 'reorder':
      return { layers: stack(all, selected, cmd), ids: [...ids] }
    case 'group': {
      if (selected.length < 2) throw Error('成组需要至少两个图层')
      const group = uid()
      changed =
        selected[0].group && selected.every((l) => l.group === selected[0].group)
          ? selected
          : selected.map((l) => ({ ...l, group }))
      break
    }
    case 'ungroup':
      changed = selected.map((l) => (l.group ? withoutGroup(l) : l))
      break
    case 'lock':
    case 'unlock':
    case 'hide':
    case 'show':
    case 'opacity': {
      const [field, value] =
        cmd.action === 'opacity'
          ? (['opacity', cmd.opacity] as const)
          : cmd.action === 'lock' || cmd.action === 'unlock'
            ? (['locked', cmd.action === 'lock'] as const)
            : (['visible', cmd.action === 'show'] as const)
      changed = selected.map((l) => (l[field] === value ? l : { ...l, [field]: value }))
      break
    }
    case 'align':
    case 'distribute':
      changed = arrange(selected, cmd)
      break
    case 'flipX':
    case 'flipY': {
      const flip = cmd.action
      const axis = flip === 'flipX' ? 'x' : 'y'
      const { left, right, top, bottom } = selectionBounds(selected)
      const sum = axis === 'x' ? left + right : top + bottom
      changed = selected.map((l) =>
        geometry(l, {
          [axis]: sum - l[axis],
          rotation: -l.rotation,
          [flip]: !l[flip],
        }),
      )
      break
    }
    case 'transform':
      if (
        initial &&
        (initial.length !== active.size ||
          initial.some((l) => l.face !== face || !active.has(l.id)) ||
          new Set(initial.map((l) => l.id)).size !== active.size)
      )
        throw Error('选区已改变，请重新变换')
      changed = transformLayers(initial ?? selected, cmd)
      if (initial) {
        // A gesture start is a coordinate reference, not permission to
        // overwrite newer opacity, text, effects or group metadata.
        const current = new Map(selected.map((l) => [l.id, l]))
        changed = changed.map(({ id, x, y, width, rotation }) =>
          geometry(current.get(id)!, { x, y, width, rotation }),
        )
      }
      break
  }
  const byId = new Map(changed.map((l) => [l.id, l]))
  const result = all.map((l) => byId.get(l.id) ?? l)
  return {
    layers: cmd.action === 'group' || cmd.action === 'ungroup' ? tidyGroups(result) : result,
    ids: [...ids],
  }
}
