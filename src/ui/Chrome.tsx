import { t as tr, display } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  History,
  Share2,
  Bot,
  Box,
  Camera,
  CarFront,
  Check,
  ChevronDown,
  CircleHelp,
  Cloud,
  CloudCheck,
  CloudOff,
  CloudRain,
  Download,
  Eye,
  EyeOff,
  Gauge,
  FileDown,
  FilePlus,
  FolderOpen,
  GalleryHorizontalEnd,
  LampDesk,
  Image,
  Layers,
  LoaderCircle,
  Maximize,
  Minimize,
  Minus,
  Palette,
  PencilLine,
  PanelsTopLeft,
  Plus,
  Redo2,
  RotateCcw,
  Sun,
  SwatchBook,
  Type,
  Undo2,
  Copyright,
} from 'lucide-react'
import { carById } from '../data/library'
import { sceneInfo } from '../data/scenes'
import { viewNames, views, type CameraState, type View } from '../studio/types'
import { studio } from '../studio/store'
import { drive } from '../studio/drive'
import { saveProject, saveBlob, importImages } from '../studio/files'
import { t, projectTitle } from '../i18n'
import { LanguageButton } from './Language'
import { GraphicsButton } from './Graphics'
import { IconButton } from './Common'
import {
  go,
  compactQuery,
  openProjectFile,
  openPanel,
  run,
  safe,
  saveLocal,
  useOutside,
  useStudio,
  viewport,
} from './session'

const controls = [
  ['library', Image, '素材'],
  ['layers', Layers, '图层'],
  ['text', Type, '文字'],
  ['paint', Palette, '车漆'],
  ['scene', Image, '场景'],
] as const
function LibraryIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 26 26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="22" height="19" x="2" y="3.5" rx="2.4" />
      <circle cx="8.7" cy="9" r="1.7" />
      <path d="m2 17 4.5-3.4c.7-.5 1.6-.4 2.2.1l3.3 2.9 4.9-5.1c.7-.7 1.7-.7 2.4 0L24 16" />
    </svg>
  )
}
function LandscapeIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 26 26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="22" height="19" x="2" y="3.5" rx="2.4" />
      <circle cx="17.5" cy="8.5" r="1.25" />
      <path d="m2 18 5.15-4.8a1.5 1.5 0 0 1 2.04-.03L13 16.5l2.25-2.15a1.5 1.5 0 0 1 2.09 0L24 20" />
    </svg>
  )
}
function toggleDesk() {
  const { panel, flat } = studio.state
  if (studio.drafting) return
  const overlay = window.matchMedia(compactQuery).matches
  studio.ui({ flat: !flat || !!(overlay && panel), preview: false, panel: overlay ? null : panel })
}
export function Rail() {
  const { panel, flat } = useStudio()
  const deskActive = flat && !(panel && window.matchMedia(compactQuery).matches)
  return (
    <nav className="rail glass" aria-label={tr('设计工具')}>
      {controls.map(([key, Icon, title]) => {
        const on = key === panel || (key === 'library' && panel === 'auto')
        return (
          <button
            key={key}
            onClick={() => openPanel(on ? null : key)}
            className={on ? 'active' : ''}
            aria-pressed={on}
            aria-label={display(title)}
            title={key === 'paint' ? tr('车漆与轮毂') : undefined}
          >
            {key === 'library' ? <LibraryIcon /> : key === 'scene' ? <LandscapeIcon /> : <Icon />}
            <span>{display(title)}</span>
          </button>
        )
      })}
      <button
        className={'flat-toggle' + (deskActive ? ' active' : '')}
        aria-label={tr('平面编辑')}
        aria-pressed={!!deskActive}
        title={tr('平面编辑') + ' · B'}
        onClick={toggleDesk}
      >
        <PanelsTopLeft />
        <span>{tr('画板')}</span>
      </button>
    </nav>
  )
}
export function Header() {
  const { project, save, saveConflict, canUndo, canRedo } = useStudio()
  const [open, toggle] = useState(false)
  const el = useOutside<HTMLDivElement>(open, () => toggle(false))
  const file = useRef<HTMLInputElement>(null)
  const menu = [
    [PencilLine, '重命名', () => studio.ui({ dialog: 'rename' })],
    [FilePlus, '新建设计', () => studio.ui({ dialog: 'new' })],
    [GalleryHorizontalEnd, '整车方案库', () => studio.ui({ dialog: 'presets' })],
    [SwatchBook, '角色配色册', () => studio.ui({ dialog: 'palette', paletteEntry: undefined })],
    [BookOpen, '精选展', () => studio.ui({ dialog: 'gallery', galleryEntry: undefined })],
    [History, '工程版本库', () => studio.ui({ dialog: 'versions' })],
    [Share2, '分享三维设计', () => studio.ui({ dialog: 'share' })],
    [FolderOpen, '打开工程', () => file.current?.click()],
    [FileDown, '下载工程', () => saveProject(project)],
    [Bot, 'WebMCP · Agent 控制', () => openPanel('agent')],
    [CircleHelp, '操作指南', () => openPanel('help')],
    [Copyright, '素材与授权', () => openPanel('credits')],
  ] as const
  return (
    <header className="topbar">
      <img className="brand" fetchPriority="high" draggable={false} src="./ui/logo.webp" alt="ItaStudio" />
      <i className="sep" />
      <div className="project" ref={el}>
        <button
          className="file-name"
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={t('工程菜单，{0}', projectTitle(project.name))}
          onClick={() => toggle(!open)}
        >
          <span>{projectTitle(project.name)}</span>
          <ChevronDown />
        </button>
        {open && (
          <div className="menu glass file-menu" role="menu">
            <div className="menu-mobile-title">{projectTitle(project.name)}</div>
            {menu.map(([Icon, name, fn]) => (
              <button
                role="menuitem"
                key={name}
                className={Icon === FolderOpen || Icon === History ? 'group-start' : ''}
                onClick={() => {
                  toggle(false)
                  safe(fn)
                }}
              >
                <Icon />
                {display(name)}
                {Icon === Bot && (
                  <i className={'live-dot' + (studio.state.mcp.includes('不可用') ? ' offline' : '')} />
                )}
              </button>
            ))}
            <div className="local-status">
              <CloudCheck size={15} />
              {saveConflict
                ? tr('另一标签页已更新，请另存版本')
                : save === 'saved'
                  ? tr('工程自动保存在本机')
                  : save === 'unsaved'
                    ? tr('请手动下载工程')
                    : tr('正在保存到本机')}
            </div>
          </div>
        )}
      </div>
      <input
        type="file"
        hidden
        accept=".ita,application/json"
        ref={file}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void run(() => openProjectFile(f))
        }}
      />
      <IconButton
        icon={save === 'saved' ? CloudCheck : save === 'saving' ? LoaderCircle : CloudOff}
        size={26}
        className={'saved ' + save}
        label={
          saveConflict
            ? '自动保存已暂停，打开工程版本库'
            : save === 'saved'
              ? '已自动保存到本机，点击立即保存'
              : save === 'saving'
                ? '正在保存'
                : '保存失败，点击重试'
        }
        onClick={() => void saveLocal()}
      />
      <span className="spacer" />
      <IconButton
        icon={Undo2}
        size={25}
        className="undo"
        label="撤销 (Ctrl Z)"
        aria-disabled={!canUndo}
        onClick={() => {
          if (!studio.undo()) studio.notify('暂无可撤销的操作')
        }}
      />
      <IconButton
        icon={Redo2}
        size={25}
        className="redo"
        label="重做 (Ctrl Shift Z)"
        aria-disabled={!canRedo}
        onClick={() => {
          if (!studio.redo()) studio.notify('暂无可重做的操作')
        }}
      />
      <i className="sep end" />
      <LanguageButton />
      <GraphicsButton />
      <button
        className="preview-button"
        aria-label={tr('预览')}
        title={tr('隐藏工具，预览车身 (P)')}
        onClick={() => studio.ui({ preview: true })}
      >
        <Eye />
        <span>{tr('预览')}</span>
      </button>
      <button
        className="primary export-button"
        aria-label={tr('导出')}
        onClick={() => studio.ui({ dialog: 'export' })}
      >
        <Download />
        <span>{tr('导出')}</span>
      </button>
    </header>
  )
}
function Tesla() {
  return (
    <svg
      className="tesla"
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M1.1 4.4A40 40 0 0 1 12 2.8c3.92 0 7.96.61 10.9 1.6l-.55 1.25A35.5 35.5 0 0 0 12 4.06c-3.51 0-7.44.54-10.35 1.59zM12 23 9.38 7.46C7.78 7.47 5.7 7.75 5.11 9L2.05 6.5c2.77-.95 5.77-1.33 8.19-1.4L12 7.25l1.76-2.15c2.42.07 5.42.45 8.19 1.4L18.89 9c-.59-1.25-2.67-1.53-4.27-1.54z" />
    </svg>
  )
}
export function Selectors() {
  const { project, panel } = useStudio()
  const car = carById(project)
  const scene = sceneInfo(project.scene.scene)
  const Weather =
    scene.id === 'studio' ? LampDesk : { rain: CloudRain, sun: Sun, cloud: Cloud }[project.scene.weather]
  return (
    <div className="scene-selectors">
      <button
        className="glass"
        title={tr('选择车型')}
        aria-expanded={panel === 'vehicles'}
        onClick={() => openPanel('vehicles', true)}
      >
        {car.make === 'Tesla' ? <Tesla /> : <CarFront />}
        <span>
          {tr(car.make)} {tr(car.model)}
          {car.derivedFrom && ' · ' + tr(car.series)}
        </span>
        <ChevronDown />
      </button>
      <button
        className="glass"
        title={tr('选择场景')}
        aria-expanded={panel === 'scene'}
        onClick={() => openPanel('scene', true)}
      >
        <Weather />
        <span>{tr(scene.name)}</span>
        <ChevronDown />
      </button>
      <button
        className="glass try-road"
        title={scene.id === 'studio' ? tr('带着当前涂装前往霓虹街区路试') : tr('带着当前涂装进入三维路试')}
        aria-label={tr('三维路试')}
        onClick={() => drive.start(project)}
      >
        <Gauge />
        <span>{tr('路试')}</span>
      </button>
    </div>
  )
}
async function fullScreen() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
  else studio.ui({ preview: !studio.state.preview })
}
export async function quickShot() {
  const stage = viewport.stage
  if (!stage) throw Error('请等待三维视图加载完成')
  studio.notify('正在渲染高清照片…')
  const blob = await stage.snapshot(2560, 1440)
  saveBlob(blob, studio.project.name + '-照片.png')
  studio.notify('已导出 2560 × 1440 照片')
}
export function ViewTools({ camera }: { camera: CameraState }) {
  const [open, toggle] = useState(false)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const listen = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', listen)
    return () => document.removeEventListener('fullscreenchange', listen)
  }, [])
  const box = useOutside<HTMLDivElement>(open, () => toggle(false))
  const adjust = (d: number) => viewport.stage?.zoom(Math.round((camera.zoom + d) * 100) / 100)
  return (
    <div className="view-tools glass" role="toolbar" aria-label={tr('视角控制')}>
      <div className="view-select" ref={box}>
        <button
          className="view-menu-trigger"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <Box />
          <span>{display(viewNames[camera.view])}</span>
          <ChevronDown />
        </button>
        {open && (
          <div className="menu glass view-menu" role="menu">
            {views.map((v, i) => (
              <button
                role="menuitem"
                key={v}
                onClick={() => {
                  toggle(false)
                  go(v)
                }}
                className={camera.view === v ? 'chosen' : ''}
              >
                {display(viewNames[v])}
                {camera.view === v ? <Check size={16} /> : <kbd>{i + 1}</kbd>}
              </button>
            ))}
          </div>
        )}
      </div>
      <i className="sep" />
      <div className="zoom-control">
        <IconButton label="缩小" icon={Minus} onClick={() => adjust(-0.1)} />
        <button
          className="zoom-number"
          title={tr('恢复 100% 缩放')}
          onClick={() => viewport.stage?.zoom(1)}
        >
          {Math.round(camera.zoom * 100)}%
        </button>
        <IconButton label="放大" icon={Plus} onClick={() => adjust(0.1)} />
      </div>
      <i className="sep" />
      <IconButton className="reset" label="重置视角" icon={RotateCcw} onClick={() => go('free')} />
      <i className="sep" />
      <IconButton
        icon={busy ? LoaderCircle : Camera}
        disabled={busy}
        className={busy ? 'capturing' : ''}
        label="拍照并下载高清 PNG"
        onClick={() => {
          setBusy(true)
          void run(quickShot).finally(() => setBusy(false))
        }}
      />
      <IconButton
        label={full ? '退出全屏' : '全屏'}
        icon={full ? Minimize : Maximize}
        onClick={() => void run(fullScreen)}
      />
    </div>
  )
}
export function PreviewExit() {
  return (
    <button className="preview-exit glass" onClick={() => studio.ui({ preview: false })}>
      <EyeOff size={19} />
      {tr('退出预览')}
      <kbd>Esc</kbd>
    </button>
  )
}
function isInput(e: Event) {
  const el = e.target
  return (
    el instanceof HTMLElement &&
    (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
  )
}
export function useShortcuts() {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const s = studio.state
      if (drive.state.active || s.dialog || e.defaultPrevented || e.isComposing) return
      const k = e.key.toLowerCase()
      if (isInput(e)) {
        if (k === 'escape') (e.target as HTMLElement).blur()
        return
      }
      const ctrl = e.ctrlKey || e.metaKey
      const l = studio.selected
      const multi = studio.selectedIds.length > 1
      if (k === 'escape') {
        viewport.cancel?.()
        if (s.preview) studio.ui({ preview: false })
        else if (l) studio.select(null)
        else if (s.panel) openPanel(null)
        else if (s.flat) toggleDesk()
      } else if (ctrl && k === 'z') {
        if (e.shiftKey) studio.redo()
        else studio.undo()
      } else if (ctrl && k === 'y') studio.redo()
      else if (ctrl && k === 's') void saveLocal()
      else if (ctrl && k === 'a' && !s.preview) {
        studio.selectMany(
          s.project.layers.filter((l) => l.face === s.face && l.visible && !l.locked).map((l) => l.id),
        )
      } else if (ctrl && k === 'g' && l && !s.preview)
        safe(() => studio.batch({ action: e.shiftKey ? 'ungroup' : 'group' }))
      else if (ctrl && k === 'd' && l && !s.preview)
        safe(() => (multi ? studio.batch({ action: 'duplicate' }) : studio.duplicate(l.id)))
      else if (ctrl || e.altKey) return
      else if (k === 'b' && !s.preview) toggleDesk()
      else if (k === 'p') studio.ui({ preview: !s.preview })
      else if (k === 'f') void run(fullScreen)
      else if (k === ' ' && !(e.target instanceof HTMLButtonElement)) viewport.space = true
      else if (k === '0') go('free')
      else if (/^[1-8]$/.test(k)) go(views[Number(k) - 1] as View)
      else if (k === '=' || k === '+' || k === '-')
        viewport.stage?.zoom((viewport.stage?.cameraState.zoom || 1) + (k === '-' ? -0.1 : 0.1))
      else if (k === '?') openPanel('help')
      else if ((k === 'delete' || k === 'backspace') && l && !s.preview)
        safe(() => (multi ? studio.batch({ action: 'delete' }) : studio.remove(l.id)))
      else if (k.startsWith('arrow') && l && !s.preview) {
        const delta = e.shiftKey ? 0.02 : 0.002
        const dx = k === 'arrowleft' ? -delta : k === 'arrowright' ? delta : 0
        const dy = k === 'arrowup' ? -delta : k === 'arrowdown' ? delta : 0
        safe(() =>
          multi
            ? studio.batch({ action: 'transform', dx, dy })
            : studio.update(l.id, { x: l.x + dx, y: l.y + dy }),
        )
      } else return
      e.preventDefault()
    }
    const release = (e: KeyboardEvent) => {
      if (e.key === ' ') viewport.space = false
    }
    const cancel = () => {
      viewport.space = false
      studio.finish()
    }
    const paste = (e: ClipboardEvent) => {
      if (drive.state.active || isInput(e) || studio.state.dialog) return
      const list = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'))
      if (list.length) {
        e.preventDefault()
        void run(() => importImages(list, { x: 0.5, y: 0.5, face: studio.state.face }))
      }
    }
    const prevent = (e: DragEvent) => e.preventDefault()
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', cancel)
    window.addEventListener('paste', paste)
    window.addEventListener('dragover', prevent)
    window.addEventListener('drop', prevent)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('paste', paste)
      window.removeEventListener('dragover', prevent)
      window.removeEventListener('drop', prevent)
    }
  }, [])
}
