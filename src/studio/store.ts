import { compatibleWheels, wheelCapabilities } from './wheelCalibration'
import { letteringRatio } from '../engine/lettering'
import { loadProjectFonts, validateProjectFonts } from './fonts'
import { assetName, t } from '../i18n'
import { editionForHero, editionById } from '../editions'
import { boundZone } from './zones'
import { applyBatch, expandGroups, relinkCopies, tidyGroups, type BatchCommand } from './batch'
import { checkTeslaUV } from '../engine/tesla'
import { loadGuide, planningGuide } from '../engine/guides'
import { continueAcross } from './continuation'
import { waitForShared } from './waitForShared'
import { titleInk } from '../engine/print'
import { readDraft, writeDraft, type DraftSession } from './draftStorage'
import { assetById, cars, heroes, gameLabels, carById, supportsSkin } from '../data/library'
import { checkSourceUV } from './uvTools'
import { dryVenue, newScene } from '../data/scenes'
import { updatePhotography } from '../engine/roads/exposure'
import { resolveStudio } from '../engine/roads/studioRig'
import {
  applyEdition,
  applyLayout,
  defaults,
  createLayout,
  designKit,
  character,
  imageDecal,
  projectTemplate,
  textDecal,
  transfer,
  fitCharacter,
  pivotTransform,
  suggestPlacement,
  refitVehicle,
} from './layout'
import {
  clamp,
  opposite,
  uid,
  isSide,
  faceNames,
  checkMediaSize,
  skinOn,
  skinLayoutOn,
  skinOpacityOn,
  type Skin,
  type UVSide,
  type State,
  type CameraState,
  type Focus,
  type Zone,
  type Project,
  type Decal,
  type Asset,
  type Face,
  type SurfacePoint,
  type Settings,
  type Paint,
  type WheelSpec,
  type Environment,
  type Car,
} from './types'

export type Poster = { image: string; aspect: number }
export type Change = Partial<Project>
type HistoryEntry = Pick<State, 'project' | 'selection' | 'multi' | 'face'> & { session: symbol }
type Placement = SurfacePoint & Partial<Pick<Decal, 'width' | 'rotation' | 'opacity' | 'flipX' | 'flipY'>>
const baseState = (): State => ({
  project: projectTemplate(),
  selection: null,
  face: 'left',
  favorites: [],
  recent: [],
  canUndo: false,
  canRedo: false,
  panel: 'library',
  dialog: null,
  preview: false,
  save: 'saved',
  ready: false,
  tab: 'characters',
  mcp: '正在连接',
  notice: null,
})
const maxHistory = 75
const limit = 240
const ensureRoom = (layers: number) => {
  if (layers > limit) throw Error('添加后将超过 240 层，请先移除部分图层')
}
const errorText = (e: unknown) => (e instanceof Error ? e.message : '操作失败')
export class Studio {
  resumed = false
  firstFrame?: Poster
  restoreView?: CameraState
  cameraProvider?: () => CameraState
  previewProvider?: (p: Project) => Poster | undefined
  private data: State = baseState()
  private subscriptions = new Set<() => void>()
  private previous: HistoryEntry[] = []
  private future: HistoryEntry[] = []
  private draft: HistoryEntry | null = null
  private saveTimer?: ReturnType<typeof setTimeout>
  private toastTimer?: ReturnType<typeof setTimeout>
  private serial = 0
  private storage?: DraftSession
  private saveChain = Promise.resolve()
  private session = Symbol()
  private editCount = 0
  get revision() {
    return this.editCount
  }
  private grantTimer?: number
  allowAgentPreviews(enabled: boolean) {
    if (this.grantTimer !== undefined) window.clearTimeout(this.grantTimer)
    this.grantTimer = undefined
    this.ui({ agentPreviewGrant: enabled ? { until: Date.now() + 300_000 } : undefined })
    if (enabled && typeof window !== 'undefined')
      this.grantTimer = window.setTimeout(() => this.allowAgentPreviews(false), 300_000)
  }
  get agentPreviewAccess() {
    const grant = this.data.agentPreviewGrant
    return grant && Date.now() < grant.until ? grant : undefined
  }
  get state() {
    return this.data
  }
  get project() {
    return this.data.project
  }
  get selected() {
    return this.project.layers.find((l) => l.id === this.data.selection)
  }
  get selectedIds(): string[] {
    const { selection, multi } = this.data
    return multi ? [...multi] : selection ? [selection] : []
  }
  // Keep a manual pivot choice local to the selection. Existing projects
  // retain their exact coordinates and WebMCP defaults to image-centre edits.
  focusAnchor(l: Decal) {
    const a = l.kind === 'image' ? assetById(l.assetId, this.project) : undefined
    if (!a?.focus) return
    const choice = this.state.focusPivot
    const oversized = l.width > 1 || l.y < 0 || l.y > 1
    return (choice?.id === l.id ? choice.enabled : oversized) ? a : undefined
  }
  mainImage(face = this.data.face) {
    return this.project.layers.find(
      (l) =>
        l.face === face &&
        l.generated &&
        l.kind === 'image' &&
        (l.slot === 'main' || (!l.slot && l.assetId === this.project.hero)),
    )
  }
  get drafting() {
    return this.draft !== null
  }
  snapshot = () => this.data
  subscribe = (fn: () => void) => {
    this.subscriptions.add(fn)
    return () => this.subscriptions.delete(fn)
  }
  ui(patch: Partial<Omit<State, 'project'>>) {
    if (patch.selection !== undefined && patch.selection !== this.data.selection) {
      if (!('multi' in patch)) patch.multi = undefined
      const layer = patch.selection && this.project.layers.find((l) => l.id === patch.selection)
      // Hold this choice until deselection. Zooming below 100% must not
      // suddenly switch a continuous drag back to the centre of the image.
      patch.focusPivot =
        layer && layer.kind === 'image' ? { id: layer.id, enabled: !!this.focusAnchor(layer) } : undefined
    }
    if ('dialog' in patch && patch.dialog !== 'concepts') {
      patch.conceptAsset = undefined
      patch.conceptFace = undefined
      patch.conceptPreview = undefined
    }
    if ('dialog' in patch && patch.dialog !== 'import') {
      patch.uvTarget = undefined
      patch.uvPreset = undefined
      patch.uvExisting = undefined
      patch.uvBake = undefined
    }
    this.data = { ...this.data, ...patch }
    this.subscriptions.forEach((fn) => fn())
  }
  async start() {
    try {
      const { session, design } = await readDraft()
      this.storage = session
      if (design) {
        const { project, favorites, recent, poster, camera, archived } = design
        await loadProjectFonts(project, true)
        this.data = {
          ...this.data,
          project,
          favorites: favorites || [],
          recent: recent || [],
        }
        this.resumed = true
        this.restoreView = camera
        if (poster?.image.startsWith('data:image/webp;')) this.firstFrame = poster
        if (archived) this.notify('旧背景已留在本机备份。后续编辑只保存三维设计')
      }
    } catch {
      // Never overwrite a potentially recoverable save after a failed read.
      this.storage = undefined
      this.ui({ save: 'unsaved' })
    }
    this.ui({ ready: true })
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => {
        if (this.data.save === 'saving') void this.persist()
      })
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.data.save === 'saving') void this.persist()
      })
    }
  }
  notify(message: string, error = false) {
    clearTimeout(this.toastTimer)
    this.ui({ notice: { message, error, serial: ++this.serial } })
    this.toastTimer = setTimeout(() => this.ui({ notice: null }), error ? 4200 : 2250)
  }
  warn(e: unknown) {
    this.notify(errorText(e), true)
  }
  private schedule() {
    clearTimeout(this.saveTimer)
    if (this.data.saveConflict) return
    this.saveTimer = setTimeout(() => void this.persist(), 470)
  }
  rememberFrame() {
    // A document can be mounted again after leaving a read-only viewer.
    // The old startup thumbnail may no longer match the last edit.
    this.resumed = true
    try {
      this.firstFrame = this.previewProvider?.(this.project)
    } catch {
      this.firstFrame = undefined
    }
  }
  async persist(frozen?: Poster) {
    clearTimeout(this.saveTimer)
    if (this.data.saveConflict) return
    const { project, favorites, recent } = this.data
    const camera = this.cameraProvider?.() ?? this.restoreView
    this.saveChain = this.saveChain.then(async () => {
      try {
        let poster: Poster | undefined
        try {
          poster = frozen ?? this.previewProvider?.(project)
        } catch {
          /* Preview failures must not block saving the project. */
        }
        if (!this.storage) throw Error('无法读取原有自动保存，请下载工程文件')
        const ok = await writeDraft(this.storage, {
          project,
          favorites,
          recent,
          poster,
          camera,
        })
        if (!ok) {
          if (!this.data.saveConflict)
            this.notify('另一标签页已保存新草稿。本页自动保存已暂停，请另存版本', true)
          this.ui({ save: 'unsaved', saveConflict: true })
          return
        }
        if (this.project === project) this.ui({ save: 'saved' })
      } catch {
        this.ui({ save: 'unsaved' })
      }
    })
    await this.saveChain
  }
  private checkpoint(): HistoryEntry {
    const { project, selection, multi, face } = this.data
    return { project, selection, multi, face, session: this.session }
  }
  private restore(entry: HistoryEntry) {
    // An undo across Open / New must not reveal the previous drawing
    // to a client granted preview access in a different document.
    if (this.session !== entry.session && this.data.agentPreviewGrant) this.allowAgentPreviews(false)
    this.session = entry.session
    this.adopt(entry.project, entry.selection, entry.multi ?? [], entry.face)
  }
  private adopt(
    project: Project,
    selection = this.data.selection,
    multi = selection === this.data.selection ? this.data.multi : undefined,
    face = this.data.face,
  ) {
    this.editCount++
    this.data = { ...this.data, project, pendingVehicle: undefined }
    let layer = project.layers.find((l) => l.id === selection)
    let retained: string[] | undefined
    if (multi?.length && selection) {
      const available = new Set(
        project.layers.filter((l) => l.face === (layer?.face ?? face)).map((l) => l.id),
      )
      const ids = multi.filter((id) => available.has(id))
      layer ??= project.layers.find((l) => l.id === ids.at(-1))
      if (ids.length > 1 && layer && ids.includes(layer.id)) retained = ids
    }
    this.ui({
      canUndo: this.previous.length > 0,
      canRedo: this.future.length > 0,
      selection: layer?.id ?? null,
      multi: retained,
      face: layer?.face ?? face,
      save: this.data.saveConflict ? 'unsaved' : 'saving',
    })
    if (!this.draft) this.schedule()
  }
  private record(entry: HistoryEntry) {
    this.previous.push(entry)
    if (this.previous.length > maxHistory) this.previous.shift()
    this.future = []
  }
  begin() {
    if (!this.draft) this.draft = this.checkpoint()
  }
  finish(cancel = false) {
    if (!this.draft) return
    const before = this.draft
    this.draft = null
    if (this.project === before.project) return
    if (cancel) return this.restore(before)
    this.record(before)
    this.adopt(this.project)
  }
  change(patch: Change, selection = this.data.selection, multi?: string[]) {
    const next = { ...this.project, ...patch }
    if (patch.uploads || patch.cars || patch.fonts) checkMediaSize(next)
    if (patch.fonts) validateProjectFonts(next)
    if (patch.layers) next.layers = tidyGroups(patch.layers)
    if (!this.draft) this.record(this.checkpoint())
    this.adopt(next, selection, multi)
  }
  undo() {
    this.finish()
    const old = this.previous.pop()
    if (!old) return false
    this.future.push(this.checkpoint())
    this.restore(old)
    return true
  }
  redo() {
    this.finish()
    const next = this.future.pop()
    if (!next) return false
    this.previous.push(this.checkpoint())
    this.restore(next)
    return true
  }
  replace(p: Project) {
    this.finish()
    if (this.data.agentPreviewGrant) this.allowAgentPreviews(false)
    this.record(this.checkpoint())
    this.session = Symbol()
    this.ui({
      tab: 'characters',
      face: 'left',
      panel: 'library',
      dialog: null,
      presetEntry: undefined,
      focusPivot: undefined,
      preview: false,
    })
    this.adopt(p, null)
  }
  reset(blank: boolean) {
    const { uploads, cars, fonts } = this.project
    this.replace({ ...projectTemplate(blank), uploads, cars, fonts })
  }
  toggleFavorite(id: string) {
    const fav = this.data.favorites
    this.ui({
      favorites: fav.includes(id) ? fav.filter((f) => f !== id) : [id, ...fav],
    })
    this.schedule()
  }
  rememberColor(color: string) {
    this.ui({
      recent: [color, ...this.data.recent.filter((c) => c !== color)].slice(0, 7),
    })
    this.schedule()
  }
  select(id: string | null, extend = false) {
    const layer = this.project.layers.find((l) => l.id === id)
    if (!layer) return this.selectMany([])
    const linked = layer.group ? expandGroups(this.project.layers, [layer.id]) : [layer.id]
    if (!extend || layer.face !== this.data.face) return this.selectMany(linked, layer.id)
    const current = new Set(this.selectedIds)
    const toggleOff = linked.every((key) => current.has(key))
    for (const key of linked) {
      if (toggleOff) current.delete(key)
      else current.add(key)
    }
    const primary = toggleOff ? this.data.selection : layer.id
    this.selectMany([...current], primary && current.has(primary) ? primary : undefined)
  }
  // Unlike select(), this precise API can isolate one member for editing.
  selectMany(ids: readonly string[], primary?: string) {
    const unique = [...new Set(ids)]
    const selection = primary ?? unique.at(-1) ?? null
    if (selection !== null && !unique.includes(selection)) throw Error('主图层不在选区内')
    const lookup = new Map(this.project.layers.map((l) => [l.id, l]))
    const face = selection ? lookup.get(selection)?.face : this.data.face
    if (!face || unique.some((id) => !lookup.has(id))) throw Error('图层不存在')
    if (unique.some((id) => lookup.get(id)!.face !== face)) throw Error('请在同一车面选择图层')
    this.ui({ selection, face, multi: unique.length > 1 ? unique : undefined })
  }
  batch(command: BatchCommand, initial?: readonly Decal[]) {
    const selected = this.selectedIds
    const { layers, ids } = applyBatch(this.project.layers, selected, command, initial)
    if (
      layers.length !== this.project.layers.length ||
      layers.some((l, i) => l !== this.project.layers[i])
    ) {
      const index = selected.indexOf(this.data.selection!)
      // Keep authoring decisions when a new concept replaces generated layers.
      // Lock toggles, deletion, and making a copy do not edit the original.
      if (!['lock', 'unlock', 'delete', 'duplicate'].includes(command.action)) {
        const active = new Set(ids)
        const before = new Map(this.project.layers.map((l, i) => [l.id, { layer: l, index: i }]))
        for (const [i, l] of layers.entries()) {
          const prior = before.get(l.id)
          if (
            l.generated &&
            !l.edited &&
            active.has(l.id) &&
            prior &&
            (prior.layer !== l || prior.index !== i)
          )
            layers[i] = { ...l, edited: true }
        }
      }
      this.change({ layers }, ids[index] ?? ids.at(-1) ?? null, ids)
    }
    const active = new Set(ids)
    return this.project.layers.filter((l) => active.has(l.id))
  }
  face(face: Face) {
    this.ui({
      face,
      selection: this.selected?.face === face ? this.data.selection : null,
    })
  }
  paint(patch: Partial<Paint>) {
    this.change({ paint: { ...this.project.paint, ...patch } })
  }
  setWheels(spec?: WheelSpec) {
    const car = carById(this.project),
      cap = wheelCapabilities(car)
    if (spec && (!cap.color || (!cap.styles && spec.style !== 'stock'))) throw Error(cap.reason)
    const wheels = spec?.style === 'stock' && !spec.color && spec.finish === 'satin' ? undefined : spec
    const before = this.project.wheels
    if (
      before?.style === wheels?.style &&
      before?.color === wheels?.color &&
      before?.finish === wheels?.finish
    )
      return
    this.change({ wheels })
  }
  environment(patch: Partial<Environment>, finish: Paint['finish'] | 'project' = 'project') {
    const scene = this.project.scene
    const old = patch.scene !== undefined && patch.scene !== scene.scene ? newScene(patch.scene) : scene
    const weather = patch.weather
    const wetness =
      patch.wetness ??
      (weather && old.weather !== weather
        ? weather === 'rain'
          ? 0.9
          : weather === 'sun'
            ? 0.04
            : 0.2
        : old.wetness)
    const result = { ...old, ...patch, setting: 'model' as const, wetness }
    // Remember the setup when going outdoors. Picking a new preset resets
    // the whole rig, fine tuning a single parameter keeps the other dials.
    if (patch.studio) {
      result.studio = resolveStudio(
        patch.studio.preset ? patch.studio : { ...scene.studio, ...patch.studio },
      )
    } else if (!('studio' in patch) && scene.studio) result.studio = scene.studio
    else if (patch.studio === undefined) delete result.studio
    updatePhotography(result, scene, patch)
    if (dryVenue(result.scene)) {
      result.weather = 'cloud'
      result.wetness = 0
    } else if (patch.time && patch.lights === undefined) {
      result.lights = patch.time !== 'day'
    }
    this.change({
      scene: result,
      ...(finish === 'project' ? {} : { paint: { ...this.project.paint, finish } }),
    })
  }
  // Panel data may arrive out of order on a cold connection. Vehicle cards
  // and WebMCP share the same request, including across panel remounts. Any
  // intervening edit or undo clears it in adopt(), even if carId stays equal.
  async selectVehicle(id: string, signal?: AbortSignal) {
    signal?.throwIfAborted()
    const car = [...cars, ...this.project.cars].find((c) => c.id === id)
    if (!car) throw Error('车型不存在')
    if (this.drafting) throw Error('设计正在更改，请重新读取后再试')
    if (id === this.project.carId) {
      if (this.data.pendingVehicle) this.ui({ pendingVehicle: undefined })
      return true
    }
    const request = { id }
    this.ui({ pendingVehicle: request })
    try {
      const guide = await waitForShared(loadGuide(car), signal)
      signal?.throwIfAborted()
      if (this.data.pendingVehicle !== request || this.drafting) return false
      if (!guide && !car.source) throw Error('无法读取车身分区，请重试')
      this.vehicle(id)
      return true
    } finally {
      if (this.data.pendingVehicle === request) this.ui({ pendingVehicle: undefined })
    }
  }
  vehicle(id: string) {
    if (![...cars, ...this.project.cars].some((c) => c.id === id)) throw Error('车型不存在')
    if (id !== this.project.carId) {
      const layers = refitVehicle(this.project, id)
      this.change(
        {
          carId: id,
          layers,
          wheels: compatibleWheels(carById({ ...this.project, carId: id }), this.project.wheels),
        },
        null,
      )
    }
  }
  addCar(car: Car) {
    if (this.project.cars.length >= 50) throw Error('每个工程支持 50 台本地车辆')
    this.change(
      {
        cars: [...this.project.cars, car],
        wheels: compatibleWheels(car, this.project.wheels),
        carId: car.id,
        layers: refitVehicle(this.project, car.id),
      },
      null,
    )
  }
  removeCar(id: string) {
    const p = this.project
    if (!p.cars.some((c) => c.id === id)) throw Error('只能移除本地导入的车型')
    const active = p.carId === id
    this.change(
      {
        cars: p.cars.filter((c) => c.id !== id),
        carId: active ? 'model3' : p.carId,
        layers: active ? refitVehicle(p, 'model3') : p.layers,
        zones: p.zones?.filter((z) => z.carId !== id),
        skin: p.skin?.carId === id ? undefined : p.skin,
      },
      active ? null : this.data.selection,
    )
  }
  asset(id: string) {
    const a = assetById(id, this.project)
    if (!a) throw Error('素材不存在')
    return a
  }
  layer(id: string) {
    const l = this.project.layers.find((d) => d.id === id)
    if (!l) throw Error('图层不存在')
    return l
  }
  update(id: string, patch: Partial<Omit<Decal, 'id' | 'kind'>>, pivot: 'focus' | 'center' = 'center') {
    const old = this.layer(id)
    if (old.locked && Object.keys(patch).some((k) => k !== 'visible' && k !== 'locked'))
      throw Error('图层已锁定，请先解锁')
    if (patch.width !== undefined) patch.width = clamp(patch.width, 0.005, 3)
    if (pivot === 'focus') {
      if (old.kind !== 'image') throw Error('只有带焦点的图片可围绕焦点变换')
      if (['x', 'y', 'width', 'rotation', 'flipX', 'flipY', 'face'].some((key) => key in patch))
        patch = pivotTransform(this.asset(old.assetId), old, patch)
    }
    if (patch.x !== undefined) patch.x = clamp(patch.x, -1, 2)
    if (patch.y !== undefined) patch.y = clamp(patch.y, -2, 3)
    if (patch.opacity !== undefined) patch.opacity = clamp(patch.opacity)
    if (old.kind === 'text' && patch.text !== undefined) {
      patch.ratio = textDecal(patch.text, old.face).ratio
      patch.name ??= patch.text || '文字'
    }
    const l = { ...old, ...patch }
    if (
      old.generated &&
      (Object.keys(patch) as (keyof Decal)[]).some((k) => k !== 'locked' && old[k] !== l[k])
    )
      l.edited = true
    if (l.fontId && !this.project.fonts?.some((f) => f.id === l.fontId))
      throw Error('工程字体数据无效，请重新导入字体')
    if (
      l.kind === 'text' &&
      (old.curve || old.fontId || l.curve || l.fontId) &&
      (['text', 'subtitle', 'font', 'fontId', 'curve', 'spacing', 'outline'] as const).some(
        (k) => k in patch && patch[k] !== old[k],
      )
    )
      l.ratio = letteringRatio(l)
    if (l.face !== old.face) delete l.group
    if (
      l.fitOrigin &&
      (['x', 'y', 'width', 'ratio', 'rotation', 'face', 'flipX', 'flipY'] as const).some(
        (k) => old[k] !== l[k],
      )
    )
      delete l.fitOrigin
    const layers = this.project.layers.map((item) => (item.id === id ? l : item))
    this.change({ layers })
    return l
  }
  remove(id: string) {
    if (this.layer(id).locked) throw Error('图层已锁定，请先解锁')
    this.change({ layers: this.project.layers.filter((l) => l.id !== id) })
  }
  async continueLayer(id: string, to: Face, share: number, apply: boolean, signal?: AbortSignal) {
    if (this.drafting) throw Error('设计正在更改，请重新读取后再试')
    const original = this.project,
      car = carById(original),
      layer = this.layer(id)
    if (original.layers.length >= 240) throw Error('已达图层上限，请先清理隐藏或重复图层')
    const map = await waitForShared(loadGuide(car), signal)
    signal?.throwIfAborted()
    if (this.drafting || this.project !== original) throw Error('设计正在更改，请重新读取后再试')
    if (!map) throw Error('车身可贴范围尚未就绪')
    const result = continueAcross(
      layer,
      to,
      share,
      map[layer.face],
      map[to],
      planningGuide(car.id, layer.face, original.zones),
      planningGuide(car.id, to, original.zones),
    )
    if (!apply) return { ...result, applied: false, layerId: null }
    const source: Decal = {
      ...layer,
      ...result.source,
      generated: false,
      slot: undefined,
      fitOrigin: undefined,
    }
    const target: Decal = { ...source, ...result.target, id: uid() }
    const layers = original.layers.map((d) => (d === layer ? source : d))
    layers.push(target)
    this.change({ layers }, target.id)
    return { ...result, applied: true, layerId: target.id }
  }
  duplicate(id: string) {
    const original = this.layer(id)
    const d = {
      ...original,
      id: uid(),
      name: original.name.slice(0, 197) + ' 副本',
      group: undefined,
      x: clamp(original.x + (original.x > 0.95 ? -0.025 : 0.025), -1, 2),
      y: clamp(original.y + (original.y > 0.92 ? -0.04 : 0.04), -2, 3),
      generated: false,
      locked: false,
      slot: undefined,
      fitOrigin: undefined,
    }
    this.insert(d)
    return d
  }
  reorder(id: string, index: number) {
    const l = this.layer(id)
    if (l.locked) throw Error('图层已锁定，请先解锁')
    const layers = this.project.layers.filter((d) => d !== l)
    layers.splice(clamp(index, 0, layers.length), 0, l)
    this.change({ layers }, id)
  }
  insert(d: Decal, patch: Change = {}) {
    if (this.project.layers.length >= 240) throw Error('已达图层上限，请先清理隐藏或重复图层')
    this.change({ ...patch, layers: [...this.project.layers, d] }, d.id)
    return d
  }
  addText(text: string, face = this.data.face, params: Partial<Decal> = {}) {
    if (!text.trim()) throw Error('请先输入文字')
    const layer = textDecal(text.trim().slice(0, 96), face, params)
    if (layer.fontId && !this.project.fonts?.some((f) => f.id === layer.fontId))
      throw Error('工程字体数据无效，请重新导入字体')
    if ((layer.fontId || layer.curve) && params.ratio === undefined) layer.ratio = letteringRatio(layer)
    return this.insert(
      params.x === undefined && params.y === undefined ? suggestPlacement(this.project, layer) : layer,
    )
  }
  focusImage(assetId: string, point: Omit<Focus, 'assetId'> | null) {
    const asset = this.asset(assetId)
    if (asset.type !== 'custom' && asset.type !== 'hero') throw Error('请先选择角色或导入图片')
    const focuses = (this.project.focuses || []).filter((f) => f.assetId !== assetId)
    if (point)
      focuses.push({
        assetId,
        x: clamp(point.x),
        y: clamp(point.y),
        width: clamp(point.width, 0.02, 1),
      })
    this.change({ focuses })
    return { assetId, focus: this.asset(assetId).focus || null }
  }
  protect(area: Omit<Zone, 'carId' | 'id'>, id?: string) {
    const { carId, zones = [] } = this.project
    const target = id ? zones.find((z) => z.id === id && z.carId === carId) : undefined
    if (id && !target) throw Error('当前车型中没有该保护区')
    if (!target && zones.length >= 240) throw Error('单个工程最多保存 240 个保护区')
    const zone = boundZone({ ...area, id: target?.id || uid(), carId })
    this.change({
      zones: target ? zones.map((z) => (z === target ? zone : z)) : [...zones, zone],
    })
    return zone
  }
  unprotect(id: string) {
    const { carId, zones = [] } = this.project
    const keep = zones.filter((z) => z.id !== id || z.carId !== carId)
    if (zones.length === keep.length) throw Error('当前车型中没有该保护区')
    this.change({ zones: keep })
    return { removed: id }
  }
  place(id: string, point: SurfacePoint, width?: number) {
    const asset = this.asset(id)
    if (asset.type === 'skin') throw Error('原车 UV 贴图应通过车漆面板套用')
    const d = imageDecal(asset, point, width)
    return this.insert(d)
  }
  replaceAsset(layerId: string, withAsset: string | Asset, all = false) {
    const original = this.layer(layerId)
    const p = this.project
    if (original.kind !== 'image') throw Error('只能替换图片图层')
    if (original.locked) throw Error('请先解锁要替换的图层')
    const asset = typeof withAsset === 'string' ? this.asset(withAsset) : withAsset
    if (!['hero', 'custom', 'sticker'].includes(asset.type)) throw Error('请选择人物图、贴纸或已导入的图片')
    if (asset.type === 'sticker' && original.slot === 'main') throw Error('请选择角色或导入图片替换主图')
    if (asset.id === original.assetId) throw Error('新旧素材相同')
    const uploads = typeof withAsset === 'string' ? p.uploads : [asset, ...p.uploads]
    if (uploads.length > 500) throw Error('个人素材上限为 500 张')
    const updated: Decal[] = []
    const layers = p.layers.map((l) => {
      if (l !== original && (!all || l.kind !== 'image' || l.locked || l.assetId !== original.assetId))
        return l
      if (asset.type === 'sticker' && l.slot === 'main') throw Error('请选择角色或导入图片替换主图')
      const next = {
        ...l,
        assetId: asset.id,
        name: asset.name,
        ratio: asset.width / asset.height,
      }
      if (l.generated) next.edited = true
      if (Math.abs(next.ratio - l.ratio) > 0.01) delete next.fitOrigin
      updated.push(next)
      return next
    })
    const hero =
      updated.some((d) => d.slot === 'main' || (d.generated && !d.slot && original.assetId === p.hero)) &&
      asset.type !== 'sticker'
        ? asset.id
        : p.hero
    let focuses = p.focuses
    const source = this.asset(original.assetId)
    // A high-resolution scan of the same drawing can keep its original focal point.
    if (
      typeof withAsset !== 'string' &&
      source.focus &&
      Math.abs(original.ratio - asset.width / asset.height) < 0.01
    ) {
      const [x, y, width] = source.focus
      focuses = [...(p.focuses || []), { assetId: asset.id, x, y, width }]
    }
    this.change({ layers, uploads, hero, focuses }, layerId)
    return updated
  }
  private activeSkin() {
    const { skin, carId } = this.project
    return skin?.carId === carId ? skin : undefined
  }
  private skinFor(asset: Asset, opacity: number | undefined, side?: UVSide): Skin {
    const car = carById(this.project)
    if (asset.type !== 'skin') throw Error('请指定已导入的原车 UV 贴图')
    if (asset.uvCarId && asset.uvCarId !== car.id) throw Error('这张贴图属于其他车型，请先切回对应车辆')
    const layout = asset.uvLayout ?? 'native'
    if (layout === 'native' && !supportsSkin(car)) throw Error('此模型没有可用的原始 UV')
    checkSourceUV(car, layout)
    if (layout === 'tesla') checkTeslaUV(car.id, asset.width, asset.height)
    const current = this.activeSkin()
    const amount = clamp(opacity ?? (side && skinOn(current, side) ? skinOpacityOn(current, side) : 1))
    const result: Skin = {
      carId: car.id,
      assetId: asset.id,
      opacity: amount,
      ...(asset.uvLayout ? { layout: asset.uvLayout } : {}),
    }
    if (!side) return result
    result.side = side
    const other = side === 'left' ? 'right' : 'left'
    const keep = skinOn(current, other)
    if (current && keep) {
      result.oppositeId = keep
      const otherLayout = skinLayoutOn(current, other)
      const otherStrength = skinOpacityOn(current, other)
      if (otherLayout !== layout) result.oppositeLayout = otherLayout
      if (otherStrength !== amount) result.oppositeOpacity = otherStrength
    }
    return result
  }
  setSkin(assetId?: string, opacity?: number, side?: UVSide) {
    const current = this.activeSkin()
    if (!assetId && (!current || (side && !skinOn(current, side)))) return current ?? null
    let skin: Skin | undefined
    if (assetId) skin = this.skinFor(this.asset(assetId), opacity, side)
    else if (side && current) {
      const other = side === 'left' ? 'right' : 'left'
      const keep = skinOn(current, other)
      if (keep)
        skin = {
          carId: current.carId,
          assetId: keep,
          side: other,
          layout: skinLayoutOn(current, other),
          opacity: skinOpacityOn(current, other),
        }
    }
    this.change({ skin })
    return skin ?? null
  }
  splitSkin() {
    const current = this.activeSkin()
    if (!current) throw Error('请先应用一张整车 UV 贴图')
    if (current.side) return current
    const skin: Skin = {
      ...current,
      side: 'left',
      oppositeId: current.assetId,
    }
    this.change({ skin })
    return skin
  }
  skinOpacity(opacity: number, side?: UVSide) {
    const current = this.activeSkin()
    if (!current) return
    if (!side) {
      const skin = { ...current, opacity: clamp(opacity) }
      delete skin.oppositeOpacity
      this.change({ skin })
      return
    }
    if (!skinOn(current, side)) return
    // Keep each texture bound to its slot while the user drags a slider.
    // Swapping primary and opposite otherwise forces two full GPU uploads.
    const skin = { ...current }
    if (!skin.side) {
      skin.side = side
      skin.oppositeId = skin.assetId
    }
    if (skin.side === side) {
      if (skin.oppositeId) skin.oppositeOpacity = skin.oppositeOpacity ?? skin.opacity
      skin.opacity = clamp(opacity)
    } else skin.oppositeOpacity = clamp(opacity)
    if (skin.oppositeOpacity === skin.opacity) delete skin.oppositeOpacity
    this.change({ skin })
  }
  choose(id: string) {
    const asset = this.asset(id)
    const p = this.project
    if (asset.type === 'skin') {
      this.setSkin(id)
      return
    }
    if (asset.type !== 'hero') {
      const initial = imageDecal(asset, {
        face: this.state.face,
        x: 0.46,
        y: 0.5,
      })
      this.insert(asset.type === 'pattern' ? initial : suggestPlacement(p, initial))
      this.notify(t('已添加「{0}」，拖动可调整位置', assetName(asset)))
      return
    }
    const face = this.data.face
    const current = this.mainImage(face)
    const edition = editionForHero(id)
    const whole =
      isSide(face) &&
      p.settings.mirror &&
      p.settings.decoration &&
      p.settings.mode !== 'clean' &&
      (!p.settings.kit || p.settings.kit === 'auto')
    if (
      current?.assetId === id &&
      (!whole || !edition || edition.id === p.settings.edition || current.locked)
    ) {
      this.select(current.id)
      this.ui({ panel: 'layers' })
      return
    }
    if (current?.locked) throw Error('此面的主图已锁定，请先解锁或拖入新图层')
    if (whole && edition) {
      const next = applyEdition(p, edition)
      this.change(next, null)
      this.notify(t('已套用「{0}」 · 拖动卡片可单独添加立绘', t(edition.name)))
      return
    }
    const theme = editionById(p.settings.edition)
    if (whole && theme) {
      // Do not leave a character-specific wordmark or colour scheme under
      // a different illustration when leaving a featured composition.
      const neutral = projectTemplate(true)
      const keepName = p.name !== assetById(theme.hero)?.name + ' · ' + theme.name
      const next = applyLayout(
        {
          ...p,
          name: keepName ? p.name : asset.name + ' · ' + designKit(asset, { kit: 'auto' })!.name,
          paint: {
            ...p.paint,
            base: p.paint.base === theme.paint.base ? neutral.paint.base : p.paint.base,
          },
          wheels:
            p.wheels &&
            Object.keys(theme.wheels).every(
              (k) =>
                p.wheels?.[k as keyof typeof theme.wheels] === theme.wheels[k as keyof typeof theme.wheels],
            )
              ? undefined
              : p.wheels,
        },
        asset,
        { ...defaults, kit: 'auto', kitColors: true, recolor: false },
        face,
      )
      this.change(next, null)
      return
    }
    const old = assetById(current?.assetId ?? p.hero, p)
    const priorLayers = p.layers.filter(
      (l) => l.generated && l.kind === 'image' && (l.slot === 'main' || l.assetId === p.hero) && !l.locked,
    )
    const targets = priorLayers.filter(
      (l) => l.face === face || (isSide(face) && p.settings.mirror && isSide(l.face)),
    )
    const kit = designKit(asset, p.settings)
    const paint =
      kit && p.settings.kitColors && p.settings.decoration && p.settings.mode !== 'clean'
        ? {
            ...p.paint,
            primary: kit.palette[0],
            accent: kit.palette[1],
            line: kit.palette[2],
          }
        : p.paint
    if (!targets.length) {
      const d = fitCharacter(
        asset,
        character(asset, p.settings.mode, face),
        p.carId,
        [],
        p.zones,
        p.settings.mirror ? 'mirror' : 'normal',
      )
      const layers = [...p.layers, d]
      if (
        isSide(face) &&
        p.settings.mirror &&
        !p.layers.some((l) => l.face === opposite(face) && l.locked && l.slot === 'main')
      )
        layers.push(transfer(d, opposite(face)))
      ensureRoom(layers.length)
      this.change({ layers, hero: id, paint }, null)
    } else {
      // Refit generated lettering against the new focal box and the current car.
      // Match only existing slots, keeping IDs, order, locks and added artwork.
      const plan = createLayout(
        asset,
        p.settings,
        p.layers.filter((l) => !l.generated || l.locked),
        face,
        p.carId,
        p.zones,
      )
      const layers = p.layers.map((l) => {
        const suggested = l.slot ? plan.find((n) => n.slot === l.slot && n.face === l.face) : undefined
        if (targets.includes(l)) {
          const d =
            suggested ??
            fitCharacter(
              asset,
              character(asset, p.settings.mode, l.face),
              p.carId,
              [],
              p.zones,
              p.settings.mirror ? 'mirror' : 'normal',
            )
          return {
            ...d,
            id: l.id,
            visible: l.visible,
            rotation: l.rotation,
            opacity: l.opacity,
          }
        }
        if (
          l.generated &&
          !l.locked &&
          l.kind === 'text' &&
          (l.slot === 'title' || l.text === old?.label) &&
          targets.some((t) => t.face === l.face)
        ) {
          return {
            ...l,
            text: asset.label || asset.name,
            fitOrigin: undefined,
            name: asset.label || asset.name,
            subtitle: gameLabelsSafe(asset),
            x: suggested?.x ?? l.x,
            y: suggested?.y ?? l.y,
            width: suggested?.width ?? clamp((asset.label?.length || 6) * 0.029, 0.137, 0.228),
            ratio: suggested?.ratio ?? clamp((asset.label?.length || 6) * 0.55, 1.85, 4.1),
          }
        }
        // Only update still-generated kit slots on the changing side.
        // The user's positioned layers, custom decorations and locks survive.
        if (
          kit &&
          l.generated &&
          !l.locked &&
          l.slot &&
          (targets.some((t) => t.face === l.face) ||
            (l.slot === 'hood-flower' && isSide(face) && p.settings.mirror))
        ) {
          const accent = /^accent-([0-3])$/.exec(l.slot)
          const nextId =
            l.slot === 'background'
              ? kit.pattern
              : l.slot === 'hood-flower'
                ? kit.stickers[1]
                : accent
                  ? kit.stickers[Number(accent[1])]
                  : undefined
          const variant = nextId && assetById(nextId)
          if (variant)
            return {
              ...l,
              assetId: variant.id,
              name: variant.name,
              ratio: variant.width / variant.height,
              width: suggested?.width ?? l.width,
              rotation: variant.id === asset.motif ? 0 : l.rotation,
            }
        }
        return l
      })
      if (!current)
        layers.push(
          fitCharacter(
            asset,
            character(asset, p.settings.mode, face),
            p.carId,
            [],
            p.zones,
            p.settings.mirror ? 'mirror' : 'normal',
          ),
        )
      ensureRoom(layers.length)
      const defaultTitle =
        old && [' · 霓虹夜行', ' · 白夜花信'].find((suffix) => p.name === old.name + suffix)
      const projectName = defaultTitle ? asset.name + defaultTitle : p.name
      this.change({ hero: id, paint, layers, name: projectName }, null)
    }
  }
  layout(settings: Settings, assetId?: string, side?: Face, colors?: string[]) {
    const id = assetId || this.project.hero || heroes[0].id
    const asset = this.asset(id)
    if (!['hero', 'custom'].includes(asset.type)) throw Error('请选择一张角色或导入图片作为主图')
    const face = side ?? (this.data.face === 'right' ? 'right' : 'left')
    const edition = editionById(settings.edition)
    if (
      edition &&
      (edition.hero === id || edition.artId === id) &&
      settings.mirror &&
      settings.decoration &&
      settings.mode !== 'clean'
    ) {
      const next = applyEdition(this.project, edition)
      const repeat = this.project.settings.edition === edition.id
      if (repeat) {
        next.paint = this.project.paint
        next.wheels = this.project.wheels
      }
      this.change(next, null)
      this.notify(t(repeat ? '已按「{0}」重排，保留当前车漆和轮毂' : '已按「{0}」重排', t(edition.name)))
      return
    }
    const next = applyLayout(this.project, asset, settings, face, colors ?? asset.colors)
    const original = new Set(this.project.layers.map((l) => l.id))
    next.layers = next.layers.map((l) =>
      l.slot === 'title' && !l.locked && !original.has(l.id) ? { ...l, ...titleInk(next, l) } : l,
    )
    this.change(next, null)
    this.notify(settings.mirror ? '已完成双侧布局，文字保持正读' : t('已完成{0}布局', t(faceNames[face])))
  }
  copySide(
    from: Face,
    mirror: boolean,
    replace: boolean,
    onlyId?: string | readonly string[],
    readable = true,
  ) {
    if (!isSide(from)) throw Error('请在左侧或右侧执行双向复制')
    const to = opposite(from)
    const ids = onlyId === undefined ? undefined : new Set(typeof onlyId === 'string' ? [onlyId] : onlyId)
    const targets = this.project.layers.filter((l) => l.face === from && (!ids || ids.has(l.id)))
    if (!targets.length) throw Error('当前侧没有可复制的图层')
    if (ids && targets.length !== ids.size) throw Error('请在同一车面选择图层')
    const extra = relinkCopies(
      targets.map((l) => ({
        ...transfer(l, to, mirror, readable),
        generated: false,
        slot: undefined,
        fitOrigin: undefined,
      })),
    )
    if (ids && replace) throw Error('单层复制不支持替换整侧')
    const layers = this.project.layers.filter((l) => !replace || l.face !== to || l.locked)
    if (layers.length + extra.length > 240) throw Error('图层过多，请先清理再复制')
    const primary = Math.max(
      0,
      targets.findIndex((l) => l.id === this.data.selection),
    )
    this.change(
      { layers: layers.concat(extra) },
      ids ? extra[primary].id : null,
      ids ? extra.map((l) => l.id) : undefined,
    )
    this.face(to)
    this.notify(
      t(mirror ? '已将 {0} 个图层镜像到{1}' : '已将 {0} 个图层复制到{1}', targets.length, t(faceNames[to])),
    )
    return extra
  }
  checkUpload(count: number, place: boolean) {
    if (this.project.uploads.length + count > 500) throw Error('个人素材上限为 500 张')
    if (place) ensureRoom(this.project.layers.length + count)
  }
  upload(assets: Asset[], pt?: Placement, nativeUV = false, side?: UVSide) {
    const p = this.project
    if (!assets.length) return
    this.checkUpload(assets.length, !!pt && !nativeUV)
    const uploads = assets.concat(p.uploads)
    const extra: Change = { uploads }
    let selection: string | null = null
    if (nativeUV) {
      if (assets.length !== 1) throw Error('请选择一张贴图')
      extra.skin = this.skinFor(assets[0], undefined, side)
    } else if (pt) {
      const { face, x, y, width, ...transform } = pt
      const layers = assets.map((a, i) => ({
        ...imageDecal(a, { face, y, x: i === 0 ? x : clamp(x + i * 0.065, 0.02, 0.98) }, width),
        ...transform,
      }))
      extra.layers = p.layers.concat(layers)
      selection = layers[0].id
    }
    this.change(extra, selection)
    this.ui({
      tab: 'uploads',
      dialog: null,
      panel: pt ? 'layers' : nativeUV ? 'paint' : 'library',
    })
    this.notify(
      side
        ? t('已更新{0}贴图，另一侧保持不变', t(faceNames[side]))
        : nativeUV
          ? assets[0].uvLayout === 'studio'
            ? '已按 ItaStudio 展开图应用贴图'
            : assets[0].uvLayout === 'tesla'
              ? '已应用 Tesla 车衣贴图'
              : '已按车型原始 UV 应用贴图'
          : pt
            ? t('图片已贴到{0}', t(faceNames[pt.face]))
            : '已加入我的素材，可直接拖到车身',
    )
    return this.selected
  }
  removeAsset(id: string) {
    if (
      this.project.layers.some((l) => l.assetId === id) ||
      this.project.skin?.assetId === id ||
      this.project.skin?.oppositeId === id
    )
      throw Error('这个素材正在使用，请先移除对应图层')
    this.change({
      uploads: this.project.uploads.filter((a) => a.id !== id),
      focuses: this.project.focuses?.filter((f) => f.assetId !== id),
      hero: this.project.hero === id ? '' : this.project.hero,
    })
  }
}
function gameLabelsSafe(asset: Asset) {
  return gameLabels[asset.game] || 'ITA STUDIO'
}
export const studio = new Studio()
